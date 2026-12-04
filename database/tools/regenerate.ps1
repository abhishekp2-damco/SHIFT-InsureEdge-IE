# Regenerates everything derived from the EF model. Run after changing an entity or InsureEdgeDbContext.
#   1. ModelDump json          -> mssql-mirror/ef-model.json   (original model, mapping switched off)
#   2. map-model.ps1           -> Backend/.../LegacyModelMapping.g.cs, mssql-mirror/mapping.json + mapping-report.md
#   3. ModelDump mssql-script  -> mssql-mirror/ef-create.sql   (model with the new mapping, validates it)
#   4. build-app-db.ps1        -> mssql-app/001..003 *.sql
$ErrorActionPreference = 'Stop'
$tools = $PSScriptRoot
$dump = Join-Path $tools 'ModelDump'
$mirror = Join-Path (Split-Path $tools) 'mssql-mirror'

function Invoke-Dump([string[]]$dumpArgs) {
    dotnet build $dump -v q -nologo | Out-Null
    if ($LASTEXITCODE -ne 0) { dotnet build $dump -v q -nologo; throw 'Build failed.' }
    dotnet (Join-Path $dump 'bin\Debug\net8.0\ModelDump.dll') @dumpArgs
    if ($LASTEXITCODE -ne 0) { throw "ModelDump $($dumpArgs -join ' ') failed." }
}

Write-Host '== 1. Dump original model'; Invoke-Dump @('json', (Join-Path $mirror 'ef-model.json'))
Write-Host '== 2. Map onto legacy schema'; & (Join-Path $tools 'map-model.ps1')
Write-Host '== 3. Validate SQL Server model'; Invoke-Dump @('mssql-script', (Join-Path $mirror 'ef-create.sql'))
Write-Host '== 4. App database scripts'; & (Join-Path $tools 'build-app-db.ps1')
