using System;
using System.Collections.Generic;

namespace PCAW_INFRASTRUCTURE.Models;

public partial class CalendarSyncState
{
    public Guid Id { get; set; }

    public Guid GoogleAccountId { get; set; }

    public string CalendarId { get; set; } = null!;

    public string? SyncToken { get; set; }

    public string? WatchChannelId { get; set; }

    public string? WatchResourceId { get; set; }

    public DateTime? WatchExpiresAt { get; set; }

    public DateTime? LastSyncedAt { get; set; }

    public virtual GoogleAccount GoogleAccount { get; set; } = null!;
}
