using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using PCAW_INFRASTRUCTURE.Models;

public interface IGoogleTokenService
{
    // Trả về access token còn hiệu lực cho GoogleAccount, tự refresh ngầm nếu đã hết hạn.
    Task<string> GetValidAccessTokenAsync(Guid googleAccountId);
}

public class GoogleTokenService : IGoogleTokenService
{
    private static readonly TimeSpan ExpiryBuffer = TimeSpan.FromSeconds(60);

    private readonly IGoogleAccountRepository _googleAccountRepository;
    private readonly IGoogleOauthTokenRepository _googleOauthTokenRepository;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IConfiguration _configuration;
    private readonly IEncryptionService _encryptionService;

    public GoogleTokenService(
        IGoogleAccountRepository googleAccountRepository,
        IGoogleOauthTokenRepository googleOauthTokenRepository,
        IUnitOfWork unitOfWork,
        IConfiguration configuration,
        IEncryptionService encryptionService
    )
    {
        _googleAccountRepository = googleAccountRepository;
        _googleOauthTokenRepository = googleOauthTokenRepository;
        _unitOfWork = unitOfWork;
        _configuration = configuration;
        _encryptionService = encryptionService;
    }

    public async Task<string> GetValidAccessTokenAsync(Guid googleAccountId)
    {
        var token = await _googleOauthTokenRepository
            .GetAll()
            .FirstOrDefaultAsync(t => t.GoogleAccountId == googleAccountId);

        if (token == null)
        {
            throw new NotFoundException("Chưa liên kết tài khoản Google.");
        }

        if (token.ExpiresAt > DateTime.UtcNow.Add(ExpiryBuffer))
        {
            return _encryptionService.Decrypt(token.AccessTokenEnc);
        }

        return await RefreshAsync(googleAccountId, token);
    }

    private async Task<string> RefreshAsync(Guid googleAccountId, GoogleOauthToken token)
    {
        var clientId =
            _configuration["Google:ClientId"]
            ?? throw new InvalidOperationException("Thiếu cấu hình Google:ClientId.");
        var clientSecret =
            _configuration["Google:ClientSecret"]
            ?? throw new InvalidOperationException("Thiếu cấu hình Google:ClientSecret.");

        var refreshToken = _encryptionService.Decrypt(token.RefreshTokenEnc);

        using var httpClient = new HttpClient();
        var response = await httpClient.PostAsync(
            "https://oauth2.googleapis.com/token",
            new FormUrlEncodedContent(
                new Dictionary<string, string>
                {
                    ["client_id"] = clientId,
                    ["client_secret"] = clientSecret,
                    ["refresh_token"] = refreshToken,
                    ["grant_type"] = "refresh_token",
                }
            )
        );

        var body = await response.Content.ReadAsStringAsync();

        if (!response.IsSuccessStatusCode)
        {
            await MarkRevokedAsync(googleAccountId);
            throw new UnauthorizedException(
                "Quyền truy cập Google đã bị thu hồi hoặc hết hạn. Vui lòng đăng nhập lại."
            );
        }

        using var doc = JsonDocument.Parse(body);
        var root = doc.RootElement;

        var newAccessToken = root.GetProperty("access_token").GetString()!;
        var expiresIn = root.TryGetProperty("expires_in", out var exp) ? exp.GetInt32() : 3600;

        token.AccessTokenEnc = _encryptionService.Encrypt(newAccessToken);
        token.ExpiresAt = DateTime.UtcNow.AddSeconds(expiresIn);
        token.UpdatedAt = DateTime.UtcNow;

        // Google chỉ trả lại refresh_token mới khi có xoay vòng (không phải lúc nào cũng có).
        if (
            root.TryGetProperty("refresh_token", out var newRefreshToken)
            && newRefreshToken.ValueKind == JsonValueKind.String
        )
        {
            token.RefreshTokenEnc = _encryptionService.Encrypt(newRefreshToken.GetString()!);
        }

        await _googleOauthTokenRepository.Update(token);
        await _unitOfWork.SaveChangesAsync();

        return newAccessToken;
    }

    private async Task MarkRevokedAsync(Guid googleAccountId)
    {
        var account = await _googleAccountRepository
            .GetAll()
            .FirstOrDefaultAsync(a => a.Id == googleAccountId);

        if (account == null || account.Status == "revoked")
        {
            return;
        }

        account.Status = "revoked";
        account.RevokedAt = DateTime.UtcNow;

        await _googleAccountRepository.Update(account);
        await _unitOfWork.SaveChangesAsync();
    }
}
