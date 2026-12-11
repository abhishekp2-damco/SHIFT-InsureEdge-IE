// Go-Live WP-0: base for the daily jobs (do-not-renew 60-day email, pending cancellation,
// reinstatement). Settings per job, all off by default:
//   JOBS__{Name}__ENABLED   true/false (default false)
//   JOBS__{Name}__TIME      "HH:mm" in the job's time zone (default 03:00)
//   JOBS__{Name}__TIMEZONE  Windows or IANA id (default "Eastern Standard Time")
// The next run is worked out in the job's time zone, so 3 a.m. stays 3 a.m. across daylight saving.
// A job never runs twice at the same time (scheduled run vs. the admin trigger).
using System.Collections.Concurrent;
using System.Diagnostics;
using System.Globalization;
using InsureEdge.Application.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace InsureEdge.Infrastructure.BackgroundJobs;

public sealed record DailyJobSchedule(bool Enabled, TimeOnly Time, TimeZoneInfo TimeZone)
{
    public const string DefaultTimeZoneId = "Eastern Standard Time";
    public static readonly TimeOnly DefaultTime = new(3, 0);

    public static DailyJobSchedule FromConfiguration(IConfiguration config, string jobName, ILogger? log = null)
    {
        var prefix = $"JOBS:{jobName}:";
        var enabled = bool.TryParse(config[prefix + "ENABLED"], out var e) && e;

        var time = DefaultTime;
        var rawTime = config[prefix + "TIME"];
        if (!string.IsNullOrWhiteSpace(rawTime) && !TimeOnly.TryParseExact(rawTime.Trim(), new[] { "HH:mm", "H:mm" },
                CultureInfo.InvariantCulture, DateTimeStyles.None, out time))
        {
            log?.LogWarning("Job {Job}: TIME '{Time}' is not HH:mm; using {Default}.", jobName, rawTime, DefaultTime);
            time = DefaultTime;
        }

        return new DailyJobSchedule(enabled, time, FindTimeZone(config[prefix + "TIMEZONE"], jobName, log));
    }

    public static TimeZoneInfo FindTimeZone(string? id, string jobName = "", ILogger? log = null)
    {
        foreach (var candidate in new[] { id?.Trim(), DefaultTimeZoneId, "America/New_York" })
        {
            if (string.IsNullOrEmpty(candidate)) continue;
            try { return TimeZoneInfo.FindSystemTimeZoneById(candidate); }
            catch (Exception ex) when (ex is TimeZoneNotFoundException or InvalidTimeZoneException)
            {
                log?.LogWarning("Job {Job}: time zone '{Zone}' not found.", jobName, candidate);
            }
        }
        return TimeZoneInfo.Utc;
    }

    /// <summary>
    /// The first run strictly after <paramref name="nowUtc"/>. A time that does not exist on a
    /// spring-forward day moves forward by an hour; a time that happens twice on a fall-back day
    /// runs at the first occurrence.
    /// </summary>
    public static DateTime NextRunUtc(DateTime nowUtc, TimeOnly time, TimeZoneInfo zone)
    {
        nowUtc = DateTime.SpecifyKind(nowUtc, DateTimeKind.Utc);
        var localToday = TimeZoneInfo.ConvertTimeFromUtc(nowUtc, zone).Date;
        for (var day = localToday.AddDays(-1); ; day = day.AddDays(1))
        {
            var utc = ToUtc(DateTime.SpecifyKind(day + time.ToTimeSpan(), DateTimeKind.Unspecified), zone);
            if (utc > nowUtc) return utc;
        }
    }

    private static DateTime ToUtc(DateTime local, TimeZoneInfo zone)
    {
        while (zone.IsInvalidTime(local)) local = local.AddHours(1);
        if (zone.IsAmbiguousTime(local))
        {
            var offset = zone.GetAmbiguousTimeOffsets(local).Max(); // daylight offset = the earlier instant
            return DateTime.SpecifyKind(local - offset, DateTimeKind.Utc);
        }
        return TimeZoneInfo.ConvertTimeToUtc(local, zone);
    }

    public DateTime NextRunUtc(DateTime nowUtc) => NextRunUtc(nowUtc, Time, TimeZone);
}

/// <summary>Runs a job by name in its own DI scope, one run at a time per job.</summary>
public class DailyJobRunner : IDailyJobRunner
{
    private readonly IServiceScopeFactory _scopes;
    private readonly ILogger<DailyJobRunner> _log;
    private readonly ConcurrentDictionary<string, SemaphoreSlim> _locks = new(StringComparer.OrdinalIgnoreCase);
    private readonly IReadOnlyDictionary<string, Type> _jobs;

    public DailyJobRunner(IServiceScopeFactory scopes, IEnumerable<DailyJobRegistration> registrations, ILogger<DailyJobRunner> log)
    {
        _scopes = scopes;
        _log = log;
        _jobs = registrations.ToDictionary(r => r.Name, r => r.JobType, StringComparer.OrdinalIgnoreCase);
    }

    public IReadOnlyList<string> JobNames => _jobs.Keys.OrderBy(k => k).ToList();

    public async Task<DailyJobRunOutcome> RunAsync(string name, string trigger, CancellationToken ct = default)
    {
        if (!_jobs.TryGetValue(name, out var jobType))
            return new DailyJobRunOutcome(DailyJobRunStatus.NotFound, name, null, $"No job named '{name}'.", TimeSpan.Zero);

        var gate = _locks.GetOrAdd(name, _ => new SemaphoreSlim(1, 1));
        if (!await gate.WaitAsync(0, ct))
        {
            _log.LogWarning("Job {Job}: {Trigger} run skipped, the job is already running.", name, trigger);
            return new DailyJobRunOutcome(DailyJobRunStatus.AlreadyRunning, name, null, "The job is already running.", TimeSpan.Zero);
        }

        var watch = Stopwatch.StartNew();
        try
        {
            _log.LogInformation("Job {Job}: started ({Trigger}).", name, trigger);
            using var scope = _scopes.CreateScope();
            var job = (IDailyJob)scope.ServiceProvider.GetRequiredService(jobType);
            var result = await job.RunAsync(ct);
            _log.LogInformation("Job {Job}: finished in {Seconds:F1}s, {Count} processed. {Message}",
                name, watch.Elapsed.TotalSeconds, result.Processed, result.Message);
            return new DailyJobRunOutcome(DailyJobRunStatus.Completed, name, result, null, watch.Elapsed);
        }
        catch (Exception ex) when (ex is not OperationCanceledException || !ct.IsCancellationRequested)
        {
            _log.LogError(ex, "Job {Job}: failed after {Seconds:F1}s.", name, watch.Elapsed.TotalSeconds);
            return new DailyJobRunOutcome(DailyJobRunStatus.Failed, name, null, ex.Message, watch.Elapsed);
        }
        finally
        {
            gate.Release();
        }
    }
}

public sealed record DailyJobRegistration(string Name, Type JobType);

/// <summary>Waits for the job's next run time and starts it through <see cref="IDailyJobRunner"/>.</summary>
public class DailyJobHostedService<TJob> : BackgroundService where TJob : class, IDailyJob
{
    private readonly IDailyJobRunner _runner;
    private readonly IConfiguration _config;
    private readonly TimeProvider _clock;
    private readonly ILogger<DailyJobHostedService<TJob>> _log;
    private readonly string _name;

    public DailyJobHostedService(IDailyJobRunner runner, IConfiguration config, TimeProvider clock,
        IEnumerable<DailyJobRegistration> registrations, ILogger<DailyJobHostedService<TJob>> log)
    {
        _runner = runner;
        _config = config;
        _clock = clock;
        _log = log;
        _name = registrations.First(r => r.JobType == typeof(TJob)).Name;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var schedule = DailyJobSchedule.FromConfiguration(_config, _name, _log);
        if (!schedule.Enabled)
        {
            _log.LogInformation("Job {Job}: disabled (set JOBS__{Job}__ENABLED=true to schedule it).", _name, _name);
            return;
        }

        while (!stoppingToken.IsCancellationRequested)
        {
            var now = _clock.GetUtcNow().UtcDateTime;
            var next = schedule.NextRunUtc(now);
            _log.LogInformation("Job {Job}: next run {Local} {Zone} ({Utc:u}).", _name,
                TimeZoneInfo.ConvertTimeFromUtc(next, schedule.TimeZone).ToString("yyyy-MM-dd HH:mm"), schedule.TimeZone.Id, next);
            try
            {
                await Task.Delay(next - now, _clock, stoppingToken);
            }
            catch (OperationCanceledException) { return; }
            await _runner.RunAsync(_name, "schedule", stoppingToken);
        }
    }
}

public static class DailyJobServiceCollectionExtensions
{
    /// <summary>Registers a daily job: the job (scoped), its schedule (hosted service) and the shared runner.</summary>
    public static IServiceCollection AddDailyJob<TJob>(this IServiceCollection services, string name) where TJob : class, IDailyJob
    {
        services.AddScoped<TJob>();
        services.AddSingleton(new DailyJobRegistration(name, typeof(TJob)));
        services.AddHostedService<DailyJobHostedService<TJob>>();
        if (!services.Any(d => d.ServiceType == typeof(IDailyJobRunner)))
            services.AddSingleton<IDailyJobRunner, DailyJobRunner>();
        if (!services.Any(d => d.ServiceType == typeof(TimeProvider)))
            services.AddSingleton(TimeProvider.System);
        return services;
    }
}

/// <summary>Does nothing; proves the wiring (JOBS__HEARTBEAT__ENABLED, POST /api/admin/jobs/heartbeat/run).</summary>
public class HeartbeatJob : IDailyJob
{
    public const string JobName = "HEARTBEAT";
    private readonly ILogger<HeartbeatJob> _log;
    public HeartbeatJob(ILogger<HeartbeatJob> log) => _log = log;

    public string Name => JobName;

    public Task<DailyJobResult> RunAsync(CancellationToken ct)
    {
        _log.LogInformation("Heartbeat job ran at {Utc:u}.", DateTime.UtcNow);
        return Task.FromResult(new DailyJobResult(0, "Heartbeat OK."));
    }
}
