// Go-Live WP-1: the New Business Policy Package is generated in the background after a policy is
// issued, as OutSystems does (IssuePolicyHB_BL → LaunchGenerateAndSaveNewBusinessPolicyPackage).
// Plumsail can take up to ~100 s, so issuing does not wait for it. A failure is logged; the
// package can be generated again from the Documents screen (generate-policy-package).
using System.Threading.Channels;
using InsureEdge.Application.Interfaces;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace InsureEdge.Infrastructure.BackgroundJobs;

public sealed record PolicyPackageRequest(long ClientId, long PolicyId, long CreatedBy);

public interface IPolicyPackageQueue
{
    /// <summary>Queues the New Business Policy Package for a just-issued policy.</summary>
    void QueueNewBusinessPackage(PolicyPackageRequest request);
}

public class PolicyPackageQueue : BackgroundService, IPolicyPackageQueue
{
    private readonly Channel<PolicyPackageRequest> _queue = Channel.CreateUnbounded<PolicyPackageRequest>();
    private readonly IServiceScopeFactory _scopes;
    private readonly ILogger<PolicyPackageQueue> _log;

    public PolicyPackageQueue(IServiceScopeFactory scopes, ILogger<PolicyPackageQueue> log)
    {
        _scopes = scopes;
        _log = log;
    }

    public void QueueNewBusinessPackage(PolicyPackageRequest request)
    {
        _queue.Writer.TryWrite(request);
        _log.LogInformation("New Business Policy Package queued for policy {PolicyId}.", request.PolicyId);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await foreach (var request in _queue.Reader.ReadAllAsync(stoppingToken))
                await GenerateAsync(request, stoppingToken);
        }
        catch (OperationCanceledException) { }
    }

    internal async Task GenerateAsync(PolicyPackageRequest request, CancellationToken ct)
    {
        try
        {
            using var scope = _scopes.CreateScope();
            var documents = scope.ServiceProvider.GetRequiredService<IDocumentGenerationService>();
            var result = await documents.GenerateNewBusinessPolicyPackageAsync(request.ClientId, request.PolicyId, request.CreatedBy, ct);
            if (result.Success)
                _log.LogInformation("New Business Policy Package saved for policy {PolicyId} (document {DocumentId}).", request.PolicyId, result.DocumentId);
            else
                _log.LogWarning("New Business Policy Package not generated for policy {PolicyId}: {Message}", request.PolicyId, result.Message);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _log.LogError(ex, "New Business Policy Package failed for policy {PolicyId}.", request.PolicyId);
        }
    }
}
