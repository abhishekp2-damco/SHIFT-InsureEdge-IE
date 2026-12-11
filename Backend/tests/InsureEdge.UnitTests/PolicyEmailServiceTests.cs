// Go-Live WP-0: policy emails, i.e. recipients, routing, placeholders, POLICY_EMAIL_MODE and the Email log
// (database/mssql-app/017_policy_email_templates.sql).
using FluentAssertions;
using InsureEdge.Application.Interfaces;
using InsureEdge.Domain.Entities;
using InsureEdge.Infrastructure.Data;
using InsureEdge.Infrastructure.Email;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using Xunit;
using static InsureEdge.Infrastructure.Email.PolicyEmailService;

namespace InsureEdge.UnitTests;

public class PolicyEmailServiceTests
{
    private static PolicyRecipient R(PolicyRecipientRole role, string email, string name = "n") => new(role, name, email);

    private static readonly PolicyRecipients Sample = new(
        new[] { R(PolicyRecipientRole.Insured, "insured@example.com"), R(PolicyRecipientRole.Broker, "broker@example.com") },
        new[] { R(PolicyRecipientRole.AdditionalInsured, "ani@example.com"), R(PolicyRecipientRole.AdditionalOrganisation, "org@example.com") });

    // ── Recipients ─────────────────────────────────────────────────────────

    [Fact]
    public void Recipients_drop_blanks_invalid_addresses_and_duplicates()
    {
        var result = PolicyRecipientResolver.Combine(
            new[] { R(PolicyRecipientRole.Insured, " Insured@Example.com "), R(PolicyRecipientRole.Insured, ""),
                    R(PolicyRecipientRole.Broker, "not-an-address"), R(PolicyRecipientRole.Broker, "broker@example.com") },
            new[] { R(PolicyRecipientRole.AdditionalInsured, "insured@example.com"), R(PolicyRecipientRole.AdditionalInsured, "ani@example.com"),
                    R(PolicyRecipientRole.AdditionalOrganisation, "ANI@example.com") });

        result.Primary.Select(r => r.Email).Should().Equal("Insured@Example.com", "broker@example.com");
        result.AdditionalParties.Select(r => r.Email).Should().Equal("ani@example.com");
    }

    // ── Routing ────────────────────────────────────────────────────────────

    [Fact]
    public void One_email_with_cc_sends_additional_parties_in_copy()
    {
        var plan = Plan(Sample, PolicyEmailRouting.OneEmailWithCc);

        plan.Should().ContainSingle();
        plan[0].To.Should().Equal("insured@example.com", "broker@example.com");
        plan[0].Cc.Should().Equal("ani@example.com", "org@example.com");
    }

    [Fact]
    public void Separate_emails_sends_one_per_additional_party()
    {
        var plan = Plan(Sample, PolicyEmailRouting.SeparateEmails);

        plan.Select(p => string.Join(",", p.To)).Should().Equal("insured@example.com,broker@example.com", "ani@example.com", "org@example.com");
        plan.Should().OnlyContain(p => p.Cc.Count == 0);
    }

    [Fact]
    public void Without_insured_or_broker_the_additional_parties_become_the_recipients()
    {
        var plan = Plan(new PolicyRecipients(Array.Empty<PolicyRecipient>(), Sample.AdditionalParties), PolicyEmailRouting.OneEmailWithCc);

        plan.Should().ContainSingle().Which.To.Should().Equal("ani@example.com", "org@example.com");
    }

    // ── Placeholders ───────────────────────────────────────────────────────

    [Fact]
    public void Placeholders_are_html_encoded_and_unknown_ones_render_blank()
    {
        var unknown = new List<string>();
        var html = PlaceholderRenderer.Render("<p>Dear {{InsuredName}}, policy {{ PolicyNumber }}{{Nope}}.</p>",
            new Dictionary<string, string?>(StringComparer.OrdinalIgnoreCase) { ["InsuredName"] = "Tom & <Jerry>", ["policynumber"] = "HB-1" },
            htmlEncode: true, unknown);

        html.Should().Be("<p>Dear Tom &amp; &lt;Jerry&gt;, policy HB-1.</p>");
        unknown.Should().Equal("Nope");
    }

    // ── POLICY_EMAIL_MODE ──────────────────────────────────────────────────

    [Theory]
    [InlineData(null, PolicyEmailMode.Off)]
    [InlineData("", PolicyEmailMode.Off)]
    [InlineData("redirect", PolicyEmailMode.Redirect)]
    [InlineData("LIVE", PolicyEmailMode.Live)]
    [InlineData("yes please", PolicyEmailMode.Off)]
    public void Mode_defaults_to_off(string? value, PolicyEmailMode expected)
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["POLICY_EMAIL_MODE"] = value, ["POLICY_EMAIL_REDIRECT_TO"] = " qa@example.com ",
        }).Build();

        var options = PolicyEmailOptions.FromConfiguration(config);

        options.Mode.Should().Be(expected);
        options.RedirectTo.Should().Be("qa@example.com");
    }

    // ── Service ────────────────────────────────────────────────────────────

    private readonly Mock<IEmailService> _email = new();
    private readonly Mock<IEmailLog> _log = new();
    private readonly List<EmailMessage> _sent = new();
    private readonly List<EmailLogEntry> _logged = new();

    private PolicyEmailService Service(PolicyEmailMode mode, string? redirectTo = "qa@example.com", PolicyRecipients? recipients = null)
    {
        _email.Setup(e => e.SendAsync(It.IsAny<EmailMessage>(), It.IsAny<CancellationToken>()))
            .Callback<EmailMessage, CancellationToken>((m, _) => _sent.Add(m)).Returns(Task.CompletedTask);
        _log.Setup(l => l.WriteAsync(It.IsAny<EmailLogEntry>(), It.IsAny<CancellationToken>()))
            .Callback<EmailLogEntry, CancellationToken>((e, _) => _logged.Add(e)).ReturnsAsync(() => 100 + _logged.Count);
        var resolver = new Mock<IPolicyRecipientResolver>();
        resolver.Setup(r => r.GetAsync(7, It.IsAny<CancellationToken>())).ReturnsAsync(recipients ?? Sample);
        var templates = new Mock<IPolicyEmailTemplateStore>();
        templates.Setup(t => t.GetAsync(1, "DNR60", It.IsAny<CancellationToken>()))
            .ReturnsAsync(new PolicyEmailTemplateText("Non-renewal of {{PolicyNumber}}", "<p>Dear {{InsuredName}}, broker {{BrokerName}}, expires {{ExpirationDate}} {{Extra}}</p>"));
        var db = new InsureEdgeDbContext(new DbContextOptionsBuilder<InsureEdgeDbContext>()
            .UseSqlServer("Server=unused;Database=InsureEdge_App_DEV;Trusted_Connection=True;TrustServerCertificate=True").Options);
        return new PolicyEmailService(db, _email.Object, resolver.Object, templates.Object, _log.Object,
            new PolicyEmailOptions(mode, redirectTo, "noreply@example.com"), NullLogger<PolicyEmailService>.Instance);
    }

    private static readonly PolicyFacts Policy = new(7, 1, "HB-0001", "Jane Smith", new DateOnly(2026, 1, 1), new DateOnly(2027, 1, 1), "Acme Brokers");
    private static readonly EmailAttachment Notice = new("Notice.pdf", "application/pdf", new byte[] { 1, 2, 3 });

    private static PolicyEmailRequest Request(PolicyEmailRouting routing, string template = "DNR60") =>
        new(7, template, routing, CreatedBy: 42, new Dictionary<string, string?> { ["Extra"] = "x" }, new[] { Notice });

    [Fact]
    public async Task Off_sends_nothing_and_logs_nothing()
    {
        var result = await Service(PolicyEmailMode.Off).SendForPolicyAsync(Policy, Request(PolicyEmailRouting.SeparateEmails), default);

        result.Success.Should().BeTrue();
        result.EmailsSent.Should().Be(0);
        result.Message.Should().Contain("switched off").And.Contain("3 email(s)");
        _sent.Should().BeEmpty();
        _logged.Should().BeEmpty();
    }

    [Fact]
    public async Task Live_one_email_with_cc_renders_the_template_and_logs_it()
    {
        var result = await Service(PolicyEmailMode.Live).SendForPolicyAsync(Policy, Request(PolicyEmailRouting.OneEmailWithCc), default);

        result.Success.Should().BeTrue(result.Message);
        result.EmailLogIds.Should().Equal(101L);
        var mail = _sent.Should().ContainSingle().Subject;
        mail.To.Should().Equal("insured@example.com", "broker@example.com");
        mail.Cc.Should().Equal("ani@example.com", "org@example.com");
        mail.Subject.Should().Be("Non-renewal of HB-0001");
        mail.HtmlBody.Should().Be("<p>Dear Jane Smith, broker Acme Brokers, expires 01/01/2027 x</p>");
        mail.Attachments.Should().ContainSingle().Which.FileName.Should().Be("Notice.pdf");
        mail.FromEmail.Should().Be("noreply@example.com");

        var log = _logged.Should().ContainSingle().Subject;
        log.Should().BeEquivalentTo(new { ClientId = 1L, PolicyId = (long?)7, Category = "DNR60", CreatedBy = 42L, Sender = "noreply@example.com" });
        log.To.Should().Equal(mail.To);
        log.Cc.Should().Equal(mail.Cc);
        log.Attachments.Should().ContainSingle();
    }

    [Fact]
    public async Task Live_separate_emails_sends_and_logs_each()
    {
        var result = await Service(PolicyEmailMode.Live).SendForPolicyAsync(Policy, Request(PolicyEmailRouting.SeparateEmails), default);

        result.EmailsSent.Should().Be(3);
        _sent.Select(m => m.To.Count).Should().Equal(2, 1, 1);
        _logged.Should().HaveCount(3);
    }

    [Fact]
    public async Task Redirect_sends_only_to_the_test_address_and_lists_the_real_recipients()
    {
        var result = await Service(PolicyEmailMode.Redirect).SendForPolicyAsync(Policy, Request(PolicyEmailRouting.OneEmailWithCc), default);

        result.Success.Should().BeTrue(result.Message);
        var mail = _sent.Should().ContainSingle().Subject;
        mail.To.Should().Equal("qa@example.com");
        mail.Cc.Should().BeEmpty();
        mail.Subject.Should().Be("[TEST] Non-renewal of HB-0001");
        mail.HtmlBody.Should().Contain("insured@example.com; broker@example.com").And.Contain("ani@example.com; org@example.com");
        _logged.Single().To.Should().Equal("qa@example.com");
    }

    [Fact]
    public async Task Redirect_without_an_address_fails_before_sending()
    {
        var result = await Service(PolicyEmailMode.Redirect, redirectTo: null).SendForPolicyAsync(Policy, Request(PolicyEmailRouting.OneEmailWithCc), default);

        result.Success.Should().BeFalse();
        result.Message.Should().Contain("POLICY_EMAIL_REDIRECT_TO");
        _sent.Should().BeEmpty();
    }

    [Fact]
    public async Task Missing_template_or_recipients_fail_with_a_clear_message()
    {
        var noTemplate = await Service(PolicyEmailMode.Live).SendForPolicyAsync(Policy, Request(PolicyEmailRouting.OneEmailWithCc, "NOPE"), default);
        var noRecipients = await Service(PolicyEmailMode.Live, recipients: new PolicyRecipients(Array.Empty<PolicyRecipient>(), Array.Empty<PolicyRecipient>()))
            .SendForPolicyAsync(Policy, Request(PolicyEmailRouting.OneEmailWithCc), default);

        noTemplate.Message.Should().Be("Email template not configured: NOPE.");
        noRecipients.Message.Should().Be("No recipient email addresses were found for policy HB-0001.");
        _sent.Should().BeEmpty();
    }

    [Fact]
    public async Task A_failed_send_is_reported_and_the_rest_still_go_out()
    {
        var service = Service(PolicyEmailMode.Live);
        _email.Setup(e => e.SendAsync(It.Is<EmailMessage>(m => m.To.Contains("ani@example.com")), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException("mailbox unavailable"));

        var result = await service.SendForPolicyAsync(Policy, Request(PolicyEmailRouting.SeparateEmails), default);

        result.Success.Should().BeFalse();
        result.EmailsSent.Should().Be(2);
        result.Message.Should().Be("2 of 3 email(s) sent. Failed: mailbox unavailable");
        _logged.Should().HaveCount(2);
    }

    [Fact]
    public void PolicyEmailTemplate_maps_to_its_app_table()
    {
        using var db = new InsureEdgeDbContext(new DbContextOptionsBuilder<InsureEdgeDbContext>()
            .UseSqlServer("Server=unused;Database=InsureEdge_App_DEV;Trusted_Connection=True;TrustServerCertificate=True").Options);

        var sql = db.PolicyEmailTemplates.Where(t => t.ClientId == 1 && t.TemplateCode == "DNR60" && t.IsActive).ToQueryString();

        sql.Should().Contain("FROM [PolicyEmailTemplate]").And.Contain("[HtmlBody]").And.Contain("[TemplateCode]");
    }

    [Fact]
    public void Email_log_file_type_is_the_extension()
    {
        SqlEmailLog.FileType(new EmailAttachment("Notice.PDF", "application/pdf", Array.Empty<byte>())).Should().Be("pdf");
        SqlEmailLog.FileType(new EmailAttachment("noext", "application/msword", Array.Empty<byte>())).Should().Be("application/msword");
    }
}
