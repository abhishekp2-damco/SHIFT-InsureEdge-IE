using FluentAssertions;
using InsureEdge.Infrastructure.Services;
using Xunit;

namespace InsureEdge.UnitTests;

public class ProducerServiceTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void ResolveDefaultPassword_uses_a_random_password_when_configuration_is_missing_or_blank(string? configuredPassword)
    {
        var first = ProducerService.ResolveDefaultPassword(configuredPassword);
        var second = ProducerService.ResolveDefaultPassword(configuredPassword);

        first.Should().NotBeNullOrWhiteSpace();
        first.Length.Should().BeGreaterThanOrEqualTo(24);
        first.Should().NotBe(second);
        first.Should().NotBe("Producer@123");
    }

    [Fact]
    public void ResolveDefaultPassword_preserves_a_configured_password()
    {
        ProducerService.ResolveDefaultPassword("Configured-password").Should().Be("Configured-password");
    }
}
