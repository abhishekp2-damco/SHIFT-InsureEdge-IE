-- InsureEdge_App_DEV upgrade: ClaimWorksheet moved from an app table to the legacy DEV.Worksheet table
-- (+ Worksheet_App companion), because the legacy WorksheetReserve/WorksheetPayment foreign keys require
-- legacy Worksheet as parent. Drops the old, now unused app table if it is still present and empty.
-- No-op on a fresh setup. Safe to re-run.
SET NOCOUNT ON;
GO
IF OBJECT_ID(N'dbo.[ClaimWorksheet]', N'U') IS NOT NULL
BEGIN
    IF EXISTS (SELECT 1 FROM [dbo].[ClaimWorksheet])
        THROW 51000, 'dbo.ClaimWorksheet still has rows; move them to Worksheet/Worksheet_App before dropping it.', 1;
    DECLARE @sql nvarchar(max) = N'';
    SELECT @sql += N'ALTER TABLE ' + QUOTENAME(OBJECT_SCHEMA_NAME(parent_object_id)) + N'.' + QUOTENAME(OBJECT_NAME(parent_object_id))
                 + N' DROP CONSTRAINT ' + QUOTENAME(name) + N';'
    FROM sys.foreign_keys WHERE referenced_object_id = OBJECT_ID(N'dbo.[ClaimWorksheet]');
    EXEC sp_executesql @sql;
    DROP TABLE [dbo].[ClaimWorksheet];
END
GO
