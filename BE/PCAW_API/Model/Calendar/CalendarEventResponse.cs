namespace PCAW_API.Model.Calendar;

public class CalendarEventAttendee
{
    public string Email { get; set; } = null!;
    public string? DisplayName { get; set; }
    public string? ResponseStatus { get; set; } // "accepted" | "declined" | "tentative" | "needsAction"
}

public class CalendarEventResponse
{
    public string Id { get; set; } = null!;
    public string? Title { get; set; }
    public string? Description { get; set; }
    public DateTime? Start { get; set; }
    public DateTime? End { get; set; }
    public string? Category { get; set; }
    public string? Source { get; set; }
    public string? HtmlLink { get; set; }
    public string? MeetLink { get; set; }
    public List<CalendarEventAttendee> Attendees { get; set; } = new();
}
