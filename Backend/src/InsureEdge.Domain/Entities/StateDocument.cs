// Go-Live WP-0: which document applies in which state (database/mssql-app/015_state_documents.sql).
// A row points either at a Plumsail template (ProductDocument.Name) or at a static file in blob storage.
namespace InsureEdge.Domain.Entities;

public class StateDocument
{
    public long Id { get; set; }
    public long ClientId { get; set; }
    public string DocumentKind { get; set; } = string.Empty;
    public string StateAbbreviation { get; set; } = string.Empty;
    public string? ProductDocumentName { get; set; }
    public string? BlobPath { get; set; }
    public string? FileName { get; set; }
    public bool IsActive { get; set; } = true;
}

public static class StateDocumentKinds
{
    /// <summary>{State} Mandatory Policy Notice: static PDF, last document of the packages (SOTP-267).</summary>
    public const string MandatoryNotice = "MandatoryNotice";
    /// <summary>{State} Notice of Cancellation or Nonrenewal, Word, cancellation and do-not-renew (SOTP-274, 322, 338).</summary>
    public const string CancelNonrenewNotice = "CancelNonrenewNotice";
    /// <summary>{State} Notice of Cancellation or Nonrenewal, PDF, pending cancellation (SOTP-360).</summary>
    public const string PendingCancelNotice = "PendingCancelNotice";
}
