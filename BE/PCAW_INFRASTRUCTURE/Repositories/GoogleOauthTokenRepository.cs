using PCAW_INFRASTRUCTURE.Data;
using PCAW_INFRASTRUCTURE.Models;

public interface IGoogleOauthTokenRepository : IRepository<GoogleOauthToken>
{
    // Add custom methods for Role here if needed
}

public class GoogleOauthTokenRepository : Repository<GoogleOauthToken>, IGoogleOauthTokenRepository
{
    public GoogleOauthTokenRepository(PCAWContext context)
        : base(context) { }
}
