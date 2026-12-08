// SOTP-146: Client Rights are the upper limit for the client's User Groups.
using FluentAssertions;
using InsureEdge.Application.DTOs.Group;
using InsureEdge.Application.Services;
using Xunit;

namespace InsureEdge.UnitTests;

public class ClientRightsLimitTests
{
    private static ScreenPermissionSaveDto Row(long id, bool view = false, bool add = false, bool edit = false, bool approve = false) =>
        new(id, view, add, edit, false, false, false, false, false, approve);

    [Fact]
    public void Clamp_keeps_only_permissions_the_client_also_holds()
    {
        var group = Row(1, view: true, add: true, edit: true, approve: true);
        var client = Row(1, view: true, edit: true);

        ClientRightsLimit.Clamp(group, client).Should().Be(Row(1, view: true, edit: true));
    }

    [Fact]
    public void Clamp_without_a_client_row_removes_everything()
    {
        ClientRightsLimit.Clamp(Row(1, view: true, add: true), null).Should().Be(Row(1));
    }

    [Fact]
    public void ClampAll_without_configured_client_rights_changes_nothing()
    {
        var permissions = new List<ScreenPermissionSaveDto> { Row(1, view: true, approve: true), Row(2, add: true) };

        ClientRightsLimit.ClampAll(permissions, null).Should().Equal(permissions);
    }

    [Fact]
    public void ClampAll_with_client_rights_limits_each_screen_to_its_own_row()
    {
        var limits = new Dictionary<long, ScreenPermissionSaveDto> { [1] = Row(1, view: true) };

        ClientRightsLimit.ClampAll([Row(1, view: true, add: true), Row(2, view: true)], limits)
            .Should().Equal(Row(1, view: true), Row(2));
    }

    [Fact]
    public void AllowedKeys_lists_the_frontend_permission_keys_the_client_holds()
    {
        ClientRightsLimit.AllowedKeys(Row(1, view: true, approve: true))
            .Should().Equal("isViewPermission", "isApproveReject");
        ClientRightsLimit.AllowedKeys(null).Should().BeEmpty();
    }

    [Theory]
    [InlineData("Client Management", true)]
    [InlineData(" client management ", true)]
    [InlineData("Claims", false)]
    [InlineData(null, false)]
    public void Client_Management_module_is_kept_out_of_client_rights(string? moduleName, bool expected)
    {
        ClientRightsLimit.IsExemptModule(moduleName).Should().Be(expected);
    }

    [Theory]
    [InlineData(true, "Claims", false)]
    [InlineData(false, "Claims", true)]
    [InlineData(true, "Client Management", true)]
    public void Hidden_and_Client_Management_screens_are_outside_the_limit(bool visible, string module, bool expected)
    {
        ClientRightsLimit.IsExemptScreen(visible, module).Should().Be(expected);
    }

    [Fact]
    public void Exempt_screens_are_fully_allowed_in_the_limit()
    {
        var limit = ClientRightsLimit.BuildLimit([ClientRightsLimit.None(1) with { IsViewPermission = true }], [7]);
        ClientRightsLimit.IsFull(limit[7]).Should().BeTrue();
        ClientRightsLimit.Clamp(ClientRightsLimit.Full(1), limit[1]).Should().Be(ClientRightsLimit.None(1) with { IsViewPermission = true });
        ClientRightsLimit.Clamp(ClientRightsLimit.Full(7), limit[7]).Should().Be(ClientRightsLimit.Full(7));
    }

    [Theory]
    [InlineData("User Management", true)]
    [InlineData(" user groups management ", true)]
    [InlineData("Client Management", false)]
    [InlineData("Claims", false)]
    public void User_and_group_management_view_is_always_in_client_rights(string module, bool expected)
    {
        ClientRightsLimit.IsAlwaysViewModule(module).Should().Be(expected);
    }

    [Fact]
    public void Always_view_screens_get_view_in_the_limit_even_when_not_saved()
    {
        var limit = ClientRightsLimit.BuildLimit([], [], [5]);
        limit[5].Should().Be(ClientRightsLimit.None(5) with { IsViewPermission = true });
    }
}
