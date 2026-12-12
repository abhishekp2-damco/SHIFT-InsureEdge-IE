-- InsureEdge_App_DEV: Tranzpay hosted-payment reconciliation columns on SQL Server
-- (PostgreSQL version: docs/archive/postgresql/db/059_tranzpay_integration.sql, branch SHIFT).
-- PolicyPaymentTransaction is a legacy table (DEV) and is not changed; the new columns go in its
-- PolicyPaymentTransaction_App companion (EF SplitToTable).
-- Not ported:
--   * the unique index (client_id, customer_reference_id): ClientId is in the companion and CustomerReferenceId in the
--     legacy table, so no single-table index can cover both. TranzpayPaymentService creates one reference per payment.
--   * the "pending" index: a performance index on the legacy table, which must stay identical to the server.
-- Safe to re-run.
SET NOCOUNT ON;
GO
IF COL_LENGTH(N'dbo.PolicyPaymentTransaction_App', N'TranzpayLastCheckedOn') IS NULL
    ALTER TABLE [dbo].[PolicyPaymentTransaction_App] ADD [TranzpayLastCheckedOn] datetime2 NULL;
IF COL_LENGTH(N'dbo.PolicyPaymentTransaction_App', N'TranzpayCallbackReceivedOn') IS NULL
    ALTER TABLE [dbo].[PolicyPaymentTransaction_App] ADD [TranzpayCallbackReceivedOn] datetime2 NULL;
IF COL_LENGTH(N'dbo.PolicyPaymentTransaction_App', N'TranzpayVerificationAttempts') IS NULL
    ALTER TABLE [dbo].[PolicyPaymentTransaction_App] ADD [TranzpayVerificationAttempts] int NOT NULL
        CONSTRAINT [DF_PolicyPaymentTransaction_App_TranzpayVerificationAttempts] DEFAULT 0;
-- 002_app_schema.sql (generated from the EF model) already creates the column NOT NULL with no default, so the
-- ADD above is skipped there; companion rows inserted without the column (003, 009) then fail. Add the default.
IF NOT EXISTS (SELECT 1 FROM sys.default_constraints
               WHERE parent_object_id = OBJECT_ID(N'dbo.PolicyPaymentTransaction_App')
                 AND COL_NAME(parent_object_id, parent_column_id) = N'TranzpayVerificationAttempts')
    ALTER TABLE [dbo].[PolicyPaymentTransaction_App]
        ADD CONSTRAINT [DF_PolicyPaymentTransaction_App_TranzpayVerificationAttempts] DEFAULT 0 FOR [TranzpayVerificationAttempts];
GO
