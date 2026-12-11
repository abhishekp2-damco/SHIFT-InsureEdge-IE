// Go-Live WP-1: fixed documents that go into packages or are offered for download (Schedule of
// Insurers, SuperPerils Insuring Agreement, state mandatory notices, the Policy Form).
// They live in blob storage, as in OutSystems (e.g. CL-00001/Policy/ClientDocs/<file>.pdf).
// Where blob storage is not set up (a developer machine), the same relative path is read from
// the folder in STATIC_DOCUMENTS_PATH instead.
using InsureEdge.Application.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace InsureEdge.Infrastructure.Documents;

public interface IStaticDocumentSource
{
    /// <summary>The file's bytes and content type, or null when it is in neither place.</summary>
    Task<(byte[] Bytes, string ContentType)?> GetAsync(string path, CancellationToken ct = default);
}

public class StaticDocumentSource : IStaticDocumentSource
{
    private readonly IBlobStorageService _blob;
    private readonly string? _localRoot;
    private readonly ILogger<StaticDocumentSource> _log;

    public StaticDocumentSource(IBlobStorageService blob, IConfiguration config, ILogger<StaticDocumentSource> log)
    {
        _blob = blob;
        _log = log;
        var root = config["STATIC_DOCUMENTS_PATH"]?.Trim();
        _localRoot = string.IsNullOrEmpty(root) ? null : Path.GetFullPath(root);
    }

    public async Task<(byte[] Bytes, string ContentType)?> GetAsync(string path, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(path)) return null;

        var fromBlob = await _blob.DownloadAsync(path, ct);
        if (fromBlob != null)
        {
            await using var stream = fromBlob.Value.Content;
            using var buffer = new MemoryStream();
            await stream.CopyToAsync(buffer, ct);
            if (buffer.Length > 0)
                return (buffer.ToArray(), fromBlob.Value.ContentType ?? ContentTypeFor(path));
        }

        var local = LocalPath(_localRoot, path);
        if (local != null && File.Exists(local))
            return (await File.ReadAllBytesAsync(local, ct), ContentTypeFor(path));

        _log.LogWarning("Static document not found in blob storage{Local}: {Path}",
            _localRoot == null ? "" : " or STATIC_DOCUMENTS_PATH", path);
        return null;
    }

    /// <summary>The file under <paramref name="root"/> for a blob path; null if the path would leave the folder.</summary>
    internal static string? LocalPath(string? root, string path)
    {
        if (root == null) return null;
        var relative = path.Replace('\\', '/').TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
        var full = Path.GetFullPath(Path.Combine(root, relative));
        var rootWithSep = root.EndsWith(Path.DirectorySeparatorChar) ? root : root + Path.DirectorySeparatorChar;
        return full.StartsWith(rootWithSep, StringComparison.OrdinalIgnoreCase) ? full : null;
    }

    internal static string ContentTypeFor(string path) => Path.GetExtension(path).ToLowerInvariant() switch
    {
        ".pdf" => "application/pdf",
        ".docx" => "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        ".doc" => "application/msword",
        _ => "application/octet-stream",
    };
}
