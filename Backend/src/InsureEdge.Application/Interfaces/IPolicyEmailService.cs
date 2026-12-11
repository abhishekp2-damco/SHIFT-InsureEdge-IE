// Go-Live WP-0: policy emails (cancellation, do-not-renew, pending cancellation; SOTP-300/308/330/352/374/381).
// Templates live in PolicyEmailTemplate (database/mssql-app/017_policy_email_templates.sql); every email
// sent is written to the legacy Email + EmailAttachment tables, as OutSystems does.
namespace InsureEdge.Application.Interfaces;

/// <summary>A general email with any number of recipients and attachments.</summary>
public record EmailMessage(
    IReadOnlyList<string> To,
    IReadOnlyList<string> Cc,
    IReadOnlyList<string> Bcc,
    string Subject,
    string HtmlBody,
    IReadOnlyList<EmailAttachment> Attachments,
    string? FromEmail = null);

public enum PolicyRecipientRole { Insured, Broker, AdditionalInsured, AdditionalOrganisation }

public record PolicyRecipient(PolicyRecipientRole Role, string Name, string Email);

/// <summary>Primary = insured + broker; AdditionalParties = additional named insureds and organisations.</summary>
public record PolicyRecipients(IReadOnlyList<PolicyRecipient> Primary, IReadOnlyList<PolicyRecipient> AdditionalParties);

public interface IPolicyRecipientResolver
{
    Task<PolicyRecipients> GetAsync(long policyId, CancellationToken ct = default);
}

public enum PolicyEmailRouting
{
    /// <summary>One email: To = insured + broker, CC = all additional parties (SOTP-308, 330, pending cancellation).</summary>
    OneEmailWithCc,
    /// <summary>One email to insured + broker, plus one email per additional party (SOTP-300).</summary>
    SeparateEmails,
}

/// <summary>POLICY_EMAIL_MODE. Off is the default: the copied server data holds real customers' addresses.</summary>
public enum PolicyEmailMode { Off, Redirect, Live }

public record PolicyEmailRequest(
    long PolicyId,
    string TemplateCode,
    PolicyEmailRouting Routing,
    long CreatedBy,
    IReadOnlyDictionary<string, string?>? Placeholders = null,
    IReadOnlyList<EmailAttachment>? Attachments = null);

public record PolicyEmailResult(bool Success, string Message, int EmailsSent, IReadOnlyList<long> EmailLogIds)
{
    public static PolicyEmailResult Fail(string message) => new(false, message, 0, Array.Empty<long>());
}

public interface IPolicyEmailService
{
    Task<PolicyEmailResult> SendAsync(PolicyEmailRequest request, CancellationToken ct = default);
}

public record PolicyEmailTemplateText(string Subject, string HtmlBody);

public interface IPolicyEmailTemplateStore
{
    Task<PolicyEmailTemplateText?> GetAsync(long clientId, string templateCode, CancellationToken ct = default);
}

/// <summary>One sent email for the legacy Email / EmailAttachment tables.</summary>
public record EmailLogEntry(
    long ClientId,
    long? PolicyId,
    string? Sender,
    IReadOnlyList<string> To,
    IReadOnlyList<string> Cc,
    string Subject,
    string HtmlBody,
    string Category,
    long CreatedBy,
    IReadOnlyList<EmailAttachment> Attachments);

public interface IEmailLog
{
    /// <summary>Writes the Email row and its attachments; returns Email.Id.</summary>
    Task<long> WriteAsync(EmailLogEntry entry, CancellationToken ct = default);
}
