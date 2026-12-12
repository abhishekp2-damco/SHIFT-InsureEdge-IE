// Go-Live WP-4: the two Pending Cancellation daily jobs. Both are off unless JOBS__<NAME>__ENABLED=true and
// run at 03:00 US Eastern by default (SOTP-345: late enough for policies written on the west coast).
//   PENDINGCANCELLATION: installment due yesterday and unpaid -> notice, email, Pending Cancellation (SOTP-345).
//   PENDINGCANCELREINSTATE: Pending Cancellation and paid up -> Active (SOTP-367).
using InsureEdge.Application.Interfaces;

namespace InsureEdge.Infrastructure.BackgroundJobs;

public class PendingCancellationJob : IDailyJob
{
    public const string JobName = "PENDINGCANCELLATION";
    private readonly IPendingCancellationService _service;

    public PendingCancellationJob(IPendingCancellationService service) => _service = service;

    public string Name => JobName;

    public Task<DailyJobResult> RunAsync(CancellationToken ct) =>
        _service.StartPendingCancellationsAsync(PendingCancellationJobClock.EasternToday(), ct);
}

public class PendingCancellationReinstateJob : IDailyJob
{
    public const string JobName = "PENDINGCANCELREINSTATE";
    private readonly IPendingCancellationService _service;

    public PendingCancellationReinstateJob(IPendingCancellationService service) => _service = service;

    public string Name => JobName;

    public Task<DailyJobResult> RunAsync(CancellationToken ct) =>
        _service.ReinstatePaidPoliciesAsync(PendingCancellationJobClock.EasternToday(), ct);
}

internal static class PendingCancellationJobClock
{
    /// <summary>"Due date + 1 day" is counted in US Eastern time, like the jobs' default schedule.</summary>
    public static DateOnly EasternToday() =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(DateTime.UtcNow, DailyJobSchedule.FindTimeZone(null)));
}
