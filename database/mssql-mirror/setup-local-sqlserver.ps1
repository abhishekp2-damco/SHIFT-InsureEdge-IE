# One-shot local setup (safe to re-run):
#   1. Publish the legacy structure (dacpac) as InsureEdge_System_DEV and InsureEdge_DEV (exact copies)
#   2. Create InsureEdge_App_DEV: synonyms, app tables, companion tables
#   3. Seed reference data, create companion rows, create the local admin user
#   4. Verify the mirrors are identical to the legacy server
# Steps that read the legacy server need LEGACY_SQL_PASSWORD; it is only ever read from, never written to.
param(
    [switch]$SkipSeed, [switch]$SkipVerify,
    [string]$SqlPackage = "$env:USERPROFILE\.dotnet\tools\sqlpackage.exe"
)
. "$PSScriptRoot\db-common.ps1"
$root = Split-Path $PSScriptRoot -Parent
$master = Get-LocalConnectionString 'master'

Write-Host '== 0. Local SQL Server'
$ver = Invoke-Sql $master 'SELECT @@VERSION' -Scalar
Write-Host "  $($ver.Split("`n")[0])"

Write-Host '== 1. Mirror databases (structure only)'
foreach ($db in 'InsureEdge_System_DEV', 'InsureEdge_DEV') {
    $exists = Invoke-Sql $master "SELECT COUNT(*) FROM sys.databases WHERE name = N'$db'" -Scalar
    if ($exists -eq 0) { [void](Invoke-Sql $master "CREATE DATABASE [$db] COLLATE SQL_Latin1_General_CP1_CI_AS") }
    # The legacy DEV database contains an empty schema owned by a personal user; logins/users are not copied,
    # so a login-less placeholder user owns it locally.
    if ($db -eq 'InsureEdge_DEV') {
        [void](Invoke-Sql (Get-LocalConnectionString $db) "IF USER_ID(N'jitendrak@damcogroup') IS NULL CREATE USER [jitendrak@damcogroup] WITHOUT LOGIN;")
    }
    $target = Get-LocalConnectionString $db
    & $SqlPackage /Action:Publish /SourceFile:"$PSScriptRoot\dacpac\$db.dacpac" "/TargetConnectionString:$target" `
        /p:ExcludeObjectTypes="Users;Logins;RoleMembership;Permissions;ServerRoleMembership;ServerRoles;Credentials;DatabaseScopedCredentials" `
        /p:BlockOnPossibleDataLoss=true /p:DropObjectsNotInSource=false /p:VerifyDeployment=false /p:ScriptDatabaseOptions=true `
        /p:IgnorePermissions=true /p:IgnoreUserSettingsObjects=true 2>&1 | Select-Object -Last 3 | ForEach-Object { "  $_" }
    if ($LASTEXITCODE -ne 0) { throw "Publishing $db failed." }
}

Write-Host '== 1b. Align view text and generated constraint names with the server'
& "$PSScriptRoot\align-mirror.ps1"

Write-Host '== 2. InsureEdge_App_DEV'
if ((Invoke-Sql $master "SELECT COUNT(*) FROM sys.databases WHERE name = N'InsureEdge_App_DEV'" -Scalar) -eq 0) {
    [void](Invoke-Sql $master 'CREATE DATABASE [InsureEdge_App_DEV] COLLATE SQL_Latin1_General_CP1_CI_AS')
}
$app = Get-LocalConnectionString 'InsureEdge_App_DEV'
Invoke-SqlFile $app "$root\mssql-app\001_synonyms.sql"
Invoke-SqlFile $app "$root\mssql-app\002_app_schema.sql"
Invoke-SqlFile $app "$root\mssql-app\004_raw_sql_tables.sql"
Invoke-SqlFile $app "$root\mssql-app\008_upgrade_worksheet.sql"
# Report catalogue seed lives in the API project (embedded there and re-applied at API startup).
Invoke-SqlFile $app "$(Split-Path $root)\Backend\src\InsureEdge.API\Database\005_report_catalog_seed.sql"

if (-not $SkipSeed) {
    Write-Host '== 3. Reference data, companion rows, admin user'
    & "$PSScriptRoot\seed-reference-data.ps1"
    Invoke-SqlFile $app "$root\mssql-app\007_product_catalog_seed.sql"   # needs SYS.Product from the reference seed
    Invoke-SqlFile $app "$root\mssql-app\003_sync_companions.sql"
    if (-not $env:SEED_ADMIN_PASSWORD) { Write-Warning '  SEED_ADMIN_PASSWORD not set; admin user not created.' }
    else {
        $env:APP_DB_CONNECTION = $app
        dotnet run --project "$root\tools\ModelDump" -- seed-admin
        Remove-Item Env:APP_DB_CONNECTION
        # New-app screen catalogue + Administrators group for the local admin (option A, local dev only)
        Invoke-SqlFile $app "$root\mssql-app\006_local_screens_and_admin.sql"
    }
}

if (-not $SkipVerify) {
    Write-Host '== 4. Verify mirrors against the legacy server'
    & "$PSScriptRoot\verify-mirror.ps1"
}
