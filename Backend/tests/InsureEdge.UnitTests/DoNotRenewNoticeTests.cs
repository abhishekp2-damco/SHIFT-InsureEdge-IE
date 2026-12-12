// Go-Live WP-3: Do Not Renew notices (SOTP-322, 338), the 60-day email rule (SOTP-330) and the
// producer renewal-delete trigger (SOTP-308).
using System.Text.Json;
using FluentAssertions;
using InsureEdge.Application.Interfaces;
using InsureEdge.Domain.Entities;
using InsureEdge.Infrastructure.BackgroundJobs;
using InsureEdge.Infrastructure.Data;
using InsureEdge.Infrastructure.Documents;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using Xunit;

namespace InsureEdge.UnitTests;

public class DoNotRenewNoticeTests
{
    private static readonly DateOnly Today = new(2026, 12, 11);

    [Theory]
    [InlineData(2026, 12, 11, true)]   // expires today
    [InlineData(2027, 2, 9, true)]     // exactly 60 days
    [InlineData(2027, 2, 10, false)]   // 61 days: not yet
    [InlineData(2026, 12, 10, false)]  // already expired
    public void Email_is_due_within_60_days_of_expiry(int y, int m, int d, bool due) =>
        DoNotRenewNoticeService.IsDueForEmail(new DateOnly(y, m, d), Today).Should().Be(due);

    [Fact]
    public void Policy_without_expiry_is_never_due() =>
        DoNotRenewNoticeService.IsDueForEmail(null, Today).Should().BeFalse();

    [Theory]
    [InlineData("RENEWAL", true)]
    [InlineData("RENEWALINDIVIDUAL", true)]
    [InlineData("renewalbusiness", true)]
    [InlineData("ENDORSEMENT", false)]
    [InlineData("NEWBUSINESSINDIVIDUAL", false)]
    [InlineData(null, false)]
    public void Only_renewal_drafts_count(string? policyType, bool renewal) =>
        DoNotRenewNoticeService.IsRenewal(policyType).Should().Be(renewal);

    [Fact]
    public void Draft_keys_are_read_from_the_submission_form()
    {
        DoNotRenewNoticeService.ReadDraftKeys("{\"form\":{\"quoteNumber\":\" 00000123 \",\"screenCode\":\"RENEWALINDIVIDUAL\",\"policyNumber\":\"001-1\"}}")
            .Should().Be(("00000123", "RENEWALINDIVIDUAL", "001-1"));
        DoNotRenewNoticeService.ReadDraftKeys("{\"form\":{\"quoteNumber\":\"\"}}").Should().Be(((string?)null, (string?)null, (string?)null));
        DoNotRenewNoticeService.ReadDraftKeys("not json").Should().Be(((string?)null, (string?)null, (string?)null));
        DoNotRenewNoticeService.ReadDraftKeys(null).Should().Be(((string?)null, (string?)null, (string?)null));
    }

    [Fact]
    public void Producer_nonrenewal_notice_marks_section_B_and_D_and_ends_at_expiry()
    {
        var facts = new PolicyNoticeFacts("HB-1", "Insurer", new DateOnly(2026, 3, 1), new DateOnly(2027, 3, 1),
            "Jane Doe", null, null, null, null, null, Array.Empty<NoticeMortgagee>());
        var json = JsonDocument.Parse(PolicyNoticeService.BuildNoticeJson(facts, new PolicyNoticeRequest(
            PolicyNoticeKind.Nonrenewal, null, DoNotRenewNoticeService.InsuredRequestedBy, DoNotRenewNoticeService.ClientRequestReason,
            null, Today), Today)).RootElement;

        json.GetProperty("NoticeDate").GetString().Should().Be("12/11/2026");
        json.GetProperty("EffectiveDate").GetString().Should().Be("03/01/2027");
        json.GetProperty("Nonrenewal").GetString().Should().Be("X");
        json.GetProperty("NonrenewalReasonRow").GetString().Should().Be("X");
        json.GetProperty("NonrenewalReason").GetString().Should().Be("Client Request");
        json.GetProperty("Statement").GetString().Should().Be("This is a nonrenewal. Reason: Client Request");
    }

    [Fact]
    public void Underwriter_nonrenewal_notice_leaves_the_reason_for_the_underwriter()
    {
        var facts = new PolicyNoticeFacts("HB-1", null, null, new DateOnly(2027, 3, 1), null, null, null, null, null, null,
            Array.Empty<NoticeMortgagee>());
        var json = JsonDocument.Parse(PolicyNoticeService.BuildNoticeJson(facts,
            new PolicyNoticeRequest(PolicyNoticeKind.Nonrenewal, null, null, null, null), Today)).RootElement;

        json.GetProperty("Statement").GetString().Should().Be("This is a nonrenewal.");
        json.GetProperty("NonrenewalReasonRow").GetString().Should().BeEmpty();
        json.GetProperty("EffectiveDate").GetString().Should().Be("03/01/2027");
    }

    [Fact]
    public void PolicyNoticeUpload_maps_to_its_app_table()
    {
        using var db = new InsureEdgeDbContext(new DbContextOptionsBuilder<InsureEdgeDbContext>()
            .UseSqlServer("Server=unused;Database=InsureEdge_App_DEV;Trusted_Connection=True;TrustServerCertificate=True").Options);

        var sql = db.PolicyNoticeUploads
            .Where(u => u.NoticeKind == PolicyNoticeUploadKinds.Nonrenewal && u.EmailedOn == null)
            .Join(db.Policies, u => u.PolicyId, p => p.Id, (u, p) => new { u.PolicyDocumentId, p.ExpiryDate })
            .ToQueryString();

        sql.Should().Contain("FROM [PolicyNoticeUpload]").And.Contain("[EmailedOn] IS NULL").And.Contain("[PolicyDocumentId]");
    }

    // ── CR-4: Submit uses the same row as the notice upload ────────────────

    [Fact]
    public void Submit_and_upload_pick_the_same_row_when_a_newer_bound_endorsement_exists()
    {
        // Id 100 Active, Id 120 Bound endorsement: the upload attaches the notice to the current row.
        var rows = new[] { (Id: 100L, Type: "POLICY", Status: "Active"), (Id: 120L, Type: "POLICY", Status: "Bound") };
        var current = InsureEdge.Application.Services.PolicyRules.PickCurrent(
            rows.Where(r => InsureEdge.Application.Services.PolicyRules.IsCurrentCandidate(r.Type, r.Status)).Select(r => Tuple.Create(r.Id, r.Status)),
            r => r.Item2, r => r.Item1)!;

        current.Item1.Should().Be(120);
        // Submit now loads that same row; a Bound row is refused with a clear reason instead of
        // "Please use the Upload Non-Renew Notice button".
        InsureEdge.Infrastructure.Repositories.PolicyQuoteRepository.DoNotRenewBlockedReason(current.Item2)
            .Should().Contain("bound/draft quote");
    }

    [Theory]
    [InlineData("Active", true)]
    [InlineData("Bound", false)]
    [InlineData("Cancelled", false)]
    [InlineData("DONOTRENEW", false)]
    [InlineData("PENDINGCANCELLATION", false)] // decision D9 default: no Do Not Renew while Pending Cancellation
    [InlineData(null, false)]
    public void Only_an_active_row_can_be_set_to_do_not_renew(string? status, bool allowed) =>
        (InsureEdge.Infrastructure.Repositories.PolicyQuoteRepository.DoNotRenewBlockedReason(status) == null).Should().Be(allowed);

    // ── CR-5: one bad policy does not stop the 60-day run ──────────────────

    [Fact]
    public async Task Email_run_continues_after_a_failing_policy()
    {
        var handled = new List<string>();
        var (sent, failed) = await DoNotRenewNoticeService.ForEachPolicyAsync(new[] { "A", "B", "C", "D" }, p => p, p =>
        {
            handled.Add(p);
            return p switch
            {
                "B" => throw new InvalidOperationException("corrupt notice row"),
                "C" => Task.FromResult<bool?>(null), // email mode Off: neither sent nor failed
                _ => Task.FromResult<bool?>(true),
            };
        }, NullLogger.Instance, CancellationToken.None);

        handled.Should().Equal("A", "B", "C", "D");
        sent.Should().Be(2);
        failed.Should().Be(1);
    }

    [Fact]
    public async Task Email_run_stops_on_cancellation()
    {
        using var cts = new CancellationTokenSource();
        var act = () => DoNotRenewNoticeService.ForEachPolicyAsync(new[] { "A", "B" }, p => p, _ =>
        {
            cts.Cancel();
            throw new OperationCanceledException(cts.Token);
        }, NullLogger.Instance, cts.Token);

        await act.Should().ThrowAsync<OperationCanceledException>();
    }

    // ── Background pieces ──────────────────────────────────────────────────

    [Fact]
    public async Task Producer_queue_generates_and_survives_failures()
    {
        var service = new Mock<IDoNotRenewNoticeService>();
        service.Setup(s => s.SendProducerNonrenewalAsync(1, "HB-1", 7, It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException("Plumsail down"));
        service.Setup(s => s.SendProducerNonrenewalAsync(1, "HB-2", 7, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new PolicyEmailResult(true, "1 email(s) sent.", 1, new long[] { 5 }));
        var provider = new ServiceCollection().AddScoped(_ => service.Object).BuildServiceProvider();
        var queue = new ProducerNonrenewalQueue(provider.GetRequiredService<IServiceScopeFactory>(), NullLogger<ProducerNonrenewalQueue>.Instance);

        await queue.ProcessAsync(new ProducerNonrenewalRequest(1, "HB-1", 7), CancellationToken.None);
        await queue.ProcessAsync(new ProducerNonrenewalRequest(1, "HB-2", 7), CancellationToken.None);

        service.Verify(s => s.SendProducerNonrenewalAsync(1, "HB-2", 7, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Daily_job_runs_for_the_eastern_date()
    {
        var service = new Mock<IDoNotRenewNoticeService>();
        DateOnly? asked = null;
        service.Setup(s => s.SendDueHbNonrenewalEmailsAsync(It.IsAny<DateOnly>(), It.IsAny<CancellationToken>()))
            .Callback<DateOnly, CancellationToken>((d, _) => asked = d)
            .ReturnsAsync(new DailyJobResult(0, "none due"));

        var result = await new DoNotRenewNoticeJob(service.Object).RunAsync(CancellationToken.None);

        result.Message.Should().Be("none due");
        var eastern = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(DateTime.UtcNow, DailyJobSchedule.FindTimeZone(null)));
        asked.Should().Be(eastern);
        new DoNotRenewNoticeJob(service.Object).Name.Should().Be("DONOTRENEWNOTICE");
    }
}
