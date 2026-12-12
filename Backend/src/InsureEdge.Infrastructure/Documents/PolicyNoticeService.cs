// Go-Live WP-2 (SOTP-274, 292, 300; field checklist from IN-2504): the state "Notice of Cancellation
// or Nonrenewal". The Word template for each state is a StateDocument row (kind CancelNonrenewNotice)
// pointing at a Plumsail template; the underwriter downloads it, completes it, and uploads it back
// to Documents > Client Documents before Submit Cancellation. The uploaded file is what the
// cancellation emails carry.
//
// The merge-field names below follow the form's sections (A, B, C, D, I, J). The Forms Matrix
// was not available when this was written, so check them against the Plumsail template.
using System.Globalization;
using System.Text.Json;
using InsureEdge.Application.Interfaces;
using InsureEdge.Application.Services;
using InsureEdge.Domain.Entities;
using InsureEdge.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace InsureEdge.Infrastructure.Documents;

/// <summary>The policy facts the notice needs, loaded once (plain values so the JSON can be tested).</summary>
public sealed record PolicyNoticeFacts(
    string PolicyNumber,
    string? Insurer,
    DateOnly? PolicyEffectiveDate,
    DateOnly? PolicyExpirationDate,
    string? NamedInsured,
    string? InsuredEmail,
    NoticeAddress? MailingAddress,
    NoticeAddress? RiskAddress,
    string? ProducerName,
    string? ProducerCode,
    IReadOnlyList<NoticeMortgagee> Mortgagees);

public sealed record NoticeAddress(string? Line, string? City, string? State, string? Zip);

public sealed record NoticeMortgagee(string? Name, string? Line, string? City, string? State, string? Zip, string? LoanNumber);

public class PolicyNoticeService : IPolicyNoticeService
{
    /// <summary>PolicyDocument.TransactionType of Client Documents uploads (same as DocumentGenerationService).</summary>
    public const string ClientUploadTransactionType = "ClientUpload";
    /// <summary>
    /// Code review CR-8: PolicyDocument.TransactionType of an uploaded state notice (cancel or non-renew). It is
    /// listed under Client Documents like any upload, but only this type satisfies the SOTP-292/322 "notice
    /// uploaded" rule, so an unrelated Client Documents file cannot be sent as the notice.
    /// </summary>
    public const string NoticeUploadTransactionType = "StateNoticeUpload";
    /// <summary>Blob folder name for uploaded notices.</summary>
    public const string NoticeBlobCategory = "CancelNotice";
    public const string NoticeTitle = "Notice of Cancellation or Nonrenewal";
    /// <summary>Policies start and end at 12:01 AM standard time at the risk location.</summary>
    public const string EffectiveTime = "12:01 AM";

    private readonly InsureEdgeDbContext _db;
    private readonly IDocumentPackageBuilder _builder;
    private readonly IRiskStateResolver _riskState;
    private readonly IStateDocumentResolver _stateDocuments;
    private readonly IPolicyRecipientResolver _recipients;
    private readonly IPolicyEmailService _email;
    private readonly IBlobStorageService _blob;
    private readonly ILogger<PolicyNoticeService> _log;

    public PolicyNoticeService(InsureEdgeDbContext db, IDocumentPackageBuilder builder, IRiskStateResolver riskState,
        IStateDocumentResolver stateDocuments, IPolicyRecipientResolver recipients, IPolicyEmailService email,
        IBlobStorageService blob, ILogger<PolicyNoticeService> log)
    {
        _db = db;
        _builder = builder;
        _riskState = riskState;
        _stateDocuments = stateDocuments;
        _recipients = recipients;
        _email = email;
        _blob = blob;
        _log = log;
    }

    // ── Download (SOTP-274) ────────────────────────────────────────────────

    public async Task<PolicyNoticeFile> GenerateStateNoticeAsync(long clientId, string policyNumber, PolicyNoticeRequest request,
        CancellationToken ct = default)
    {
        var policyId = await CurrentPolicyIdAsync(clientId, policyNumber, ct);
        if (policyId == null) return PolicyNoticeFile.Fail($"Policy '{policyNumber}' not found.");

        var state = await _riskState.GetRiskStateAsync(policyId.Value, ct);
        if (state == null) return PolicyNoticeFile.Fail("The policy's risk location state is not known, so the state notice cannot be chosen.");
        var row = await _stateDocuments.GetAsync(clientId, StateDocumentKinds.CancelNonrenewNotice, state, ct);
        if (row == null) return PolicyNoticeFile.Fail($"The {NoticeTitle} for {state} has not been set up yet.");

        var facts = await LoadFactsAsync(policyId.Value, ct);
        if (facts == null) return PolicyNoticeFile.Fail($"Policy '{policyNumber}' not found.");
        var json = BuildNoticeJson(facts, request, request.NoticeDate ?? DateOnly.FromDateTime(DateTime.Today));

        var label = $"{state} {NoticeTitle}";
        var built = await _builder.BuildAsync(clientId,
            new DocumentPart[] { new StateDocumentPart(StateDocumentKinds.CancelNonrenewNotice, state, json, label) },
            DocumentPackageOutput.SingleDocument, ct);
        if (!built.Success) return PolicyNoticeFile.Fail(built.Message);

        return new PolicyNoticeFile(true, built.Message, built.Bytes, NoticeFileName(row.FileName, state, built.ContentType), built.ContentType);
    }

    internal static string NoticeFileName(string? configured, string state, string? contentType)
    {
        if (!string.IsNullOrWhiteSpace(configured)) return configured!;
        var extension = contentType switch
        {
            "application/pdf" => ".pdf",
            "application/msword" => ".doc",
            _ => ".docx",
        };
        return $"{state} {NoticeTitle}{extension}";
    }

    /// <summary>The merge data for the notice (IN-2504: sections A, B, C, I and J; D for WP-3).</summary>
    internal static string BuildNoticeJson(PolicyNoticeFacts f, PolicyNoticeRequest r, DateOnly noticeDate) =>
        JsonSerializer.Serialize(BuildNoticePayload(f, r, noticeDate));

    internal static string FormatDate(DateOnly? d) => d?.ToString("MM/dd/yyyy", CultureInfo.InvariantCulture) ?? "";

    /// <summary>The notice's merge fields; WP-4 adds the Pending Cancellation fields to the same set.</summary>
    internal static Dictionary<string, object> BuildNoticePayload(PolicyNoticeFacts f, PolicyNoticeRequest r, DateOnly noticeDate)
    {
        static string D(DateOnly? d) => FormatDate(d);
        static string X(bool on) => on ? "X" : "";
        var reason = string.IsNullOrWhiteSpace(r.OtherReason) ? r.Reason ?? "" : $"{r.Reason} - {r.OtherReason}";
        var isCancellation = r.Kind == PolicyNoticeKind.Cancellation;
        var clientRequest = string.Equals(r.Reason, "Client Request", StringComparison.OrdinalIgnoreCase);
        var nonPayment = (r.Reason ?? "").Contains("payment", StringComparison.OrdinalIgnoreCase);
        var mailing = f.MailingAddress ?? f.RiskAddress;

        var payload = new Dictionary<string, object>
        {
            // A. Policy, insured and producer (everything except the Third-Party Designee).
            ["Insurer"] = f.Insurer ?? "",
            ["PolicyNo"] = f.PolicyNumber,
            ["LineOfBusiness"] = "Homeowners",
            ["PolEffDt"] = D(f.PolicyEffectiveDate),
            ["PolExpDt"] = D(f.PolicyExpirationDate),
            ["NamedInsured"] = f.NamedInsured ?? "",
            ["NamedInsuredAddressLine"] = mailing?.Line ?? "",
            ["NamedInsuredAddressCity"] = mailing?.City ?? "",
            ["NamedInsuredAddressState"] = mailing?.State ?? "",
            ["NamedInsuredAddressZip"] = mailing?.Zip ?? "",
            ["LocAddress"] = f.RiskAddress?.Line ?? "",
            ["LocAddressCity"] = f.RiskAddress?.City ?? "",
            ["LocAddressState"] = f.RiskAddress?.State ?? "",
            ["LocAddressZip"] = f.RiskAddress?.Zip ?? "",
            ["Producer"] = f.ProducerName ?? "",
            ["ProducerCode"] = f.ProducerCode ?? "",

            // B. Type of notice and reason ('X' marks).
            ["Cancellation"] = X(isCancellation),
            ["Nonrenewal"] = X(!isCancellation),
            ["ReasonNonPayment"] = X(nonPayment),
            ["ReasonInsuredRequest"] = X(clientRequest),
            ["ReasonUnderwriting"] = X(!nonPayment && !clientRequest && !string.IsNullOrWhiteSpace(r.Reason)),
            ["RequestedBy"] = r.RequestedBy ?? "",
            ["Reason"] = reason,

            // C. Dates.
            ["NoticeDate"] = D(noticeDate),
            ["EffectiveDate"] = D(r.EffectiveDate ?? f.PolicyExpirationDate),
            ["EffectiveTime"] = EffectiveTime,

            // D. Statement (SOTP-338 uses "This is a nonrenewal. Reason: Client Request").
            ["Statement"] = string.IsNullOrWhiteSpace(reason)
                ? $"This is a {(isCancellation ? "cancellation" : "nonrenewal")}."
                : $"This is a {(isCancellation ? "cancellation" : "nonrenewal")}. Reason: {reason}",
            // SOTP-338: 'X' on the "This is a nonrenewal. Reason:" row in Section D.
            ["NonrenewalReasonRow"] = X(!isCancellation && !string.IsNullOrWhiteSpace(reason)),
            ["NonrenewalReason"] = isCancellation ? "" : reason,

            // I. Delivery: 'X' on Electronic delivery, Mortgagee/Loss Payee, Scheduled Lender(s) and Loss Payee(s).
            ["DeliveryElectronic"] = "X",
            ["DeliveryMortgagee"] = "X",
            ["DeliveryScheduledLenders"] = "X",
            ["DeliveryLossPayees"] = "X",
            ["Sent"] = D(noticeDate),
            ["AddressUsed"] = f.InsuredEmail ?? "",

            // J. Mortgagees and lenders (everything except Email).
            ["Mortgagee"] = f.Mortgagees.Select(m => new Dictionary<string, string>
            {
                ["Name"] = m.Name ?? "",
                ["AddressLine"] = m.Line ?? "",
                ["City"] = m.City ?? "",
                ["State"] = m.State ?? "",
                ["Zip"] = m.Zip ?? "",
                ["LoanNo"] = m.LoanNumber ?? "",
            }).ToList(),
        };
        return payload;
    }

    internal Task<PolicyNoticeFacts?> LoadFactsAsync(long policyId, CancellationToken ct) =>
        LoadFactsAsync(_db, _recipients, policyId, ct);

    internal static async Task<PolicyNoticeFacts?> LoadFactsAsync(InsureEdgeDbContext _db, IPolicyRecipientResolver _recipients,
        long policyId, CancellationToken ct)
    {
        var policy = await _db.Policies.Where(p => p.Id == policyId)
            .Select(p => new
            {
                p.PolicyNumber, p.WritingCompany, p.EffectiveDate, p.ExpiryDate, p.InsuredName,
                Producer = p.Intermediary != null ? p.Intermediary.IntermediaryName : null,
                ProducerCode = p.Intermediary != null ? p.Intermediary.IntermediaryCode : null,
            })
            .FirstOrDefaultAsync(ct);
        if (policy == null) return null;

        var addresses = await _db.RiskAddresses.Where(a => a.PolicyId == policyId && a.IsActive != false)
            .Select(a => new { a.AddressType, a.LocationNumber, a.Id, a.GoogleAddress, a.City, a.State, a.ZipCode })
            .ToListAsync(ct);
        static bool IsMailing(string? type) => string.Equals(type?.Trim(), "MAILING", StringComparison.OrdinalIgnoreCase);
        var risk = addresses.Where(a => !IsMailing(a.AddressType)).OrderBy(a => a.LocationNumber ?? int.MaxValue).ThenBy(a => a.Id).FirstOrDefault();
        var mailing = addresses.Where(a => IsMailing(a.AddressType)).OrderBy(a => a.Id).FirstOrDefault();

        var mortgagees = await _db.PolicyMortgages.Where(m => m.PolicyId == policyId && m.IsDeleted != true)
            .OrderBy(m => m.RecordNumber ?? int.MaxValue).ThenBy(m => m.Id)
            .Select(m => new NoticeMortgagee(m.MortgageName, m.GoogleAddress, m.City, m.State, m.ZipCode, m.LoanNumber))
            .ToListAsync(ct);

        var recipients = await _recipients.GetAsync(policyId, ct);
        var insured = recipients.Primary.FirstOrDefault(r => r.Role == PolicyRecipientRole.Insured);

        return new PolicyNoticeFacts(policy.PolicyNumber, policy.WritingCompany, policy.EffectiveDate, policy.ExpiryDate,
            policy.InsuredName ?? insured?.Name, insured?.Email,
            mailing == null ? null : new NoticeAddress(mailing.GoogleAddress, mailing.City, mailing.State, mailing.ZipCode),
            risk == null ? null : new NoticeAddress(risk.GoogleAddress, risk.City, risk.State, risk.ZipCode),
            policy.Producer, policy.ProducerCode, mortgagees);
    }

    // ── Upload (SOTP-292) ──────────────────────────────────────────────────

    public async Task<ClientDocumentDto> UploadNoticeAsync(long clientId, long userId, string policyNumber, string fileName,
        Stream content, string? contentType, CancellationToken ct = default)
    {
        var policyId = await CurrentPolicyIdAsync(clientId, policyNumber, ct)
            ?? throw new KeyNotFoundException($"Policy '{policyNumber}' not found.");
        var document = await SaveDocumentAsync(_db, _blob, _log, clientId, policyId, userId, fileName,
            NoticeUploadTransactionType, content, contentType, ct);
        return new ClientDocumentDto(document.Id, document.FileName ?? fileName, document.CreatedOn);
    }

    /// <summary>
    /// Saves a notice as a PolicyDocument: in blob storage when it is set up, otherwise (local runs) in
    /// the row's BinaryFileTemp, as OutSystems does.
    /// </summary>
    internal static async Task<PolicyDocument> SaveDocumentAsync(InsureEdgeDbContext db, IBlobStorageService blobs, ILogger log,
        long clientId, long policyId, long userId, string fileName, string transactionType, Stream content, string? contentType,
        CancellationToken ct)
    {
        var document = new PolicyDocument
        {
            ClientId = clientId,
            PolicyId = policyId,
            FileName = Path.GetFileName(fileName),
            FileType = Path.GetExtension(fileName).TrimStart('.'),
            TransactionType = transactionType,
            CreatedBy = userId,
            CreatedOn = DateTime.UtcNow,
        };
        if (blobs.IsConfigured)
        {
            document.BlobPath = await blobs.UploadPolicyDocumentAsync(clientId.ToString(), policyId.ToString(), NoticeBlobCategory,
                document.FileName, content, contentType, ct);
        }
        else
        {
            using var buffer = new MemoryStream();
            await content.CopyToAsync(buffer, ct);
            document.BinaryFileTemp = buffer.ToArray();
            log.LogWarning("Blob storage is not configured; {File} for policy {PolicyId} is stored in the database row.", document.FileName, policyId);
        }

        db.PolicyDocuments.Add(document);
        await db.SaveChangesAsync(ct);
        return document;
    }

    // ── Emails (SOTP-300) ──────────────────────────────────────────────────

    public async Task<PolicyEmailResult> SendCancellationEmailsAsync(long policyId, long noticeDocumentId, long userId,
        CancellationToken ct = default)
    {
        var attachment = await GetDocumentAttachmentAsync(_db, _blob, policyId, noticeDocumentId, ct);
        if (attachment == null) return PolicyEmailResult.Fail("The uploaded cancel notice was not found or could not be read.");
        return await _email.SendAsync(new PolicyEmailRequest(policyId, PolicyEmailTemplateCodes.Cancellation,
            PolicyEmailRouting.SeparateEmails, userId, Attachments: new[] { attachment }), ct);
    }

    /// <summary>A PolicyDocument of the policy as an email attachment (blob or BinaryFileTemp); null if missing.</summary>
    internal static async Task<EmailAttachment?> GetDocumentAttachmentAsync(InsureEdgeDbContext db, IBlobStorageService blobs,
        long policyId, long documentId, CancellationToken ct)
    {
        var doc = await db.PolicyDocuments.Where(d => d.Id == documentId && d.PolicyId == policyId)
            .Select(d => new { d.FileName, d.FileType, d.BlobPath, d.BinaryFileTemp }).FirstOrDefaultAsync(ct);
        if (doc == null) return null;

        byte[]? bytes = doc.BinaryFileTemp;
        string? contentType = null;
        if (!string.IsNullOrEmpty(doc.BlobPath))
        {
            var blob = await blobs.DownloadAsync(doc.BlobPath, ct);
            if (blob != null)
            {
                await using var stream = blob.Value.Content;
                using var buffer = new MemoryStream();
                await stream.CopyToAsync(buffer, ct);
                bytes = buffer.ToArray();
                contentType = blob.Value.ContentType;
            }
        }
        if (bytes == null || bytes.Length == 0) return null;

        var fileName = doc.FileName ?? $"{NoticeTitle}.{doc.FileType}";
        return new EmailAttachment(fileName, contentType ?? StaticDocumentSource.ContentTypeFor(fileName), bytes);
    }

    private Task<long?> CurrentPolicyIdAsync(long clientId, string policyNumber, CancellationToken ct) =>
        CurrentPolicyIdAsync(_db, clientId, policyNumber, ct);

    // Same rule as PolicyQuoteRepository.CurrentPolicyIdAsync: one policy number has many rows.
    internal static async Task<long?> CurrentPolicyIdAsync(InsureEdgeDbContext db, long clientId, string policyNumber, CancellationToken ct)
    {
        var rows = await db.Policies
            .Where(p => p.ClientId == clientId && p.PolicyNumber == policyNumber && p.PolicyStatus != "Draft")
            .Select(p => new { p.Id, p.PolicyType, p.PolicyStatus })
            .ToListAsync(ct);
        var current = PolicyRules.PickCurrent(
            rows.Where(r => PolicyRules.IsCurrentCandidate(r.PolicyType, r.PolicyStatus)), r => r.PolicyStatus, r => r.Id);
        return current?.Id ?? rows.OrderByDescending(r => r.Id).Select(r => (long?)r.Id).FirstOrDefault();
    }
}
