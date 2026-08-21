using System.Text.Json;
using System.Text.Json.Nodes;
using Google.Apis.Auth.OAuth2;
using Google.Apis.Services;
using Google.Apis.Sheets.v4;
using Google.Apis.Sheets.v4.Data;
using Microsoft.EntityFrameworkCore;
using PCAW_INFRASTRUCTURE.Models;

// Các loại cột có thể chọn khi tạo sheet cho loại "khác"/tuỳ chỉnh — 3 mẫu cố định
// (deadline/hoc/hop) không dùng hệ thống này vì mỗi loại có hình dạng dữ liệu riêng.
public static class SheetFieldTypes
{
    public const string Title = "title";
    public const string Date = "date";
    public const string StartTime = "startTime";
    public const string EndTime = "endTime";
    public const string Description = "description";
    public const string Location = "location";
    public const string Attendees = "attendees";
    public const string ReminderMinutes = "reminderMinutes";

    public static readonly Dictionary<string, string> Labels = new()
    {
        [Title] = "Tiêu đề",
        [Date] = "Ngày",
        [StartTime] = "Giờ bắt đầu",
        [EndTime] = "Giờ kết thúc",
        [Description] = "Mô tả",
        [Location] = "Địa điểm/Link",
        [Attendees] = "Email người tham gia",
        [ReminderMinutes] = "Nhắc trước (phút)",
    };
}

public class SheetLinkInfo
{
    public string Id { get; set; } = null!;
    public string Category { get; set; } = null!; // "deadline" | "hoc" | "hop" | key loại khác/tuỳ chỉnh
    public string Label { get; set; } = null!;
    public string SpreadsheetId { get; set; } = null!;
    public string Url { get; set; } = null!;
    public List<string>? Columns { get; set; } // chỉ có khi không phải 1 trong 3 mẫu cố định
    public DateTime CreatedAt { get; set; }
    public DateTime? LastSyncedAt { get; set; }
}

public class SheetSyncResult
{
    public int Created { get; set; }
    public int Updated { get; set; }
    public int Failed { get; set; }
}

public interface IGoogleSheetService
{
    Task<List<SheetLinkInfo>> GetLinkedSheetsAsync(Guid supabaseUserId);
    Task<SheetLinkInfo> CreateSheetAsync(
        Guid supabaseUserId,
        string category,
        string? categoryLabel,
        List<string>? customColumns,
        string? sheetName
    );
    Task<SheetSyncResult> SyncSheetAsync(Guid supabaseUserId, string sheetLinkId);
    Task RemoveSheetLinkAsync(Guid supabaseUserId, string sheetLinkId);
}

// Tạo & đồng bộ 1 chiều Sheet -> Calendar. File Sheet được tạo thẳng trên Drive của chính
// người dùng (dùng access token của họ), app không giữ bản sao — chỉ lưu lại spreadsheetId/
// URL để biết đường mở/đồng bộ. Lưu danh sách sheet đã liên kết vào UserSetting.FeatureFlags
// (cùng cột jsonb đang dùng cho customCategories) để khỏi cần thêm bảng/migration — bảng
// GoogleSheetLink có sẵn trong schema bị ràng buộc UNIQUE 1 sheet/tài khoản nên không đủ cho
// nhu cầu nhiều sheet (3 mẫu + tuỳ chỉnh) của tính năng này.
//
// Đọc dữ liệu theo TÊN cột (khớp với chữ trong hàng tiêu đề), không theo vị trí cố định — để
// người dùng kéo đổi thứ tự cột/ẩn cột thoải mái mà đồng bộ vẫn đọc đúng. Đổi lại, nếu người
// dùng SỬA chữ trong tiêu đề thì cột đó coi như không tìm thấy (bỏ qua khi đọc).
public class GoogleSheetService : IGoogleSheetService
{
    private const string SyncColumnHeader = "Trạng thái đồng bộ (không sửa)";
    private static readonly TimeZoneInfo VnTimeZone = TimeZoneInfo.FindSystemTimeZoneById(
        "SE Asia Standard Time"
    );

    private readonly IGoogleTokenService _googleTokenService;
    private readonly IGoogleCalendarService _googleCalendarService;
    private readonly IUserRepository _userRepository;
    private readonly IUserSettingRepository _userSettingRepository;
    private readonly IUnitOfWork _unitOfWork;

    public GoogleSheetService(
        IGoogleTokenService googleTokenService,
        IGoogleCalendarService googleCalendarService,
        IUserRepository userRepository,
        IUserSettingRepository userSettingRepository,
        IUnitOfWork unitOfWork
    )
    {
        _googleTokenService = googleTokenService;
        _googleCalendarService = googleCalendarService;
        _userRepository = userRepository;
        _userSettingRepository = userSettingRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<List<SheetLinkInfo>> GetLinkedSheetsAsync(Guid supabaseUserId)
    {
        var settings = await ResolveOrCreateSettingsAsync(supabaseUserId);
        return ReadLinks(settings.FeatureFlags);
    }

    public async Task<SheetLinkInfo> CreateSheetAsync(
        Guid supabaseUserId,
        string category,
        string? categoryLabel,
        List<string>? customColumns,
        string? sheetName
    )
    {
        var fields = GetTemplateFields(category, customColumns);
        var headers = fields.Select(f => f.Header).ToList();
        headers.Add(SyncColumnHeader);
        var label = categoryLabel ?? BuiltInCategoryLabel(category) ?? category;
        var title = string.IsNullOrWhiteSpace(sheetName) ? $"PCAW - {label}" : sheetName.Trim();

        var googleAccountId = await ResolveGoogleAccountIdAsync(supabaseUserId);
        var sheetsService = await BuildClientAsync(googleAccountId);

        var spreadsheet = new Spreadsheet
        {
            Properties = new SpreadsheetProperties { Title = title },
            Sheets = new List<Sheet> { new Sheet { Properties = new SheetProperties { Title = "Sheet1" } } },
        };
        var created = await sheetsService.Spreadsheets.Create(spreadsheet).ExecuteAsync();

        var headerValues = new ValueRange { Values = new List<IList<object>> { headers.Cast<object>().ToList() } };
        var headerRequest = sheetsService.Spreadsheets.Values.Update(headerValues, created.SpreadsheetId, "Sheet1!A1");
        headerRequest.ValueInputOption = SpreadsheetsResource.ValuesResource.UpdateRequest.ValueInputOptionEnum.USERENTERED;
        await headerRequest.ExecuteAsync();

        await ApplyDefaultFormattingAsync(sheetsService, created, headers, title);

        var link = new SheetLinkInfo
        {
            Id = Guid.NewGuid().ToString("N"),
            Category = category,
            Label = label,
            SpreadsheetId = created.SpreadsheetId,
            Url = created.SpreadsheetUrl,
            Columns = IsBuiltInCategory(category) ? null : fields.Select(f => f.Key).ToList(),
            CreatedAt = DateTime.UtcNow,
        };

        var settings = await ResolveOrCreateSettingsAsync(supabaseUserId);
        var links = ReadLinks(settings.FeatureFlags);
        links.Add(link);
        await SaveLinksAsync(settings, links);

        return link;
    }

    public async Task<SheetSyncResult> SyncSheetAsync(Guid supabaseUserId, string sheetLinkId)
    {
        var settings = await ResolveOrCreateSettingsAsync(supabaseUserId);
        var links = ReadLinks(settings.FeatureFlags);
        var link = links.FirstOrDefault(l => l.Id == sheetLinkId);
        if (link == null)
        {
            throw new NotFoundException("Không tìm thấy sheet đã liên kết.");
        }

        var googleAccountId = await ResolveGoogleAccountIdAsync(supabaseUserId);
        var sheetsService = await BuildClientAsync(googleAccountId);

        // Đọc cả tiêu đề lẫn dữ liệu trong 1 lần gọi — hàng đầu tiên là tiêu đề THẬT SỰ đang
        // có trên sheet lúc này (có thể đã bị người dùng kéo đổi thứ tự), không giả định cố định.
        var getRequest = sheetsService.Spreadsheets.Values.Get(link.SpreadsheetId, "Sheet1!A1:Z2000");
        var valuesResponse = await getRequest.ExecuteAsync();
        var allRows = valuesResponse.Values ?? new List<IList<object>>();

        if (allRows.Count == 0)
        {
            return new SheetSyncResult();
        }

        var headerRow = allRows[0];
        var columnIndexByHeader = new Dictionary<string, int>();
        for (var col = 0; col < headerRow.Count; col++)
        {
            var text = GetCellString(headerRow, col);
            if (!string.IsNullOrEmpty(text) && !columnIndexByHeader.ContainsKey(text))
            {
                columnIndexByHeader[text] = col;
            }
        }

        var fields = GetTemplateFields(link.Category, link.Columns);
        var columnIndexByKey = fields.ToDictionary(
            f => f.Key,
            f => columnIndexByHeader.GetValueOrDefault(f.Header, -1)
        );
        var syncColumnIndex = columnIndexByHeader.GetValueOrDefault(SyncColumnHeader, headerRow.Count);

        var dataRows = allRows.Skip(1).ToList();
        var result = new SheetSyncResult();

        for (var i = 0; i < dataRows.Count; i++)
        {
            var row = dataRows[i];
            try
            {
                var input = BuildEventInput(link, row, columnIndexByKey);
                if (input == null)
                {
                    continue; // dòng thiếu dữ liệu bắt buộc, hoặc cột tương ứng không tìm thấy -> bỏ qua
                }

                var existingEventId = GetCellString(row, syncColumnIndex);
                Google.Apis.Calendar.v3.Data.Event savedEvent;
                if (string.IsNullOrEmpty(existingEventId))
                {
                    savedEvent = await _googleCalendarService.CreateEventAsync(googleAccountId, input);
                    result.Created++;
                }
                else
                {
                    savedEvent = await _googleCalendarService.UpdateEventAsync(
                        googleAccountId,
                        existingEventId,
                        input
                    );
                    result.Updated++;
                }

                var cellRange = $"Sheet1!{ColumnLetter(syncColumnIndex)}{i + 2}";
                var writeBack = sheetsService.Spreadsheets.Values.Update(
                    new ValueRange { Values = new List<IList<object>> { new List<object> { savedEvent.Id } } },
                    link.SpreadsheetId,
                    cellRange
                );
                writeBack.ValueInputOption = SpreadsheetsResource.ValuesResource.UpdateRequest.ValueInputOptionEnum.USERENTERED;
                await writeBack.ExecuteAsync();
            }
            catch (Exception ex)
            {
                result.Failed++;
                Console.WriteLine($"Lỗi đồng bộ dòng {i + 2} của sheet {link.SpreadsheetId}: {ex.Message}");
            }
        }

        link.LastSyncedAt = DateTime.UtcNow;
        await SaveLinksAsync(settings, links);

        return result;
    }

    // Hàng tiêu đề in đậm/nền màu + ghim lại khi cuộn + tự giãn cột theo nội dung — để sheet
    // vừa tạo đã sẵn sàng dùng ngay, không cần người dùng tự chỉnh tay.
    private static async Task ApplyDefaultFormattingAsync(
        SheetsService sheetsService,
        Spreadsheet spreadsheet,
        List<string> headers,
        string tableName
    )
    {
        var sheetId = spreadsheet.Sheets?[0]?.Properties?.SheetId ?? 0;
        var columnCount = headers.Count;

        var baseRequests = new List<Request>
        {
            new Request
            {
                RepeatCell = new RepeatCellRequest
                {
                    Range = new GridRange
                    {
                        SheetId = sheetId,
                        StartRowIndex = 0,
                        EndRowIndex = 1,
                        StartColumnIndex = 0,
                        EndColumnIndex = columnCount,
                    },
                    Cell = new CellData
                    {
                        UserEnteredFormat = new CellFormat
                        {
                            BackgroundColor = new Color { Red = 0.165f, Green = 0.471f, Blue = 0.839f },
                            TextFormat = new TextFormat
                            {
                                Bold = true,
                                ForegroundColor = new Color { Red = 1f, Green = 1f, Blue = 1f },
                            },
                            VerticalAlignment = "MIDDLE",
                        },
                    },
                    Fields = "userEnteredFormat(backgroundColor,textFormat,verticalAlignment)",
                },
            },
            new Request
            {
                UpdateSheetProperties = new UpdateSheetPropertiesRequest
                {
                    Properties = new SheetProperties
                    {
                        SheetId = sheetId,
                        GridProperties = new GridProperties { FrozenRowCount = 1 },
                    },
                    Fields = "gridProperties.frozenRowCount",
                },
            },
            new Request
            {
                AutoResizeDimensions = new AutoResizeDimensionsRequest
                {
                    Dimensions = new DimensionRange
                    {
                        SheetId = sheetId,
                        Dimension = "COLUMNS",
                        StartIndex = 0,
                        EndIndex = columnCount,
                    },
                },
            },
        };

        await sheetsService
            .Spreadsheets.BatchUpdate(new BatchUpdateSpreadsheetRequest { Requests = baseRequests }, spreadsheet.SpreadsheetId)
            .ExecuteAsync();

        // Định dạng "Bảng" (Table) thật của Sheets (bộ lọc, tự mở rộng khi thêm dòng) + khoá
        // cảnh báo hàng tiêu đề — đây là tính năng còn khá mới của Sheets API, bọc try/catch
        // riêng để nếu tài khoản/API chưa hỗ trợ thì phần định dạng cơ bản ở trên vẫn giữ nguyên
        // thay vì làm hỏng cả việc tạo sheet.
        try
        {
            var tableRequests = new List<Request>
            {
                new Request
                {
                    AddTable = new AddTableRequest
                    {
                        Table = new Table
                        {
                            Name = tableName,
                            Range = new GridRange
                            {
                                SheetId = sheetId,
                                StartRowIndex = 0,
                                StartColumnIndex = 0,
                                EndColumnIndex = columnCount,
                            },
                            ColumnProperties = headers
                                .Select(
                                    (header, index) => new TableColumnProperties { ColumnIndex = index, ColumnName = header }
                                )
                                .ToList(),
                        },
                    },
                },
                new Request
                {
                    AddProtectedRange = new AddProtectedRangeRequest
                    {
                        ProtectedRange = new ProtectedRange
                        {
                            Range = new GridRange
                            {
                                SheetId = sheetId,
                                StartRowIndex = 0,
                                EndRowIndex = 1,
                                StartColumnIndex = 0,
                                EndColumnIndex = columnCount,
                            },
                            Description = "Tên cột — không nên sửa để việc đồng bộ hoạt động đúng.",
                            WarningOnly = true,
                        },
                    },
                },
            };

            await sheetsService
                .Spreadsheets.BatchUpdate(new BatchUpdateSpreadsheetRequest { Requests = tableRequests }, spreadsheet.SpreadsheetId)
                .ExecuteAsync();
        }
        catch (Exception ex)
        {
            Console.WriteLine(
                $"Không áp dụng được định dạng Bảng/khoá tiêu đề cho sheet {spreadsheet.SpreadsheetId}: {ex.Message}"
            );
        }
    }

    public async Task RemoveSheetLinkAsync(Guid supabaseUserId, string sheetLinkId)
    {
        var settings = await ResolveOrCreateSettingsAsync(supabaseUserId);
        var links = ReadLinks(settings.FeatureFlags);
        var removed = links.RemoveAll(l => l.Id == sheetLinkId);
        if (removed == 0)
        {
            throw new NotFoundException("Không tìm thấy sheet đã liên kết.");
        }

        await SaveLinksAsync(settings, links);
    }

    // ---- Ánh xạ dữ liệu 1 dòng sheet -> CalendarEventInput theo đúng mẫu của link ----
    // `columnIndexByKey`: field key -> vị trí cột THẬT SỰ trên sheet lúc đồng bộ (tra theo tên
    // tiêu đề, không theo vị trí cố định) — -1 nghĩa là không tìm thấy cột đó.

    private CalendarEventInput? BuildEventInput(
        SheetLinkInfo link,
        IList<object> row,
        Dictionary<string, int> columnIndexByKey
    )
    {
        string Get(string key) => GetCellString(row, columnIndexByKey.GetValueOrDefault(key, -1));

        var input = link.Category switch
        {
            "deadline" => BuildDeadlineInput(Get),
            "hoc" => BuildHocInput(Get),
            "hop" => BuildHopInput(Get),
            _ => BuildCustomInput(Get),
        };

        if (input != null)
        {
            input.Category = link.Category;
            input.Source = "sheet";
        }

        return input;
    }

    private CalendarEventInput? BuildDeadlineInput(Func<string, string> get)
    {
        var title = get("title");
        var dateText = get("dueDate");
        var timeText = get("dueTime");
        var description = get("description");
        var reminderText = get("reminderMinutes");

        if (string.IsNullOrWhiteSpace(title) || !DateOnly.TryParse(dateText, out var date))
        {
            return null;
        }

        var time = TimeOnly.TryParse(timeText, out var parsedTime) ? parsedTime : new TimeOnly(9, 0);
        var startUtc = ToUtc(date, time);

        return new CalendarEventInput
        {
            Title = title,
            Description = string.IsNullOrWhiteSpace(description) ? null : description,
            Start = startUtc,
            End = startUtc.AddMinutes(30),
            ReminderMinutes = int.TryParse(reminderText, out var reminder) ? reminder : 30,
        };
    }

    private CalendarEventInput? BuildHocInput(Func<string, string> get)
    {
        var subject = get("subject");
        var weekdayText = get("weekday");
        var startTimeText = get("startTime");
        var endTimeText = get("endTime");
        var semesterStartText = get("semesterStart");
        var semesterEndText = get("semesterEnd");

        var targetDay = ParseVietnameseWeekday(weekdayText);

        if (
            string.IsNullOrWhiteSpace(subject)
            || targetDay == null
            || !TimeOnly.TryParse(startTimeText, out var startTime)
            || !TimeOnly.TryParse(endTimeText, out var endTime)
            || !DateOnly.TryParse(semesterStartText, out var semesterStart)
            || !DateOnly.TryParse(semesterEndText, out var semesterEnd)
        )
        {
            return null;
        }

        var firstOccurrence = semesterStart;
        while (firstOccurrence.DayOfWeek != targetDay.Value)
        {
            firstOccurrence = firstOccurrence.AddDays(1);
        }

        return new CalendarEventInput
        {
            Title = subject,
            Start = ToUtc(firstOccurrence, startTime),
            End = ToUtc(firstOccurrence, endTime),
            Recurring = true,
            RecurrenceUntil = ToUtc(semesterEnd, new TimeOnly(23, 59)),
        };
    }

    private CalendarEventInput? BuildHopInput(Func<string, string> get)
    {
        var title = get("title");
        var dateText = get("date");
        var startTimeText = get("startTime");
        var endTimeText = get("endTime");
        var location = get("location");
        var attendeesText = get("attendees");

        if (
            string.IsNullOrWhiteSpace(title)
            || !DateOnly.TryParse(dateText, out var date)
            || !TimeOnly.TryParse(startTimeText, out var startTime)
        )
        {
            return null;
        }

        var endTime = TimeOnly.TryParse(endTimeText, out var parsedEnd) ? parsedEnd : startTime.AddMinutes(60);

        return new CalendarEventInput
        {
            Title = title,
            Description = string.IsNullOrWhiteSpace(location) ? null : $"Địa điểm/Link: {location}",
            Start = ToUtc(date, startTime),
            End = ToUtc(date, endTime),
            Attendees = SplitAttendees(attendeesText),
        };
    }

    private CalendarEventInput? BuildCustomInput(Func<string, string> get)
    {
        var title = get(SheetFieldTypes.Title);
        var dateText = get(SheetFieldTypes.Date);
        if (string.IsNullOrWhiteSpace(title) || !DateOnly.TryParse(dateText, out var date))
        {
            return null;
        }

        var startTime = TimeOnly.TryParse(get(SheetFieldTypes.StartTime), out var st) ? st : new TimeOnly(9, 0);
        var endTime = TimeOnly.TryParse(get(SheetFieldTypes.EndTime), out var et) ? et : startTime.AddMinutes(60);
        var description = get(SheetFieldTypes.Description);

        return new CalendarEventInput
        {
            Title = title,
            Description = string.IsNullOrWhiteSpace(description) ? null : description,
            Start = ToUtc(date, startTime),
            End = ToUtc(date, endTime),
            Attendees = SplitAttendees(get(SheetFieldTypes.Attendees)),
            ReminderMinutes = int.TryParse(get(SheetFieldTypes.ReminderMinutes), out var r) ? r : null,
        };
    }

    // ---- Mẫu cột theo loại: key ổn định (dùng để tra cột) + chữ hiển thị ở tiêu đề ----

    private static List<(string Key, string Header)> GetTemplateFields(string category, List<string>? customColumns)
    {
        switch (category)
        {
            case "deadline":
                return new List<(string, string)>
                {
                    ("title", "Tiêu đề"),
                    ("dueDate", "Ngày đến hạn"),
                    ("dueTime", "Giờ đến hạn"),
                    ("description", "Mô tả"),
                    ("reminderMinutes", "Nhắc trước (phút)"),
                };
            case "hoc":
                return new List<(string, string)>
                {
                    ("subject", "Tên môn"),
                    ("weekday", "Thứ (2-7 hoặc CN)"),
                    ("startTime", "Giờ bắt đầu"),
                    ("endTime", "Giờ kết thúc"),
                    ("semesterStart", "Ngày bắt đầu học kỳ"),
                    ("semesterEnd", "Ngày kết thúc học kỳ"),
                };
            case "hop":
                return new List<(string, string)>
                {
                    ("title", "Tiêu đề"),
                    ("date", "Ngày"),
                    ("startTime", "Giờ bắt đầu"),
                    ("endTime", "Giờ kết thúc"),
                    ("location", "Địa điểm/Link"),
                    ("attendees", "Email người tham gia"),
                };
            default:
                var selected = (customColumns ?? new List<string>())
                    .Where(SheetFieldTypes.Labels.ContainsKey)
                    .Distinct()
                    .ToList();
                if (!selected.Contains(SheetFieldTypes.Title))
                {
                    selected.Insert(0, SheetFieldTypes.Title);
                }
                if (!selected.Contains(SheetFieldTypes.Date))
                {
                    selected.Insert(1, SheetFieldTypes.Date);
                }
                return selected.Select(key => (key, SheetFieldTypes.Labels[key])).ToList();
        }
    }

    private static bool IsBuiltInCategory(string category) =>
        category is "deadline" or "hoc" or "hop";

    private static string? BuiltInCategoryLabel(string category) =>
        category switch
        {
            "deadline" => "Deadline",
            "hoc" => "Học",
            "hop" => "Họp",
            _ => null,
        };

    private static DayOfWeek? ParseVietnameseWeekday(string text)
    {
        var normalized = text.Trim().ToLowerInvariant();
        if (normalized.Contains("chủ nhật") || normalized.Contains("chu nhat") || normalized.Contains("cn"))
            return DayOfWeek.Sunday;
        if (normalized.Contains("2"))
            return DayOfWeek.Monday;
        if (normalized.Contains("3"))
            return DayOfWeek.Tuesday;
        if (normalized.Contains("4"))
            return DayOfWeek.Wednesday;
        if (normalized.Contains("5"))
            return DayOfWeek.Thursday;
        if (normalized.Contains("6"))
            return DayOfWeek.Friday;
        if (normalized.Contains("7"))
            return DayOfWeek.Saturday;
        return null;
    }

    private static List<string>? SplitAttendees(string text) =>
        string.IsNullOrWhiteSpace(text)
            ? null
            : text.Split(new[] { ',', ';' }, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .ToList();

    private static DateTime ToUtc(DateOnly date, TimeOnly time)
    {
        var local = DateTime.SpecifyKind(date.ToDateTime(time), DateTimeKind.Unspecified);
        return TimeZoneInfo.ConvertTimeToUtc(local, VnTimeZone);
    }

    private static string GetCellString(IList<object> row, int index)
    {
        if (index < 0 || index >= row.Count)
        {
            return string.Empty;
        }
        return row[index]?.ToString()?.Trim() ?? string.Empty;
    }

    private static string ColumnLetter(int index)
    {
        var letter = "";
        var n = index + 1;
        while (n > 0)
        {
            var rem = (n - 1) % 26;
            letter = (char)('A' + rem) + letter;
            n = (n - 1) / 26;
        }
        return letter;
    }

    // ---- Lưu trữ danh sách sheet đã liên kết trong UserSetting.FeatureFlags (jsonb) ----

    private async Task<UserSetting> ResolveOrCreateSettingsAsync(Guid supabaseUserId)
    {
        var user = await _userRepository.GetAll().FirstOrDefaultAsync(u => u.SupabaseUserId == supabaseUserId);
        if (user == null)
        {
            throw new NotFoundException("Không tìm thấy người dùng.");
        }

        var settings = await _userSettingRepository.GetAll().FirstOrDefaultAsync(s => s.UserId == user.Id);
        if (settings == null)
        {
            settings = new UserSetting
            {
                Id = Guid.NewGuid(),
                UserId = user.Id,
                ReminderChannel = "discord_dm",
                FeatureFlags = "{}",
                UpdatedAt = DateTime.UtcNow,
            };
            await _userSettingRepository.AddAsync(settings);
            await _unitOfWork.SaveChangesAsync();
        }

        return settings;
    }

    private async Task<Guid> ResolveGoogleAccountIdAsync(Guid supabaseUserId)
    {
        var user = await _userRepository
            .GetAll()
            .Include(u => u.GoogleAccount)
            .FirstOrDefaultAsync(u => u.SupabaseUserId == supabaseUserId);

        if (user?.GoogleAccount == null)
        {
            throw new NotFoundException("Chưa liên kết tài khoản Google.");
        }

        return user.GoogleAccount.Id;
    }

    private static List<SheetLinkInfo> ReadLinks(string featureFlagsJson)
    {
        if (string.IsNullOrWhiteSpace(featureFlagsJson))
        {
            return new List<SheetLinkInfo>();
        }

        try
        {
            var root = JsonNode.Parse(featureFlagsJson) as JsonObject;
            var node = root?["sheetLinks"];
            if (node == null)
            {
                return new List<SheetLinkInfo>();
            }
            return JsonSerializer.Deserialize<List<SheetLinkInfo>>(node.ToJsonString()) ?? new List<SheetLinkInfo>();
        }
        catch (JsonException)
        {
            return new List<SheetLinkInfo>();
        }
    }

    private async Task SaveLinksAsync(UserSetting settings, List<SheetLinkInfo> links)
    {
        var root =
            (string.IsNullOrWhiteSpace(settings.FeatureFlags)
                ? null
                : JsonNode.Parse(settings.FeatureFlags) as JsonObject) ?? new JsonObject();

        root["sheetLinks"] = JsonSerializer.SerializeToNode(links);

        settings.FeatureFlags = root.ToJsonString();
        settings.UpdatedAt = DateTime.UtcNow;

        await _userSettingRepository.Update(settings);
        await _unitOfWork.SaveChangesAsync();
    }

    private async Task<SheetsService> BuildClientAsync(Guid googleAccountId)
    {
        var accessToken = await _googleTokenService.GetValidAccessTokenAsync(googleAccountId);
        var credential = GoogleCredential.FromAccessToken(accessToken);

        return new SheetsService(
            new BaseClientService.Initializer
            {
                HttpClientInitializer = credential,
                ApplicationName = "Personal Calendar Assistant",
            }
        );
    }
}
