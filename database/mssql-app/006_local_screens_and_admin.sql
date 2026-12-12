-- InsureEdge_App_DEV, local development only: the new app's screen catalogue and a local Administrators group.
-- Option A (agreed 2026-12-07): the new app checks rights by screen code; the OutSystems AppScreen rows (copied
-- as reference data) use different IDs and 17 have no code. So the new app's 12 modules / 63 screens are added
-- next to them with IDs offset by 1000, the OutSystems screens are hidden from the rights grids
-- (AppScreen_App.IsVisible = 0), and an Administrators group gets full rights on every new-app screen.
-- Rows only: the mirrored legacy tables' structure is unchanged. Generated from local PostgreSQL
-- (module, app_screen). Safe to re-run.
SET NOCOUNT ON;
GO
SET IDENTITY_INSERT [InsureEdge_System_DEV].[dbo].[Module] ON;
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[Module] WHERE Id = 1001) INSERT INTO [InsureEdge_System_DEV].[dbo].[Module] (Id, ModuleName, IsActive, IsSubmodule, DisplayOrder, IsShowInMenu) VALUES (1001, N'Dashboard', 1, 0, 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[Module] WHERE Id = 1002) INSERT INTO [InsureEdge_System_DEV].[dbo].[Module] (Id, ModuleName, IsActive, IsSubmodule, DisplayOrder, IsShowInMenu) VALUES (1002, N'Client Management', 1, 0, 2, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[Module] WHERE Id = 1003) INSERT INTO [InsureEdge_System_DEV].[dbo].[Module] (Id, ModuleName, IsActive, IsSubmodule, DisplayOrder, IsShowInMenu) VALUES (1003, N'Accounts Maintenance', 1, 0, 3, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[Module] WHERE Id = 1004) INSERT INTO [InsureEdge_System_DEV].[dbo].[Module] (Id, ModuleName, IsActive, IsSubmodule, DisplayOrder, IsShowInMenu) VALUES (1004, N'Quotes & Policies', 1, 0, 4, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[Module] WHERE Id = 1005) INSERT INTO [InsureEdge_System_DEV].[dbo].[Module] (Id, ModuleName, IsActive, IsSubmodule, DisplayOrder, IsShowInMenu) VALUES (1005, N'Claims', 1, 0, 5, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[Module] WHERE Id = 1006) INSERT INTO [InsureEdge_System_DEV].[dbo].[Module] (Id, ModuleName, IsActive, IsSubmodule, DisplayOrder, IsShowInMenu) VALUES (1006, N'User Groups Management', 1, 0, 6, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[Module] WHERE Id = 1007) INSERT INTO [InsureEdge_System_DEV].[dbo].[Module] (Id, ModuleName, IsActive, IsSubmodule, DisplayOrder, IsShowInMenu) VALUES (1007, N'User Management', 1, 0, 7, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[Module] WHERE Id = 1008) INSERT INTO [InsureEdge_System_DEV].[dbo].[Module] (Id, ModuleName, IsActive, IsSubmodule, DisplayOrder, IsShowInMenu) VALUES (1008, N'Insurance Product Maintenance', 1, 0, 8, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[Module] WHERE Id = 1009) INSERT INTO [InsureEdge_System_DEV].[dbo].[Module] (Id, ModuleName, IsActive, IsSubmodule, DisplayOrder, IsShowInMenu) VALUES (1009, N'Distribution Management', 1, 0, 9, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[Module] WHERE Id = 1010) INSERT INTO [InsureEdge_System_DEV].[dbo].[Module] (Id, ModuleName, IsActive, IsSubmodule, DisplayOrder, IsShowInMenu) VALUES (1010, N'Document Management', 1, 0, 10, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[Module] WHERE Id = 1011) INSERT INTO [InsureEdge_System_DEV].[dbo].[Module] (Id, ModuleName, IsActive, IsSubmodule, DisplayOrder, IsShowInMenu) VALUES (1011, N'Billing Management', 1, 0, 11, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[Module] WHERE Id = 1012) INSERT INTO [InsureEdge_System_DEV].[dbo].[Module] (Id, ModuleName, IsActive, IsSubmodule, DisplayOrder, IsShowInMenu) VALUES (1012, N'Report Management', 1, 0, 12, 1);
SET IDENTITY_INSERT [InsureEdge_System_DEV].[dbo].[Module] OFF;
GO
-- Group Rights cards follow the OutSystems navigation order (QA UGM-09; PostgreSQL 049_outsystems_group_rights_order).
-- An UPDATE, not only the inserts above, so databases built before this change are corrected too.
UPDATE m SET DisplayOrder = v.DisplayOrder
FROM [InsureEdge_System_DEV].[dbo].[Module] m
JOIN (VALUES (1001, 1), (1004, 2), (1005, 3), (1007, 4), (1006, 5), (1009, 6), (1011, 7), (1012, 8),
             (1002, 9), (1003, 10), (1008, 11), (1010, 12)) AS v(Id, DisplayOrder) ON v.Id = m.Id
WHERE m.DisplayOrder <> v.DisplayOrder;
GO
SET IDENTITY_INSERT [InsureEdge_System_DEV].[dbo].[AppScreen] ON;
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1001) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1001, N'Dashboard', 1001, N'DASHBOARD', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1002) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1002, N'Client Management', 1002, N'CLIENTMGMT_LANDING', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1003) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1003, N'Landing Page', 1006, N'USERGROUPPAGE', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1004) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1004, N'Add User Group', 1006, N'USERGROUP_ADD', 1, 0);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1005) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1005, N'View User Group', 1006, N'USERGROUP_VIEW', 1, 0);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1006) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1006, N'Landing Page', 1007, N'USERMNGTPAGE', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1007) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1007, N'Add User', 1007, N'USERMGMT_ADDUSER', 1, 0);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1008) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1008, N'View User', 1007, N'USERMGMT_VIEWUSER', 1, 0);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1009) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1009, N'Insurance Product', 1008, N'INSURANCEPRODUCT', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1010) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1010, N'Individual Accounts', 1003, N'INDIVIDUALACCOUNTS', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1011) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1011, N'Account Summary', 1003, N'ACCSUMMARY', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1012) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1012, N'Bulk Upload', 1003, N'BULKUPLOADPAGE', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1013) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1013, N'Business Accounts', 1003, N'BUSINESSACCOUNTS', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1014) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1014, N'New Business Quote', 1004, N'NEWBUSINESSINDIVIDUAL', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1015) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1015, N'Endorsement Quote', 1004, N'ENDORSEMENTINDIVIDUAL', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1016) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1016, N'Renewal Quote', 1004, N'RENEWALINDIVIDUAL', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1017) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1017, N'Policies', 1004, N'POLICIESINDIVIDUAL', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1018) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1018, N'New Business Quote (Business)', 1004, N'NEWBUSINESS', 1, 0);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1019) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1019, N'Endorsement Quote (Business)', 1004, N'ENDORSEMENTBUSINESS', 1, 0);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1020) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1020, N'Renewal Quote (Business)', 1004, N'RENEWALBUSINESS', 1, 0);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1021) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1021, N'Policies (Business)', 1004, N'POLICIESBUSINESS', 1, 0);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1022) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1022, N'Landing Page', 1009, N'DISTRIBUTIONLANDINGPAGE', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1023) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1023, N'Add Intermediary', 1009, N'DIST_ADDINTERMEDIARY', 1, 0);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1024) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1024, N'View Intermediary', 1009, N'DIST_VIEWINTERMEDIARY', 1, 0);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1025) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1025, N'Policy Common', 1010, N'POLICYCOMMON', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1026) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1026, N'Claims Common', 1010, N'CLAIMSCOMMON', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1027) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1027, N'Billing Common', 1010, N'BILLINGCOMMON', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1028) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1028, N'Claims Inquiry', 1005, N'CLAIMENQUIRYSCREEN', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1029) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1029, N'FNOL Registration', 1005, N'FNOLREGSCREEN', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1030) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1030, N'Bulk Claim Upload', 1005, N'BULKCLAIMUPLOADSCREEN', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1031) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1031, N'Claims Dashboard', 1005, N'CLAIMDASH', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1032) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1032, N'Claims Summary', 1005, N'CLAIMSUMMARY', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1033) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1033, N'Loss Information', 1005, N'LOSSINFO', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1034) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1034, N'Claims Review', 1005, N'CLAIMREVIEW', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1035) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1035, N'Documents', 1005, N'CLAIMDOCUMENT', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1036) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1036, N'Financials - Worksheet', 1005, N'FINANCIALWORKSHEET', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1037) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1037, N'Financials - Claims Payee', 1005, N'FINANCIALPAYEE', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1038) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1038, N'Insured & Policy', 1005, N'INSUREDPOLICY', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1039) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1039, N'Claims Escalation', 1005, N'CLAIMESCALATION', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1040) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1040, N'Recovery', 1005, N'RECOVERY', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1041) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1041, N'Claim Referred', 1005, N'CLAIMREFERRED', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1042) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1042, N'Under Litigation', 1005, N'UNDERLITIGATION', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1043) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1043, N'Task', 1005, N'TASK', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1044) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1044, N'Timeline', 1005, N'TIMELINE', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1045) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1045, N'Claim Letters', 1005, N'CLAIMLETTER', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1046) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1046, N'Claims Authority', 1005, N'CLAIMAUTHORITYSCREEN', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1047) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1047, N'Adjuster Management', 1005, N'ADJUSTERMNGT', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1048) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1048, N'Catastrophic Events', 1005, N'CATASTROPHICSCREEN', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1049) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1049, N'Claims Master Configuration', 1005, N'CLAIMMASTERCONFIG', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1050) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1050, N'Payee List', 1005, N'PAYEELIST', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1051) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1051, N'Claim Letter Template', 1005, N'LETTERSCREEN', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1052) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1052, N'Policy Payments', 1011, N'POLICYPAYMENTS', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1053) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1053, N'MGA to Issuer', 1012, N'MGATOISSUERREPORT', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1054) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1054, N'Claims Management Reports', 1012, N'CLAIMMANAGEMENTREPORT', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1055) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1055, N'Claim Financial Reports', 1012, N'CLAIMFINANCIALREPORT', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1056) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1056, N'Loss & Exposure Reports', 1012, N'LOSSEXPOSUREREPORT', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1057) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1057, N'Compliance / Regulatory Reports', 1012, N'COMPLIANCEREPORT', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1058) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1058, N'Reinsurance / Catastrophe Reports', 1012, N'CATASTROPHEREPORT', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1059) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1059, N'New Business Issuance', 1012, N'POLICYISSUANCE', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1060) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1060, N'New Business Premium', 1012, N'NEWBUSINESSPREMIUM', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1061) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1061, N'No. of Policies by Transaction Type', 1012, N'TRANSACTIONTYPEREPORT', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1062) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1062, N'Commissions Reports', 1012, N'COMMISIONS', 1, 1);
IF NOT EXISTS (SELECT 1 FROM [InsureEdge_System_DEV].[dbo].[AppScreen] WHERE Id = 1063) INSERT INTO [InsureEdge_System_DEV].[dbo].[AppScreen] (Id, ScreenName, ModuleId, ScreenCode, IsActive, IsShowInMenu) VALUES (1063, N'Policy Summary', 1004, N'POLICYSUMMARY', 1, 1);
SET IDENTITY_INSERT [InsureEdge_System_DEV].[dbo].[AppScreen] OFF;
GO
-- Rights-grid visibility (companion table): new-app screens as in PostgreSQL; OutSystems screens hidden.
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1001 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1002 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1003 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1004 AS Id, 0 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1005 AS Id, 0 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1006 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1007 AS Id, 0 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1008 AS Id, 0 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1009 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1010 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1011 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1012 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1013 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1014 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1015 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1016 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1017 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1018 AS Id, 0 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1019 AS Id, 0 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1020 AS Id, 0 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1021 AS Id, 0 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1022 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1023 AS Id, 0 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1024 AS Id, 0 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1025 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1026 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1027 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1028 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1029 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1030 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1031 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1032 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1033 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1034 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1035 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1036 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1037 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1038 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1039 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1040 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1041 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1042 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1043 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1044 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1045 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1046 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1047 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1048 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1049 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1050 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1051 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1052 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1053 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1054 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1055 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1056 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1057 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1058 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1059 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1060 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1061 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1062 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
MERGE [dbo].[AppScreen_App] AS t USING (SELECT 1063 AS Id, 1 AS IsVisible) AS s ON t.Id = s.Id WHEN MATCHED THEN UPDATE SET IsVisible = s.IsVisible WHEN NOT MATCHED THEN INSERT (Id, IsVisible) VALUES (s.Id, s.IsVisible);
UPDATE [dbo].[AppScreen_App] SET IsVisible = 0 WHERE Id < 1000;
GO
-- Administrators group (full rights on every new-app screen) for the local admin user.
DECLARE @clientId bigint = (SELECT TOP 1 ClientId FROM [dbo].[User] WHERE Email = N'admin@insureedge.local');
IF @clientId IS NULL THROW 51000, 'Local admin user not found; run setup-local-sqlserver.ps1 first.', 1;
DECLARE @userId bigint = (SELECT TOP 1 Id FROM [dbo].[User] WHERE Email = N'admin@insureedge.local');
DECLARE @groupId bigint = (SELECT TOP 1 Id FROM [dbo].[Group] WHERE GroupName = N'Administrators' AND ClientID = @clientId);
IF @groupId IS NULL
BEGIN
    -- GroupLeader must be set: the app's Group.GroupLeader is non-nullable (the legacy column allows NULL).
    INSERT INTO [dbo].[Group] (GroupCode, GroupName, GroupDesc, GroupLeader, Status, CreatedBy, CreatedOn, ClientID, MemberCount)
    VALUES (N'0001', N'Administrators', N'Local development: full access to every screen', @userId, N'ACTIVE', @userId, GETUTCDATE(), @clientId, 1);
    SET @groupId = SCOPE_IDENTITY();
END
UPDATE [dbo].[Group] SET GroupLeader = @userId WHERE Id = @groupId AND GroupLeader IS NULL;
IF NOT EXISTS (SELECT 1 FROM [dbo].[Group_App] WHERE Id = @groupId) INSERT INTO [dbo].[Group_App] (Id, IsDepartment) VALUES (@groupId, 0);
IF NOT EXISTS (SELECT 1 FROM [dbo].[GroupUser] WHERE GroupId = @groupId AND UserId = @userId)
    INSERT INTO [dbo].[GroupUser] (GroupId, UserId, ClientID) VALUES (@groupId, @userId, @clientId);
INSERT INTO [dbo].[ScreenPermissions] (GroupId, ScreenID, ClientID, IsCreatePermission, IsViewPermission, IsApproveReject,
    IsEditPermission, IsDuplicatePermission, IsUploadPermission, IsDownloadPermission, IsViewSensitiveInfo, IsAccessSensitiveDoc, Visibility, AllAccess)
SELECT @groupId, s.Id, @clientId, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1
FROM [dbo].[AppScreen] s
WHERE s.Id >= 1000 AND NOT EXISTS (SELECT 1 FROM [dbo].[ScreenPermissions] p WHERE p.GroupId = @groupId AND p.ScreenID = s.Id);
-- Give the admin a user code so it is listed in User Management.
UPDATE [dbo].[User] SET UserCode = N'IE0001', Status = N'ACTIVE', StatusToggle = 1 WHERE Id = @userId AND NULLIF(UserCode, N'') IS NULL;
GO

-- "Producers" group: required for producer self-service logins (ProducerService.CreateLinkedUserAsync).
-- Same as PostgreSQL migrations 025/034/035/037. Their NBQUOTESSCREEN grant is mapped to NEWBUSINESSINDIVIDUAL,
-- because NBQUOTESSCREEN is not in the screen catalogue.
DECLARE @clientId bigint = (SELECT TOP 1 ClientId FROM [dbo].[User] WHERE Email = N'admin@insureedge.local');
DECLARE @userId bigint = (SELECT TOP 1 Id FROM [dbo].[User] WHERE Email = N'admin@insureedge.local');
DECLARE @prodGroupId bigint = (SELECT TOP 1 Id FROM [dbo].[Group] WHERE GroupName = N'Producers' AND ClientID = @clientId);
IF @prodGroupId IS NULL
BEGIN
    INSERT INTO [dbo].[Group] (GroupCode, GroupName, GroupDesc, GroupLeader, Status, CreatedBy, CreatedOn, ClientID, MemberCount)
    VALUES (N'PROD01', N'Producers', N'Producer self-service login — quote creation only.', @userId, N'ACTIVE', @userId, GETUTCDATE(), @clientId, 0);
    SET @prodGroupId = SCOPE_IDENTITY();
END
IF NOT EXISTS (SELECT 1 FROM [dbo].[Group_App] WHERE Id = @prodGroupId) INSERT INTO [dbo].[Group_App] (Id, IsDepartment) VALUES (@prodGroupId, 0);
INSERT INTO [dbo].[ScreenPermissions] (GroupId, ScreenID, ClientID, IsViewPermission, IsCreatePermission, IsEditPermission,
    IsDuplicatePermission, IsUploadPermission, IsDownloadPermission, IsViewSensitiveInfo, IsAccessSensitiveDoc, IsApproveReject, Visibility, AllAccess)
SELECT @prodGroupId, s.Id, @clientId, g.v, g.c, g.e, 0, g.u, g.d, 0, 0, 0, 1, 0
FROM (VALUES (N'NEWBUSINESSINDIVIDUAL', 1, 1, 1, 1, 1),   -- 034 (was NBQUOTESSCREEN)
             (N'DIST_VIEWINTERMEDIARY', 1, 0, 0, 0, 0),   -- 035
             (N'FNOLREGSCREEN',         1, 1, 1, 0, 0),   -- 037
             -- The dashboard's producer widgets (renewal radar, pending cancellations) need DASHBOARD view,
             -- which the PostgreSQL migrations never granted, so producers got 403 on the whole dashboard.
             (N'DASHBOARD',             1, 0, 0, 0, 0))
     AS g(code, v, c, e, u, d)
JOIN [dbo].[AppScreen] s ON s.ScreenCode = g.code AND s.Id >= 1000
WHERE NOT EXISTS (SELECT 1 FROM [dbo].[ScreenPermissions] p WHERE p.GroupId = @prodGroupId AND p.ScreenID = s.Id);
GO
