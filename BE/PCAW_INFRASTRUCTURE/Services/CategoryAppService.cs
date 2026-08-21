using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using PCAW_INFRASTRUCTURE.Models;

public class CategoryDto
{
    public string Key { get; set; } = null!;
    public string Label { get; set; } = null!;
    public string Color { get; set; } = null!; // mã hex, ví dụ "#7c4dff"
}

public interface ICategoryAppService
{
    Task<List<CategoryDto>> GetCustomCategoriesAsync(Guid supabaseUserId);
    Task<List<CategoryDto>> SaveCustomCategoriesAsync(Guid supabaseUserId, List<CategoryDto> categories);
}

// Dùng chung cho cả web (CategoryController) và Discord bot (đọc trước khi gọi Gemini để AI
// biết cả loại tuỳ chỉnh, không chỉ 4 loại mặc định) — giống pattern CalendarStatsService.
// Loại tuỳ chỉnh không có bảng riêng — tận dụng cột jsonb UserSetting.FeatureFlags (vốn chưa
// được dùng cho gì cả) để tránh phải thêm bảng mới/migration.
public class CategoryAppService : ICategoryAppService
{
    private readonly IUserRepository _userRepository;
    private readonly IUserSettingRepository _userSettingRepository;
    private readonly IUnitOfWork _unitOfWork;

    public CategoryAppService(
        IUserRepository userRepository,
        IUserSettingRepository userSettingRepository,
        IUnitOfWork unitOfWork
    )
    {
        _userRepository = userRepository;
        _userSettingRepository = userSettingRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<List<CategoryDto>> GetCustomCategoriesAsync(Guid supabaseUserId)
    {
        var settings = await ResolveOrCreateSettingsAsync(supabaseUserId);
        return ReadCustomCategories(settings.FeatureFlags);
    }

    public async Task<List<CategoryDto>> SaveCustomCategoriesAsync(
        Guid supabaseUserId,
        List<CategoryDto> categories
    )
    {
        var normalized = categories
            .Where(c => !string.IsNullOrWhiteSpace(c.Label) && !string.IsNullOrWhiteSpace(c.Color))
            .Select(c => new CategoryDto
            {
                Key = string.IsNullOrWhiteSpace(c.Key) ? SlugifyKey(c.Label) : c.Key.Trim(),
                Label = c.Label.Trim(),
                Color = c.Color.Trim(),
            })
            .ToList();

        var settings = await ResolveOrCreateSettingsAsync(supabaseUserId);

        var root =
            (string.IsNullOrWhiteSpace(settings.FeatureFlags)
                ? null
                : JsonNode.Parse(settings.FeatureFlags) as JsonObject) ?? new JsonObject();

        root["customCategories"] = JsonSerializer.SerializeToNode(normalized);

        settings.FeatureFlags = root.ToJsonString();
        settings.UpdatedAt = DateTime.UtcNow;

        await _userSettingRepository.Update(settings);
        await _unitOfWork.SaveChangesAsync();

        return normalized;
    }

    private async Task<UserSetting> ResolveOrCreateSettingsAsync(Guid supabaseUserId)
    {
        var user = await _userRepository.GetAll().FirstOrDefaultAsync(u => u.SupabaseUserId == supabaseUserId);

        if (user == null)
        {
            throw new NotFoundException("Không tìm thấy người dùng.");
        }

        var settings = await _userSettingRepository.GetAll().FirstOrDefaultAsync(s => s.UserId == user.Id);

        if (settings == null)
        {
            settings = new UserSetting
            {
                Id = Guid.NewGuid(),
                UserId = user.Id,
                ReminderChannel = "discord_dm",
                FeatureFlags = "{}",
                UpdatedAt = DateTime.UtcNow,
            };

            await _userSettingRepository.AddAsync(settings);
            await _unitOfWork.SaveChangesAsync();
        }

        return settings;
    }

    private static List<CategoryDto> ReadCustomCategories(string featureFlagsJson)
    {
        if (string.IsNullOrWhiteSpace(featureFlagsJson))
        {
            return new List<CategoryDto>();
        }

        try
        {
            var root = JsonNode.Parse(featureFlagsJson) as JsonObject;
            var node = root?["customCategories"];
            if (node == null)
            {
                return new List<CategoryDto>();
            }

            return JsonSerializer.Deserialize<List<CategoryDto>>(node.ToJsonString()) ?? new List<CategoryDto>();
        }
        catch (JsonException)
        {
            return new List<CategoryDto>();
        }
    }

    // Sinh key ổn định từ nhãn (bỏ dấu tiếng Việt, khoảng trắng -> gạch nối) để dùng làm
    // giá trị "category" lưu trong ExtendedProperties của Google Calendar event.
    private static string SlugifyKey(string label)
    {
        var normalized = label.Trim().ToLowerInvariant();
        var formD = normalized.Normalize(System.Text.NormalizationForm.FormD);
        var withoutDiacritics = new string(
            formD
                .Where(c =>
                    System.Globalization.CharUnicodeInfo.GetUnicodeCategory(c)
                    != System.Globalization.UnicodeCategory.NonSpacingMark
                )
                .ToArray()
        );
        var slug = System.Text.RegularExpressions.Regex.Replace(
            withoutDiacritics.Replace(" ", "-"),
            "[^a-z0-9-]",
            ""
        );
        return string.IsNullOrEmpty(slug) ? Guid.NewGuid().ToString("N")[..8] : slug;
    }
}
