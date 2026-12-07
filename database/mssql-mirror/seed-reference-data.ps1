# Seeds reference data only (no client, policy, claim or personal data):
#   1. Legacy lookup/config tables copied from the legacy DEV server (read-only) into the local mirrors.
#   2. App-only lookup tables in InsureEdge_App_DEV copied from the current local PostgreSQL database.
# Safe to re-run: tables that already have rows are skipped.
param(
    [string]$PgHost = 'localhost', [string]$PgDatabase = 'insuredge', [string]$PgUser = 'postgres',
    [string]$Psql = 'C:\Program Files\PostgreSQL\18\bin\psql.exe'
)
. "$PSScriptRoot\db-common.ps1"

# Parents before children. Tables whose foreign keys point at data we do not copy are reported and skipped.
$legacyReference = [ordered]@{
    InsureEdge_System_DEV = @('Country', 'State', 'Module', 'AppScreen', 'Product', 'InsuranceProduct')
    InsureEdge_DEV        = @('ClaimCoverage', 'CauseOfLossGroup', 'CauseOfLossDescription', 'CauseOfLossGroupDescription',
                              'Configuration', 'ConfigurationValue', 'PolicyDropdownConfiguration',
                              'HBRater_ExcessFloodCoverage', 'HBRater_HRHexzone', 'HBRater_LRHexzones',
                              'HBRater_RatingWildfire', 'HBRater_StateTaxSheet',
                              'StateSpecificDataTable', 'StateSpecificPolicyDocuments')
}

Write-Host '== Legacy reference tables (legacy server -> local mirror)'
foreach ($db in $legacyReference.Keys) {
    $src = Get-LegacyConnectionString $db; $dst = Get-LocalConnectionString $db
    foreach ($t in $legacyReference[$db]) {
        $existing = Invoke-Sql $dst "SELECT COUNT(*) FROM [dbo].[$t]" -Scalar
        if ($existing -gt 0) { Write-Host "  $db.$t already has $existing rows, skipped"; continue }
        $srcCn = New-Object System.Data.SqlClient.SqlConnection $src
        try {
            $srcCn.Open(); $cmd = $srcCn.CreateCommand(); $cmd.CommandText = "SELECT * FROM [dbo].[$t]"; $cmd.CommandTimeout = 600
            $reader = $cmd.ExecuteReader()
            $opts = [System.Data.SqlClient.SqlBulkCopyOptions]::KeepIdentity -bor [System.Data.SqlClient.SqlBulkCopyOptions]::CheckConstraints -bor [System.Data.SqlClient.SqlBulkCopyOptions]::KeepNulls
            $bulk = New-Object System.Data.SqlClient.SqlBulkCopy($dst, $opts)
            $bulk.DestinationTableName = "[dbo].[$t]"; $bulk.BulkCopyTimeout = 600; $bulk.BatchSize = 5000
            for ($i = 0; $i -lt $reader.FieldCount; $i++) { [void]$bulk.ColumnMappings.Add($reader.GetName($i), $reader.GetName($i)) }
            $bulk.WriteToServer($reader); $reader.Close(); $bulk.Close()
            Write-Host ("  {0}.{1}: {2} rows" -f $db, $t, (Invoke-Sql $dst "SELECT COUNT(*) FROM [dbo].[$t]" -Scalar))
        }
        catch { Write-Warning "  $db.$t skipped: $($_.Exception.Message)" }
        finally { $srcCn.Close() }
    }
}

# App lookup tables: PostgreSQL table -> InsureEdge_App_DEV table. Columns are matched by name ignoring "_" and case.
$appLookups = [ordered]@{
    cause_of_loss = 'CauseOfLoss'; consequence_of_loss = 'ConsequenceOfLoss'; coverage_type = 'CoverageType'
    impacted_asset = 'ImpactedAsset'; claim_initiation_channel = 'ClaimInitiationChannel'
    policy_transaction_type = 'PolicyTransactionType'; policy_configurations_requested_by = 'PolicyConfigurationRequestedBy'
}
Write-Host '== App lookup tables (local PostgreSQL -> InsureEdge_App_DEV)'
if (-not $env:PGPASSWORD) { Write-Warning '  PGPASSWORD not set; skipping PostgreSQL lookups.' }
else {
    $app = Get-LocalConnectionString 'InsureEdge_App_DEV'
    foreach ($pg in $appLookups.Keys) {
        $t = $appLookups[$pg]
        if ((Invoke-Sql $app "SELECT COUNT(*) FROM [dbo].[$t]" -Scalar) -gt 0) { Write-Host "  $t already seeded, skipped"; continue }
        $csv = & $Psql -h $PgHost -U $PgUser -d $PgDatabase -c "\copy (SELECT * FROM $pg) TO STDOUT WITH CSV HEADER" 2>&1
        if ($LASTEXITCODE -ne 0) { Write-Warning "  $pg could not be read: $csv"; continue }
        $rows = @($csv | ConvertFrom-Csv)
        if (-not $rows) { Write-Host "  $pg is empty"; continue }
        $targetCols = (Invoke-Sql $app "SELECT name, is_identity FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.[$t]')").Rows
        $map = @{}; foreach ($c in $targetCols) { $map[($c.name -replace '_', '').ToLower()] = $c }
        $pairs = foreach ($p in $rows[0].PSObject.Properties.Name) { $tc = $map[($p -replace '_', '').ToLower()]; if ($tc) { [pscustomobject]@{ Src = $p; Dst = $tc.name; Identity = $tc.is_identity } } }
        $hasIdentity = @($pairs | Where-Object Identity).Count -gt 0
        $sb = New-Object Text.StringBuilder
        if ($hasIdentity) { [void]$sb.AppendLine("SET IDENTITY_INSERT [dbo].[$t] ON;") }
        foreach ($r in $rows) {
            $vals = foreach ($p in $pairs) { $v = $r.($p.Src); if ($v -eq '') { 'NULL' } elseif ($v -in 't', 'f') { if ($v -eq 't') { '1' } else { '0' } } else { "N'" + $v.Replace("'", "''") + "'" } }
            [void]$sb.AppendLine("INSERT INTO [dbo].[$t] ($(($pairs | ForEach-Object { "[$($_.Dst)]" }) -join ', ')) VALUES ($($vals -join ', '));")
        }
        if ($hasIdentity) { [void]$sb.AppendLine("SET IDENTITY_INSERT [dbo].[$t] OFF;") }
        [void](Invoke-Sql $app $sb.ToString())
        Write-Host "  ${t}: $($rows.Count) rows from $pg"
    }
}
