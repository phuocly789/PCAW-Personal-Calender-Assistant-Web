using System;
using System.Collections.Generic;

namespace PCAW_INFRASTRUCTURE.Models;

public partial class GoogleSheetLink
{
    public Guid Id { get; set; }

    public Guid GoogleAccountId { get; set; }

    public string SheetId { get; set; } = null!;

    public string? TemplateVersion { get; set; }

    public string Status { get; set; } = null!;

    public DateTime CreatedAt { get; set; }

    public DateTime? UnlinkedAt { get; set; }

    public virtual GoogleAccount GoogleAccount { get; set; } = null!;

    public virtual ICollection<SheetRowSyncState> SheetRowSyncStates { get; set; } = new List<SheetRowSyncState>();
}
