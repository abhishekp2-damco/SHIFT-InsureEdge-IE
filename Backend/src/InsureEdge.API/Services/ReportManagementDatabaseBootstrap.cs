using System.Text.RegularExpressions;
using InsureEdge.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace InsureEdge.API.Services;

// SQL Server: the Report Management tables are created with the rest of InsureEdge_App_DEV
// (database/mssql-app/002_app_schema.sql). At startup this only re-applies the idempotent catalogue seed
// (database/mssql-app/005_report_catalog_seed.sql, embedded) so groups/items/cards stay current.
public static class ReportManagementDatabaseBootstrap
{
    public static async Task ApplyAsync(IServiceProvider services, CancellationToken cancellationToken = default)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<InsureEdgeDbContext>();
        var log = scope.ServiceProvider.GetRequiredService<ILogger<InsureEdgeDbContext>>();
        var assembly = typeof(ReportManagementDatabaseBootstrap).Assembly;
        await using var resource = assembly.GetManifestResourceStream("InsureEdge.API.Database.005_report_catalog_seed.sql")
            ?? throw new InvalidOperationException("Embedded Report Management catalogue script was not found.");
        using var reader = new StreamReader(resource);
        var script = await reader.ReadToEndAsync(cancellationToken);

        try
        {
            // The script uses GO batch separators (sqlcmd style); run each batch separately.
            foreach (var batch in Regex.Split(script, @"^\s*GO\s*$", RegexOptions.Multiline).Where(b => !string.IsNullOrWhiteSpace(b)))
                await db.Database.ExecuteSqlRawAsync(batch, cancellationToken);
        }
        catch (Exception ex) when (ex.IsMissingTable())
        {
            log.LogWarning("Report Management tables are missing; run database/mssql-mirror/setup-local-sqlserver.ps1. ({Message})", ex.Message);
        }
    }
}
