---
description: Launch InsureEdge locally — .NET 8 API (Backend) + Vite/React frontend (Frontend), backed by local SQL Server databases. Use whenever asked to run, start, or smoke-test the InsureEdge app.
---

# Running InsureEdge locally

Two long-running processes, plus local SQL Server databases that must already
be built.

## 0. Prerequisites (one-time / environment check)

- SQL Server (Express is fine) running locally with three databases:
  `InsureEdge_DEV` and `InsureEdge_System_DEV` (exact copies of the OutSystems
  databases; never change their structure) and `InsureEdge_App_DEV` (the
  app's own tables plus synonyms to the two copies).
- If they are missing, build them with the scripts in `database/mssql-mirror`
  (see its README): `setup-local-sqlserver.ps1`, then `copy-server-data.ps1`.
  Settings come from `database/mssql-mirror/.env.mssql` (git-ignored; copy
  `.env.mssql.example`).
- Schema is NOT managed by EF Core migrations. Changes are numbered T-SQL
  scripts in `database/mssql-app/*.sql`. The old PostgreSQL scripts and EF
  migrations are archived in `docs/archive/postgresql/` as a reference only;
  never run them.
- The Rater's PostGIS RPS raster lookup still uses its own PostgreSQL server
  (`ConnectionStrings__RpsRaster`, optional). Do not point it at SQL Server.
- `Backend/.env` must set
  `DATABASE_URL=Server=.\SQLEXPRESS;Database=InsureEdge_App_DEV;...;TrustServerCertificate=True`
  (see `Backend/.env.example`). It is loaded by
  `DotNetEnv.Env.TraversePath().Load()` in `Backend/src/InsureEdge.API/Program.cs`.
- `dotnet` (net8.0 SDK), `node`, `npm` must be on PATH.

## 1. Build the backend

```bash
cd Backend
dotnet build InsureEdge.sln
```

Expect "Build succeeded" with only NuGet vulnerability warnings
(MailKit/MimeKit advisories). Those are pre-existing, not blockers.

## 2. Start the API (background, port 5000)

Background bash tasks reset cwd, so use absolute paths (adjust to your clone):

```bash
cd "<repo>/Backend/src/InsureEdge.API" \
  && dotnet run --no-build --urls http://localhost:5000 \
  > "<repo>/api.log" 2>&1
```

Run it as a background task. Success looks like this in the log:

```
Now listening on: http://localhost:5000
Application started. Press Ctrl+C to shut down.
```

Set `ASPNETCORE_ENVIRONMENT=Development` if you hit secure-cookie issues
during login testing over HTTP.

## 3. Start the frontend (background, port 3000)

```bash
cd "<repo>/Frontend" && npm run dev > "<repo>/frontend.log" 2>&1
```

The Vite dev server listens on `:3000` and proxies `/api/*` to
`http://localhost:5000` (see `Frontend/vite.config.ts`). Always test
authenticated flows through `:3000` (HttpOnly auth cookie).

## 4. Smoke test

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/                              # 200
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/api/auth/me/permissions        # 401 (expected, unauthenticated)
```

A 401 on the permissions endpoint means the proxy, API and auth pipeline
are wired correctly. To log in, use `admin@insureedge.local` with the
`SEED_ADMIN_PASSWORD` from `.env.mssql`.

## Parallel sessions (one git worktree each)

Give each session its own pair of ports, e.g. API 5002 + Vite 3002:

```bash
cd "<worktree>/Backend/src/InsureEdge.API" && dotnet run --no-build --urls http://localhost:5002
cd "<worktree>/Frontend" && VITE_API_PROXY=http://localhost:5002 npm run dev -- --port 3002
```

CORS allows `localhost:3000`–`3004` by default (`CORS_ORIGINS` overrides it).
New DB scripts go in the work package's number range (see
`database/mssql-mirror/README.md`, "Script numbers for parallel work").

## Notes

- Do not enable Tranzpay, SMTP or DisburseCloud credentials against copied
  server data.
- Policy emails: keep `POLICY_EMAIL_MODE=Off` (default) or use `Redirect`
  with `POLICY_EMAIL_REDIRECT_TO` set to your own address. The copied data
  holds real customers' email addresses.
- Daily jobs are off unless `JOBS__<NAME>__ENABLED=true`. Run one on demand
  with `POST /api/admin/jobs/<name>/run` while logged in as an admin.
