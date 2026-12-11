-- InsureEdge_App_DEV: Go-Live WP-0, subject and body of each policy email (app table, no legacy twin).
-- Placeholders: {{InsuredName}}, {{PolicyNumber}}, {{EffectiveDate}}, {{ExpirationDate}}, {{BrokerName}},
-- plus any value the caller passes. Values are HTML-encoded; unknown placeholders render blank.
-- No rows are added here: WP-2..4 add them from the Program Partners email documents.
-- Safe to re-run.
SET NOCOUNT ON;
GO
IF OBJECT_ID(N'dbo.PolicyEmailTemplate', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[PolicyEmailTemplate] (
        [Id]           bigint IDENTITY(1,1) NOT NULL,
        [ClientId]     bigint        NOT NULL,
        [TemplateCode] nvarchar(60)  NOT NULL,
        [Subject]      nvarchar(400) NOT NULL,
        [HtmlBody]     nvarchar(max) NOT NULL,
        [IsActive]     bit           NOT NULL CONSTRAINT [DF_PolicyEmailTemplate_IsActive] DEFAULT 1,
        CONSTRAINT [PK_PolicyEmailTemplate] PRIMARY KEY ([Id])
    );
END
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UX_PolicyEmailTemplate_Code' AND object_id = OBJECT_ID(N'dbo.PolicyEmailTemplate'))
    CREATE UNIQUE INDEX [UX_PolicyEmailTemplate_Code] ON [dbo].[PolicyEmailTemplate] ([ClientId], [TemplateCode]);
GO
-- When 002_app_schema.sql (generated from the EF model) created the table first, add what it leaves out.
IF OBJECT_ID(N'dbo.DF_PolicyEmailTemplate_IsActive', N'D') IS NULL
    ALTER TABLE [dbo].[PolicyEmailTemplate] ADD CONSTRAINT [DF_PolicyEmailTemplate_IsActive] DEFAULT 1 FOR [IsActive];
GO
