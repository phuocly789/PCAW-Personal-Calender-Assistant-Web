public class CategoryStat
{
    public string Category { get; set; } = null!;
    public int EventCount { get; set; }
    public double TotalHours { get; set; }
    public double Percentage { get; set; }
}

public class SourceStat
{
    public string Source { get; set; } = null!;
    public int EventCount { get; set; }
    public double TotalHours { get; set; }
}

public class DailyStat
{
    // Ngày theo giờ Việt Nam (không phải UTC) — khớp với cách người dùng nghĩ về "1 ngày".
    public DateTime Date { get; set; }
    public double TotalHours { get; set; }
    public int EventCount { get; set; }
}

public class CalendarStatsResult
{
    public DateTime From { get; set; }
    public DateTime To { get; set; }
    public double TotalHours { get; set; }
    public int TotalEvents { get; set; }
    public List<CategoryStat> Categories { get; set; } = new();
    public List<SourceStat> Sources { get; set; } = new();
    public List<DailyStat> Daily { get; set; } = new();
}

public interface ICalendarStatsService
{
    Task<CalendarStatsResult> GetStatsAsync(Guid googleAccountId, DateTime from, DateTime to);
}

// Dùng chung cho cả web (CalendarAppService) và Discord bot — tính trực tiếp từ
// GoogleCalendarService, không lưu bản sao riêng trong DB.
public class CalendarStatsService : ICalendarStatsService
{
    private static readonly TimeZoneInfo VnTimeZone = TimeZoneInfo.FindSystemTimeZoneById(
        "SE Asia Standard Time"
    );

    private readonly IGoogleCalendarService _googleCalendarService;

    public CalendarStatsService(IGoogleCalendarService googleCalendarService)
    {
        _googleCalendarService = googleCalendarService;
    }

    public async Task<CalendarStatsResult> GetStatsAsync(
        Guid googleAccountId,
        DateTime from,
        DateTime to
    )
    {
        var events = await _googleCalendarService.ListEventsAsync(googleAccountId, from, to);

        var byCategory = new Dictionary<string, (int Count, double Hours)>();
        var bySource = new Dictionary<string, (int Count, double Hours)>();
        var byDay = new Dictionary<DateTime, (int Count, double Hours)>();
        double totalHours = 0;

        foreach (var googleEvent in events)
        {
            var start = googleEvent.Start?.DateTimeDateTimeOffset;
            var end = googleEvent.End?.DateTimeDateTimeOffset;
            if (start == null || end == null)
            {
                // Bỏ qua sự kiện cả ngày (chỉ có Date, không có giờ cụ thể để tính thời lượng).
                continue;
            }

            var hours = (end.Value - start.Value).TotalHours;
            if (hours <= 0)
            {
                continue;
            }

            var privateProps = googleEvent.ExtendedProperties?.Private__;

            var category = "khac";
            if (
                privateProps != null
                && privateProps.TryGetValue("category", out var cat)
                && !string.IsNullOrEmpty(cat)
            )
            {
                category = cat;
            }

            var source = "khac";
            if (
                privateProps != null
                && privateProps.TryGetValue("source", out var src)
                && !string.IsNullOrEmpty(src)
            )
            {
                source = src;
            }

            var dayVn = TimeZoneInfo.ConvertTime(start.Value, VnTimeZone).Date;

            totalHours += hours;

            byCategory.TryGetValue(category, out var catCurrent);
            byCategory[category] = (catCurrent.Count + 1, catCurrent.Hours + hours);

            bySource.TryGetValue(source, out var srcCurrent);
            bySource[source] = (srcCurrent.Count + 1, srcCurrent.Hours + hours);

            byDay.TryGetValue(dayVn, out var dayCurrent);
            byDay[dayVn] = (dayCurrent.Count + 1, dayCurrent.Hours + hours);
        }

        var categories = byCategory
            .Select(kv => new CategoryStat
            {
                Category = kv.Key,
                EventCount = kv.Value.Count,
                TotalHours = Math.Round(kv.Value.Hours, 1),
                Percentage = totalHours > 0 ? Math.Round(kv.Value.Hours / totalHours * 100, 1) : 0,
            })
            .OrderByDescending(c => c.TotalHours)
            .ToList();

        var sources = bySource
            .Select(kv => new SourceStat
            {
                Source = kv.Key,
                EventCount = kv.Value.Count,
                TotalHours = Math.Round(kv.Value.Hours, 1),
            })
            .OrderByDescending(s => s.TotalHours)
            .ToList();

        var daily = byDay
            .Select(kv => new DailyStat
            {
                Date = kv.Key,
                TotalHours = Math.Round(kv.Value.Hours, 1),
                EventCount = kv.Value.Count,
            })
            .OrderBy(d => d.Date)
            .ToList();

        return new CalendarStatsResult
        {
            From = from,
            To = to,
            TotalHours = Math.Round(totalHours, 1),
            TotalEvents = categories.Sum(c => c.EventCount),
            Categories = categories,
            Sources = sources,
            Daily = daily,
        };
    }
}
