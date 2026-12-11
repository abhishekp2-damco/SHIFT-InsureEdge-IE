// Go-Live WP-1: the New Business Policy Package is built in the background after a policy is issued.
using FluentAssertions;
using InsureEdge.Application.Interfaces;
using InsureEdge.Infrastructure.BackgroundJobs;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using Xunit;

namespace InsureEdge.UnitTests;

public class PolicyPackageQueueTests
{
    private static (PolicyPackageQueue Queue, Mock<IDocumentGenerationService> Documents) Create()
    {
        var documents = new Mock<IDocumentGenerationService>();
        var services = new ServiceCollection().AddScoped(_ => documents.Object).BuildServiceProvider();
        var queue = new PolicyPackageQueue(services.GetRequiredService<IServiceScopeFactory>(), NullLogger<PolicyPackageQueue>.Instance);
        return (queue, documents);
    }

    [Fact]
    public async Task Queued_policy_gets_its_package_generated_for_the_issuing_user()
    {
        var (queue, documents) = Create();
        var done = new TaskCompletionSource();
        documents.Setup(d => d.GenerateNewBusinessPolicyPackageAsync(1, 42, 7, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new GenerateDocumentResult(true, "ok", 99, null, "New Business Policy Package.pdf"))
            .Callback(() => done.TrySetResult());

        await queue.StartAsync(CancellationToken.None);
        queue.QueueNewBusinessPackage(new PolicyPackageRequest(1, 42, 7));
        var finished = await Task.WhenAny(done.Task, Task.Delay(TimeSpan.FromSeconds(10)));
        await queue.StopAsync(CancellationToken.None);

        finished.Should().Be(done.Task, "the queued package should be generated");
    }

    [Fact]
    public async Task A_failing_package_does_not_stop_the_queue()
    {
        var (queue, documents) = Create();
        documents.Setup(d => d.GenerateNewBusinessPolicyPackageAsync(1, 1, 7, It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException("Plumsail down"));
        documents.Setup(d => d.GenerateNewBusinessPolicyPackageAsync(1, 2, 7, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new GenerateDocumentResult(false, "template not configured", null, null, "x.pdf"));

        await queue.GenerateAsync(new PolicyPackageRequest(1, 1, 7), CancellationToken.None);
        await queue.GenerateAsync(new PolicyPackageRequest(1, 2, 7), CancellationToken.None);

        documents.Verify(d => d.GenerateNewBusinessPolicyPackageAsync(1, 2, 7, It.IsAny<CancellationToken>()), Times.Once);
    }
}
