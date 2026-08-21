using System;
using System.Collections.Generic;

namespace PCAW_INFRASTRUCTURE.Models;

public partial class GoogleOauthToken
{
    public Guid Id { get; set; }

    public Guid GoogleAccountId { get; set; }

    public string AccessTokenEnc { get; set; } = null!;

    public string RefreshTokenEnc { get; set; } = null!;

    public string TokenType { get; set; } = null!;

    public DateTime ExpiresAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual GoogleAccount GoogleAccount { get; set; } = null!;
}
