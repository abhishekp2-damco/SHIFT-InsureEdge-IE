# Local SQL Server: legacy mirrors + app database

Branch `feature/sqlserver-migration`. The app runs on local SQL Server instead of PostgreSQL, using three databases:

| Database | What it is | Who changes it |
|---|---|---|
| `InsureEdge_DEV` | Exact structural copy of the legacy OutSystems database (93 tables, 7 views, 1 procedure) | Nobody — never alter it |
| `InsureEdge_System_DEV` | Exact copy of the legacy system database (26 tables, 1 view) | Nobody — never alter it |
| `InsureEdge_App_DEV` | The app's database: a synonym for every legacy table/view, 41 app-only tables, 45 `<Table>_App` companion tables | The app and `mssql-app/*.sql` |

The API connects only to `InsureEdge_App_DEV`. Synonyms make the legacy tables appear there under their own names,
so one EF context reads and writes the real legacy tables.

## How the code maps onto the legacy schema

- `Backend/.../Data/LegacyModelMapping.g.cs` (generated) maps every entity:
  - **legacy entities** (72) → the legacy table, property by property (including legacy misspellings such as `Earhquake`);
    properties the legacy table lacks go to a 1:1 companion table `<Table>_App` (EF `SplitToTable`);
  - **app entities** (41) → tables in `InsureEdge_App_DEV`.
- `LegacyConverters.cs` converts where legacy types differ (numbers/dates stored as text, `Yes`/`No` flags, `ACTIVE`/`INACTIVE`).
- `LegacyRequiredDefaultsInterceptor.cs` fills legacy NOT NULL columns the app does not set (e.g. `User.UserCode`).
- Full per-entity detail: `mapping-report.md`.

**Rule:** a legacy row needs its companion row, or EF will not see it (the split uses an inner join).
Rows created by the app get one automatically; for rows created any other way run `mssql-app/003_sync_companions.sql`
(and `mssql-app/012_client_rights.sql` for `ScreenPermissions`).

**Client Rights (SOTP-146).** A Client Right is a `ScreenPermissions` row with no group **and** no intermediary or
adjuster: OutSystems keeps intermediary/adjuster rights in the same table with no group (`AdjusterId` 0 = none).
`InsureEdgeDbContext.ClientScreenPermissions` applies that filter. `UpdatedBy`/`UpdatedOn` live in
`ScreenPermissions_App` (012). The LOB / sub-product master with `DisplayOrder` is 013.

## Set up

Needs a local SQL Server 2022 and the SqlPackage tool (`dotnet tool install -g microsoft.sqlpackage`).

1. Get a SQL Server:
   - **native install** of SQL Server 2022 (Express or Developer): set `LOCAL_SQL_SERVER=.\SQLEXPRESS` (or `localhost`)
     in `.env.mssql`, or
   - **Docker** (needs CPU virtualisation + WSL 2): `docker compose --env-file .env.mssql up -d` in this folder.
2. `copy .env.mssql.example .env.mssql` and fill in your **own** local SQL login and the legacy server's read-only
   password (the file is git-ignored).
3. `powershell -File setup-local-sqlserver.ps1` — publishes both mirrors, builds `InsureEdge_App_DEV`, loads the
   reference data from the legacy server and the **shared test data** (below), then runs `verify-mirror.ps1`
   (must report 0 differences).
4. Point the API at it in `Backend/.env`:
   `DATABASE_URL=Server=.\SQLEXPRESS;Database=InsureEdge_App_DEV;User ID=<your login>;Password=<yours>;TrustServerCertificate=True`

The legacy server is only ever **read** (structure check and reference data). Its reference data is not committed.

## Shared test data and test logins

`mssql-app/009_dev_test_data.sql` holds the team's development data: users and groups, the client company,
intermediary and producers, policies (issued, endorsed, bound, cancelled), a renewal quote, a claim with its task,
letter, payee, loss exposure and approved worksheet, a letter template and a report definition. Setup loads it with
the original Ids, so everyone has the same records.

Test logins (passwords are only stored as hashes; get them from the team, not from git):

| Login | Role |
|---|---|
| `admin@insureedge.local` | Administrators group — all 63 screens |
| `clara.claims@insureedge.local` | Claims Team group — claims module and dashboard |
| `paula.producer@insureedge.local` | Producer (Producers group) |

**To share new test data:** create it locally through the app, then run
`powershell -File database/tools/export-dev-data.ps1` (with `LOCAL_SQL_*` set) and commit the regenerated
`009_dev_test_data.sql`. Re-running setup on an existing database only adds missing rows; to get exactly the shared
data, drop the three databases first.

## Working on a full copy of the server's data

`copy-server-data.ps1` replaces the local rows with **all** rows from the OutSystems DEV server (about 500 MB, about
2 minutes). The server is only read. Re-run it whenever you want fresh data.

```powershell
$env:LOCAL_SQL_SERVER = '.\SQLEXPRESS'; $env:LOCAL_SQL_INTEGRATED = '1'
$env:LEGACY_SQL_PASSWORD = '...'; $env:SEED_ADMIN_PASSWORD = '...'
$env:SEED_CLIENT_ID = '1'          # server client the admin and test logins belong to (default 1)
powershell -File database/mssql-mirror/copy-server-data.ps1
```

What it does:
1. Empties every table of both mirrors and bulk-copies the server's rows with the same Ids. Foreign keys are switched
   off during the copy and restored as they were, so `verify-mirror.ps1` still reports 0 differences.
2. Empties the app database's companion rows and business tables (submissions, temp claim rows, generated reports…),
   because they pointed at the old local Ids. Lookup and catalogue tables are kept.
3. Rebuilds: report and product catalogues, companion rows (003) with `ClientId` taken from the parent policy, claim
   or intermediary (010), `admin@insureedge.local` on the chosen client, the new app's screens and the
   Administrators/Producers groups (006), and `paula.producer@insureedge.local` linked to the producer with the most
   policies (011), the `ScreenPermissions_App` companion rows for Client Rights (012) and the LOB / sub-product
   master (013).

The shared test data (009) and its logins are replaced; only the admin and the producer login exist afterwards.
Only these local rows differ from the server: 63 screens, 12 modules, 2 groups, 2 users and their rights rows.

**OutSystems values.** Server rows use OutSystems values (`POLICIESINDIVIDUAL`, `ACTIVE`, `NONRENEWED`, `CORPORATION`
…), and rows the new app writes use its own (`POLICY`, `Active`, `DONOTRENEW`, `Business`). The data stays exactly as
it is: the API reads both. EF value converters turn OutSystems values into the app's values when rows are read, and
SQL filters use the code lists in `LegacyValues` (`InsureEdge.Application/Services/LegacyValues.cs`). Business
insureds are every account type other than individual.

## After changing an entity or the DbContext

Run `database/tools/regenerate.ps1`. It regenerates `LegacyModelMapping.g.cs`, `mapping-report.md` and the
`mssql-app/*.sql` scripts, and fails if the SQL Server model is invalid. Overrides (which legacy table an entity uses,
legacy misspellings, converters, columns with a different meaning) live at the top of `tools/map-model.ps1`.

Tables that need more than the EF model can say (default values, CHECK constraints, seed rows) also get their own
numbered `mssql-app` script. The generated `002_app_schema.sql` creates the table first; the own script adds the
rest, guarded, so either order gives the same result (see `015`–`017`).

## Script numbers for parallel work

To keep parallel branches from both creating script `0NN`, each Go-Live work package has its own range in
`database/mssql-app` (add every new script to `copy-server-data.ps1` and `setup-local-sqlserver.ps1` too):

| Range | Work package |
|---|---|
| 015–019 | WP-0 Go-Live foundation (015 state documents, 016 document package parts, 017 policy email templates) |
| 020–029 | WP-1 Documents (quote and policy packages) |
| 030–039 | WP-2 Cancellation |
| 040–049 | WP-3 Do Not Renew |
| 050–059 | WP-4 Pending Cancellation |

Running several sessions at once (one git worktree each): give each its own API and Vite port, e.g.
`dotnet run --urls http://localhost:5002` and `VITE_API_PROXY=http://localhost:5002 npm run dev -- --port 3002`.
CORS already allows `localhost:3000`–`3004` (override with `CORS_ORIGINS`). All sessions share the same local
databases, so apply each other's new scripts before testing.

## Conversion status (module by module)

All code builds and the unit tests pass. On 12-Dec-2026 the setup (`setup-local-sqlserver.ps1`, without the steps that read
the legacy server) was run on SQL Server 2022 in Docker, the API started against it, and 60+ GET endpoints, login,
the billing search and the admin endpoint were checked: no SQL errors. Not yet run: `copy-server-data.ps1` with the real
server data, `align-mirror.ps1`/`verify-mirror.ps1`, and the write flows (bind, endorse, cancel, renew, payments).

| Area | Status |
|---|---|
| Infrastructure (provider, generated mapping, converters, interceptor, sequences, scripts) | Converted |
| Auth / Users (`AuthController`, `UsersController`, `ReferenceController`, `UserRepository`) | Converted |
| Helpers: advisory locks, `nextval`, unique/undefined-table errors, producer ID reservation, `State` lookups | Converted (`SqlServerDb.cs`) |
| Claims (`ClaimsDashboardController`, `ClaimRepository` loss exposures → `ClaimLossExposure`) | Converted |
| Commission disbursement timer job | Converted |
| Report Management catalogue (startup seed) | Converted (`Backend/src/InsureEdge.API/Database/005_report_catalog_seed.sql`) |
| Everything else | Uses EF LINQ only, so it follows the generated mapping |
| PostGIS rater lookup (`RaterFunctions`, `RpsRaster`) | Stays on PostgreSQL by design |
| Opt-in PostgreSQL integration tests (`DashboardPostgresIntegrationTests`, `ProducerReservationApiTests`, `ClaimRegistrationIntegrationTests`) | No longer in the repository; only the unit tests remain |

### PostgreSQL deploy scripts 045–049 on SQL Server
The older open-issues files say these PostgreSQL scripts must run at deploy (now in `docs/archive/postgresql/db`).
On SQL Server:

| Script | What it did | SQL Server |
|---|---|---|
| `045_client_secondary_contacts` | `ClientContact.SortOrder`, `ClientOfficeContact` table, `ClientAddress.IsSameAsLegal` | Covered: `002_app_schema.sql` is generated from the EF model |
| `046_distribution_detail_tables` | Intermediary/producer address and non-resident state tables, wider `IntermediaryContact` columns | Covered: app tables in `002`; `IntermediaryNrState` uses legacy `IntermediaryNonResidentState`; lengths guarded by `LegacyLengthGuardInterceptor` |
| `047_rights_screen_cleanup` | Landing Page rows, hidden Add/View and Business screens, Policy Summary screen | Covered by `006` (`AppScreen_App.IsVisible`, screen 1063 `POLICYSUMMARY`) |
| `048_canada_reference` | Canada and its 13 provinces | **Not covered.** `Country`/`State` are legacy tables copied from the server; check whether the server has Canada before adding rows |
| `049_bound_transaction_type` | `PolicyTransactionType` row `Bound` (every Bind fails without it) | Seeded by `009` for local databases only. A QA/production app database needs this lookup row (and the other app lookup tables) loaded |
| `049_outsystems_group_rights_order` | Group Rights module order | Covered by `006` (UPDATE of `Module.DisplayOrder` for the new-app modules) |

### Known decisions to revisit
- Four entities stay as app tables instead of sharing a legacy table already used by another entity:
  `IntermediaryAddress`, `ProducerAddress` (legacy `IntermediaryProducerAddress`), `ClientOfficeContact` (legacy `Contact`),
  `IntermediaryScreenPermission` (legacy `ScreenPermissions`).
- `ClaimAuthority.DateOfAuthorityAssignment` is read as UTC text converted to UTC+05:30 (`LegacyConverters.LegacyTimeZone`) — confirm.
- Claim lookups (`CauseOfLoss`, `ConsequenceOfLoss`) are app tables seeded by `009_dev_test_data.sql`; the legacy system keeps them in
  `Configuration`/`ConfigurationValue` (`CAUSEOFLOSS`, `CONSEQUENCEOFLOSS`).
