# Live read-only setup (safe to re-run): InsureEdge_App_LIVE on the local SQL Server reads the OutSystems
# databases InsureEdge_DEV and InsureEdge_System_DEV directly on the legacy server. Nothing is created, copied or
# changed on the server: it holds only local objects.
#   1. Linked server LEGACY -> legacy server (data access only; rpc off)
#   2. InsureEdge_App_LIVE: synonyms to LEGACY for every legacy table/view, app tables, companion tables
#   3. Overlay views for Module/AppScreen/Group/GroupUser/ScreenPermissions/User (server rows + local rows), the
#      new app's screen catalogue and two test logins in the local rows
#   4. dbo.usp_SyncCompanions (creates companion rows for server rows; the API re-runs it every few minutes)
#   5. SQL login insureedge_live for the API, with write permission DENIED on every legacy object
# Environment (or database/mssql-mirror/.env.mssql):
#   LOCAL_SQL_SERVER / LOCAL_SQL_USER / LOCAL_SQL_PASSWORD   local sysadmin (see db-common.ps1)
#   LEGACY_SQL_SERVER / LEGACY_SQL_USER / LEGACY_SQL_PASSWORD  legacy server login used by the linked server
#   LIVE_APP_SQL_PASSWORD     password to set for the local SQL login insureedge_live (the API's login)
#   LIVE_ADMIN_PASSWORD       password for live.admin@insureedge.local
#   LIVE_PRODUCER_PASSWORD    password for live.producer@insureedge.local
param([string]$Database = 'InsureEdge_App_LIVE')
. "$PSScriptRoot\..\mssql-mirror\db-common.ps1"
$root = Split-Path $PSScriptRoot -Parent
foreach ($v in 'LEGACY_SQL_PASSWORD', 'LIVE_APP_SQL_PASSWORD', 'LIVE_ADMIN_PASSWORD', 'LIVE_PRODUCER_PASSWORD') {
    if (-not [Environment]::GetEnvironmentVariable($v)) { throw "Set $v." }
}
if ($env:LIVE_APP_SQL_PASSWORD -match "'") { throw 'LIVE_APP_SQL_PASSWORD must not contain a single quote.' }
$master = Get-LocalConnectionString 'master'

function Invoke-SqlText([string]$ConnectionString, [string]$Text, [string]$Name) {
    $tmp = Join-Path ([IO.Path]::GetTempPath()) $Name
    try { Set-Content -Path $tmp -Value $Text -Encoding UTF8; Invoke-SqlFile $ConnectionString $tmp }
    finally { Remove-Item $tmp -ErrorAction SilentlyContinue }
}

Write-Host '== 1. Linked server LEGACY'
$server = if ($env:LEGACY_SQL_SERVER) { $env:LEGACY_SQL_SERVER } else { '172.29.23.155' }
$user = if ($env:LEGACY_SQL_USER) { $env:LEGACY_SQL_USER } else { 'insure-outsystemscloud' }
$q = { param($s) $s.Replace("'", "''") }
# No provider string: SQL Server refuses non-sysadmin logins (the API's insureedge_live) on a linked server
# that has one ("no login-mapping exists"). An earlier version of this script set one, so it is recreated.
[void](Invoke-Sql $master @"
IF EXISTS (SELECT 1 FROM sys.servers WHERE name = N'LEGACY' AND (ISNULL(provider_string, N'') <> N'' OR data_source <> N'$(& $q $server)'))
    EXEC master.dbo.sp_dropserver N'LEGACY', 'droplogins';
IF NOT EXISTS (SELECT 1 FROM sys.servers WHERE name = N'LEGACY')
    EXEC master.dbo.sp_addlinkedserver @server = N'LEGACY', @srvproduct = N'', @provider = N'MSOLEDBSQL',
        @datasrc = N'$(& $q $server)';
EXEC master.dbo.sp_serveroption N'LEGACY', N'data access', N'true';
EXEC master.dbo.sp_serveroption N'LEGACY', N'rpc', N'false';
EXEC master.dbo.sp_serveroption N'LEGACY', N'rpc out', N'false';
EXEC master.dbo.sp_serveroption N'LEGACY', N'remote proc transaction promotion', N'false';
EXEC master.dbo.sp_serveroption N'LEGACY', N'collation compatible', N'true';
EXEC master.dbo.sp_addlinkedsrvlogin @rmtsrvname = N'LEGACY', @useself = N'False', @locallogin = NULL,
    @rmtuser = N'$(& $q $user)', @rmtpassword = N'$(& $q $env:LEGACY_SQL_PASSWORD)';
"@)
Write-Host "  policies on the server: $(Invoke-Sql $master 'SELECT COUNT(*) FROM [LEGACY].[InsureEdge_DEV].[dbo].[Policy]' -Scalar)"

Write-Host "== 2. $Database"
if ((Invoke-Sql $master "SELECT COUNT(*) FROM sys.databases WHERE name = N'$Database'" -Scalar) -eq 0) {
    [void](Invoke-Sql $master "CREATE DATABASE [$Database] COLLATE SQL_Latin1_General_CP1_CI_AS")
}
$app = Get-LocalConnectionString $Database
$overlay = 'Module', 'AppScreen', 'Group', 'GroupUser', 'ScreenPermissions', 'User'
$translated = 'Policy', 'Account'   # views that translate OutSystems values (014_value_views.sql)
$synonyms = (Get-Content "$root\mssql-app\001_synonyms.sql" -Raw) -split "`r?`n" |
    Where-Object { $line = $_; -not (($overlay + $translated) | Where-Object { $line -like "*CREATE SYNONYM ``[dbo``].``[$_``] FOR*" }) } |
    ForEach-Object { $_.Replace('FOR [InsureEdge_', 'FOR [LEGACY].[InsureEdge_') }
Invoke-SqlText $app ($synonyms -join "`n") 'live_001_synonyms.sql'
Invoke-SqlFile $app "$PSScriptRoot\010_overlay_tables.sql"
Invoke-SqlFile $app "$PSScriptRoot\014_value_views.sql"
Invoke-SqlFile $app "$root\mssql-app\002_app_schema.sql"
Invoke-SqlFile $app "$root\mssql-app\004_raw_sql_tables.sql"
Invoke-SqlFile $app "$(Split-Path $root)\Backend\src\InsureEdge.API\Database\005_report_catalog_seed.sql"

Write-Host '== 3. Companion sync procedure'
$noGo = { param($text) (($text -split "`r?`n") | Where-Object { $_ -notmatch '^\s*GO\s*$' -and $_ -notmatch '^\s*SET NOCOUNT ON;\s*$' }) -join "`n" }
$catalog = Get-Content "$root\mssql-app\007_product_catalog_seed.sql" -Raw
$start = $catalog.IndexOf('SET IDENTITY_INSERT [dbo].[InsuranceProductCatalog] ON;')
$endMark = 'SET IDENTITY_INSERT [dbo].[InsuranceSubProduct] OFF;'
$catalog = $catalog.Substring($start, $catalog.IndexOf($endMark) + $endMark.Length - $start)
# Each statement scans a remote table (0.5-3 s), so a quick run (@Full = 0, the API's periodic run) only inserts
# companion rows for tables where the server has more rows than the companion table (all row counts come back in
# one OPENQUERY round trip), and only fills ClientId for companion tables that just got new rows.
$legacyDb = @{}
foreach ($m in [regex]::Matches((Get-Content "$root\mssql-app\001_synonyms.sql" -Raw), 'CREATE SYNONYM \[dbo\]\.\[(\w+)\] FOR \[(\w+)\]\.\[dbo\]')) {
    $legacyDb[$m.Groups[1].Value] = $m.Groups[2].Value
}
$counted = New-Object System.Collections.Generic.List[string]
$inserts = foreach ($stmt in [regex]::Split((Get-Content "$root\mssql-app\003_sync_companions.sql" -Raw), '(?m)^\s*GO\s*$')) {
    $m = [regex]::Match($stmt, 'INSERT INTO \[dbo\]\.\[(\w+)\][\s\S]*?FROM \[dbo\]\.\[(\w+)\] AS l')
    if (-not $m.Success) { continue }
    $companion = $m.Groups[1].Value; $legacy = $m.Groups[2].Value
    if ($legacyDb.ContainsKey($legacy) -and $legacy -notin $overlay) { $counted.Add($legacy) }
    "IF @Full = 1 OR ISNULL((SELECT n FROM #ServerCounts WHERE t = N'$legacy'), 9223372036854775807) > (SELECT COUNT_BIG(*) FROM [dbo].[$companion])`nBEGIN`n$($stmt.Trim())`nIF @@ROWCOUNT > 0 INSERT INTO @Changed VALUES (N'$companion');`nEND"
}
$clientIds = foreach ($stmt in (Get-Content "$PSScriptRoot\012_companion_client_ids.sql") | Where-Object { $_ -like 'UPDATE *' }) {
    $companion = [regex]::Match($stmt, 'FROM dbo\.(\w+_App) a').Groups[1].Value
    "IF @Full = 1 OR EXISTS (SELECT 1 FROM @Changed WHERE t = N'$companion')`n    $stmt"
}
# OPENQUERY takes a literal of at most 8 KB; the overlay tables (local views) are not counted and always run.
$remoteCounts = ($counted | Sort-Object -Unique | ForEach-Object { "SELECT '$_' t, COUNT_BIG(*) n FROM $($legacyDb[$_]).dbo.[$_]" }) -join ' UNION ALL '
if ($remoteCounts.Length -gt 7900) { throw "Remote count query is $($remoteCounts.Length) characters; OPENQUERY allows 8000." }
$body = @(
    '-- 0. Row counts of the legacy tables on the server, in one round trip'
    'CREATE TABLE #ServerCounts (t sysname PRIMARY KEY, n bigint);'
    'DECLARE @Changed TABLE (t sysname PRIMARY KEY);'
    'IF @Full = 0'
    "    INSERT INTO #ServerCounts (t, n) SELECT t, n FROM OPENQUERY([LEGACY], '$($remoteCounts.Replace("'", "''"))');"
    '-- 1. Companion rows for server rows (database/mssql-app/003_sync_companions.sql)'
    ($inserts -join "`n")
    '-- 2. Line-of-business catalogue from SYS.Product (database/mssql-app/007_product_catalog_seed.sql)'
    'IF @Full = 1'
    'BEGIN'
    (& $noGo $catalog)
    'END'
    '-- 3. ClientId of companion rows (012_companion_client_ids.sql)'
    ($clientIds -join "`n")
) -join "`n"
Invoke-SqlText $app @"
-- Generated by database/mssql-live/setup-live.ps1. Reads the server, writes local companion/app rows only.
CREATE OR ALTER PROCEDURE dbo.usp_SyncCompanions @Full bit = 1 AS
BEGIN
SET NOCOUNT ON;
$body
END
"@ 'live_sync_procedure.sql'
$sw = [Diagnostics.Stopwatch]::StartNew()
[void](Invoke-Sql $app 'EXEC dbo.usp_SyncCompanions @Full = 1' -Timeout 900)
Write-Host "  ran dbo.usp_SyncCompanions ($([int]$sw.Elapsed.TotalSeconds)s)"

Write-Host '== 4. Screen catalogue and test logins (local overlay rows)'
$screens = Get-Content "$root\mssql-app\006_local_screens_and_admin.sql" -Raw
$screens = $screens.Substring(0, $screens.IndexOf('-- Administrators group'))
$screens = $screens.Replace('[InsureEdge_System_DEV].[dbo].[Module]', '[dbo].[Module_Local]').Replace('[InsureEdge_System_DEV].[dbo].[AppScreen]', '[dbo].[AppScreen_Local]')
$screens = (($screens -split "`r?`n") | Where-Object { $_ -notmatch '^SET IDENTITY_INSERT \[dbo\]\.\[(Module|AppScreen)_Local\]' }) -join "`n"
Invoke-SqlText $app $screens 'live_screens.sql'
$hash = {
    param($plain)
    $env:HASH_PASSWORD = $plain
    try { (dotnet run --project "$root\tools\ModelDump" -- hash-password | Select-Object -Last 1).Trim() }
    finally { Remove-Item Env:HASH_PASSWORD }
}
$logins = (Get-Content "$PSScriptRoot\011_live_logins.sql" -Raw).
    Replace('{{ADMIN_HASH}}', (& $hash $env:LIVE_ADMIN_PASSWORD)).
    Replace('{{PRODUCER_HASH}}', (& $hash $env:LIVE_PRODUCER_PASSWORD))
Invoke-SqlText $app $logins 'live_logins.sql'

Write-Host '== 5. API login insureedge_live (legacy objects read-only)'
Invoke-SqlText $app ((Get-Content "$PSScriptRoot\013_app_login.sql" -Raw).Replace('{{APP_SQL_PASSWORD}}', $env:LIVE_APP_SQL_PASSWORD)) 'live_app_login.sql'

Write-Host '== 6. Check'
$b = New-Object System.Data.SqlClient.SqlConnectionStringBuilder $app
$b['User ID'] = 'insureedge_live'; $b['Password'] = $env:LIVE_APP_SQL_PASSWORD; $b['Integrated Security'] = $false
$live = $b.ConnectionString
Write-Host "  policies read through $Database as insureedge_live: $(Invoke-Sql $live 'SELECT COUNT(*) FROM dbo.Policy' -Scalar)"
# WHERE 1 = 0 never matches a row; SQL Server checks the permission before running the statement.
try { [void](Invoke-Sql $live 'UPDATE dbo.Policy SET PolicyNumber = PolicyNumber WHERE 1 = 0'); throw 'insureedge_live was able to run an UPDATE on dbo.Policy.' }
catch { if ($_.Exception.Message -notmatch 'permission was denied') { throw } ; Write-Host '  write to a legacy table as insureedge_live: denied (as intended)' }
