// Go-Live WP-2: the state "Notice of Cancellation or Nonrenewal" the underwriter downloads (Word, from
// Plumsail), fills in, and uploads back before submitting the cancellation (SOTP-274, 292), and the
// emails that carry the uploaded notice to the insured, broker and each additional party (SOTP-300).
// WP-3 (Do Not Renew, SOTP-322/338) reuses the same notice with PolicyNoticeKind.Nonrenewal.

namespace InsureEdge.Application.Interfaces;

public enum PolicyNoticeKind { Cancellation, Nonrenewal }

/// <summary>What the underwriter entered on the Cancellation (or Do Not Renew) screen.</summary>
public record PolicyNoticeRequest(
    PolicyNoticeKind Kind,
    DateOnly? EffectiveDate, // null = the policy's expiration date (nonrenewal)
    string? RequestedBy,
    string? Reason,
    string? OtherReason,
    DateOnly? NoticeDate = null);

public record PolicyNoticeFile(bool Success, string Message, byte[]? Bytes, string? FileName, string? ContentType)
{
    public static PolicyNoticeFile Fail(string message) => new(false, message, null, null, null);
}

public static class PolicyNoticeMessages
{
    /// <summary>SOTP-292: shown when Submit Cancellation is selected and no notice was uploaded.</summary>
    public const string UploadRequired =
        "Please use the Upload Cancel Notice button to attach the appropriate state Notice of Cancellation or Nonrenewal";

    /// <summary>SOTP-322: shown when Do Not Renew is submitted and no notice was uploaded.</summary>
    public const string NonRenewUploadRequired =
        "Please use the Upload Non-Renew Notice button to attach the appropriate state Notice of Cancellation or Nonrenewal";
}

/// <summary>PolicyEmailTemplate codes used by WP-2 and WP-3.</summary>
public static class PolicyEmailTemplateCodes
{
    /// <summary>SOTP-300: "Inform Insureds &amp; Broker of Cancellation", with the uploaded notice attached.</summary>
    public const string Cancellation = "PolicyCancelled";
    /// <summary>SOTP-330: "HB is NOT renewing policy", 60 days before expiry, with the uploaded notice.</summary>
    public const string NonRenewedByHb = "PolicyNonRenewedByHB";
    /// <summary>SOTP-308: "Insured not renewing policy", when a producer deletes the renewal quote.</summary>
    public const string NonRenewedByInsured = "PolicyNonRenewedByInsured";
}

public interface IPolicyNoticeService
{
    /// <summary>Generates the risk state's notice (single Word document) for the current policy row.</summary>
    Task<PolicyNoticeFile> GenerateStateNoticeAsync(long clientId, string policyNumber, PolicyNoticeRequest request, CancellationToken ct = default);

    /// <summary>Saves the filled-in notice under Documents &gt; Client Documents of the current policy row.</summary>
    Task<ClientDocumentDto> UploadNoticeAsync(long clientId, long userId, string policyNumber, string fileName,
        Stream content, string? contentType, CancellationToken ct = default);

    /// <summary>SOTP-300: one email to the insured and broker, plus one per additional party, with the notice attached.</summary>
    Task<PolicyEmailResult> SendCancellationEmailsAsync(long policyId, long noticeDocumentId, long userId, CancellationToken ct = default);
}

/// <summary>Submit Cancellation without an uploaded notice of this policy (SOTP-292).</summary>
public class CancelNoticeRequiredException : Exception
{
    public CancelNoticeRequiredException() : base(PolicyNoticeMessages.UploadRequired) { }
}

/// <summary>Submit Do Not Renew without an uploaded notice of this policy (SOTP-322).</summary>
public class NonRenewNoticeRequiredException : Exception
{
    public NonRenewNoticeRequiredException() : base(PolicyNoticeMessages.NonRenewUploadRequired) { }
}

/// <summary>
/// Go-Live WP-3: Do Not Renew notices and emails.
/// HB-initiated (SOTP-322, 330): the underwriter uploads the notice; 60 days before expiry a daily job
/// emails it to the insured and broker, CC the additional parties.
/// Producer-initiated (SOTP-338, 308): deleting a renewal quote generates the notice ("Client Request")
/// and emails it the same way.
/// </summary>
public interface IDoNotRenewNoticeService
{
    /// <summary>The policy number when the submission is a renewal quote; otherwise null.</summary>
    Task<string?> FindRenewalPolicyNumberAsync(long clientId, string submissionId, CancellationToken ct = default);

    /// <summary>SOTP-338/308: generate the nonrenewal notice for the policy, save it, and email it.</summary>
    Task<PolicyEmailResult> SendProducerNonrenewalAsync(long clientId, string policyNumber, long userId, CancellationToken ct = default);

    /// <summary>SOTP-330: email each Do Not Renew policy's uploaded notice once it is within 60 days of expiry.</summary>
    Task<DailyJobResult> SendDueHbNonrenewalEmailsAsync(DateOnly today, CancellationToken ct = default);
}
