// Go-Live WP-0: the Plumsail pipeline taken out of DocumentGenerationService so every package
// and notice uses the same rules (PRD §5.5): start all jobs, poll every 2 s up to 50 times and
// stop at once when Plumsail reports an error, download, then merge (PdfSharpCore) or return
// the single file. Saving the result is IPolicyDocumentStore's job.
using InsureEdge.Application.Interfaces;
using InsureEdge.Domain.Entities;
using InsureEdge.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using PdfSharpCore.Pdf;
using PdfSharpCore.Pdf.IO;

namespace InsureEdge.Infrastructure.Documents;

/// <summary>Polling rules for Plumsail jobs; tests use a zero interval.</summary>
public sealed record DocumentPackageTiming(TimeSpan PollInterval, int MaxPollAttempts)
{
    public static readonly DocumentPackageTiming Default = new(TimeSpan.FromMilliseconds(2000), 50);
}

public class DocumentPackageBuilder : IDocumentPackageBuilder
{
    public const string SuccessMessage = "Document generated successfully.";
    public const string TimedOutMessage = "Document generation timed out. Please try again.";
    public const string DownloadFailedMessage = "Generated document could not be downloaded.";

    private readonly IPlumsailDocumentGenerator _plumsail;
    private readonly IBlobStorageService _blob;
    private readonly IProductDocumentLookup _templates;
    private readonly IStateDocumentResolver _stateDocuments;
    private readonly DocumentPackageTiming _timing;
    private readonly ILogger<DocumentPackageBuilder> _log;

    public DocumentPackageBuilder(IPlumsailDocumentGenerator plumsail, IBlobStorageService blob,
        IProductDocumentLookup templates, IStateDocumentResolver stateDocuments,
        DocumentPackageTiming timing, ILogger<DocumentPackageBuilder> log)
    {
        _plumsail = plumsail;
        _blob = blob;
        _templates = templates;
        _stateDocuments = stateDocuments;
        _timing = timing;
        _log = log;
    }

    private sealed class Resolved
    {
        public required string Label { get; init; }
        public ProductDocument? Template { get; init; }
        public string? Json { get; init; }
        public string? BlobPath { get; init; }
        public string JobId { get; set; } = "";
        public string FileUrl { get; set; } = "";
        public bool IsPlumsail => Template != null;
        public bool Pending => IsPlumsail && string.IsNullOrWhiteSpace(FileUrl);
    }

    public async Task<DocumentPackageResult> BuildAsync(long clientId, IReadOnlyList<DocumentPart> parts,
        DocumentPackageOutput output, CancellationToken ct = default)
    {
        // 1. Resolve every part to a Plumsail template or a static file.
        var resolved = new List<Resolved>();
        foreach (var part in parts)
        {
            var (item, error) = await ResolveAsync(clientId, part, ct);
            if (error != null) return DocumentPackageResult.Fail(error);
            if (item != null) resolved.Add(item);
        }
        if (resolved.Count == 0)
            return DocumentPackageResult.Fail("No documents are configured for this package.");
        if (output == DocumentPackageOutput.SingleDocument && resolved.Count != 1)
            return DocumentPackageResult.Fail($"Single-document output needs exactly one document, found {resolved.Count}.");

        // 2. Start every Plumsail job, in order.
        foreach (var item in resolved.Where(r => r.IsPlumsail))
        {
            _log.LogInformation("DocumentPackage: starting Plumsail job ({Label})", item.Label);
            item.JobId = await _plumsail.GenerateDocAsync(item.Json!, item.Template!.PlumsailProcessId!, item.Template.PlumsailUserId!);
            if (string.IsNullOrEmpty(item.JobId))
                return DocumentPackageResult.Fail($"Document generation could not be started ({item.Label}).");
        }

        // 3. Poll until every job has a file URL.
        var count = 0;
        try
        {
            while (resolved.Any(r => r.Pending) && count < _timing.MaxPollAttempts)
            {
                await Task.Delay(_timing.PollInterval, ct);
                foreach (var item in resolved.Where(r => r.Pending))
                {
                    var (path, success, message) = await _plumsail.GetFileUrlAsync(item.JobId);
                    // CRITICAL: check 'success'. Plumsail 4xx/5xx come back as Success=false; without
                    // this check they are silently retried for the whole timeout (found July 2026).
                    if (!success)
                    {
                        _log.LogError("DocumentPackage: Plumsail returned an error for {Label}: {Message}", item.Label, message);
                        return DocumentPackageResult.Fail($"Plumsail document generation error: {message}");
                    }
                    item.FileUrl = path;
                }
                count++;
            }
        }
        catch (OperationCanceledException) { throw; }
        catch (Exception ex)
        {
            _log.LogError(ex, "DocumentPackage: error while polling, attempt {Attempt}", count);
            return DocumentPackageResult.Fail($"Error polling for document: {ex.Message}");
        }
        _log.LogInformation("DocumentPackage: polling finished after {Attempts} attempts", count);
        if (resolved.Any(r => r.Pending))
            return DocumentPackageResult.Fail(TimedOutMessage);

        // 4. Download the files, in order.
        var files = new List<(byte[] Bytes, string? ContentType)>();
        foreach (var item in resolved)
        {
            if (item.IsPlumsail)
            {
                var (bytes, contentType) = await _plumsail.DownloadFileAsync(item.FileUrl);
                if (bytes == null || bytes.Length == 0) return DocumentPackageResult.Fail(DownloadFailedMessage);
                files.Add((bytes, contentType));
            }
            else
            {
                var download = await _blob.DownloadAsync(item.BlobPath!, ct);
                if (download == null) return DocumentPackageResult.Fail($"Static file missing: {item.BlobPath}");
                await using var stream = download.Value.Content;
                using var buffer = new MemoryStream();
                await stream.CopyToAsync(buffer, ct);
                if (buffer.Length == 0) return DocumentPackageResult.Fail($"Static file missing: {item.BlobPath}");
                files.Add((buffer.ToArray(), download.Value.ContentType));
            }
        }

        // 5. One file as-is, or everything merged into one PDF.
        if (output == DocumentPackageOutput.SingleDocument)
        {
            var (bytes, contentType) = files[0];
            return new DocumentPackageResult(true, SuccessMessage, bytes,
                string.IsNullOrWhiteSpace(contentType) ? "application/octet-stream" : contentType);
        }
        try
        {
            var merged = MergePdf(files.Select(f => f.Bytes).ToArray());
            _log.LogInformation("DocumentPackage: merged {Count} documents, {Size} bytes", files.Count, merged.Length);
            return new DocumentPackageResult(true, SuccessMessage, merged, "application/pdf");
        }
        catch (Exception ex)
        {
            _log.LogError(ex, "DocumentPackage: PDF merge failed");
            return DocumentPackageResult.Fail($"PDF merge failed: {ex.Message}");
        }
    }

    private async Task<(Resolved? Item, string? Error)> ResolveAsync(long clientId, DocumentPart part, CancellationToken ct)
    {
        switch (part)
        {
            case PlumsailPart p:
                return await ResolveTemplateAsync(clientId, p.ProductDocumentName, p.Json, p.Label, p.Optional, ct);

            case StaticBlobPart s:
                if (string.IsNullOrWhiteSpace(s.BlobPath))
                    return s.Optional ? (null, null) : (null, $"Static file missing: {s.Label}");
                return (new Resolved { Label = s.Label, BlobPath = s.BlobPath }, null);

            case StateDocumentPart d:
                var row = await _stateDocuments.GetAsync(clientId, d.DocumentKind, d.StateAbbreviation, ct);
                if (row == null)
                    return d.Optional ? (null, null)
                        : (null, $"State document not configured: {d.DocumentKind} for state '{d.StateAbbreviation ?? "unknown"}'.");
                if (!string.IsNullOrWhiteSpace(row.ProductDocumentName))
                {
                    if (d.Json == null) return (null, $"No merge data was supplied for {d.Label}.");
                    return await ResolveTemplateAsync(clientId, row.ProductDocumentName!, d.Json, d.Label, d.Optional, ct);
                }
                return (new Resolved { Label = d.Label, BlobPath = row.BlobPath }, null);

            default:
                return (null, $"Unknown document part type: {part.GetType().Name}");
        }
    }

    private async Task<(Resolved? Item, string? Error)> ResolveTemplateAsync(long clientId, string templateName,
        string json, string label, bool optional, CancellationToken ct)
    {
        var template = await _templates.GetAsync(clientId, templateName, ct);
        if (!ProductDocumentLookup.IsConfigured(template))
        {
            _log.LogWarning("DocumentPackage: Plumsail template not configured for client {ClientId}, template {Template}", clientId, templateName);
            return optional ? (null, null)
                : (null, $"Plumsail template mapping (ProductDocument) is not configured for the {label}.");
        }
        return (new Resolved { Label = label, Template = template, Json = json }, null);
    }

    internal static byte[] MergePdf(params byte[][] pdfs)
    {
        using var output = new PdfDocument();
        foreach (var pdfBytes in pdfs)
        {
            using var stream = new MemoryStream(pdfBytes);
            using var input = PdfReader.Open(stream, PdfDocumentOpenMode.Import);
            foreach (var page in input.Pages) output.AddPage(page);
        }
        using var result = new MemoryStream();
        output.Save(result, false);
        return result.ToArray();
    }
}

/// <summary>PRD §5.4 GetPlumsailIds: ProductDocument by ClientId + Name, Max Records 1.</summary>
public class ProductDocumentLookup : IProductDocumentLookup
{
    private readonly InsureEdgeDbContext _db;
    public ProductDocumentLookup(InsureEdgeDbContext db) => _db = db;

    public Task<ProductDocument?> GetAsync(long clientId, string name, CancellationToken ct = default) =>
        _db.ProductDocuments
            .Where(pd => pd.ClientId == clientId && pd.Name == name)
            .OrderBy(pd => pd.Name)
            .FirstOrDefaultAsync(ct);

    /// <summary>A template is usable once both Plumsail ids are set and are not the seed placeholders.</summary>
    public static bool IsConfigured(ProductDocument? template) =>
        template != null
        && !string.IsNullOrWhiteSpace(template.PlumsailProcessId)
        && !string.IsNullOrWhiteSpace(template.PlumsailUserId)
        && !template.PlumsailProcessId!.StartsWith("REPLACE_WITH", StringComparison.OrdinalIgnoreCase);
}

/// <summary>CreateUpdatePolicyDocument_HB: blob upload + PolicyDocument row.</summary>
public class PolicyDocumentStore : IPolicyDocumentStore
{
    private readonly InsureEdgeDbContext _db;
    private readonly IBlobStorageService _blob;
    private readonly ICurrentTenantService _tenant;
    private readonly ILogger<PolicyDocumentStore> _log;

    public PolicyDocumentStore(InsureEdgeDbContext db, IBlobStorageService blob, ICurrentTenantService tenant,
        ILogger<PolicyDocumentStore> log)
    {
        _db = db;
        _blob = blob;
        _tenant = tenant;
        _log = log;
    }

    public async Task<PolicyDocumentSaveResult> SaveAsync(Policy policy, byte[] bytes, string fileName, string fileType,
        string? transactionType, string blobCategory, string contentType, string? version = null,
        CancellationToken ct = default)
    {
        var document = new PolicyDocument
        {
            ClientId = policy.ClientId,
            PolicyId = policy.Id,
            FileName = fileName,
            FileType = fileType,
            TransactionType = transactionType,
            Version = version,
            CreatedBy = _tenant.UserId,
        };
        try
        {
            document.BlobPath = await _blob.UploadPolicyDocumentAsync(
                policy.ClientId.ToString(), policy.Id.ToString(), blobCategory,
                fileName, new MemoryStream(bytes), contentType, ct);
        }
        catch (Exception ex)
        {
            _log.LogError(ex, "PolicyDocumentStore: blob upload failed for policy {PolicyId}", policy.Id);
            return new PolicyDocumentSaveResult(false, "Failed to store generated document.", null);
        }
        _db.PolicyDocuments.Add(document);
        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch (Exception ex)
        {
            _log.LogError(ex, "PolicyDocumentStore: saving PolicyDocument failed for policy {PolicyId}", policy.Id);
            return new PolicyDocumentSaveResult(false, $"Failed to save document: {ex.Message}", null);
        }
        _log.LogInformation("PolicyDocumentStore: saved document {DocumentId} ({FileName}) for policy {PolicyId}", document.Id, fileName, policy.Id);
        return new PolicyDocumentSaveResult(true, "Saved.", document.Id);
    }
}

/// <summary>Package parts from DocumentPackagePart; falls back to the built-in list when none are configured.</summary>
public class DocumentPackageDefinition : IDocumentPackageDefinition
{
    public const string QuoteProposalTemplateName = "QuoteProposalDeclarationPage";
    public const string UwChangeTemplateName = "UnderwriterSpecificChangeEndorsement";

    private readonly InsureEdgeDbContext _db;
    public DocumentPackageDefinition(InsureEdgeDbContext db) => _db = db;

    public async Task<IReadOnlyList<DocumentPackagePart>> GetPartsAsync(long clientId, string packageCode, CancellationToken ct = default)
    {
        var rows = await _db.DocumentPackageParts
            .Where(p => p.ClientId == clientId && p.PackageCode == packageCode && p.IsActive)
            .OrderBy(p => p.SortOrder)
            .ToListAsync(ct);
        return rows.Count > 0 ? rows : Defaults(clientId, packageCode);
    }

    /// <summary>Today's packages, used until the table has rows (same as 016's seed).</summary>
    public static IReadOnlyList<DocumentPackagePart> Defaults(long clientId, string packageCode) => packageCode switch
    {
        DocumentPackageCodes.QuoteProposalPackage => new[]
        {
            new DocumentPackagePart { ClientId = clientId, PackageCode = packageCode, SortOrder = 10,
                PartType = DocumentPartTypes.Plumsail, ProductDocumentName = QuoteProposalTemplateName, IsRequired = true },
            // Optional until its Plumsail template is configured.
            new DocumentPackagePart { ClientId = clientId, PackageCode = packageCode, SortOrder = 20,
                PartType = DocumentPartTypes.Plumsail, ProductDocumentName = UwChangeTemplateName, IsRequired = false },
        },
        _ => Array.Empty<DocumentPackagePart>(),
    };
}
