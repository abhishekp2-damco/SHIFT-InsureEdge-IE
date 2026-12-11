// Go-Live WP-1 (SOTP-251): fixed documents offered on the Documents screen, e.g. the Homeowner's
// SuperPerils Policy Form in Client Documents (always listed, cannot be removed). The file comes
// from the client's ProductDocument row (BlobPath) when there is one, otherwise from the default
// path below; both are read from blob storage, or from STATIC_DOCUMENTS_PATH on a dev machine.
using InsureEdge.Application.Interfaces;
using InsureEdge.Infrastructure.Data;
using InsureEdge.Infrastructure.Documents;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace InsureEdge.API.Controllers;

[ApiController]
[Route("api/static-documents")]
[Authorize]
public class StaticDocumentsController : ControllerBase
{
    public sealed record StaticDocumentEntry(string ProductDocumentName, string DefaultPath, string DownloadName);

    /// <summary>The documents the UI may ask for, by the file name in its URL.</summary>
    public static readonly IReadOnlyDictionary<string, StaticDocumentEntry> Documents =
        new Dictionary<string, StaticDocumentEntry>(StringComparer.OrdinalIgnoreCase)
        {
            ["hb-superperils-form.pdf"] = new("HomeownersSuperPerilsPolicyForm",
                "CL-00001/Policy/ClientDocs/Homeowners SuperPerils Policy Form.pdf",
                "Homeowner's SuperPerils Policy Form.pdf"),
        };

    private readonly InsureEdgeDbContext _db;
    private readonly IStaticDocumentSource _files;
    private readonly ICurrentTenantService _tenant;

    public StaticDocumentsController(InsureEdgeDbContext db, IStaticDocumentSource files, ICurrentTenantService tenant)
    {
        _db = db;
        _files = files;
        _tenant = tenant;
    }

    [HttpGet("{fileName}")]
    public async Task<IActionResult> Get(string fileName, CancellationToken ct)
    {
        if (!Documents.TryGetValue(fileName, out var entry))
            return NotFound(new { error = "Document not found." });

        var configured = await _db.ProductDocuments
            .Where(d => d.ClientId == _tenant.ClientId && d.Name == entry.ProductDocumentName)
            .Select(d => d.BlobPath)
            .FirstOrDefaultAsync(ct);
        var path = string.IsNullOrWhiteSpace(configured) ? entry.DefaultPath : configured;

        var file = await _files.GetAsync(path, ct);
        if (file == null)
            return NotFound(new { error = $"{entry.DownloadName} has not been uploaded yet." });

        // Inline so the preview pane can show it; the UI's download link sets the file name.
        Response.Headers.ContentDisposition = $"inline; filename=\"{entry.DownloadName.Replace("'", "")}\"";
        return File(file.Value.Bytes, file.Value.ContentType);
    }
}
