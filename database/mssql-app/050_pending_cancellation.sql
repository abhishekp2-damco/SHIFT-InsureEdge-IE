-- Go-Live WP-4 (SOTP-345, 352, 360, 367, 374, 381): Pending Cancellation for late monthly installments.
--   StateCancellationDays: the "Non Payment" days per risk state from "State Notice Timeline Schedule.docx"
--     (SharePoint). The notice's CancelDate = notice date + NonPaymentDays + 1. NO ROWS ARE SEEDED: the
--     schedule was not available. Until a state has a row, the PENDINGCANCELLATION job skips its policies
--     (and logs it) instead of sending a notice with a wrong date. Add rows like:
--       INSERT INTO dbo.StateCancellationDays (ClientId, StateAbbreviation, NonPaymentDays) VALUES (1, N'AL', 10);
--   Three email templates, with DRAFT TEXT: replace them with the approved wording from SharePoint
--     ("Quotes&Policies_Email_Inform Insured & Broker of Pending Cancellation Texas.docx", "... 5 states.docx",
--      "... All Other.docx"). Rows are only added when missing, so replaced text is never overwritten.
-- Placeholders: {{InsuredName}}, {{PolicyNumber}}, {{EffectiveDate}}, {{ExpirationDate}}, {{BrokerName}},
--   {{CancelDate}}, {{NoticeDate}}, {{DueDate}}, {{AmountDue}}, {{State}}.
-- The notice templates themselves are StateDocument rows (kind PendingCancelNotice) pointing at the Plumsail
-- template of each state; add them with the Plumsail ids (see 015_state_documents.sql).
-- App DB only; safe to re-run.
SET NOCOUNT ON;
GO
IF OBJECT_ID(N'dbo.StateCancellationDays', N'U') IS NULL
BEGIN
    CREATE TABLE [dbo].[StateCancellationDays] (
        [Id]                bigint IDENTITY(1,1) NOT NULL,
        [ClientId]          bigint      NOT NULL,
        [StateAbbreviation] nvarchar(2) NOT NULL,
        [NonPaymentDays]    int         NOT NULL,
        [IsActive]          bit         NOT NULL CONSTRAINT [DF_StateCancellationDays_IsActive] DEFAULT 1,
        [CreatedOn]         datetime2   NOT NULL CONSTRAINT [DF_StateCancellationDays_CreatedOn] DEFAULT SYSUTCDATETIME(),
        [UpdatedOn]         datetime2   NULL,
        CONSTRAINT [PK_StateCancellationDays] PRIMARY KEY ([Id]),
        CONSTRAINT [CK_StateCancellationDays_Days] CHECK ([NonPaymentDays] BETWEEN 0 AND 364)
    );
END
GO
-- When 002_app_schema.sql (generated from the EF model) created the table first, add what it leaves out.
IF OBJECT_ID(N'dbo.DF_StateCancellationDays_IsActive', N'D') IS NULL
    ALTER TABLE [dbo].[StateCancellationDays] ADD CONSTRAINT [DF_StateCancellationDays_IsActive] DEFAULT 1 FOR [IsActive];
IF OBJECT_ID(N'dbo.DF_StateCancellationDays_CreatedOn', N'D') IS NULL
    ALTER TABLE [dbo].[StateCancellationDays] ADD CONSTRAINT [DF_StateCancellationDays_CreatedOn] DEFAULT SYSUTCDATETIME() FOR [CreatedOn];
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_StateCancellationDays_ClientId_StateAbbreviation' AND object_id = OBJECT_ID(N'dbo.StateCancellationDays'))
    CREATE UNIQUE INDEX [IX_StateCancellationDays_ClientId_StateAbbreviation] ON [dbo].[StateCancellationDays] ([ClientId], [StateAbbreviation]);
GO
-- SOTP-352: risk location in Texas.
INSERT INTO [dbo].[PolicyEmailTemplate] ([ClientId], [TemplateCode], [Subject], [HtmlBody], [IsActive])
SELECT c.ClientId, N'PendingCancellationTexas',
       N'Installment payment not received - Policy {{PolicyNumber}}',
       N'<p>Dear {{InsuredName}},</p>'
     + N'<p>We have not received the installment of {{AmountDue}} for policy {{PolicyNumber}} that was due on {{DueDate}}. '
     + N'Unless payment is received, the policy will be cancelled on {{CancelDate}}.</p>'
     + N'<p>The attached Notice of Cancellation or Nonrenewal gives the details required in Texas.</p>'
     + N'<p>If you have any questions, please contact your broker, {{BrokerName}}.</p>',
       1
FROM (SELECT DISTINCT ClientId FROM [dbo].[ProductDocument]) c
WHERE NOT EXISTS (SELECT 1 FROM [dbo].[PolicyEmailTemplate] t
                  WHERE t.ClientId = c.ClientId AND t.TemplateCode = N'PendingCancellationTexas');
GO
-- SOTP-374: Massachusetts, New Jersey, Rhode Island, District of Columbia, Indiana.
INSERT INTO [dbo].[PolicyEmailTemplate] ([ClientId], [TemplateCode], [Subject], [HtmlBody], [IsActive])
SELECT c.ClientId, N'PendingCancellationFiveStates',
       N'Installment payment not received - Policy {{PolicyNumber}}',
       N'<p>Dear {{InsuredName}},</p>'
     + N'<p>We have not received the installment of {{AmountDue}} for policy {{PolicyNumber}} that was due on {{DueDate}}. '
     + N'Unless payment is received, the policy will be cancelled on {{CancelDate}}.</p>'
     + N'<p>The attached Notice of Cancellation or Nonrenewal gives the details required in {{State}}.</p>'
     + N'<p>If you have any questions, please contact your broker, {{BrokerName}}.</p>',
       1
FROM (SELECT DISTINCT ClientId FROM [dbo].[ProductDocument]) c
WHERE NOT EXISTS (SELECT 1 FROM [dbo].[PolicyEmailTemplate] t
                  WHERE t.ClientId = c.ClientId AND t.TemplateCode = N'PendingCancellationFiveStates');
GO
-- SOTP-381: every other state.
INSERT INTO [dbo].[PolicyEmailTemplate] ([ClientId], [TemplateCode], [Subject], [HtmlBody], [IsActive])
SELECT c.ClientId, N'PendingCancellationOtherStates',
       N'Installment payment not received - Policy {{PolicyNumber}}',
       N'<p>Dear {{InsuredName}},</p>'
     + N'<p>We have not received the installment of {{AmountDue}} for policy {{PolicyNumber}} that was due on {{DueDate}}. '
     + N'Unless payment is received, the policy will be cancelled on {{CancelDate}}.</p>'
     + N'<p>The attached Notice of Cancellation or Nonrenewal gives the details.</p>'
     + N'<p>If you have any questions, please contact your broker, {{BrokerName}}.</p>',
       1
FROM (SELECT DISTINCT ClientId FROM [dbo].[ProductDocument]) c
WHERE NOT EXISTS (SELECT 1 FROM [dbo].[PolicyEmailTemplate] t
                  WHERE t.ClientId = c.ClientId AND t.TemplateCode = N'PendingCancellationOtherStates');
GO
