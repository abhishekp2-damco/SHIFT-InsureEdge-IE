// SOTP-177 / SOTP-191: rules for Client Company Products (Line of Business access).
namespace InsureEdge.Application.Services;

public static class ProductAccessRules
{
    // A LOB with sub-products is selected once at least one sub-product is selected. A LOB that has
    // no sub-products (e.g. Umbrella, Inland Marine, Business Owners) is selected when the company
    // has an access row for it.
    public static bool IsLineOfBusinessSelected(int subProductCount, bool hasAccess, int selectedSubProductCount)
        => subProductCount == 0 ? hasAccess : selectedSubProductCount > 0;

    // SOTP-191: jurisdictions are the states of the company's country, or provinces for Canada.
    public static string JurisdictionCountryCode(string? companyCountry)
        => string.Equals(companyCountry?.Trim(), "Canada", StringComparison.OrdinalIgnoreCase) ? "CA" : "US";
}
