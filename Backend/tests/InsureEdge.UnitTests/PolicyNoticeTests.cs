// Go-Live WP-2: the state Notice of Cancellation or Nonrenewal (SOTP-274; IN-2504 field checklist),
// the upload rule (SOTP-292) and the cancellation emails (SOTP-300).
using System.Text.Json;
using FluentAssertions;
using InsureEdge.Application.DTOs.QuotesPolicies;
using InsureEdge.Application.Interfaces;
using InsureEdge.Application.Services;
using InsureEdge.Infrastructure.Data;
using InsureEdge.Infrastructure.Documents;
using Microsoft.EntityFrameworkCore;
using Moq;
using Xunit;

namespace InsureEdge.UnitTests;

public class PolicyNoticeTests
{
    private static readonly PolicyNoticeFacts Facts = new(
        "HB-1001", "Lloyd's Syndicate 1", new DateOnly(2026, 3, 1), new DateOnly(2027, 3, 1),
        "Jane Doe", "jane@example.com",
        new NoticeAddress("PO Box 9", "Mobile", "AL", "36601"),
        new NoticeAddress("12 Bay St", "Mobile", "AL", "36602"),
        "Acme Brokers", "AB-7",
        new[] { new NoticeMortgagee("First Bank", "1 Main St", "Mobile", "AL", "36603", "LN-55") });

    private static JsonElement Json(PolicyNoticeFacts facts, PolicyNoticeRequest request) =>
        JsonDocument.Parse(PolicyNoticeService.BuildNoticeJson(facts, request, new DateOnly(2026, 12, 11))).RootElement;

    private static string S(JsonElement e, string name) => e.GetProperty(name).GetString()!;

    // ── CR-8: only an uploaded state notice satisfies the notice rule ──────

    [Fact]
    public void Notice_check_accepts_only_state_notice_uploads()
    {
        using var db = new InsureEdgeDbContext(new DbContextOptionsBuilder<InsureEdgeDbContext>()
            .UseSqlServer("Server=unused;Database=InsureEdge_App_DEV;Trusted_Connection=True;TrustServerCertificate=True").Options);

        var sql = InsureEdge.Infrastructure.Repositories.PolicyQuoteRepository.UploadedNoticeQuery(db.PolicyDocuments, 1, 2, 3)
            .ToQueryString();

        sql.Should().Contain("N'StateNoticeUpload'").And.NotContain("ClientUpload");
        PolicyNoticeService.NoticeUploadTransactionType.Should().NotBe(PolicyNoticeService.ClientUploadTransactionType);
    }

    [Fact]
    public void Uploaded_notices_are_still_listed_under_client_documents()
    {
        var source = File.ReadAllText(Path.Combine(FindRepoRoot(), "Backend", "src", "InsureEdge.Infrastructure", "Documents", "DocumentGenerationService.cs"));
        source.Should().Contain("d.TransactionType == ClientUploadTransactionType || d.TransactionType == NoticeUploadTransactionType");
        source.Should().Contain("&& d.TransactionType != NoticeUploadTransactionType");
    }

    // ── CR-10: the cancel-notice download needs the effective date ─────────

    [Fact]
    public void Cancel_notice_download_requires_the_effective_date()
    {
        static InsureEdge.API.Controllers.PoliciesController.CancelNoticeDownloadRequest R(DateOnly? date, string by = "INSURED", string reason = "Sold") =>
            new(date, by, reason, null);

        InsureEdge.API.Controllers.PoliciesController.IsCompleteCancelNoticeRequest(R(new DateOnly(2027, 1, 15))).Should().BeTrue();
        InsureEdge.API.Controllers.PoliciesController.IsCompleteCancelNoticeRequest(R(null)).Should().BeFalse();
        InsureEdge.API.Controllers.PoliciesController.IsCompleteCancelNoticeRequest(R(default(DateOnly))).Should().BeFalse();
        InsureEdge.API.Controllers.PoliciesController.IsCompleteCancelNoticeRequest(R(new DateOnly(2027, 1, 15), by: " ")).Should().BeFalse();
        InsureEdge.API.Controllers.PoliciesController.IsCompleteCancelNoticeRequest(R(new DateOnly(2027, 1, 15), reason: "")).Should().BeFalse();
        InsureEdge.API.Controllers.PoliciesController.IsCompleteCancelNoticeRequest(null).Should().BeFalse();
    }

    [Fact]
    public void Missing_effective_date_binds_to_null_not_0001()
    {
        var request = JsonSerializer.Deserialize<InsureEdge.API.Controllers.PoliciesController.CancelNoticeDownloadRequest>(
            "{\"requestedBy\":\"INSURED\",\"reasonOfCancellation\":\"Sold\"}", new JsonSerializerOptions(JsonSerializerDefaults.Web))!;

        request.CancellationEffectiveDate.Should().BeNull();
        InsureEdge.API.Controllers.PoliciesController.IsCompleteCancelNoticeRequest(request).Should().BeFalse();
    }

    private static string FindRepoRoot()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir != null && !Directory.Exists(Path.Combine(dir.FullName, "Backend", "src"))) dir = dir.Parent;
        return dir?.FullName ?? throw new DirectoryNotFoundException("Repository root not found.");
    }

    [Fact]
    public void Cancellation_notice_fills_sections_A_B_C_I_and_J()
    {
        var json = Json(Facts, new PolicyNoticeRequest(PolicyNoticeKind.Cancellation, new DateOnly(2026, 12, 20), "MGA",
            "Change in ownership (no longer have financial or insurable interest)", null));

        // A
        S(json, "Insurer").Should().Be("Lloyd's Syndicate 1");
        S(json, "PolicyNo").Should().Be("HB-1001");
        S(json, "PolEffDt").Should().Be("03/01/2026");
        S(json, "PolExpDt").Should().Be("03/01/2027");
        S(json, "NamedInsured").Should().Be("Jane Doe");
        S(json, "NamedInsuredAddressLine").Should().Be("PO Box 9");
        S(json, "LocAddress").Should().Be("12 Bay St");
        S(json, "Producer").Should().Be("Acme Brokers");
        // B
        S(json, "Cancellation").Should().Be("X");
        S(json, "Nonrenewal").Should().BeEmpty();
        S(json, "ReasonUnderwriting").Should().Be("X");
        S(json, "ReasonInsuredRequest").Should().BeEmpty();
        // C
        S(json, "NoticeDate").Should().Be("12/11/2026");
        S(json, "EffectiveDate").Should().Be("12/20/2026");
        S(json, "EffectiveTime").Should().Be("12:01 AM");
        // I
        S(json, "DeliveryElectronic").Should().Be("X");
        S(json, "DeliveryMortgagee").Should().Be("X");
        S(json, "DeliveryScheduledLenders").Should().Be("X");
        S(json, "DeliveryLossPayees").Should().Be("X");
        S(json, "Sent").Should().Be("12/11/2026");
        S(json, "AddressUsed").Should().Be("jane@example.com");
        // J (no Email field)
        var mortgagee = json.GetProperty("Mortgagee")[0];
        S(mortgagee, "Name").Should().Be("First Bank");
        S(mortgagee, "LoanNo").Should().Be("LN-55");
        mortgagee.TryGetProperty("Email", out _).Should().BeFalse();
    }

    [Fact]
    public void Nonrenewal_at_client_request_has_the_SOTP_338_statement()
    {
        var json = Json(Facts, new PolicyNoticeRequest(PolicyNoticeKind.Nonrenewal, new DateOnly(2027, 3, 1), "INSURED", "Client Request", null));

        S(json, "Nonrenewal").Should().Be("X");
        S(json, "Cancellation").Should().BeEmpty();
        S(json, "ReasonInsuredRequest").Should().Be("X");
        S(json, "Statement").Should().Be("This is a nonrenewal. Reason: Client Request");
    }

    [Fact]
    public void Mailing_address_falls_back_to_the_risk_location_and_other_reason_is_added()
    {
        var json = Json(Facts with { MailingAddress = null }, new PolicyNoticeRequest(PolicyNoticeKind.Cancellation,
            new DateOnly(2026, 12, 20), "MGA", "Sale or other change/transfer of ownership of the covered dwelling asset", "Sold on 12/1"));

        S(json, "NamedInsuredAddressLine").Should().Be("12 Bay St");
        S(json, "Reason").Should().Be("Sale or other change/transfer of ownership of the covered dwelling asset - Sold on 12/1");
    }

    [Theory]
    [InlineData(null, "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "AL Notice of Cancellation or Nonrenewal.docx")]
    [InlineData(null, "application/pdf", "AL Notice of Cancellation or Nonrenewal.pdf")]
    [InlineData("Alabama Notice of Cancellation or Nonrenewal.docx", "application/pdf", "Alabama Notice of Cancellation or Nonrenewal.docx")]
    public void Notice_file_name_uses_the_state_row_or_the_state(string? configured, string contentType, string expected) =>
        PolicyNoticeService.NoticeFileName(configured, "AL", contentType).Should().Be(expected);

    // ── Submit Cancellation → emails (SOTP-300) ────────────────────────────

    private static (PolicyQuoteService Service, Mock<IPolicyQuoteRepository> Repo, Mock<IPolicyNoticeService> Notices) Service()
    {
        var repo = new Mock<IPolicyQuoteRepository>();
        var tenant = new Mock<ICurrentTenantService>();
        tenant.SetupGet(t => t.ClientId).Returns(1);
        tenant.SetupGet(t => t.UserId).Returns(7);
        var notices = new Mock<IPolicyNoticeService>(MockBehavior.Strict);
        return (new PolicyQuoteService(repo.Object, tenant.Object, notices.Object), repo, notices);
    }

    private static CancelPolicyRequestDto Request(long? noticeId) =>
        new(new DateOnly(2026, 12, 20), "Pro-rata", "MGA", "Change in ownership", null, false, null, noticeId);

    [Fact]
    public async Task Cancelled_policy_emails_the_uploaded_notice()
    {
        var (service, repo, notices) = Service();
        repo.Setup(r => r.SubmitCancellationAsync(1, 7, "HB-1001", It.IsAny<CancelPolicyRequestDto>()))
            .ReturnsAsync(new CancelPolicyResultDto("HB-1001", "Cancelled", 42));
        notices.Setup(n => n.SendCancellationEmailsAsync(42, 99, 7, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new PolicyEmailResult(true, "3 email(s) sent.", 3, new long[] { 1, 2, 3 }));

        var result = await service.SubmitCancellationAsync("HB-1001", Request(99));

        result.PolicyStatus.Should().Be("Cancelled");
        result.EmailMessage.Should().Be("3 email(s) sent.");
    }

    [Fact]
    public async Task Email_failure_is_reported_and_the_cancellation_stands()
    {
        var (service, repo, notices) = Service();
        repo.Setup(r => r.SubmitCancellationAsync(1, 7, "HB-1001", It.IsAny<CancelPolicyRequestDto>()))
            .ReturnsAsync(new CancelPolicyResultDto("HB-1001", "Cancelled", 42));
        notices.Setup(n => n.SendCancellationEmailsAsync(42, 99, 7, It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException("SMTP down"));

        var result = await service.SubmitCancellationAsync("HB-1001", Request(99));

        result.PolicyStatus.Should().Be("Cancelled");
        result.EmailMessage.Should().Be("The cancellation emails could not be sent: SMTP down");
    }

    [Fact]
    public async Task Missing_notice_stops_the_cancellation_with_the_SOTP_292_message()
    {
        var (service, repo, _) = Service();
        repo.Setup(r => r.SubmitCancellationAsync(1, 7, "HB-1001", It.IsAny<CancelPolicyRequestDto>()))
            .ThrowsAsync(new CancelNoticeRequiredException());

        var act = () => service.SubmitCancellationAsync("HB-1001", Request(null));

        (await act.Should().ThrowAsync<CancelNoticeRequiredException>()).Which.Message.Should().Be(
            "Please use the Upload Cancel Notice button to attach the appropriate state Notice of Cancellation or Nonrenewal");
    }
}
