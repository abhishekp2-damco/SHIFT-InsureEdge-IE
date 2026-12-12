# Azure Blob Storage Integration – Technical Handover

_Updated 12-Dec-2026 for the SQL Server migration. The PDF copy (`AZURE_BLOB_STORAGE_HANDOVER.pdf`) predates the migration and still says PostgreSQL; this Markdown file is current._

## 1. Integration overview

InsureEdge uses Azure Blob Storage as the binary store for policy/quote documents and claim attachments. The SQL Server app database (`InsureEdge_App_DEV`) stores document metadata and the blob path; authenticated backend APIs proxy upload/download operations so the frontend does not receive Azure credentials or direct blob URLs.

The implemented flows are:

- **Quotes and policies:** generated Quote Proposal Package PDFs, generated Notice of Policy Nonrenewal PDFs, and user-uploaded Client Documents.
- **Claims:** FNOL and Claims Workflow attachments, including view/download and deletion.

No Azure usage was found for task documents, letter-template documents, notes, bulk-upload workbooks, or report exports even though those modules also handle files.

**Current status:** the storage service and application flows are implemented, but operational status is **unconfirmed/partial**. `AzureBlobStorageService` is registered and used by policy and claim code, but neither `Backend/.env` nor Azure settings in `Backend/.env.example` are present in this checkout. No Azure-backed unit/integration test or live configuration evidence was found. Without a connection string and container, uploads fail, downloads return not found, and deletes are no-ops.

## 2. Data and file storage

### Stored files

| File/document type | Source module | Purpose | Blob/DB storage |
| --- | --- | --- | --- |
| Quote Proposal Package (`PDF`) | Quote/Policy Documents screen; generated through Plumsail and merged by InsureEdge | Customer quote/policy package | Policy blob path; `PolicyDocument` row |
| Notice of Policy Nonrenewal (`PDF`) | Policy Summary → Do Not Renew | Persist generated nonrenewal notice | Policy blob path; `PolicyDocument` row with transaction type/version |
| Client Document upload | Quote/Policy Documents → Client Documents | User-provided policy/quote attachment | Policy blob path; `PolicyDocument.TransactionType = 'ClientUpload'` |
| FNOL attachment | FNOL Step 4 | Supporting claim-registration evidence | Claim blob path; `ClaimDocument` row |
| Claims Workflow attachment | Claim Workflow → Documents | Supporting claim document, optional notify target/comment | Claim blob path; `ClaimDocument` row |

### Containers, paths, names, and metadata

The service uses **one configured container**. The container name is not hard-coded and no actual name was found in the current codebase – confirmation required. The code does not create the container.

- Policy path: `{rootFolder}/{clientId}/{policyId}/{policyId}_{documentType}-{yyyyMMddHHmmss}.{extension}`
- Claim path: `{rootFolder}/{clientId}/Claims/{policyId}_{documentType}-{yyyyMMddHHmmss}.{extension}`
- Default `rootFolder`: `dev`
- Timestamp: UTC with one-second resolution.
- The original base filename is not used in the blob name; only its extension is retained.
- Claim blobs are grouped by client under `Claims` and named with the **policy ID**, not claim ID.

Every upload sets the blob HTTP `Content-Type` and these string metadata values:

| Blob metadata | Value |
| --- | --- |
| `DocumentType` | Application-supplied document type, such as `QuoteProposalPackage`, `DoNotRenew`, `ClientUpload`, or `ClaimAttachment` |
| `DocumentName` | Original/application-supplied file name |
| `UploadedDate` | UTC ISO-8601 timestamp |

Only the relative blob path is stored in the SQL Server app database; the application does not persist an Azure account URL, public URL, or SAS URL. Older records can fall back to database binary columns (`PolicyDocument.BinaryFile_Temp` and `ClaimDocument.DocumentFile`).

### Validation and size rules

| Flow | Frontend validation | Backend validation |
| --- | --- | --- |
| Client Documents | `xls`, `xlsx`, `pdf`, `doc`, `docx`, `jpg`, `jpeg`, `mp4`; 10 KB–10 MB; document name/type required | Non-empty multipart file; endpoint request limit 25 MB. No extension, MIME, minimum-size, or document-type validation |
| FNOL attachments | `doc`, `docx`, `xls`, `xlsx`, `png`, `jpg`, `jpeg`; maximum 25 MB | Same extensions; decoded content required; maximum 25 MB |
| Claims Workflow attachments | UI text says PDF/DOC/DOCS/XLS/XLSX/PNG/JPG/JPEG and 10 KB–10 MB, but the file input performs no type/size validation | `doc`, `docx`, `xls`, `xlsx`, `png`, `jpg`, `jpeg`; maximum 25 MB; PDF is rejected |
| Generated documents | Application-generated PDF | No explicit blob-level size limit or content inspection |

## 3. Azure URLs, credentials, and configuration

`AzureBlobStorageService` constructs `BlobContainerClient(connectionString, containerName)`. This is the only authentication mechanism in the current implementation. No `DefaultAzureCredential`, managed identity, service principal, separately configured storage-account URL, or SAS-generation logic was found.

The connection string may technically contain an account key, SAS, development-storage setting, or custom endpoint, but its expected form is not constrained by the code. The storage account name and Blob service endpoint are therefore **not found in the current codebase – confirmation required**.

| Setting | Purpose | Required? | Where configured/read |
| --- | --- | --- | --- |
| `AzureBlobStorage:ConnectionString` | Authenticates and locates the Blob service (`<redacted>`) | Yes | Runtime configuration; read in `Backend/src/InsureEdge.Infrastructure/Documents/AzureBlobStorageService.cs` |
| `AzureBlobStorage:Container` | Shared container holding policy and claim blobs | Yes | Runtime configuration; read in `AzureBlobStorageService.cs` |
| `AzureBlobStorage:RootFolder` | Environment prefix inside the container | No; defaults to `dev` | Runtime configuration; read in `AzureBlobStorageService.cs` |
| `AzureBlobStorage__ConnectionString` | Environment-variable form of the connection-string key | Yes when configured through environment variables/`.env` | Loaded into .NET configuration by `Backend/src/InsureEdge.API/Program.cs` |
| `AzureBlobStorage__Container` | Environment-variable form of the container key | Yes when using environment configuration | Loaded by `Program.cs` |
| `AzureBlobStorage__RootFolder` | Environment-variable form of the root-folder key | Recommended per environment | Loaded by `Program.cs` |

No development, test, staging, or production account/container values are documented. `Backend/.env.example` does not currently list these settings. A developer needs a non-production storage account/container, a secret connection string with blob read/write/delete permissions, and the intended root-folder convention from the Azure/platform owner.

The code never changes container public-access settings. Whether the existing container is public or private is **not found in the current codebase – confirmation required**. Application downloads are designed to be private, authenticated, tenant-scoped backend responses.

## 4. Technical flow

### Upload

1. A user uploads a Client Document in `NewSubmission.tsx`, an FNOL attachment in `FNOLRegPage.tsx`, or a claim attachment in `ClaimWorkflowPage.tsx`. Quote packages and nonrenewal notices are generated server-side.
2. Client Documents use multipart form data. Claim attachments are converted to a base64/data URL and sent in JSON.
3. The authenticated controller resolves the tenant and passes the content to `DocumentGenerationService` or `ClaimRepository`, which applies the validation described above.
4. `AzureBlobStorageService` creates a `BlobContainerClient` from configured connection string/container, builds the environment/client/policy path, sets content type and metadata, and calls `BlobClient.UploadAsync`.
5. The returned relative path is assigned to `PolicyDocument.BlobPath` or `ClaimDocument.BlobPath`; the database row is then inserted.

### Download/view

1. The frontend requests an authenticated InsureEdge endpoint, never Azure directly.
2. The backend tenant-scopes the database record, reads `BlobPath`, calls `DownloadContentAsync`, and returns the bytes with content type/file name.
3. If `BlobPath` is absent, legacy database binary content is returned when available.
4. An unconfigured client or Azure/download failure results in a null storage result and normally an HTTP `404` from the controller.

### Delete

Claim-document deletion calls Azure `DeleteIfExistsAsync`, then deletes the database row. Azure deletion errors are logged without sensitive exception details and swallowed. No policy-document deletion flow was found.

```mermaid
sequenceDiagram
    participant UI as InsureEdge UI
    participant API as Authenticated API
    participant Service as Document/Claim service
    participant Blob as Azure Blob container
    participant DB as SQL Server app DB

    UI->>API: Multipart file or base64 JSON
    API->>Service: Tenant-scoped upload request
    Service->>Service: Validate and build document metadata
    Service->>Blob: UploadAsync(path, content type, metadata)
    Blob-->>Service: Upload completed
    Service->>DB: Insert row with BlobPath
    UI->>API: View/download by document ID
    API->>DB: Resolve tenant-scoped BlobPath
    API->>Blob: DownloadContentAsync(BlobPath)
    Blob-->>API: Binary and content type
    API-->>UI: Authenticated file response
```

### Error behavior

- Upload exceptions are logged and rethrown; generated-document workflows return a failure result, while other routes generally surface an API error.
- Azure exception messages are deliberately excluded from blob-service logs to avoid leaking connection strings/SAS values.
- Downloads log a warning and return null; controllers return not found.
- Deletes log and suppress Azure errors.
- Blob upload happens before database insert. A later database failure is not compensated by deleting the uploaded blob.

## 5. Important code and database references

### Frontend

- `Frontend/src/pages/QuotesPolicies/NewSubmission.tsx` – Client Documents upload/list/view/download and Quote Proposal Package generation/download.
- `Frontend/src/pages/FNOLRegPage.tsx` – FNOL Step 4 file selection, validation, base64 conversion, and sequential upload.
- `Frontend/src/pages/ClaimWorkflowPage.tsx` – Claims Documents list, add, preview/download, and delete.
- `Frontend/src/pages/PolicySummaryPage.tsx` – Do Not Renew action that indirectly generates/stores a notice PDF.
- `Frontend/src/api/claims.ts` – claim/FNOL document API methods and file URL construction.
- `Frontend/src/api/quotesPolicies.ts` – Do Not Renew API call.

### Backend and routes

- `Backend/src/InsureEdge.Infrastructure/Documents/AzureBlobStorageService.cs` – `AzureBlobStorageService`; Blob SDK setup, path generation, metadata, upload, download, and delete.
- `Backend/src/InsureEdge.Application/Interfaces/IBlobStorageService.cs` – storage abstraction and documented path convention.
- `Backend/src/InsureEdge.Infrastructure/Documents/DocumentGenerationService.cs` – generated/client policy-document upload and blob/legacy download fallback.
- `Backend/src/InsureEdge.Infrastructure/Repositories/ClaimRepository.cs` – `AddDocumentAsync`, `GetDocumentFileAsync`, and `DeleteDocumentAsync`.
- `Backend/src/InsureEdge.Application/Interfaces/IDocumentGenerationService.cs` – policy document DTOs and service contract.
- `Backend/src/InsureEdge.Application/DTOs/Claim/ClaimDtos.cs` – `CreateClaimDocumentRequest` and `ClaimDocumentFileDto`.
- `Backend/src/InsureEdge.API/Controllers/SubmissionsController.cs`:
  - `POST /api/submissions/{id}/documents/generate-quote-package`
  - `GET /api/submissions/{id}/documents/generated`
  - `GET /api/submissions/{id}/documents/generated/{documentId}`
  - `GET /api/submissions/{id}/documents`
  - `POST /api/submissions/{id}/documents`
- `Backend/src/InsureEdge.API/Controllers/DocumentsController.cs`:
  - `GET /api/documents/{id}/view`
  - `GET /api/documents/{id}/download`
- `Backend/src/InsureEdge.API/Controllers/ClaimsController.cs`:
  - `GET|POST /api/claims/{id}/documents`
  - `GET /api/claims/{id}/documents/{documentId}/file`
  - `DELETE /api/claims/{id}/documents/{documentId}`
  - `GET|POST /api/claims/fnol/{id}/documents`
- `Backend/src/InsureEdge.API/Controllers/PoliciesController.cs` – `POST /api/{insuredType}/policies/{policyNumber}/do-not-renew`, which calls document generation through `PolicyQuoteRepository.SubmitDoNotRenewAsync`.
- `Backend/src/InsureEdge.API/Program.cs` – registers `IBlobStorageService` as scoped.
- `Backend/src/InsureEdge.Infrastructure/InsureEdge.Infrastructure.csproj` – Azure SDK dependency `Azure.Storage.Blobs` version `12.22.2`.

There is no Azure-specific background job.

### Database

- `PolicyDocument` (legacy OutSystems table, reached through a synonym in `InsureEdge_App_DEV`): `Id`, `ClientId`, `PolicyId`, `BlobPath`, `FileName`, `FileType`, legacy `BinaryFile_Temp`, `TransactionType`, `Version`, and audit columns. Mapped by `PolicyDocument` in `LegacyModelMapping.g.cs`; no companion table.
- `ClaimDocument` (legacy OutSystems table): `Id`, `ClaimId`, `FileName`, legacy `DocumentFile`, `NotifyTo`, `Comment`, `CreatedBy`, `CreatedOn`. The app-only columns `BlobPath`, `ClientId`, `ContentType` and `FileSize` live in the companion table `ClaimDocument_App` (created by `database/mssql-app/002_app_schema.sql`). Mapped by `ClaimDocument` in `LegacyModelMapping.g.cs`.
- Entity files: `Backend/src/InsureEdge.Domain/Entities/PolicyDocument.cs` and `Backend/src/InsureEdge.Domain/Entities/ClaimDocument.cs`.

### Tests

- The former opt-in database test `ClaimRegistrationIntegrationTests.cs` (fake `NullBlobStorageService`) is no longer in the repository; only unit tests remain.
- No direct tests for `AzureBlobStorageService`, blob naming/metadata, policy/client uploads, Azure failures, or real Azurite/Azure operations were found.

## 6. Developer handover

Review these first: `AzureBlobStorageService.cs`, `IBlobStorageService.cs`, `DocumentGenerationService.cs`, and the document methods in `ClaimRepository.cs`; then inspect the controllers and the `PolicyDocument`/`ClaimDocument` (+ `ClaimDocument_App`) tables.

For local development:

1. Obtain an approved development connection string and pre-created container. Do not commit either value.
2. Configure `AzureBlobStorage__ConnectionString=<redacted>`, `AzureBlobStorage__Container=<approved-container>`, and a distinct `AzureBlobStorage__RootFolder` such as `dev/<developer>` in `Backend/.env` or process environment.
3. Ensure the credential permits blob upload, read, and delete in that container. The current connection-string implementation does not use Azure RBAC/managed identity directly.
4. Build the local SQL Server databases (`database/mssql-mirror/README.md`); `002_app_schema.sql` creates `ClaimDocument_App`.

Do not change the path structure, metadata keys, `BlobPath` meaning, tenant checks, legacy binary fallback, or document status/type conventions without checking existing database rows and both Claims and Quotes/Policies consumers. A path change requires a migration strategy for existing blobs.

After changes, test policy generation, client upload, FNOL upload, Claims Workflow upload, view/download, claim deletion, missing configuration, permission/tenant isolation, invalid/oversized files, duplicate concurrent names, database failure after upload, and legacy binary rows. Prefer Azurite or an isolated non-production container; do not use production documents.

## 7. Known gaps and risks

### Confirmed gaps/issues

- Azure settings are absent from both the local `Backend/.env` and `Backend/.env.example` in this checkout. Account, endpoint, container, and environment mappings are not documented.
- The service does not create or validate the container at startup; configuration problems appear only when a document operation occurs.
- Only connection-string authentication is implemented. Managed identity/RBAC and explicit account-URL authentication are absent.
- Public/private container access, network restrictions, encryption settings, retention policy, soft delete, versioning, and lifecycle management are not controlled or documented by the application – confirmation required.
- Policy/Client Document blobs have no application deletion flow. Database cascade/delete operations do not remove their blobs.
- Claim deletion suppresses blob-delete failures and still removes the database row, leaving an orphaned blob.
- All uploads write the blob before the database row. A database failure leaves an orphaned blob; there is no compensation or cleanup job.
- Blob names use one-second timestamps. The same client/policy/document-type/extension uploaded within the same second produces the same path; no application uniqueness suffix or collision handling exists.
- `documentType` and the supplied extension are used in the blob path without explicit sanitization.
- Client Document server validation does not enforce the frontend's extension, MIME, 10 KB minimum, or 10 MB maximum rules; the server only checks non-empty content and a 25 MB request limit.
- Claims Workflow UI guidance does not match backend rules: it advertises PDF and 10 KB–10 MB, performs no actual input validation, while the backend rejects PDF and allows up to 25 MB.
- The Client Documents UI converts a failed backend upload into a local in-memory row and still shows “Document uploaded successfully,” so users can believe an Azure upload succeeded when it did not.
- Claim uploads are base64 JSON. Base64 expansion can make a nominal 25 MB file exceed web-server request-body limits; no explicit JSON request-size configuration was found.
- The claim path contains policy ID but not claim ID, reducing traceability and increasing collision scope for multiple claims on one policy.
- No malware scanning, content signature verification, checksum, ETag/concurrency control, or immutable retention behavior was found.
- No Azure Blob Storage implementation tests or Azurite/live non-production verification were found.

### Potential risks requiring confirmation

- `BlobClient.UploadAsync` collision behavior and the operational consequence of same-second names should be explicitly tested against the deployed SDK/storage configuration.
- Blob metadata and paths contain client/policy identifiers and original filenames. Confirm that Azure logging, monitoring, backup, and operator access meet sensitive-document requirements.
- Download methods buffer the entire blob into memory before returning it; large documents or concurrent downloads may increase API memory pressure.
- Direct connection strings are long-lived secrets unless an expiring SAS is used. Rotation ownership and SAS expiry behavior are not documented – confirmation required.
