using System;
using System.Collections.Generic;

namespace PCAW_INFRASTRUCTURE.Models;

public partial class CalendarEventMetadatum
{
    public Guid Id { get; set; }

    public Guid GoogleAccountId { get; set; }

    public string CalendarId { get; set; } = null!;

    public string GoogleEventId { get; set; } = null!;

    public string? Category { get; set; }

    public string Source { get; set; } = null!;

    public DateTime? LastAnalyzedAt { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual GoogleAccount GoogleAccount { get; set; } = null!;
}
