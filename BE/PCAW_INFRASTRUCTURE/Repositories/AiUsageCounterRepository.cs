using PCAW_INFRASTRUCTURE.Data;
using PCAW_INFRASTRUCTURE.Models;

public interface IAiUsageCounterRepository : IRepository<AiUsageCounter>
{
    // Add custom methods for Role here if needed
}

public class AiUsageCounterRepository : Repository<AiUsageCounter>, IAiUsageCounterRepository
{
    public AiUsageCounterRepository(PCAWContext context)
        : base(context) { }
}
