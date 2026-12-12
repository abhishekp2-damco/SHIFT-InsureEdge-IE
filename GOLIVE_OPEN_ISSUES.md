# Go-Live CRs (SOTP-219 … 381) — Open Issues

> **Status as of 12-Dec-2026.** Covers the Go-Live work packages built on `feature/sqlserver-migration`.
> No story is complete. Each needs the inputs in section 2, then QA.
> Companions: `QUOTES_POLICIES_OPEN_ISSUES.md`, `POLICY_SUMMARY_OPEN_ISSUES.md`.

| Work package | Stories | Branch | State |
|---|---|---|---|
| WP-0 Foundation | (shared: state documents, package builder, policy emails, daily jobs) | `feature/golive-wp0-foundation` | Merged |
| WP-1 Documents | SOTP-219, 228, 236, 244, 251, 259, 267, 280 (+ IN-2362) | `feature/golive-wp1-documents` | Merged |
| WP-2 Cancellation | SOTP-274, 286, 292, 300 (+ IN-2504) | `feature/golive-wp2-cancellation` | Merged |
| WP-3 Do Not Renew | SOTP-308, 316, 322, 330, 338 | `feature/golive-wp3-do-not-renew` | Merged |
| WP-4 Pending Cancellation | SOTP-345, 352, 360, 367, 374, 381 | `feature/golive-wp4-pending-cancellation` | Merged (12-Dec) |

In Jira, the active stories are in **Dev Ready**. The SOTP workflow has no "In Progress" status.

---

## 1. How the Go-Live pieces are configured (data, not code)

Most remaining work is loading data rows, so here is where each piece lives:

| What | Where | Notes |
|---|---|---|
| Plumsail template ids | `ProductDocument` (legacy table) | `PlumSailProcessId`, `PlumsailUserId` per template name |
| Fixed PDFs (Schedule of Insurers, SuperPerils) | `ProductDocument.BlobPath` | A row with a BlobPath and no Plumsail id is a fixed file. IN-2362 = change the BlobPath |
| Package contents and order | `DocumentPackagePart` (app DB, script 020) | Codes `QuoteProposalPackage`, `NewBusinessPolicyPackage`. Set `IsRequired = 0` to let a package build without a part |
| State documents | `StateDocument` (app DB, script 015) | One row per client, kind and state. Kinds: `MandatoryNotice` (fixed PDF, BlobPath), `CancelNonrenewNotice` (Plumsail Word, ProductDocumentName), `PendingCancelNotice` (WP-4) |
| Policy email texts | `PolicyEmailTemplate` (app DB, script 017) | Draft texts: `PolicyCancelled` (030), `PolicyNonRenewedByHB`, `PolicyNonRenewedByInsured` (040), `PendingCancellationTexas`, `PendingCancellationFiveStates`, `PendingCancellationOtherStates` (050) |
| Non-payment days per state | `StateCancellationDays` (app DB, script 050) | `NonPaymentDays` from the State Notice Timeline Schedule. **Empty**: a state without a row is skipped by the Pending Cancellation job |
| Uploaded Do Not Renew notices | `PolicyNoticeUpload` (app DB, script 040) | `EmailedOn` is set when the 60-day email went out |
| Files without blob storage | `STATIC_DOCUMENTS_PATH` folder | Same relative paths as the BlobPath; `/static-documents/` is git-ignored |

Example state notice row (once the Plumsail template exists as a `ProductDocument` row):

```sql
INSERT INTO dbo.StateDocument (ClientId, DocumentKind, StateAbbreviation, ProductDocumentName, FileName, IsActive)
VALUES (1, N'CancelNonrenewNotice', N'AL', N'AlabamaNoticeOfCancellationOrNonrenewal',
        N'Alabama Notice of Cancellation or Nonrenewal.docx', 1);
```

## 2. Inputs needed (blocking)

| # | Input | Needed for | From |
|---|---|---|---|
| 1 | **Forms Matrix** (`HB_Forms Matrix & Packages_Including Dynamic Mapping Requirements.xlsx`) | Checking every merge-field name (WP-1 Dec pages, WP-2/3 notice, WP-4 notice) | SharePoint |
| 2 | **Plumsail process ids** for the new templates: 70-page QP Dec and Declarations Page (if new processes), PA Specific Modification, each state's Notice of Cancellation or Nonrenewal, WP-4 Pending Cancellation notices | WP-1, WP-2, WP-3, WP-4 | Plumsail account |
| 3 | **46 state Mandatory Notice PDFs** (none for AK, HI, LA, PA) and their `StateDocument` rows | SOTP-267 | SharePoint |
| 4 | **Blob uploads**: Schedule of Insurers (with writing company, IN-2362), SuperPerils Insuring Agreement (471 pages), Homeowner's SuperPerils Policy Form, state PDFs | WP-1 | Azure storage |
| 5 | **Azure Blob storage settings** for QA/production | All uploads and fixed files | DevOps |
| 6 | **SMTP settings** and a test mailbox for `POLICY_EMAIL_MODE=Redirect` | WP-2/3/4 emails | DevOps |
| 7 | **Approved email texts** (6 Word files) | SOTP-300, 308, 330, 352, 374, 381 | SharePoint |
| 8 | **State Notice Timeline Schedule** (non-payment days per state) | SOTP-360 | SharePoint |
| 9 | **IN-2504 fix** (Alabama notice mapping) from OutSystems, so we copy the corrected mapping | WP-2/3 notice | OutSystems team |
| 10 | **SOTP copy of IN-2362** (Schedule of Insurers Part 2) | Tracking | Jira |
| 11 | Recent **OutSystems exports** (the ones in `Input/` are from 22-Oct-2026, before these changes) | Porting logic and field names | OutSystems team |

## 3. Open items per work package

### WP-1 Documents
- **Specific Modification template outputs Word.** The merge fails with a message naming it. Its Plumsail process must output PDF.
- **Confirm `QuoteDecPageNew` is the 70-page Go-Live Quote Proposal Dec** (SOTP-219).
- **Declarations Page and PA Specific Modification reuse the Quote Proposal Dec JSON** (with the policy number for the Declarations Page). Check against the Forms Matrix.
- **Required fixed PDFs** (Schedule of Insurers, SuperPerils) fail the package with "Static file missing" until uploaded.
- **Not run end to end:** live Plumsail generation was not tried, because it would send copied customer data.
- Old `POST /submissions/{id}/share-quote` and `buildQuoteDocumentHtml` in `NewSubmission.tsx` are now unused; remove once the parallel branches are merged.

### WP-2 Cancellation
- **Notice field names are guesses** from the IN-2504 section list (A, B, C, D, I, J). Match them to the Plumsail template.
- **'X' marks always set** for Electronic delivery, Mortgagee/Loss Payee, Scheduled Lenders and Loss Payees (as IN-2504 describes). Confirm whether they depend on the policy having lenders.
- **Email text is a draft** (`030_cancellation_email_template.sql`). Replace it with the approved wording.
- **No state notice rows yet**, so Download Cancel Notice says "has not been set up yet".
- **Not run end to end:** a real cancellation with emails (local data is a copy of customer data).
- SOTP-286 needed no change: the new app never generated the old Notice of Cancellation.

### WP-3 Do Not Renew
- **Built:** the simple Do Not Renew screen (download / upload notice; Submit needs the upload), the old Notice of Policy Nonrenewal no longer generated (SOTP-316), the daily job `DONOTRENEWNOTICE` (60 days before expiry, To insured + broker, CC additional parties), and the producer renewal-delete trigger (generated notice with "Client Request", saved on the policy and emailed).
- **Same notice gaps as WP-2:** field names unconfirmed, no state rows, draft email texts (`040_do_not_renew_notices.sql`).
- **The daily job is off** until `JOBS__DONOTRENEWNOTICE__ENABLED=true`. A Do Not Renew set less than 60 days before expiry is emailed on the next run. With `POLICY_EMAIL_MODE=Off` nothing is marked as sent, so the email goes out once emails are switched on.
- **Producer delete does not change the policy status.** The stories ask only for the notice and email. Check whether the auto-renewal job then creates a new renewal quote for the same policy, and whether the policy should become Do Not Renew.
- **The trigger runs only for producer logins** (`producer_id` claim). An HB user deleting a renewal quote sends nothing. Confirm this is intended.
- The old "notice-of-nonrenewal-info" endpoint and `GenerateNoticeOfNonRenewalAsync` are now unused; remove once the parallel branches are merged.
- **Not run end to end:** producer delete with Plumsail and email; the job with a due policy.

### WP-4 Pending Cancellation
- **Built:**
  - daily job `PENDINGCANCELLATION` (SOTP-345, 03:00 Eastern): generates the state notice PDF with the SOTP-360 fields, saves it on the policy, sets Status = Pending Cancellation, and sends the email for the risk state (SOTP-352 / 374 / 381);
  - daily job `PENDINGCANCELREINSTATE` (SOTP-367): sets the policy back to Active when it is paid up;
  - the new status, its label and colour on the screens;
  - Cancel is allowed on a Pending Cancellation policy.
- **Which policies the job picks (confirm):**
  - Policy is Active (POLICY rows).
  - `PolicyPremium.ResponsibleParty = INSURED` and `PaymentFrequency = MONTHLY`.
  - An installment (`PolicyPaymentTransaction`) is due yesterday and unpaid, with `TransactionStatus` = PENDING **or FAILED**. The story says "Pending"; FAILED is included because a failed collection is the scenario the story describes.
- **Only "due date + 1 day" counts.** If the job is off or fails on that day, it does not pick up those policies later. Say if missed days should be caught up.
- **Stored status value is `PENDINGCANCELLATION`** (shown as "Pending Cancellation"). OutSystems data has no such value yet. Confirm the value OutSystems will use, so both apps agree.
- **What "paid up" means for SOTP-367:** no installment due before today is still unpaid (PENDING/FAILED). Then the status goes back to Active.
- **DaysInForceAtCan formula:** Jira lost the operator between "Current System Date - Policy Effective Date" and "Number of Cancellation Days". Built as DaysInForce **+** non-payment days. Note that the CancelDate adds a further day.
- **Section C fields:**
  - The notice's "Effective Date" is the CancelDate.
  - Requested By is "COMPANY".
  - Reason is "Non-payment of premium" (marks ReasonNonPayment).
  - Extra fields `InstallmentDueDate` and `AmountDue` are sent too.

  All of these need checking against the Forms Matrix.
- **Nothing runs until data exists:**
  - `StateCancellationDays` rows (input 8);
  - `StateDocument` rows of kind `PendingCancelNotice` with their Plumsail templates (input 2);
  - the approved email texts (input 7).

  Until then the job skips each policy and logs why. A skipped policy keeps its status.
- **Other actions stay Active-only:** Endorse, Cancel/Rewrite and Do Not Renew on a Pending Cancellation policy. Confirm.
- **Emails go To insured + broker, CC additional named insureds / organisations** (same as WP-3). The stories mention only insured and broker.
- **Not run end to end:** no local installment was due yesterday, and the notice would send copied customer data to Plumsail. The reinstate rule was checked on two local policies (paid one → Active, late one stayed) and the rows were restored.

## 4. Deploy steps (QA / production)

1. Run the app DB scripts in order: `015`, `016`, `017` (WP-0), `020` (WP-1), `030` (WP-2), `040` (WP-3), `050` (WP-4). All are re-runnable and change only the app DB.
2. Settings (see `Backend/.env.example`):
   - `POLICY_EMAIL_MODE` — `Off` (default), `Redirect` with `POLICY_EMAIL_REDIRECT_TO` for QA, `Live` only in production.
   - `STATIC_DOCUMENTS_PATH` — only where blob storage is not available.
   - `JOBS__<NAME>__ENABLED`, `__TIME`, `__TIMEZONE` — daily jobs are off unless enabled.
   - `CORS_ORIGINS` — if the frontend runs on another origin.
3. Load the data rows from section 1 as the inputs in section 2 arrive.

## 5. Pre-existing issues seen along the way

- ~~`AdminController` is `[AllowAnonymous]`~~ — fixed on `fix/sqlserver-migration-cleanup`: it now needs Edit rights on User Groups (like `JobsController`) and only finds policies on the caller's client.
- One policy number has many policy rows. The Client Documents list (`/submissions/{id}/documents`) is keyed by the row's quote number, so a document saved on one row does not show on another row of the same policy.

## 6. Found in the SQL Server clean-up (12-Dec-2026, `fix/sqlserver-migration-cleanup`)

- **First run on a real SQL Server:** the local setup, login, 60+ GET endpoints and the billing search work on SQL Server 2022. The write flows (bind, endorse, cancel, renew, payments) and `copy-server-data.ps1` with server data were not run. See `database/mssql-mirror/README.md`.
- **Canada is not in the SQL Server data.** The PostgreSQL script `048_canada_reference` added Canada and its provinces (UM-12). On SQL Server, `Country`/`State` are legacy OutSystems tables copied from the server. Check whether the server has Canada before adding rows.
- **`PolicyTransactionType` (incl. `Bound`) and the other app lookup tables are only seeded by the local dev data (`009`).** A QA/production app database needs them loaded, or Bind fails.
- **Group import has no API endpoint.** The Import button on User Groups posts to `/api/groups/import`, which does not exist. It used to close as if it worked; it now shows the error.
