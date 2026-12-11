// Go-Live WP-4: Pending Cancellation (SOTP-345, 352, 360, 367, 374, 381).
using System.Text.Json;
using FluentAssertions;
using InsureEdge.Application.Interfaces;
using InsureEdge.Application.Services;
using InsureEdge.Infrastructure.BackgroundJobs;
using InsureEdge.Infrastructure.Data;
using InsureEdge.Infrastructure.Documents;
using Microsoft.EntityFrameworkCore;
using Moq;
using Xunit;

namespace InsureEdge.UnitTests;

public class PendingCancellationTests
{
    private static readonly DateOnly Today = new(2026, 12, 11);

    // ── State email switch (SOTP-352 / 374 / 381) ──────────────────────────

    [Theory]
    [InlineData("TX", PendingCancellationEmailTemplates.Texas)]
    [InlineData("tx", PendingCancellationEmailTemplates.Texas)]
    [InlineData("MA", PendingCancellationEmailTemplates.FiveStates)]
    [InlineData("NJ", PendingCancellationEmailTemplates.FiveStates)]
    [InlineData("RI", PendingCancellationEmailTemplates.FiveStates)]
    [InlineData("DC", PendingCancellationEmailTemplates.FiveStates)]
    [InlineData("IN", PendingCancellationEmailTemplates.FiveStates)]
    [InlineData("FL", PendingCancellationEmailTemplates.OtherStates)]
    [InlineData("AL", PendingCancellationEmailTemplates.OtherStates)]
    [InlineData(null, PendingCancellationEmailTemplates.OtherStates)]
    public void Email_template_follows_the_risk_state(string? state, string template) =>
        PendingCancellationEmailTemplates.For(state).Should().Be(template);

    // ── SOTP-360 calculations ──────────────────────────────────────────────

    [Fact]
    public void Dates_follow_the_story_formulas()
    {
        var dates = PendingCancellationService.Calculate(Today, new DateOnly(2026, 3, 1), 10);

        dates.DaysInForce.Should().Be(285);                       // 12/11/2026 - 03/01/2026
        dates.DaysInForceAtCancellation.Should().Be(295);         // + 10 non-payment days
        dates.CancelDate.Should().Be(new DateOnly(2026, 12, 22)); // today + 10 + 1
    }

    [Fact]
    public void Missing_or_future_effective_date_gives_zero_days_in_force()
    {
        PendingCancellationService.Calculate(Today, null, 20).DaysInForce.Should().Be(0);
        PendingCancellationService.Calculate(Today, Today.AddDays(5), 20).DaysInForce.Should().Be(0);
        PendingCancellationService.Calculate(Today, null, 20).CancelDate.Should().Be(Today.AddDays(21));
    }

    [Fact]
    public void Notice_json_has_the_pending_cancellation_fields_and_section_A()
    {
        var facts = new PolicyNoticeFacts("001-00001-0000001-00", "Writing Co", new DateOnly(2026, 3, 1), new DateOnly(2027, 3, 1),
            "Jane Doe", "jane@example.com", null, new NoticeAddress("1 Main St", "Austin", "TX", "73301"), "Broker", "B1",
            Array.Empty<NoticeMortgagee>());
        var dates = PendingCancellationService.Calculate(Today, facts.PolicyEffectiveDate, 10);

        var json = JsonDocument.Parse(PendingCancellationService.BuildPendingCancelJson(facts, Today, dates, Today.AddDays(-1), 123.4m)).RootElement;

        json.GetProperty("SystemDate").GetString().Should().Be("12/11/2026");
        json.GetProperty("DaysInForce").GetString().Should().Be("285");
        json.GetProperty("DaysInForceAtCan").GetString().Should().Be("295");
        json.GetProperty("CancelDate").GetString().Should().Be("12/22/2026");
        json.GetProperty("Insurer").GetString().Should().Be("Writing Co");
        json.GetProperty("PolicyNo").GetString().Should().Be("001-00001-0000001-00");
        json.GetProperty("Cancellation").GetString().Should().Be("X");
        json.GetProperty("ReasonNonPayment").GetString().Should().Be("X");
        json.GetProperty("EffectiveDate").GetString().Should().Be("12/22/2026");
        json.GetProperty("InstallmentDueDate").GetString().Should().Be("12/10/2026");
        json.GetProperty("AmountDue").GetString().Should().Be("$123.40");
        json.GetProperty("LocAddressState").GetString().Should().Be("TX");
    }

    [Fact]
    public void Notice_file_name_is_the_story_name() =>
        PendingCancellationService.NoticeFileName.Should().Be("Notice of Cancellation or Nonrenewal.pdf");

    // ── Status value ───────────────────────────────────────────────────────

    [Fact]
    public void Pending_cancellation_is_an_in_force_status()
    {
        LegacyValues.NormalizePolicyStatus("PENDINGCANCELLATION").Should().Be(PolicyRules.StatusPendingCancellation);
        LegacyValues.NormalizePolicyStatus("Pending Cancellation").Should().Be(PolicyRules.StatusPendingCancellation);
        PolicyRules.StatusRank(PolicyRules.StatusPendingCancellation).Should().Be(PolicyRules.StatusRank("Active"));
        PolicyRules.CanCancel(PolicyRules.StatusPendingCancellation).Should().BeTrue();
        PolicyRules.CanCancel("Active").Should().BeTrue();
        PolicyRules.CanCancel("Cancelled").Should().BeFalse();
        PolicyRules.CanCancel(PolicyRules.StatusDoNotRenew).Should().BeFalse();
    }

    [Fact]
    public void Pending_cancellation_row_is_picked_over_an_older_cancelled_row()
    {
        var rows = new[] { (Id: 1L, Status: "Cancelled"), (Id: 2L, Status: PolicyRules.StatusPendingCancellation) }
            .Select(r => new Tuple<long, string>(r.Id, r.Status));
        PolicyRules.PickCurrent(rows, r => r.Item2, r => r.Item1)!.Item1.Should().Be(2);
    }

    // ── Mapping ────────────────────────────────────────────────────────────

    [Fact]
    public void StateCancellationDays_maps_to_its_app_table()
    {
        using var db = NewDb();
        var sql = db.StateCancellationDays.Where(d => d.ClientId == 1 && d.StateAbbreviation == "TX" && d.IsActive)
            .Select(d => d.NonPaymentDays).ToQueryString();

        sql.Should().Contain("FROM [StateCancellationDays]").And.Contain("[NonPaymentDays]").And.Contain("[StateAbbreviation]");
    }

    [Fact]
    public void Late_installment_query_joins_premium_and_transactions()
    {
        using var db = NewDb();
        var dueDate = Today.AddDays(-1);
        var sql = (
                from p in db.Policies
                join pr in db.PolicyPremiums on p.Id equals pr.PolicyId
                join t in db.PolicyPaymentTransactions on pr.Id equals t.PolicyPremiumId
                where p.PolicyStatus == "Active" && pr.ResponsibleParty == PendingCancellationService.ResponsiblePartyInsured
                      && pr.PaymentFrequency == PendingCancellationService.FrequencyMonthly
                      && t.DueDate == dueDate && t.IsPaid != true
                      && PendingCancellationService.UnpaidStatuses.Contains(t.TransactionStatus!)
                select new { p.Id, t.AmountDue })
            .ToQueryString();

        sql.Should().Contain("[ResponsibleParty]").And.Contain("[PaymentFrequency]").And.Contain("[DueDate]").And.Contain("[TransactionStatus]");
    }

    private static InsureEdgeDbContext NewDb() => new(new DbContextOptionsBuilder<InsureEdgeDbContext>()
        .UseSqlServer("Server=unused;Database=InsureEdge_App_DEV;Trusted_Connection=True;TrustServerCertificate=True").Options);

    // ── Jobs ───────────────────────────────────────────────────────────────

    [Fact]
    public async Task Jobs_run_for_the_eastern_date()
    {
        var service = new Mock<IPendingCancellationService>();
        DateOnly? started = null, reinstated = null;
        service.Setup(s => s.StartPendingCancellationsAsync(It.IsAny<DateOnly>(), It.IsAny<CancellationToken>()))
            .Callback<DateOnly, CancellationToken>((d, _) => started = d).ReturnsAsync(new DailyJobResult(0, "a"));
        service.Setup(s => s.ReinstatePaidPoliciesAsync(It.IsAny<DateOnly>(), It.IsAny<CancellationToken>()))
            .Callback<DateOnly, CancellationToken>((d, _) => reinstated = d).ReturnsAsync(new DailyJobResult(0, "b"));

        (await new PendingCancellationJob(service.Object).RunAsync(CancellationToken.None)).Message.Should().Be("a");
        (await new PendingCancellationReinstateJob(service.Object).RunAsync(CancellationToken.None)).Message.Should().Be("b");

        var eastern = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(DateTime.UtcNow, DailyJobSchedule.FindTimeZone(null)));
        started.Should().Be(eastern);
        reinstated.Should().Be(eastern);
        new PendingCancellationJob(service.Object).Name.Should().Be("PENDINGCANCELLATION");
        new PendingCancellationReinstateJob(service.Object).Name.Should().Be("PENDINGCANCELREINSTATE");
    }
}
