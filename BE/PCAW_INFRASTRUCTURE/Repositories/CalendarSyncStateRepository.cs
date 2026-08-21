using PCAW_INFRASTRUCTURE.Data;
using PCAW_INFRASTRUCTURE.Models;

public interface ICalendarSyncStateRepository : IRepository<CalendarSyncState>
{
    // Add custom methods for Role here if needed
}

public class CalendarSyncStateRepository : Repository<CalendarSyncState>, ICalendarSyncStateRepository
{
    public CalendarSyncStateRepository(PCAWContext context)
        : base(context) { }
}
