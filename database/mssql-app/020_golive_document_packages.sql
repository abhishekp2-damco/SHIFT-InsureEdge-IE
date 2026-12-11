-- Go-Live WP-1 (SOTP-219, 228, 236, 244, 259, 267, 280): the two 5-document packages.
--   Quote Proposal Package      : QuoteDecPageNew, Schedule of Insurers, SuperPerils Insuring Agreement,
--                                 Program Administrator's Specific Modification, {State} Mandatory Notice
--   New Business Policy Package : DeclarationsPage, then the same four documents
-- Documents 2 and 3 are ProductDocument rows with a BlobPath (a fixed PDF, as in OutSystems); the
-- mandatory notice comes from StateDocument (kind MandatoryNotice) for the risk state, and is left
-- out for states without one (AK, HI, LA, PA) or while no rows are loaded.
-- Same as DocumentPackageDefinition.Defaults in the code. Data only; safe to re-run.
SET NOCOUNT ON;
GO
-- 016 seeded the pre-Go-Live Quote Proposal Package (2 rows, the second with a template name that
-- does not exist). Remove it only while it is still exactly that seed, so later edits are kept.
DELETE p
FROM [dbo].[DocumentPackagePart] p
WHERE p.PackageCode = N'QuoteProposalPackage'
  AND (SELECT COUNT(*) FROM [dbo].[DocumentPackagePart] x
       WHERE x.ClientId = p.ClientId AND x.PackageCode = N'QuoteProposalPackage') = 2
  AND EXISTS (SELECT 1 FROM [dbo].[DocumentPackagePart] x
              WHERE x.ClientId = p.ClientId AND x.PackageCode = N'QuoteProposalPackage'
                AND x.SortOrder = 10 AND x.ProductDocumentName = N'QuoteProposalDeclarationPage')
  AND EXISTS (SELECT 1 FROM [dbo].[DocumentPackagePart] x
              WHERE x.ClientId = p.ClientId AND x.PackageCode = N'QuoteProposalPackage'
                AND x.SortOrder = 20 AND x.ProductDocumentName = N'UnderwriterSpecificChangeEndorsement');
GO
-- Both packages, for every client that has the package's first template. A package that already
-- has rows is left alone.
INSERT INTO [dbo].[DocumentPackagePart]
    ([ClientId], [PackageCode], [SortOrder], [PartType], [ProductDocumentName], [StateDocumentKind], [IsRequired])
SELECT c.ClientId, pk.PackageCode, v.SortOrder, v.PartType,
       CASE WHEN v.SortOrder = 10 THEN pk.FirstTemplate ELSE v.Name END,
       v.StateKind, v.IsRequired
FROM (VALUES (N'QuoteProposalPackage',     N'QuoteDecPageNew'),
             (N'NewBusinessPolicyPackage', N'DeclarationsPage')) pk(PackageCode, FirstTemplate)
JOIN (SELECT DISTINCT ClientId, [Name] FROM [dbo].[ProductDocument]) c ON c.[Name] = pk.FirstTemplate
CROSS JOIN (VALUES
    (10, N'Plumsail',      NULL,                                           NULL,                CAST(1 AS bit)),
    (20, N'Plumsail',      N'ScheduleOfInsurersEndorsement',               NULL,                CAST(1 AS bit)),
    (30, N'Plumsail',      N'SuperPerilsInsuringAgreementandEndorsements', NULL,                CAST(1 AS bit)),
    (40, N'Plumsail',      N'UnderwritersSpecificChangeEndorsement',       NULL,                CAST(1 AS bit)),
    (50, N'StateDocument', NULL,                                           N'MandatoryNotice',  CAST(0 AS bit))
) v(SortOrder, PartType, Name, StateKind, IsRequired)
WHERE NOT EXISTS (SELECT 1 FROM [dbo].[DocumentPackagePart] p
                  WHERE p.ClientId = c.ClientId AND p.PackageCode = pk.PackageCode);
GO
