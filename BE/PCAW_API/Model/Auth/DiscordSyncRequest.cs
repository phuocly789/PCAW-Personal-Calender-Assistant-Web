public class DiscordSyncRequest
{
    public string AccessToken { get; set; } = string.Empty;
    public string SupabaseUserId { get; set; } = string.Empty;
    public string? DiscordUserId { get; set; }
    public string? DiscordUsername { get; set; }
}

public class DiscordProfile()
{
    public string Id { get; set; } = string.Empty;
    public string Username { get; set; } = string.Empty;
}
