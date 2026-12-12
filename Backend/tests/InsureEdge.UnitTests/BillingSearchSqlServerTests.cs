// Billing policy-payments search on SQL Server: the filters must translate to LIKE
// (EF.Functions.ILike is PostgreSQL-only and throws on SQL Server).
// No database is needed: only the generated SQL is inspected.
using FluentAssertions;
using InsureEdge.API.Controllers;
using InsureEdge.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace InsureEdge.UnitTests;

public class BillingSearchSqlServerTests
{
    private static InsureEdgeDbContext NewContext() => new(
        new DbContextOptionsBuilder<InsureEdgeDbContext>()
            .UseSqlServer("Server=unused;Database=InsureEdge_App_DEV;Trusted_Connection=True;TrustServerCertificate=True")
            .Options);

    [Fact]
    public void All_search_filters_translate_to_LIKE_on_SQL_Server()
    {
        using var db = NewContext();
        var query = BillingController.FilterPolicyPayments(
            db.PolicyPaymentTransactions.AsNoTracking(),
            mortgageeName: "First Bank",
            loanNumber: "LN-1",
            policyholderName: "Smith",
            policyNumber: "HB-100",
            policyholderAddress: "Main St");

        var sql = query.ToQueryString();

        sql.Should().NotContainEquivalentOf("ILIKE");
        System.Text.RegularExpressions.Regex.Matches(sql, @"\bLIKE\b").Count.Should().Be(5);
        sql.Should().Contain("ESCAPE N'\\'");
    }

    [Fact]
    public void No_filters_adds_no_LIKE()
    {
        using var db = NewContext();
        var sql = BillingController.FilterPolicyPayments(
            db.PolicyPaymentTransactions.AsNoTracking(), null, " ", null, "", null).ToQueryString();
        sql.Should().NotContain("LIKE");
    }

    [Theory]
    [InlineData("  smith ", "%smith%")]
    [InlineData("50%", "%50\\%%")]
    [InlineData("A_B", "%A\\_B%")]
    [InlineData("[x]", "%\\[x]%")]
    [InlineData("a\\b", "%a\\\\b%")]
    public void Search_text_is_trimmed_and_wildcards_match_literally(string input, string expected)
    {
        BillingController.ContainsPattern(input).Should().Be(expected);
    }
}
