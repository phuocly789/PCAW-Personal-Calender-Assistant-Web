using Google.Apis.Auth.OAuth2;
using Google.Apis.Calendar.v3;
using Google.Apis.Calendar.v3.Data;
using Google.Apis.Services;

public interface IGoogleCalendarService
{
    Task<Event> CreateEventAsync(Guid googleAccountId, CalendarEventInput input);
    Task<Event> UpdateEventAsync(Guid googleAccountId, string eventId, CalendarEventInput input);
    Task DeleteEventAsync(Guid googleAccountId, string eventId);
    Task<IReadOnlyList<Event>> ListEventsAsync(Guid googleAccountId, DateTime from, DateTime to);
    Task<FreeBusyResponse> QueryFreeBusyAsync(Guid googleAccountId, DateTime from, DateTime to);
}

// DTO nội bộ — controller/bot không nên biết về type của Google SDK trực tiếp.
public class CalendarEventInput
{
    public string Title { get; set; } = null!;
    public string? Description { get; set; }
    public DateTime Start { get; set; }
    public DateTime End { get; set; }
    public string TimeZone { get; set; } = "Asia/Ho_Chi_Minh";

    public string? Source { get; set; } // "discord" | "sheet" | "web"
    public string? Category { get; set; } // "deadline" | "hoc" | "hop"

    public int? ReminderMinutes { get; set; }

    // Phục vụ FR-08: tự sinh link Google Meet kèm sự kiện.
    public bool EnableMeet { get; set; }

    // Phục vụ FR-07: lịch lặp lại hàng tuần (thời khoá biểu). Chỉ áp dụng khi Recurring=true;
    // ưu tiên RecurrenceUntil nếu có, không thì dùng RecurrenceCount, không có cả hai thì lặp vô thời hạn.
    public bool Recurring { get; set; }
    public DateTime? RecurrenceUntil { get; set; }
    public int? RecurrenceCount { get; set; }

    // Phục vụ mời người tham gia: email của khách mời. Google tự gửi mail mời khi
    // danh sách này không rỗng.
    public List<string>? Attendees { get; set; }
}

public class GoogleCalendarService : IGoogleCalendarService
{
    private const string CalendarId = "primary";

    private readonly IGoogleTokenService _googleTokenService;

    public GoogleCalendarService(IGoogleTokenService googleTokenService)
    {
        _googleTokenService = googleTokenService;
    }

    public async Task<Event> CreateEventAsync(Guid googleAccountId, CalendarEventInput input)
    {
        var calendarService = await BuildClientAsync(googleAccountId);
        var eventBody = BuildEventBody(input);

        var request = calendarService.Events.Insert(eventBody, CalendarId);
        if (input.EnableMeet)
        {
            request.ConferenceDataVersion = 1;
        }
        if (input.Attendees is { Count: > 0 })
        {
            request.SendUpdates = EventsResource.InsertRequest.SendUpdatesEnum.All;
        }

        return await request.ExecuteAsync();
    }

    public async Task<Event> UpdateEventAsync(
        Guid googleAccountId,
        string eventId,
        CalendarEventInput input
    )
    {
        var calendarService = await BuildClientAsync(googleAccountId);
        var eventBody = BuildEventBody(input);

        var request = calendarService.Events.Patch(eventBody, CalendarId, eventId);
        if (input.EnableMeet)
        {
            request.ConferenceDataVersion = 1;
        }
        if (input.Attendees is { Count: > 0 })
        {
            request.SendUpdates = EventsResource.PatchRequest.SendUpdatesEnum.All;
        }

        return await request.ExecuteAsync();
    }

    public async Task DeleteEventAsync(Guid googleAccountId, string eventId)
    {
        var calendarService = await BuildClientAsync(googleAccountId);
        await calendarService.Events.Delete(CalendarId, eventId).ExecuteAsync();
    }

    public async Task<IReadOnlyList<Event>> ListEventsAsync(
        Guid googleAccountId,
        DateTime from,
        DateTime to
    )
    {
        var calendarService = await BuildClientAsync(googleAccountId);

        var request = calendarService.Events.List(CalendarId);
        request.TimeMinDateTimeOffset = from;
        request.TimeMaxDateTimeOffset = to;
        request.SingleEvents = true;
        request.OrderBy = EventsResource.ListRequest.OrderByEnum.StartTime;

        var result = await request.ExecuteAsync();
        return result.Items?.ToList() ?? new List<Event>();
    }

    public async Task<FreeBusyResponse> QueryFreeBusyAsync(
        Guid googleAccountId,
        DateTime from,
        DateTime to
    )
    {
        var calendarService = await BuildClientAsync(googleAccountId);

        var request = new FreeBusyRequest
        {
            TimeMinDateTimeOffset = from,
            TimeMaxDateTimeOffset = to,
            Items = new List<FreeBusyRequestItem> { new FreeBusyRequestItem { Id = CalendarId } },
        };

        return await calendarService.Freebusy.Query(request).ExecuteAsync();
    }

    // Dựng client SDK mới mỗi lần gọi — token có thể vừa được GoogleTokenService refresh.
    private async Task<CalendarService> BuildClientAsync(Guid googleAccountId)
    {
        var accessToken = await _googleTokenService.GetValidAccessTokenAsync(googleAccountId);
        var credential = GoogleCredential.FromAccessToken(accessToken);

        return new CalendarService(
            new BaseClientService.Initializer
            {
                HttpClientInitializer = credential,
                ApplicationName = "Personal Calendar Assistant",
            }
        );
    }

    private static Event BuildEventBody(CalendarEventInput input)
    {
        var eventBody = new Event
        {
            Summary = input.Title,
            Description = input.Description,
            Start = new EventDateTime
            {
                DateTimeDateTimeOffset = input.Start,
                TimeZone = input.TimeZone,
            },
            End = new EventDateTime
            {
                DateTimeDateTimeOffset = input.End,
                TimeZone = input.TimeZone,
            },
        };

        if (input.Source != null || input.Category != null)
        {
            var privateProperties = new Dictionary<string, string>();
            if (input.Source != null)
                privateProperties["source"] = input.Source;
            if (input.Category != null)
                privateProperties["category"] = input.Category;

            eventBody.ExtendedProperties = new Event.ExtendedPropertiesData
            {
                Private__ = privateProperties,
            };
        }

        if (input.Recurring)
        {
            eventBody.Recurrence = new List<string> { BuildRRule(input) };
        }

        // null = không đụng tới danh sách khách mời hiện có (PATCH giữ nguyên); danh
        // sách rỗng [] = xoá hết khách mời.
        if (input.Attendees != null)
        {
            eventBody.Attendees = input
                .Attendees.Where(email => !string.IsNullOrWhiteSpace(email))
                .Select(email => new EventAttendee { Email = email.Trim() })
                .ToList();
        }

        if (input.EnableMeet)
        {
            eventBody.ConferenceData = new ConferenceData
            {
                CreateRequest = new CreateConferenceRequest
                {
                    RequestId = Guid.NewGuid().ToString(),
                    ConferenceSolutionKey = new ConferenceSolutionKey { Type = "hangoutsMeet" },
                },
            };
        }

        if (input.ReminderMinutes.HasValue)
        {
            eventBody.Reminders = new Event.RemindersData
            {
                UseDefault = false,
                Overrides = new List<EventReminder>
                {
                    new EventReminder
                    {
                        Method = "popup",
                        Minutes = input.ReminderMinutes.Value,
                    },
                },
            };
        }

        return eventBody;
    }

    private static string BuildRRule(CalendarEventInput input)
    {
        var byDay = input.Start.DayOfWeek switch
        {
            DayOfWeek.Monday => "MO",
            DayOfWeek.Tuesday => "TU",
            DayOfWeek.Wednesday => "WE",
            DayOfWeek.Thursday => "TH",
            DayOfWeek.Friday => "FR",
            DayOfWeek.Saturday => "SA",
            DayOfWeek.Sunday => "SU",
            _ => "MO",
        };

        var rule = $"RRULE:FREQ=WEEKLY;BYDAY={byDay}";

        if (input.RecurrenceUntil.HasValue)
        {
            rule += $";UNTIL={input.RecurrenceUntil.Value:yyyyMMdd}T235959Z";
        }
        else if (input.RecurrenceCount.HasValue)
        {
            rule += $";COUNT={input.RecurrenceCount.Value}";
        }

        return rule;
    }
}
