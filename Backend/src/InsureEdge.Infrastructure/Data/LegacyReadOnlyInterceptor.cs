using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace InsureEdge.Infrastructure.Data;

/// <summary>Raised when a save would change data in the OutSystems (legacy) databases while LEGACY_READ_ONLY is on.</summary>
public sealed class LegacyReadOnlyException(string message) : InvalidOperationException(message)
{
    public const string UserMessage =
        "Read-only mode: this environment reads live OutSystems data and cannot change it.";
}

/// <summary>
/// Read-only mode (LEGACY_READ_ONLY=true, used with InsureEdge_App_LIVE): the legacy tables are synonyms or views
/// that point at the OutSystems server through a linked server. Any insert, update or delete that would reach one
/// of them is refused before anything is sent. Changes that only touch the app's own tables (app-only tables and
/// the *_App companion tables, e.g. User.LastLoginOn) are still saved. The database login is also denied write
/// permission on every legacy object, which covers raw SQL that does not go through SaveChanges.
/// </summary>
public sealed class LegacyReadOnlyInterceptor : SaveChangesInterceptor
{
    private HashSet<string>? _legacyObjects;
    private readonly object _lock = new();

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

    private void Check(DbContext? context)
    {
        if (context is null) return;
        var legacy = LegacyObjects(context);
        var blocked = new SortedSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var entry in context.ChangeTracker.Entries())
        {
            IEnumerable<string> tables = entry.State switch
            {
                EntityState.Added or EntityState.Deleted =>
                    entry.Metadata.GetTableMappings().Select(m => m.Table.Name),
                EntityState.Modified =>
                    entry.Properties.Where(p => p.IsModified)
                        .SelectMany(p => p.Metadata.GetTableColumnMappings().Select(m => m.TableMapping.Table.Name)),
                _ => []
            };
            foreach (var table in tables.Where(legacy.Contains)) blocked.Add(table);
        }

        if (blocked.Count > 0)
            throw new LegacyReadOnlyException($"{LegacyReadOnlyException.UserMessage} (tables: {string.Join(", ", blocked)})");
    }

    // Synonyms and views in the app database are the legacy objects; app tables are real tables.
    private HashSet<string> LegacyObjects(DbContext context)
    {
        if (_legacyObjects != null) return _legacyObjects;
        lock (_lock)
        {
            _legacyObjects ??= context.Database
                .SqlQueryRaw<string>("SELECT name AS [Value] FROM sys.synonyms UNION SELECT name FROM sys.views")
                .ToList()
                .ToHashSet(StringComparer.OrdinalIgnoreCase);
            return _legacyObjects;
        }
    }
}
