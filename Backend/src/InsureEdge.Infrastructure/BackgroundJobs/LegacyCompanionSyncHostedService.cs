using InsureEdge.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace InsureEdge.Infrastructure.BackgroundJobs;

/// <summary>
/// Live read-only mode (InsureEdge_App_LIVE): the legacy tables are read straight from the OutSystems server, and
/// rows created there after setup have no *_App companion row yet. The app maps each legacy table and its companion
/// as one entity (inner join), so such rows would stay invisible. Every LEGACY_SYNC_MINUTES this runs
/// dbo.usp_SyncCompanions (database/mssql-live), which only reads the server and writes local companion rows.
/// </summary>
public sealed class LegacyCompanionSyncHostedService(
    IServiceScopeFactory scopes, ILogger<LegacyCompanionSyncHostedService> log, TimeSpan interval) : BackgroundService
{
    // A quick run only touches tables whose row count changed on the server (about 1 s); every 12th run is a
    // full run (about 75 s), which also catches rows replaced without a change in count.
    private const int FullRunEvery = 12;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        for (var run = 1; !stoppingToken.IsCancellationRequested; run++)
        {
            var full = run % FullRunEvery == 0;
            try
            {
                using var scope = scopes.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<InsureEdgeDbContext>();
                db.Database.SetCommandTimeout(TimeSpan.FromMinutes(10));
                var started = DateTime.UtcNow;
                await db.Database.ExecuteSqlRawAsync(
                    full ? "EXEC dbo.usp_SyncCompanions @Full = 1" : "EXEC dbo.usp_SyncCompanions @Full = 0", stoppingToken);
                log.LogInformation("Companion rows synced with the OutSystems server ({Kind}) in {Seconds:0.0}s",
                    full ? "full" : "quick", (DateTime.UtcNow - started).TotalSeconds);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
            catch (Exception ex)
            {
                log.LogWarning(ex, "Companion sync with the OutSystems server failed; retrying in {Interval}", interval);
            }
            await Task.Delay(interval, stoppingToken).ContinueWith(_ => { }, CancellationToken.None);
        }
    }
}
