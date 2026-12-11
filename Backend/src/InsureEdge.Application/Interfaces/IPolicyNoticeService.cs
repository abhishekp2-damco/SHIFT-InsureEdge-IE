// Go-Live WP-2: the state "Notice of Cancellation or Nonrenewal" the underwriter downloads (Word, from
// Plumsail), fills in, and uploads back before submitting the cancellation (SOTP-274, 292), and the
// emails that carry the uploaded notice to the insured, broker and each additional party (SOTP-300).
// WP-3 (Do Not Renew, SOTP-322/338) reuses the same notice with PolicyNoticeKind.Nonrenewal.

namespace InsureEdge.Application.Interfaces;

public enum PolicyNoticeKind { Cancellation, Nonrenewal }

/// <summary>What the underwriter entered on the Cancellation (or Do Not Renew) screen.</summary>
public record PolicyNoticeRequest(
    PolicyNoticeKind Kind,
    DateOnly EffectiveDate,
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
}

/// <summary>PolicyEmailTemplate codes used by WP-2.</summary>
public static class PolicyEmailTemplateCodes
{
    /// <summary>SOTP-300: "Inform Insureds &amp; Broker of Cancellation", with the uploaded notice attached.</summary>
    public const string Cancellation = "PolicyCancelled";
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
