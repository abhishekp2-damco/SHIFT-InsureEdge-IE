// Go-Live WP-3: background work for Do Not Renew.
//   ProducerNonrenewalQueue: when a producer deletes a renewal quote, the state notice is generated and
//     emailed in the background (Plumsail can take up to ~100 s), so the delete does not wait (SOTP-338, 308).
//   DoNotRenewNoticeJob: daily, emails the uploaded notice of each Do Not Renew policy that is within
//     60 days of expiry (SOTP-330). Off unless JOBS__DONOTRENEWNOTICE__ENABLED=true.
using System.Threading.Channels;
using InsureEdge.Application.Interfaces;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace InsureEdge.Infrastructure.BackgroundJobs;

public sealed record ProducerNonrenewalRequest(long ClientId, string PolicyNumber, long UserId);

public interface IProducerNonrenewalQueue
{
    void Queue(ProducerNonrenewalRequest request);
}

public class ProducerNonrenewalQueue : BackgroundService, IProducerNonrenewalQueue
{
    private readonly Channel<ProducerNonrenewalRequest> _queue = Channel.CreateUnbounded<ProducerNonrenewalRequest>();
    private readonly IServiceScopeFactory _scopes;
    private readonly ILogger<ProducerNonrenewalQueue> _log;

    public ProducerNonrenewalQueue(IServiceScopeFactory scopes, ILogger<ProducerNonrenewalQueue> log)
    {
        _scopes = scopes;
        _log = log;
    }

    public void Queue(ProducerNonrenewalRequest request)
    {
        _queue.Writer.TryWrite(request);
        _log.LogInformation("Producer nonrenewal notice queued for policy {PolicyNumber}.", request.PolicyNumber);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await foreach (var request in _queue.Reader.ReadAllAsync(stoppingToken))
                await ProcessAsync(request, stoppingToken);
        }
        catch (OperationCanceledException) { }
    }

    internal async Task ProcessAsync(ProducerNonrenewalRequest request, CancellationToken ct)
    {
        try
        {
            using var scope = _scopes.CreateScope();
            var notices = scope.ServiceProvider.GetRequiredService<IDoNotRenewNoticeService>();
            var result = await notices.SendProducerNonrenewalAsync(request.ClientId, request.PolicyNumber, request.UserId, ct);
            if (result.Success)
                _log.LogInformation("Producer nonrenewal for policy {PolicyNumber}: {Message}", request.PolicyNumber, result.Message);
            else
                _log.LogWarning("Producer nonrenewal for policy {PolicyNumber} not completed: {Message}", request.PolicyNumber, result.Message);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _log.LogError(ex, "Producer nonrenewal failed for policy {PolicyNumber}.", request.PolicyNumber);
        }
    }
}

public class DoNotRenewNoticeJob : IDailyJob
{
    public const string JobName = "DONOTRENEWNOTICE";
    private readonly IDoNotRenewNoticeService _notices;

    public DoNotRenewNoticeJob(IDoNotRenewNoticeService notices) => _notices = notices;

    public string Name => JobName;

    public Task<DailyJobResult> RunAsync(CancellationToken ct)
    {
        // "60 days before expiry" is counted in US Eastern time, like the job's default schedule.
        var eastern = TimeZoneInfo.ConvertTime(DateTime.UtcNow, DailyJobSchedule.FindTimeZone(null));
        return _notices.SendDueHbNonrenewalEmailsAsync(DateOnly.FromDateTime(eastern), ct);
    }
}
