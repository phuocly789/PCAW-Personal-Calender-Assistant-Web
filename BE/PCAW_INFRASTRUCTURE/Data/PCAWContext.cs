using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore;
using PCAW_INFRASTRUCTURE.Models;

namespace PCAW_INFRASTRUCTURE.Data;

public partial class PCAWContext : DbContext
{
    public PCAWContext()
    {
    }

    public PCAWContext(DbContextOptions<PCAWContext> options)
        : base(options)
    {
    }

    public virtual DbSet<AiUsageCounter> AiUsageCounters { get; set; }

    public virtual DbSet<CalendarEventMetadatum> CalendarEventMetadata { get; set; }

    public virtual DbSet<CalendarSyncState> CalendarSyncStates { get; set; }

    public virtual DbSet<GoogleAccount> GoogleAccounts { get; set; }

    public virtual DbSet<GoogleOauthToken> GoogleOauthTokens { get; set; }

    public virtual DbSet<GoogleSheetLink> GoogleSheetLinks { get; set; }

    public virtual DbSet<SheetRowSyncState> SheetRowSyncStates { get; set; }

    public virtual DbSet<User> Users { get; set; }

    public virtual DbSet<UserSetting> UserSettings { get; set; }

    protected override void OnConfiguring(DbContextOptionsBuilder optionsBuilder)
    {
        if (!optionsBuilder.IsConfigured)
        {
            throw new InvalidOperationException(
                "Chưa được cấu hình."
            );
        }
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder
            .HasPostgresEnum("auth", "aal_level", new[] { "aal1", "aal2", "aal3" })
            .HasPostgresEnum("auth", "code_challenge_method", new[] { "s256", "plain" })
            .HasPostgresEnum("auth", "factor_status", new[] { "unverified", "verified" })
            .HasPostgresEnum("auth", "factor_type", new[] { "totp", "webauthn", "phone" })
            .HasPostgresEnum("auth", "oauth_authorization_status", new[] { "pending", "approved", "denied", "expired" })
            .HasPostgresEnum("auth", "oauth_client_type", new[] { "public", "confidential" })
            .HasPostgresEnum("auth", "oauth_registration_type", new[] { "dynamic", "manual" })
            .HasPostgresEnum("auth", "oauth_response_type", new[] { "code" })
            .HasPostgresEnum("auth", "one_time_token_type", new[] { "confirmation_token", "reauthentication_token", "recovery_token", "email_change_token_new", "email_change_token_current", "phone_change_token" })
            .HasPostgresEnum("realtime", "action", new[] { "INSERT", "UPDATE", "DELETE", "TRUNCATE", "ERROR" })
            .HasPostgresEnum("realtime", "equality_op", new[] { "eq", "neq", "lt", "lte", "gt", "gte", "in", "like", "ilike", "is", "match", "imatch", "isdistinct" })
            .HasPostgresEnum("storage", "buckettype", new[] { "STANDARD", "ANALYTICS", "VECTOR" })
            .HasPostgresExtension("extensions", "pg_stat_statements")
            .HasPostgresExtension("extensions", "pgcrypto")
            .HasPostgresExtension("extensions", "uuid-ossp")
            .HasPostgresExtension("vault", "supabase_vault");

        modelBuilder.Entity<AiUsageCounter>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("AiUsageCounter_pkey");

            entity.ToTable("AiUsageCounter");

            entity.HasIndex(e => new { e.PeriodType, e.PeriodKey }, "IX_AiUsageCounter_Period");

            entity.HasIndex(e => new { e.Model, e.PeriodType, e.PeriodKey }, "UQ_AiUsageCounter_Model_Period").IsUnique();

            entity.Property(e => e.Id).HasDefaultValueSql("gen_random_uuid()");
            entity.Property(e => e.CallCount).HasDefaultValue(0);
            entity.Property(e => e.Model).HasMaxLength(50);
            entity.Property(e => e.PeriodKey).HasMaxLength(20);
            entity.Property(e => e.PeriodType)
                .HasMaxLength(10)
                .HasDefaultValueSql("'day'::character varying");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("now()");
        });

        modelBuilder.Entity<CalendarEventMetadatum>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("CalendarEventMetadata_pkey");

            entity.HasIndex(e => e.Category, "IX_CalendarEventMetadata_Category");

            entity.HasIndex(e => e.GoogleAccountId, "IX_CalendarEventMetadata_GoogleAccountId");

            entity.HasIndex(e => e.Source, "IX_CalendarEventMetadata_Source");

            entity.HasIndex(e => new { e.GoogleAccountId, e.CalendarId, e.GoogleEventId }, "UQ_CalendarEventMetadata_Event").IsUnique();

            entity.Property(e => e.Id).HasDefaultValueSql("gen_random_uuid()");
            entity.Property(e => e.CalendarId)
                .HasMaxLength(255)
                .HasDefaultValueSql("'primary'::character varying");
            entity.Property(e => e.Category).HasMaxLength(50);
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("now()");
            entity.Property(e => e.GoogleEventId).HasMaxLength(255);
            entity.Property(e => e.Source).HasMaxLength(20);
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("now()");

            entity.HasOne(d => d.GoogleAccount).WithMany(p => p.CalendarEventMetadata)
                .HasForeignKey(d => d.GoogleAccountId)
                .HasConstraintName("FK_CalendarEventMetadata_GoogleAccount");
        });

        modelBuilder.Entity<CalendarSyncState>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("CalendarSyncState_pkey");

            entity.ToTable("CalendarSyncState");

            entity.HasIndex(e => e.GoogleAccountId, "IX_CalendarSyncState_GoogleAccountId");

            entity.HasIndex(e => new { e.GoogleAccountId, e.CalendarId }, "UQ_CalendarSyncState_Account_Calendar").IsUnique();

            entity.Property(e => e.Id).HasDefaultValueSql("gen_random_uuid()");
            entity.Property(e => e.CalendarId)
                .HasMaxLength(255)
                .HasDefaultValueSql("'primary'::character varying");
            entity.Property(e => e.WatchChannelId).HasMaxLength(255);
            entity.Property(e => e.WatchResourceId).HasMaxLength(255);

            entity.HasOne(d => d.GoogleAccount).WithMany(p => p.CalendarSyncStates)
                .HasForeignKey(d => d.GoogleAccountId)
                .HasConstraintName("FK_CalendarSyncState_GoogleAccount");
        });

        modelBuilder.Entity<GoogleAccount>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("GoogleAccount_pkey");

            entity.ToTable("GoogleAccount");

            entity.HasIndex(e => e.GoogleUserId, "GoogleAccount_GoogleUserId_key").IsUnique();

            entity.HasIndex(e => e.UserId, "GoogleAccount_UserId_key").IsUnique();

            entity.HasIndex(e => e.Status, "IX_GoogleAccount_Status");

            entity.HasIndex(e => e.UserId, "IX_GoogleAccount_UserId");

            entity.Property(e => e.Id).HasDefaultValueSql("gen_random_uuid()");
            entity.Property(e => e.ConnectedAt).HasDefaultValueSql("now()");
            entity.Property(e => e.GoogleEmailHash).HasMaxLength(255);
            entity.Property(e => e.GoogleUserId).HasMaxLength(255);
            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasDefaultValueSql("'connected'::character varying");

            entity.HasOne(d => d.User).WithOne(p => p.GoogleAccount)
                .HasForeignKey<GoogleAccount>(d => d.UserId)
                .HasConstraintName("FK_GoogleAccount_User");
        });

        modelBuilder.Entity<GoogleOauthToken>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("GoogleOAuthToken_pkey");

            entity.ToTable("GoogleOAuthToken");

            entity.HasIndex(e => e.GoogleAccountId, "GoogleOAuthToken_GoogleAccountId_key").IsUnique();

            entity.Property(e => e.Id).HasDefaultValueSql("gen_random_uuid()");
            entity.Property(e => e.TokenType)
                .HasMaxLength(20)
                .HasDefaultValueSql("'Bearer'::character varying");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("now()");

            entity.HasOne(d => d.GoogleAccount).WithOne(p => p.GoogleOauthToken)
                .HasForeignKey<GoogleOauthToken>(d => d.GoogleAccountId)
                .HasConstraintName("FK_GoogleOAuthToken_GoogleAccount");
        });

        modelBuilder.Entity<GoogleSheetLink>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("GoogleSheetLink_pkey");

            entity.ToTable("GoogleSheetLink");

            entity.HasIndex(e => e.GoogleAccountId, "GoogleSheetLink_GoogleAccountId_key").IsUnique();

            entity.HasIndex(e => e.SheetId, "GoogleSheetLink_SheetId_key").IsUnique();

            entity.HasIndex(e => e.GoogleAccountId, "IX_GoogleSheetLink_GoogleAccountId");

            entity.HasIndex(e => e.Status, "IX_GoogleSheetLink_Status");

            entity.Property(e => e.Id).HasDefaultValueSql("gen_random_uuid()");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("now()");
            entity.Property(e => e.SheetId).HasMaxLength(255);
            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasDefaultValueSql("'linked'::character varying");
            entity.Property(e => e.TemplateVersion).HasMaxLength(20);

            entity.HasOne(d => d.GoogleAccount).WithOne(p => p.GoogleSheetLink)
                .HasForeignKey<GoogleSheetLink>(d => d.GoogleAccountId)
                .HasConstraintName("FK_GoogleSheetLink_GoogleAccount");
        });

        modelBuilder.Entity<SheetRowSyncState>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("SheetRowSyncState_pkey");

            entity.ToTable("SheetRowSyncState");

            entity.HasIndex(e => e.SheetLinkId, "IX_SheetRowSyncState_SheetLinkId");

            entity.HasIndex(e => e.SyncStatus, "IX_SheetRowSyncState_Status");

            entity.HasIndex(e => new { e.SheetLinkId, e.RowKey }, "UQ_SheetRowSyncState_Sheet_Row").IsUnique();

            entity.Property(e => e.Id).HasDefaultValueSql("gen_random_uuid()");
            entity.Property(e => e.GoogleEventId).HasMaxLength(255);
            entity.Property(e => e.LastChangeSource)
                .HasMaxLength(20)
                .HasDefaultValueSql("'user'::character varying");
            entity.Property(e => e.RowKey).HasMaxLength(50);
            entity.Property(e => e.SyncDirection)
                .HasMaxLength(30)
                .HasDefaultValueSql("'sheet_to_calendar'::character varying");
            entity.Property(e => e.SyncStatus)
                .HasMaxLength(20)
                .HasDefaultValueSql("'pending'::character varying");

            entity.HasOne(d => d.SheetLink).WithMany(p => p.SheetRowSyncStates)
                .HasForeignKey(d => d.SheetLinkId)
                .HasConstraintName("FK_SheetRowSyncState_SheetLink");
        });

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("User_pkey");

            entity.ToTable("User");

            entity.HasIndex(e => e.Email, "IX_User_Email");

            entity.HasIndex(e => e.DiscordUserId, "User_DiscordUserId_key").IsUnique();

            entity.HasIndex(e => e.SupabaseUserId, "User_SupabaseUserId_key").IsUnique();

            entity.Property(e => e.Id).HasDefaultValueSql("gen_random_uuid()");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("now()");
            entity.Property(e => e.DiscordUserId).HasMaxLength(32);
            entity.Property(e => e.DiscordUsername).HasMaxLength(100);
            entity.Property(e => e.Email).HasMaxLength(255);
            entity.Property(e => e.IsActive).HasDefaultValue(true);
            entity.Property(e => e.Role)
                .HasMaxLength(20)
                .HasDefaultValueSql("'invited'::character varying");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("now()");
        });

        modelBuilder.Entity<UserSetting>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("UserSetting_pkey");

            entity.ToTable("UserSetting");

            entity.HasIndex(e => e.UserId, "UserSetting_UserId_key").IsUnique();

            entity.Property(e => e.Id).HasDefaultValueSql("gen_random_uuid()");
            entity.Property(e => e.FeatureFlags)
                .HasDefaultValueSql("'{}'::jsonb")
                .HasColumnType("jsonb");
            entity.Property(e => e.ReminderChannel)
                .HasMaxLength(20)
                .HasDefaultValueSql("'discord_dm'::character varying");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("now()");

            entity.HasOne(d => d.User).WithOne(p => p.UserSetting)
                .HasForeignKey<UserSetting>(d => d.UserId)
                .HasConstraintName("FK_UserSetting_User");
        });

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
