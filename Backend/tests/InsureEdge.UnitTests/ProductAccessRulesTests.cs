// SOTP-177 / SOTP-191: Client Company Products rules.
using FluentAssertions;
using InsureEdge.Application.Services;
using Xunit;

namespace InsureEdge.UnitTests;

public class ProductAccessRulesTests
{
    [Theory]
    [InlineData(3, false, 0, false)] // LOB with sub-products, never saved
    [InlineData(3, true, 0, false)]  // saved but every sub-product deselected
    [InlineData(3, true, 2, true)]   // at least one sub-product selected
    [InlineData(0, false, 0, false)] // LOB without sub-products, not selected
    [InlineData(0, true, 0, true)]   // LOB without sub-products, selected (access row exists)
    public void Line_of_business_selection(int subProducts, bool hasAccess, int selected, bool expected)
    {
        ProductAccessRules.IsLineOfBusinessSelected(subProducts, hasAccess, selected).Should().Be(expected);
    }

    [Theory]
    [InlineData("Canada", "CA")]
    [InlineData(" canada ", "CA")]
    [InlineData("United States", "US")]
    [InlineData(null, "US")]
    public void Jurisdictions_follow_the_company_country(string? country, string expected)
    {
        ProductAccessRules.JurisdictionCountryCode(country).Should().Be(expected);
    }
}
