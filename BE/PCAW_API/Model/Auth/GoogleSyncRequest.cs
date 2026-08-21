public class GoogleSyncRequest
{
    public string AccessToken { get; set; } = string.Empty;
    public string? RefreshToken { get; set; }
    public string GoogleUserId { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Scopes { get; set; }
    public int? ExpiresIn { get; set; }
}
