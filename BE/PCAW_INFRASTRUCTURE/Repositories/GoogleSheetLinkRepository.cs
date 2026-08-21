using PCAW_INFRASTRUCTURE.Data;
using PCAW_INFRASTRUCTURE.Models;

public interface IGoogleSheetLinkRepository : IRepository<GoogleSheetLink>
{
    // Add custom methods for Role here if needed
}

public class GoogleSheetLinkRepository : Repository<GoogleSheetLink>, IGoogleSheetLinkRepository
{
    public GoogleSheetLinkRepository(PCAWContext context)
        : base(context) { }
}
