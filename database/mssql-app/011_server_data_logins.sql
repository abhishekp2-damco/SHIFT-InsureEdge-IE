-- InsureEdge_App_DEV, local development only: a producer test login on top of data copied from the server
-- (copy-server-data.ps1). OutSystems users have no password the new app can check, so this adds one local user,
-- paula.producer@insureedge.local (test-only password; get it from the team, not from git), linked to the producer with the
-- most policies on the admin's client, and puts it in the Producers group (006). Run after 006. Safe to re-run.
SET NOCOUNT ON;
GO
DECLARE @clientId bigint = (SELECT TOP 1 ClientId FROM [dbo].[User] WHERE Email = N'admin@insureedge.local');
IF @clientId IS NULL THROW 51000, 'Local admin user not found; run copy-server-data.ps1 first.', 1;

DECLARE @producerId bigint = (
    SELECT TOP 1 pr.Id
    FROM [dbo].[Producer] pr
    JOIN [dbo].[Intermediary] i ON i.Id = pr.IntermediaryId AND i.ClientId = @clientId
    LEFT JOIN [dbo].[Policy] p ON p.ProducerId = pr.Id AND p.ClientId = @clientId
    GROUP BY pr.Id
    ORDER BY COUNT(p.Id) DESC, pr.Id);
IF @producerId IS NULL THROW 51001, 'The admin''s client has no producer to link the test login to.', 1;

DECLARE @userId bigint = (SELECT TOP 1 Id FROM [dbo].[User] WHERE Email = N'paula.producer@insureedge.local');
IF @userId IS NULL
BEGIN
    INSERT INTO [dbo].[User] (ClientId, UserCode, Status, FirstName, LastName, StatusToggle, IsManager, IsRemoteWorking,
                              CreatedOn, TelephoneNumber, TelephoneNumberCC, Email)
    VALUES (@clientId, N'', N'ACTIVE', N'Paula', N'Producer', 1, N'No', N'No', GETUTCDATE(), N'', N'', N'paula.producer@insureedge.local');
    SET @userId = SCOPE_IDENTITY();
END

-- BCrypt hash of the shared test password (same as the shared test data in 009).
MERGE [dbo].[User_App] AS t
USING (SELECT @userId AS Id) AS s ON t.Id = s.Id
WHEN MATCHED THEN UPDATE SET PasswordHash = N'$2a$11$g5j2gZoYnzOJvOf633GHkOaYdbd8K7RHJ8Jb2w5KI6oRagkowm0Du', IsActive = 1, ProducerId = @producerId
WHEN NOT MATCHED THEN INSERT (Id, PasswordHash, IsActive, ProducerId)
     VALUES (@userId, N'$2a$11$g5j2gZoYnzOJvOf633GHkOaYdbd8K7RHJ8Jb2w5KI6oRagkowm0Du', 1, @producerId);

DECLARE @prodGroupId bigint = (SELECT TOP 1 Id FROM [dbo].[Group] WHERE GroupName = N'Producers' AND ClientID = @clientId);
IF @prodGroupId IS NOT NULL AND NOT EXISTS (SELECT 1 FROM [dbo].[GroupUser] WHERE GroupId = @prodGroupId AND UserId = @userId)
    INSERT INTO [dbo].[GroupUser] (GroupId, UserId, ClientID) VALUES (@prodGroupId, @userId, @clientId);
GO
