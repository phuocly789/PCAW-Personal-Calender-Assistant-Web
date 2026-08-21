using System;
using System.Collections.Generic;

namespace PCAW_INFRASTRUCTURE.Models;

public partial class SheetRowSyncState
{
    public Guid Id { get; set; }

    public Guid SheetLinkId { get; set; }

    public string RowKey { get; set; } = null!;

    public string? GoogleEventId { get; set; }

    public string SyncStatus { get; set; } = null!;

    public string SyncDirection { get; set; } = null!;

    public string LastChangeSource { get; set; } = null!;

    public DateTime? LastSyncedAt { get; set; }

    public virtual GoogleSheetLink SheetLink { get; set; } = null!;
}
