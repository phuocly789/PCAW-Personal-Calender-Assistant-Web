using System;
using System.Collections.Generic;

namespace PCAW_INFRASTRUCTURE.Models;

public partial class User
{
    public Guid Id { get; set; }

    public string? DiscordUserId { get; set; }

    public string? DiscordUsername { get; set; }

    public string? Email { get; set; }

    public string Role { get; set; } = null!;

    public bool IsActive { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public Guid? SupabaseUserId { get; set; }

    public virtual GoogleAccount? GoogleAccount { get; set; }

    public virtual UserSetting? UserSetting { get; set; }
}
