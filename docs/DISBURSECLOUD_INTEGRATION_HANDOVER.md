# DisburseCloud Integration – Technical Handover

## 1. Integration overview

DisburseCloud is used by InsureEdge to onboard intermediaries (agencies/brokerages) with the payment vendor and to disburse their policy commissions. It belongs to **Distribution Management / intermediary commission processing**, not Claims. No claim, claimant, or claim-payment data is used by this integration.

There are two related flows:

1. **Intermediary onboarding:** creating an intermediary with `commission_disburse_email` sends that address a DisburseCloud registration link. Email failure is logged and does not roll back intermediary creation.
2. **Monthly commission payout:** a hosted background service runs at 03:00 UTC on the last calendar day of each month. It also replays the most recent scheduled period on API startup. For each eligible intermediary it groups that month's pending commission rows, creates one DisburseCloud payee/disbursement, stores the vendor references, and synchronizes outstanding statuses before each scheduled run.

**Current status:** **implemented and unit-tested, but operationally unconfirmed/partial**. The API client, monthly job, status synchronization, cancellation client method, database tracking, and onboarding email are present. However, the repository contains blank credentials, several source files are marked `HUMAN_VALIDATION_REQUIRED`, the agency `payee_type_id` is explicitly unconfirmed, and no live or integration-test evidence was found. With the checked-in example configuration alone, vendor authentication and registration-email delivery are inactive.

## 2. Data handled

The payout job creates one payee per eligible intermediary and sends the sum of all qualifying `commission_payment_transaction.commission_amount_due` rows for the selected month. A single generated disbursement UUID and payee UUID are written to every commission row included in that batch.

| Field/data | Purpose | Source | Sent/stored |
| --- | --- | --- | --- |
| `disbursement_uuid` | Stable batch/idempotency reference | Generated `Guid` | Sent to DisburseCloud; stored in `commission_payment_transaction.customer_reference_id` |
| `payee_uuid` | Vendor payee reference for the batch | Generated `Guid` | Sent; stored in `commission_payment_transaction.payee_reference_id` |
| Payee amount | Total commission payout | Sum of `commission_payment_transaction.commission_amount_due` for the month | Sent as `payees[].amount`; component rows remain stored individually |
| Payee type | Identifies the intermediary/agency | Hard-coded `3` | Sent as `payees[].payee_type_id`; vendor meaning is not confirmed |
| Email | Registration and payment-delivery address | `intermediary.commission_disburse_email` | Sent as `payees[].email`; used as registration-email recipient |
| Name/business | Payee identity | Primary `intermediary_contact.name`; `intermediary.intermediary_name` | Split into `first_name`/`last_name`; sent as `business_name` and `mail_to_name` |
| Address | Payee mailing address | `intermediary_address.address_line1`, `address_line2`, `city`, `state`, `zip_code`, `country` | Sent in the payee object |
| Phone | Required payee contact | Primary `intermediary_contact.telephone_number` | Normalized to ten digits and sent as `phone` |
| Delivery/payment options | Vendor delivery behavior | Constants in the job | Email enabled; SMS/direct disbursement disabled; `allowed_payment_method_ids = [1]`; notify payee enabled |
| Registration identity | Creates the vendor registration link | Email, literal `Agency`, hyphen-stripped `intermediary.federal_tax_id`, intermediary name | URL-encoded into the email link's `encodedValue`; not persisted separately |
| Access token | Authorizes vendor API requests | DisburseCloud authentication response | Held only in the scoped client instance's memory with calculated expiry |
| Vendor transaction ID | Disbursement record identifier returned by vendor | Create response `id` | `commission_payment_transaction.transaction_id` |
| Vendor status | Tracks create/payment/cancellation state | First create-response payee status or status GET response | `transaction_status` and `response_code`; `is_paid = true` only for normalized `SUCCESS` |
| Payment/cancellation date | Local lifecycle date | Status synchronization/cancel operation | `transaction_payment_date` on `SUCCESS`; `cancelled_on` on `CANCELED`/`CANCELLED` |
| Raw vendor response | Diagnostics/audit payload | Create, status, or cancel response body | Truncated to 2,000 characters in `commission_payment_transaction.response_json` |
| Policy/commission link | Relates payout to the producing policy/intermediary | `policy_commission`, `policy`, `commission_payment_transaction` | Used for eligibility/grouping; policy number is selected by the job but is not sent |

Important tables:

- `intermediary`: `id`, `client_id`, `status`, `intermediary_name`, `federal_tax_id`, `commission_disburse_email`.
- `intermediary_contact`: primary contact `name`, `telephone_number`, `email`, `is_primary`.
- `intermediary_address`: `address_line1`, `address_line2`, `city`, `state`, `zip_code`, `country`.
- `policy_commission`: connects a policy and intermediary and owns the commission transactions.
- `commission_payment_transaction`: payout amount, due period, processing state, vendor references, response, paid/cancelled state, and audit timestamps.
- `policy`: only active policies are eligible; `policy_number` is read but not transmitted.

## 3. URLs, credentials, and configuration

### Vendor endpoints

All payout API endpoints use `DISBURSECLOUD_BASE_URL`. Only sandbox URLs are present in the repository; testing/staging/production URLs were not found in the current codebase – confirmation required.

| Method | Endpoint | Purpose | Authentication |
| --- | --- | --- | --- |
| `POST` | `{DISBURSECLOUD_BASE_URL}/api/v1/companies/authenticate` | Obtain access token | HTTP Basic using configured username/password |
| `POST` | `{DISBURSECLOUD_BASE_URL}/api/v1/disbursements/create` | Create a disbursement | Bearer token; optional `CompanyApiKey` header |
| `GET` | `{DISBURSECLOUD_BASE_URL}/api/v1/disbursements/{disbursementUuid}/payees/{payeeUuid}` | Read payee/payment status | Bearer token; optional `CompanyApiKey` header |
| `POST` | `{DISBURSECLOUD_BASE_URL}/api/v1/disbursements/{disbursementUuid}/payees/{payeeUuid}/cancel` | Cancel the payee disbursement | Bearer token; optional `CompanyApiKey` header |

Authentication returns `access_token`, `token_type`, and `expires_in`. The implementation always sends the resulting token as `Authorization: Bearer <redacted>`, caches it in memory, and considers it expired 60 seconds early. There is no refresh-token flow; it re-authenticates when the cached token expires. There is no automatic retry on `401`.

The onboarding link defaults to `https://sandbox.disbursecloud.com/Vendors/RegisterVendor` and is emailed as a browser link with redacted `companySecretKey` and URL-encoded `encodedValue` query parameters. No webhook or callback endpoint was found; status is pulled by the monthly/startup synchronization job.

| Setting | Purpose | Required? | Where configured/read |
| --- | --- | --- | --- |
| `DISBURSECLOUD_BASE_URL` | Root URL for authentication and payout APIs; default is `https://sandbox.services.disbursecloud.com` | Yes outside the default sandbox | `Backend/.env`; read by `DisburseCloudClient` |
| `DISBURSECLOUD_USERNAME` | Basic-auth username (test code labels it as company TIN) | Yes | `Backend/.env`; read by `DisburseCloudClient` |
| `DISBURSECLOUD_PASSWORD` | Basic-auth password/API credential (`<redacted>`) | Yes | `Backend/.env`; read by `DisburseCloudClient` |
| `DISBURSECLOUD_COMPANY_API_KEY` | Optional `CompanyApiKey` header on authenticated API calls (`<redacted>`) | Vendor confirmation required | `Backend/.env`; read by `DisburseCloudClient` |
| `DISBURSEMENT_BASE_URL` | Intermediary registration-page URL; sandbox example is `https://sandbox.disbursecloud.com/Vendors/RegisterVendor` | Yes for onboarding email | `Backend/.env`; read by `IntermediaryService.SendDisburseCloudRegistrationEmailAsync` |
| `DISBURSEMENT_COMPANY_SECRET_KEY` | Registration-link query secret (`<redacted>`) | Yes for onboarding email | `Backend/.env`; read by `IntermediaryService.SendDisburseCloudRegistrationEmailAsync` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`/`SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL`/`SMTP_FROM_ADDRESS`, `SMTP_FROM_NAME` | Delivers the registration email | Yes for onboarding email delivery | `Backend/.env`; read by `SmtpEmailService` |

The example keys and sandbox URLs are documented in `Backend/.env.example`. Actual credentials, the production service URL, production registration URL, whether `CompanyApiKey` is mandatory, and the correct agency payee/payment-method codes must be obtained from the DisburseCloud team.

## 4. Technical flow

1. Distribution Management captures an intermediary, primary contact, address, tax ID, and commission-disbursement email through authenticated `/api/distribution` routes.
2. On initial intermediary creation, InsureEdge builds a registration link and sends it by SMTP. Updating the intermediary does not resend the invite.
3. Policy creation/update builds `PENDING` commission installments. At startup and at 03:00 UTC on each month's final day, the hosted service first synchronizes outstanding vendor statuses and then processes the scheduled month.
4. The job selects active intermediaries with a primary contact and disbursement email, then selects unpaid `PENDING` commission rows for active policies whose due date falls in that month.
5. Before calling the vendor, the job atomically changes every selected row to `PROCESSING` and stores generated UUIDs. If the entire batch cannot be claimed, the database transaction is rolled back to prevent duplicate submission.
6. The client authenticates, validates required payee fields locally, and posts the create request. A successful HTTP response must also contain a disbursement UUID and at least one payee.
7. Create success stores the first payee status (or `CREATED`), response ID, UUIDs, and raw response. It does **not** mark the commission paid. Later status synchronization marks it paid only when normalized status is exactly `SUCCESS`.
8. Known create failure becomes `CREATE_FAILED`; an exception with an unknown vendor outcome becomes `REVIEW_REQUIRED` and is not automatically retried. Status-query failures are logged and leave existing state unchanged.

```mermaid
sequenceDiagram
    participant UI as Distribution UI
    participant API as InsureEdge API
    participant DB as PostgreSQL
    participant Job as Monthly hosted job
    participant DC as DisburseCloud
    participant Mail as SMTP

    UI->>API: POST /api/distribution/intermediaries
    API->>DB: Save intermediary/contact/address
    API->>Mail: Send registration link
    Job->>DB: Read outstanding refs and PENDING monthly commissions
    Job->>DC: POST /api/v1/companies/authenticate (Basic)
    DC-->>Job: access_token, expires_in
    Job->>DB: Claim rows as PROCESSING; store generated UUIDs
    Job->>DC: POST /api/v1/disbursements/create (Bearer)
    DC-->>Job: Disbursement/payee references and status
    Job->>DB: Store response and CREATED/vendor status
    Job->>DC: GET disbursement/payee status on later run
    DC-->>Job: Payee status
    Job->>DB: Update status; mark paid only on SUCCESS
```

## 5. Important code and database references

### Frontend

- `Frontend/src/pages/DistributionManagement/AddIntermediaryPage.tsx` – captures commission-disbursement business/email details, contact, and address.
- `Frontend/src/pages/DistributionManagement/ReviewSubmitPage.tsx` – submits the final intermediary create request; this creation triggers the registration email.
- `Frontend/src/pages/DistributionManagement/ViewIntermediaryPage.tsx` – displays and edits `commission_disburse_email`; updates do not trigger another invitation.
- `Frontend/src/api/distribution.ts` – calls `POST/GET/PUT /api/distribution/intermediaries` plus contact/address routes. There is no frontend page for payout execution, status, or cancellation.

### Backend

- `Backend/src/InsureEdge.API/Controllers/DistributionController.cs` – authenticated intermediary routes; `CreateIntermediary` persists the record and invokes the registration email.
- `Backend/src/InsureEdge.Infrastructure/Services/IntermediaryService.cs` – `SendDisburseCloudRegistrationEmailAsync` constructs the registration URL.
- `Backend/src/InsureEdge.Infrastructure/Email/SmtpEmailService.cs` and `Backend/src/InsureEdge.Infrastructure/Email/Templates/DisburseCloudRegistration.html` – render and send the invite.
- `Backend/src/InsureEdge.Application/Interfaces/IDisburseCloudClient.cs` – vendor DTOs and client contract.
- `Backend/src/InsureEdge.Infrastructure/Services/DisburseCloudClient.cs` – authentication, validation, create, status, and cancel HTTP calls.
- `Backend/src/InsureEdge.Infrastructure/BackgroundJobs/IntermediaryCommissionDisburseTimerJob.cs` – `ExecuteAsync`, `SynchronizeStatusesAsync`, and currently unexposed `CancelDisbursementAsync`; contains eligibility, request mapping, duplicate prevention, and status persistence.
- `Backend/src/InsureEdge.Infrastructure/BackgroundJobs/IntermediaryCommissionDisburseHostedService.cs` – startup replay and last-day/03:00 UTC scheduling with an in-process overlap lock.
- `Backend/src/InsureEdge.Infrastructure/Repositories/SubmissionRepository.cs` – creates/recreates `PENDING` commission installments.
- `Backend/src/InsureEdge.Infrastructure/Repositories/PolicyQuoteRepository.cs` – cancels pending commission rows during policy cancellation and may create cancellation commission adjustments.
- `Backend/src/InsureEdge.API/Program.cs` – named 60-second HTTP client, scoped client/job registrations, and hosted-service registration.
- `Backend/src/InsureEdge.Infrastructure/Data/InsureEdgeDbContext.cs` – EF mappings for intermediary and commission tables.

### Database

- `Backend/db/010_quotes_policies_schema.sql` – `intermediary`, `policy_commission`, and `commission_payment_transaction` base schema.
- `Backend/db/042_intermediary_disbursement.sql` – original intermediary contact/address support for the ported flow.
- `Backend/db/046_distribution_detail_tables.sql` – current `intermediary_address` table used by the job and updated contact mappings.
- `Backend/db/051_disbursecloud_completion.sql` – adds `payee_reference_id` and the composite reference index.
- `Backend/src/InsureEdge.Domain/Entities/CommissionPaymentTransaction.cs`, `PolicyCommission.cs`, `Intermediary.cs`, `IntermediaryContact.cs`, and `IntermediaryAddress.cs` – relevant domain models.

### Tests

- `Backend/tests/InsureEdge.UnitTests/DisburseCloudClientTests.cs` – Basic/Bearer auth, token reuse/expiry, validation, HTTP failures, status GET, and cancellation path.
- `Backend/tests/InsureEdge.UnitTests/IntermediaryCommissionDisburseTimerJobTests.cs` – atomic batch-claim/duplicate-prevention behavior.
- `Backend/tests/InsureEdge.UnitTests/IntermediaryCommissionDisburseHostedServiceTests.cs` – last-day schedule, startup replay, and overlap prevention.

No webhook tests, database-backed job integration tests, frontend DisburseCloud-specific tests, or live sandbox tests were found.

## 6. Developer handover

Review these first, in order: `IntermediaryCommissionDisburseTimerJob.cs`, `DisburseCloudClient.cs`, `IDisburseCloudClient.cs`, `IntermediaryCommissionDisburseHostedService.cs`, then the SQL scripts `010`, `046`, and `051`.

Development requires sandbox credentials and API documentation from DisburseCloud, SMTP access for onboarding, and a PostgreSQL database containing all three schema scripts. Never put real credentials in `.env.example`, logs, tests, or this document.

Do not break these invariants:

- Vendor references are assigned and committed before the external create call.
- Only a complete `PENDING -> PROCESSING` batch claim may call the vendor.
- Create acknowledgement is not proof of payment; only synchronized `SUCCESS` sets `is_paid` and `transaction_payment_date`.
- `disbursement_uuid`/`payee_uuid` identify all component commission rows in one intermediary batch.
- Unknown network outcomes remain `REVIEW_REQUIRED`; blind automatic retries could create duplicate disbursements.
- Client/tenant and intermediary boundaries in the commission-selection SQL must remain intact.

After changes, test local request validation and JSON contracts, authentication/token expiry, all HTTP failure paths, atomic duplicate prevention, startup/month-end scheduling, status normalization, cancellation behavior, registration-link/email behavior, and a database-backed multi-tenant batch. A controlled sandbox test should verify create, status progression, and cancel without real funds before production use.

Claims is not coupled to this integration. The primary blast radius is Distribution, policy binding/commission schedule generation, policy cancellation, intermediary onboarding, and monthly financial processing.

## 7. Known gaps and risks

### Confirmed gaps/issues

- Real credentials are absent from the repository, and only sandbox URLs are documented. Production URLs/credentials: **Not found in the current codebase – confirmation required**.
- `payee_type_id = 3` is explicitly marked unconfirmed in code; the correct DisburseCloud code for Agency must be confirmed.
- `allowed_payment_method_ids = [1]` is hard-coded; its intended vendor meaning is not documented in the codebase – confirmation required.
- Registration `encodedValue` is URL-encoded but not encrypted, and the company secret is placed in the query string. This is explicitly noted as skipped in code and should be reviewed with the vendor/security team.
- Cancellation is implemented in the client/job class but has no controller, UI, scheduler, or other production caller. Policy cancellation only changes local rows still in `PENDING`; it does not cancel an already submitted DisburseCloud disbursement.
- Status synchronization runs only during startup replay and the monthly scheduled execution; there is no webhook or frequent polling service.
- The frontend sends `commission_disburse_business_name`, but the backend request/model does not persist or use it; the payout uses `intermediary.intermediary_name`.
- `SubmissionRepository` deletes and recreates every unpaid commission transaction when regenerating a commission schedule, without excluding `PROCESSING`, submitted, or `REVIEW_REQUIRED` rows. This can remove local tracking for an in-flight vendor disbursement if that path is invoked after submission.
- Raw create/status/cancel responses, which may contain payee PII, are stored in `response_json` without redaction (truncated to 2,000 characters).
- Source files carry `AI_GENERATED | HUMAN_VALIDATION_REQUIRED`, and no live end-to-end evidence was found.

### Potential risks requiring confirmation

- Only normalized status `SUCCESS` marks a commission paid. Confirm the complete vendor status vocabulary and terminal-state mapping; any alternative paid status would remain unpaid locally.
- The in-process overlap lock prevents duplication only inside one API process. Database row claiming protects a commission batch across instances, but deployment concurrency and vendor idempotency for the supplied UUID should still be verified.
- The client logs raw create-response JSON when a structurally invalid 2xx response is returned, which could place payee PII in application logs.
