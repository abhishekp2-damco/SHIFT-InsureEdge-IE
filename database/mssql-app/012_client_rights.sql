-- InsureEdge_App_DEV: SOTP-146 Client Rights on SQL Server (PostgreSQL version: docs/archive/postgresql/db/057_client_screen_permissions.sql).
-- Client Rights are rows in the legacy SYS.ScreenPermissions table with no group. That table already allows a null
-- GroupId, so its structure is not changed. OutSystems also stores intermediary/adjuster rights there with no group,
-- so the app reads a Client Right as GroupId NULL AND IntermediaryId NULL/0 AND AdjusterId NULL/0
-- (InsureEdgeDbContext.ClientScreenPermissions).
-- The new updated_by / updated_on columns live in this companion table (EF SplitToTable, 1:1 on Id).
-- EF reads ScreenPermissions joined to its companion, so every ScreenPermissions row needs a companion row:
-- the backfill below adds them for rows written outside the app (server copy, 006, 011). Run it after those.
-- The PostgreSQL unique index (client_id, screen_id) WHERE group_id IS NULL cannot be added to the mirror;
-- ClientRepository.SaveRightsAsync replaces a client's rows in one transaction instead. Safe to re-run.
SET NOCOUNT ON;
GO
IF OBJECT_ID(N'dbo.[ScreenPermissions_App]', N'U') IS NULL
CREATE TABLE [dbo].[ScreenPermissions_App] (
    [Id] bigint NOT NULL,
    [UpdatedBy] bigint NULL,
    [UpdatedOn] datetimeoffset NULL,
    CONSTRAINT [PK_ScreenPermissions_App] PRIMARY KEY ([Id])
);
GO
INSERT INTO [dbo].[ScreenPermissions_App] ([Id])
SELECT sp.Id FROM [dbo].[ScreenPermissions] sp
WHERE NOT EXISTS (SELECT 1 FROM [dbo].[ScreenPermissions_App] a WHERE a.Id = sp.Id);

-- Companion rows whose ScreenPermissions row is gone (deleted outside the app).
DELETE a FROM [dbo].[ScreenPermissions_App] a
WHERE NOT EXISTS (SELECT 1 FROM [dbo].[ScreenPermissions] sp WHERE sp.Id = a.Id);
GO
