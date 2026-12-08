using InsureEdge.Infrastructure.Data;
using InsureEdge.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace InsureEdge.Infrastructure.BackgroundJobs;

public sealed class TranzpayReconciliationJob(
    InsureEdgeDbContext db,
    TranzpayPaymentService payments,
    IConfiguration configuration,
    ILogger<TranzpayReconciliationJob> log)
{
    public async Task ExecuteAsync(CancellationToken cancellationToken = default)
    {
        var maxAttempts = Math.Max(1, configuration.GetValue("TRANZPAY_MAX_POLL_ATTEMPTS", 20));
        var retryBefore = DateTime.UtcNow.AddSeconds(-Math.Max(15, configuration.GetValue("TRANZPAY_POLL_INTERVAL_SECONDS", 60)));
        var rows = await db.PolicyPaymentTransactions
            .Where(x => x.CustomerReferenceId != null
                && x.IsPaid != true
                && x.TranzpayVerificationAttempts < maxAttempts
                && (x.TranzpayLastCheckedOn == null || x.TranzpayLastCheckedOn <= retryBefore)
                && x.TransactionStatus != "FAILED"
                && x.TransactionStatus != "DECLINED"
                && x.TransactionStatus != "CANCELLED"
                && x.TransactionStatus != "CREATE_FAILED")
            .OrderBy(x => x.TranzpayLastCheckedOn)
            .Take(100)
            .ToListAsync(cancellationToken);

        foreach (var row in rows)
            await payments.VerifyAsync(row, cancellationToken);

        if (rows.Count > 0)
            log.LogInformation("Reconciled {Count} pending Tranzpay payments", rows.Count);
    }
}

public sealed class TranzpayReconciliationHostedService(
    IServiceProvider services,
    IConfiguration configuration,
    ILogger<TranzpayReconciliationHostedService> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var interval = TimeSpan.FromSeconds(Math.Max(15, configuration.GetValue("TRANZPAY_POLL_INTERVAL_SECONDS", 60)));
        using var timer = new PeriodicTimer(interval);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                using var scope = services.CreateScope();
                await scope.ServiceProvider.GetRequiredService<TranzpayReconciliationJob>().ExecuteAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                log.LogError(ex, "Tranzpay reconciliation cycle failed");
            }
        }
    }
}
