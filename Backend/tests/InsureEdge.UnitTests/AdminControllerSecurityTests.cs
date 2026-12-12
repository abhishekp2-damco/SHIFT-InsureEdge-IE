// The admin test endpoints must not be open to anonymous callers (they were [AllowAnonymous]).
using System.Reflection;
using FluentAssertions;
using InsureEdge.API.Controllers;
using InsureEdge.API.Filters;
using Microsoft.AspNetCore.Authorization;
using Xunit;

namespace InsureEdge.UnitTests;

public class AdminControllerSecurityTests
{
    [Fact]
    public void AdminController_requires_a_signed_in_non_producer()
    {
        var type = typeof(AdminController);
        type.GetCustomAttribute<AllowAnonymousAttribute>().Should().BeNull();
        type.GetCustomAttribute<AuthorizeAttribute>().Should().NotBeNull();
        type.GetCustomAttribute<ProducerForbiddenAttribute>().Should().NotBeNull();
    }

    [Fact]
    public void Every_admin_action_needs_a_permission_and_none_allows_anonymous()
    {
        var actions = typeof(AdminController).GetMethods(BindingFlags.Instance | BindingFlags.Public | BindingFlags.DeclaredOnly);
        actions.Should().NotBeEmpty();
        foreach (var action in actions)
        {
            action.GetCustomAttribute<AllowAnonymousAttribute>().Should().BeNull(action.Name);
            action.GetCustomAttributes().Should().Contain(a => a.GetType().Name == "PermissionAttribute", action.Name);
        }
    }
}
