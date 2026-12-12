# PostgreSQL archive — reference only, do not run

InsureEdge used PostgreSQL until the SQL Server migration (`feature/sqlserver-migration`, December 2026).
These files are kept so the team can look up what an old script or migration did. **Do not run them** against
any database: the app database is now SQL Server and its schema is managed only by the numbered T-SQL scripts in
`database/mssql-app` (see `database/mssql-mirror/README.md`).

| Folder | What it was |
|---|---|
| `db/` | Hand-written PostgreSQL scripts `001`–`059` (formerly `Backend/db`), applied with `psql` |
| `ef-migrations/` | EF Core migrations for the Npgsql provider (formerly `Backend/src/InsureEdge.Infrastructure/Migrations`). They are outside the build and nothing calls `Migrate()` |

Where a SQL Server script replaces a PostgreSQL one, its header names the original
(e.g. `012_client_rights.sql` ← `db/057_client_screen_permissions.sql`).

Not affected by this archive: the Rater's PostGIS RPS raster lookup (`Rating/RaterFunctions.cs`,
`ConnectionStrings__RpsRaster`) still connects to its own PostgreSQL server through the `Npgsql` driver.
