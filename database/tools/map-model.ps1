# Maps every EF entity (ef-model.json, produced by tools/ModelDump) onto the legacy SQL Server schema
# (the two extracted dacpacs) and decides, per entity:
#   - Legacy : maps onto a mirrored legacy table (reached through a synonym in InsureEdge_App_DEV)
#   - App    : becomes a table in InsureEdge_App_DEV
# and per property: legacy column (exact/normalised/alias match) or companion-table column.
# Output: mssql-mirror/mapping.json and mssql-mirror/mapping-report.md
param(
  [string]$Root = (Resolve-Path "$PSScriptRoot\..").Path
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Norm([string]$s) { ($s -replace '[_&\[\]" ]', '').ToLowerInvariant() }

# ---- 1. Legacy schema from the dacpacs -------------------------------------------------------
function Read-Dacpac([string]$path, [string]$db) {
  $z = [IO.Compression.ZipFile]::OpenRead($path)
  try { $sr = New-Object IO.StreamReader(($z.Entries | Where-Object Name -eq 'model.xml').Open()); [xml]$x = $sr.ReadToEnd(); $sr.Close() } finally { $z.Dispose() }
  $tables = @{}
  foreach ($t in $x.DataSchemaModel.Model.Element | Where-Object Type -eq 'SqlTable') {
    $tname = ($t.Name -split '\]\.\[')[-1].TrimEnd(']')
    $cols = New-Object System.Collections.Generic.List[object]
    $colRel = $t.Relationship | Where-Object Name -eq 'Columns'
    foreach ($ce in $colRel.Entry.Element) {
      $cname = ($ce.Name -split '\]\.\[')[-1].TrimEnd(']')
      $props = @{}; foreach ($p in $ce.Property) { $props[$p.Name] = $p.Value }
      $type = ''; $len = $null; $prec = $null; $scale = $null; $isMax = $false
      $ts = ($ce.Relationship | Where-Object Name -eq 'TypeSpecifier').Entry.Element
      if ($ts) {
        foreach ($p in $ts.Property) { switch ($p.Name) { 'Length' { $len = [int]$p.Value } 'Precision' { $prec = [int]$p.Value } 'Scale' { $scale = [int]$p.Value } 'IsMax' { $isMax = $p.Value -eq 'True' } } }
        $type = (($ts.Relationship | Where-Object Name -eq 'Type').Entry.References.Name).Trim('[', ']')
      }
      $cols.Add([pscustomobject]@{
          Name = $cname; Type = $type; Length = $(if ($isMax) { -1 } else { $len }); Precision = $prec; Scale = $scale
          Nullable = -not ($props['IsNullable'] -eq 'False'); Identity = $props['IsIdentity'] -eq 'True'
          Computed = $ce.Type -eq 'SqlComputedColumn'
        })
    }
    $tables[$tname] = [pscustomobject]@{ Db = $db; Name = $tname; Columns = $cols }
  }
  # default constraints: table.column that has a default
  $defaults = @{}
  foreach ($d in $x.DataSchemaModel.Model.Element | Where-Object Type -eq 'SqlDefaultConstraint') {
    $host_ = (($d.Relationship | Where-Object Name -eq 'DefiningTable').Entry.References.Name -split '\]\.\[')[-1].TrimEnd(']')
    $col = (($d.Relationship | Where-Object Name -eq 'ForColumn').Entry.References.Name -split '\]\.\[')[-1].TrimEnd(']')
    $defaults["$host_.$col"] = $true
  }
  foreach ($t in $tables.Values) { foreach ($c in $t.Columns) { $c | Add-Member HasDefault ([bool]$defaults["$($t.Name).$($c.Name)"]) } }
  $tables
}
$legacy = @{}
foreach ($pair in @(@('InsureEdge_DEV', 'DEV'), @('InsureEdge_System_DEV', 'SYS'))) {
  $tbls = Read-Dacpac "$Root\mssql-mirror\dacpac\$($pair[0]).dacpac" $pair[0]
  foreach ($k in $tbls.Keys) { $legacy["$($pair[1]).$k"] = $tbls[$k] }
}
$legacyByNorm = @{}; foreach ($k in $legacy.Keys) { $legacyByNorm[(Norm $legacy[$k].Name)] = $k }

# ---- 2. Entity -> legacy table ---------------------------------------------------------------
# Explicit decisions from the approved plan (group A) and code-only entities whose legacy twin has a different name.
$overrides = [ordered]@{
  LetterTemplate = 'DEV.Template'; LetterTemplateDocument = 'DEV.TemplateDocument'; LetterTemplateState = 'DEV.TemplateState'
  PolicyTransaction = 'DEV.PolicyTransactions'; TempAdjusterLicense = 'DEV.AdjusterLicense'
  CompanyProductAccess = 'SYS.CompanyProduct'; IntermediaryNrState = 'DEV.IntermediaryNonResidentState'
  CompanyAddress = 'SYS.Address'; CompanyContact = 'SYS.Contact'; ClientCompany = 'SYS.Company'
  ClaimAuthority = 'DEV.ClaimAuthority'; ClaimTask = 'DEV.Task'; QuoteDocument = $null; RenewalNotice = $null
  # The app's line-of-business catalogue corresponds to SYS.Product (parents + sub-products), not to the
  # same-named SYS.InsuranceProduct (a product-configuration table). It is an app table seeded from SYS.Product
  # with the same Ids (mssql-app/007_product_catalog_seed.sql).
  InsuranceProduct = $null
  # Worksheet reserves/payments are legacy tables whose FK requires legacy DEV.Worksheet as parent, so the
  # worksheet itself must live there too (an app-table worksheet broke every save with an FK violation).
  ClaimWorksheet = 'DEV.Worksheet'
}
# App tables whose entity name equals a legacy table/synonym name get a different table name.
$appTableNames = @{ InsuranceProduct = 'InsuranceProductCatalog' }
# Same column name, different meaning in the legacy table: keep the code's value in the companion table instead.
$semanticMismatch = @('UserPasswordReset.CodeHash', 'PolicyMortgage.ClientId', 'WorksheetPayment.PayeeName', 'LetterTemplate.LineOfBusiness', 'LetterTemplateDocument.DocumentFile', 'Note.NotesText')
# Lossless value converters (LegacyConverters.cs), keyed by "<CLR type>|<legacy SQL type>" or "<Entity>.<Property>".
$converters = @{
  'Int64|nvarchar' = 'LongAsString'; 'Decimal|nvarchar' = 'DecimalAsString'; 'DateOnly|nvarchar' = 'DateOnlyAsUtcText'
  'Int16|int' = 'ShortAsInt'; 'TimeOnly|nvarchar' = 'TimeOnlyAsLegacyText'; 'DateTimeOffset|date' = 'DateTimeOffsetAsDate'
  'Boolean|nvarchar' = 'BoolAsYesNo'; 'DateTimeOffset|datetime' = 'DateTimeOffsetAsDateTime'; 'DateTimeOffset|datetime2' = 'DateTimeOffsetAsDateTime'; 'DateOnly|datetime' = 'DateOnlyAsDateTime'; 'DateOnly|datetime2' = 'DateOnlyAsDateTime'; 'String|int' = 'StringAsInt'; 'String|date' = 'StringAsDate'; 'String|decimal' = 'StringAsDecimal'
  'Group.Status' = 'GroupStatusAsUpperText'; 'LetterTemplate.Status' = 'ActiveTextAsBit'
}
# Group A items that cannot share a legacy table with an entity that already maps there (EF allows one
# unrelated entity per table). They stay as app tables; the merge is listed as a follow-up decision.
$sharedTableDeferred = @{
  IntermediaryAddress = 'DEV.IntermediaryProducerAddress (already mapped by IntermediaryProducerAddress)'
  ProducerAddress = 'DEV.IntermediaryProducerAddress (already mapped by IntermediaryProducerAddress)'
  ClientOfficeContact = 'SYS.Contact (already mapped by CompanyContact)'
  IntermediaryScreenPermission = 'SYS.ScreenPermissions (already mapped by ScreenPermissions)'
}
# Known legacy misspellings / renames: normalised entity column -> normalised legacy column.
$aliases = @{
  'earthquake' = 'earhquake'; 'earthquakeex' = 'earhquakeex'; 'earthquakevalue' = 'earhquakevalue'; 'earthquakevalueex' = 'earhquakevalueex'
  'writingcompany' = 'writtingcompany'; 'federaltaxid' = 'fedraltaxid'; 'residentialstate' = 'residentalstate'
  'commissionpercentage' = 'comissionpercentage'; 'abbreviation' = 'abbriviation'; 'updatedon' = 'upatedon'
  'organisationtype' = 'oraganisationtype'; 'alttelephonenumber' = 'altertelephonenumber'; 'alttelephonenumbercc' = 'altertelephonenumbercc'
  'ispaymentrequiredtobind' = 'ispaymetrequiredtobind'; 'notestext' = 'notes'; 'intermediaryid' = 'intermediary'
  'codehash' = 'code'; 'statecode' = 'state'
}

# CLR type <-> legacy SQL type compatibility (can EF read/write this column with this property type?)
function Test-TypeCompat([string]$clr, [string]$sql) {
  $map = @{
    'Int64' = 'bigint|int|smallint|tinyint'; 'Int32' = 'int|smallint|tinyint'; 'Int16' = 'smallint|tinyint'
    'Decimal' = 'decimal|numeric|money|smallmoney'; 'Double' = 'float|real|decimal'
    'Boolean' = 'bit'; 'String' = 'nvarchar|varchar|nchar|char|text|ntext'
    'DateTime' = 'datetime|datetime2|smalldatetime|date'; 'DateOnly' = 'date'; 'DateTimeOffset' = 'datetimeoffset'
    'TimeOnly' = 'time'; 'TimeSpan' = 'time'; 'Byte[]' = 'varbinary|binary|image'; 'Guid' = 'uniqueidentifier'
  }
  if (-not $map.ContainsKey($clr)) { return $false }
  return $sql -match "^($($map[$clr]))$"
}

function Format-SqlType($c) {
  switch -Regex ($c.Type) {
    '^(nvarchar|varchar|nchar|char|varbinary|binary)$' { if ($c.Length -eq -1) { return "$($c.Type)(max)" } elseif ($c.Length) { return "$($c.Type)($($c.Length))" } else { return "$($c.Type)(1)" } }
    '^(decimal|numeric)$' { return "$($c.Type)($(if ($c.Precision) { $c.Precision } else { 18 }),$(if ($null -ne $c.Scale) { $c.Scale } else { 0 }))" }
    default { return $c.Type }
  }
}
# PostgreSQL store type (current model) -> SQL Server type, for app and companion columns.
function Convert-PgType([string]$pg, [string]$clr) {
  switch -Regex ($pg) {
    '^bigint$' { 'bigint' } '^integer$' { 'int' } '^smallint$' { 'smallint' } '^boolean$' { 'bit' } '^date$' { 'date' }
    '^(text|jsonb|json)$' { 'nvarchar(max)' } '^bytea$' { 'varbinary(max)' } '^uuid$' { 'uniqueidentifier' }
    '^time without time zone$' { 'time' }
    '^character varying\((\d+)\)$' { if ([int]$Matches[1] -le 4000) { "nvarchar($($Matches[1]))" } else { 'nvarchar(max)' } }
    '^character varying$' { 'nvarchar(max)' }
    '^numeric\((\d+),(\d+)\)$' { "decimal($([math]::Min(38,[int]$Matches[1])),$($Matches[2]))" }
    '^numeric$' { 'decimal(28,8)' }
    '^timestamp with time zone$' { if ($clr -eq 'DateTimeOffset') { 'datetimeoffset' } else { 'datetime2' } }
    '^timestamp without time zone$' { 'datetime2' }
    default { throw "Unmapped PostgreSQL type '$pg'" }
  }
}
function Get-ClrForSql([string]$sql) {
  switch -Regex ($sql) { '^(nvarchar|varchar|nchar|char|text|ntext)' { 'string' } '^bigint$' { 'long' } '^int$' { 'int' } '^smallint$' { 'short' } '^tinyint$' { 'byte' }
    '^bit$' { 'bool' } '^(datetime|datetime2|smalldatetime|date)$' { 'DateTime' } '^(decimal|numeric|money)' { 'decimal' } '^(varbinary|binary|image)' { 'byte[]' } '^time$' { 'TimeSpan' } '^float$' { 'double' } default { throw "No CLR type for $sql" } }
}

$model = Get-Content "$Root\mssql-mirror\ef-model.json" -Raw | ConvertFrom-Json
$legacyClaimed = @{}
$results = foreach ($e in $model) {
  $target = $null; $why = ''
  if ($sharedTableDeferred.ContainsKey($e.Entity)) { $why = "deferred: $($sharedTableDeferred[$e.Entity])" }
  elseif ($overrides.Contains($e.Entity)) { $target = $overrides[$e.Entity]; $why = if ($target) { 'plan group A / explicit' } else { 'explicit: no legacy twin' } }
  else {
    $n = Norm $e.Table
    foreach ($cand in @($n, ($n -replace 'ies$', 'y'), ($n -replace 's$', ''), "$($n)s")) { if ($legacyByNorm[$cand]) { $target = $legacyByNorm[$cand]; $why = 'name match'; break } }
  }
  if ($target -and $legacyClaimed[$target]) { $why = "deferred: $target already mapped by $($legacyClaimed[$target])"; $target = $null }
  if ($target) { $legacyClaimed[$target] = $e.Entity }

  $props = @(); $companion = @(); $conflicts = @()
  if ($target) {
    $lt = $legacy[$target]; $lcols = @{}; foreach ($c in $lt.Columns) { $lcols[(Norm $c.Name)] = $c }
    $used = @{}
    foreach ($p in $e.Properties) {
      # match on the (old) column name first, then the property name, then known legacy misspellings of either
      $lc = $null
      foreach ($cand in @((Norm $p.Column), (Norm $p.Name)) | Select-Object -Unique) {
        if (-not $lc) { $lc = $lcols[$cand] }
        if (-not $lc -and $aliases[$cand]) { $lc = $lcols[$aliases[$cand]] }
      }
      if ($lc -and -not $used[$lc.Name] -and "$($e.Entity).$($p.Name)" -notin $semanticMismatch) {
        $conv = $null
        if (-not (Test-TypeCompat $p.ClrType $lc.Type)) {
          $conv = $converters["$($e.Entity).$($p.Name)"]; if (-not $conv) { $conv = $converters["$($p.ClrType)|$($lc.Type)"] }
        }
        if ((Test-TypeCompat $p.ClrType $lc.Type) -or $conv) {
          $used[$lc.Name] = $true
          if ($conv) { $conflicts += "$($p.Name): $($p.ClrType) <-> $($lc.Type) via $conv" }
          # a nullable property on a NOT NULL legacy column (no default) must get a value on insert
          $req = $p.Nullable -and -not $lc.Nullable -and -not $lc.Identity -and -not $lc.HasDefault -and -not $lc.Computed
          $props += [pscustomobject]@{ Property = $p.Name; Column = $lc.Name; Where = 'Legacy'; SqlType = (Format-SqlType $lc); Converter = $conv; Required = $req }
        }
        else { $conflicts += "$($p.Name): $($p.ClrType) vs $($lc.Type) UNCONVERTIBLE -> companion"; $companion += [pscustomobject]@{ Property = $p.Name; Column = $p.Name; Where = 'Companion'; StoreType = $p.StoreType; ClrType = $p.ClrType; Nullable = $true; MaxLength = $p.MaxLength } }
      }
      elseif ($lc -and "$($e.Entity).$($p.Name)" -in $semanticMismatch) {
        $conflicts += "$($p.Name): legacy $($lc.Name) has a different meaning -> companion"
        $companion += [pscustomobject]@{ Property = $p.Name; Column = $p.Name; Where = 'Companion'; StoreType = $p.StoreType; ClrType = $p.ClrType; Nullable = $true; MaxLength = $p.MaxLength }
      }
      else { $companion += [pscustomobject]@{ Property = $p.Name; Column = $p.Name; Where = 'Companion'; StoreType = $p.StoreType; ClrType = $p.ClrType; Nullable = $true; MaxLength = $p.MaxLength } }
    }
    # key properties must live in the legacy table
    $keyMissing = @($e.Key | Where-Object { $_ -notin $props.Property })
    $requiredUnmapped = @($lt.Columns | Where-Object { -not $_.Nullable -and -not $_.Identity -and -not $_.HasDefault -and -not $_.Computed -and -not $used[$_.Name] } |
        ForEach-Object { [pscustomobject]@{ Column = $_.Name; SqlType = (Format-SqlType $_); Clr = (Get-ClrForSql $_.Type) } })
    foreach ($c in $companion) { $c | Add-Member SqlType (Convert-PgType $c.StoreType $c.ClrType) -Force }
    [pscustomobject]@{ Entity = $e.Entity; OldTable = $e.Table; Kind = 'Legacy'; Target = $target; Why = $why; Key = $e.Key
      Mapped = $props; Companion = $companion; TypeConflicts = $conflicts; KeyMissing = $keyMissing; LegacyRequiredUnmapped = $requiredUnmapped
      LegacyColumns = $lt.Columns.Count; LegacyUnusedColumns = @($lt.Columns | Where-Object { -not $used[$_.Name] } | ForEach-Object Name) }
  }
  else {
    $appName = if ($appTableNames.ContainsKey($e.Entity)) { $appTableNames[$e.Entity] } else { $e.Entity }
    [pscustomobject]@{ Entity = $e.Entity; OldTable = $e.Table; Kind = 'App'; Target = "APP.$appName"; Why = $(if ($why) { $why } else { 'no legacy twin' }); Key = $e.Key
      Mapped = @(); Companion = @(); TypeConflicts = @(); KeyMissing = @(); LegacyRequiredUnmapped = @(); LegacyColumns = 0; LegacyUnusedColumns = @() }
  }
}
$results | ConvertTo-Json -Depth 6 | Set-Content -Encoding utf8 "$Root\mssql-mirror\mapping.json"

# ---- 3. Report -------------------------------------------------------------------------------
$leg = @($results | Where-Object Kind -eq 'Legacy'); $app = @($results | Where-Object Kind -eq 'App')
$sb = New-Object Text.StringBuilder
[void]$sb.AppendLine("# EF model -> legacy SQL Server mapping (generated by tools/map-model.ps1)`n")
[void]$sb.AppendLine("Entities: $($results.Count) | on legacy tables: $($leg.Count) | app tables: $($app.Count) | legacy tables not used by any entity: $(@($legacy.Keys | Where-Object { -not $legacyClaimed[$_] }).Count)`n")
[void]$sb.AppendLine("## Entities on legacy tables`n`n| Entity | Legacy table | Props on legacy | Props in companion | Type conflicts | Legacy NOT NULL cols code never sets |`n|---|---|---|---|---|---|")
foreach ($r in $leg | Sort-Object Target) { [void]$sb.AppendLine("| $($r.Entity) | $($r.Target) | $($r.Mapped.Count) | $($r.Companion.Count) | $($r.TypeConflicts -join '; ') | $(($r.LegacyRequiredUnmapped | ForEach-Object Column) -join ', ') |") }
[void]$sb.AppendLine("`n## Entities that become tables in InsureEdge_App_DEV`n`n| Entity | Old table | Reason |`n|---|---|---|")
foreach ($r in $app | Sort-Object Entity) { [void]$sb.AppendLine("| $($r.Entity) | $($r.OldTable) | $($r.Why) |") }
[void]$sb.AppendLine("`n## Legacy tables with no entity (exist in the mirror, unused by the code)`n")
[void]$sb.AppendLine((($legacy.Keys | Where-Object { -not $legacyClaimed[$_] } | Sort-Object) -join ', '))
Set-Content -Encoding utf8 "$Root\mssql-mirror\mapping-report.md" $sb.ToString()

"Legacy-mapped entities: $($leg.Count); app entities: $($app.Count)"
"Properties on legacy columns: $(($leg | ForEach-Object { $_.Mapped.Count } | Measure-Object -Sum).Sum); in companion tables: $(($leg | ForEach-Object { $_.Companion.Count } | Measure-Object -Sum).Sum)"
"Entities with key not on legacy: " + (($leg | Where-Object { $_.KeyMissing.Count } | ForEach-Object { "$($_.Entity)[$($_.KeyMissing -join ',')]" }) -join ', ')
"Entities with type conflicts: " + (($leg | Where-Object { $_.TypeConflicts.Count }).Count)
"Entities whose inserts would hit legacy NOT NULL columns: " + (($leg | Where-Object { $_.LegacyRequiredUnmapped.Count }).Count)

# ---- 4. Generate the EF mapping (C#) ---------------------------------------------------------
$propsByEntity = @{}; foreach ($e in $model) { $propsByEntity[$e.Entity] = $e.Properties }
$cs = New-Object Text.StringBuilder
[void]$cs.AppendLine(@'
// <auto-generated>
// Generated by database/tools/map-model.ps1 from the EF model and the legacy dacpacs. Do not edit by hand:
// change the script (overrides, aliases, converters) and regenerate.
// </auto-generated>
#nullable enable
using InsureEdge.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace InsureEdge.Infrastructure.Data;

/// <summary>
/// Maps every entity onto SQL Server: legacy entities onto the mirrored InsureEdge_DEV / InsureEdge_System_DEV
/// tables (reached through same-named synonyms in InsureEdge_App_DEV), their extra properties onto 1:1
/// "<Table>_App" companion tables, and app-only entities onto tables in InsureEdge_App_DEV.
/// Applied last in OnModelCreating so it overrides the old PostgreSQL table/column/type configuration.
/// </summary>
internal static class LegacyModelMapping
{
    public const string LegacyRequiredAnnotation = "InsureEdge:LegacyRequired";

    public static void Apply(ModelBuilder modelBuilder)
    {
'@)
foreach ($r in $results | Sort-Object Entity) {
  $tbl = ($r.Target -split '\.', 2)[1]
  [void]$cs.AppendLine("        // $($r.Entity): $($r.Kind) -> $($r.Target)  ($($r.Why))")
  [void]$cs.AppendLine("        modelBuilder.Entity<$($r.Entity)>(b =>`n        {")
  [void]$cs.AppendLine("            b.ToTable(`"$tbl`");")
  if ($r.Kind -eq 'Legacy') {
    foreach ($p in $r.Mapped) {
      $line = "            b.Property(`"$($p.Property)`").HasColumnName(`"$($p.Column)`").HasColumnType(`"$($p.SqlType)`")"
      if ($p.Converter) { $line += ".HasConversion(LegacyConverters.$($p.Converter))" }
      if ($p.Required) { $line += ".HasAnnotation(LegacyRequiredAnnotation, true)" }
      [void]$cs.AppendLine("$line;")
    }
    foreach ($q in $r.LegacyRequiredUnmapped) {
      [void]$cs.AppendLine("            b.Property<$($q.Clr)>(`"Legacy_$($q.Column)`").HasColumnName(`"$($q.Column)`").HasColumnType(`"$($q.SqlType)`").HasAnnotation(LegacyRequiredAnnotation, true);")
    }
    if ($r.Companion.Count) {
      [void]$cs.AppendLine("            b.SplitToTable(`"$($tbl)_App`", t =>`n            {")
      foreach ($c in $r.Companion) { [void]$cs.AppendLine("                t.Property(`"$($c.Property)`").HasColumnName(`"$($c.Column)`");") }
      [void]$cs.AppendLine("            });")
      foreach ($c in $r.Companion) { [void]$cs.AppendLine("            b.Property(`"$($c.Property)`").HasColumnType(`"$($c.SqlType)`");") }
    }
  }
  else {
    foreach ($p in $propsByEntity[$r.Entity]) {
      [void]$cs.AppendLine("            b.Property(`"$($p.Name)`").HasColumnName(`"$($p.Name)`").HasColumnType(`"$(Convert-PgType $p.StoreType $p.ClrType)`");")
    }
  }
  [void]$cs.AppendLine("        });`n")
}
[void]$cs.AppendLine("    }`n}")
$csPath = Join-Path (Split-Path $Root) 'Backend\src\InsureEdge.Infrastructure\Data\LegacyModelMapping.g.cs'
Set-Content -Encoding utf8 $csPath $cs.ToString()
"Generated $csPath"


