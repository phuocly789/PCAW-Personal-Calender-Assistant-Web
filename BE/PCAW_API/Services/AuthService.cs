using System.Net.Http.Headers;
using System.Text.Json;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PCAW_INFRASTRUCTURE.Models;

public interface IAuthService
{
    Task<IActionResult> GoogleSyncRequest(GoogleSyncRequest request);
    Task<IActionResult> DiscordSyncRequest(DiscordSyncRequest request);
}

public class AuthService : IAuthService
{
    private readonly IUserRepository _userRepository;
    private readonly IGoogleOauthTokenRepository _googleOauthTokenRepository;
    private readonly IGoogleAccountRepository _googleAccountRepository;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IEncryptionService _encryptionService;

    public AuthService(
        IUserRepository userRepository,
        IGoogleOauthTokenRepository googleOauthTokenRepository,
        IGoogleAccountRepository googleAccountRepository,
        IUnitOfWork unitOfWork,
        IEncryptionService encryptionService
    )
    {
        _userRepository = userRepository;
        _googleOauthTokenRepository = googleOauthTokenRepository;
        _googleAccountRepository = googleAccountRepository;
        _unitOfWork = unitOfWork;
        _encryptionService = encryptionService;
    }

    public async Task<IActionResult> GoogleSyncRequest(GoogleSyncRequest request)
    {
        try
        {
            using var transaction = await _unitOfWork.BeginTransactionAsync();

            var isValid = await VerifyGoogleToken(request.AccessToken);
            if (!isValid)
            {
                throw new UnauthorizedException("Token Google không hợp lệ.");
            }

            // 1. Kiểm tra an toàn khi parse Guid, hoặc lấy từ Supabase/Token tùy cấu trúc thực tế
            if (!Guid.TryParse(request.GoogleUserId, out var userId))
            {
                userId = Guid.NewGuid();
            }

            var user = await _userRepository
                .GetAll()
                .FirstOrDefaultAsync(u => u.Id == userId || u.Email == request.Email); // Nên check thêm Email để tránh tạo trùng user

            if (user == null)
            {
                user = new User
                {
                    Id = userId,
                    SupabaseUserId = userId,
                    DiscordUserId = null,
                    DiscordUsername = null,
                    Email = request.Email,
                    IsActive = true,
                    Role = "invited",
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow,
                };

                await _userRepository.AddAsync(user);
                await _unitOfWork.SaveChangesAsync();
            }

            var googleAccount = await _googleAccountRepository
                .GetAll()
                .FirstOrDefaultAsync(t => t.UserId == user.Id);

            if (googleAccount == null)
            {
                googleAccount = new GoogleAccount
                {
                    UserId = user.Id,
                    GoogleUserId = request.GoogleUserId,
                    GoogleEmailHash = PasswordHelper.HashPassword(request.Email),
                    GrantedScopes = request.Scopes ?? "https://www.googleapis.com/auth/calendar",
                    Status = "connected",
                    ConnectedAt = DateTime.UtcNow,
                    RevokedAt = null,
                };

                await _googleAccountRepository.AddAsync(googleAccount);
                await _unitOfWork.SaveChangesAsync();
            }
            else
            {
                if (googleAccount.Status == "revoked")
                {
                    googleAccount.Status = "connected";
                    googleAccount.RevokedAt = null;

                    await _googleAccountRepository.Update(googleAccount);
                    await _unitOfWork.SaveChangesAsync();
                }
            }

            var encryptedAccessToken = _encryptionService.Encrypt(request.AccessToken);

            var token = await _googleOauthTokenRepository
                .GetAll()
                .FirstOrDefaultAsync(t => t.GoogleAccountId == googleAccount.Id);

            if (token == null)
            {
                // Lần liên kết đầu tiên bắt buộc phải có refresh token (Google chỉ cấp khi
                // consent lần đầu), các lần đăng nhập sau Google có thể không trả lại nữa.
                if (string.IsNullOrEmpty(request.RefreshToken))
                {
                    throw new BadRequestException(
                        "Thiếu refresh token cho lần liên kết Google đầu tiên. Vui lòng thử đăng nhập lại."
                    );
                }

                token = new GoogleOauthToken
                {
                    GoogleAccountId = googleAccount.Id,
                    AccessTokenEnc = encryptedAccessToken,
                    RefreshTokenEnc = _encryptionService.Encrypt(request.RefreshToken),
                    TokenType = "Bearer",
                    ExpiresAt = DateTime.UtcNow.AddSeconds(request.ExpiresIn ?? 3600),
                    UpdatedAt = DateTime.UtcNow,
                };

                await _googleOauthTokenRepository.AddAsync(token);
                await _unitOfWork.SaveChangesAsync();
            }
            else
            {
                token.AccessTokenEnc = encryptedAccessToken;
                if (!string.IsNullOrEmpty(request.RefreshToken))
                {
                    token.RefreshTokenEnc = _encryptionService.Encrypt(request.RefreshToken);
                }
                token.ExpiresAt = DateTime.UtcNow.AddSeconds(request.ExpiresIn ?? 3600);
                token.UpdatedAt = DateTime.UtcNow;

                await _googleOauthTokenRepository.Update(token);
                await _unitOfWork.SaveChangesAsync();
            }

            await transaction.CommitAsync();

            return new OkObjectResult(new { Success = true, Message = "Đồng bộ hóa thành công." });
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[GoogleSyncRequest] Error: {ex.Message}\n{ex.StackTrace}");

            return new ObjectResult(new { Success = false, Message = ex.Message })
            {
                StatusCode = StatusCodes.Status500InternalServerError,
            };
        }
    }

    public async Task<IActionResult> DiscordSyncRequest(DiscordSyncRequest request)
    {
        try
        {
            using var transaction = await _unitOfWork.BeginTransactionAsync();

            //verify access token with Discord API
            var discordProfile = await VerifyDiscordToken(request.AccessToken);

            if (discordProfile == null)
            {
                throw new UnauthorizedException("Token Discord không hợp lệ.");
            }

            if (!Guid.TryParse(request.SupabaseUserId, out var supabaseUserId))
            {
                throw new ArgumentException("SupabaseUserId không hợp lệ.");
            }

            var user = await _userRepository
                .GetAll()
                .FirstOrDefaultAsync(U => U.SupabaseUserId == supabaseUserId);

            if (user == null)
            {
                throw new BadRequestException("Người dùng không tồn tại.");
            }

            //chặn liên kết trùng
            var discordUserId = discordProfile.Id;
            var existingLinkedUser = await _userRepository
                .GetAll()
                .FirstOrDefaultAsync(u =>
                    u.DiscordUserId == discordUserId && u.SupabaseUserId != supabaseUserId
                );

            if (existingLinkedUser != null)
            {
                throw new BadRequestException(
                    "Tài khoản Discord này đã được liên kết với một tài khoản khác."
                );
            }

            //cập nhật user
            user.DiscordUserId = discordUserId;
            user.DiscordUsername = discordProfile.Username;
            user.UpdatedAt = DateTime.UtcNow;

            await _userRepository.Update(user);
            await _unitOfWork.SaveChangesAsync();
            await transaction.CommitAsync();

            return new OkObjectResult(
                new { Success = true, Message = "Kết nối Discord thành công." }
            );
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[DiscordSyncRequest] Error: {ex.Message}\n{ex.StackTrace}");

            return new ObjectResult(new { Success = false, Message = ex.Message })
            {
                StatusCode = StatusCodes.Status500InternalServerError,
            };
        }
    }

    private async Task<bool> VerifyGoogleToken(string accessToken)
    {
        var httpClient = new HttpClient();
        try
        {
            var response = await httpClient.GetAsync(
                $"https://www.googleapis.com/oauth2/v1/tokeninfo?access_token={accessToken}"
            );
            return response.IsSuccessStatusCode;
        }
        catch (Exception ex)
        {
            throw new Exception($"Lỗi khi xác thực token với Google: {ex.Message}");
        }
    }

    private async Task<DiscordProfile?> VerifyDiscordToken(string accessToken)
    {
        var httpClient = new HttpClient();
        try
        {
            var httpRequest = new HttpRequestMessage(
                HttpMethod.Get,
                "https://discord.com/api/users/@me"
            );
            httpRequest.Headers.Authorization = new AuthenticationHeaderValue(
                "Bearer",
                accessToken
            );

            var response = await httpClient.SendAsync(httpRequest);
            if (!response.IsSuccessStatusCode)
            {
                return null;
            }
            var json = await response.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;

            var username =
                root.TryGetProperty("global_name", out var g) && g.ValueKind != JsonValueKind.Null
                    ? g.GetString() ?? string.Empty
                    : root.GetProperty("username").GetString() ?? string.Empty;
            return new DiscordProfile
            {
                Id = root.GetProperty("id").GetString() ?? string.Empty,
                Username = username,
            };
        }
        catch
        {
            return null;
        }
    }
}
