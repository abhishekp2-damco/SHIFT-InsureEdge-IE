-- InsureEdge_App_DEV: Go-Live WP-0, the documents that make up each package, in order (app table, no legacy twin).
-- PartType: Plumsail (ProductDocumentName), Static (BlobPath) or StateDocument (StateDocumentKind, chosen by
-- the risk-location state through StateDocument). IsRequired = 0 leaves the part out when it is not configured.
-- Seeds QuoteProposalPackage with today's two documents for every client that has the Quote Proposal template.
-- WP-1 adds the rest of the package (Schedule of Insurers, SuperPerils, mandatory notice) as rows.
-- Safe to re-run.
SET NOCOUNT ON;
GO
IF OBJECT_ID(N'dbo.DocumentPackagePart', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[DocumentPackagePart] (
        [Id]                  bigint IDENTITY(1,1) NOT NULL,
        [ClientId]            bigint        NOT NULL,
        [PackageCode]         nvarchar(60)  NOT NULL,
        [SortOrder]           int           NOT NULL,
        [PartType]            nvarchar(20)  NOT NULL,
        [ProductDocumentName] nvarchar(200) NULL,
        [BlobPath]            nvarchar(500) NULL,
        [StateDocumentKind]   nvarchar(40)  NULL,
        [IsRequired]          bit           NOT NULL CONSTRAINT [DF_DocumentPackagePart_IsRequired] DEFAULT 1,
        [IsActive]            bit           NOT NULL CONSTRAINT [DF_DocumentPackagePart_IsActive] DEFAULT 1,
        CONSTRAINT [PK_DocumentPackagePart] PRIMARY KEY ([Id]),
        CONSTRAINT [CK_DocumentPackagePart_Type] CHECK (
               ([PartType] = N'Plumsail'      AND [ProductDocumentName] IS NOT NULL)
            OR ([PartType] = N'Static'        AND [BlobPath] IS NOT NULL)
            OR ([PartType] = N'StateDocument' AND [StateDocumentKind] IS NOT NULL))
    );
END
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UX_DocumentPackagePart_Order' AND object_id = OBJECT_ID(N'dbo.DocumentPackagePart'))
    CREATE UNIQUE INDEX [UX_DocumentPackagePart_Order] ON [dbo].[DocumentPackagePart] ([ClientId], [PackageCode], [SortOrder]);
GO
-- When 002_app_schema.sql (generated from the EF model) created the table first, add what it leaves out.
IF OBJECT_ID(N'dbo.DF_DocumentPackagePart_IsRequired', N'D') IS NULL
    ALTER TABLE [dbo].[DocumentPackagePart] ADD CONSTRAINT [DF_DocumentPackagePart_IsRequired] DEFAULT 1 FOR [IsRequired];
IF OBJECT_ID(N'dbo.DF_DocumentPackagePart_IsActive', N'D') IS NULL
    ALTER TABLE [dbo].[DocumentPackagePart] ADD CONSTRAINT [DF_DocumentPackagePart_IsActive] DEFAULT 1 FOR [IsActive];
IF OBJECT_ID(N'dbo.CK_DocumentPackagePart_Type', N'C') IS NULL
    ALTER TABLE [dbo].[DocumentPackagePart] ADD CONSTRAINT [CK_DocumentPackagePart_Type] CHECK (
           ([PartType] = N'Plumsail'      AND [ProductDocumentName] IS NOT NULL)
        OR ([PartType] = N'Static'        AND [BlobPath] IS NOT NULL)
        OR ([PartType] = N'StateDocument' AND [StateDocumentKind] IS NOT NULL));
GO
-- Quote Proposal Package: Quote Proposal Declaration (required) + UW Specific Change Endorsement
-- (optional until its Plumsail template is configured). Same as the code's built-in default.
INSERT INTO [dbo].[DocumentPackagePart] ([ClientId], [PackageCode], [SortOrder], [PartType], [ProductDocumentName], [IsRequired])
SELECT c.ClientId, N'QuoteProposalPackage', v.SortOrder, N'Plumsail', v.Name, v.IsRequired
FROM (SELECT DISTINCT ClientId FROM [dbo].[ProductDocument] WHERE [Name] = N'QuoteProposalDeclarationPage') c
CROSS JOIN (VALUES (10, N'QuoteProposalDeclarationPage', CAST(1 AS bit)),
                   (20, N'UnderwriterSpecificChangeEndorsement', CAST(0 AS bit))) v(SortOrder, Name, IsRequired)
WHERE NOT EXISTS (SELECT 1 FROM [dbo].[DocumentPackagePart] p
                  WHERE p.ClientId = c.ClientId AND p.PackageCode = N'QuoteProposalPackage');
GO
