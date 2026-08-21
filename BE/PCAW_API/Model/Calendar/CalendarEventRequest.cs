namespace PCAW_API.Model.Calendar;

public class CalendarEventRequest
{
    public string Title { get; set; } = null!;
    public string? Description { get; set; }
    public DateTime Start { get; set; }
    public DateTime End { get; set; }
    public string? Category { get; set; } // "deadline" | "hoc" | "hop" | ...
    public int? ReminderMinutes { get; set; }
    public bool EnableMeet { get; set; }
    public List<string>? Attendees { get; set; } // email của người tham gia
}
