using Google.Apis.Calendar.v3.Data;
using Microsoft.EntityFrameworkCore;
using PCAW_API.Model.Calendar;

public interface ICalendarAppService
{
    Task<IReadOnlyList<Event>> ListEventsAsync(Guid supabaseUserId, DateTime from, DateTime to);
    Task<Event> CreateEventAsync(Guid supabaseUserId, CalendarEventRequest request);
    Task<Event> UpdateEventAsync(Guid supabaseUserId, string eventId, CalendarEventRequest request);
    Task DeleteEventAsync(Guid supabaseUserId, string eventId);
    Task<CalendarStatsResult> GetStatsAsync(Guid supabaseUserId, DateTime from, DateTime to);
}

public class CalendarAppService : ICalendarAppService
{
    private readonly IUserRepository _userRepository;
    private readonly IGoogleCalendarService _googleCalendarService;
    private readonly ICalendarStatsService _calendarStatsService;

    public CalendarAppService(
        IUserRepository userRepository,
        IGoogleCalendarService googleCalendarService,
        ICalendarStatsService calendarStatsService
    )
    {
        _userRepository = userRepository;
        _googleCalendarService = googleCalendarService;
        _calendarStatsService = calendarStatsService;
    }

    public async Task<IReadOnlyList<Event>> ListEventsAsync(
        Guid supabaseUserId,
        DateTime from,
        DateTime to
    )
    {
        var googleAccountId = await ResolveGoogleAccountIdAsync(supabaseUserId);
        return await _googleCalendarService.ListEventsAsync(googleAccountId, from, to);
    }

    public async Task<Event> CreateEventAsync(Guid supabaseUserId, CalendarEventRequest request)
    {
        var googleAccountId = await ResolveGoogleAccountIdAsync(supabaseUserId);
        var input = MapToInput(request);

        return await _googleCalendarService.CreateEventAsync(googleAccountId, input);
    }

    public async Task<Event> UpdateEventAsync(
        Guid supabaseUserId,
        string eventId,
        CalendarEventRequest request
    )
    {
        var googleAccountId = await ResolveGoogleAccountIdAsync(supabaseUserId);
        var input = MapToInput(request);

        return await _googleCalendarService.UpdateEventAsync(googleAccountId, eventId, input);
    }

    public async Task DeleteEventAsync(Guid supabaseUserId, string eventId)
    {
        var googleAccountId = await ResolveGoogleAccountIdAsync(supabaseUserId);
        await _googleCalendarService.DeleteEventAsync(googleAccountId, eventId);
    }

    public async Task<CalendarStatsResult> GetStatsAsync(
        Guid supabaseUserId,
        DateTime from,
        DateTime to
    )
    {
        var googleAccountId = await ResolveGoogleAccountIdAsync(supabaseUserId);
        return await _calendarStatsService.GetStatsAsync(googleAccountId, from, to);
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

    private static CalendarEventInput MapToInput(CalendarEventRequest request)
    {
        return new CalendarEventInput
        {
            Title = request.Title,
            Description = request.Description,
            Start = request.Start,
            End = request.End,
            Source = "web",
            Category = request.Category,
            ReminderMinutes = request.ReminderMinutes,
            EnableMeet = request.EnableMeet,
            Attendees = request.Attendees,
        };
    }
}
