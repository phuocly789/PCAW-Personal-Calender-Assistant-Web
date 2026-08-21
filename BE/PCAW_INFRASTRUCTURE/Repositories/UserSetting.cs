using PCAW_INFRASTRUCTURE.Data;
using PCAW_INFRASTRUCTURE.Models;

public interface IUserSettingRepository : IRepository<UserSetting>
{
    // Add custom methods for Role here if needed
}

public class UserSettingRepository : Repository<UserSetting>, IUserSettingRepository
{
    public UserSettingRepository(PCAWContext context)
        : base(context) { }
}
