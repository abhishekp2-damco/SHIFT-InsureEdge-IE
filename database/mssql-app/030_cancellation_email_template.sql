-- Go-Live WP-2 (SOTP-300): email to the insured and broker, and one per additional named insured /
-- organisation, when an underwriter submits a cancellation. The uploaded state Notice of
-- Cancellation or Nonrenewal is attached by the code.
--
-- DRAFT TEXT: the approved wording is in "Quotes&Policies_Cancellation_Email_Inform Insureds & Broker
-- of Cancellation.docx" (SharePoint). Replace Subject/HtmlBody with it before go-live. The row is only
-- added when missing, so the replaced text is never overwritten by a re-run.
-- Placeholders: {{InsuredName}}, {{PolicyNumber}}, {{EffectiveDate}}, {{ExpirationDate}}, {{BrokerName}}.
-- Data only; safe to re-run.
SET NOCOUNT ON;
GO
INSERT INTO [dbo].[PolicyEmailTemplate] ([ClientId], [TemplateCode], [Subject], [HtmlBody], [IsActive])
SELECT c.ClientId, N'PolicyCancelled',
       N'Notice of Cancellation - Policy {{PolicyNumber}}',
       N'<p>Dear {{InsuredName}},</p>'
     + N'<p>Policy {{PolicyNumber}} has been cancelled. The attached Notice of Cancellation or Nonrenewal '
     + N'gives the details, including the date the cancellation takes effect.</p>'
     + N'<p>If you have any questions, please contact your broker, {{BrokerName}}.</p>',
       1
FROM (SELECT DISTINCT ClientId FROM [dbo].[ProductDocument]) c
WHERE NOT EXISTS (SELECT 1 FROM [dbo].[PolicyEmailTemplate] t
                  WHERE t.ClientId = c.ClientId AND t.TemplateCode = N'PolicyCancelled');
GO
