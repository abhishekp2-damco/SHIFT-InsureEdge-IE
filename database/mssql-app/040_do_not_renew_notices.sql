-- Go-Live WP-3 (SOTP-308, 322, 330, 338): Do Not Renew notices.
--   PolicyNoticeUpload: the notice an underwriter uploaded with Do Not Renew; the daily job
--     DONOTRENEWNOTICE emails it 60 days before expiry and sets EmailedOn.
--   Two email templates, with DRAFT TEXT: replace them with the approved wording from SharePoint
--     ("Quotes&Policies_Do not Renew_Email_HB is NOT renewing policy.docx" and
--      "Quotes&Policies_Do not Renew_Email_Insured not renewing policy.docx"). Rows are only added
--     when missing, so replaced text is never overwritten by a re-run.
-- Placeholders: {{InsuredName}}, {{PolicyNumber}}, {{EffectiveDate}}, {{ExpirationDate}}, {{BrokerName}}.
-- App DB only; safe to re-run.
SET NOCOUNT ON;
GO
IF OBJECT_ID(N'dbo.PolicyNoticeUpload', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[PolicyNoticeUpload] (
        [Id]               bigint IDENTITY(1,1) NOT NULL,
        [ClientId]         bigint       NOT NULL,
        [PolicyId]         bigint       NOT NULL,
        [PolicyDocumentId] bigint       NOT NULL,
        [NoticeKind]       nvarchar(20) NOT NULL,
        [CreatedBy]        bigint       NULL,
        [CreatedOn]        datetime2    NOT NULL CONSTRAINT [DF_PolicyNoticeUpload_CreatedOn] DEFAULT SYSUTCDATETIME(),
        [EmailedOn]        datetime2    NULL,
        CONSTRAINT [PK_PolicyNoticeUpload] PRIMARY KEY ([Id])
    );
END
GO
-- When 002_app_schema.sql (generated from the EF model) created the table first, add what it leaves out.
IF OBJECT_ID(N'dbo.DF_PolicyNoticeUpload_CreatedOn', N'D') IS NULL
    ALTER TABLE [dbo].[PolicyNoticeUpload] ADD CONSTRAINT [DF_PolicyNoticeUpload_CreatedOn] DEFAULT SYSUTCDATETIME() FOR [CreatedOn];
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_PolicyNoticeUpload_PolicyId_NoticeKind' AND object_id = OBJECT_ID(N'dbo.PolicyNoticeUpload'))
    CREATE INDEX [IX_PolicyNoticeUpload_PolicyId_NoticeKind] ON [dbo].[PolicyNoticeUpload] ([PolicyId], [NoticeKind]);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_PolicyNoticeUpload_Pending' AND object_id = OBJECT_ID(N'dbo.PolicyNoticeUpload'))
    CREATE INDEX [IX_PolicyNoticeUpload_Pending] ON [dbo].[PolicyNoticeUpload] ([NoticeKind], [EmailedOn]) INCLUDE ([PolicyId], [PolicyDocumentId]);
GO
-- SOTP-330: HB is not renewing (To insured + broker, CC additional parties; uploaded notice attached).
INSERT INTO [dbo].[PolicyEmailTemplate] ([ClientId], [TemplateCode], [Subject], [HtmlBody], [IsActive])
SELECT c.ClientId, N'PolicyNonRenewedByHB',
       N'Notice of Nonrenewal - Policy {{PolicyNumber}}',
       N'<p>Dear {{InsuredName}},</p>'
     + N'<p>Policy {{PolicyNumber}} will not be renewed when it expires on {{ExpirationDate}}. '
     + N'The attached Notice of Cancellation or Nonrenewal gives the details.</p>'
     + N'<p>If you have any questions, please contact your broker, {{BrokerName}}.</p>',
       1
FROM (SELECT DISTINCT ClientId FROM [dbo].[ProductDocument]) c
WHERE NOT EXISTS (SELECT 1 FROM [dbo].[PolicyEmailTemplate] t
                  WHERE t.ClientId = c.ClientId AND t.TemplateCode = N'PolicyNonRenewedByHB');
GO
-- SOTP-308: the insured is not renewing (producer deleted the renewal quote; generated notice attached).
INSERT INTO [dbo].[PolicyEmailTemplate] ([ClientId], [TemplateCode], [Subject], [HtmlBody], [IsActive])
SELECT c.ClientId, N'PolicyNonRenewedByInsured',
       N'Policy {{PolicyNumber}} will not be renewed',
       N'<p>Dear {{InsuredName}},</p>'
     + N'<p>As requested, policy {{PolicyNumber}} will not be renewed and coverage ends on {{ExpirationDate}}. '
     + N'The attached Notice of Cancellation or Nonrenewal confirms this.</p>'
     + N'<p>If you have any questions, please contact your broker, {{BrokerName}}.</p>',
       1
FROM (SELECT DISTINCT ClientId FROM [dbo].[ProductDocument]) c
WHERE NOT EXISTS (SELECT 1 FROM [dbo].[PolicyEmailTemplate] t
                  WHERE t.ClientId = c.ClientId AND t.TemplateCode = N'PolicyNonRenewedByInsured');
GO
