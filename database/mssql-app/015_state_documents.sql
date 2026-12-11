-- InsureEdge_App_DEV: Go-Live WP-0, state-specific document lookup (app table, no legacy twin).
-- One row per (client, document kind, state). A row points at a Plumsail template (ProductDocument.Name)
-- or at a static file in blob storage. Kinds: MandatoryNotice, CancelNonrenewNotice, PendingCancelNotice.
-- No rows are added here: WP-1..4 add them when the Program Partners documents are available.
-- Safe to re-run.
SET NOCOUNT ON;
GO
IF OBJECT_ID(N'dbo.StateDocument', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[StateDocument] (
        [Id]                  bigint IDENTITY(1,1) NOT NULL,
        [ClientId]            bigint        NOT NULL,
        [DocumentKind]        nvarchar(40)  NOT NULL,
        [StateAbbreviation]   nchar(2)      NOT NULL,
        [ProductDocumentName] nvarchar(200) NULL,
        [BlobPath]            nvarchar(500) NULL,
        [FileName]            nvarchar(260) NULL,
        [IsActive]            bit           NOT NULL CONSTRAINT [DF_StateDocument_IsActive] DEFAULT 1,
        CONSTRAINT [PK_StateDocument] PRIMARY KEY ([Id]),
        CONSTRAINT [CK_StateDocument_Source] CHECK ([ProductDocumentName] IS NOT NULL OR [BlobPath] IS NOT NULL)
    );
END
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UX_StateDocument_Kind_State' AND object_id = OBJECT_ID(N'dbo.StateDocument'))
    CREATE UNIQUE INDEX [UX_StateDocument_Kind_State] ON [dbo].[StateDocument] ([ClientId], [DocumentKind], [StateAbbreviation]);
GO
-- When 002_app_schema.sql (generated from the EF model) created the table first, add what it leaves out.
IF OBJECT_ID(N'dbo.DF_StateDocument_IsActive', N'D') IS NULL
    ALTER TABLE [dbo].[StateDocument] ADD CONSTRAINT [DF_StateDocument_IsActive] DEFAULT 1 FOR [IsActive];
IF OBJECT_ID(N'dbo.CK_StateDocument_Source', N'C') IS NULL
    ALTER TABLE [dbo].[StateDocument] ADD CONSTRAINT [CK_StateDocument_Source] CHECK ([ProductDocumentName] IS NOT NULL OR [BlobPath] IS NOT NULL);
GO
