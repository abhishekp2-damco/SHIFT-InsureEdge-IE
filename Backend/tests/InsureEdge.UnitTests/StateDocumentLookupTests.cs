// Go-Live WP-0: risk-location state and the StateDocument table (database/mssql-app/015_state_documents.sql).
using FluentAssertions;
using InsureEdge.Domain.Entities;
using InsureEdge.Infrastructure.Data;
using InsureEdge.Infrastructure.Documents;
using Microsoft.EntityFrameworkCore;
using Xunit;
using static InsureEdge.Infrastructure.Documents.RiskStateResolver;

namespace InsureEdge.UnitTests;

public class StateDocumentLookupTests
{
    private static readonly Dictionary<string, string> States = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Alabama"] = "AL", ["Florida"] = "FL", ["Texas"] = "TX", ["District of Columbia"] = "DC",
    };

    [Fact]
    public void Risk_location_wins_over_mailing_and_policy_state()
        => PickState(
            [new("MAILING", "Texas", null, true), new(null, "Florida", 2, true), new("", "Alabama", 1, true)],
            "Texas").Should().Be("Alabama");

    [Fact]
    public void Mailing_address_is_used_when_there_is_no_risk_location()
        => PickState([new("MAILING", "Florida", null, true)], "Texas").Should().Be("Florida");

    [Fact]
    public void Policy_state_is_the_last_fallback_and_inactive_or_blank_addresses_are_ignored()
        => PickState([new(null, "Alabama", 1, false), new(null, "  ", 2, true)], "Texas").Should().Be("Texas");

    [Fact]
    public void No_state_anywhere_gives_null()
        => PickState([], null).Should().BeNull();

    [Theory]
    [InlineData("Florida", "FL")]
    [InlineData(" district of columbia ", "DC")]
    [InlineData("tx", "TX")]
    [InlineData("Ontario", null)]
    [InlineData("ZZ", null)]
    public void State_names_map_to_abbreviations(string state, string? expected)
        => ToAbbreviation(state, States).Should().Be(expected);

    [Fact]
    public void StateDocument_maps_to_the_app_table_and_filters_on_kind_state_and_active()
    {
        using var db = new InsureEdgeDbContext(new DbContextOptionsBuilder<InsureEdgeDbContext>()
            .UseSqlServer("Server=unused;Database=InsureEdge_App_DEV;Trusted_Connection=True;TrustServerCertificate=True").Options);

        var entity = db.Model.FindEntityType(typeof(StateDocument))!;
        entity.GetTableName().Should().Be("StateDocument");

        var sql = db.StateDocuments.Where(d => d.ClientId == 1 && d.DocumentKind == StateDocumentKinds.MandatoryNotice
            && d.StateAbbreviation == "AL" && d.IsActive).ToQueryString();
        sql.Should().Contain("FROM [StateDocument]").And.Contain("[DocumentKind]").And.Contain("[StateAbbreviation]").And.Contain("[IsActive]");
    }
}
