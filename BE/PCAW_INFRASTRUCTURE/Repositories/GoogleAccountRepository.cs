using PCAW_INFRASTRUCTURE.Data;
using PCAW_INFRASTRUCTURE.Models;

public interface IGoogleAccountRepository : IRepository<GoogleAccount>
{
    // Add custom methods for Role here if needed
}

public class GoogleAccountRepository : Repository<GoogleAccount>, IGoogleAccountRepository
{
    public GoogleAccountRepository(PCAWContext context)
        : base(context) { }
}
