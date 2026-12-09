// SOTP-146: Client Management - Assign Client Rights.
using FluentAssertions;
using InsureEdge.Application.DTOs.Client;
using InsureEdge.Application.DTOs.Group;
using InsureEdge.Application.Interfaces;
using InsureEdge.Application.Services;
using InsureEdge.Application.Validation;
using Moq;
using Xunit;

namespace InsureEdge.UnitTests;

public class ClientRightsServiceTests
{
    private readonly Mock<IClientRepository> repository = new(MockBehavior.Strict);
    private readonly Mock<ICurrentTenantService> tenant = new(MockBehavior.Strict);

    public ClientRightsServiceTests()
    {
        tenant.SetupGet(x => x.ClientId).Returns(42);
        tenant.SetupGet(x => x.UserId).Returns(7);
    }

    private ClientService Service() => new(repository.Object, tenant.Object);

    private static ScreenPermissionSaveDto Row(long screenId, bool view = false, bool approve = false) =>
        new(screenId, view, false, false, false, false, false, false, false, approve);

    [Fact]
    public async Task Rights_read_is_scoped_to_authenticated_client()
    {
        var rights = new ClientRightsDto(true, [
            new(1, "DASHBOARD", "Dashboard", 1, "Dashboard", true, false, false, false, false, false, false, false, false),
        ]);
        repository.Setup(x => x.GetRightsAsync(42)).ReturnsAsync(rights);

        var result = await Service().GetRightsAsync();

        result.Should().BeSameAs(rights);
        repository.VerifyAll();
    }

    [Fact]
    public async Task Rights_save_is_scoped_and_forwards_complete_selection_with_audit_user()
    {
        var permissions = new List<ScreenPermissionSaveDto> { Row(1, view: true), Row(2, approve: true), Row(3) };
        repository.Setup(x => x.SaveRightsAsync(42, permissions, 7)).ReturnsAsync(3);

        var (error, groupsUpdated) = await Service().SaveRightsAsync(new SaveClientRightsRequest(permissions));

        error.Should().BeNull();
        groupsUpdated.Should().Be(3);
        repository.VerifyAll();
    }

    [Fact]
    public async Task Rights_save_accepts_an_empty_selection_to_revoke_everything()
    {
        var permissions = new List<ScreenPermissionSaveDto>();
        repository.Setup(x => x.SaveRightsAsync(42, permissions, 7)).ReturnsAsync(0);

        var (error, _) = await Service().SaveRightsAsync(new SaveClientRightsRequest(permissions));

        error.Should().BeNull();
        repository.VerifyAll();
    }

    [Fact]
    public async Task Rights_save_rejects_duplicate_screens_without_touching_the_repository()
    {
        var (error, _) = await Service().SaveRightsAsync(new SaveClientRightsRequest([Row(5, view: true), Row(5)]));

        error.Should().NotBeNull();
        repository.VerifyNoOtherCalls();
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-3)]
    public void Validator_rejects_invalid_screen_ids(long screenId)
    {
        ClientValidator.ValidateRights(new SaveClientRightsRequest([Row(screenId, view: true)]))
            .Should().Be("Provide valid Client Rights to continue");
    }

    [Fact]
    public void Validator_rejects_missing_permission_list()
    {
        ClientValidator.ValidateRights(null).Should().Be("Provide Client Rights to continue");
        ClientValidator.ValidateRights(new SaveClientRightsRequest(null!)).Should().Be("Provide Client Rights to continue");
    }

    [Fact]
    public void Validator_accepts_unique_screens()
    {
        ClientValidator.ValidateRights(new SaveClientRightsRequest([Row(1, view: true), Row(2)])).Should().BeNull();
    }
}
