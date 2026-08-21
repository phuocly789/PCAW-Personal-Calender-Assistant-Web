using Discord;
using Discord.WebSocket;
using Google.Apis.Calendar.v3.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using PCAW_INFRASTRUCTURE.Data;
using PCAW_INFRASTRUCTURE.Models;

public class DiscordBotWorker : BackgroundService
{
    private static readonly TimeZoneInfo VnTimeZone = TimeZoneInfo.FindSystemTimeZoneById(
        "SE Asia Standard Time"
    );

    private static readonly Dictionary<string, string> CategoryLabels = new()
    {
        ["deadline"] = "Deadline",
        ["hoc"] = "Học",
        ["hop"] = "Họp",
        ["khac"] = "Khác",
    };

    private const string HelpText = """
        Mình là PCAW — trợ lý lịch cá nhân. Bạn có thể:
        - Nhắn chuyện bình thường để nhờ mình tạo lịch, ví dụ "nhắc tôi nộp báo cáo 3h chiều mai"
        - Dán cả thời khoá biểu/danh sách nhiều việc cùng lúc, mình tự tách ra từng sự kiện
        - Dùng lệnh nhanh:
          /today — lịch hôm nay
          /week — lịch 7 ngày tới
          /stats — thống kê thời gian 7 ngày qua
          /help — xem lại hướng dẫn này
        """;

    private readonly DiscordSocketClient _client;
    private readonly IConfiguration _configuration;
    private readonly GuildMembershipService _membershipService;
    private readonly IServiceScopeFactory _scopeFactory;

    public DiscordBotWorker(
        DiscordSocketClient client,
        IConfiguration configuration,
        GuildMembershipService membershipService,
        IServiceScopeFactory scopeFactory
    )
    {
        _client = client;
        _configuration = configuration;
        _membershipService = membershipService;
        _scopeFactory = scopeFactory;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _client.Log += OnLog;
        _client.Ready += OnReady;
        _client.MessageReceived += OnMessageReceived;
        _client.SlashCommandExecuted += OnSlashCommandExecuted;

        var token = _configuration["Discord:BotToken"];
        if (string.IsNullOrEmpty(token))
        {
            throw new InvalidOperationException("Lỗi cấu hình trong bot Discord");
        }

        await _client.LoginAsync(TokenType.Bot, token);
        await _client.StartAsync();

        // Giữ service chạy cho đến khi bị dừng
        await Task.Delay(Timeout.Infinite, stoppingToken);
    }

    private Task OnLog(LogMessage log)
    {
        return Task.CompletedTask;
    }

    private async Task OnReady()
    {
        Console.WriteLine($"Discord Bot đã online: {_client.CurrentUser.Username}");

        try
        {
            var contexts = new[]
            {
                InteractionContextType.Guild,
                InteractionContextType.BotDm,
                InteractionContextType.PrivateChannel,
            };
            var integrations = new[]
            {
                ApplicationIntegrationType.GuildInstall,
                ApplicationIntegrationType.UserInstall,
            };

            var commands = new[]
            {
                new SlashCommandBuilder()
                    .WithName("today")
                    .WithDescription("Xem lịch hôm nay")
                    .WithContextTypes(contexts)
                    .WithIntegrationTypes(integrations)
                    .Build(),
                new SlashCommandBuilder()
                    .WithName("week")
                    .WithDescription("Xem lịch 7 ngày tới")
                    .WithContextTypes(contexts)
                    .WithIntegrationTypes(integrations)
                    .Build(),
                new SlashCommandBuilder()
                    .WithName("stats")
                    .WithDescription("Thống kê thời gian 7 ngày qua")
                    .WithContextTypes(contexts)
                    .WithIntegrationTypes(integrations)
                    .Build(),
                new SlashCommandBuilder()
                    .WithName("help")
                    .WithDescription("Hướng dẫn sử dụng PCAW")
                    .WithContextTypes(contexts)
                    .WithIntegrationTypes(integrations)
                    .Build(),
            };

            await _client.BulkOverwriteGlobalApplicationCommandsAsync(commands);
            Console.WriteLine("Đã đăng ký slash command: /today /week /stats /help");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Lỗi đăng ký slash command: {ex.Message}");
        }
    }

    private record LinkedUserResolution(bool IsMember, User? User, string? ErrorMessage);

    private async Task<LinkedUserResolution> ResolveLinkedUserAsync(
        ulong discordUserId,
        IServiceScope scope
    )
    {
        var isMember = await _membershipService.IsUserInGuildAsync(discordUserId);
        if (!isMember)
        {
            return new LinkedUserResolution(
                false,
                null,
                "Bạn cần tham gia server Discord chính thức của ứng dụng trước khi mình có thể hỗ trợ nhé!"
            );
        }

        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var user = await userRepository
            .GetAll()
            .Include(u => u.GoogleAccount)
            .FirstOrDefaultAsync(u => u.DiscordUserId == discordUserId.ToString());

        if (user == null)
        {
            return new LinkedUserResolution(
                true,
                null,
                "Tài khoản Discord này chưa được liên kết với ứng dụng. Vui lòng vào Dashboard để kết nối trước nhé."
            );
        }

        if (user.GoogleAccount == null)
        {
            return new LinkedUserResolution(
                true,
                user,
                "Bạn chưa liên kết tài khoản Google. Vào Dashboard để liên kết trước khi mình hỗ trợ được nhé."
            );
        }

        return new LinkedUserResolution(true, user, null);
    }

    private async Task OnMessageReceived(SocketMessage message)
    {
        // Bỏ qua tin nhắn từ chính bot hoặc từ bot khác
        if (message.Author.IsBot)
            return;

        // Chỉ xử lý DM (kênh riêng tư), bỏ qua tin nhắn trong server chung
        if (message.Channel is not IDMChannel dmChannel)
            return;

        var discordUserId = message.Author.Id;

        using var scope = _scopeFactory.CreateScope();
        var resolution = await ResolveLinkedUserAsync(discordUserId, scope);

        if (resolution.ErrorMessage != null)
        {
            await dmChannel.SendMessageAsync(resolution.ErrorMessage);
            return;
        }

        var user = resolution.User!;

        // 3. AI hiểu ý định từ tin nhắn — bật "đang nhập..." vì bước này (gọi Gemini +
        // Google Calendar) có thể mất vài giây, tự lặp lại cho tới khi dispose.
        using var typing = dmChannel.EnterTypingState();

        var calendarService = scope.ServiceProvider.GetRequiredService<IGoogleCalendarService>();
        var intentService = scope.ServiceProvider.GetRequiredService<IIntentParsingService>();
        var categoryAppService = scope.ServiceProvider.GetRequiredService<ICategoryAppService>();
        var cache = scope.ServiceProvider.GetRequiredService<IMemoryCache>();
        var historyKey = $"discord-chat:{discordUserId}";

        // Nếu đang chờ người dùng xác nhận 1 lô lịch từ tin nhắn trước, tin nhắn này được coi
        // là câu trả lời có/không cho lô đó thay vì được Gemini phân tích lại từ đầu.
        var pendingKey = $"discord-pending-create:{dmChannel.Id}";
        if (cache.TryGetValue<PendingCreate>(pendingKey, out var pending) && pending != null)
        {
            var handled = await HandlePendingConfirmationAsync(
                dmChannel,
                calendarService,
                user,
                cache,
                pendingKey,
                historyKey,
                pending,
                message.Content
            );
            if (handled)
            {
                return;
            }
        }

        var history = cache.Get<List<ChatTurn>>(historyKey) ?? new List<ChatTurn>();

        // Lấy trước các sự kiện sắp tới để AI có ngữ cảnh khi cần sửa/xoá (đối chiếu đúng
        // sự kiện nào đang được nhắc tới), và để kiểm tra trùng lịch mềm lúc tạo mới.
        var existingGoogleEvents = await calendarService.ListEventsAsync(
            user.GoogleAccount!.Id,
            DateTime.UtcNow.AddDays(-1),
            DateTime.UtcNow.AddDays(30)
        );
        var existingRefs = existingGoogleEvents
            .Where(e => e.Id != null && e.Start?.DateTimeDateTimeOffset != null)
            .Select(e => new ExistingEventRef(
                e.Id!,
                e.Summary ?? "(không tên)",
                e.Start!.DateTimeDateTimeOffset!.Value.UtcDateTime
            ))
            .ToList();

        // Loại tuỳ chỉnh người dùng tạo trên web cũng phải cho AI biết, không chỉ 4 loại mặc định.
        var customCategories = await categoryAppService.GetCustomCategoriesAsync(user.SupabaseUserId!.Value);
        var availableCategories = CategoryLabels
            .Select(kv => new CategoryOption(kv.Key, kv.Value))
            .Concat(customCategories.Select(c => new CategoryOption(c.Key, c.Label)))
            .ToList();

        CalendarIntentResult intent;
        try
        {
            intent = await intentService.ParseAsync(message.Content, history, existingRefs, availableCategories);
        }
        catch (GeminiQuotaExceededException)
        {
            await dmChannel.SendMessageAsync(
                "Mình đã dùng hết hạn mức miễn phí Gemini cho khoảng thời gian này rồi, thử lại sau ít phút nhé."
            );
            return;
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Lỗi gọi Gemini: {ex.Message}");
            await dmChannel.SendMessageAsync(
                "Mình đang gặp sự cố khi xử lý tin nhắn, thử lại sau nhé."
            );
            return;
        }

        var reply = string.IsNullOrWhiteSpace(intent.Reply)
            ? "Mình chưa hiểu rõ ý bạn, thử nói lại cụ thể hơn nhé."
            : intent.Reply;

        // Lưu lại lượt hội thoại này để tin nhắn tiếp theo (nếu có) hiểu được ngữ cảnh —
        // chỉ giữ ~5 lượt gần nhất, tự hết hạn sau 15 phút không nhắn tiếp.
        history.Add(new ChatTurn("user", message.Content));
        history.Add(new ChatTurn("model", reply));
        if (history.Count > 10)
        {
            history.RemoveRange(0, history.Count - 10);
        }
        cache.Set(historyKey, history, TimeSpan.FromMinutes(15));

        if (!intent.Success)
        {
            await dmChannel.SendMessageAsync(reply);
            return;
        }

        switch (intent.Intent)
        {
            case "create":
                await HandleCreateIntentAsync(
                    dmChannel,
                    calendarService,
                    user,
                    intent,
                    reply,
                    existingGoogleEvents,
                    cache,
                    historyKey,
                    message.Content
                );
                break;
            case "update":
                await HandleUpdateIntentAsync(dmChannel, calendarService, user, intent, reply, existingGoogleEvents);
                cache.Remove(historyKey);
                break;
            case "delete":
                await HandleDeleteIntentAsync(dmChannel, calendarService, user, intent, reply);
                cache.Remove(historyKey);
                break;
            default:
                await dmChannel.SendMessageAsync(reply);
                break;
        }
    }

    // Lô lịch đang chờ người dùng xác nhận trước khi thực sự tạo lên Google Calendar.
    private record PendingCreate(List<CalendarIntentEvent> Events, string Reply);

    private static readonly string[] ConfirmWords =
    {
        "có",
        "ừ",
        "ok",
        "okay",
        "oke",
        "đúng",
        "chuẩn",
        "xác nhận",
        "duyệt",
        "tạo đi",
        "yes",
    };
    private static readonly string[] DeclineWords =
    {
        "không",
        "khong",
        "huỷ",
        "hủy",
        "sai",
        "cancel",
        "no",
        "đừng",
        "thôi",
    };

    private async Task HandleCreateIntentAsync(
        IDMChannel dmChannel,
        IGoogleCalendarService calendarService,
        User user,
        CalendarIntentResult intent,
        string reply,
        IReadOnlyList<Event> existingGoogleEvents,
        IMemoryCache cache,
        string historyKey,
        string rawMessage
    )
    {
        if (intent.Events.Count == 0)
        {
            await dmChannel.SendMessageAsync(reply);
            return;
        }

        // Chặn dán trùng: nếu đúng y hệt nội dung này vừa được dùng để tạo lịch gần đây,
        // báo lại thay vì tạo trùng thêm lần nữa.
        var duplicateKey = $"discord-lastcreate:{dmChannel.Id}";
        if (
            cache.TryGetValue<string>(duplicateKey, out var lastCreateMessage)
            && lastCreateMessage == rawMessage
        )
        {
            cache.Remove(duplicateKey);
            await dmChannel.SendMessageAsync(
                "Mình thấy bạn vừa gửi y hệt nội dung này gần đây rồi — để tránh tạo trùng lịch nên mình bỏ qua lần này. Nếu vẫn muốn tạo, gửi lại lần nữa nhé."
            );
            return;
        }
        cache.Set(duplicateKey, rawMessage, TimeSpan.FromMinutes(3));

        // Nhiều lịch cùng lúc (dán thời khoá biểu...) hoặc AI tự thấy tin nhắn rối/không chắc
        // chắn 100% -> hỏi lại cho chắc trước khi ghi thật lên Calendar, thay vì tạo luôn.
        var needsConfirmation = intent.Events.Count > 1 || intent.NeedsConfirmation;
        if (needsConfirmation)
        {
            var pendingKey = $"discord-pending-create:{dmChannel.Id}";
            cache.Set(pendingKey, new PendingCreate(intent.Events, reply), TimeSpan.FromMinutes(10));

            var preview = BuildEventsPreview(intent.Events);
            await dmChannel.SendMessageAsync(
                $"{reply}\n\nMình hiểu là bạn muốn tạo {intent.Events.Count} việc sau:\n{preview}\n\n"
                    + "Xác nhận giúp mình nhé — nhắn \"có\" để tạo, \"không\" để huỷ."
            );
            return;
        }

        await CreateEventsAsync(dmChannel, calendarService, user, intent.Events, reply, existingGoogleEvents, cache, historyKey);
    }

    private async Task<bool> HandlePendingConfirmationAsync(
        IDMChannel dmChannel,
        IGoogleCalendarService calendarService,
        User user,
        IMemoryCache cache,
        string pendingKey,
        string historyKey,
        PendingCreate pending,
        string rawMessage
    )
    {
        var normalized = rawMessage.Trim().ToLowerInvariant();
        // Chỉ coi là trả lời có/không khi tin nhắn ngắn gọn — tránh trường hợp người dùng dán
        // lại nguyên 1 đoạn dài (ví dụ gửi lại thời khoá biểu) mà tình cờ có chứa từ "có".
        var isShortReply = normalized.Length <= 20;
        var isConfirm = isShortReply && ConfirmWords.Any(w => normalized.Contains(w));
        var isDecline = isShortReply && DeclineWords.Any(w => normalized.Contains(w));

        if (isConfirm && !isDecline)
        {
            cache.Remove(pendingKey);

            // Lấy lại sự kiện hiện có mới nhất để kiểm tra trùng lịch cho chuẩn, thay vì dùng
            // dữ liệu cũ từ lúc hỏi xác nhận (có thể đã lệch vài phút).
            var existingGoogleEvents = await calendarService.ListEventsAsync(
                user.GoogleAccount!.Id,
                DateTime.UtcNow.AddDays(-1),
                DateTime.UtcNow.AddDays(30)
            );

            await CreateEventsAsync(
                dmChannel,
                calendarService,
                user,
                pending.Events,
                pending.Reply,
                existingGoogleEvents,
                cache,
                historyKey
            );
            return true;
        }

        if (isDecline && !isConfirm)
        {
            cache.Remove(pendingKey);
            await dmChannel.SendMessageAsync(
                "Ok, mình huỷ không tạo lịch đó nữa nhé. Bạn nhắn lại nếu muốn tạo lịch khác."
            );
            return true;
        }

        // Không rõ là đồng ý hay từ chối -> bỏ trạng thái chờ, để tin nhắn này được xử lý như
        // một yêu cầu hoàn toàn mới thay vì cứ hỏi lại "có"/"không" mãi.
        cache.Remove(pendingKey);
        return false;
    }

    private async Task CreateEventsAsync(
        IDMChannel dmChannel,
        IGoogleCalendarService calendarService,
        User user,
        IReadOnlyList<CalendarIntentEvent> events,
        string reply,
        IReadOnlyList<Event> existingGoogleEvents,
        IMemoryCache cache,
        string historyKey
    )
    {
        var created = 0;
        string? firstLink = null;
        var conflictNotes = new List<string>();

        foreach (var ev in events)
        {
            // Cảnh báo trùng lịch mềm — vẫn tạo bình thường, chỉ báo cho người dùng biết.
            var conflict = existingGoogleEvents.FirstOrDefault(existing =>
            {
                var exStart = existing.Start?.DateTimeDateTimeOffset?.UtcDateTime;
                var exEnd = existing.End?.DateTimeDateTimeOffset?.UtcDateTime;
                return exStart.HasValue && exEnd.HasValue && ev.Start < exEnd && ev.End > exStart;
            });
            if (conflict != null)
            {
                conflictNotes.Add($"\"{ev.Title}\" trùng giờ với \"{conflict.Summary}\"");
            }

            var input = new CalendarEventInput
            {
                Title = ev.Title,
                Description = ev.Description,
                Start = ev.Start,
                End = ev.End,
                Source = "discord",
                Category = ev.Category,
                ReminderMinutes = ev.ReminderMinutes ?? 30,
                // Lớp an toàn: chỉ thật sự lặp lại khi AI có kèm điểm dừng rõ ràng — không tin
                // tưởng tuyệt đối vào AI, tránh tạo lịch lặp vô thời hạn ngoài ý muốn.
                Recurring = ev.Recurring
                    && (ev.RecurrenceUntil.HasValue || ev.RecurrenceCount.HasValue),
                RecurrenceUntil = ev.RecurrenceUntil,
                RecurrenceCount = ev.RecurrenceCount,
            };

            try
            {
                var createdEvent = await calendarService.CreateEventAsync(user.GoogleAccount!.Id, input);
                created++;
                firstLink ??= createdEvent.HtmlLink;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Lỗi tạo sự kiện \"{ev.Title}\": {ex.Message}");
            }
        }

        if (created == 0)
        {
            await dmChannel.SendMessageAsync(
                "Xin lỗi bạn, mình vừa gặp sự cố khi tạo lịch — thử lại giúp mình sau nhé."
            );
            return;
        }

        // Đã tạo xong — chủ đề coi như kết thúc, xoá ngữ cảnh để tin nhắn tiếp theo bắt đầu mới.
        cache.Remove(historyKey);

        var summary =
            created < events.Count
                ? $"{reply}\n(Tạo được {created}/{events.Count} việc, vài việc bị lỗi bạn kiểm tra lại giúp mình nhé.)"
                : reply;

        if (conflictNotes.Count > 0)
        {
            summary += $"\nLưu ý: {string.Join("; ", conflictNotes)}.";
        }

        await dmChannel.SendMessageAsync(firstLink != null ? $"{summary}\n{firstLink}" : summary);
    }

    private string BuildEventsPreview(IReadOnlyList<CalendarIntentEvent> events)
    {
        var lines = events.Select(
            (ev, i) =>
            {
                var startVn = TimeZoneInfo.ConvertTimeFromUtc(ev.Start, VnTimeZone);
                var endVn = TimeZoneInfo.ConvertTimeFromUtc(ev.End, VnTimeZone);
                var timeText =
                    startVn.Date == endVn.Date
                        ? $"{startVn:dd/MM HH:mm} - {endVn:HH:mm}"
                        : $"{startVn:dd/MM HH:mm} - {endVn:dd/MM HH:mm}";
                var categoryLabel = ev.Category != null
                    ? CategoryLabels.GetValueOrDefault(ev.Category, ev.Category)
                    : null;
                var suffix = categoryLabel != null ? $" [{categoryLabel}]" : "";
                return $"{i + 1}. {ev.Title} — {timeText}{suffix}";
            }
        );
        return string.Join("\n", lines);
    }

    private async Task HandleUpdateIntentAsync(
        IDMChannel dmChannel,
        IGoogleCalendarService calendarService,
        User user,
        CalendarIntentResult intent,
        string reply,
        IReadOnlyList<Event> existingGoogleEvents
    )
    {
        var original = existingGoogleEvents.FirstOrDefault(e => e.Id == intent.TargetEventId);
        if (string.IsNullOrEmpty(intent.TargetEventId) || original == null)
        {
            await dmChannel.SendMessageAsync(reply);
            return;
        }

        string? originalCategory = null;
        original.ExtendedProperties?.Private__?.TryGetValue("category", out originalCategory);

        var input = new CalendarEventInput
        {
            Title = intent.Update?.Title ?? original.Summary ?? "Sự kiện",
            Description = intent.Update?.Description ?? original.Description,
            Start = intent.Update?.Start ?? original.Start?.DateTimeDateTimeOffset?.UtcDateTime ?? DateTime.UtcNow,
            End = intent.Update?.End ?? original.End?.DateTimeDateTimeOffset?.UtcDateTime ?? DateTime.UtcNow.AddHours(1),
            Source = "discord",
            Category = intent.Update?.Category ?? originalCategory,
            ReminderMinutes = intent.Update?.ReminderMinutes,
        };

        try
        {
            var updatedEvent = await calendarService.UpdateEventAsync(
                user.GoogleAccount!.Id,
                intent.TargetEventId,
                input
            );
            await dmChannel.SendMessageAsync($"{reply}\n{updatedEvent.HtmlLink}");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Lỗi sửa sự kiện {intent.TargetEventId}: {ex.Message}");
            await dmChannel.SendMessageAsync(
                "Xin lỗi bạn, mình vừa gặp sự cố khi sửa lịch — thử lại sau nhé."
            );
        }
    }

    private async Task HandleDeleteIntentAsync(
        IDMChannel dmChannel,
        IGoogleCalendarService calendarService,
        User user,
        CalendarIntentResult intent,
        string reply
    )
    {
        if (string.IsNullOrEmpty(intent.TargetEventId))
        {
            await dmChannel.SendMessageAsync(reply);
            return;
        }

        try
        {
            await calendarService.DeleteEventAsync(user.GoogleAccount!.Id, intent.TargetEventId);
            await dmChannel.SendMessageAsync(reply);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Lỗi xoá sự kiện {intent.TargetEventId}: {ex.Message}");
            await dmChannel.SendMessageAsync(
                "Xin lỗi bạn, mình vừa gặp sự cố khi xoá lịch — thử lại sau nhé."
            );
        }
    }

    private async Task OnSlashCommandExecuted(SocketSlashCommand command)
    {
        await command.DeferAsync();

        using var scope = _scopeFactory.CreateScope();
        var resolution = await ResolveLinkedUserAsync(command.User.Id, scope);

        if (resolution.ErrorMessage != null)
        {
            await command.FollowupAsync(resolution.ErrorMessage);
            return;
        }

        var user = resolution.User!;

        try
        {
            switch (command.Data.Name)
            {
                case "today":
                    await HandleTodayCommand(command, scope, user);
                    break;
                case "week":
                    await HandleWeekCommand(command, scope, user);
                    break;
                case "stats":
                    await HandleStatsCommand(command, scope, user);
                    break;
                case "help":
                    await command.FollowupAsync(HelpText);
                    break;
                default:
                    await command.FollowupAsync("Lệnh này chưa được hỗ trợ.");
                    break;
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"Lỗi xử lý slash command /{command.Data.Name}: {ex.Message}");
            await command.FollowupAsync("Xin lỗi bạn, mình vừa gặp sự cố — thử lại sau nhé.");
        }
    }

    private async Task HandleTodayCommand(SocketSlashCommand command, IServiceScope scope, User user)
    {
        var calendarService = scope.ServiceProvider.GetRequiredService<IGoogleCalendarService>();

        var nowVn = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, VnTimeZone);
        var fromUtc = TimeZoneInfo.ConvertTimeToUtc(nowVn.Date, VnTimeZone);
        var toUtc = TimeZoneInfo.ConvertTimeToUtc(nowVn.Date.AddDays(1), VnTimeZone);

        var events = await calendarService.ListEventsAsync(user.GoogleAccount!.Id, fromUtc, toUtc);
        var text = FormatEventList(events, "HH:mm", "Hôm nay bạn không có lịch gì cả.");

        await command.FollowupAsync($"Lịch hôm nay:\n{text}");
    }

    private async Task HandleWeekCommand(SocketSlashCommand command, IServiceScope scope, User user)
    {
        var calendarService = scope.ServiceProvider.GetRequiredService<IGoogleCalendarService>();

        var fromUtc = DateTime.UtcNow;
        var toUtc = fromUtc.AddDays(7);

        var events = await calendarService.ListEventsAsync(user.GoogleAccount!.Id, fromUtc, toUtc);
        var text = FormatEventList(events, "HH:mm dd/MM", "7 ngày tới bạn không có lịch gì cả.");

        await command.FollowupAsync($"Lịch 7 ngày tới:\n{text}");
    }

    private async Task HandleStatsCommand(SocketSlashCommand command, IServiceScope scope, User user)
    {
        var statsService = scope.ServiceProvider.GetRequiredService<ICalendarStatsService>();
        var categoryAppService = scope.ServiceProvider.GetRequiredService<ICategoryAppService>();

        var toUtc = DateTime.UtcNow;
        var fromUtc = toUtc.AddDays(-7);

        var stats = await statsService.GetStatsAsync(user.GoogleAccount!.Id, fromUtc, toUtc);

        if (stats.Categories.Count == 0)
        {
            await command.FollowupAsync("7 ngày qua bạn chưa có sự kiện nào có giờ cụ thể để thống kê.");
            return;
        }

        var customCategories = await categoryAppService.GetCustomCategoriesAsync(user.SupabaseUserId!.Value);
        var customLabels = customCategories.ToDictionary(c => c.Key, c => c.Label);

        var lines = stats.Categories.Select(c =>
        {
            var label = CategoryLabels.GetValueOrDefault(
                c.Category,
                customLabels.GetValueOrDefault(c.Category, c.Category)
            );
            return $"- {label}: {c.TotalHours}h ({c.Percentage}%)";
        });

        await command.FollowupAsync(
            $"Thống kê 7 ngày qua — tổng {stats.TotalHours}h, {stats.TotalEvents} sự kiện:\n"
                + string.Join("\n", lines)
        );
    }

    private static string FormatEventList(IReadOnlyList<Event> events, string timeFormat, string emptyMessage)
    {
        if (events.Count == 0)
        {
            return emptyMessage;
        }

        var lines = events
            .Take(15)
            .Select(e =>
            {
                var start = e.Start?.DateTimeDateTimeOffset;
                var timeText = start.HasValue
                    ? TimeZoneInfo.ConvertTime(start.Value, VnTimeZone).ToString(timeFormat)
                    : "Cả ngày";
                return $"- {timeText} {e.Summary}";
            });

        var result = string.Join("\n", lines);
        return events.Count > 15 ? $"{result}\n(và {events.Count - 15} việc khác...)" : result;
    }
}
