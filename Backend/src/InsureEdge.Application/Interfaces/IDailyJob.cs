// Go-Live WP-0: a job that runs once a day (SOTP-330, 345, 367). Scheduling, settings,
// no-overlap and logging come from DailyJobHostedService / DailyJobRunner.
namespace InsureEdge.Application.Interfaces;

public record DailyJobResult(int Processed, string? Message = null);

public interface IDailyJob
{
    /// <summary>Short name used in settings (JOBS__{Name}__ENABLED / __TIME / __TIMEZONE) and in the admin trigger URL.</summary>
    string Name { get; }
    Task<DailyJobResult> RunAsync(CancellationToken ct);
}

public enum DailyJobRunStatus { Completed, Failed, AlreadyRunning, NotFound }

public record DailyJobRunOutcome(DailyJobRunStatus Status, string Job, DailyJobResult? Result, string? Error, TimeSpan Duration);

public interface IDailyJobRunner
{
    IReadOnlyList<string> JobNames { get; }
    Task<DailyJobRunOutcome> RunAsync(string name, string trigger, CancellationToken ct = default);
}
