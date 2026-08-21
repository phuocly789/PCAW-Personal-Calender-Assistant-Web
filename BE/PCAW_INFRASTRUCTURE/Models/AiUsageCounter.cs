using System;
using System.Collections.Generic;

namespace PCAW_INFRASTRUCTURE.Models;

public partial class AiUsageCounter
{
    public Guid Id { get; set; }

    public string Model { get; set; } = null!;

    public string PeriodType { get; set; } = null!;

    public string PeriodKey { get; set; } = null!;

    public int CallCount { get; set; }

    public DateTime UpdatedAt { get; set; }
}
