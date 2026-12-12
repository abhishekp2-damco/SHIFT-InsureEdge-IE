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
GO
