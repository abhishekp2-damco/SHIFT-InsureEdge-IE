// Go-Live WP-0: policy emails. Recipients come from the policy (insured contacts, producer or
// brokerage contact, additional named insureds and organisations); text comes from
// PolicyEmailTemplate; every email sent is logged to the legacy Email / EmailAttachment tables.
// POLICY_EMAIL_MODE guards real customers' addresses in the copied server data:
//   Off (default) = nothing is sent, Redirect = all mail goes to POLICY_EMAIL_REDIRECT_TO, Live = real recipients.
using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using InsureEdge.Application.Interfaces;
using InsureEdge.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace InsureEdge.Infrastructure.Email;

public sealed record PolicyEmailOptions(PolicyEmailMode Mode, string? RedirectTo, string? FromEmail)
{
    public static PolicyEmailOptions FromConfiguration(IConfiguration config, ILogger? log = null)
    {
        var raw = config["POLICY_EMAIL_MODE"]?.Trim();
        var mode = PolicyEmailMode.Off;
        if (!string.IsNullOrEmpty(raw) && !Enum.TryParse(raw, ignoreCase: true, out mode))
        {
            log?.LogWarning("POLICY_EMAIL_MODE '{Mode}' is not Off, Redirect or Live; policy emails stay Off.", raw);
            mode = PolicyEmailMode.Off;
        }
        return new PolicyEmailOptions(mode, config["POLICY_EMAIL_REDIRECT_TO"]?.Trim(),
            (config["SMTP_FROM_EMAIL"] ?? config["SMTP_FROM_ADDRESS"] ?? config["SMTP_USERNAME"])?.Trim());
    }
}

/// <summary>Replaces {{Name}} placeholders. Values are HTML-encoded; unknown names render blank.</summary>
public static class PlaceholderRenderer
{
    private static readonly Regex Token = new(@"\{\{\s*([A-Za-z0-9_]+)\s*\}\}", RegexOptions.Compiled);

    public static string Render(string template, IReadOnlyDictionary<string, string?> values, bool htmlEncode,
        ICollection<string>? unknown = null) =>
        Token.Replace(template, m =>
        {
            var name = m.Groups[1].Value;
            if (!values.TryGetValue(name, out var value))
            {
                unknown?.Add(name);
                return string.Empty;
            }
            return htmlEncode ? WebUtility.HtmlEncode(value ?? string.Empty) : value ?? string.Empty;
        });
}

public class PolicyEmailService : IPolicyEmailService
{
    private readonly InsureEdgeDbContext _db;
    private readonly IEmailService _email;
    private readonly IPolicyRecipientResolver _recipients;
    private readonly IPolicyEmailTemplateStore _templates;
    private readonly IEmailLog _emailLog;
    private readonly PolicyEmailOptions _options;
    private readonly ILogger<PolicyEmailService> _log;

    public PolicyEmailService(InsureEdgeDbContext db, IEmailService email, IPolicyRecipientResolver recipients,
        IPolicyEmailTemplateStore templates, IEmailLog emailLog, PolicyEmailOptions options, ILogger<PolicyEmailService> log)
    {
        _db = db;
        _email = email;
        _recipients = recipients;
        _templates = templates;
        _emailLog = emailLog;
        _options = options;
        _log = log;
    }

    internal sealed record PolicyFacts(long Id, long ClientId, string PolicyNumber, string? InsuredName,
        DateOnly? EffectiveDate, DateOnly? ExpiryDate, string? BrokerName);

    public async Task<PolicyEmailResult> SendAsync(PolicyEmailRequest request, CancellationToken ct = default)
    {
        var policy = await _db.Policies.Where(p => p.Id == request.PolicyId)
            .Select(p => new PolicyFacts(p.Id, p.ClientId, p.PolicyNumber, p.InsuredName, p.EffectiveDate, p.ExpiryDate,
                _db.Intermediaries.Where(i => i.Id == p.IntermediaryId).Select(i => i.IntermediaryName).FirstOrDefault()))
            .FirstOrDefaultAsync(ct);
        if (policy == null) return PolicyEmailResult.Fail($"Policy {request.PolicyId} was not found.");
        return await SendForPolicyAsync(policy, request, ct);
    }

    internal async Task<PolicyEmailResult> SendForPolicyAsync(PolicyFacts policy, PolicyEmailRequest request, CancellationToken ct)
    {
        var template = await _templates.GetAsync(policy.ClientId, request.TemplateCode, ct);
        if (template == null) return PolicyEmailResult.Fail($"Email template not configured: {request.TemplateCode}.");

        var recipients = await _recipients.GetAsync(policy.Id, ct);
        var brokerName = policy.BrokerName;

        var values = new Dictionary<string, string?>(StringComparer.OrdinalIgnoreCase)
        {
            ["InsuredName"] = policy.InsuredName,
            ["PolicyNumber"] = policy.PolicyNumber,
            ["EffectiveDate"] = policy.EffectiveDate?.ToString("MM/dd/yyyy", System.Globalization.CultureInfo.InvariantCulture),
            ["ExpirationDate"] = policy.ExpiryDate?.ToString("MM/dd/yyyy", System.Globalization.CultureInfo.InvariantCulture),
            ["BrokerName"] = brokerName ?? recipients.Primary.FirstOrDefault(r => r.Role == PolicyRecipientRole.Broker)?.Name,
        };
        if (request.Placeholders != null)
            foreach (var (key, value) in request.Placeholders) values[key] = value;

        var messages = Plan(recipients, request.Routing);
        if (messages.Count == 0) return PolicyEmailResult.Fail($"No recipient email addresses were found for policy {policy.PolicyNumber}.");

        var attachments = request.Attachments ?? Array.Empty<EmailAttachment>();
        var unknown = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var subject = PlaceholderRenderer.Render(template.Subject, values, htmlEncode: false, unknown);
        var body = PlaceholderRenderer.Render(template.HtmlBody, values, htmlEncode: true, unknown);
        if (unknown.Count > 0)
            _log.LogWarning("PolicyEmail: template {Template} uses unknown placeholders {Names}; they were left blank.",
                request.TemplateCode, string.Join(", ", unknown));

        if (_options.Mode == PolicyEmailMode.Off)
        {
            _log.LogInformation("PolicyEmail: POLICY_EMAIL_MODE=Off, not sending {Count} email(s) ({Template}) for policy {PolicyId}.",
                messages.Count, request.TemplateCode, policy.Id);
            return new PolicyEmailResult(true, $"Policy emails are switched off (POLICY_EMAIL_MODE=Off); {messages.Count} email(s) were not sent.", 0, Array.Empty<long>());
        }
        if (_options.Mode == PolicyEmailMode.Redirect && string.IsNullOrWhiteSpace(_options.RedirectTo))
            return PolicyEmailResult.Fail("POLICY_EMAIL_MODE=Redirect needs POLICY_EMAIL_REDIRECT_TO.");

        var sent = 0;
        var logIds = new List<long>();
        var failures = new List<string>();
        foreach (var (to, cc) in messages)
        {
            var outgoing = _options.Mode == PolicyEmailMode.Redirect
                ? new EmailMessage(new[] { _options.RedirectTo! }, Array.Empty<string>(), Array.Empty<string>(),
                    $"[TEST] {subject}", RedirectBanner(to, cc) + body, attachments, _options.FromEmail)
                : new EmailMessage(to, cc, Array.Empty<string>(), subject, body, attachments, _options.FromEmail);
            try
            {
                await _email.SendAsync(outgoing, ct);
                sent++;
            }
            catch (Exception ex)
            {
                _log.LogError(ex, "PolicyEmail: sending {Template} for policy {PolicyId} failed", request.TemplateCode, policy.Id);
                failures.Add(ex.Message);
                continue;
            }
            try
            {
                logIds.Add(await _emailLog.WriteAsync(new EmailLogEntry(policy.ClientId, policy.Id, _options.FromEmail,
                    outgoing.To, outgoing.Cc, outgoing.Subject, outgoing.HtmlBody, request.TemplateCode, request.CreatedBy,
                    attachments), ct));
            }
            catch (Exception ex)
            {
                // The email went out; a failed log write must not report it as unsent.
                _log.LogError(ex, "PolicyEmail: email sent but writing the Email log failed for policy {PolicyId}", policy.Id);
            }
        }

        return failures.Count == 0
            ? new PolicyEmailResult(true, $"{sent} email(s) sent.", sent, logIds)
            : new PolicyEmailResult(false, $"{sent} of {messages.Count} email(s) sent. Failed: {string.Join("; ", failures)}", sent, logIds);
    }

    /// <summary>Who gets which email, before POLICY_EMAIL_MODE is applied.</summary>
    public static IReadOnlyList<(IReadOnlyList<string> To, IReadOnlyList<string> Cc)> Plan(PolicyRecipients recipients, PolicyEmailRouting routing)
    {
        var primary = recipients.Primary.Select(r => r.Email).ToList();
        var additional = recipients.AdditionalParties.Select(r => r.Email).ToList();
        var result = new List<(IReadOnlyList<string>, IReadOnlyList<string>)>();
        if (routing == PolicyEmailRouting.OneEmailWithCc)
        {
            if (primary.Count > 0) result.Add((primary, additional));
            else if (additional.Count > 0) result.Add((additional, Array.Empty<string>()));
        }
        else
        {
            if (primary.Count > 0) result.Add((primary, Array.Empty<string>()));
            result.AddRange(additional.Select(a => ((IReadOnlyList<string>)new[] { a }, (IReadOnlyList<string>)Array.Empty<string>())));
        }
        return result;
    }

    private static string RedirectBanner(IReadOnlyList<string> to, IReadOnlyList<string> cc) =>
        "<div style=\"border:1px solid #c00;padding:8px;margin-bottom:12px;font-family:Arial;font-size:12px\">" +
        "<b>Test email (POLICY_EMAIL_MODE=Redirect).</b> In Live mode this would go to:<br/>" +
        $"To: {WebUtility.HtmlEncode(string.Join("; ", to))}<br/>" +
        $"CC: {WebUtility.HtmlEncode(cc.Count == 0 ? "(none)" : string.Join("; ", cc))}</div>";
}

/// <summary>Insured contacts + producer (or the brokerage's primary contact) + additional parties, de-duplicated.</summary>
public class PolicyRecipientResolver : IPolicyRecipientResolver
{
    private readonly InsureEdgeDbContext _db;
    public PolicyRecipientResolver(InsureEdgeDbContext db) => _db = db;

    private sealed class ContactRow
    {
        public string? FirstName { get; set; }
        public string? LastName { get; set; }
        public string? Email { get; set; }
    }

    public async Task<PolicyRecipients> GetAsync(long policyId, CancellationToken ct = default)
    {
        var policy = await _db.Policies.Where(p => p.Id == policyId)
            .Select(p => new { p.ClientId, p.ProducerId, p.IntermediaryId, p.InsuredName })
            .FirstOrDefaultAsync(ct);
        if (policy == null) return new PolicyRecipients(Array.Empty<PolicyRecipient>(), Array.Empty<PolicyRecipient>());

        // Insured: the policy's CommonContact rows (legacy, not mapped in EF; PRIMARY first).
        var contacts = await _db.Database.SqlQuery<ContactRow>(
                $"SELECT FirstName, LastName, Email FROM [CommonContact] WHERE PolicyId = {policyId} ORDER BY CASE WHEN ContactType = 'PRIMARY' THEN 0 ELSE 1 END, Id")
            .ToListAsync(ct);
        var insured = contacts.Select(c => new PolicyRecipient(PolicyRecipientRole.Insured,
            FullName(c.FirstName, c.LastName) ?? policy.InsuredName ?? "", c.Email ?? "")).ToList();

        // Broker: the producer on the policy; otherwise the brokerage's primary contact.
        var broker = new List<PolicyRecipient>();
        if (policy.ProducerId.HasValue)
        {
            var producer = await _db.Producers.Where(p => p.Id == policy.ProducerId.Value)
                .Select(p => new { p.FirstName, p.LastName, p.Email }).FirstOrDefaultAsync(ct);
            if (!string.IsNullOrWhiteSpace(producer?.Email))
                broker.Add(new PolicyRecipient(PolicyRecipientRole.Broker, FullName(producer.FirstName, producer.LastName) ?? "", producer.Email!));
        }
        if (broker.Count == 0 && policy.IntermediaryId.HasValue)
        {
            var contact = await _db.IntermediaryContacts
                .Where(c => c.IntermediaryId == policy.IntermediaryId.Value && c.ClientId == policy.ClientId)
                .OrderByDescending(c => c.IsPrimary).ThenBy(c => c.Id)
                .Select(c => new { c.Name, Email = c.Email ?? c.EmailId }).FirstOrDefaultAsync(ct);
            if (!string.IsNullOrWhiteSpace(contact?.Email))
                broker.Add(new PolicyRecipient(PolicyRecipientRole.Broker, contact.Name ?? "", contact.Email!));
        }

        var additionalInsureds = await _db.AdditionalInsureds.Where(a => a.PolicyId == policyId)
            .OrderBy(a => a.Id).Select(a => new { a.FirstName, a.LastName, a.Email }).ToListAsync(ct);
        var additionalOrgs = await _db.AdditionalOrganisations.Where(a => a.PolicyId == policyId)
            .OrderBy(a => a.Id).Select(a => new { a.OrganisationName, a.FirstName, a.LastName, a.Email }).ToListAsync(ct);
        var additional = additionalInsureds
            .Select(a => new PolicyRecipient(PolicyRecipientRole.AdditionalInsured, FullName(a.FirstName, a.LastName) ?? "", a.Email ?? ""))
            .Concat(additionalOrgs.Select(a => new PolicyRecipient(PolicyRecipientRole.AdditionalOrganisation,
                a.OrganisationName ?? FullName(a.FirstName, a.LastName) ?? "", a.Email ?? "")));

        return Combine(insured.Concat(broker), additional);
    }

    /// <summary>Drops blank or invalid addresses and duplicates (case-insensitive); the first occurrence wins, primary before additional.</summary>
    public static PolicyRecipients Combine(IEnumerable<PolicyRecipient> primary, IEnumerable<PolicyRecipient> additional)
    {
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        List<PolicyRecipient> Take(IEnumerable<PolicyRecipient> source) => source
            .Select(r => r with { Email = (r.Email ?? "").Trim(), Name = (r.Name ?? "").Trim() })
            .Where(r => IsValidAddress(r.Email) && seen.Add(r.Email))
            .ToList();
        var p = Take(primary);
        var a = Take(additional);
        return new PolicyRecipients(p, a);
    }

    public static bool IsValidAddress(string? email) =>
        !string.IsNullOrWhiteSpace(email) && MimeKit.MailboxAddress.TryParse(email, out var parsed) && parsed.Address.Contains('@');

    private static string? FullName(string? first, string? last)
    {
        var name = $"{first} {last}".Trim();
        return name.Length == 0 ? null : name;
    }
}

public class PolicyEmailTemplateStore : IPolicyEmailTemplateStore
{
    private readonly InsureEdgeDbContext _db;
    public PolicyEmailTemplateStore(InsureEdgeDbContext db) => _db = db;

    public Task<PolicyEmailTemplateText?> GetAsync(long clientId, string templateCode, CancellationToken ct = default) =>
        _db.PolicyEmailTemplates
            .Where(t => t.ClientId == clientId && t.TemplateCode == templateCode && t.IsActive)
            .Select(t => new PolicyEmailTemplateText(t.Subject, t.HtmlBody))
            .FirstOrDefaultAsync(ct);
}

/// <summary>Writes to the legacy Email / EmailAttachment tables (through the app DB synonyms), as OutSystems does.</summary>
public class SqlEmailLog : IEmailLog
{
    private readonly InsureEdgeDbContext _db;
    public SqlEmailLog(InsureEdgeDbContext db) => _db = db;

    public async Task<long> WriteAsync(EmailLogEntry e, CancellationToken ct = default)
    {
        var sentTo = Limit(string.Join(";", e.To), 4000);
        var cc = e.Cc.Count == 0 ? null : Limit(string.Join(";", e.Cc), 4000);
        var sender = e.Sender == null ? null : Limit(e.Sender, 100);
        var subject = Limit(e.Subject, 200);
        var category = Limit(e.Category, 50);
        var message = Encoding.UTF8.GetBytes(e.HtmlBody);
        var now = DateTime.Now;

        var strategy = _db.Database.CreateExecutionStrategy();
        return await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await _db.Database.BeginTransactionAsync(ct);
            var id = (await _db.Database.SqlQuery<long>($"""
                INSERT INTO [Email] (ClientId, Sender, SentTo, CC, BCC, Message, Subject, CreatedBy, CreatedOn, PolicyId, EmailCategory)
                OUTPUT INSERTED.Id AS [Value]
                VALUES ({e.ClientId}, {sender}, {sentTo}, {cc}, NULL, {message}, {subject}, {e.CreatedBy}, {now}, {e.PolicyId}, {category})
                """).ToListAsync(ct)).Single();
            foreach (var a in e.Attachments)
            {
                var clientId = e.ClientId.ToString();
                var fileType = Limit(FileType(a), 50);
                await _db.Database.ExecuteSqlAsync($"""
                    INSERT INTO [EmailAttachment] (EmailId, ClientId, FileData, FileName, FileType, CreatedOn, CreatedBy)
                    VALUES ({id}, {clientId}, {a.Content}, {a.FileName}, {fileType}, {now}, {e.CreatedBy})
                    """, ct);
            }
            await tx.CommitAsync(ct);
            return id;
        });
    }

    internal static string FileType(EmailAttachment a)
    {
        var ext = Path.GetExtension(a.FileName).TrimStart('.');
        return string.IsNullOrEmpty(ext) ? a.ContentType : ext.ToLowerInvariant();
    }

    private static string Limit(string value, int max) => value.Length <= max ? value : value[..max];
}
