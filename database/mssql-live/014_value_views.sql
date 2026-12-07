-- InsureEdge_App_LIVE: translate OutSystems values to the new app's values while reading (safe to re-run).
-- The new app filters on its own vocabulary in SQL (PolicyType = 'POLICY', PolicyStatus = 'Active',
-- AccountType = 'individual'/'business'), but OutSystems stores screen codes and upper case:
--   Policy.PolicyType    POLICIESINDIVIDUAL/POLICIESBUSINESS -> POLICY, NEWBUSINESS* -> NEWBUSINESS,
--                        RENEWAL* -> RENEWAL, ENDORSEMENT* -> ENDORSEMENT
--   Policy.PolicyStatus  ACTIVE -> Active, BOUND -> Bound, CANCELLED -> Cancelled, DRAFT -> Draft,
--                        EXPIRED -> Expired, INACTIVE -> Inactive, NONRENEWED -> DONOTRENEW (PolicyRules)
--   Account.AccountType  INDIVIDUAL -> individual; CORPORATION, JOINTVENTURE, PARTNERSHIP, ... -> business
-- So for these tables dbo.<Table> is a view over the server table that returns every column unchanged except
-- the translated ones. Read-only: nothing is copied or written. Needs the LEGACY linked server.
SET NOCOUNT ON;
GO
DECLARE @map TABLE (t sysname, db sysname, col sysname, expr nvarchar(max));
INSERT INTO @map VALUES
 (N'Policy', N'InsureEdge_DEV', N'PolicyType', N'CASE
    WHEN s.[PolicyType] LIKE N''POLICIES%'' THEN N''POLICY''
    WHEN s.[PolicyType] LIKE N''NEWBUSINESS%'' THEN N''NEWBUSINESS''
    WHEN s.[PolicyType] LIKE N''RENEWAL%'' THEN N''RENEWAL''
    WHEN s.[PolicyType] LIKE N''ENDORSEMENT%'' THEN N''ENDORSEMENT''
    ELSE s.[PolicyType] END'),
 (N'Policy', N'InsureEdge_DEV', N'PolicyStatus', N'CASE UPPER(s.[PolicyStatus])
    WHEN N''ACTIVE'' THEN N''Active'' WHEN N''BOUND'' THEN N''Bound'' WHEN N''CANCELLED'' THEN N''Cancelled''
    WHEN N''DRAFT'' THEN N''Draft'' WHEN N''EXPIRED'' THEN N''Expired'' WHEN N''INACTIVE'' THEN N''Inactive''
    WHEN N''NONRENEWED'' THEN N''DONOTRENEW''
    ELSE s.[PolicyStatus] END'),
 (N'Account', N'InsureEdge_DEV', N'AccountType', N'CASE
    WHEN UPPER(s.[AccountType]) = N''INDIVIDUAL'' THEN N''individual''
    WHEN NULLIF(LTRIM(s.[AccountType]), N'''') IS NULL THEN s.[AccountType]
    ELSE N''business'' END');

DECLARE @t sysname, @db sysname, @cols nvarchar(max), @sql nvarchar(max);
DECLARE v CURSOR LOCAL FAST_FORWARD FOR SELECT DISTINCT t, db FROM @map;
OPEN v;
FETCH NEXT FROM v INTO @t, @db;
WHILE @@FETCH_STATUS = 0
BEGIN
    -- Column list in server order, from the server's catalogue.
    CREATE TABLE #c (column_id int, name sysname);
    SET @sql = N'INSERT INTO #c SELECT c.column_id, c.name FROM [LEGACY].' + QUOTENAME(@db) + N'.sys.columns c JOIN [LEGACY].'
             + QUOTENAME(@db) + N'.sys.tables t ON t.object_id = c.object_id WHERE t.name = @t AND t.schema_id = 1;';
    EXEC sp_executesql @sql, N'@t sysname', @t;
    SELECT @cols = STRING_AGG(CAST(ISNULL(m.expr, N's.' + QUOTENAME(c.name)) + N' AS ' + QUOTENAME(c.name) AS nvarchar(max)), N', ')
                   WITHIN GROUP (ORDER BY c.column_id)
    FROM #c c LEFT JOIN @map m ON m.t = @t AND m.col = c.name;
    DROP TABLE #c;

    IF OBJECT_ID(N'dbo.' + QUOTENAME(@t), N'SN') IS NOT NULL
    BEGIN
        SET @sql = N'DROP SYNONYM dbo.' + QUOTENAME(@t) + N';';
        EXEC (@sql);
    END
    SET @sql = N'CREATE OR ALTER VIEW dbo.' + QUOTENAME(@t) + N' AS SELECT ' + @cols + N' FROM [LEGACY].' + QUOTENAME(@db) + N'.dbo.' + QUOTENAME(@t) + N' AS s;';
    EXEC (@sql);
    FETCH NEXT FROM v INTO @t, @db;
END
CLOSE v; DEALLOCATE v;
GO
