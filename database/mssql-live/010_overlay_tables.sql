-- InsureEdge_App_LIVE: local overlay for the six security tables (safe to re-run).
-- The new app's screen catalogue (Ids 1001+), its groups/rights and the live test logins don't exist on the
-- OutSystems server and must not be written there. For these tables dbo.<Table> is a view instead of a synonym:
--   SELECT ... FROM [LEGACY].<db>.dbo.<Table>  UNION ALL  SELECT ... FROM dbo.<Table>_Local
-- so the app reads the server's rows and the local rows together. Local rows use Ids 900001+ (screens and
-- modules keep the 1001+ Ids used by the local setup), far above the server's Ids.
-- Needs the LEGACY linked server (setup-live.ps1 creates it).
SET NOCOUNT ON;
GO
DECLARE @t sysname, @db sysname, @cols nvarchar(max), @sql nvarchar(max);
DECLARE overlay CURSOR LOCAL FAST_FORWARD FOR
    SELECT t, db FROM (VALUES (N'Module', N'InsureEdge_System_DEV'), (N'AppScreen', N'InsureEdge_System_DEV'),
                              (N'Group', N'InsureEdge_System_DEV'), (N'GroupUser', N'InsureEdge_System_DEV'),
                              (N'ScreenPermissions', N'InsureEdge_System_DEV'), (N'User', N'InsureEdge_System_DEV')) v(t, db);
OPEN overlay;
FETCH NEXT FROM overlay INTO @t, @db;
WHILE @@FETCH_STATUS = 0
BEGIN
    IF OBJECT_ID(N'dbo.' + QUOTENAME(@t), N'SN') IS NOT NULL
    BEGIN
        SET @sql = N'DROP SYNONYM dbo.' + QUOTENAME(@t) + N';';
        EXEC (@sql);
    END
    -- Same columns and types as the server table (no identity: local rows are inserted with explicit Ids).
    IF OBJECT_ID(N'dbo.' + QUOTENAME(@t + N'_Local'), N'U') IS NULL
    BEGIN
        SET @sql = N'SELECT TOP 0 * INTO dbo.' + QUOTENAME(@t + N'_Local') + N' FROM [LEGACY].' + QUOTENAME(@db) + N'.dbo.' + QUOTENAME(@t) + N';'
                 + N' ALTER TABLE dbo.' + QUOTENAME(@t + N'_Local') + N' ADD CONSTRAINT ' + QUOTENAME(N'PK_' + @t + N'_Local') + N' PRIMARY KEY (Id);';
        EXEC (@sql);
    END
    SELECT @cols = STRING_AGG(CAST(QUOTENAME(name) AS nvarchar(max)), N', ') WITHIN GROUP (ORDER BY column_id)
    FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.' + QUOTENAME(@t + N'_Local'));
    SET @sql = N'CREATE OR ALTER VIEW dbo.' + QUOTENAME(@t) + N' AS SELECT ' + @cols + N' FROM [LEGACY].' + QUOTENAME(@db) + N'.dbo.' + QUOTENAME(@t)
             + N' UNION ALL SELECT ' + @cols + N' FROM dbo.' + QUOTENAME(@t + N'_Local') + N';';
    EXEC (@sql);
    FETCH NEXT FROM overlay INTO @t, @db;
END
CLOSE overlay; DEALLOCATE overlay;
GO
