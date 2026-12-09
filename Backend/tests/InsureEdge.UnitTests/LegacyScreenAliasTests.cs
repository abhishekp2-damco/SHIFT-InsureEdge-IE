// SQL Server: NBQUOTESSCREEN and RENEWALSSCREEN were extra PostgreSQL screens (db/010) that the OutSystems
// screen catalogue does not have. Without the alias every rating and renewal endpoint returned 403.
using FluentAssertions;
using InsureEdge.Infrastructure.Identity;
using Xunit;

namespace InsureEdge.UnitTests;

public class LegacyScreenAliasTests
{
    [Theory]
    [InlineData("NBQUOTESSCREEN", "NEWBUSINESSINDIVIDUAL")]
    [InlineData("nbquotesscreen", "NEWBUSINESSINDIVIDUAL")]
    [InlineData("RENEWALSSCREEN", "RENEWALINDIVIDUAL")]
    public void Legacy_postgres_screens_resolve_to_catalogue_screens(string code, string expected)
        => PermissionResolver.MapScreenCode(code).Should().Be(expected);

    [Theory]
    [InlineData("NEWBUSINESSINDIVIDUAL")]
    [InlineData("RENEWALBUSINESS")]
    [InlineData("CLAIMENQUIRYSCREEN")]
    [InlineData("DASHBOARD")]
    public void Catalogue_screens_are_unchanged(string code)
        => PermissionResolver.MapScreenCode(code).Should().Be(code);
}
