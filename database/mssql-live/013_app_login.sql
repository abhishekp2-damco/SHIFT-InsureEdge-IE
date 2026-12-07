-- InsureEdge_App_LIVE: the API's own SQL login, insureedge_live (safe to re-run).
-- It may read everything and write the app's own tables, but INSERT/UPDATE/DELETE/ALTER is DENIED on every
-- legacy object (the synonyms to the server and the overlay views/tables). This blocks writes to the server even
-- from raw SQL that bypasses the app's save guard. {{APP_SQL_PASSWORD}} is filled in by setup-live.ps1.
-- Run in InsureEdge_App_LIVE as sysadmin, after every object exists.
SET NOCOUNT ON;
GO
IF SUSER_ID(N'insureedge_live') IS NULL
    EXEC (N'CREATE LOGIN [insureedge_live] WITH PASSWORD = N''{{APP_SQL_PASSWORD}}'', CHECK_POLICY = OFF, DEFAULT_DATABASE = [InsureEdge_App_LIVE];');
ELSE
    EXEC (N'ALTER LOGIN [insureedge_live] WITH PASSWORD = N''{{APP_SQL_PASSWORD}}'';');
IF USER_ID(N'insureedge_live') IS NULL CREATE USER [insureedge_live] FOR LOGIN [insureedge_live];
GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE, VIEW DEFINITION ON SCHEMA::dbo TO [insureedge_live];
GO
-- App tables: ALTER as well (SET IDENTITY_INSERT needs it).
DECLARE @sql nvarchar(max) = N'';
SELECT @sql += N'GRANT ALTER ON dbo.' + QUOTENAME(name) + N' TO [insureedge_live];' + CHAR(10)
FROM sys.tables WHERE schema_id = SCHEMA_ID(N'dbo') AND name NOT LIKE N'%[_]Local';
-- Legacy objects: synonyms to the server, the overlay views and their local tables.
SELECT @sql += N'DENY INSERT, UPDATE, DELETE, ALTER ON dbo.' + QUOTENAME(name) + N' TO [insureedge_live];' + CHAR(10)
FROM (SELECT name FROM sys.synonyms WHERE schema_id = SCHEMA_ID(N'dbo')
      UNION ALL SELECT name FROM sys.views WHERE schema_id = SCHEMA_ID(N'dbo')
      UNION ALL SELECT name FROM sys.tables WHERE schema_id = SCHEMA_ID(N'dbo') AND name LIKE N'%[_]Local') x;
EXEC (@sql);
GO
