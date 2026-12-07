# Live read-only mode: InsureEdge_App_LIVE

The app reads the OutSystems databases `InsureEdge_DEV` and `InsureEdge_System_DEV` directly on the legacy
server (172.29.23.155). No data is copied from the server, and nothing is created or changed on it: every new
object lives in the local SQL Server.

```
Legacy server (read only)                       Local SQL Server (.\SQLEXPRESS)
 InsureEdge_DEV         <── linked server ──     InsureEdge_App_LIVE
 InsureEdge_System_DEV      "LEGACY"              ├ synonyms -> [LEGACY].<db>.dbo.<table>   (most legacy tables)
                            (reads only)          ├ views: Policy, Account                   (translate values, 014)
                                                  ├ views: User, Group, GroupUser, ScreenPermissions,
                                                  │        AppScreen, Module = server rows + *_Local rows (010)
                                                  ├ app tables and *_App companion tables     (002, 004, 005)
                                                  └ dbo.usp_SyncCompanions                    (companion rows)
```

## Setup

Set the variables (environment or `database/mssql-mirror/.env.mssql`, see `.env.mssql.example`):
`LOCAL_SQL_*` (local sysadmin), `LEGACY_SQL_PASSWORD`, `LIVE_APP_SQL_PASSWORD`, `LIVE_ADMIN_PASSWORD`,
`LIVE_PRODUCER_PASSWORD`. Then:

```powershell
powershell -File database/mssql-live/setup-live.ps1
```

Then in `Backend/.env`:

```
DATABASE_URL=Server=.\SQLEXPRESS;Database=InsureEdge_App_LIVE;User ID=insureedge_live;Password=<LIVE_APP_SQL_PASSWORD>;TrustServerCertificate=True
LEGACY_READ_ONLY=true
LEGACY_SYNC_MINUTES=5
```

To go back to the local copies and test data, point `DATABASE_URL` at `InsureEdge_App_DEV` again and remove
`LEGACY_READ_ONLY`.

## Test logins (client 1, Sierra Specialty Insurance Company)

| Login | Rights |
|---|---|
| `live.admin@insureedge.local` | Administrators: every new-app screen |
| `live.producer@insureedge.local` | Producers, linked to server producer 1 (Sunrise Da Producer, intermediary 4 "Sunrise Gold Insurance") |

Passwords are the `LIVE_ADMIN_PASSWORD` / `LIVE_PRODUCER_PASSWORD` given to the setup; only BCrypt hashes are
stored, in the local `User_App` table. The users themselves are rows in `User_Local` (Ids 900001+), never on
the server.

## How writes to the server are prevented

1. **Database:** the API connects as `insureedge_live`, which is DENIED `INSERT/UPDATE/DELETE/ALTER` on every
   synonym and view that leads to the server (013). This also covers raw SQL. The setup checks it.
2. **App:** with `LEGACY_READ_ONLY=true` a save that would change a legacy table is refused with 403
   "Read-only mode: ..." (`LegacyReadOnlyInterceptor`). Changes to the app's own tables (for example
   `User_App.LastLoginOn` at login) are still saved locally.
3. **Jobs and startup:** auto-renewal, the commission payout job, the rater bootstrap and the Plumsail template
   update don't run in read-only mode.
4. The linked server has RPC turned off, so no remote procedure can be run through it.

Note: the legacy login used by the linked server is `sysadmin` on the legacy server. Points 1-4 keep this app
from writing, but a dedicated read-only login (`db_datareader` only) from the DBA would make it impossible at
the server too; change `LEGACY_SQL_USER` / `LEGACY_SQL_PASSWORD` and re-run the setup when there is one.

## Why some tables are views

- **Value translation (014):** OutSystems stores `Policy.PolicyType` as screen codes (`POLICIESINDIVIDUAL`,
  `NEWBUSINESSINDIVIDUAL`, ...), `PolicyStatus` in upper case (`ACTIVE`, `NONRENEWED`, ...) and
  `Account.AccountType` as the entity type (`INDIVIDUAL`, `CORPORATION`, ...). The app filters on `POLICY`,
  `Active`, `individual`/`business` in SQL, so these two tables are views that translate the values while
  reading. `NONRENEWED` is shown as the app's `DONOTRENEW`.
- **Overlay (010):** the new app's screen catalogue (Ids 1001+), its Administrators/Producers groups and rights
  and the two test logins don't exist on the server. Those six tables are views over the server rows plus
  local `*_Local` rows.

## Companion rows

Each legacy table is mapped together with its local `*_App` companion table (inner join), so a server row
without a companion row is invisible. `dbo.usp_SyncCompanions` creates the missing rows and fills `ClientId`
from the parent policy, claim or intermediary (012). The API runs it every `LEGACY_SYNC_MINUTES`: a quick run
(about 1 s; only tables whose row count changed on the server) and every 12th run a full one (about 1 minute).

## Known limits

- **Speed.** Every read goes over the network to the server. Simple screens take 1-10 s; screens whose queries
  look up related rows per record (for example the Policies list: product, sub-product and coverage per
  policy) make one round trip per row and can take many minutes for client 1's ~470 policies.
- Columns that only exist in the new app (companion columns, app-only tables such as submissions and the
  report catalogue) are empty for server data.
- MSDTC is not running locally, so anything that would need a distributed transaction fails; in read-only mode
  that is only write paths, which are refused anyway.
