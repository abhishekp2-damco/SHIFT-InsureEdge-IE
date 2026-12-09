// SOTP-146 / SOTP-177 on SQL Server: checks the EF model maps the team's new Client Rights and sub-product
// columns onto the mirrored legacy tables and the app companion tables (database/mssql-app/012, 013).
// No database is needed: the model and the generated SQL are inspected only.
using FluentAssertions;
using InsureEdge.Domain.Entities;
using InsureEdge.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Xunit;

namespace InsureEdge.UnitTests;

public class ClientRightsSqlServerMappingTests
{
    private static InsureEdgeDbContext NewContext() => new(
        new DbContextOptionsBuilder<InsureEdgeDbContext>()
            .UseSqlServer("Server=unused;Database=InsureEdge_App_DEV;Trusted_Connection=True;TrustServerCertificate=True")
            .Options);

    [Fact]
    public void ClientRights_query_leaves_out_intermediary_and_adjuster_rows()
    {
        using var db = NewContext();
        var sql = db.ClientScreenPermissions.Where(p => p.ClientId == 1).ToQueryString();

        // OutSystems keeps intermediary/adjuster rights in ScreenPermissions with no group (AdjusterId 0 = none).
        sql.Should().Contain("[GroupId] IS NULL");
        sql.Should().Contain("[IntermediaryId]");
        sql.Should().Contain("[AdjusterId]");
        sql.Should().Contain("COALESCE");
    }

    [Fact]
    public void ScreenPermissions_stays_on_the_legacy_table_and_update_columns_use_the_companion()
    {
        using var db = NewContext();
        var entity = db.Model.FindEntityType(typeof(ScreenPermissions))!;
        var legacy = StoreObjectIdentifier.Table("ScreenPermissions", null);
        var companion = StoreObjectIdentifier.Table("ScreenPermissions_App", null);

        entity.GetTableName().Should().Be("ScreenPermissions");
        entity.FindProperty(nameof(ScreenPermissions.GroupId))!.IsNullable.Should().BeTrue();
        entity.FindProperty("IntermediaryId")!.GetColumnName(legacy).Should().Be("IntermediaryId");
        entity.FindProperty("AdjusterId")!.GetColumnName(legacy).Should().Be("AdjusterId");

        // The legacy table has no UpdatedBy/UpdatedOn: they must map only to the companion table.
        entity.FindProperty(nameof(ScreenPermissions.UpdatedBy))!.GetColumnName(companion).Should().Be("UpdatedBy");
        entity.FindProperty(nameof(ScreenPermissions.UpdatedOn))!.GetColumnName(companion).Should().Be("UpdatedOn");
        entity.FindProperty(nameof(ScreenPermissions.UpdatedBy))!.GetColumnName(legacy).Should().BeNull();
        entity.FindProperty(nameof(ScreenPermissions.UpdatedOn))!.GetColumnName(legacy).Should().BeNull();
    }

    [Fact]
    public void Group_rights_query_still_filters_on_group()
    {
        using var db = NewContext();
        var sql = db.ScreenPermissions.Where(sp => sp.ClientId == 1 && sp.GroupId != null).ToQueryString();
        sql.Should().Contain("[GroupId] IS NOT NULL");
        sql.Should().Contain("ScreenPermissions_App");
    }

    [Fact]
    public void Tranzpay_columns_map_to_the_payment_companion_and_the_cross_table_index_is_dropped()
    {
        using var db = NewContext();
        var entity = db.Model.FindEntityType(typeof(PolicyPaymentTransaction))!;
        var legacy = StoreObjectIdentifier.Table("PolicyPaymentTransaction", null);
        var companion = StoreObjectIdentifier.Table("PolicyPaymentTransaction_App", null);

        foreach (var name in new[] { nameof(PolicyPaymentTransaction.TranzpayLastCheckedOn),
                     nameof(PolicyPaymentTransaction.TranzpayCallbackReceivedOn),
                     nameof(PolicyPaymentTransaction.TranzpayVerificationAttempts) })
        {
            entity.FindProperty(name)!.GetColumnName(companion).Should().Be(name);
            entity.FindProperty(name)!.GetColumnName(legacy).Should().BeNull();
        }
        entity.GetIndexes().Should().NotContain(i => i.GetDatabaseName() == "ux_policy_payment_transaction_tranzpay_reference");
    }

    [Fact]
    public void SubProduct_display_order_maps_to_the_app_table()
    {
        using var db = NewContext();
        var entity = db.Model.FindEntityType(typeof(InsuranceSubProduct))!;
        entity.GetTableName().Should().Be("InsuranceSubProduct");
        entity.FindProperty(nameof(InsuranceSubProduct.DisplayOrder))!
            .GetColumnName(StoreObjectIdentifier.Table("InsuranceSubProduct", null)).Should().Be("DisplayOrder");
    }
}
