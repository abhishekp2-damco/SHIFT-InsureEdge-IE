// Go-Live WP-0: daily job base, i.e. the schedule across daylight saving, settings, the no-overlap
// rule and the admin trigger's protection.
using System.Reflection;
using FluentAssertions;
using InsureEdge.API.Controllers;
using InsureEdge.API.Filters;
using InsureEdge.Application.Interfaces;
using InsureEdge.Infrastructure.BackgroundJobs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace InsureEdge.UnitTests;

public class DailyJobTests
{
    private static readonly TimeZoneInfo Eastern = DailyJobSchedule.FindTimeZone("Eastern Standard Time");
    private static readonly TimeOnly ThreeAm = new(3, 0);

    private static DateTime Utc(int y, int m, int d, int h, int min = 0) => new(y, m, d, h, min, 0, DateTimeKind.Utc);

    [Fact]
    public void Runs_at_3am_eastern_in_winter_and_in_summer()
    {
        // 3 a.m. EST = 08:00 UTC; 3 a.m. EDT = 07:00 UTC.
        DailyJobSchedule.NextRunUtc(Utc(2027, 1, 10, 12), ThreeAm, Eastern).Should().Be(Utc(2027, 1, 11, 8));
        DailyJobSchedule.NextRunUtc(Utc(2027, 7, 10, 12), ThreeAm, Eastern).Should().Be(Utc(2027, 7, 11, 7));
    }

    [Fact]
    public void Later_the_same_day_runs_today()
    {
        DailyJobSchedule.NextRunUtc(Utc(2027, 1, 10, 5), ThreeAm, Eastern).Should().Be(Utc(2027, 1, 10, 8));
        // Exactly at the run time → the next day (no double run).
        DailyJobSchedule.NextRunUtc(Utc(2027, 1, 10, 8), ThreeAm, Eastern).Should().Be(Utc(2027, 1, 11, 8));
    }

    [Fact]
    public void Crosses_the_spring_forward_and_fall_back_changes()
    {
        // US 2027: clocks go forward on 14 March, back on 7 November.
        DailyJobSchedule.NextRunUtc(Utc(2027, 3, 13, 12), ThreeAm, Eastern).Should().Be(Utc(2027, 3, 14, 7));
        DailyJobSchedule.NextRunUtc(Utc(2027, 11, 6, 12), ThreeAm, Eastern).Should().Be(Utc(2027, 11, 7, 8));
    }

    [Fact]
    public void A_time_that_does_not_exist_or_happens_twice_runs_once()
    {
        var twoThirty = new TimeOnly(2, 30);
        // 14 March 2027 02:30 does not exist → 03:30 EDT = 07:30 UTC.
        DailyJobSchedule.NextRunUtc(Utc(2027, 3, 13, 12), twoThirty, Eastern).Should().Be(Utc(2027, 3, 14, 7, 30));
        // 7 November 2027 01:30 happens twice → the first one (EDT) = 05:30 UTC.
        DailyJobSchedule.NextRunUtc(Utc(2027, 11, 6, 12), new TimeOnly(1, 30), Eastern).Should().Be(Utc(2027, 11, 7, 5, 30));
    }

    [Fact]
    public void Settings_default_to_off_at_3am_eastern()
    {
        var empty = DailyJobSchedule.FromConfiguration(new ConfigurationBuilder().Build(), "HEARTBEAT");
        empty.Enabled.Should().BeFalse();
        empty.Time.Should().Be(ThreeAm);
        empty.TimeZone.BaseUtcOffset.Should().Be(TimeSpan.FromHours(-5));

        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["JOBS:HEARTBEAT:ENABLED"] = "true", ["JOBS:HEARTBEAT:TIME"] = "06:15", ["JOBS:HEARTBEAT:TIMEZONE"] = "UTC",
        }).Build();
        var set = DailyJobSchedule.FromConfiguration(config, "heartbeat");
        set.Enabled.Should().BeTrue();
        set.Time.Should().Be(new TimeOnly(6, 15));
        set.TimeZone.BaseUtcOffset.Should().Be(TimeSpan.Zero);

        var bad = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["JOBS:X:ENABLED"] = "yes", ["JOBS:X:TIME"] = "3am",
        }).Build();
        DailyJobSchedule.FromConfiguration(bad, "X").Should().Match<DailyJobSchedule>(s => !s.Enabled && s.Time == ThreeAm);
    }

    // ── Runner ─────────────────────────────────────────────────────────────

    private sealed class SlowJob : IDailyJob
    {
        public static TaskCompletionSource Release = new();
        public static int Runs;
        public string Name => "SLOW";
        public async Task<DailyJobResult> RunAsync(CancellationToken ct)
        {
            Interlocked.Increment(ref Runs);
            await Release.Task;
            return new DailyJobResult(5, "done");
        }
    }

    private sealed class FailingJob : IDailyJob
    {
        public string Name => "FAIL";
        public Task<DailyJobResult> RunAsync(CancellationToken ct) => throw new InvalidOperationException("boom");
    }

    private static IDailyJobRunner Runner()
    {
        var services = new ServiceCollection();
        services.AddSingleton<IConfiguration>(new ConfigurationBuilder().Build());
        services.AddSingleton<ILoggerFactory>(NullLoggerFactory.Instance);
        services.AddSingleton(typeof(ILogger<>), typeof(NullLogger<>));
        services.AddDailyJob<SlowJob>("SLOW");
        services.AddDailyJob<FailingJob>("FAIL");
        services.AddDailyJob<HeartbeatJob>(HeartbeatJob.JobName);
        return services.BuildServiceProvider().GetRequiredService<IDailyJobRunner>();
    }

    [Fact]
    public async Task A_job_never_runs_twice_at_the_same_time()
    {
        SlowJob.Release = new TaskCompletionSource();
        SlowJob.Runs = 0;
        var runner = Runner();

        var first = runner.RunAsync("slow", "schedule");
        var second = await runner.RunAsync("SLOW", "admin trigger");
        SlowJob.Release.SetResult();
        var firstOutcome = await first;

        second.Status.Should().Be(DailyJobRunStatus.AlreadyRunning);
        firstOutcome.Status.Should().Be(DailyJobRunStatus.Completed);
        firstOutcome.Result!.Processed.Should().Be(5);
        SlowJob.Runs.Should().Be(1);

        (await runner.RunAsync("SLOW", "again")).Status.Should().Be(DailyJobRunStatus.Completed);
    }

    [Fact]
    public async Task Failures_and_unknown_jobs_are_reported()
    {
        var runner = Runner();

        var failed = await runner.RunAsync("FAIL", "admin trigger");
        var missing = await runner.RunAsync("nope", "admin trigger");
        var heartbeat = await runner.RunAsync("heartbeat", "admin trigger");

        failed.Should().Match<DailyJobRunOutcome>(o => o.Status == DailyJobRunStatus.Failed && o.Error == "boom");
        missing.Status.Should().Be(DailyJobRunStatus.NotFound);
        heartbeat.Result!.Message.Should().Be("Heartbeat OK.");
        runner.JobNames.Should().Equal("FAIL", "HEARTBEAT", "SLOW");
    }

    [Fact]
    public void The_admin_trigger_needs_a_signed_in_admin_and_refuses_producers()
    {
        var type = typeof(JobsController);
        type.GetCustomAttribute<AuthorizeAttribute>().Should().NotBeNull();
        type.GetCustomAttribute<AllowAnonymousAttribute>().Should().BeNull();
        type.GetCustomAttribute<ProducerForbiddenAttribute>().Should().NotBeNull();
        foreach (var action in new[] { nameof(JobsController.Run), nameof(JobsController.List) })
        {
            var method = type.GetMethod(action)!;
            method.GetCustomAttributes<PermissionAttribute>().Should().ContainSingle();
            method.GetCustomAttribute<AllowAnonymousAttribute>().Should().BeNull();
        }
    }
}
