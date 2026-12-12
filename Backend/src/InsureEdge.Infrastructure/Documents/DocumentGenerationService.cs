// AI_GENERATED | HUMAN_VALIDATION_REQUIRED
// Document Generation PRD §5 (IE_Policy_BL rebuild):
//  - GenerationDocuments_QuoteProposalPackage: tenant + policy resolution, ProductDocument
//    template lookup (GetPlumsailIds/GetPlumsailIds2), merge-JSON build
//    (GetJSON_QuoteProposalDec / GetJSON_UWSpecificChange), Plumsail GenerateDoc.
//  - GetandDownloadDocument: 2 s × ≤20 poll loop (GetFileURL), binary downloads
//    (DownloadFile), MergePDF, CreateUpdatePolicyDocument_HB persistence, binary return.
// The Quote Proposal Dec merge JSON follows the exact schema captured from the original
// GetJSON_QuoteProposalDec action (AddlNameIns/AddlOrg/Mortgagee arrays + root fields).
// The UW Specific Change Endorsement is generated only when its Plumsail template is
// configured; otherwise the package contains the Quote Proposal Declaration alone.
using System.Text.Json;
using InsureEdge.Application.Interfaces;
using InsureEdge.Domain.Entities;
using InsureEdge.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace InsureEdge.Infrastructure.Documents;

public class DocumentGenerationService : IDocumentGenerationService
{
    private const string PackageFileName = "Quote Proposal Package.pdf"; // PRD §7 rule 7
    private const int PollIntervalMs = 2000;                             // PRD §7 rule 5
    private const int MaxPollAttempts = 50;                              // Increased from 20 to 100s timeout to allow Plumsail more time

    private readonly InsureEdgeDbContext _db;
    private readonly IPlumsailDocumentGenerator _plumsail;
    private readonly ICurrentTenantService _tenant;
    private readonly IBlobStorageService _blob;
    private readonly ILogger<DocumentGenerationService> _log;
    private readonly IDocumentPackageBuilder _builder;
    private readonly IPolicyDocumentStore _store;
    private readonly IDocumentPackageDefinition _packages;
    private readonly IRiskStateResolver _riskState;

    public DocumentGenerationService(InsureEdgeDbContext db, IPlumsailDocumentGenerator plumsail,
        ICurrentTenantService tenant, IBlobStorageService blob, ILogger<DocumentGenerationService> log,
        IDocumentPackageBuilder builder, IPolicyDocumentStore store, IDocumentPackageDefinition packages,
        IRiskStateResolver riskState)
    {
        _db = db;
        _plumsail = plumsail;
        _tenant = tenant;
        _blob = blob;
        _log = log;
        _builder = builder;
        _store = store;
        _packages = packages;
        _riskState = riskState;
    }

    public async Task<GenerateDocumentResult> GenerateQuoteProposalPackageAsync(string submissionId)
    {
        try
        {
            var clientId = _tenant.ClientId;
            _log.LogInformation("DocumentGeneration: Starting for submission {SubmissionId}, clientId {ClientId}", submissionId, clientId);

            // GetPolicyByPolicyId + client check ("same quote number can exist for different clients").
            var policy = await _db.Policies.FirstOrDefaultAsync(p =>
                p.ClientId == clientId && (p.QuoteNumber == submissionId || p.PolicyNumber == submissionId));
            if (policy == null)
            {
                _log.LogWarning("DocumentGeneration: Quote not found for submission {SubmissionId}, clientId {ClientId}", submissionId, clientId);
                return new GenerateDocumentResult(false, "Quote not found.", null, null, PackageFileName);
            }
            return await GeneratePackageAsync(policy, submissionId, DocumentPackageCodes.QuoteProposalPackage, null, null);
        }
        catch (Exception ex)
        {
            // AllExceptions handler → LogMessage3 → error message out (PRD §15).
            _log.LogError(ex, "DocumentGeneration: unhandled exception for submission {SubmissionId}", submissionId);
            return new GenerateDocumentResult(false, ex.Message, null, null, PackageFileName);
        }
    }

    // Go-Live WP-1 (SOTP-228/236/244/259/267): GenerateAndSaveNewBusinessPolicyPackage, which
    // OutSystems launches asynchronously from IssuePolicyHB_BL. Takes the client and user
    // explicitly because it runs in the background, outside the request.
    public async Task<GenerateDocumentResult> GenerateNewBusinessPolicyPackageAsync(long clientId, long policyId, long createdBy, CancellationToken ct = default)
    {
        const string fileName = DocumentPackageDefinition.NewBusinessPolicyPackageFileName;
        try
        {
            var policy = await _db.Policies.FirstOrDefaultAsync(p => p.Id == policyId && p.ClientId == clientId, ct);
            if (policy == null) return new GenerateDocumentResult(false, "Policy not found.", null, null, fileName);
            return await GeneratePackageAsync(policy, policy.QuoteNumber, DocumentPackageCodes.NewBusinessPolicyPackage,
                NewBusinessTransactionType, createdBy, ct);
        }
        catch (Exception ex)
        {
            _log.LogError(ex, "DocumentGeneration: New Business Policy Package failed for policy {PolicyId}", policyId);
            return new GenerateDocumentResult(false, ex.Message, null, null, fileName);
        }
    }

    /// <summary>PolicyDocument.TransactionType OutSystems uses for the New Business Policy Package.</summary>
    public const string NewBusinessTransactionType = "New Business";

    // Builds a configured package (DocumentPackagePart, or the built-in Go-Live list), saves it as a
    // PolicyDocument and returns it. Plumsail templates get the Dec Page merge JSON; the Declarations
    // Page uses the policy number where the Quote Proposal Dec uses the quote number.
    private async Task<GenerateDocumentResult> GeneratePackageAsync(Policy policy, string? submissionId, string packageCode,
        string? transactionType, long? createdBy, CancellationToken ct = default)
    {
        var clientId = policy.ClientId;
        var fileName = DocumentPackageDefinition.FileNameFor(packageCode);
        _log.LogInformation("DocumentGeneration: building {Package} for policy {PolicyId}", packageCode, policy.Id);

        var premium = await _db.PolicyPremiums.FirstOrDefaultAsync(pp =>
            pp.PolicyId == policy.Id && pp.ClientId == clientId && (pp.IsCancelled == null || pp.IsCancelled == false), ct);
        var draft = string.IsNullOrEmpty(submissionId) ? null
            : await _db.Submissions.Where(s => s.Id == submissionId && s.ClientId == clientId).Select(s => s.Data).FirstOrDefaultAsync(ct);
        _log.LogInformation("DocumentGeneration: Draft data is null: {DraftNull}, Draft length: {DraftLength}", string.IsNullOrWhiteSpace(draft), draft?.Length ?? 0);

        // Broker of record: resolve the intermediary from the policy link or the
        // draft's brokerageFirmId (name + code; no address data exists in this schema).
        var intermediaryId = policy.IntermediaryId ?? ReadDraftBrokerageFirmId(draft);
        var broker = intermediaryId.HasValue
            ? await _db.Database.SqlQuery<BrokerRow>(
                    $"SELECT IntermediaryName AS name, IntermediaryCode AS code FROM [Intermediary] WHERE Id = {intermediaryId.Value} AND ClientId = {clientId}")
                .FirstOrDefaultAsync(ct)
            : null;

        // GetJSON_QuoteProposalDec / GetJSON_DeclarationPage — merge-field payload (exact original schema).
        var json = BuildQuoteProposalDecJson(policy, premium, draft, broker,
            forPolicy: packageCode == DocumentPackageCodes.NewBusinessPolicyPackage);
        _log.LogInformation("DocumentGeneration: merge JSON payload: {Json}", json);

        var definition = await _packages.GetPartsAsync(clientId, packageCode, ct);
        var parts = await ToDocumentPartsAsync(policy, definition, json);

        // GetandDownloadDocument — poll, download, merge (shared builder), then persist.
        var built = await _builder.BuildAsync(clientId, parts, DocumentPackageOutput.MergedPdf, ct);
        if (!built.Success)
            return new GenerateDocumentResult(false, built.Message, null, null, fileName);

        // CreateUpdatePolicyDocument_HB → PolicyDocument entity (PRD §5.6/§7 rule 7).
        var saved = await _store.SaveAsync(policy, built.Bytes!, fileName, "pdf", transactionType,
            packageCode, "application/pdf", createdBy: createdBy, ct: ct);
        if (!saved.Success)
            return new GenerateDocumentResult(false, saved.Message, null, null, fileName);

        return new GenerateDocumentResult(true, built.Message, saved.DocumentId, built.Bytes, fileName);
    }

    // Turns the configured package rows into builder parts. Every Plumsail template gets the
    // Dec Page JSON (the PA Specific Modification mapping was never captured separately).
    internal async Task<IReadOnlyList<DocumentPart>> ToDocumentPartsAsync(Policy policy, IReadOnlyList<DocumentPackagePart> definition, string json)
    {
        var parts = new List<DocumentPart>();
        string? riskState = null;
        foreach (var row in definition)
        {
            var optional = !row.IsRequired;
            switch (row.PartType)
            {
                case DocumentPartTypes.Plumsail when !string.IsNullOrWhiteSpace(row.ProductDocumentName):
                    parts.Add(new PlumsailPart(row.ProductDocumentName!, json,
                        DocumentPackageDefinition.Labels.GetValueOrDefault(row.ProductDocumentName!), optional));
                    break;
                case DocumentPartTypes.Static:
                    parts.Add(new StaticBlobPart(row.BlobPath ?? "", null, optional));
                    break;
                case DocumentPartTypes.StateDocument when !string.IsNullOrWhiteSpace(row.StateDocumentKind):
                    riskState ??= await _riskState.GetRiskStateAsync(policy.Id);
                    parts.Add(new StateDocumentPart(row.StateDocumentKind!, riskState, json,
                        $"{riskState} Mandatory Notice".Trim(), optional));
                    break;
                default:
                    _log.LogWarning("DocumentGeneration: skipping package part {PartId} with type {PartType}", row.Id, row.PartType);
                    break;
            }
        }
        return parts;
    }

    private static bool IsConfigured(ProductDocument? template) => ProductDocumentLookup.IsConfigured(template);

    private static string? NullIfEmpty(string? value) => string.IsNullOrWhiteSpace(value) ? null : value;

    public async Task<IReadOnlyList<GeneratedDocumentDto>> ListGeneratedAsync(string submissionId)
    {
        var clientId = _tenant.ClientId;
        var policy = await _db.Policies.FirstOrDefaultAsync(p =>
            p.ClientId == clientId && (p.QuoteNumber == submissionId || p.PolicyNumber == submissionId));
        if (policy == null) return Array.Empty<GeneratedDocumentDto>();

        return await _db.PolicyDocuments
            .Where(d => d.PolicyId == policy.Id && d.ClientId == clientId && d.TransactionType != ClientUploadTransactionType
                && d.TransactionType != NoticeUploadTransactionType
                && (d.BlobPath != null || d.BinaryFileTemp != null))
            .OrderByDescending(d => d.CreatedOn)
            .Select(d => new GeneratedDocumentDto(d.Id, d.FileName, d.FileType, d.TransactionType, d.Version, d.CreatedOn))
            .ToListAsync();
    }

    public async Task<(byte[] Bytes, string FileName, string ContentType)?> GetGeneratedBinaryAsync(string submissionId, long documentId)
    {
        var clientId = _tenant.ClientId;
        var policy = await _db.Policies.FirstOrDefaultAsync(p =>
            p.ClientId == clientId && (p.QuoteNumber == submissionId || p.PolicyNumber == submissionId));
        if (policy == null) return null;

        // Tenant isolation on download (PRD §17): document must belong to this client+policy.
        var doc = await _db.PolicyDocuments.FirstOrDefaultAsync(d =>
            d.Id == documentId && d.PolicyId == policy.Id && d.ClientId == clientId);
        if (doc == null) return null;
        var contentType = string.Equals(doc.FileType, "pdf", StringComparison.OrdinalIgnoreCase)
            ? "application/pdf" : "application/octet-stream";

        if (!string.IsNullOrEmpty(doc.BlobPath))
        {
            var blobResult = await _blob.DownloadAsync(doc.BlobPath);
            if (blobResult == null) return null;
            using var ms = new MemoryStream();
            await blobResult.Value.Content.CopyToAsync(ms);
            return (ms.ToArray(), doc.FileName ?? "document", blobResult.Value.ContentType ?? contentType);
        }

        if (doc.BinaryFileTemp == null) return null;
        return (doc.BinaryFileTemp, doc.FileName ?? "document", contentType);
    }

    private const string ClientUploadTransactionType = PolicyNoticeService.ClientUploadTransactionType;
    // Uploaded state notices (Go-Live WP-2/3) are user uploads too, so they show under Client Documents.
    private const string NoticeUploadTransactionType = PolicyNoticeService.NoticeUploadTransactionType;

    // ─── Client Documents tab (user uploads, distinct from generated documents) ───

    public async Task<ClientDocumentDto> UploadClientDocumentAsync(string submissionId, string fileName, string? documentType, Stream content, string? contentType)
    {
        var clientId = _tenant.ClientId;
        var policy = await _db.Policies.FirstOrDefaultAsync(p =>
            p.ClientId == clientId && (p.QuoteNumber == submissionId || p.PolicyNumber == submissionId));
        if (policy == null)
            throw new KeyNotFoundException("Quote not found.");

        var document = new PolicyDocument
        {
            ClientId = clientId,
            PolicyId = policy.Id,
            FileName = fileName,
            FileType = Path.GetExtension(fileName).TrimStart('.'),
            TransactionType = ClientUploadTransactionType,
            CreatedBy = _tenant.UserId,
        };
        document.BlobPath = await _blob.UploadPolicyDocumentAsync(
            clientId.ToString(), policy.Id.ToString(), string.IsNullOrWhiteSpace(documentType) ? ClientUploadTransactionType : documentType,
            fileName, content, contentType);

        _db.PolicyDocuments.Add(document);
        await _db.SaveChangesAsync();

        return new ClientDocumentDto(document.Id, fileName, document.CreatedOn);
    }

    public async Task<IReadOnlyList<ClientDocumentDto>> ListClientDocumentsAsync(string submissionId)
    {
        var clientId = _tenant.ClientId;
        var policy = await _db.Policies.FirstOrDefaultAsync(p =>
            p.ClientId == clientId && (p.QuoteNumber == submissionId || p.PolicyNumber == submissionId));
        if (policy == null) return Array.Empty<ClientDocumentDto>();

        return await _db.PolicyDocuments
            .Where(d => d.PolicyId == policy.Id && d.ClientId == clientId
                && (d.TransactionType == ClientUploadTransactionType || d.TransactionType == NoticeUploadTransactionType))
            .OrderByDescending(d => d.CreatedOn)
            .Select(d => new ClientDocumentDto(d.Id, d.FileName ?? "document", d.CreatedOn))
            .ToListAsync();
    }

    public async Task<(byte[] Bytes, string FileName, string ContentType)?> GetDocumentBinaryByIdAsync(long documentId)
    {
        var clientId = _tenant.ClientId;
        var doc = await _db.PolicyDocuments.FirstOrDefaultAsync(d => d.Id == documentId && d.ClientId == clientId);
        if (doc == null) return null;
        var contentType = string.Equals(doc.FileType, "pdf", StringComparison.OrdinalIgnoreCase)
            ? "application/pdf" : "application/octet-stream";

        if (!string.IsNullOrEmpty(doc.BlobPath))
        {
            var blobResult = await _blob.DownloadAsync(doc.BlobPath);
            if (blobResult == null) return null;
            using var ms = new MemoryStream();
            await blobResult.Value.Content.CopyToAsync(ms);
            return (ms.ToArray(), doc.FileName ?? "document", blobResult.Value.ContentType ?? contentType);
        }

        if (doc.BinaryFileTemp == null) return null;
        return (doc.BinaryFileTemp, doc.FileName ?? "document", contentType);
    }

    private const string NoticeOfNonRenewalTemplateName = "NoticeOfPolicyNonrenewal";
    private const string NoticeOfNonRenewalFileName = "Notice of Policy Nonrenewal.pdf";

    public async Task<GenerateDocumentResult> GenerateNoticeOfNonRenewalAsync(long policyId, NoticeOfNonRenewalSelections selections)
    {
        try
        {
            var clientId = _tenant.ClientId;
            var policy = await _db.Policies
                .Include(p => p.Account)
                .Include(p => p.Intermediary)
                .FirstOrDefaultAsync(p => p.Id == policyId && p.ClientId == clientId);
            if (policy == null)
                return new GenerateDocumentResult(false, "Policy not found.", null, null, NoticeOfNonRenewalFileName);

            var template = await GetPlumsailIdsAsync(clientId, NoticeOfNonRenewalTemplateName);
            if (!IsConfigured(template))
                return new GenerateDocumentResult(false,
                    "Plumsail template mapping (ProductDocument) is not configured for the Notice of Policy Nonrenewal.", null, null, NoticeOfNonRenewalFileName);

            var account = policy.Account;
            var namedInsured = account == null ? "" :
                string.Equals(account.AccountType, "Individual", StringComparison.OrdinalIgnoreCase)
                    ? string.Join(" ", new[] { account.FirstName, account.MiddleName, account.LastName, account.Suffix }.Where(s => !string.IsNullOrWhiteSpace(s)))
                    : account.LegalBusinessName ?? "";

            var nextDueEffective = policy.ExpiryDate?.AddDays(1);

            var payload = new Dictionary<string, object>
            {
                ["NamedInsured"] = namedInsured,
                ["Brokerage"] = policy.Intermediary?.IntermediaryName ?? "",
                ["PolicyNo"] = policy.PolicyNumber,
                ["PolEffDt"] = policy.EffectiveDate?.ToString("MM-dd-yyyy") ?? "",
                ["PolExpDt"] = policy.ExpiryDate?.ToString("MM-dd-yyyy") ?? "",
                ["SystemDt"] = DateTime.UtcNow.ToString("MM-dd-yyyy"),
                ["NonRenewEffDt"] = nextDueEffective?.ToString("MM-dd-yyyy") ?? "",
                ["NRNI"] = selections.CheckBoxYourNonRenewal ? "X" : "",
                ["ReneffdateNI"] = selections.CheckBoxYourNonRenewal ? (nextDueEffective?.ToString("MM-dd-yyyy") ?? " ") : " ",
                ["Reneffdate"] = !selections.CheckBoxYourNonRenewal ? (nextDueEffective?.ToString("MM-dd-yyyy") ?? " ") : " ",
            };
            for (var i = 0; i < selections.Attributes.Count && i < 65; i++)
                payload[$"Attribute{i + 1}"] = selections.Attributes[i] ? "X" : " ";

            var json = JsonSerializer.Serialize(payload);
            _log.LogInformation("DocumentGeneration: starting Plumsail job (NoticeOfPolicyNonrenewal) for policy {PolicyId}", policy.Id);
            var jobId = await _plumsail.GenerateDocAsync(json, template!.PlumsailProcessId!, template.PlumsailUserId!);
            if (string.IsNullOrEmpty(jobId))
                return new GenerateDocumentResult(false, "Document generation could not be started (Notice of Policy Nonrenewal).", null, null, NoticeOfNonRenewalFileName);

            var fileUrl = "";
            var count = 0;
            while (string.IsNullOrWhiteSpace(fileUrl) && count < MaxPollAttempts)
            {
                await Task.Delay(PollIntervalMs);
                var (path, _, _) = await _plumsail.GetFileUrlAsync(jobId);
                fileUrl = path;
                count++;
            }
            if (string.IsNullOrWhiteSpace(fileUrl))
                return new GenerateDocumentResult(false, "Document generation timed out. Please try again.", null, null, NoticeOfNonRenewalFileName);

            var (pdf, _) = await _plumsail.DownloadFileAsync(fileUrl);
            if (pdf.Length == 0)
                return new GenerateDocumentResult(false, "Generated document could not be downloaded.", null, null, NoticeOfNonRenewalFileName);

            var version = await NextDocumentVersionAsync(clientId, policy.Id, "Do Not Renew");
            var document = new PolicyDocument
            {
                ClientId = clientId,
                PolicyId = policy.Id,
                FileName = NoticeOfNonRenewalFileName,
                FileType = "pdf",
                TransactionType = "Do Not Renew",
                Version = version,
                CreatedBy = _tenant.UserId,
            };
            try
            {
                document.BlobPath = await _blob.UploadPolicyDocumentAsync(
                    clientId.ToString(), policy.Id.ToString(), "DoNotRenew",
                    NoticeOfNonRenewalFileName, new MemoryStream(pdf), "application/pdf");
            }
            catch (Exception ex)
            {
                _log.LogError(ex, "DocumentGeneration: Failed to upload Notice of Nonrenewal to blob storage");
                return new GenerateDocumentResult(false, "Failed to store generated document.", null, null, NoticeOfNonRenewalFileName);
            }
            _db.PolicyDocuments.Add(document);
            await _db.SaveChangesAsync();

            return new GenerateDocumentResult(true, "Document generated successfully.", document.Id, pdf, NoticeOfNonRenewalFileName);
        }
        catch (Exception ex)
        {
            _log.LogError(ex, "DocumentGeneration: unhandled exception generating Notice of Policy Nonrenewal for policy {PolicyId}", policyId);
            return new GenerateDocumentResult(false, ex.Message, null, null, NoticeOfNonRenewalFileName);
        }
    }

    private async Task<string> NextDocumentVersionAsync(long clientId, long policyId, string transactionType)
    {
        var versions = await _db.PolicyDocuments
            .Where(d => d.ClientId == clientId && d.PolicyId == policyId && d.TransactionType == transactionType)
            .Select(d => d.Version)
            .ToListAsync();
        var max = versions.Select(v => int.TryParse(v, out var n) ? n : 0).DefaultIfEmpty(0).Max();
        return (max + 1).ToString();
    }

    // PRD §5.4 GetPlumsailIds/GetPlumsailIds2: ProductDocument by ClientId + Name, Max Records 1.
    private Task<ProductDocument?> GetPlumsailIdsAsync(long clientId, string name) =>
        _db.ProductDocuments
            .Where(pd => pd.ClientId == clientId && pd.Name == name)
            .OrderBy(pd => pd.Name)
            .FirstOrDefaultAsync();

    internal sealed class BrokerRow
    {
        public string? Name { get; set; }
        public string? Code { get; set; }
    }

    private static long? ReadDraftBrokerageFirmId(string? draftJson)
    {
        if (string.IsNullOrWhiteSpace(draftJson)) return null;
        try
        {
            using var doc = JsonDocument.Parse(draftJson);
            if (doc.RootElement.TryGetProperty("form", out var form)
                && form.TryGetProperty("brokerageFirmId", out var id))
            {
                if (id.ValueKind == JsonValueKind.Number && id.TryGetInt64(out var n)) return n;
                if (id.ValueKind == JsonValueKind.String && long.TryParse(id.GetString(), out var s)) return s;
            }
        }
        catch (JsonException) { }
        return null;
    }

    // ─── GetJSON_QuoteProposalDec (exact schema from the original action) ─────────
    //
    // Root fields + AddlNameIns / AddlOrg / Mortgagee arrays, matching the merge tokens
    // of the Plumsail "Quote Dec Page" template. Data sources mirror the original
    // aggregates: policy + premium rows and the submission draft (named insured,
    // location, additional insureds/orgs, mortgagees, brokerage).
    internal static string BuildQuoteProposalDecJson(Policy policy, PolicyPremium? premium, string? draftJson, BrokerRow? broker = null, bool forPolicy = false)
    {
        JsonElement form = default, mortgages = default, addlIns = default, addlOrgs = default;
        JsonDocument? doc = null;
        if (!string.IsNullOrWhiteSpace(draftJson))
        {
            try
            {
                doc = JsonDocument.Parse(draftJson);
                var root = doc.RootElement;
                root.TryGetProperty("form", out form);
                root.TryGetProperty("mortgages", out mortgages);
                root.TryGetProperty("additionalInsureds", out addlIns);
                root.TryGetProperty("additionalOrgs", out addlOrgs);
            }
            catch (JsonException) { }
        }

        using (doc)
        {
            string F(string key) =>
                form.ValueKind == JsonValueKind.Object && form.TryGetProperty(key, out var v) && v.ValueKind == JsonValueKind.String
                    ? v.GetString() ?? "" : "";
            static string Item(JsonElement e, string key) =>
                e.ValueKind == JsonValueKind.Object && e.TryGetProperty(key, out var v) && v.ValueKind == JsonValueKind.String
                    ? v.GetString() ?? "" : "";
            static string Usd(decimal? n) => (n ?? 0m).ToString("N2", System.Globalization.CultureInfo.InvariantCulture);
            static IEnumerable<JsonElement> Rows(JsonElement e) =>
                e.ValueKind == JsonValueKind.Array ? e.EnumerateArray() : Enumerable.Empty<JsonElement>();

            var namedInsured = string.Join(" ", new[] { F("firstName"), F("middleName"), F("lastName") }
                .Where(s => !string.IsNullOrWhiteSpace(s)));
            if (string.IsNullOrWhiteSpace(namedInsured)) namedInsured = F("organizationName");
            var addressLine = string.Join(" ", new[] { F("addressLine1"), F("addressLine2") }
                .Where(s => !string.IsNullOrWhiteSpace(s)));

            // Limit amounts ("Summary of coverage" grid): normalize draft strings like
            // "3,00,000" / "300000" to US-formatted numbers; blank stays blank.
            static string Amount(string raw)
            {
                var digits = new string(raw.Where(char.IsDigit).ToArray());
                return long.TryParse(digits, out var n) && n > 0
                    ? n.ToString("N0", System.Globalization.CultureInfo.InvariantCulture) : "";
            }

            // Policy period: expiration falls back to effective + 1 year (annual term).
            var effDt = policy.EffectiveDate?.ToString("MM-dd-yyyy") ?? F("effectiveDate");
            var expDt = policy.ExpiryDate?.ToString("MM-dd-yyyy") ?? F("expirationDate");
            if (string.IsNullOrWhiteSpace(expDt) && policy.EffectiveDate.HasValue)
                expDt = policy.EffectiveDate.Value.AddYears(1).ToString("MM-dd-yyyy");

            var coveragePremium = premium?.TotalCoveragePremium ?? 0m;
            var totalTax = premium?.TotalTax ?? 0m;
            var stampingFee = premium?.StampingFee ?? 0m;
            var policyFee = premium?.PolicyFees ?? 0m;
            var total = coveragePremium + totalTax + stampingFee + policyFee;

            // ListAppendAdditionalInsured mapping (from the original action):
            // Name = First + Middle + Last, address from the account's CommonAddress,
            // AN1 = "X" when INDIVIDUAL, AN2 = "X" when SOLEPROPRIETORSHIP, DBA as-is.
            var addlNameIns = Rows(addlIns).Select(ai => new Dictionary<string, string>
            {
                ["Name"] = string.Join(" ", new[] { Item(ai, "firstName"), Item(ai, "middleName"), Item(ai, "lastName"), Item(ai, "name") }
                    .Where(s => !string.IsNullOrWhiteSpace(s))),
                ["AddressLine"] = addressLine,
                ["City"] = F("city"),
                ["State"] = F("state"),
                ["Zip"] = F("zip"),
                ["AN1"] = Item(ai, "insuredType").ToUpperInvariant() == "INDIVIDUAL" ? "X" : "",
                ["AN2"] = Item(ai, "insuredType").ToUpperInvariant() == "SOLEPROPRIETORSHIP" ? "X" : "",
                ["DBA"] = Item(ai, "dba"),
            }).ToList();

            var addlOrg = Rows(addlOrgs).Select(org => new Dictionary<string, string>
            {
                ["Name"] = string.IsNullOrWhiteSpace(Item(org, "organizationName")) ? Item(org, "name") : Item(org, "organizationName"),
                ["AddressLine"] = addressLine,
                ["City"] = F("city"),
                ["State"] = F("state"),
                ["Zip"] = F("zip"),
                ["O1"] = "", ["O5"] = "", ["O2"] = "", ["O6"] = "",
                ["O3"] = "", ["O7"] = "", ["O4"] = "", ["O8"] = "",
            }).ToList();

            var mortgagee = Rows(mortgages).Select(m => new Dictionary<string, string>
            {
                ["Name"] = Item(m, "name"),
                ["AddressLine"] = Item(m, "googleAddress"),
                ["City"] = "",
                ["State"] = "",
                ["Zip"] = "",
                ["LoanNo"] = Item(m, "loanNumber"),
                ["LE1"] = Item(m, "lenderType").ToUpperInvariant().Contains("MORTGAGE") ? "X" : "",
                ["LE2"] = !string.IsNullOrWhiteSpace(Item(m, "lenderType")) && !Item(m, "lenderType").ToUpperInvariant().Contains("MORTGAGE") ? "X" : "",
                ["LO1"] = Item(m, "loanType").ToUpperInvariant().Contains("FIRST") ? "X" : "",
                ["LO2"] = Item(m, "loanType").ToUpperInvariant().Contains("SECOND") ? "X" : "",
                ["LO3"] = !string.IsNullOrWhiteSpace(Item(m, "loanType"))
                    && !Item(m, "loanType").ToUpperInvariant().Contains("FIRST")
                    && !Item(m, "loanType").ToUpperInvariant().Contains("SECOND") ? "X" : "",
                ["CA1"] = Item(m, "coveredAsset").ToUpperInvariant().Contains("DWELLING") ? "X" : "",
                ["CA2"] = !string.IsNullOrWhiteSpace(Item(m, "coveredAsset"))
                    && !Item(m, "coveredAsset").ToUpperInvariant().Contains("DWELLING") ? "X" : "",
            }).ToList();

            var payload = new Dictionary<string, object>
            {
                ["AddlNameIns"] = addlNameIns,
                ["AddlOrg"] = addlOrg,
                ["Mortgagee"] = mortgagee,
                // The one difference between the two Dec pages: the policy's number vs. the quote's.
                ["PolicyNo"] = (forPolicy ? NullIfEmpty(policy.PolicyNumber) ?? policy.QuoteNumber : policy.QuoteNumber ?? policy.PolicyNumber) ?? "",
                ["RenewalNo"] = "",
                // Broker of record: intermediary name/code; address & phone have no source
                // in this schema (intermediary carries no address rows).
                ["Brokerage"] = broker?.Name ?? F("brokerageFirm"),
                ["BrokerAddressLine"] = "",
                ["BrokerAddressCity"] = "",
                ["BrokerAddressState"] = "",
                ["BrokerAddressZip"] = "",
                ["BrokerAddressPhone"] = "",
                ["BrokerID"] = broker?.Code ?? "",
                ["PolEffDt"] = effDt,
                ["PolExpDt"] = expDt,
                ["NamedInsured"] = namedInsured,
                ["NamedInsuredAddressLine"] = addressLine,
                ["NamedInsuredAddressCity"] = F("city"),
                ["NIST"] = F("state"),
                ["NamedInsuredAddressState"] = F("state"),
                ["PrimaryContactName"] = namedInsured,
                ["PrimaryContactEmail"] = F("email"),
                ["PrimaryContactPhone"] = F("phone"),
                ["LocAddress"] = addressLine,
                ["LocAddressCity"] = F("city"),
                // Covered-location grid order is Street/City/County/State/Postal —
                // the "LocAddress?" token sits between City and Zip, i.e. the County cell.
                ["LocAddress?"] = F("county"),
                ["LocAddressZip"] = F("zip"),
                ["HBLicenseNo"] = "",
                ["BoundDate"] = policy.PolicyIssuedOn?.ToString("MM-dd-yyyy") ?? "",
                ["CoveragePremium"] = Usd(coveragePremium),
                ["SurplusTax"] = Usd(totalTax),   // surplus lines carries the tax; fire is 0 in current states
                ["FireTax"] = Usd(0m),
                ["StampingFee"] = Usd(stampingFee),
                ["TotalTaxFee"] = Usd(totalTax + stampingFee + policyFee),
                ["LocState"] = F("state"),
                ["TotalOfAboveFigures"] = Usd(total),
                ["StateDisclaimer"] = "",
            };
            // Numbered tokens 01..24 (dec-page grid cells). 01–05 are the "Summary of
            // coverage" limit rows: Dwelling, Appurtenant structure, Personal asset,
            // Dwelling occupancy disruption, Blanket personal liabilities. The remaining
            // tokens (deductible/coverage option marks) have no captured mapping — blank.
            for (var i = 1; i <= 24; i++) payload[i.ToString("00")] = "";
            payload["01"] = Amount(F("dwellingLimit"));
            payload["02"] = Amount(F("appurtenantLimit"));
            payload["03"] = Amount(F("personalAssetsLimit"));
            payload["04"] = Amount(F("occupancyDisruptionLimit"));
            payload["05"] = Amount(F("liabilityAmount"));

            return JsonSerializer.Serialize(payload);
        }
    }
}
