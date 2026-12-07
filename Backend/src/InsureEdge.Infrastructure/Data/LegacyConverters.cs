using System.Globalization;
using System.Text.RegularExpressions;
using InsureEdge.Domain.Enums;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace InsureEdge.Infrastructure.Data;

/// <summary>
/// Value converters for legacy (OutSystems) columns whose SQL type differs from the C# property type,
/// e.g. numbers and dates stored as nvarchar. Referenced by the generated LegacyModelMapping.g.cs.
/// Converters run only for non-null values; EF passes database NULL straight through.
/// Parsing is deliberately tolerant because legacy data was typed in by hand (e.g. " $-   " for zero).
/// </summary>
internal static class LegacyConverters
{
    private static readonly CultureInfo Inv = CultureInfo.InvariantCulture;

    /// <summary>
    /// Time zone the legacy OutSystems server used when it wrote "date" values as UTC text
    /// (local midnight was stored as 18:30 UTC the day before, i.e. UTC+05:30).
    /// </summary>
    internal static readonly TimeZoneInfo LegacyTimeZone = FindLegacyTimeZone();

    public static readonly ValueConverter<long, string> LongAsString =
        new(v => v.ToString(Inv), s => ParseLong(s));

    public static readonly ValueConverter<decimal, string> DecimalAsString =
        new(v => v.ToString(Inv), s => ParseDecimal(s));

    public static readonly ValueConverter<short, int> ShortAsInt =
        new(v => v, i => (short)i);

    public static readonly ValueConverter<DateOnly, string> DateOnlyAsUtcText =
        new(v => DateOnlyToUtcText(v), s => UtcTextToDateOnly(s));

    public static readonly ValueConverter<DateOnly, DateTime> DateOnlyAsDateTime =
        new(v => v.ToDateTime(TimeOnly.MinValue), d => DateOnly.FromDateTime(d));

    public static readonly ValueConverter<TimeOnly, string> TimeOnlyAsLegacyText =
        new(v => TimeToLegacyText(v), s => LegacyTextToTime(s));

    public static readonly ValueConverter<DateTimeOffset, DateTime> DateTimeOffsetAsDate =
        new(v => v.UtcDateTime.Date, d => new DateTimeOffset(DateTime.SpecifyKind(d, DateTimeKind.Utc)));

    public static readonly ValueConverter<DateTimeOffset, DateTime> DateTimeOffsetAsDateTime =
        new(v => v.UtcDateTime, d => new DateTimeOffset(DateTime.SpecifyKind(d, DateTimeKind.Utc)));

    public static readonly ValueConverter<bool, string> BoolAsYesNo =
        new(v => v ? "Yes" : "No", s => IsYes(s));

    public static readonly ValueConverter<string, int> StringAsInt =
        new(v => ParseInt(v), i => i.ToString(Inv));

    public static readonly ValueConverter<string, DateTime> StringAsDate =
        new(v => ParseDate(v), d => d.ToString("yyyy-MM-dd", Inv));

    public static readonly ValueConverter<string, decimal> StringAsDecimal =
        new(v => ParseDecimal(v), d => d.ToString("0.00", Inv));

    public static readonly ValueConverter<GroupStatus, string> GroupStatusAsUpperText =
        new(v => v.ToString().ToUpperInvariant(), s => ParseGroupStatus(s));

    /// <summary>Code uses "Active"/"Inactive"; legacy Template.Status is a bit.</summary>
    public static readonly ValueConverter<string, bool> ActiveTextAsBit =
        new(v => string.Equals(v, "Active", StringComparison.OrdinalIgnoreCase), b => b ? "Active" : "Inactive");

    // OutSystems values → app values on read; the app's own values are written unchanged (see LegacyValues).
    public static readonly ValueConverter<string, string> PolicyTypeFromOutSystems =
        new(v => v, s => InsureEdge.Application.Services.LegacyValues.NormalizePolicyType(s));

    public static readonly ValueConverter<string, string> PolicyStatusFromOutSystems =
        new(v => v, s => InsureEdge.Application.Services.LegacyValues.NormalizePolicyStatus(s));

    public static readonly ValueConverter<string, string> AccountTypeFromOutSystems =
        new(v => v, s => InsureEdge.Application.Services.LegacyValues.NormalizeAccountType(s));

    // ── helpers (static methods so they can be used inside expression trees) ──────────────────────

    internal static long ParseLong(string? s) =>
        long.TryParse(s?.Trim(), NumberStyles.Integer, Inv, out var v) ? v : 0;

    internal static int ParseInt(string? s) =>
        int.TryParse(s?.Trim(), NumberStyles.Integer, Inv, out var v) ? v : 0;

    internal static decimal ParseDecimal(string? s)
    {
        if (string.IsNullOrWhiteSpace(s)) return 0m;
        var cleaned = Regex.Replace(s, @"[\s$,%]", "");
        if (cleaned is "" or "-") return 0m; // Excel's accounting zero " $-   "
        return decimal.TryParse(cleaned, NumberStyles.Number, Inv, out var v) ? v : 0m;
    }

    internal static bool IsYes(string? s) =>
        s is not null && (s.Trim().Equals("Yes", StringComparison.OrdinalIgnoreCase)
                          || s.Trim().Equals("True", StringComparison.OrdinalIgnoreCase) || s.Trim() == "1");

    internal static DateTime ParseDate(string? s) =>
        DateTime.TryParse(s, Inv, DateTimeStyles.AllowWhiteSpaces, out var d) ? d.Date : new DateTime(1900, 1, 1);

    internal static GroupStatus ParseGroupStatus(string? s) =>
        Enum.TryParse<GroupStatus>(s?.Trim(), ignoreCase: true, out var v) ? v : GroupStatus.Inactive;

    internal static string DateOnlyToUtcText(DateOnly d)
    {
        var utc = TimeZoneInfo.ConvertTimeToUtc(d.ToDateTime(TimeOnly.MinValue, DateTimeKind.Unspecified), LegacyTimeZone);
        return utc.ToString("yyyy-MM-dd HH:mm:ss", Inv);
    }

    internal static DateOnly UtcTextToDateOnly(string? s)
    {
        if (!DateTime.TryParse(s, Inv, DateTimeStyles.AdjustToUniversal | DateTimeStyles.AssumeUniversal, out var utc))
            return DateOnly.MinValue;
        return DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), LegacyTimeZone));
    }

    /// <summary>SQL Server's default datetime-to-text format, as stored by OutSystems: "Jan  1 1900  3:03AM".</summary>
    internal static string TimeToLegacyText(TimeOnly t)
    {
        var hour12 = t.Hour % 12 == 0 ? 12 : t.Hour % 12;
        return string.Create(Inv, $"Jan  1 1900 {hour12,2}:{t.Minute:00}{(t.Hour < 12 ? "AM" : "PM")}");
    }

    internal static TimeOnly LegacyTextToTime(string? s)
    {
        if (string.IsNullOrWhiteSpace(s)) return TimeOnly.MinValue;
        var normalised = Regex.Replace(s.Trim(), @"\s+", " ");
        if (DateTime.TryParseExact(normalised, new[] { "MMM d yyyy h:mmtt", "MMM d yyyy hh:mmtt" }, Inv, DateTimeStyles.None, out var dt))
            return TimeOnly.FromDateTime(dt);
        if (DateTime.TryParse(normalised, Inv, DateTimeStyles.None, out dt)) return TimeOnly.FromDateTime(dt);
        return TimeOnly.TryParse(normalised, Inv, out var t) ? t : TimeOnly.MinValue;
    }

    private static TimeZoneInfo FindLegacyTimeZone()
    {
        foreach (var id in new[] { "India Standard Time", "Asia/Kolkata" })
        {
            try { return TimeZoneInfo.FindSystemTimeZoneById(id); } catch (TimeZoneNotFoundException) { }
        }
        return TimeZoneInfo.CreateCustomTimeZone("Legacy+0530", TimeSpan.FromMinutes(330), "Legacy +05:30", "Legacy +05:30");
    }
}
