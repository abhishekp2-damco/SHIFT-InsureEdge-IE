// Go-Live WP-3 (SOTP-322, 330): the state Notice of Cancellation or Nonrenewal an underwriter uploaded
// for a Do Not Renew, so the 60-day email job knows which file to attach and whether it already went
// out (database/mssql-app/040_policy_notice_uploads.sql). The file itself is a PolicyDocument row.
namespace InsureEdge.Domain.Entities;

public class PolicyNoticeUpload
{
    public long Id { get; set; }
    public long ClientId { get; set; }
    public long PolicyId { get; set; }
    public long PolicyDocumentId { get; set; }
    /// <summary><see cref="PolicyNoticeUploadKinds"/>.</summary>
    public string NoticeKind { get; set; } = string.Empty;
    public long? CreatedBy { get; set; }
    public DateTime CreatedOn { get; set; } = DateTime.UtcNow;
    /// <summary>When the notice emails were sent; null until then.</summary>
    public DateTime? EmailedOn { get; set; }
}

public static class PolicyNoticeUploadKinds
{
    public const string Nonrenewal = "Nonrenewal";
}
