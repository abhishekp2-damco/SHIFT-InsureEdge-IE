-- InsureEdge_App_DEV: fill ClientId on companion rows of legacy rows that have no ClientId column of their own.
-- The app filters every query by ClientId, but these legacy tables carry none, so 003 creates their companion rows
-- with ClientId 0, which would hide them. The client comes from the parent Policy, Claim, Intermediary or Adjuster.
-- Only rows still at 0 are updated (rows the app wrote itself already have the right client). Safe to re-run.
-- Needed after copy-server-data.ps1, which brings in thousands of legacy rows the app did not create.
SET NOCOUNT ON;
GO
UPDATE a SET ClientId = p.ClientId FROM dbo.AdditionalInsured_App a JOIN dbo.AdditionalInsured l ON l.Id = a.Id JOIN dbo.Policy p ON p.Id = l.PolicyId WHERE a.ClientId = 0 AND p.ClientId IS NOT NULL;
UPDATE a SET ClientId = p.ClientId FROM dbo.AdditionalOrganisation_App a JOIN dbo.AdditionalOrganisation l ON l.Id = a.Id JOIN dbo.Policy p ON p.Id = l.PolicyId WHERE a.ClientId = 0 AND p.ClientId IS NOT NULL;
UPDATE a SET ClientId = p.ClientId FROM dbo.CancellationPaymentTransaction_App a JOIN dbo.CancellationPaymentTransaction l ON l.Id = a.Id JOIN dbo.Policy p ON p.Id = l.PolicyId WHERE a.ClientId = 0 AND p.ClientId IS NOT NULL;
UPDATE a SET ClientId = p.ClientId FROM dbo.Policy_Extended_App a JOIN dbo.Policy p ON p.Id = a.PolicyId WHERE a.ClientId = 0 AND p.ClientId IS NOT NULL;
UPDATE a SET ClientId = p.ClientId FROM dbo.PolicyAccounts_App a JOIN dbo.PolicyAccounts l ON l.Id = a.Id JOIN dbo.Policy p ON p.Id = l.PolicyId WHERE a.ClientId = 0 AND p.ClientId IS NOT NULL;
UPDATE a SET ClientId = p.ClientId FROM dbo.PolicyCommission_App a JOIN dbo.PolicyCommission l ON l.Id = a.Id JOIN dbo.Policy p ON p.Id = l.PolicyId WHERE a.ClientId = 0 AND p.ClientId IS NOT NULL;
UPDATE a SET ClientId = p.ClientId FROM dbo.PolicyLimitCoverage_App a JOIN dbo.PolicyLimitCoverage l ON l.Id = a.Id JOIN dbo.Policy p ON p.Id = l.PolicyId WHERE a.ClientId = 0 AND p.ClientId IS NOT NULL;
UPDATE a SET ClientId = p.ClientId FROM dbo.PolicyMortgage_App a JOIN dbo.PolicyMortgage l ON l.Id = a.Id JOIN dbo.Policy p ON p.Id = l.PolicyId WHERE a.ClientId = 0 AND p.ClientId IS NOT NULL;
UPDATE a SET ClientId = p.ClientId FROM dbo.PolicyPremium_App a JOIN dbo.PolicyPremium l ON l.Id = a.Id JOIN dbo.Policy p ON p.Id = l.PolicyId WHERE a.ClientId = 0 AND p.ClientId IS NOT NULL;
UPDATE a SET ClientId = p.ClientId FROM dbo.PolicyProduct_App a JOIN dbo.PolicyProduct l ON l.Id = a.Id JOIN dbo.Policy p ON p.Id = l.PolicyId WHERE a.ClientId = 0 AND p.ClientId IS NOT NULL;
UPDATE a SET ClientId = p.ClientId FROM dbo.PolicyTransactions_App a JOIN dbo.PolicyTransactions l ON l.Id = a.Id JOIN dbo.Policy p ON p.Id = l.MainPolicyId WHERE a.ClientId = 0 AND p.ClientId IS NOT NULL;
UPDATE a SET ClientId = p.ClientId FROM dbo.CommissionPaymentTransaction_App a JOIN dbo.CommissionPaymentTransaction l ON l.Id = a.Id JOIN dbo.PolicyCommission pc ON pc.Id = l.PolicyCommissionId JOIN dbo.Policy p ON p.Id = pc.PolicyId WHERE a.ClientId = 0 AND p.ClientId IS NOT NULL;
UPDATE a SET ClientId = p.ClientId FROM dbo.PolicyPaymentTransaction_App a JOIN dbo.PolicyPaymentTransaction l ON l.Id = a.Id JOIN dbo.PolicyPremium pp ON pp.Id = l.PolicyPremiumId JOIN dbo.Policy p ON p.Id = pp.PolicyId WHERE a.ClientId = 0 AND p.ClientId IS NOT NULL;
UPDATE a SET ClientId = p.ClientId FROM dbo.PolicyPaymentTransaction_Extended_App a JOIN dbo.PolicyPaymentTransaction t ON t.Id = a.PolicyPaymentTransactionId JOIN dbo.PolicyPremium pp ON pp.Id = t.PolicyPremiumId JOIN dbo.Policy p ON p.Id = pp.PolicyId WHERE a.ClientId = 0 AND p.ClientId IS NOT NULL;
UPDATE a SET ClientId = c.ClientId FROM dbo.Claimant_App a JOIN dbo.Claimant l ON l.Id = a.Id JOIN dbo.Claim c ON c.Id = l.ClaimId WHERE a.ClientId = 0 AND c.ClientId IS NOT NULL;
UPDATE a SET ClientId = c.ClientId FROM dbo.ClaimDocument_App a JOIN dbo.ClaimDocument l ON l.Id = a.Id JOIN dbo.Claim c ON c.Id = l.ClaimId WHERE a.ClientId = 0 AND c.ClientId IS NOT NULL;
UPDATE a SET ClientId = c.ClientId FROM dbo.ClaimImpactedCoverage_App a JOIN dbo.ClaimImpactedCoverage l ON l.Id = a.Id JOIN dbo.Claim c ON c.Id = l.ClaimId WHERE a.ClientId = 0 AND c.ClientId IS NOT NULL;
UPDATE a SET ClientId = c.ClientId FROM dbo.Payee_App a JOIN dbo.Payee l ON l.Id = a.Id JOIN dbo.Claim c ON c.Id = l.ClaimId WHERE a.ClientId = 0 AND c.ClientId IS NOT NULL;
UPDATE a SET ClientId = c.ClientId FROM dbo.Worksheet_App a JOIN dbo.Worksheet l ON l.Id = a.Id JOIN dbo.Claim c ON c.Id = l.ClaimId WHERE a.ClientId = 0 AND c.ClientId IS NOT NULL;
UPDATE a SET ClientId = c.ClientId FROM dbo.WorksheetPayment_App a JOIN dbo.WorksheetPayment l ON l.Id = a.Id JOIN dbo.Worksheet w ON w.Id = l.WorksheetId JOIN dbo.Claim c ON c.Id = w.ClaimId WHERE a.ClientId = 0 AND c.ClientId IS NOT NULL;
UPDATE a SET ClientId = c.ClientId FROM dbo.WorksheetReserve_App a JOIN dbo.WorksheetReserve l ON l.Id = a.Id JOIN dbo.Worksheet w ON w.Id = l.WorksheetId JOIN dbo.Claim c ON c.Id = w.ClaimId WHERE a.ClientId = 0 AND c.ClientId IS NOT NULL;
UPDATE a SET ClientId = c.ClientId FROM dbo.BankDetail_App a JOIN dbo.BankDetail l ON l.Id = a.Id JOIN dbo.Payee y ON y.Id = l.PayeeId JOIN dbo.Claim c ON c.Id = y.ClaimId WHERE a.ClientId = 0 AND c.ClientId IS NOT NULL;
UPDATE a SET ClientId = d.ClientId FROM dbo.BankDetail_App a JOIN dbo.BankDetail l ON l.Id = a.Id JOIN dbo.Adjuster d ON d.Id = l.AdjusterId WHERE a.ClientId = 0 AND d.ClientId IS NOT NULL;
UPDATE a SET ClientId = i.ClientId FROM dbo.IntermediaryCommission_App a JOIN dbo.IntermediaryCommission l ON l.Id = a.Id JOIN dbo.Intermediary i ON i.Id = l.IntermediaryId WHERE a.ClientId = 0 AND i.ClientId IS NOT NULL;
UPDATE a SET ClientId = i.ClientId FROM dbo.IntermediaryContact_App a JOIN dbo.IntermediaryContact l ON l.Id = a.Id JOIN dbo.Intermediary i ON i.Id = l.IntermediaryId WHERE a.ClientId = 0 AND i.ClientId IS NOT NULL;
UPDATE a SET ClientId = i.ClientId FROM dbo.Producer_App a JOIN dbo.Producer l ON l.Id = a.Id JOIN dbo.Intermediary i ON i.Id = l.IntermediaryId WHERE a.ClientId = 0 AND i.ClientId IS NOT NULL;
GO
