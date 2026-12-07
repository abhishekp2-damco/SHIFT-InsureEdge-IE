# Makes the published mirrors byte-identical to the legacy server where SqlPackage cannot:
#   - views/procedures: recreated from the server's exact stored definition text. SqlPackage trims trailing
#     whitespace, and a view renamed on the server (sp_rename) still carries its old name in its stored text,
#     so it is created under that old name and renamed, exactly as happened on the server.
#   - system-named constraints (e.g. PK__HexCat_R__3214EC27...): SQL Server generates a random suffix on each
#     create, so the local ones are renamed to the server's names.
# Read-only on the legacy server. Safe to re-run.
. "$PSScriptRoot\db-common.ps1"

$moduleSql = @'
SELECT o.name, o.type, m.definition FROM sys.sql_modules m JOIN sys.objects o ON o.object_id = m.object_id
WHERE o.is_ms_shipped = 0
'@
$constraintSql = @'
SELECT OBJECT_NAME(k.parent_object_id) AS tbl, k.name, k.type
FROM sys.key_constraints k WHERE k.is_system_named = 1
UNION ALL
SELECT OBJECT_NAME(d.parent_object_id) + '.' + COL_NAME(d.parent_object_id, d.parent_column_id), d.name, d.type
FROM sys.default_constraints d WHERE d.is_system_named = 1
UNION ALL
SELECT OBJECT_NAME(f.parent_object_id) + '>' + OBJECT_NAME(f.referenced_object_id), f.name, f.type
FROM sys.foreign_keys f WHERE f.is_system_named = 1
'@

foreach ($db in 'InsureEdge_System_DEV', 'InsureEdge_DEV') {
    $src = Get-LegacyConnectionString $db; $dst = Get-LocalConnectionString $db
    Write-Host "== $db"

    # --- modules -------------------------------------------------------------------------------
    $remote = @{}; foreach ($r in (Invoke-Sql $src $moduleSql).Rows) { $remote[$r.name] = $r }
    $local = @{};  foreach ($r in (Invoke-Sql $dst $moduleSql).Rows) { $local[$r.name] = $r }
    foreach ($name in $remote.Keys) {
        $want = [string]$remote[$name].definition
        if ($local.ContainsKey($name) -and [string]$local[$name].definition -ceq $want) { continue }
        $kind = if ($remote[$name].type.Trim() -eq 'P') { 'PROCEDURE' } else { 'VIEW' }
        # name written inside the stored text (differs from the object name after a server-side sp_rename)
        $textName = [regex]::Match($want, "(?is)\bCREATE\s+(?:OR\s+ALTER\s+)?(?:VIEW|PROC(?:EDURE)?)\s+(?:\[?dbo\]?\.)?\[?([^\s\]\(]+)\]?").Groups[1].Value
        [void](Invoke-Sql $dst "IF OBJECT_ID(N'dbo.[$name]') IS NOT NULL DROP $kind [dbo].[$name];")
        if ($textName -and $textName -ne $name) {
            [void](Invoke-Sql $dst "IF OBJECT_ID(N'dbo.[$textName]') IS NOT NULL DROP $kind [dbo].[$textName];")
        }
        [void](Invoke-Sql $dst $want)
        if ($textName -and $textName -ne $name) {
            [void](Invoke-Sql $dst "EXEC sp_rename N'dbo.$textName', N'$name';")
            Write-Host "  recreated $kind $name (created as $textName, then renamed, as on the server)"
        } else { Write-Host "  recreated $kind $name from the server's exact text" }
    }

    # --- system-named constraints --------------------------------------------------------------
    $remoteC = @{}; foreach ($r in (Invoke-Sql $src $constraintSql).Rows) { $remoteC["$($r.type.Trim())|$($r.tbl)"] = $r.name }
    foreach ($r in (Invoke-Sql $dst $constraintSql).Rows) {
        $key = "$($r.type.Trim())|$($r.tbl)"
        $want = $remoteC[$key]
        if ($want -and $want -ne $r.name) {
            [void](Invoke-Sql $dst "EXEC sp_rename N'dbo.[$($r.name)]', N'$want', N'OBJECT';")
            Write-Host "  renamed constraint $($r.name) -> $want"
        }
    }
}
