-- InsureEdge_App_DEV: Report Management catalogue (groups, items, cards).
-- SQL Server version of the seed in Backend/db/050_report_management.sql (tables come from 002_app_schema.sql).
-- Generated from that file's VALUES lists; the PostgreSQL-only demo report_file rows are not included.
-- Safe to re-run: MERGE updates existing rows by their natural keys.
SET NOCOUNT ON;
GO

MERGE [dbo].[ReportGroup] AS t
USING (VALUES (N'Bordereaux',1),(N'Claims',2),(N'Policy',3),(N'Commissions',4)) AS v([Name],[SortOrder])
ON t.[Name] = v.[Name]
WHEN MATCHED THEN UPDATE SET [SortOrder] = v.[SortOrder]
WHEN NOT MATCHED THEN INSERT ([Name],[SortOrder]) VALUES (v.[Name], v.[SortOrder]);
GO

MERGE [dbo].[ReportItem] AS t
USING (
    SELECT g.[Id] AS GroupId, v.code, v.label, v.title, v.kind, v.roles, v.ord
    FROM (VALUES
('Bordereaux','MGA_TO_ISSUER','MGA to Issuer','Bordereaux - MGA to Issuer','FileList','All',1),
('Claims','CLAIMS_MANAGEMENT','Claims Management Reports','Claim- Claims Management Report','Catalog','All',1),
('Claims','CLAIM_FINANCIAL','Claim Financial Reports','Claim- Claim Financial Reports','Catalog','All',2),
('Claims','LOSS_EXPOSURE','Loss & Exposure Reports','Claim- Loss & Exposure Reports','Catalog','All',3),
('Claims','COMPLIANCE_REGULATORY','Compliance / Regulatory Reports','Claim- Compliance / Regulatory Reports','Catalog','All',4),
('Claims','REINSURANCE_CATASTROPHE','Reinsurance / Catastrophe Reports','Claim- Reinsurance / Catastrophe Reports','Catalog','All',5),
('Policy','NB_ISSUANCE','New Business Issuance','New Business Issuance','FileList','All',1),
('Policy','NB_PREMIUM','New Business Premium','New Business Premium','FileList','All',2),
('Policy','NUMBER_OF_POLICIES','No. of Policies by Transaction Type','Number of Policies','FileList','All',3),
('Commissions','ALL_BROKERAGE','All Brokerage Firms','All Brokerage Firms','FileList','Admin',1),
('Commissions','MY_COMMISSIONS','My Commissions','My Commissions','FileList','Producer',2)
    ) v(grp,code,label,title,kind,roles,ord)
    JOIN [dbo].[ReportGroup] g ON g.[Name] = v.grp
) AS s
ON t.[Code] = s.code
WHEN MATCHED THEN UPDATE SET [Label] = s.label, [PageTitle] = s.title, [ItemType] = s.kind, [RoleVisibility] = s.roles, [SortOrder] = s.ord
WHEN NOT MATCHED THEN INSERT ([GroupId],[Code],[Label],[PageTitle],[ItemType],[RoleVisibility],[SortOrder])
    VALUES (s.GroupId, s.code, s.label, s.title, s.kind, s.roles, s.ord);
GO

MERGE [dbo].[ReportCard] AS t
USING (
    SELECT i.[Id] AS ItemId, v.code, v.title, v.description, v.default_name, CAST(v.built AS bit) AS built, v.ord
    FROM (VALUES
('CLAIMS_MANAGEMENT','CLAIMS_REPORTS','Claims Reports','Lists all claims registered in the system within a selected period along with key claim, policy, and financial details.','Claims Reports',0,1),
('CLAIMS_MANAGEMENT','CLAIM_REGISTER','Claim Register Report','Lists all claims registered in the system within a selected period along with key claim, policy, and financial details.','Claim Register Report',1,2),
('CLAIMS_MANAGEMENT','CLAIMS_AGING','Claims Aging Report','Shows how long claims have remained open, grouped into aging buckets to identify backlogs and delays.','Claims Aging Report',0,3),
('CLAIMS_MANAGEMENT','CLAIMS_BY_ADJUSTER','Claims by Adjuster / Claim Handler','Displays claims assigned to each adjuster to measure workload distribution and individual performance.','Claims by Adjuster / Claim Handler',0,4),
('CLAIMS_MANAGEMENT','CLAIMS_BY_LOB','Claims by Line of Business / Coverage','Analyzes claims volume and cost by product line or coverage type to identify loss trends.','Claims by Line of Business / Coverage',0,5),
('CLAIMS_MANAGEMENT','CLAIMS_INCURRED_PAID','Claims Incurred vs Paid','Compares total incurred losses against amounts paid to track outstanding exposure and settlement progress.','Claims Incurred vs Paid',0,6),
('CLAIM_FINANCIAL','PAID_CLAIMS','Paid Claims Summary','Summarizes all claim payments made during a period, including payment type, amount, and payee.','Paid Claim Summary',1,1),
('CLAIM_FINANCIAL','OUTSTANDING_RESERVES','Outstanding Reserves Report','Shows unpaid claim reserves to assess current and future financial exposure.','Outstanding Reserve Report',1,2),
('CLAIM_FINANCIAL','PAYEE_REGISTER','Claims Payee Register','Lists all payees associated with claims along with payment and banking details.','Claim Payee Register',1,3),
('CLAIM_FINANCIAL','RECOVERIES_SUMMARY','Recoveries Summary','Tracks amounts recovered through salvage and subrogation against paid claims.','Recoveries Summary',1,4),
('CLAIM_FINANCIAL','EXPENSE_VS_INDEMNITY','Claim Expense vs Indemnity','Compares claim handling expenses with indemnity payments to evaluate cost efficiency.','Claim Expense vs Indemnity',0,5),
('CLAIM_FINANCIAL','CLAIM_EXPENSE','Claim Expense Report','Provides detailed information on claim-related expenses such as legal, investigation, and service fees.','Claim Expense Report',0,6),
('LOSS_EXPOSURE','LOSS_EXPOSURE_REPORTS','Loss & Exposure Reports','Analyze claim frequency, severity, and exposure to support risk assessment and underwriting decisions.','Loss & Exposure Reports',0,1),
('LOSS_EXPOSURE','LOSS_RATIO','Loss Ratio Report','Measures claim losses against earned premium to assess product and portfolio profitability.','Loss Ratio Report',0,2),
('LOSS_EXPOSURE','CLAIMS_BY_CAUSE','Claims by Cause of Loss','Breaks down claims by loss cause to identify major drivers of claim frequency and severity.','Claims by Cause of Loss',0,3),
('COMPLIANCE_REGULATORY','CLOSED_CLAIMS_COMPLIANCE','Closed Claims Compliance Report','Support regulatory filing, audit requirements, and adherence to statutory and internal controls.','Closed Claims Compliance Report',0,1),
('COMPLIANCE_REGULATORY','CLAIMS_AUDIT_TRAIL','Claims Audit Trail','Records all changes and actions performed on a claim for audit, compliance, and security purposes.','Claims Audit Trail',0,2),
('REINSURANCE_CATASTROPHE','CATASTROPHE_CLAIMS','Catastrophe Claims Report','Summarizes claims arising from catastrophic events such as floods, earthquakes, or storms.','Catastrophe Claims Report',0,1),
('REINSURANCE_CATASTROPHE','REINSURANCE_BORDEREAUX','Reinsurance Bordereaux (Claims)','Details claim information and financial amounts reported to reinsurers under reinsurance treaties.','Reinsurance Bordereaux (Claims)',0,2),
('REINSURANCE_CATASTROPHE','CLAIMS_EXCEEDING_RETENTION','Claims Exceeding Retention','Identifies claims where losses exceed the insurer''s retention and trigger reinsurance coverage.','Claims Exceeding Retention',0,3)
    ) v(item_code,code,title,description,default_name,built,ord)
    JOIN [dbo].[ReportItem] i ON i.[Code] = v.item_code
) AS s
ON t.[ReportCode] = s.code
WHEN MATCHED THEN UPDATE SET [Title] = s.title, [Description] = s.description, [DefaultReportName] = s.default_name,
    [IsImplemented] = s.built, [SortOrder] = s.ord
WHEN NOT MATCHED THEN INSERT ([ItemId],[ReportCode],[Title],[Description],[DefaultReportName],[IsImplemented],[SortOrder])
    VALUES (s.ItemId, s.code, s.title, s.description, s.default_name, s.built, s.ord);
GO