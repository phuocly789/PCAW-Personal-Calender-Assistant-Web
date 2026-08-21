using System;
using System.Collections.Generic;

namespace PCAW_INFRASTRUCTURE.Models;

public partial class UserSetting
{
    public Guid Id { get; set; }

    public Guid UserId { get; set; }

    public TimeOnly? WorkingHoursStart { get; set; }

    public TimeOnly? WorkingHoursEnd { get; set; }

    public string ReminderChannel { get; set; } = null!;

    public string FeatureFlags { get; set; } = null!;

    public DateTime UpdatedAt { get; set; }

    public virtual User User { get; set; } = null!;
}
