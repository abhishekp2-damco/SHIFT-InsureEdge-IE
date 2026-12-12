-- Tranzpay hosted-payment reconciliation metadata. Additive and safe to re-run.
ALTER TABLE policy_payment_transaction
    ADD COLUMN IF NOT EXISTS tranzpay_last_checked_on timestamptz,
    ADD COLUMN IF NOT EXISTS tranzpay_callback_received_on timestamptz,
    ADD COLUMN IF NOT EXISTS tranzpay_verification_attempts integer NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS ux_policy_payment_transaction_tranzpay_reference
    ON policy_payment_transaction(client_id, customer_reference_id)
    WHERE customer_reference_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_policy_payment_transaction_tranzpay_pending
    ON policy_payment_transaction(transaction_status, tranzpay_last_checked_on)
    WHERE customer_reference_id IS NOT NULL AND COALESCE(is_paid, false) = false;
