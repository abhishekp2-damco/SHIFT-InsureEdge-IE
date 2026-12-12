// Go-Live code review CR-3: LenderDock must accept a payment for a Pending Cancellation policy.
using FluentAssertions;
using InsureEdge.Application.Services;
using InsureEdge.Infrastructure.Data;
using InsureEdge.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace InsureEdge.UnitTests;

public class LenderDockInboundServiceTests
{
    [Fact]
    public void Pending_cancellation_policies_can_be_paid_and_found()
    {
        LenderDockInboundService.PayableStatuses.Should().BeEquivalentTo("Active", PolicyRules.StatusPendingCancellation, "PENDING CANCELLATION");
        LenderDockInboundService.SearchableStatuses.Should().BeEquivalentTo("Active", PolicyRules.StatusPendingCancellation, "PENDING CANCELLATION", "Cancelled");
    }

    [Fact]
    public void Payment_filter_translates_to_an_IN_list_on_SQL_Server()
    {
        using var db = new InsureEdgeDbContext(new DbContextOptionsBuilder<InsureEdgeDbContext>()
            .UseSqlServer("Server=unused;Database=InsureEdge_App_DEV;Trusted_Connection=True;TrustServerCertificate=True").Options);

        var sql = db.Policies.Where(p => LenderDockInboundService.PayableStatuses.Contains(p.PolicyStatus!)).ToQueryString();

        sql.Should().Contain("[PolicyStatus]").And.Contain("N'PENDINGCANCELLATION'");
    }

    [Theory]
    [InlineData("Active", "NEWBUSINESSINDIVIDUAL", "NBS")]
    [InlineData("Active", "RENEWALINDIVIDUAL", "Renewal")]
    [InlineData(PolicyRules.StatusPendingCancellation, "NEWBUSINESSINDIVIDUAL", "NBS")]
    [InlineData(PolicyRules.StatusPendingCancellation, "RENEWALINDIVIDUAL", "Renewal")]
    [InlineData(PolicyRules.StatusPendingCancellation, "POLICY", "Active")]
    [InlineData("Cancelled", "POLICY", "Canceled")]
    [InlineData("Active", "POLICY", "Active")]
    public void Pending_cancellation_is_reported_as_in_force(string status, string type, string expected) =>
        LenderDockInboundService.MapStatus(status, type).Should().Be(expected);
}
