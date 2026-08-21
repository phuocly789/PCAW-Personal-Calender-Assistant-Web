using Discord.WebSocket;

public class GuildMembershipService
{
    private readonly DiscordSocketClient _client;
    private readonly ulong _guildId;

    public GuildMembershipService(DiscordSocketClient client, IConfiguration configuration)
    {
        _client = client;
        _guildId = configuration.GetValue<ulong>("Discord:GuildId");
    }

    public async Task<bool> IsUserInGuildAsync(ulong discordUserId)
    {
        var guild = _client.GetGuild(_guildId);
        if (guild == null)
        {
            return false;
        }

        var cachedUser = guild.GetUser(discordUserId);
        if (cachedUser != null)
        {
            return true;
        }

        try
        {
            await foreach (var users in guild.GetUsersAsync())
            {
                if (users.Any(user => user.Id == discordUserId))
                {
                    return true;
                }
            }
            return false;
        }
        catch
        {
            return false;
        }
    }

    public string GetInviteHint() =>
        $"Vui lòng tham gia server Discord chính thức của ứng dụng để nhận thông báo.";
}
