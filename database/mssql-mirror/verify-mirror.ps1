# Proves the local InsureEdge_DEV / InsureEdge_System_DEV are structurally identical to the legacy server.
# Compares catalogue metadata (read-only on both sides): tables, columns (position in column order, type, length, precision, scale,
# nullability, identity, collation, computed), primary/unique keys, foreign keys, indexes, default and check
# constraints, and the text of views, procedures and functions. Exit code 0 = identical.
. "$PSScriptRoot\db-common.ps1"

$metadataSql = @'
SELECT 'TABLE' k, (s.name COLLATE DATABASE_DEFAULT) + '.' + (t.name COLLATE DATABASE_DEFAULT) v FROM sys.tables t JOIN sys.schemas s ON s.schema_id = t.schema_id WHERE t.is_ms_shipped = 0
UNION ALL
SELECT 'COLUMN', (s.name COLLATE DATABASE_DEFAULT) + '.' + (t.name COLLATE DATABASE_DEFAULT) + '.' + (c.name COLLATE DATABASE_DEFAULT) + ' #' + CAST(ROW_NUMBER() OVER (PARTITION BY c.object_id ORDER BY c.column_id) AS varchar) + ' ' + (ty.name COLLATE DATABASE_DEFAULT)
     + '(' + CAST(c.max_length AS varchar) + ',' + CAST(c.precision AS varchar) + ',' + CAST(c.scale AS varchar) + ')'
     + CASE WHEN c.is_nullable = 1 THEN ' NULL' ELSE ' NOT NULL' END + CASE WHEN c.is_identity = 1 THEN ' IDENTITY' ELSE '' END
     + CASE WHEN c.is_computed = 1 THEN ' COMPUTED' ELSE '' END + ' ' + ISNULL((c.collation_name COLLATE DATABASE_DEFAULT), '')
FROM sys.columns c JOIN sys.tables t ON t.object_id = c.object_id JOIN sys.schemas s ON s.schema_id = t.schema_id
JOIN sys.types ty ON ty.user_type_id = c.user_type_id WHERE t.is_ms_shipped = 0
UNION ALL
SELECT 'INDEX', (OBJECT_NAME(i.object_id) COLLATE DATABASE_DEFAULT) + ' ' + ISNULL((i.name COLLATE DATABASE_DEFAULT), '(heap)') + ' ' + (i.type_desc COLLATE DATABASE_DEFAULT)
     + CASE WHEN i.is_primary_key = 1 THEN ' PK' WHEN i.is_unique_constraint = 1 THEN ' UQ' WHEN i.is_unique = 1 THEN ' UNIQUE' ELSE '' END
     + ' (' + STUFF((SELECT ',' + (COL_NAME(ic.object_id, ic.column_id) COLLATE DATABASE_DEFAULT) + CASE WHEN ic.is_descending_key = 1 THEN ' DESC' ELSE '' END
                     + CASE WHEN ic.is_included_column = 1 THEN ' INCL' ELSE '' END
                     FROM sys.index_columns ic WHERE ic.object_id = i.object_id AND ic.index_id = i.index_id
                     ORDER BY ic.key_ordinal, ic.index_column_id FOR XML PATH('')), 1, 1, '') + ')' + ISNULL(' WHERE ' + (i.filter_definition COLLATE DATABASE_DEFAULT), '')
FROM sys.indexes i JOIN sys.tables t ON t.object_id = i.object_id WHERE t.is_ms_shipped = 0 AND i.type > 0
UNION ALL
SELECT 'FK', (f.name COLLATE DATABASE_DEFAULT) + ' ' + (OBJECT_NAME(f.parent_object_id) COLLATE DATABASE_DEFAULT) + '(' + STUFF((SELECT ',' + (COL_NAME(fc.parent_object_id, fc.parent_column_id) COLLATE DATABASE_DEFAULT) FROM sys.foreign_key_columns fc WHERE fc.constraint_object_id = f.object_id ORDER BY fc.constraint_column_id FOR XML PATH('')), 1, 1, '')
     + ') -> ' + (OBJECT_NAME(f.referenced_object_id) COLLATE DATABASE_DEFAULT) + '(' + STUFF((SELECT ',' + (COL_NAME(fc.referenced_object_id, fc.referenced_column_id) COLLATE DATABASE_DEFAULT) FROM sys.foreign_key_columns fc WHERE fc.constraint_object_id = f.object_id ORDER BY fc.constraint_column_id FOR XML PATH('')), 1, 1, '')
     + ') ' + (f.delete_referential_action_desc COLLATE DATABASE_DEFAULT) + '/' + (f.update_referential_action_desc COLLATE DATABASE_DEFAULT) + CASE WHEN f.is_disabled = 1 THEN ' DISABLED' ELSE '' END
FROM sys.foreign_keys f
UNION ALL
SELECT 'DEFAULT', (OBJECT_NAME(d.parent_object_id) COLLATE DATABASE_DEFAULT) + '.' + (COL_NAME(d.parent_object_id, d.parent_column_id) COLLATE DATABASE_DEFAULT) + ' = ' + (d.definition COLLATE DATABASE_DEFAULT) FROM sys.default_constraints d
UNION ALL
SELECT 'CHECK', (OBJECT_NAME(c.parent_object_id) COLLATE DATABASE_DEFAULT) + ' ' + (c.name COLLATE DATABASE_DEFAULT) + ' ' + (c.definition COLLATE DATABASE_DEFAULT) FROM sys.check_constraints c
UNION ALL
SELECT 'MODULE', (o.type_desc COLLATE DATABASE_DEFAULT) + ' ' + (s.name COLLATE DATABASE_DEFAULT) + '.' + (o.name COLLATE DATABASE_DEFAULT) + ' sha1=' + CONVERT(varchar(64), HASHBYTES('SHA1', REPLACE(REPLACE(m.definition, CHAR(13), ''), CHAR(10), '')), 2)
FROM sys.sql_modules m JOIN sys.objects o ON o.object_id = m.object_id JOIN sys.schemas s ON s.schema_id = o.schema_id WHERE o.is_ms_shipped = 0
'@

$total = 0
foreach ($db in 'InsureEdge_System_DEV', 'InsureEdge_DEV') {
    $remote = (Invoke-Sql (Get-LegacyConnectionString $db) $metadataSql).Rows | ForEach-Object { "$($_.k)|$($_.v)" }
    $local = (Invoke-Sql (Get-LocalConnectionString $db) $metadataSql).Rows | ForEach-Object { "$($_.k)|$($_.v)" }
    $diff = Compare-Object ($remote | Sort-Object) ($local | Sort-Object)
    $counts = $local | Group-Object { ($_ -split '\|')[0] } | ForEach-Object { "$($_.Name)=$($_.Count)" }
    Write-Host "== $db : $($remote.Count) items on server, $($local.Count) local ($($counts -join ', '))"
    foreach ($d in $diff) { Write-Host ("   {0} {1}" -f $(if ($d.SideIndicator -eq '<=') { 'ONLY ON SERVER:' } else { 'ONLY LOCAL:    ' }), $d.InputObject) }
    $total += @($diff).Count
}
if ($total -eq 0) { Write-Host 'IDENTICAL: 0 differences.' -ForegroundColor Green; exit 0 }
Write-Host "$total differences." -ForegroundColor Red; exit 1

