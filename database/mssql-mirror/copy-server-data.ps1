# Copies ALL rows from the legacy OutSystems DEV server into the local mirrors, replacing the local rows, then
# rebuilds what the new app needs on top of them in InsureEdge_App_DEV. Safe to re-run (each run is a fresh copy).
#
#   1. InsureEdge_System_DEV and InsureEdge_DEV: every table is emptied and refilled from the server (same Ids).
#      Foreign keys are switched off during the copy and switched back on in the state they had before.
#   2. InsureEdge_App_DEV: companion rows (*_App) and app tables that hold business data (submissions, temp claim
#      rows, generated reports, ...) are emptied, because their Ids pointed at the old local rows. Lookup and
#      catalogue tables are kept.
#   3. Rebuild: report catalogue, product catalogue, companion rows (003) with ClientId taken from the parent
#      policy/claim/intermediary (010), the new app's screens + Administrators/Producers groups (006), and logins.
#
# The server is only read (SELECT); nothing is written there.
# Needs: LEGACY_SQL_PASSWORD, local connection settings (see db-common.ps1), and for the logins:
#   SEED_ADMIN_PASSWORD   password for admin@insureedge.local (created on client SEED_CLIENT_ID)
#   SEED_CLIENT_ID        server client the admin and groups belong to (default 1)
param(
    [string[]]$Databases = @('InsureEdge_System_DEV', 'InsureEdge_DEV'),
    [switch]$SkipCopy, [switch]$SkipRebuild
)
. "$PSScriptRoot\db-common.ps1"
$root = Split-Path $PSScriptRoot -Parent
$app = Get-LocalConnectionString 'InsureEdge_App_DEV'
$clientId = if ($env:SEED_CLIENT_ID) { [long]$env:SEED_CLIENT_ID } else { 1 }
$sw = [Diagnostics.Stopwatch]::StartNew()

if (-not $SkipCopy) {
    foreach ($db in $Databases) {
        Write-Host "== Copy $db (server -> local)"
        $src = Get-LegacyConnectionString $db
        $dst = Get-LocalConnectionString $db
        $tables = (Invoke-Sql $dst "SELECT name FROM sys.tables WHERE schema_id = 1 AND is_ms_shipped = 0 ORDER BY name").Rows | ForEach-Object { $_.name }
        $serverTables = (Invoke-Sql $src "SELECT name FROM sys.tables WHERE schema_id = 1 AND is_ms_shipped = 0").Rows | ForEach-Object { $_.name }
        $missing = @($tables | Where-Object { $_ -notin $serverTables })
        if ($missing) { throw "Tables missing on the server: $($missing -join ', '). Run verify-mirror.ps1 first." }

        # Remember each foreign key's state so it can be restored exactly (the mirror must stay identical).
        $fks = (Invoke-Sql $dst @"
SELECT OBJECT_NAME(parent_object_id) AS tbl, name, is_disabled, is_not_trusted
FROM sys.foreign_keys WHERE schema_id = 1
"@).Rows
        [void](Invoke-Sql $dst "EXEC sp_MSforeachtable 'ALTER TABLE ? NOCHECK CONSTRAINT ALL';")

        foreach ($t in $tables) { [void](Invoke-Sql $dst "DELETE FROM [dbo].[$t];" -Timeout 1800) }
        Write-Host "  emptied $($tables.Count) tables"

        foreach ($t in $tables) {
            # Columns that can be written (no computed or rowversion columns), matched by name.
            $cols = (Invoke-Sql $dst @"
SELECT c.name FROM sys.columns c
WHERE c.object_id = OBJECT_ID(N'dbo.[$t]') AND c.is_computed = 0 AND c.system_type_id <> 189
ORDER BY c.column_id
"@).Rows | ForEach-Object { $_.name }
            $select = "SELECT " + (($cols | ForEach-Object { "[$_]" }) -join ', ') + " FROM [dbo].[$t]"
            $hasIdentity = [int](Invoke-Sql $dst "SELECT COUNT(*) FROM sys.identity_columns WHERE object_id = OBJECT_ID(N'dbo.[$t]')" -Scalar) -gt 0
            if ($hasIdentity) { [void](Invoke-Sql $dst "DBCC CHECKIDENT (N'dbo.[$t]', RESEED, 0) WITH NO_INFOMSGS;") }

            $srcCn = New-Object System.Data.SqlClient.SqlConnection $src
            try {
                $srcCn.Open()
                $cmd = $srcCn.CreateCommand(); $cmd.CommandText = $select; $cmd.CommandTimeout = 0
                $reader = $cmd.ExecuteReader([System.Data.CommandBehavior]::SequentialAccess)
                $opts = [System.Data.SqlClient.SqlBulkCopyOptions]::KeepIdentity -bor [System.Data.SqlClient.SqlBulkCopyOptions]::KeepNulls -bor [System.Data.SqlClient.SqlBulkCopyOptions]::TableLock
                $bulk = New-Object System.Data.SqlClient.SqlBulkCopy($dst, $opts)
                $bulk.DestinationTableName = "[dbo].[$t]"; $bulk.BulkCopyTimeout = 0; $bulk.BatchSize = 5000; $bulk.EnableStreaming = $true
                foreach ($c in $cols) { [void]$bulk.ColumnMappings.Add($c, $c) }
                $bulk.WriteToServer($reader); $reader.Close(); $bulk.Close()
            }
            finally { $srcCn.Close() }
            # After an Id-preserving copy the next new row must get an Id above the server's highest one.
            if ($hasIdentity) { [void](Invoke-Sql $dst "DBCC CHECKIDENT (N'dbo.[$t]', RESEED) WITH NO_INFOMSGS;") }
            $n = Invoke-Sql $dst "SELECT COUNT_BIG(*) FROM [dbo].[$t]" -Scalar
            if ($n -gt 0) { Write-Host ("  {0,-45} {1,10:N0}" -f $t, $n) }
        }

        # Foreign keys back on, as they were: trusted ones are re-checked against the copied rows.
        foreach ($fk in $fks) {
            $sql = if ($fk.is_disabled) { $null }
                   elseif ($fk.is_not_trusted) { "ALTER TABLE [dbo].[$($fk.tbl)] CHECK CONSTRAINT [$($fk.name)];" }
                   else { "ALTER TABLE [dbo].[$($fk.tbl)] WITH CHECK CHECK CONSTRAINT [$($fk.name)];" }
            if ($sql) {
                try { [void](Invoke-Sql $dst $sql -Timeout 1800) }
                catch { Write-Warning "  $($fk.name): server rows break this key, left switched on but untrusted. $($_.Exception.Message)"
                        [void](Invoke-Sql $dst "ALTER TABLE [dbo].[$($fk.tbl)] CHECK CONSTRAINT [$($fk.name)];") }
            }
        }
    }

    Write-Host '== Clear app rows that pointed at the old local data (InsureEdge_App_DEV)'
    # Kept: lookups and catalogues that do not depend on legacy row Ids (or are rebuilt from the copied reference data).
    $keep = @('CauseOfLoss', 'ConsequenceOfLoss', 'CoverageType', 'ImpactedAsset', 'ClaimInitiationChannel',
              'PolicyTransactionType', 'PolicyConfigurationRequestedBy', 'InsuranceProductCatalog', 'InsuranceSubProduct',
              'ReportCard', 'ReportGroup', 'ReportItem')
    $appTables = (Invoke-Sql $app "SELECT name FROM sys.tables WHERE schema_id = 1 AND is_ms_shipped = 0").Rows | ForEach-Object { $_.name }
    $clear = @($appTables | Where-Object { $_ -notin $keep })
    [void](Invoke-Sql $app "EXEC sp_MSforeachtable 'ALTER TABLE ? NOCHECK CONSTRAINT ALL';")
    foreach ($t in $clear) {
        $n = Invoke-Sql $app "SELECT COUNT_BIG(*) FROM [dbo].[$t]" -Scalar
        if ($n -gt 0) { [void](Invoke-Sql $app "DELETE FROM [dbo].[$t];"); Write-Host "  $t ($n rows)" }
    }
    [void](Invoke-Sql $app "EXEC sp_MSforeachtable 'ALTER TABLE ? WITH CHECK CHECK CONSTRAINT ALL';")
}

if (-not $SkipRebuild) {
    Write-Host '== Rebuild app data on top of the copied rows'
    Invoke-SqlFile $app "$(Split-Path $root)\Backend\src\InsureEdge.API\Database\005_report_catalog_seed.sql"
    Invoke-SqlFile $app "$root\mssql-app\007_product_catalog_seed.sql"
    Invoke-SqlFile $app "$root\mssql-app\003_sync_companions.sql"
    Invoke-SqlFile $app "$root\mssql-app\010_companion_client_ids.sql"

    # Local admin on the chosen server client (server users have no password the new app can check).
    $adminExists = [int](Invoke-Sql $app "SELECT COUNT(*) FROM [User] WHERE Email = N'admin@insureedge.local'" -Scalar) -gt 0
    if (-not $adminExists) {
        if (-not $env:SEED_ADMIN_PASSWORD) { throw 'Set SEED_ADMIN_PASSWORD to create admin@insureedge.local.' }
        $env:APP_DB_CONNECTION = $app; $env:SEED_CLIENT_ID = "$clientId"
        dotnet run --project "$root\tools\ModelDump" -- seed-admin
        if ($LASTEXITCODE -ne 0) { throw 'seed-admin failed.' }
        Remove-Item Env:APP_DB_CONNECTION
    }
    Invoke-SqlFile $app "$root\mssql-app\006_local_screens_and_admin.sql"
    Invoke-SqlFile $app "$root\mssql-app\011_server_data_logins.sql"
    # SOTP-146/177: Client Rights companion rows (after every ScreenPermissions insert above) and the LOB master (after 007).
    Invoke-SqlFile $app "$root\mssql-app\012_client_rights.sql"
    Invoke-SqlFile $app "$root\mssql-app\013_lob_sub_products_master.sql"
    Invoke-SqlFile $app "$root\mssql-app\014_tranzpay_columns.sql"   # Tranzpay columns on PolicyPaymentTransaction_App
    Invoke-SqlFile $app "$root\mssql-app\015_state_documents.sql"    # Go-Live WP-0: state document lookup
    Invoke-SqlFile $app "$root\mssql-app\016_document_package_parts.sql"    # Go-Live WP-0: document package parts
    Invoke-SqlFile $app "$root\mssql-app\017_policy_email_templates.sql"    # Go-Live WP-0: policy email templates
    Invoke-SqlFile $app "$root\mssql-app\020_golive_document_packages.sql"  # Go-Live WP-1: quote and policy packages
    Invoke-SqlFile $app "$root\mssql-app\030_cancellation_email_template.sql"  # Go-Live WP-2: cancellation email
    Invoke-SqlFile $app "$root\mssql-app\040_do_not_renew_notices.sql"  # Go-Live WP-3: do not renew notices
    Invoke-SqlFile $app "$root\mssql-app\050_pending_cancellation.sql"  # Go-Live WP-4: pending cancellation
}
Write-Host ("Done in {0:N0} s." -f $sw.Elapsed.TotalSeconds)
