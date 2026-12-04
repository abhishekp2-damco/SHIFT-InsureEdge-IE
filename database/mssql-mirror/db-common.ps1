# Shared helpers for the SQL Server mirror scripts. Dot-source this file.
# Connection settings come from environment variables (or database/mssql-mirror/.env.mssql), never from files in git:
#   LOCAL_SQL_SERVER     default "localhost,14330" (Docker); use "localhost" for a native default instance
#   LOCAL_SQL_USER       default "sa"   (ignored when LOCAL_SQL_INTEGRATED=1)
#   LOCAL_SQL_PASSWORD   required unless LOCAL_SQL_INTEGRATED=1
#   LOCAL_SQL_INTEGRATED set to 1 to use Windows authentication for the local server
#   LEGACY_SQL_SERVER    default "172.29.23.155,1433"  (OutSystems DEV server, used read-only)
#   LEGACY_SQL_USER      default "insure-outsystemscloud"
#   LEGACY_SQL_PASSWORD  required for steps that read the legacy server
$ErrorActionPreference = 'Stop'

$envFile = Join-Path $PSScriptRoot '.env.mssql'
if (Test-Path $envFile) {
    foreach ($line in Get-Content $envFile) {
        if ($line -match '^\s*([A-Z_]+)\s*=\s*(.*)\s*$' -and -not [Environment]::GetEnvironmentVariable($Matches[1])) {
            [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2])
        }
    }
}

function Get-LocalConnectionString([string]$Database = 'master') {
    $b = New-Object System.Data.SqlClient.SqlConnectionStringBuilder
    $b['Data Source'] = if ($env:LOCAL_SQL_SERVER) { $env:LOCAL_SQL_SERVER } else { 'localhost,14330' }
    $b['Initial Catalog'] = $Database
    if ($env:LOCAL_SQL_INTEGRATED -eq '1') { $b['Integrated Security'] = $true }
    else {
        if (-not $env:LOCAL_SQL_PASSWORD) { throw 'Set LOCAL_SQL_PASSWORD (or LOCAL_SQL_INTEGRATED=1).' }
        $b['User ID'] = if ($env:LOCAL_SQL_USER) { $env:LOCAL_SQL_USER } else { 'sa' }
        $b['Password'] = $env:LOCAL_SQL_PASSWORD
    }
    $b['TrustServerCertificate'] = $true; $b['Encrypt'] = $true; $b['Connect Timeout'] = 15
    $b.ConnectionString
}

function Get-LegacyConnectionString([string]$Database) {
    if (-not $env:LEGACY_SQL_PASSWORD) { throw 'Set LEGACY_SQL_PASSWORD to read from the legacy server.' }
    $b = New-Object System.Data.SqlClient.SqlConnectionStringBuilder
    $b['Data Source'] = if ($env:LEGACY_SQL_SERVER) { $env:LEGACY_SQL_SERVER } else { '172.29.23.155,1433' }
    $b['Initial Catalog'] = $Database
    $b['User ID'] = if ($env:LEGACY_SQL_USER) { $env:LEGACY_SQL_USER } else { 'insure-outsystemscloud' }
    $b['Password'] = $env:LEGACY_SQL_PASSWORD
    $b['TrustServerCertificate'] = $true; $b['Encrypt'] = $true; $b['Connect Timeout'] = 15
    $b['ApplicationIntent'] = 'ReadOnly'
    $b.ConnectionString
}

function Invoke-Sql([string]$ConnectionString, [string]$Sql, [switch]$Scalar, [int]$Timeout = 300) {
    $cn = New-Object System.Data.SqlClient.SqlConnection $ConnectionString
    try {
        $cn.Open(); $cmd = $cn.CreateCommand(); $cmd.CommandText = $Sql; $cmd.CommandTimeout = $Timeout
        if ($Scalar) { return $cmd.ExecuteScalar() }
        $t = New-Object System.Data.DataTable; $t.Load($cmd.ExecuteReader()); return , $t
    } finally { $cn.Close() }
}

# Runs a .sql file batch by batch (split on GO lines), like sqlcmd.
function Invoke-SqlFile([string]$ConnectionString, [string]$Path) {
    $text = Get-Content $Path -Raw
    $batches = [regex]::Split($text, '(?m)^\s*GO\s*$') | Where-Object { $_.Trim() }
    $cn = New-Object System.Data.SqlClient.SqlConnection $ConnectionString
    try {
        $cn.Open(); $i = 0
        foreach ($batch in $batches) {
            $i++; $cmd = $cn.CreateCommand(); $cmd.CommandText = $batch; $cmd.CommandTimeout = 600
            try { [void]$cmd.ExecuteNonQuery() }
            catch {
                $msg = if ($_.Exception.InnerException) { $_.Exception.InnerException.Message } else { $_.Exception.Message }
                throw "$(Split-Path $Path -Leaf) batch $i failed: $msg`n$($batch.Substring(0, [math]::Min(300, $batch.Length)))"
            }
        }
        Write-Host "  ran $(Split-Path $Path -Leaf) ($i batches)"
    } finally { $cn.Close() }
}
