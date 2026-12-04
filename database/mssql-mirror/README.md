# Local SQL Server: legacy mirrors + app database

Branch `feature/sqlserver-mirror`. The app runs on local SQL Server instead of PostgreSQL, using three databases:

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
Rows created by the app get one automatically; for rows created any other way run `mssql-app/003_sync_companions.sql`.

## Set up

Needs a local SQL Server 2022 and the SqlPackage tool (`dotnet tool install -g microsoft.sqlpackage`).

1. Get a SQL Server:
   - **Docker** (needs CPU virtualisation + WSL 2): `docker compose --env-file .env.mssql up -d` in this folder, or
   - **native install** of SQL Server 2022 Developer: set `LOCAL_SQL_SERVER=localhost` in `.env.mssql`.
2. `copy .env.mssql.example .env.mssql` and fill in the passwords (the file is git-ignored).
3. `powershell -File setup-local-sqlserver.ps1` — publishes both mirrors, builds `InsureEdge_App_DEV`, seeds
   reference data and a local admin user, then runs `verify-mirror.ps1` (must report 0 differences).
4. Point the API at it: `ConnectionStrings__DefaultConnection=Server=localhost,14330;Database=InsureEdge_App_DEV;User ID=sa;Password=...;TrustServerCertificate=True`

The legacy server is only ever **read** (structure check and reference data).

## After changing an entity or the DbContext

Run `database/tools/regenerate.ps1`. It regenerates `LegacyModelMapping.g.cs`, `mapping-report.md` and the
`mssql-app/*.sql` scripts, and fails if the SQL Server model is invalid. Overrides (which legacy table an entity uses,
legacy misspellings, converters, columns with a different meaning) live at the top of `tools/map-model.ps1`.

## Conversion status (module by module)

All code builds and the 274 unit tests pass; **nothing has been run against a SQL Server database yet**.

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
| Opt-in integration tests (`DashboardPostgresIntegrationTests`, `ProducerReservationApiTests`, `ClaimRegistrationIntegrationTests`) | Still PostgreSQL; point at SQL Server once a server exists |

### Known decisions to revisit
- Four entities stay as app tables instead of sharing a legacy table already used by another entity:
  `IntermediaryAddress`, `ProducerAddress` (legacy `IntermediaryProducerAddress`), `ClientOfficeContact` (legacy `Contact`),
  `IntermediaryScreenPermission` (legacy `ScreenPermissions`).
- `ClaimAuthority.DateOfAuthorityAssignment` is read as UTC text converted to UTC+05:30 (`LegacyConverters.LegacyTimeZone`) — confirm.
- Claim lookups (`CauseOfLoss`, `ConsequenceOfLoss`) are app tables seeded from PostgreSQL; the legacy system keeps them in
  `Configuration`/`ConfigurationValue` (`CAUSEOFLOSS`, `CONSEQUENCEOFLOSS`).
