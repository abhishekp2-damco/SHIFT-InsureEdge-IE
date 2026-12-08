# Plumsail Integration — Technical Handover

**Application:** InsureEdge  
**Scope:** Existing Plumsail integration only  
**Evidence reviewed:** source code, database scripts, configuration examples, and test directories in the current repository  
**Review date:** 8 December 2026

> Operational status in this checkout: **implemented but only partially configured and not operationally verified**. The HTTP client and two document-generation workflows are implemented. `Backend/.env` is absent, the example Plumsail settings are blank, seeded template mappings are placeholders, no seed exists for the nonrenewal template, and no automated Plumsail tests were found. No external API was called during this review.

## 1. Integration overview

Plumsail is used as an external document-rendering service. InsureEdge sends JSON merge data to a configured Plumsail process, polls the resulting asynchronous job, downloads the generated binary, and stores the final PDF in Azure Blob Storage with a reference in PostgreSQL.

Two business flows use it:

1. **Quote Proposal Package** — from the Quotes/Policies new-submission page, a user chooses Preview Quote or Download Quote. InsureEdge generates a Quote Proposal Declaration PDF and, when configured, an Underwriter Specific Change Endorsement PDF; it merges them into `Quote Proposal Package.pdf`.
2. **Notice of Policy Nonrenewal** — a user submits the Do Not Renew action from the policy summary page. InsureEdge sends policy/account/intermediary data and 66 transient checkbox selections to generate `Notice of Policy Nonrenewal.pdf`.

There are no Plumsail forms, embedded Plumsail UI, claims integration, webhooks, callbacks, or scheduled/background Plumsail jobs in the current codebase. Local Plumsail template files are also not present; processes/templates are selected only through identifiers stored in `product_document`.

### Implementation status by flow

| Flow | Code status | Configuration evidence | Assessment |
|---|---|---|---|
| Quote Proposal Declaration | End-to-end orchestration is implemented | A placeholder row is seeded; startup can replace it for `client_id = 1` from two environment keys | Implemented, configuration-dependent; operation not verified |
| Underwriter Specific Change Endorsement | Optional second job and PDF merge are implemented | Placeholder row is seeded; startup does **not** update it | Partial: skipped while unconfigured; payload currently reuses the quote schema |
| Notice of Policy Nonrenewal | End-to-end generation/storage code is implemented | No seed or environment-sync path for its template mapping | Partial/inactive until a valid per-client DB mapping is supplied |

## 2. Data handled

### Quote Proposal Package payload

`DocumentGenerationService.BuildQuoteProposalDecJson` combines the tenant-scoped `policy`, active `policy_premium`, saved `submission.data` JSON, and intermediary name/code. The payload contains:

- identifiers and dates: `PolicyNo`, `PolEffDt`, `PolExpDt`, `BoundDate`, `BrokerID`;
- named-insured and contact data: name, address, city, state, county, ZIP, email, and phone;
- brokerage name;
- location address data;
- premium/tax/fee values: coverage premium, surplus tax, fire tax, stamping fee, total tax/fee, and total;
- coverage-limit tokens `01`–`05`; tokens `06`–`24` are sent blank;
- arrays `AddlNameIns`, `AddlOrg`, and `Mortgagee`, including names, address-related fields, entity/type markers, DBA, loan number, lender/loan type, and covered-asset markers.

The optional Underwriter Specific Change process currently receives this same quote payload; a distinct UW template contract has not been implemented.

### Notice of Policy Nonrenewal payload

`GenerateNoticeOfNonRenewalAsync` sends `NamedInsured`, `Brokerage`, `PolicyNo`, effective/expiry/system/nonrenewal dates, `NRNI`, `ReneffdateNI`, `Reneffdate`, and `Attribute1` through `Attribute65`. The 65 “our nonrenewal” choices plus the one “your nonrenewal” choice are used only for generation and are not persisted as selections.

### Returned and stored data

Plumsail returns a job location in the start response, then a JSON job-status response containing a `link` either at the root or under `data`. InsureEdge downloads the linked binary and treats it as a PDF. Quote and UW PDFs are merged locally with PdfSharpCore. The final PDF is uploaded to Azure Blob Storage; only its blob path and metadata are stored in `policy_document`. The legacy `binary_file_temp` column is still supported when retrieving older records but is not populated by these Plumsail flows.

| Data/document | Purpose | Source | Storage/location |
|---|---|---|---|
| Plumsail process ID and user/path ID | Selects a tenant-specific Plumsail process | `product_document` mapping; startup may sync quote values from environment | `product_document.plumsail_process_id`, `.plumsail_user_id` |
| Quote/policy, insured, contact, location, coverage and financial merge data | Populates Quote Proposal Declaration | `policy`, `policy_premium`, `submission.data`, `intermediary` | Sent as JSON; not stored as a Plumsail request record |
| Additional insured/organization and mortgagee data | Populates quote template arrays | Arrays inside `submission.data` | Sent as JSON; original draft remains in `submission.data` |
| Nonrenewal selections and policy details | Populates nonrenewal notice | Request DTO plus `policy`, `account`, `intermediary` | Selections are transient; policy status/audit/transaction are handled by the policy workflow |
| Job ID | Polls an asynchronous Plumsail job | `Location` response header | In memory only |
| Generated-file URL | Downloads the completed result | `link` or `data.link` in job response | In memory only; not stored in the database |
| `Quote Proposal Package.pdf` | Final quote package | One or two generated PDFs, merged locally | Azure blob; `policy_document.blob_path` and metadata |
| `Notice of Policy Nonrenewal.pdf` | Do Not Renew notice | Generated PDF | Azure blob; `policy_document.blob_path`, `transaction_type = 'Do Not Renew'`, numeric `version` |

No claim data is used by the current integration.

## 3. URLs, credentials and configuration

### External calls

| Operation | Method and URL | Request/response |
|---|---|---|
| Start generation | `POST {PlumsailAPI}{userId}/{processId}/start` | `application/json` merge payload; job ID extracted from `Location` |
| Poll job | `GET {PlumsailAPI}{jobId}` | Accepts `link` or `data.link` in JSON |
| Download result | `GET {returnedFileUrl}` | Raw bytes and response content type |

`PlumsailAPI` defaults in code to `https://api.plumsail.com/api/v2/processes/jobs/`. The `Location` parser strips that same hardcoded URL, even when a different base URL is configured.

No authorization header, API key, bearer token, Basic authentication, certificate, username/password flow, token refresh, webhook, or callback is implemented. Whether the `{userId}` path identifier alone is sufficient for the intended Plumsail account is **Not found in the current codebase – confirmation required**.

| Setting | Purpose | Required? | Where configured/read |
|---|---|---|---|
| `PlumsailAPI` | Jobs API base URL | Optional in code; default is used when absent | Read by `PlumsailDocumentGenerator` in `Backend/src/InsureEdge.Infrastructure/Documents/PlumsailDocumentGenerator.cs`; not present in `.env.example` |
| `PLUMSAIL_PROCESS_ID` | Quote Proposal Declaration process identifier used for initial client-1 sync | Required for the startup sync path | Declared blank in `Backend/.env.example`; read in `Backend/src/InsureEdge.API/Program.cs` |
| `PLUMSAIL_USER_ID` | Plumsail user/tenant path identifier paired with the quote process | Required for the startup sync path | Declared blank in `Backend/.env.example`; read in `Backend/src/InsureEdge.API/Program.cs` |
| `product_document.plumsail_process_id` | Runtime process identifier per client/template | Required for each enabled template | PostgreSQL; read by `DocumentGenerationService.GetPlumsailIdsAsync` |
| `product_document.plumsail_user_id` | Runtime user/path identifier per client/template | Required for each enabled template | PostgreSQL; read by `DocumentGenerationService.GetPlumsailIdsAsync` |
| Named HTTP client `plumsail` | Supplies a 60-second per-request timeout | Required | Registered in `Backend/src/InsureEdge.API/Program.cs` |
| Azure Blob configuration | Stores generated PDFs after Plumsail download | Required by both flows | Used through `IBlobStorageService`; see the separate Azure handover for storage-specific settings |

`DotNetEnv.Env.TraversePath().Load()` in `Program.cs` loads local environment values. In the reviewed checkout, `Backend/.env` is absent and both Plumsail entries in `Backend/.env.example` are blank. The database scripts seed redacted placeholder text rather than usable identifiers. No development, sandbox, test, or production-specific Plumsail base URLs were found. Obtain valid process/user identifiers, the intended environment URL, account access, and the required authentication position from the Plumsail/project team. Do not place actual values in this document or source control.

At startup, `Program.cs` copies the two environment values only into the `client_id = 1`, `QuoteProposalDeclarationPage` row and only while its process ID is null or begins with `REPLACE_WITH`. It does not sync the UW or nonrenewal mappings and does not support other tenants.

## 4. Technical flow

### Quote package

1. `NewSubmission.tsx.openQuoteDocument` validates payment frequency and posts to `/api/submissions/{id}/documents/generate-quote-package` with a 120-second frontend timeout.
2. `SubmissionsController.GenerateQuotePackage` calls `DocumentGenerationService.GenerateQuoteProposalPackageAsync`.
3. The service tenant-scopes the policy and loads the quote template mapping, optional UW mapping, active premium, saved draft, and intermediary.
4. It builds JSON and starts the required Plumsail job(s). Authentication is not added by the client.
5. It polls every 2 seconds, at most 50 times (approximately 100 seconds), and stops immediately on a non-success poll response.
6. It downloads each returned URL, checks only for non-empty bytes, merges PDFs when needed, uploads the package to Azure, and inserts `policy_document`.
7. The frontend downloads the stored document through the generated-document endpoint. If the original request times out/drops, it lists generated documents and uses the newest entry as a recovery path.

### Notice of Policy Nonrenewal

1. `PolicySummaryPage.tsx` posts checkbox choices to `/api/{insuredType}/policies/{policyNumber}/do-not-renew`.
2. `PoliciesController.SubmitDoNotRenew` delegates to the policy service/repository. The repository validates that at least one choice is selected, changes policy status to `DONOTRENEW`, writes audit/transaction data, and invokes Plumsail generation on a best-effort basis.
3. `GenerateNoticeOfNonRenewalAsync` tenant-scopes the policy, constructs the payload, starts the job, polls it, downloads the PDF, uploads it under the `DoNotRenew` document type, and inserts a versioned `policy_document` row.
4. Generation failure does not roll back or block the policy-status change, and the generation result is ignored by the repository.

```mermaid
sequenceDiagram
    actor User
    participant UI as React UI
    participant API as InsureEdge API
    participant Svc as DocumentGenerationService
    participant Plum as Plumsail Jobs API
    participant Blob as Azure Blob Storage
    participant DB as PostgreSQL

    User->>UI: Preview/Download Quote or Do Not Renew
    UI->>API: POST application route
    API->>Svc: Generate document
    Svc->>DB: Load tenant data and template mapping
    Svc->>Plum: POST user/process/start + JSON
    Plum-->>Svc: Location: job ID
    loop Every 2s, up to 50 attempts
        Svc->>Plum: GET job ID
        Plum-->>Svc: JSON with optional link
    end
    Svc->>Plum: GET returned file URL
    Plum-->>Svc: PDF bytes
    Svc->>Blob: Upload final PDF
    Blob-->>Svc: Blob path
    Svc->>DB: Insert policy_document
    Svc-->>API: Document result
    API-->>UI: ID/status; file retrieved separately
```

### Failure handling

- Public service methods catch unexpected exceptions, log them, and return failed `GenerateDocumentResult` objects; the quote controller returns HTTP 400 for a failed result.
- Missing/placeholder mappings fail before any external call. The optional UW mapping is skipped rather than failed.
- Quote polling propagates non-success Plumsail bodies in the service result and times out after 50 attempts.
- Nonrenewal polling discards the poll `Success` and `Message` values, so an API error can be retried until timeout.
- `GenerateDocAsync` does not call `EnsureSuccessStatusCode`; it returns a job ID whenever a `Location` header exists, regardless of status.
- `DownloadFileAsync` does not validate HTTP status, content type, or a PDF signature. Downstream code rejects only zero-length bytes; malformed bytes can fail at merge or be stored for the single-document nonrenewal flow.
- Blob-upload failures return a clean storage error. A database failure after a successful upload can leave an orphaned blob because upload and DB insert are not transactional.

## 5. Important code and database references

### Frontend and API routes

| Path / symbol | Responsibility |
|---|---|
| `Frontend/src/pages/QuotesPolicies/NewSubmission.tsx` — `openQuoteDocument`, `viewGeneratedQuoteDocument` | Triggers quote generation, previews/downloads the result, and performs post-timeout list recovery |
| `Frontend/src/pages/PolicySummaryPage.tsx` | Collects and submits Do Not Renew selections |
| `Frontend/src/api/quotesPolicies.ts` — `submitDoNotRenew` | Calls the Do Not Renew backend route |
| `Backend/src/InsureEdge.API/Controllers/SubmissionsController.cs` | `POST /api/submissions/{id}/documents/generate-quote-package`; `GET /api/submissions/{id}/documents/generated`; `GET /api/submissions/{id}/documents/generated/{documentId}` |
| `Backend/src/InsureEdge.API/Controllers/PoliciesController.cs` | `POST /api/{insuredType}/policies/{policyNumber}/do-not-renew` |

The controllers are authorization-protected through their controller/application pipeline; the Do Not Renew action additionally has `[ProducerForbidden]`. Generated-document lookup applies client and policy filters before download.

### Backend services and models

| Path / symbol | Responsibility |
|---|---|
| `Backend/src/InsureEdge.Infrastructure/Documents/PlumsailDocumentGenerator.cs` — `PlumsailDocumentGenerator` | Sole raw HTTP client: start, poll, and download |
| `Backend/src/InsureEdge.Application/Interfaces/IPlumsailDocumentGenerator.cs` | Plumsail client contract |
| `Backend/src/InsureEdge.Infrastructure/Documents/DocumentGenerationService.cs` — `DocumentGenerationService` | Payload mapping, orchestration, polling, PDF merge, blob upload, DB persistence and retrieval |
| `Backend/src/InsureEdge.Application/Interfaces/IDocumentGenerationService.cs` | Orchestration contract; `GenerateDocumentResult`, `GeneratedDocumentDto`, `NoticeOfNonRenewalSelections` |
| `Backend/src/InsureEdge.Infrastructure/Repositories/PolicyQuoteRepository.cs` — `SubmitDoNotRenewAsync` | Policy-status/audit/transaction workflow and best-effort nonrenewal generation |
| `Backend/src/InsureEdge.Application/DTOs/QuotesPolicies/PolicyQuoteDtos.cs` | `DoNotRenewRequestDto`, `DoNotRenewResultDto`, `NoticeOfNonRenewalInfoDto` |
| `Backend/src/InsureEdge.API/Program.cs` | DI registrations, 60-second client timeout, `.env` load, and limited quote-template startup sync |
| `Backend/src/InsureEdge.Domain/Entities/ProductDocument.cs` | Per-client template/process mapping entity |
| `Backend/src/InsureEdge.Domain/Entities/PolicyDocument.cs` | Generated-document metadata entity |
| `Backend/src/InsureEdge.Infrastructure/Data/InsureEdgeDbContext.cs` | EF Core sets and mappings for both entities |

### Template identifiers

The application uses these exact `product_document.name` values:

- `QuoteProposalDeclarationPage` — required for quote generation;
- `UnderwriterSpecificChangeEndorsement` — optional second quote-package document;
- `NoticeOfPolicyNonrenewal` — required for Do Not Renew notice generation.

Actual template/process files, template URLs, template versions, and process definitions are **Not found in the current codebase – confirmation required**.

### Database

| Table | Important columns and use |
|---|---|
| `product_document` | `id`, `client_id`, `name`, `plumsail_process_id`, `plumsail_user_id`, `client_mapping_id`, audit fields. Runtime mapping is selected by `client_id + name`. |
| `policy_document` | `id`, `client_id`, `policy_id`, `blob_path`, `file_name`, `file_type`, `binary_file_temp`, `product_document_id`, `transaction_type`, `version`, audit fields. Stores final-document metadata/reference. |
| `policy`, `policy_premium`, `submission`, `intermediary`, `account` | Source business data for merge payloads. |

Schema references are `Backend/db/010_quotes_policies_schema.sql` for `policy_document` and both `Backend/db/013_product_document.sql` and `Backend/db/031_product_document.sql` for duplicate definitions/seeds of `product_document`. The mapping index on `(client_id, name)` is non-unique, while runtime lookup uses `FirstOrDefaultAsync`; duplicate rows can therefore make selection ambiguous.

No Plumsail background jobs or webhook handlers were found. No unit or integration tests referencing Plumsail, either generation method, the Plumsail client, or the related routes were found in the current test sources.

## 6. Developer handover

### Review order

1. `DocumentGenerationService.cs` for both payload contracts and orchestration.
2. `PlumsailDocumentGenerator.cs` and `IPlumsailDocumentGenerator.cs` for the exact external contract.
3. `Program.cs`, `.env.example`, and `product_document` scripts for configuration behavior.
4. `NewSubmission.tsx`, `PolicySummaryPage.tsx`, and the two controllers for triggers and user-visible behavior.
5. `PolicyQuoteRepository.SubmitDoNotRenewAsync` for the important status-versus-document failure semantics.

### Access and local configuration

Obtain access to the intended Plumsail account/environment and the current process/user identifiers for all enabled templates. Confirm the authentication contract with the service owner. Create a local `Backend/.env` from `.env.example` without committing it. The built-in startup sync configures only client 1’s quote template; configure other template/tenant mappings through an approved deployment/database process until code supports them. Azure Blob configuration and PostgreSQL access are also required for a complete local end-to-end run.

### Contracts that must remain stable

- Treat `(client_id, product_document.name)` as the template-routing contract.
- Coordinate JSON token changes with the deployed Plumsail templates, especially array field names, numbered tokens, nonrenewal `Attribute1..65`, date format `MM-dd-yyyy`, and string-formatted currency/markers.
- Preserve tenant scoping on policy, mapping, document listing, and download queries.
- Preserve the quote package name/path behavior if UI or downstream processes depend on it.
- Do not change Do Not Renew semantics inadvertently: the policy status currently succeeds independently of document generation.
- Review Azure blob naming/storage dependencies before changing document types `QuoteProposalPackage` or `DoNotRenew`.

### Minimum regression testing

- Valid quote mapping with and without the optional UW mapping; verify JSON, polling, merge order, PDF retrieval, and `policy_document` metadata.
- Missing/placeholder mapping, start failure, poll error, timeout, malformed/non-PDF download, blob failure, and DB failure.
- Do Not Renew with each selection mode; confirm 65-attribute mapping, version increment, policy status behavior when generation fails, and authorization restrictions.
- Tenant isolation, duplicate-click/retry behavior, the frontend 120-second timeout recovery, and generated-document list/download access.
- Alternate configured base URL, including `Location` parsing; this should be fixed/tested before relying on a non-default environment.

Use an HTTP stub/fake Plumsail client and isolated blob/database test dependencies. Do not use real customer data or initiate real business document generation for routine tests.

## 7. Known gaps and risks

### Confirmed from the current codebase

- **Configuration is not ready in this checkout:** `Backend/.env` is absent, `.env.example` values are blank, and seeded IDs are rejected placeholders.
- **Authentication is absent:** no API credential or authorization header is configured. The expected Plumsail authentication/access model requires confirmation.
- **Nonrenewal mapping is not seeded or environment-synced.** The workflow cannot generate a notice until `NoticeOfPolicyNonrenewal` is configured per client.
- **UW payload mismatch:** the UW process receives `BuildQuoteProposalDecJson`; the code states that its actual schema has not been captured.
- **Limited startup sync:** only client 1’s quote template is updated; UW, nonrenewal, and additional tenants are excluded.
- **Base-URL inconsistency:** start-job parsing strips a hardcoded production URL rather than the configured base URL.
- **Incomplete HTTP validation:** start and download responses are not status-checked; downloaded content is not verified as PDF.
- **Inconsistent polling errors:** quote generation checks poll success, but nonrenewal generation ignores it.
- **Sensitive payload logging:** the full quote JSON, including contact/address data, is logged at Information level.
- **Do Not Renew hides document failure:** the result is ignored after the policy status is changed, so users may see success without a notice document.
- **Duplicate schema migration:** `013_product_document.sql` and `031_product_document.sql` contain the same table/seed logic.
- **Ambiguous mapping possible:** `(client_id, name)` is not unique, but code selects the first match.
- **No automated Plumsail coverage was found.** Several integration source files are marked `AI_GENERATED | HUMAN_VALIDATION_REQUIRED`.
- **No local template artifacts/version metadata were found.** Deployed-template changes cannot be reviewed from this repository alone.
- **Blob/DB write is not atomic:** a DB failure after upload can orphan the generated blob.

### Potential operational risks requiring confirmation/testing

- A frontend request can time out near the backend’s approximately 100-second poll window; the recovery lookup may select an unrelated latest generated document, and user retries may create duplicates.
- Plumsail throttling, transient failures, returned-link expiry, and retry requirements are not represented beyond fixed polling.
- Returned absolute file URLs are followed without host allow-list validation; confirm the trust boundary and URL-expiry behavior.
- Template edits can silently break merge fields because there is no schema validation or template-version pinning in InsureEdge.
- Quote JSON logging may conflict with production privacy/retention requirements; confirm log access, masking, and retention policy.
- The security posture of stored PDFs depends on the Azure configuration and download authorization; validate private access and tenant isolation end to end.

## Maintenance checklist

- Confirm the Plumsail environment, authentication model, process ownership, and current template versions.
- Keep real identifiers/secrets out of source control and documentation.
- Add stubbed contract tests before changing payload fields, URL handling, polling, or template mappings.
- Validate both generated PDFs and their database/blob references after changes.
- Monitor generation failures, timeouts, duplicate documents, and orphaned blobs without logging sensitive payloads.
