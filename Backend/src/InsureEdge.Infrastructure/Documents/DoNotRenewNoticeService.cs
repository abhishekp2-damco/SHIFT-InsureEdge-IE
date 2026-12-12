// Go-Live WP-3: Do Not Renew notices and emails.
//   HB-initiated (SOTP-322, 330): Submit Do Not Renew records the uploaded notice (PolicyNoticeUpload);
//     a daily job emails it once the policy is within 60 days of expiry, To insured + broker, CC the
//     additional named insureds / organisations.
//   Producer-initiated (SOTP-338, 308): deleting a renewal quote generates the state notice (Nonrenewal,
//     "Client Request", notice date = today), saves it on the policy and emails it the same way.
using System.Text.Json;
using InsureEdge.Application.Interfaces;
using InsureEdge.Application.Services;
using InsureEdge.Domain.Entities;
using InsureEdge.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace InsureEdge.Infrastructure.Documents;

public class DoNotRenewNoticeService : IDoNotRenewNoticeService
{
    /// <summary>PolicyDocument.TransactionType of the notice generated when a producer deletes a renewal quote.</summary>
    public const string GeneratedNoticeTransactionType = "Nonrenewal";
    /// <summary>SOTP-330: the HB nonrenewal email goes out this many days before expiry.</summary>
    public const int EmailDaysBeforeExpiry = 60;
    /// <summary>SOTP-338: Section D reason when the producer deletes the renewal quote.</summary>
    public const string ClientRequestReason = "Client Request";
    public const string InsuredRequestedBy = "INSURED";

    private readonly InsureEdgeDbContext _db;
    private readonly IPolicyNoticeService _notices;
    private readonly IPolicyEmailService _email;
    private readonly IBlobStorageService _blob;
    private readonly ILogger<DoNotRenewNoticeService> _log;

    public DoNotRenewNoticeService(InsureEdgeDbContext db, IPolicyNoticeService notices, IPolicyEmailService email,
        IBlobStorageService blob, ILogger<DoNotRenewNoticeService> log)
    {
        _db = db;
        _notices = notices;
        _email = email;
        _blob = blob;
        _log = log;
    }

    // ── Producer deletes a renewal quote (SOTP-338, 308) ───────────────────

    public async Task<string?> FindRenewalPolicyNumberAsync(long clientId, string submissionId, CancellationToken ct = default)
    {
        var data = await _db.Submissions.Where(s => s.Id == submissionId && s.ClientId == clientId)
            .Select(s => s.Data).FirstOrDefaultAsync(ct);
        var keys = ReadDraftKeys(data);
        if (keys.QuoteNumber != null)
        {
            // The renewal draft is the Policy row the submission is linked to (as SubmissionRepository.DeleteAsync finds it).
            var draft = await _db.Policies.Where(p => p.ClientId == clientId && p.QuoteNumber == keys.QuoteNumber)
                .OrderByDescending(p => p.Id).Select(p => new { p.PolicyType, p.PolicyNumber }).FirstOrDefaultAsync(ct);
            if (draft != null)
                return IsRenewal(draft.PolicyType) && !string.IsNullOrWhiteSpace(draft.PolicyNumber) ? draft.PolicyNumber : null;
        }
        return IsRenewal(keys.ScreenCode) ? keys.PolicyNumber : null;
    }

    internal static bool IsRenewal(string? policyTypeOrScreenCode) =>
        !string.IsNullOrWhiteSpace(policyTypeOrScreenCode)
        && policyTypeOrScreenCode.Trim().StartsWith(LegacyValues.Renewal, StringComparison.OrdinalIgnoreCase);

    /// <summary>form.quoteNumber, form.screenCode and form.policyNumber from a Submission's JSON.</summary>
    internal static (string? QuoteNumber, string? ScreenCode, string? PolicyNumber) ReadDraftKeys(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return (null, null, null);
        try
        {
            using var doc = JsonDocument.Parse(json);
            if (!doc.RootElement.TryGetProperty("form", out var form) || form.ValueKind != JsonValueKind.Object) return (null, null, null);
            string? S(string name) => form.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String
                && !string.IsNullOrWhiteSpace(v.GetString()) ? v.GetString()!.Trim() : null;
            return (S("quoteNumber"), S("screenCode"), S("policyNumber"));
        }
        catch (JsonException)
        {
            return (null, null, null);
        }
    }

    public async Task<PolicyEmailResult> SendProducerNonrenewalAsync(long clientId, string policyNumber, long userId,
        CancellationToken ct = default)
    {
        var policyId = await PolicyNoticeService.CurrentPolicyIdAsync(_db, clientId, policyNumber, ct);
        if (policyId == null) return PolicyEmailResult.Fail($"Policy '{policyNumber}' not found.");
        var today = DateOnly.FromDateTime(DateTime.Today);

        var file = await _notices.GenerateStateNoticeAsync(clientId, policyNumber, new PolicyNoticeRequest(
            PolicyNoticeKind.Nonrenewal, null, InsuredRequestedBy, ClientRequestReason, null, today), ct);
        if (!file.Success) return PolicyEmailResult.Fail(file.Message);

        var fileName = file.FileName ?? $"{PolicyNoticeService.NoticeTitle}.docx";
        var contentType = file.ContentType ?? StaticDocumentSource.ContentTypeFor(fileName);
        try
        {
            using var content = new MemoryStream(file.Bytes!);
            await PolicyNoticeService.SaveDocumentAsync(_db, _blob, _log, clientId, policyId.Value, userId, fileName,
                GeneratedNoticeTransactionType, content, contentType, ct);
        }
        catch (Exception ex)
        {
            // The email still carries the notice; a failed save is logged, not fatal.
            _log.LogError(ex, "Saving the producer nonrenewal notice failed for policy {PolicyId}", policyId);
        }

        return await _email.SendAsync(new PolicyEmailRequest(policyId.Value, PolicyEmailTemplateCodes.NonRenewedByInsured,
            PolicyEmailRouting.OneEmailWithCc, userId, Attachments: new[] { new EmailAttachment(fileName, contentType, file.Bytes!) }), ct);
    }

    // ── HB Do Not Renew, 60 days before expiry (SOTP-330) ─────────────────

    /// <summary>In force and expiring within <see cref="EmailDaysBeforeExpiry"/> days (a late Do Not Renew is emailed at once).</summary>
    internal static bool IsDueForEmail(DateOnly? expiry, DateOnly today) =>
        expiry.HasValue && expiry.Value >= today && expiry.Value <= today.AddDays(EmailDaysBeforeExpiry);

    /// <summary>
    /// Runs <paramref name="send"/> for each policy and counts the outcome: true = sent, false = failed,
    /// null = nothing sent and not a failure (email mode Off). An exception is logged and counted as failed,
    /// and the loop continues; only cancellation stops it.
    /// </summary>
    internal static async Task<(int Sent, int Failed)> ForEachPolicyAsync<T>(IEnumerable<T> items, Func<T, string?> name,
        Func<T, Task<bool?>> send, ILogger log, CancellationToken ct)
    {
        int sent = 0, failed = 0;
        foreach (var item in items)
        {
            ct.ThrowIfCancellationRequested();
            try
            {
                var outcome = await send(item);
                if (outcome == true) sent++;
                else if (outcome == false) failed++;
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                failed++;
                log.LogError(ex, "Do Not Renew email failed for policy {PolicyNumber}.", name(item));
            }
        }
        return (sent, failed);
    }

    public async Task<DailyJobResult> SendDueHbNonrenewalEmailsAsync(DateOnly today, CancellationToken ct = default)
    {
        var latest = today.AddDays(EmailDaysBeforeExpiry);
        var pending = await (
                from u in _db.PolicyNoticeUploads
                join p in _db.Policies on u.PolicyId equals p.Id
                where u.NoticeKind == PolicyNoticeUploadKinds.Nonrenewal && u.EmailedOn == null
                      && LegacyValues.DoNotRenewStatuses.Contains(p.PolicyStatus!)
                      && p.ExpiryDate != null && p.ExpiryDate >= today && p.ExpiryDate <= latest
                select new { u.Id, u.PolicyId, u.PolicyDocumentId, u.CreatedBy, p.PolicyNumber })
            .ToListAsync(ct);

        // One email per policy, with the latest uploaded notice.
        var due = pending.GroupBy(u => u.PolicyId).Select(g => g.OrderByDescending(u => u.Id).First()).ToList();

        // Code review CR-5: each policy is handled on its own, so one bad notice row, template lookup or SQL
        // error does not stop the emails of every policy after it.
        var (sent, failed) = await ForEachPolicyAsync(due, item => item.PolicyNumber, async item =>
        {
            var attachment = await PolicyNoticeService.GetDocumentAttachmentAsync(_db, _blob, item.PolicyId, item.PolicyDocumentId, ct);
            if (attachment == null)
            {
                _log.LogWarning("Do Not Renew email: the uploaded notice {DocumentId} of policy {PolicyNumber} could not be read.",
                    item.PolicyDocumentId, item.PolicyNumber);
                return false;
            }

            var result = await _email.SendAsync(new PolicyEmailRequest(item.PolicyId, PolicyEmailTemplateCodes.NonRenewedByHb,
                PolicyEmailRouting.OneEmailWithCc, item.CreatedBy ?? 0, Attachments: new[] { attachment }), ct);
            if (result.EmailsSent > 0)
            {
                // Mark every pending upload of the policy, so an older one is not sent later.
                var now = DateTime.UtcNow;
                await _db.PolicyNoticeUploads
                    .Where(u => u.PolicyId == item.PolicyId && u.NoticeKind == PolicyNoticeUploadKinds.Nonrenewal && u.EmailedOn == null)
                    .ExecuteUpdateAsync(s => s.SetProperty(u => u.EmailedOn, now), ct);
                return true;
            }

            // Off mode reports success with nothing sent; the policy stays pending until emails are on.
            _log.LogInformation("Do Not Renew email for policy {PolicyNumber}: {Message}", item.PolicyNumber, result.Message);
            return result.Success ? null : false;
        }, _log, ct);

        return new DailyJobResult(sent,
            $"{due.Count} Do Not Renew polic{(due.Count == 1 ? "y" : "ies")} due; emailed {sent}, failed {failed}.");
    }
}
