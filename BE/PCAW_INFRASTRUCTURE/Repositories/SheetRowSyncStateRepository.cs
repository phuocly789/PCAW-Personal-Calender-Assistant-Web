using PCAW_INFRASTRUCTURE.Data;
using PCAW_INFRASTRUCTURE.Models;

public interface ISheetRowSyncStateRepository : IRepository<SheetRowSyncState>
{
    // Add custom methods for Role here if needed
}

public class SheetRowSyncStateRepository
    : Repository<SheetRowSyncState>,
        ISheetRowSyncStateRepository
{
    public SheetRowSyncStateRepository(PCAWContext context)
        : base(context) { }
}
