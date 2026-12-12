# Seeds reference data only (no client, policy, claim or personal data): legacy lookup/config tables copied
# from the legacy DEV server (read-only) into the local mirrors.
# The app-only lookup tables (CauseOfLoss, ConsequenceOfLoss, CoverageType, ImpactedAsset, ClaimInitiationChannel,
# PolicyTransactionType, PolicyConfigurationRequestedBy) come from mssql-app/009_dev_test_data.sql, so no local
# PostgreSQL database is needed.
# Safe to re-run: tables that already have rows are skipped.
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
