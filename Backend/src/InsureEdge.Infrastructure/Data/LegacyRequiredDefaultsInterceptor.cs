using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace InsureEdge.Infrastructure.Data;

/// <summary>
/// Some mirrored legacy tables have NOT NULL columns (no default) that the app's entities never set,
/// e.g. CreatedBy/CreatedOn on AdjusterLicense or UserCode/Status on User. LegacyModelMapping maps each of
/// them as a shadow property tagged with <see cref="LegacyModelMapping.LegacyRequiredAnnotation"/>; this
/// interceptor fills any that are still unset on insert so the legacy schema can stay unchanged.
/// </summary>
public sealed class LegacyRequiredDefaultsInterceptor : SaveChangesInterceptor
{
    public override InterceptionResult<int> SavingChanges(DbContextEventData eventData, InterceptionResult<int> result)
    {
        FillDefaults(eventData.Context);
        return base.SavingChanges(eventData, result);
    }

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default)
    {
        FillDefaults(eventData.Context);
        return base.SavingChangesAsync(eventData, result, cancellationToken);
    }

    private static void FillDefaults(DbContext? context)
    {
        if (context is null) return;
        var now = DateTime.UtcNow;
        // Added rows, and Modified rows too: an update can set a nullable property back to null.
        foreach (var entry in context.ChangeTracker.Entries().Where(e => e.State is EntityState.Added or EntityState.Modified))
        {
            foreach (var property in entry.Properties)
            {
                if (property.Metadata.FindAnnotation(LegacyModelMapping.LegacyRequiredAnnotation) is null) continue;
                if (entry.State == EntityState.Modified && !property.IsModified) continue;
                var type = Nullable.GetUnderlyingType(property.Metadata.ClrType) ?? property.Metadata.ClrType;
                var current = property.CurrentValue;
                if (type == typeof(string)) { if (current is null) property.CurrentValue = string.Empty; }
                else if (type == typeof(DateTime)) { if (current is null || (DateTime)current == default) property.CurrentValue = now; }
                else if (type == typeof(DateTimeOffset)) { if (current is null || (DateTimeOffset)current == default) property.CurrentValue = new DateTimeOffset(now); }
                else if (type == typeof(DateOnly)) { if (current is null) property.CurrentValue = DateOnly.FromDateTime(now); }
                else if (type == typeof(byte[])) { if (current is null) property.CurrentValue = Array.Empty<byte>(); }
                else if (current is null && type.IsValueType) property.CurrentValue = Activator.CreateInstance(type); // 0 / false
                // non-nullable numeric and bool properties already hold 0 / false
            }
        }
    }
}
