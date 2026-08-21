using PCAW_INFRASTRUCTURE.Data;
using PCAW_INFRASTRUCTURE.Models;

public interface ICalendarEventMetadatumRepository : IRepository<CalendarEventMetadatum>
{
    // Add custom methods for Role here if needed
}

public class CalendarEventMetadatumRepository : Repository<CalendarEventMetadatum>, ICalendarEventMetadatumRepository
{
    public CalendarEventMetadatumRepository(PCAWContext context)
        : base(context) { }
}
