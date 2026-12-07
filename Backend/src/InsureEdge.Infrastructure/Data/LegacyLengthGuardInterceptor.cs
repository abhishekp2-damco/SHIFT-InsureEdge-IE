using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.EntityFrameworkCore.Metadata;

namespace InsureEdge.Infrastructure.Data;

/// <summary>
/// The mirrored legacy tables keep the OutSystems column sizes (e.g. User.FirstName nvarchar(50)), which are
/// smaller than many of the app's own limits. Without a check SQL Server rejects an over-long value with
/// "String or binary data would be truncated". This interceptor checks every added/changed text value against
/// its column's declared size before saving and reports the field and limit instead.
/// </summary>
public sealed class LegacyLengthGuardInterceptor : SaveChangesInterceptor
{
    private static readonly Regex SizedText = new(@"^n?(var)?char\((\d+)\)$", RegexOptions.IgnoreCase | RegexOptions.Compiled);

    public override InterceptionResult<int> SavingChanges(DbContextEventData eventData, InterceptionResult<int> result)
    {
        Check(eventData.Context);
        return base.SavingChanges(eventData, result);
    }

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default)
    {
        Check(eventData.Context);
        return base.SavingChangesAsync(eventData, result, cancellationToken);
    }

    private static void Check(DbContext? context)
    {
        if (context is null) return;
        foreach (var entry in context.ChangeTracker.Entries().Where(e => e.State is EntityState.Added or EntityState.Modified))
        {
            foreach (var property in entry.Properties)
            {
                if (property.Metadata.ClrType != typeof(string) || property.CurrentValue is not string value) continue;
                if (entry.State == EntityState.Modified && !property.IsModified) continue;
                var limit = MaxLength(property.Metadata);
                if (limit is int max && value.Length > max)
                    throw new ArgumentException(
                        $"{Humanize(property.Metadata.Name)} can be at most {max} characters (entered {value.Length}).");
            }
        }
    }

    private static int? MaxLength(IProperty property)
    {
        var match = SizedText.Match(property.GetColumnType() ?? string.Empty);
        return match.Success ? int.Parse(match.Groups[2].Value) : property.GetMaxLength();
    }

    private static string Humanize(string name) => Regex.Replace(name, "(?<=[a-z])(?=[A-Z])", " ");
}
