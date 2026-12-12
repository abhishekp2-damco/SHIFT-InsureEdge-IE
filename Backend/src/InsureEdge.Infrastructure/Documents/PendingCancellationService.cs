// Go-Live WP-4: Pending Cancellation for late monthly installments (SOTP-345, 352, 360, 367, 374, 381).
//
// SOTP-345 picks Active policies with Responsible Party = INSURED and Payment Frequency = MONTHLY with an
// installment due in the last CatchUpDays days (up to yesterday) that is still unpaid (IsUnpaidInstallment:
// not paid, not cancelled with the policy, any Tranzpay status but SUCCESS). For each one:
//   1. the state "Notice of Cancellation or Nonrenewal" PDF is generated from the risk state's StateDocument
//      (kind PendingCancelNotice, a Plumsail template), with the SOTP-360 calculated fields;
//   2. the notice is saved under the policy's documents;
//   3. Status becomes Pending Cancellation;
//   4. the state email (Texas / five states / all others) goes To the insured and broker, CC the additional
//      parties, with the notice attached.
// A policy whose state has no notice template or no non-payment days set up is skipped (and logged), so it
// is never moved to Pending Cancellation without a notice.
//
// SOTP-367 sets a Pending Cancellation policy back to Active when none of its past-due installments is
// still unpaid (Tranzpay sets IsPaid when the insured pays).
using InsureEdge.Application.Interfaces;
using InsureEdge.Application.Services;
using InsureEdge.Domain.Entities;
using InsureEdge.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using System.Globalization;
using System.Linq.Expressions;
using System.Text.Json;

namespace InsureEdge.Infrastructure.Documents;

/// <summary>SOTP-360 calculated fields.</summary>
public sealed record PendingCancelDates(int DaysInForce, int DaysInForceAtCancellation, DateOnly CancelDate);

public class PendingCancellationService : IPendingCancellationService
{
    public const string ResponsiblePartyInsured = "INSURED";
    public const string FrequencyMonthly = "MONTHLY";
    /// <summary>SOTP-360: the generated file's name.</summary>
    public const string NoticeFileName = PolicyNoticeService.NoticeTitle + ".pdf";
    /// <summary>PolicyDocument.TransactionType of the generated notice.</summary>
    public const string NoticeTransactionType = "PendingCancellation";
    public const string NonPaymentReason = "Non-payment of premium";
    public const string CompanyRequestedBy = "COMPANY";

    /// <summary>
    /// How many days back the start job looks, so a missed run (API down, job off for a day) still catches the
    /// installment. Decision D6 default: up to 7 days overdue.
    /// </summary>
    public const int CatchUpDays = 7;

    /// <summary>
    /// SOTP-345/367: an installment is still unpaid when it is not paid and was not cancelled with the policy.
    /// Every Tranzpay status other than SUCCESS counts (PENDING, PROCESSING, FAILED, FAILURE, DECLINED, ERROR,
    /// CREATE_FAILED, REVIEW_REQUIRED, a cancelled payment attempt...); a policy cancellation sets CancelledOn.
    /// Used by both jobs so they agree on what "late" means.
    /// </summary>
    internal static readonly Expression<Func<PolicyPaymentTransaction, bool>> IsUnpaidInstallment =
        t => t.IsPaid != true && t.CancelledOn == null && (t.TransactionStatus == null || t.TransactionStatus != "SUCCESS");

    /// <summary>The start job's due-date window: from <see cref="CatchUpDays"/> days ago up to yesterday.</summary>
    internal static (DateOnly From, DateOnly To) StartWindow(DateOnly today) => (today.AddDays(-CatchUpDays), today.AddDays(-1));

    /// <summary>Unpaid installments due in [from, to].</summary>
    internal static IQueryable<PolicyPaymentTransaction> UnpaidInstallmentsDue(IQueryable<PolicyPaymentTransaction> source,
        DateOnly from, DateOnly to) =>
        source.Where(IsUnpaidInstallment).Where(t => t.DueDate >= from && t.DueDate <= to);

    private readonly InsureEdgeDbContext _db;
    private readonly IDocumentPackageBuilder _builder;
    private readonly IRiskStateResolver _riskState;
    private readonly IStateDocumentResolver _stateDocuments;
    private readonly IPolicyRecipientResolver _recipients;
    private readonly IPolicyEmailService _email;
    private readonly IBlobStorageService _blob;
    private readonly ILogger<PendingCancellationService> _log;

    public PendingCancellationService(InsureEdgeDbContext db, IDocumentPackageBuilder builder, IRiskStateResolver riskState,
        IStateDocumentResolver stateDocuments, IPolicyRecipientResolver recipients, IPolicyEmailService email,
        IBlobStorageService blob, ILogger<PendingCancellationService> log)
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

    // ── SOTP-360 calculations ──────────────────────────────────────────────

    /// <summary>
    /// DaysInForce = notice date - policy effective date; DaysInForceAtCan = DaysInForce + the state's
    /// non-payment days; CancelDate = notice date + non-payment days + 1.
    /// </summary>
    internal static PendingCancelDates Calculate(DateOnly noticeDate, DateOnly? policyEffectiveDate, int nonPaymentDays)
    {
        var daysInForce = policyEffectiveDate.HasValue ? Math.Max(0, noticeDate.DayNumber - policyEffectiveDate.Value.DayNumber) : 0;
        return new PendingCancelDates(daysInForce, daysInForce + nonPaymentDays, noticeDate.AddDays(nonPaymentDays + 1));
    }

    /// <summary>The notice's merge data: the WP-2 sections plus the SOTP-360 fields.</summary>
    internal static string BuildPendingCancelJson(PolicyNoticeFacts facts, DateOnly noticeDate, PendingCancelDates dates,
        DateOnly installmentDueDate, decimal amountDue)
    {
        var payload = PolicyNoticeService.BuildNoticePayload(facts, new PolicyNoticeRequest(
            PolicyNoticeKind.Cancellation, dates.CancelDate, CompanyRequestedBy, NonPaymentReason, null, noticeDate), noticeDate);
        payload["SystemDate"] = PolicyNoticeService.FormatDate(noticeDate);
        payload["DaysInForce"] = dates.DaysInForce.ToString(CultureInfo.InvariantCulture);
        payload["DaysInForceAtCan"] = dates.DaysInForceAtCancellation.ToString(CultureInfo.InvariantCulture);
        payload["CancelDate"] = PolicyNoticeService.FormatDate(dates.CancelDate);
        payload["InstallmentDueDate"] = PolicyNoticeService.FormatDate(installmentDueDate);
        payload["AmountDue"] = amountDue.ToString("C2", CultureInfo.GetCultureInfo("en-US"));
        return JsonSerializer.Serialize(payload);
    }

    // ── SOTP-345 ───────────────────────────────────────────────────────────

    public async Task<DailyJobResult> StartPendingCancellationsAsync(DateOnly today, CancellationToken ct = default)
    {
        // Only Active policies are picked, so a policy already in Pending Cancellation is not processed twice.
        var (windowFrom, windowTo) = StartWindow(today);
        var rows = await (
                from p in _db.Policies
                join pr in _db.PolicyPremiums on p.Id equals pr.PolicyId
                join t in UnpaidInstallmentsDue(_db.PolicyPaymentTransactions, windowFrom, windowTo) on pr.Id equals t.PolicyPremiumId
                where p.PolicyStatus == "Active" && LegacyValues.PolicyCodes.Contains(p.PolicyType!)
                      && pr.ResponsibleParty == ResponsiblePartyInsured && pr.PaymentFrequency == FrequencyMonthly
                      && pr.IsCancelled != true
                select new { p.Id, p.ClientId, p.PolicyNumber, t.AmountDue, t.DueDate })
            .ToListAsync(ct);

        var due = rows.GroupBy(r => r.Id)
            .Select(g => new
            {
                PolicyId = g.Key, g.First().ClientId, g.First().PolicyNumber,
                AmountDue = g.Sum(r => r.AmountDue), DueDate = g.Min(r => r.DueDate),
            })
            .ToList();

        int started = 0, skipped = 0, emailed = 0;
        foreach (var item in due)
        {
            ct.ThrowIfCancellationRequested();
            try
            {
                var outcome = await StartOneAsync(item.PolicyId, item.ClientId, item.PolicyNumber, today, item.DueDate, item.AmountDue, ct);
                if (outcome == null) { skipped++; continue; }
                started++;
                if (outcome.Value) emailed++;
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                skipped++;
                _log.LogError(ex, "Pending Cancellation failed for policy {PolicyNumber}.", item.PolicyNumber);
            }
        }

        return new DailyJobResult(started,
            $"{due.Count} polic{(due.Count == 1 ? "y" : "ies")} with an installment due {PolicyNoticeService.FormatDate(windowFrom)}-{PolicyNoticeService.FormatDate(windowTo)} unpaid; "
            + $"moved to Pending Cancellation {started}, emailed {emailed}, skipped {skipped}.");
    }

    /// <summary>null = skipped (nothing changed); otherwise whether an email was sent.</summary>
    private async Task<bool?> StartOneAsync(long policyId, long clientId, string policyNumber, DateOnly today, DateOnly dueDate,
        decimal amountDue, CancellationToken ct)
    {
        var state = await _riskState.GetRiskStateAsync(policyId, ct);
        if (state == null)
        {
            _log.LogWarning("Pending Cancellation skipped for {PolicyNumber}: the risk location state is not known.", policyNumber);
            return null;
        }

        var days = await _db.StateCancellationDays
            .Where(d => d.ClientId == clientId && d.StateAbbreviation == state && d.IsActive)
            .Select(d => (int?)d.NonPaymentDays).FirstOrDefaultAsync(ct);
        if (days == null)
        {
            _log.LogWarning("Pending Cancellation skipped for {PolicyNumber}: no non-payment days are set up for {State}.", policyNumber, state);
            return null;
        }

        var template = await _stateDocuments.GetAsync(clientId, StateDocumentKinds.PendingCancelNotice, state, ct);
        if (template == null)
        {
            _log.LogWarning("Pending Cancellation skipped for {PolicyNumber}: the {State} notice has not been set up.", policyNumber, state);
            return null;
        }

        var facts = await PolicyNoticeService.LoadFactsAsync(_db, _recipients, policyId, ct);
        if (facts == null) return null;
        var dates = Calculate(today, facts.PolicyEffectiveDate, days.Value);
        var json = BuildPendingCancelJson(facts, today, dates, dueDate, amountDue);

        var built = await _builder.BuildAsync(clientId,
            new DocumentPart[] { new StateDocumentPart(StateDocumentKinds.PendingCancelNotice, state, json, $"{state} {PolicyNoticeService.NoticeTitle}") },
            DocumentPackageOutput.SingleDocument, ct);
        if (!built.Success || built.Bytes == null)
        {
            _log.LogWarning("Pending Cancellation skipped for {PolicyNumber}: {Message}", policyNumber, built.Message);
            return null;
        }

        var contentType = built.ContentType ?? "application/pdf";
        using (var content = new MemoryStream(built.Bytes))
        {
            await PolicyNoticeService.SaveDocumentAsync(_db, _blob, _log, clientId, policyId, 0, NoticeFileName,
                NoticeTransactionType, content, contentType, ct);
        }

        var policy = await _db.Policies.FirstAsync(p => p.Id == policyId, ct);
        policy.PolicyStatus = PolicyRules.StatusPendingCancellation;
        policy.UpdatedOn = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        var placeholders = new Dictionary<string, string?>
        {
            ["CancelDate"] = PolicyNoticeService.FormatDate(dates.CancelDate),
            ["NoticeDate"] = PolicyNoticeService.FormatDate(today),
            ["DueDate"] = PolicyNoticeService.FormatDate(dueDate),
            ["AmountDue"] = amountDue.ToString("C2", CultureInfo.GetCultureInfo("en-US")),
            ["State"] = state,
        };
        try
        {
            var result = await _email.SendAsync(new PolicyEmailRequest(policyId, PendingCancellationEmailTemplates.For(state),
                PolicyEmailRouting.OneEmailWithCc, 0, placeholders,
                new[] { new EmailAttachment(NoticeFileName, contentType, built.Bytes) }), ct);
            _log.LogInformation("Pending Cancellation for {PolicyNumber} ({State}): {Message}", policyNumber, state, result.Message);
            return result.EmailsSent > 0;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // The status and the saved notice stay; the email can be resent from the notice in Client Documents.
            _log.LogError(ex, "Pending Cancellation email failed for policy {PolicyNumber}.", policyNumber);
            return false;
        }
    }

    // ── SOTP-367 ───────────────────────────────────────────────────────────

    public async Task<DailyJobResult> ReinstatePaidPoliciesAsync(DateOnly today, CancellationToken ct = default)
    {
        var pending = await _db.Policies.Where(p => LegacyValues.PendingCancellationStatuses.Contains(p.PolicyStatus!)).ToListAsync(ct);
        if (pending.Count == 0) return new DailyJobResult(0, "No Pending Cancellation policies.");

        var ids = pending.Select(p => p.Id).ToList();
        var stillLate = await (
                from pr in _db.PolicyPremiums
                join t in _db.PolicyPaymentTransactions.Where(IsUnpaidInstallment) on pr.Id equals t.PolicyPremiumId
                where ids.Contains(pr.PolicyId) && t.DueDate < today
                select pr.PolicyId)
            .Distinct().ToListAsync(ct);

        var paid = pending.Where(p => !stillLate.Contains(p.Id)).ToList();
        var now = DateTime.UtcNow;
        foreach (var policy in paid)
        {
            policy.PolicyStatus = "Active";
            policy.UpdatedOn = now;
            _log.LogInformation("Policy {PolicyNumber} is paid up; Pending Cancellation set back to Active.", policy.PolicyNumber);
        }
        if (paid.Count > 0) await _db.SaveChangesAsync(ct);

        return new DailyJobResult(paid.Count,
            $"{pending.Count} Pending Cancellation polic{(pending.Count == 1 ? "y" : "ies")}; set back to Active {paid.Count}.");
    }
}
