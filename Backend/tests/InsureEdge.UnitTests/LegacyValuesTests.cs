using InsureEdge.Application.Services;
using Xunit;

namespace InsureEdge.UnitTests;

// Data copied from the OutSystems server uses OutSystems values; the app reads them as its own.
public class LegacyValuesTests
{
    [Theory]
    [InlineData("POLICIESINDIVIDUAL", "POLICY")]
    [InlineData("POLICIESBUSINESS", "POLICY")]
    [InlineData("POLICY", "POLICY")]
    [InlineData("RENEWALINDIVIDUAL", "RENEWAL")]
    [InlineData("ENDORSEMENTINDIVIDUAL", "ENDORSEMENT")]
    [InlineData("NEWBUSINESSINDIVIDUAL", "NEWBUSINESSINDIVIDUAL")]
    [InlineData("NEWBUSINESS", "NEWBUSINESS")]
    public void Policy_type(string stored, string read) => Assert.Equal(read, LegacyValues.NormalizePolicyType(stored));

    [Theory]
    [InlineData("ACTIVE", "Active")]
    [InlineData("Active", "Active")]
    [InlineData("CANCELLED", "Cancelled")]
    [InlineData("NONRENEWED", "DONOTRENEW")]
    [InlineData("DONOTRENEW", "DONOTRENEW")]
    [InlineData("INACTIVE", "Inactive")]
    [InlineData("Pending", "Pending")]
    public void Policy_status(string stored, string read) => Assert.Equal(read, LegacyValues.NormalizePolicyStatus(stored));

    [Theory]
    [InlineData("INDIVIDUAL", "Individual")]
    [InlineData("individual", "Individual")]
    [InlineData("CORPORATION", "Business")]
    [InlineData("JOINTVENTURE", "Business")]
    [InlineData("Business", "Business")]
    [InlineData("", "")]
    public void Account_type(string stored, string read) => Assert.Equal(read, LegacyValues.NormalizeAccountType(stored));

    [Fact]
    public void Every_policy_kind_lists_the_app_value_and_the_outsystems_codes()
    {
        Assert.Contains("POLICIESINDIVIDUAL", LegacyValues.CodesFor("POLICY"));
        Assert.Contains("POLICY", LegacyValues.CodesFor("POLICY"));
        Assert.Contains("RENEWALINDIVIDUAL", LegacyValues.CodesFor("RENEWAL"));
        Assert.Contains("ENDORSEMENTINDIVIDUAL", LegacyValues.CodesFor("ENDORSEMENT"));
        Assert.Contains("NEWBUSINESSINDIVIDUAL", LegacyValues.CodesFor("NEWBUSINESS"));
    }

    [Fact]
    public void A_nonrenewed_outsystems_policy_ranks_as_live_like_do_not_renew() =>
        Assert.Equal(0, PolicyRules.StatusRank(LegacyValues.NormalizePolicyStatus("NONRENEWED")));
}
