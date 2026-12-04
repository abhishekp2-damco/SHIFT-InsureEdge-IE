using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;

namespace InsureEdge.Infrastructure.Data;

/// <summary>
/// SQL Server replacements for the PostgreSQL-specific operations the app used
/// (advisory locks, nextval(), unique-violation SQLSTATE 23505, explicit identity values).
/// </summary>
public static class SqlServerDb
{
    /// <summary>Sequences created in InsureEdge_App_DEV (declared in InsureEdgeDbContext).</summary>
    public const string WorksheetNumberSequence = "WsNumberSeq";
    public const string ProducerDraftIdSequence = "ProducerDraftIdSeq";

    /// <summary>
    /// Replaces pg_advisory_xact_lock: an exclusive application lock held until the current transaction ends.
    /// Outside a transaction PostgreSQL's transaction-scoped lock was released immediately, so this is a no-op too.
    /// </summary>
    public static async Task AcquireTransactionLockAsync(this DatabaseFacade db, string resource, CancellationToken ct = default)
    {
        if (db.CurrentTransaction is null) return;
        await db.ExecuteSqlInterpolatedAsync(
            $"DECLARE @r int; EXEC @r = sp_getapplock @Resource = {resource}, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 30000; IF @r < 0 THROW 51000, 'Could not acquire application lock.', 1;",
            ct);
    }

    /// <summary>Replaces nextval('...').</summary>
    public static Task<long> NextSequenceValueAsync(this DatabaseFacade db, string sequence, CancellationToken ct = default) =>
        db.SqlQueryRaw<long>($"SELECT NEXT VALUE FOR [dbo].[{sequence}] AS [Value]").SingleAsync(ct);

    /// <summary>Replaces catching PostgresException with SqlState 23505.</summary>
    public static bool IsUniqueViolation(this Exception error)
    {
        for (var e = error; e != null; e = e.InnerException)
            if (e is SqlException sql && (sql.Number == 2627 || sql.Number == 2601)) return true;
        return false;
    }

    /// <summary>Replaces catching PostgresException with SqlState 42P01 (undefined table).</summary>
    public static bool IsMissingTable(this Exception error)
    {
        for (var e = error; e != null; e = e.InnerException)
            if (e is SqlException sql && sql.Number == 208) return true; // Invalid object name
        return false;
    }

    /// <summary>
    /// Turns IDENTITY_INSERT on/off for a table so a pre-reserved key can be inserted. SET IDENTITY_INSERT does
    /// not accept synonyms, so a synonym (the mirrored legacy tables) is resolved to its base table first.
    /// Must run on the same open connection as the insert, i.e. inside the caller's transaction.
    /// </summary>
    public static async Task SetIdentityInsertAsync(this DatabaseFacade db, string table, bool on, CancellationToken ct = default)
    {
        var target = (await db.SqlQueryRaw<string>(
                "SELECT base_object_name AS [Value] FROM sys.synonyms WHERE name = {0}", table).ToListAsync(ct))
            .FirstOrDefault() ?? $"[dbo].[{table.Replace("]", "]]")}]";
        await db.ExecuteSqlRawAsync($"SET IDENTITY_INSERT {target} {(on ? "ON" : "OFF")};", ct);
    }
}
