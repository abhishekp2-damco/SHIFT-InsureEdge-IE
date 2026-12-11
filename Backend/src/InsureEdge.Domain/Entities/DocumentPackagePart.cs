// Go-Live WP-0: which documents make up a package, in order (database/mssql-app/016_document_package_parts.sql).
// WP-1 extends the packages with data rows instead of code.
namespace InsureEdge.Domain.Entities;

public class DocumentPackagePart
{
    public long Id { get; set; }
    public long ClientId { get; set; }
    public string PackageCode { get; set; } = string.Empty;
    public int SortOrder { get; set; }
    /// <summary>One of <see cref="DocumentPartTypes"/>.</summary>
    public string PartType { get; set; } = string.Empty;
    /// <summary>ProductDocument.Name, for PartType Plumsail: a Plumsail template, or a fixed file when the row has a BlobPath instead of Plumsail ids.</summary>
    public string? ProductDocumentName { get; set; }
    /// <summary>Static file in blob storage, for PartType Static.</summary>
    public string? BlobPath { get; set; }
    /// <summary>StateDocument.DocumentKind, for PartType StateDocument (chosen by the risk-location state).</summary>
    public string? StateDocumentKind { get; set; }
    /// <summary>When false, the part is left out if it is not configured (e.g. no mandatory notice for AK).</summary>
    public bool IsRequired { get; set; } = true;
    public bool IsActive { get; set; } = true;
}

public static class DocumentPartTypes
{
    public const string Plumsail = "Plumsail";
    public const string Static = "Static";
    public const string StateDocument = "StateDocument";
}

public static class DocumentPackageCodes
{
    public const string QuoteProposalPackage = "QuoteProposalPackage";
    public const string NewBusinessPolicyPackage = "NewBusinessPolicyPackage";
}
