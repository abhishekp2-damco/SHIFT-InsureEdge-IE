using InsureEdge.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace InsureEdge.Infrastructure.Migrations;

[DbContext(typeof(InsureEdgeDbContext))]
[Migration("20261208093000_AddTranzpayIntegration")]
public partial class AddTranzpayIntegration : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<DateTime>(name: "tranzpay_last_checked_on", table: "policy_payment_transaction", type: "timestamp with time zone", nullable: true);
        migrationBuilder.AddColumn<DateTime>(name: "tranzpay_callback_received_on", table: "policy_payment_transaction", type: "timestamp with time zone", nullable: true);
        migrationBuilder.AddColumn<int>(name: "tranzpay_verification_attempts", table: "policy_payment_transaction", type: "integer", nullable: false, defaultValue: 0);
        migrationBuilder.Sql("CREATE UNIQUE INDEX IF NOT EXISTS ux_policy_payment_transaction_tranzpay_reference ON policy_payment_transaction(client_id, customer_reference_id) WHERE customer_reference_id IS NOT NULL;");
        migrationBuilder.Sql("CREATE INDEX IF NOT EXISTS idx_policy_payment_transaction_tranzpay_pending ON policy_payment_transaction(transaction_status, tranzpay_last_checked_on) WHERE customer_reference_id IS NOT NULL AND COALESCE(is_paid, false) = false;");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("DROP INDEX IF EXISTS idx_policy_payment_transaction_tranzpay_pending;");
        migrationBuilder.Sql("DROP INDEX IF EXISTS ux_policy_payment_transaction_tranzpay_reference;");
        migrationBuilder.DropColumn(name: "tranzpay_last_checked_on", table: "policy_payment_transaction");
        migrationBuilder.DropColumn(name: "tranzpay_callback_received_on", table: "policy_payment_transaction");
        migrationBuilder.DropColumn(name: "tranzpay_verification_attempts", table: "policy_payment_transaction");
    }
}
