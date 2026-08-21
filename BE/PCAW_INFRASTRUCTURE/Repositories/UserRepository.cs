using PCAW_INFRASTRUCTURE.Data;
using PCAW_INFRASTRUCTURE.Models;

public interface IUserRepository : IRepository<User>
{
    // Add custom methods for Role here if needed
}

public class UserRepository : Repository<User>, IUserRepository
{
    public UserRepository(PCAWContext context)
        : base(context) { }
}
