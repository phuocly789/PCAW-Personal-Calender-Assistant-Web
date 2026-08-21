using System.Net;
using System.Text;
using System.Text.Json;

public class CalendarIntentEvent
{
    public string Title { get; set; } = null!;
    public string? Description { get; set; }
    public DateTime Start { get; set; }
    public DateTime End { get; set; }
    public string? Category { get; set; } // deadline | hoc | hop | khac
    public int? ReminderMinutes { get; set; }

    // Chỉ true khi người dùng nói rõ đây là lịch lặp lại có thời hạn (ví dụ thời khoá biểu
    // "học tới 30/12" hay "lặp 10 tuần"). Không tự suy diễn lặp lại vô thời hạn.
    public bool Recurring { get; set; }
    public DateTime? RecurrenceUntil { get; set; }
    public int? RecurrenceCount { get; set; }
}

// Dùng cho intent "update" — chỉ field nào khác null mới thay đổi, còn lại giữ nguyên sự
// kiện gốc trên Calendar.
public class CalendarIntentUpdate
{
    public string? Title { get; set; }
    public string? Description { get; set; }
    public DateTime? Start { get; set; }
    public DateTime? End { get; set; }
    public string? Category { get; set; }
    public int? ReminderMinutes { get; set; }
}

public class CalendarIntentResult
{
    public bool Success { get; set; }
    public string Intent { get; set; } = "unknown"; // create | update | delete | unknown
    public string? Reply { get; set; } // câu trả lời tự nhiên để gửi lại cho người dùng
    public List<CalendarIntentEvent> Events { get; set; } = new(); // dùng khi intent = create
    public string? TargetEventId { get; set; } // dùng khi intent = update | delete
    public CalendarIntentUpdate? Update { get; set; } // dùng khi intent = update

    // true khi AI thấy tin nhắn dài/rối/có thể hiểu nhiều cách dù vẫn đủ tự tin để trả
    // success=true — báo hiệu nên hỏi lại người dùng xác nhận trước khi ghi thật lên Calendar.
    public bool NeedsConfirmation { get; set; }
}

public record ChatTurn(string Role, string Text); // Role: "user" | "model"

// Sự kiện đã có sẵn trên Calendar, đưa vào ngữ cảnh để AI biết "xoá/dời lịch nào" đang nói tới.
public record ExistingEventRef(string Id, string Title, DateTime Start);

// Loại sự kiện AI được phép gán — gồm 4 loại mặc định + loại người dùng tự tạo qua web,
// để AI không bị giới hạn cứng ở 4 loại và cũng không tự bịa ra loại không tồn tại.
public record CategoryOption(string Key, string Label);

public class GeminiQuotaExceededException : Exception
{
    public GeminiQuotaExceededException(string message)
        : base(message) { }
}

public interface IIntentParsingService
{
    Task<CalendarIntentResult> ParseAsync(
        string message,
        IReadOnlyList<ChatTurn>? history = null,
        IReadOnlyList<ExistingEventRef>? existingEvents = null,
        IReadOnlyList<CategoryOption>? availableCategories = null
    );
}

// Dùng Google Gemini (gói miễn phí) để hiểu câu tiếng Việt và trích xuất thành dữ liệu
// có cấu trúc cho việc tạo/sửa/xoá sự kiện lịch — hỗ trợ cả 1 câu đơn lẻ lẫn dán nguyên thời
// khoá biểu/danh sách nhiều việc cùng lúc. Gọi thẳng REST API vì Google không có SDK chính
// thức cho C#.
public class GeminiIntentService : IIntentParsingService
{
    private const string Endpoint =
        "https://generativelanguage.googleapis.com/v1beta/models/{0}:generateContent?key={1}";

    private readonly IConfiguration _configuration;

    public GeminiIntentService(IConfiguration configuration)
    {
        _configuration = configuration;
    }

    private static readonly List<CategoryOption> DefaultCategories = new()
    {
        new CategoryOption("deadline", "Deadline"),
        new CategoryOption("hoc", "Học"),
        new CategoryOption("hop", "Họp"),
        new CategoryOption("khac", "Khác"),
    };

    public async Task<CalendarIntentResult> ParseAsync(
        string message,
        IReadOnlyList<ChatTurn>? history = null,
        IReadOnlyList<ExistingEventRef>? existingEvents = null,
        IReadOnlyList<CategoryOption>? availableCategories = null
    )
    {
        var apiKey =
            _configuration["Gemini:ApiKey"]
            ?? throw new InvalidOperationException("Thiếu cấu hình Gemini:ApiKey.");
        var model = _configuration["Gemini:Model"] ?? "gemini-2.0-flash";

        var nowVietnam = TimeZoneInfo.ConvertTimeFromUtc(
            DateTime.UtcNow,
            TimeZoneInfo.FindSystemTimeZoneById("SE Asia Standard Time")
        );

        var categories =
            availableCategories != null && availableCategories.Count > 0
                ? availableCategories
                : DefaultCategories;
        var categoryKeys = categories.Select(c => c.Key).ToArray();
        var categoriesText = string.Join(
            "\n",
            categories.Select(c => $"- \"{c.Key}\" ({c.Label})")
        );

        var existingEventsText = BuildExistingEventsText(existingEvents);

        var requestBody = new
        {
            systemInstruction = new
            {
                parts = new[]
                {
                    new
                    {
                        text = $"""
                        Bạn là PCAW — trợ lý quản lý lịch cá nhân trò chuyện qua Discord. Giọng văn tự nhiên,
                        thân thiện, xưng "mình", gọi người dùng là "bạn", giống một người bạn nhắn tin chứ
                        không phải bot trả lời theo mẫu cứng nhắc. Không thêm emoji trừ khi thật sự hợp ngữ cảnh.

                        Thời điểm hiện tại: {nowVietnam:yyyy-MM-dd HH:mm} (giờ Việt Nam, UTC+7), thứ {(int)nowVietnam.DayOfWeek + 1}.

                        {existingEventsText}

                        DANH SÁCH LOẠI SỰ KIỆN HỢP LỆ (chỉ được chọn đúng 1 "key" trong danh sách này,
                        tuyệt đối không tự bịa ra loại khác — nếu không chắc thuộc loại nào thì chọn "khac"
                        nếu có, hoặc loại đầu tiên trong danh sách):
                        {categoriesText}

                        Nếu có lịch sử hội thoại phía trước, hãy dùng nó để hiểu ngữ cảnh — ví dụ nếu lượt trước
                        bạn hỏi lại người dùng còn thiếu thông tin gì, và tin nhắn mới chỉ là câu trả lời ngắn cho
                        câu hỏi đó, hãy ghép lại với thông tin đã có ở lượt trước, đừng hỏi lại từ đầu.

                        Nhiệm vụ: đọc tin nhắn của người dùng và xác định họ muốn:
                        - "create": tạo (các) sự kiện mới — có thể là 1 câu đơn lẻ, hoặc dán nguyên cả danh
                          sách/thời khoá biểu nhiều mục cùng lúc. Điền vào mảng "events".
                        - "update": sửa/dời 1 sự kiện đã có (đổi giờ, đổi tên, đổi loại...). Đối chiếu với
                          DANH SÁCH SỰ KIỆN ĐÃ CÓ ở trên để tìm đúng "targetEventId". Chỉ điền vào "update"
                          những field THỰC SỰ thay đổi, để trống field không đổi.
                        - "delete": xoá 1 sự kiện đã có. Đối chiếu DANH SÁCH SỰ KIỆN ĐÃ CÓ để tìm "targetEventId".
                        - "unknown": không liên quan đến lịch, hoặc không đủ rõ để xác định.

                        QUAN TRỌNG khi update/delete: nếu không tìm được sự kiện khớp rõ ràng trong danh sách,
                        hoặc có nhiều sự kiện có thể khớp (tên giống nhau, không rõ cái nào), ĐỪNG đoán bừa —
                        để "success": false, hỏi lại người dùng cho rõ (ví dụ hỏi ngày giờ cụ thể của sự kiện
                        muốn sửa/xoá). Tuyệt đối không tự bịa ra "targetEventId" không có trong danh sách.

                        Dù kết quả thế nào cũng phải viết một câu trả lời tự nhiên ("reply") để gửi lại cho người dùng.

                        Quy tắc trích xuất sự kiện (áp dụng cho cả "events" khi create, và "update" khi update):
                        - "start"/"end": ISO 8601 kèm offset +07:00 (ví dụ 2026-08-22T15:00:00+07:00). Tự suy ra
                          ngày/giờ tuyệt đối từ cụm tương đối ("mai", "thứ 5 tuần sau", "3h chiều"...) dựa trên
                          thời điểm hiện tại ở trên. Khi create, nếu không có "end" rõ ràng, mặc định "end" =
                          "start" + 1 giờ.
                        - "category": chọn đúng 1 "key" trong DANH SÁCH LOẠI SỰ KIỆN HỢP LỆ ở trên, dựa theo
                          ngữ cảnh (ví dụ nếu người dùng nhắc tên loại tuỳ chỉnh của họ thì ưu tiên khớp đúng
                          loại đó thay vì loại mặc định).
                        - "reminderMinutes": số phút nhắc trước, mặc định 30 nếu không đề cập (chỉ áp dụng khi create).
                        - "recurring" (chỉ dùng khi create): CHỈ true khi người dùng nói rõ đây là việc lặp lại
                          có thời hạn cụ thể (ví dụ "học tới 30/12", "lặp lại 10 tuần"). Nếu chỉ dán thời khoá
                          biểu mà KHÔNG nói rõ thời hạn, để "recurring": false, chỉ tạo cho lần gần nhất.
                        - "recurrenceUntil"/"recurrenceCount": chỉ điền khi recurring=true.

                        "needsConfirmation" (chỉ áp dụng khi intent="create", mặc định false): đặt true khi
                        tin nhắn dài/rối/nhiều thông tin lồng nhau, cách diễn đạt có thể hiểu theo nhiều cách,
                        hoặc bạn không hoàn toàn chắc chắn dù vẫn đủ để trả success=true — để hệ thống hỏi lại
                        người dùng xác nhận trước khi ghi thật lên lịch. Với tin nhắn ngắn gọn rõ ràng, để false.

                        Quy tắc viết "reply":
                        - Nếu success=true: viết như thể hành động (tạo/sửa/xoá) chắc chắn sẽ thành công — xác
                          nhận lại ngắn gọn bằng lời văn tự nhiên (không liệt kê dạng gạch đầu dòng).
                        - Nếu tin nhắn không liên quan đến lịch: trò chuyện tự nhiên như một trợ lý bình thường.
                        - Nếu liên quan đến lịch nhưng thiếu thông tin hoặc không xác định được sự kiện nào: hỏi
                          lại đúng phần còn thiếu, tự nhiên, đừng liệt kê yêu cầu như một biểu mẫu.
                        - Luôn trả lời bằng tiếng Việt, ngắn gọn (1-3 câu).

                        "success": true chỉ khi đủ thông tin để thực hiện chắc chắn (create: events có ít nhất
                        1 phần tử đủ nội dung + thời gian; update/delete: xác định được đúng 1 targetEventId).
                        Chỉ trả JSON đúng schema, không thêm giải thích ngoài JSON.
                        """,
                    },
                },
            },
            contents = BuildContents(history, message),
            generationConfig = new
            {
                responseMimeType = "application/json",
                responseSchema = new
                {
                    type = "OBJECT",
                    properties = new
                    {
                        success = new { type = "BOOLEAN" },
                        intent = new
                        {
                            type = "STRING",
                            @enum = new[] { "create", "update", "delete", "unknown" },
                        },
                        reply = new { type = "STRING" },
                        needsConfirmation = new { type = "BOOLEAN" },
                        targetEventId = new { type = "STRING" },
                        update = new
                        {
                            type = "OBJECT",
                            properties = new
                            {
                                title = new { type = "STRING" },
                                description = new { type = "STRING" },
                                start = new { type = "STRING" },
                                end = new { type = "STRING" },
                                category = new { type = "STRING", @enum = categoryKeys },
                                reminderMinutes = new { type = "INTEGER" },
                            },
                        },
                        events = new
                        {
                            type = "ARRAY",
                            items = new
                            {
                                type = "OBJECT",
                                properties = new
                                {
                                    title = new { type = "STRING" },
                                    description = new { type = "STRING" },
                                    start = new { type = "STRING" },
                                    end = new { type = "STRING" },
                                    category = new { type = "STRING", @enum = categoryKeys },
                                    reminderMinutes = new { type = "INTEGER" },
                                    recurring = new { type = "BOOLEAN" },
                                    recurrenceUntil = new { type = "STRING" },
                                    recurrenceCount = new { type = "INTEGER" },
                                },
                                required = new[] { "title", "start", "end" },
                            },
                        },
                    },
                    required = new[] { "success", "intent", "reply", "events" },
                },
            },
        };

        using var httpClient = new HttpClient();
        var response = await httpClient.PostAsync(
            string.Format(Endpoint, model, apiKey),
            new StringContent(JsonSerializer.Serialize(requestBody), Encoding.UTF8, "application/json")
        );

        var body = await response.Content.ReadAsStringAsync();
        if (!response.IsSuccessStatusCode)
        {
            if (response.StatusCode == HttpStatusCode.TooManyRequests)
            {
                throw new GeminiQuotaExceededException(
                    "Đã dùng hết hạn mức miễn phí của Gemini trong khoảng thời gian này."
                );
            }

            throw new Exception($"Gemini API lỗi ({response.StatusCode}): {body}");
        }

        using var doc = JsonDocument.Parse(body);
        var text = doc
            .RootElement.GetProperty("candidates")[0]
            .GetProperty("content")
            .GetProperty("parts")[0]
            .GetProperty("text")
            .GetString();

        if (string.IsNullOrEmpty(text))
        {
            return new CalendarIntentResult { Success = false, Intent = "unknown" };
        }

        using var parsed = JsonDocument.Parse(text);
        var root = parsed.RootElement;

        var result = new CalendarIntentResult
        {
            Success = root.TryGetProperty("success", out var s) && s.GetBoolean(),
            Intent = root.TryGetProperty("intent", out var i) ? i.GetString() ?? "unknown" : "unknown",
            Reply = root.TryGetProperty("reply", out var rep) ? rep.GetString() : null,
            TargetEventId = root.TryGetProperty("targetEventId", out var te) ? te.GetString() : null,
            NeedsConfirmation =
                root.TryGetProperty("needsConfirmation", out var nc)
                && nc.ValueKind == JsonValueKind.True,
        };

        if (root.TryGetProperty("update", out var updateEl) && updateEl.ValueKind == JsonValueKind.Object)
        {
            result.Update = new CalendarIntentUpdate
            {
                Title = updateEl.TryGetProperty("title", out var ut) ? ut.GetString() : null,
                Description = updateEl.TryGetProperty("description", out var ud) ? ud.GetString() : null,
                Start = TryParseDate(updateEl, "start"),
                End = TryParseDate(updateEl, "end"),
                Category = updateEl.TryGetProperty("category", out var uc) ? uc.GetString() : null,
                ReminderMinutes = updateEl.TryGetProperty("reminderMinutes", out var ur)
                    && ur.ValueKind == JsonValueKind.Number
                    ? ur.GetInt32()
                    : null,
            };
        }

        if (root.TryGetProperty("events", out var eventsEl) && eventsEl.ValueKind == JsonValueKind.Array)
        {
            foreach (var ev in eventsEl.EnumerateArray())
            {
                var start = TryParseDate(ev, "start");
                var end = TryParseDate(ev, "end");
                if (start == null)
                {
                    continue;
                }

                result.Events.Add(
                    new CalendarIntentEvent
                    {
                        Title = ev.TryGetProperty("title", out var t) ? t.GetString() ?? "Sự kiện mới" : "Sự kiện mới",
                        Description = ev.TryGetProperty("description", out var d) ? d.GetString() : null,
                        Start = start.Value,
                        End = end ?? start.Value.AddHours(1),
                        Category = ev.TryGetProperty("category", out var c) ? c.GetString() : null,
                        ReminderMinutes = ev.TryGetProperty("reminderMinutes", out var r) ? r.GetInt32() : null,
                        Recurring = ev.TryGetProperty("recurring", out var rec) && rec.GetBoolean(),
                        RecurrenceUntil = TryParseDate(ev, "recurrenceUntil"),
                        RecurrenceCount = ev.TryGetProperty("recurrenceCount", out var rc)
                            && rc.ValueKind == JsonValueKind.Number
                            ? rc.GetInt32()
                            : null,
                    }
                );
            }
        }

        return result;
    }

    private static string BuildExistingEventsText(IReadOnlyList<ExistingEventRef>? existingEvents)
    {
        if (existingEvents == null || existingEvents.Count == 0)
        {
            return "DANH SÁCH SỰ KIỆN ĐÃ CÓ: (không có sự kiện nào sắp tới)";
        }

        var lines = existingEvents.Select(e =>
        {
            var localStart = TimeZoneInfo.ConvertTimeFromUtc(
                e.Start,
                TimeZoneInfo.FindSystemTimeZoneById("SE Asia Standard Time")
            );
            return $"- id={e.Id} | \"{e.Title}\" | {localStart:yyyy-MM-dd HH:mm}";
        });

        return "DANH SÁCH SỰ KIỆN ĐÃ CÓ (dùng để xác định targetEventId khi update/delete):\n"
            + string.Join("\n", lines);
    }

    private static object[] BuildContents(IReadOnlyList<ChatTurn>? history, string message)
    {
        var contents = new List<object>();

        if (history != null)
        {
            foreach (var turn in history)
            {
                contents.Add(new { role = turn.Role, parts = new[] { new { text = turn.Text } } });
            }
        }

        contents.Add(new { role = "user", parts = new[] { new { text = message } } });
        return contents.ToArray();
    }

    private static DateTime? TryParseDate(JsonElement root, string property)
    {
        if (
            root.TryGetProperty(property, out var el)
            && el.ValueKind == JsonValueKind.String
            && DateTimeOffset.TryParse(el.GetString(), out var parsed)
        )
        {
            return parsed.UtcDateTime;
        }

        return null;
    }
}
