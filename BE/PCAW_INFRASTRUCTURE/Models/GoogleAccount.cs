using System;
using System.Collections.Generic;

namespace PCAW_INFRASTRUCTURE.Models;

public partial class GoogleAccount
{
    public Guid Id { get; set; }

    public Guid UserId { get; set; }

    public string GoogleUserId { get; set; } = null!;

    public string GoogleEmailHash { get; set; } = null!;

    public string GrantedScopes { get; set; } = null!;

    public string Status { get; set; } = null!;

    public DateTime ConnectedAt { get; set; }

    public DateTime? RevokedAt { get; set; }

    public virtual ICollection<CalendarEventMetadatum> CalendarEventMetadata { get; set; } = new List<CalendarEventMetadatum>();

    public virtual ICollection<CalendarSyncState> CalendarSyncStates { get; set; } = new List<CalendarSyncState>();

    public virtual GoogleOauthToken? GoogleOauthToken { get; set; }

    public virtual GoogleSheetLink? GoogleSheetLink { get; set; }

    public virtual User User { get; set; } = null!;
}
