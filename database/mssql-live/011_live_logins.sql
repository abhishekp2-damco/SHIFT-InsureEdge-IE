-- InsureEdge_App_LIVE: test logins and their rights, stored only in the local overlay tables (safe to re-run).
-- Both logins belong to client 1 (Sierra Specialty Insurance Company), which holds most of the server's data.
--   live.admin@insureedge.local     Administrators (live): full rights on every new-app screen
--   live.producer@insureedge.local  Producers (live), linked to server producer 1 (Sunrise Da Producer,
--                                   intermediary 4 "Sunrise Gold Insurance")
-- {{ADMIN_HASH}} / {{PRODUCER_HASH}} are BCrypt hashes filled in by setup-live.ps1; no password is stored in git.
-- Run after 010_overlay_tables.sql and the screen catalogue.
SET NOCOUNT ON;
GO
DECLARE @clientId bigint = 1, @adminId bigint = 900001, @producerUserId bigint = 900002, @producerId bigint = 1;

MERGE dbo.[User_Local] AS t
USING (VALUES (@adminId, N'LIVE0001', N'Live', N'Admin', N'live.admin@insureedge.local'),
              (@producerUserId, N'LIVE0002', N'Live', N'Producer', N'live.producer@insureedge.local'))
      AS s(Id, UserCode, FirstName, LastName, Email) ON t.Id = s.Id
WHEN MATCHED THEN UPDATE SET Email = s.Email, Status = N'ACTIVE', StatusToggle = 1, IsRemoteWorking = ISNULL(t.IsRemoteWorking, N'No')
WHEN NOT MATCHED THEN INSERT (Id, ClientId, UserCode, Status, FirstName, LastName, StatusToggle, IsManager,
                              IsRemoteWorking, TelephoneNumber, TelephoneNumberCC, Email, CreatedBy, CreatedOn)
     VALUES (s.Id, @clientId, s.UserCode, N'ACTIVE', s.FirstName, s.LastName, 1, N'No', N'No', N'', N'', s.Email, s.Id, SYSUTCDATETIME());

MERGE dbo.[User_App] AS t
USING (VALUES (@adminId, N'{{ADMIN_HASH}}', CAST(NULL AS bigint)), (@producerUserId, N'{{PRODUCER_HASH}}', @producerId))
      AS s(Id, PasswordHash, ProducerId) ON t.Id = s.Id
WHEN MATCHED THEN UPDATE SET PasswordHash = s.PasswordHash, IsActive = 1, ProducerId = s.ProducerId
WHEN NOT MATCHED THEN INSERT (Id, PasswordHash, IsActive, ProducerId) VALUES (s.Id, s.PasswordHash, 1, s.ProducerId);

MERGE dbo.[Group_Local] AS t
USING (VALUES (CAST(900001 AS bigint), N'0001', N'Administrators', N'Live read-only: full access to every screen'),
              (CAST(900002 AS bigint), N'PROD01', N'Producers', N'Producer self-service login: quote creation only.'))
      AS s(Id, GroupCode, GroupName, GroupDesc) ON t.Id = s.Id
WHEN NOT MATCHED THEN INSERT (Id, GroupCode, GroupName, GroupDesc, GroupLeader, Status, CreatedBy, CreatedOn, ClientID, MemberCount)
     VALUES (s.Id, s.GroupCode, s.GroupName, s.GroupDesc, @adminId, N'ACTIVE', @adminId, SYSUTCDATETIME(), @clientId, 1);

MERGE dbo.[Group_App] AS t USING (VALUES (CAST(900001 AS bigint)), (CAST(900002 AS bigint))) AS s(Id) ON t.Id = s.Id
WHEN NOT MATCHED THEN INSERT (Id, IsDepartment) VALUES (s.Id, 0);

MERGE dbo.[GroupUser_Local] AS t
USING (VALUES (CAST(900001 AS bigint), CAST(900001 AS bigint), @adminId), (CAST(900002 AS bigint), CAST(900002 AS bigint), @producerUserId))
      AS s(Id, GroupId, UserId) ON t.Id = s.Id
WHEN NOT MATCHED THEN INSERT (Id, GroupId, UserId, ClientID) VALUES (s.Id, s.GroupId, s.UserId, @clientId);

-- Rights. Administrators: everything on every new-app screen. Producers: as in 006_local_screens_and_admin.sql.
DELETE FROM dbo.[ScreenPermissions_Local] WHERE GroupId IN (900001, 900002);
INSERT INTO dbo.[ScreenPermissions_Local] (Id, GroupId, ScreenID, ClientID, IsCreatePermission, IsViewPermission, IsApproveReject,
    IsEditPermission, IsDuplicatePermission, IsUploadPermission, IsDownloadPermission, IsViewSensitiveInfo, IsAccessSensitiveDoc, Visibility, AllAccess)
SELECT 900000 + ROW_NUMBER() OVER (ORDER BY s.Id), 900001, s.Id, @clientId, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1
FROM dbo.[AppScreen_Local] s;
INSERT INTO dbo.[ScreenPermissions_Local] (Id, GroupId, ScreenID, ClientID, IsViewPermission, IsCreatePermission, IsEditPermission,
    IsDuplicatePermission, IsUploadPermission, IsDownloadPermission, IsViewSensitiveInfo, IsAccessSensitiveDoc, IsApproveReject, Visibility, AllAccess)
SELECT 900500 + ROW_NUMBER() OVER (ORDER BY s.Id), 900002, s.Id, @clientId, g.v, g.c, g.e, 0, g.u, g.d, 0, 0, 0, 1, 0
FROM (VALUES (N'NEWBUSINESSINDIVIDUAL', 1, 1, 1, 1, 1),
             (N'DIST_VIEWINTERMEDIARY', 1, 0, 0, 0, 0),
             (N'FNOLREGSCREEN',         1, 1, 1, 0, 0),
             (N'DASHBOARD',             1, 0, 0, 0, 0)) AS g(code, v, c, e, u, d)
JOIN dbo.[AppScreen_Local] s ON s.ScreenCode = g.code;
GO
