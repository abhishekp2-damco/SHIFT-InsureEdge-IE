# InsureEdge Database Architecture

**Database schema, design, and implementation**

**Updated 12-Dec-2026 for the SQL Server migration.** Detailed setup and status: `database/mssql-mirror/README.md`.
Per-entity mapping: `database/mssql-mirror/mapping-report.md`.

---

## 1. Database Overview

### Technology Stack
- **Engine:** SQL Server 2022 (local: Developer edition in Docker on port 14330, or SQL Server Express)
- **Collation:** `SQL_Latin1_General_CP1_CI_AS` (case-insensitive, same as the legacy OutSystems server)
- **ORM:** Entity Framework Core 8 with `Microsoft.EntityFrameworkCore.SqlServer` (`UseSqlServer`)
- **Raw SQL:** Dapper and `ExecuteSql` for a few controllers and repositories
- **Schema management:** numbered, re-runnable T-SQL scripts in `database/mssql-app` (not EF migrations)
- **Naming convention:** the legacy OutSystems PascalCase table and column names (e.g. `[Policy].[PolicyNumber]`)
- **System of record:** the legacy OutSystems database, whose schema is mirrored exactly

### Database Characteristics
- **Databases:** three (see section 2)
- **Legacy business database:** 93 tables, 7 views, 1 procedure
- **Legacy system database:** 26 tables, 1 view
- **App database:** a synonym for every legacy object, 41 app-only tables, 45 `<Table>_App` companion tables
- **Entities:** 72 on legacy tables, 41 on app tables
- **Multi-tenancy:** `ClientId` on business rows (section 6)

### Not on this database
The Rater's RPS raster lookup (`Infrastructure/Rating/RaterFunctions.cs`) uses a separate PostGIS (PostgreSQL)
server through the plain `Npgsql` driver and the optional `ConnectionStrings__RpsRaster` setting. That server is
not part of the app database and is unchanged by the migration.

---

## 2. Three-Database Design

| Database | Contents | Who changes it |
|---|---|---|
| `InsureEdge_DEV` | Exact structural copy of the legacy OutSystems business database (93 tables, 7 views, 1 procedure) | Nobody: never alter its structure |
| `InsureEdge_System_DEV` | Exact copy of the OutSystems system database (26 tables, 1 view): users, groups, modules, screens, countries, states | Nobody: never alter its structure |
| `InsureEdge_App_DEV` | Synonyms for every legacy table and view, 41 app-only tables, 45 companion tables | The app and the `database/mssql-app/*.sql` scripts |

The API connects only to `InsureEdge_App_DEV`.

```mermaid
flowchart LR
    API[".NET 8 API<br/>InsureEdgeDbContext"] --> APP["InsureEdge_App_DEV<br/>synonyms + app tables + _App companions"]
    APP -- "synonyms" --> DEV["InsureEdge_DEV<br/>legacy business tables"]
    APP -- "synonyms" --> SYS["InsureEdge_System_DEV<br/>legacy system tables"]
    RATER["Rater (RaterFunctions)"] -.-> PGIS[("Separate PostGIS server<br/>RPS raster")]
```

### Synonyms
`001_synonyms.sql` creates a synonym in `InsureEdge_App_DEV` for every legacy table and view, with the same name, e.g.

```sql
CREATE SYNONYM [dbo].[Client] FOR [InsureEdge_System_DEV].[dbo].[Client];
```

One EF context can therefore read and write the real legacy tables as if they were local.

### Companion (`_App`) tables
Where an entity has properties the legacy table lacks, they go to a 1:1 companion table `<Table>_App` with the same
`Id` (e.g. `Policy` → `Policy_App`, `Claim` → `Claim_App`). EF Core maps the entity to both tables with
`SplitToTable`.

**Rule:** the split uses an INNER JOIN, so a legacy row without its companion row is invisible to the app. Rows the
app creates get one automatically. For rows created any other way (e.g. copied from the server), run
`003_sync_companions.sql` (and `010_companion_client_ids.sql`, `012_client_rights.sql`).

### App-only tables
Entities with no legacy equivalent live in `InsureEdge_App_DEV` as ordinary tables, also with PascalCase names, e.g.
`Submission`, `Insured`, `RiskLocation`, `RenewalNotice`, `ReportDefinition`, `TempClaimReport`, `ClaimLossExposure`.

---

## 3. Naming and Type Conventions

**Legacy table (mirrored, not changed):**
```sql
-- InsureEdge_DEV.dbo.Policy (excerpt)
[Id]             bigint IDENTITY PRIMARY KEY,
[PolicyNumber]   nvarchar(50),
[PolicyStatus]   nvarchar(50),
[ClientId]       bigint,
[EffectiveDate]  date,
[CreatedOn]      datetime,
[WrittingCompany] nvarchar(50)   -- legacy misspelling, kept
```

**Generated EF mapping (`LegacyModelMapping.g.cs`, excerpt):**
```csharp
// Policy: Legacy -> DEV.Policy  (name match)
modelBuilder.Entity<Policy>(b =>
{
    b.ToTable("Policy");
    b.Property("PolicyNumber").HasColumnName("PolicyNumber").HasColumnType("nvarchar(50)");
    b.Property("WritingCompany").HasColumnName("WrittingCompany").HasColumnType("nvarchar(50)");
    b.SplitToTable("Policy_App", t =>
    {
        t.Property("InsuredName").HasColumnName("InsuredName");
        t.Property("Status").HasColumnName("Status");
    });
});
```

- Table and column names are PascalCase, as in OutSystems. There is no snake_case naming convention.
- Keys and `ClientId` are `bigint`; flags are `bit` or legacy `Yes`/`No` text; dates are `date` or `datetime`.
- JSON values are stored as `nvarchar(max)`.
- Comparisons are case-insensitive because of the collation, so `LIKE` replaces PostgreSQL's `ILIKE`.
- API responses use ASP.NET Core's default camelCase JSON; they do not depend on the column names.

**OutSystems values.** Server rows keep OutSystems values (`ACTIVE`, `NONRENEWED`, `POLICIESINDIVIDUAL`,
`CORPORATION`, ...); rows the new app writes use its own (`Active`, `DONOTRENEW`, `POLICY`, `Business`). The data is not
rewritten. EF value converters (`LegacyConverters`) convert on read, and raw SQL filters use the code lists in
`InsureEdge.Application/Services/LegacyValues.cs`.

---

## 4. EF Core Mapping

### DbContext and generated mapping
- One `InsureEdgeDbContext` (`Infrastructure/Data/InsureEdgeDbContext.cs`). Its hand-written configuration still
  carries the original model; `LegacyModelMapping.Apply` runs last in `OnModelCreating` and overrides table, column
  and type settings for SQL Server.
- `Infrastructure/Data/LegacyModelMapping.g.cs` is generated by `database/tools/map-model.ps1` (with the `ModelDump`
  tool) from the EF model and the legacy dacpacs. Do not edit it by hand.
- After changing an entity or the DbContext, run `database/tools/regenerate.ps1`. It regenerates
  `LegacyModelMapping.g.cs`, `mapping-report.md` and the generated `mssql-app` scripts, and fails if the model is
  invalid. Overrides (which legacy table an entity uses, misspellings, converters) are at the top of `map-model.ps1`.

### Converters
`LegacyConverters.cs` converts where the legacy type differs from the entity type, for example numbers or dates
stored as text (`DecimalAsString`, `StringAsDate`, `LongAsString`), `Yes`/`No` flags (`BoolAsYesNo`),
`DateTimeOffset` stored as `datetime` (`DateTimeOffsetAsDateTime`), and upper-case status values
(`GroupStatusAsUpperText`).

### Interceptors
Registered in `Program.cs`:

```csharp
builder.Services.AddDbContext<InsureEdgeDbContext>(opts =>
    opts.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")
            ?? builder.Configuration["DATABASE_URL"]
            ?? throw new InvalidOperationException("No connection string configured."))
        .AddInterceptors(new LegacyRequiredDefaultsInterceptor(), new LegacyLengthGuardInterceptor()));
```

- `LegacyRequiredDefaultsInterceptor` fills legacy NOT NULL columns the code never sets (e.g. `User.UserCode`,
  `CreatedBy`).
- `LegacyLengthGuardInterceptor` guards writes against the legacy column lengths.

### Replacements for PostgreSQL-specific features
`Infrastructure/Data/SqlServerDb.cs`:

| PostgreSQL (before) | SQL Server (now) |
|---|---|
| Advisory locks | `sp_getapplock` with a transaction-owned exclusive lock (`AcquireTransactionLockAsync`) |
| `nextval(...)` | `NEXT VALUE FOR` sequences `WsNumberSeq`, `ProducerDraftIdSeq` (`NextSequenceValueAsync`) |
| Unique violation `23505` | `SqlException` 2627 / 2601 (`IsUniqueViolation`) |
| Undefined table | `SqlException` 208 (`IsMissingTable`) |
| `ILIKE` | `LIKE` under the case-insensitive collation |

---

## 5. Table Categories

Legacy tables are in `InsureEdge_DEV` (DEV) or `InsureEdge_System_DEV` (SYS); app tables are in
`InsureEdge_App_DEV` (APP). Where the entity name differs from the table, both are given. Companion tables are not
listed; see `mapping-report.md`.

### A. Access Control & User Management
| Table | Entity | Where | Purpose |
|---|---|---|---|
| `User` | `User` | SYS (+ `User_App`) | User accounts |
| `Group` | `Group` | SYS (+ `Group_App`) | User groups |
| `GroupUser` | `GroupUser` | SYS | Group membership |
| `Module` | `Module` | SYS | Feature modules (Claims, Quotes & Policies, ...) |
| `AppScreen` | `AppScreen` | SYS (+ `AppScreen_App`) | Screens within modules |
| `ScreenPermissions` | `ScreenPermissions` | SYS (+ `ScreenPermissions_App`) | Group and Client Rights per screen |
| `UserPasswordReset` | `UserPasswordReset` | SYS | Password reset codes |
| `IntermediaryScreenPermission` | `IntermediaryScreenPermission` | APP | Intermediary access to screens |

A Client Right is a `ScreenPermissions` row with no group and no intermediary or adjuster
(`InsureEdgeDbContext.ClientScreenPermissions`).

### B. Client Management
| Table | Entity | Where | Purpose |
|---|---|---|---|
| `Client` | `Client` | SYS | Insurance client (tenant) master |
| `Company` | `ClientCompany` | SYS | Company of a client |
| `ClientOffice` | `ClientOffice` | SYS | Client office locations |
| `Address`, `Contact` | `CompanyAddress`, `CompanyContact` | SYS | Company addresses and contacts |
| `ClientAddress`, `ClientContact`, `ClientOfficeContact` | same | APP | Client addresses and contacts |
| `CommonAddress` | `CommonAddress` | DEV | Shared address records |

### C. Distribution & Intermediaries
| Table | Entity | Where | Purpose |
|---|---|---|---|
| `Intermediary` | `Intermediary` | DEV | Agencies |
| `Producer` | `Producer` | DEV | Producers (agents) |
| `Account` | `Account` | DEV | Insured accounts |
| `IntermediaryContact`, `IntermediaryCommission` | same | DEV | Contacts and commission rates |
| `IntermediaryNonResidentState` | `IntermediaryNrState` | DEV | Non-resident licence states |
| `IntermediaryProducerAddress` | `IntermediaryProducerAddress` | DEV | Addresses |
| `IntermediaryAddress`, `ProducerAddress`, `ProducerNrState` | same | APP | App-side address and state tables |

### D. Products
| Table | Entity | Where | Purpose |
|---|---|---|---|
| `InsuranceProductCatalog`, `InsuranceSubProduct` | `InsuranceProduct`, `InsuranceSubProduct` | APP | Lines of business and sub-products |
| `CompanyProduct` | `CompanyProductAccess` | SYS | Client-to-product access |
| `CompanyProductJurisdiction`, `CompanyProductSubProduct` | same | APP | Product access detail |
| `ProductDocument` | `ProductDocument` | DEV | Product documents (Plumsail templates) |

### E. Quotes & Policies
| Table | Entity | Where | Purpose |
|---|---|---|---|
| `Policy` | `Policy` | DEV (+ `Policy_App`) | Policy master (`PolicyNumber`, `PolicyStatus`, dates) |
| `Policy_Extended` | `PolicyExtended` | DEV | Extended policy fields |
| `PolicyAccounts` | `PolicyAccount` | DEV | Policy-to-account link |
| `Insured` | `Insured` | APP | Primary insured |
| `AdditionalInsured`, `AdditionalOrganisation` | same | DEV | Additional insureds |
| `RiskLocation` | `RiskLocation` | APP | Risk locations |
| `RiskAddress` | `RiskAddress` | DEV | Risk addresses |
| `PolicyRiskInformation` | `PolicyRiskInformation` | DEV | Risk details |
| `PolicyProduct`, `PolicyLimitCoverage`, `PolicyPremium` | same | DEV | Products, limits, premium |
| `PolicyMortgage`, `PolicyCommission` | same | DEV | Mortgagees, commission |
| `PolicyPaymentTransaction` (+ `_Extended`) | same | DEV | Payment history (Tranzpay columns in `PolicyPaymentTransaction_App`) |
| `PolicyTransactions` | `PolicyTransaction` | DEV | Transaction history |
| `PolicyTransactionType` | same | APP | Transaction type lookup (needs the `Bound` row) |
| `PolicyDocument` | `PolicyDocument` | DEV | Policy documents |
| `Submission` | `Submission` | APP | Quote submission workflow |
| `RenewalNotice`, `QuoteDocument` | same | APP | Renewal notices, quote documents |
| `PolicyNoticeUpload`, `PolicyEmailTemplate`, `StateDocument`, `DocumentPackagePart`, `StateCancellationDays` | same | APP | Go-Live documents, notices and emails |

### F. Claims Management
| Table | Entity | Where | Purpose |
|---|---|---|---|
| `Claim` | `Claim` | DEV (+ `Claim_App`) | Claim master |
| `ClaimCoverage`, `ClaimCoverageLimit`, `ClaimImpactedCoverage` | same | DEV | Coverages and limits |
| `Claimant` | `Claimant` | DEV | Parties to the claim |
| `Task` | `ClaimTask` | DEV | Claim tasks |
| `ClaimTaskAuditLog`, `ClaimTaskDocument` | same | APP | Task history and documents |
| `Worksheet` | `ClaimWorksheet` | DEV | Reserve/payment worksheet |
| `WorksheetReserve`, `WorksheetPayment` | same | DEV | Worksheet lines |
| `ClaimLetter`, `ClaimDocument`, `ClaimAuthority` | same | DEV | Letters, documents, authority limits |
| `CauseOfLossGroup`, `CauseOfLossDescription` | same | DEV | Loss cause reference data |
| `CauseOfLoss`, `ConsequenceOfLoss` | same | APP | Claim lookups (seeded by `009`) |
| `ClaimLossExposure` | (raw SQL) | APP | Loss exposures (`004_raw_sql_tables.sql`) |
| `TempClaimReport`, `TempClaimParty`, `TempClaimWitness` | same | APP | FNOL staging |

### G. Adjusters
| Table | Entity | Where | Purpose |
|---|---|---|---|
| `TempAdjuster` | `TempAdjuster` | APP | Adjuster staging |
| `AdjusterLicense` | `TempAdjusterLicense` | DEV | Adjuster licences |

### H. Administration
| Table | Entity | Where | Purpose |
|---|---|---|---|
| `Configuration`, `ConfigurationValue` | same | DEV | Configuration lists |
| `Template`, `TemplateDocument`, `TemplateState` | `LetterTemplate`, `LetterTemplateDocument`, `LetterTemplateState` | DEV | Letter templates |
| `Payee`, `BankDetail` | same | DEV | Payees and bank details |
| `Note`, `NoteFile` | same | DEV | Notes and attachments |
| `Audits` | `Audit` | DEV | Audit trail |
| `BulkUploadAudit` | same | DEV | Bulk upload tracking |
| `Report*`, `GeneratedReport`, `StoredReportFile` | same | APP | Report Management |

### I. Rating Engine (HB Rater)
| Table | Entity | Where |
|---|---|---|
| `HBRater_ExcessFloodCoverage` | `HbRaterExcessFloodCoverage` | DEV |
| `HBRater_HRHexzone` | `HbRaterHrHexzone` | DEV |
| `HBRater_LRHexzones` | `HbRaterLrHexzones` | DEV |
| `HBRater_RatingWildfire` | `HbRaterRatingWildfire` | DEV |
| `HBRater_StateTaxSheet` | `HbRaterStateTaxSheet` | DEV |

The RPS raster lookup is not in these tables; it uses the separate PostGIS server (section 1).

---

## 6. Multi-Tenancy Implementation

### Tenant Isolation Strategy
Business rows carry a `ClientId` (`bigint`). For legacy tables that have no `ClientId` column, it is kept in the
companion table; `010_companion_client_ids.sql` fills it from the parent policy, claim, intermediary or adjuster for
rows copied from the server (otherwise they stay at 0 and are hidden).

### How It Works
1. The HttpOnly auth cookie carries the user's claims.
2. `ICurrentTenantService` exposes `ClientId` (and, for producer logins, `ProducerId` / `IntermediaryId`).
3. Services, repositories and controllers filter every query by that `ClientId`:

```csharp
var claim = await _db.Claims
    .Where(c => c.Id == id && c.ClientId == _tenant.ClientId)
    .FirstOrDefaultAsync(ct);
```

```sql
-- SQL Server sees:
SELECT ... FROM [Claim] AS [c] INNER JOIN [Claim_App] AS [c0] ON [c].[Id] = [c0].[Id]
WHERE [c].[Id] = @id AND [c].[ClientId] = @clientId
```

The filter is written in each query; the code has no EF global query filter (`HasQueryFilter`), so new queries must
include it.

---

## 7. Data Integrity

- **Primary keys:** `Id` (`bigint IDENTITY`) on legacy tables; companion tables share the parent's `Id`.
- **Legacy constraints:** keys, foreign keys and NOT NULL columns are those of the OutSystems schema and are not
  changed. NOT NULL columns the code does not set are filled by `LegacyRequiredDefaultsInterceptor`.
- **App tables:** keys, foreign keys and indexes come from the EF model (generated `002_app_schema.sql`). Defaults,
  CHECK constraints and seed rows that the model cannot express are added in each table's own numbered script,
  guarded so either order gives the same result (see `015`–`017`).
- **Unique violations** are detected as `SqlException` 2627 / 2601.

---

## 8. Indexes

- Legacy tables keep the OutSystems indexes; they are not changed.
- App-table indexes are defined in the EF model and created by `002_app_schema.sql`.
- Index tuning for production on SQL Server has not been done yet.

---

## 9. Schema Management (T-SQL Scripts)

Not EF migrations. Nothing calls `Migrate()`. The schema is built by numbered, re-runnable scripts in
`database/mssql-app`, all run against `InsureEdge_App_DEV`:

| Script | Purpose |
|---|---|
| `001_synonyms.sql` | Synonyms for every legacy table and view (generated) |
| `002_app_schema.sql` | App tables, companion tables and sequences (generated from the EF model) |
| `003_sync_companions.sql` | Missing companion rows for legacy rows (generated) |
| `004_raw_sql_tables.sql` | Tables used only by raw SQL (`ClaimLossExposure`) |
| `005_report_catalog_seed.sql` | Report catalogue; embedded in the API (`Backend/src/InsureEdge.API/Database/`) and re-applied at startup |
| `006_local_screens_and_admin.sql` | New-app screens, modules, Administrators/Producers groups, local admin |
| `007_product_catalog_seed.sql` | Product catalogue |
| `008_upgrade_worksheet.sql` | Moves `ClaimWorksheet` onto legacy `Worksheet` |
| `009_dev_test_data.sql` | Shared development test data (exported by `database/tools/export-dev-data.ps1`) |
| `010_companion_client_ids.sql` | `ClientId` on companion rows of copied legacy rows |
| `011_server_data_logins.sql` | Local producer login on top of copied server data |
| `012_client_rights.sql` | Client Rights (`ScreenPermissions_App`) |
| `013_lob_sub_products_master.sql` | LOB / sub-product master with `DisplayOrder` |
| `014_tranzpay_columns.sql` | Tranzpay columns in `PolicyPaymentTransaction_App` |

Go-Live work packages each have their own number range, so parallel branches do not collide:

| Range | Work package |
|---|---|
| 015–019 | WP-0 Go-Live foundation (state documents, document package parts, policy email templates) |
| 020–029 | WP-1 Documents |
| 030–039 | WP-2 Cancellation |
| 040–049 | WP-3 Do Not Renew |
| 050–059 | WP-4 Pending Cancellation |

Every new script must also be added to `setup-local-sqlserver.ps1` and `copy-server-data.ps1`.

**Archived:** the old PostgreSQL scripts (`docs/archive/postgresql/db`) and the Npgsql EF migrations
(`docs/archive/postgresql/ef-migrations`) are kept for reference only. Never run them.

---

## 10. Local Setup

Needs SQL Server 2022 (Docker via `database/mssql-mirror/docker-compose.yml`, or a native Express/Developer
install) and SqlPackage (`dotnet tool install -g microsoft.sqlpackage`). Settings go in
`database/mssql-mirror/.env.mssql` (git-ignored; copy from `.env.mssql.example`).

| Script (`database/mssql-mirror/`) | What it does |
|---|---|
| `setup-local-sqlserver.ps1` | Publishes the two legacy dacpacs, builds `InsureEdge_App_DEV`, loads reference and shared test data, runs `verify-mirror.ps1` |
| `copy-server-data.ps1` | Replaces local rows with all rows from the legacy OutSystems DEV server (read-only), then rebuilds companions, logins and catalogues |
| `verify-mirror.ps1` | Compares the mirrors with the legacy server; must report 0 differences |

The legacy server is only ever read. Shared test logins and data are described in the mirror README.

---

## 11. Connection Management

### Connection String
`DATABASE_URL` in `Backend/.env` (or `ConnectionStrings__DefaultConnection`), in ADO.NET SQL Server format:

```
DATABASE_URL=Server=.\SQLEXPRESS;Database=InsureEdge_App_DEV;User ID=<login>;Password=<password>;TrustServerCertificate=True
```

For Docker use `Server=localhost,14330`. The Rater's PostGIS server has its own optional setting,
`ConnectionStrings__RpsRaster`.

### Connection Handling
- Scoped `InsureEdgeDbContext` (one per request).
- Connection pooling is the default `Microsoft.Data.SqlClient` pooling; no custom pool settings are configured.

---

## 12. Backup & Disaster Recovery

Not yet decided. Backup, high availability and scaling for the SQL Server app database have not been chosen by the
team. The legacy OutSystems database server remains the system of record that is mirrored.

---

## 13. Performance Considerations

### Query Optimization

**N+1 query prevention:**
```csharp
// Bad: one query per policy
var policies = _db.Policies.ToList();
foreach (var policy in policies)
{
    var products = policy.PolicyProducts.ToList();
}

// Good: eager loading (one query with JOIN)
var policies = _db.Policies
    .Include(p => p.PolicyProducts)
    .ToList();
```

**Pagination and projection:**
```csharp
var claims = await _db.Claims
    .Where(c => c.ClientId == clientId)
    .OrderByDescending(c => c.CreatedOn)
    .Skip((pageNumber - 1) * pageSize)
    .Take(pageSize)
    .Select(c => new ClaimListDto { ClaimId = c.Id, ClaimNumber = c.ClaimNumber })
    .ToListAsync();
```

Every query on a split entity joins its companion table; project only the columns needed.

---

## 14. Monitoring & Maintenance

Monitoring and maintenance jobs for the SQL Server app database are not yet decided. For local checks:

```sql
-- Table sizes
EXEC sp_spaceused N'dbo.Policy_App';

-- Index usage in the app database
SELECT OBJECT_NAME(s.object_id) AS TableName, i.name AS IndexName, s.user_seeks, s.user_scans, s.user_updates
FROM sys.dm_db_index_usage_stats AS s
JOIN sys.indexes AS i ON i.object_id = s.object_id AND i.index_id = s.index_id
WHERE s.database_id = DB_ID();
```

---

## Summary

- SQL Server 2022, three databases: two exact legacy mirrors and the app database the API uses.
- Synonyms expose the legacy tables in the app database; companion `_App` tables hold the new app's extra columns.
- `LegacyModelMapping.g.cs` (generated) maps the EF model onto the legacy PascalCase schema; converters and
  interceptors handle legacy types and NOT NULL columns.
- Schema is managed by numbered T-SQL scripts, not EF migrations.
- Tenant isolation by `ClientId` in every query.
- The Rater's RPS raster lookup stays on its own PostGIS server.
- Backup, HA and scaling: not yet decided.
