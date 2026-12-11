using InsureEdge.Domain.Entities;

namespace InsureEdge.Application.Interfaces;

/// <summary>Resolves a policy's risk-location state as a two-letter abbreviation (e.g. "AL").</summary>
public interface IRiskStateResolver
{
    /// <returns>The abbreviation, or null when the policy has no usable state.</returns>
    Task<string?> GetRiskStateAsync(long policyId, CancellationToken ct = default);
}

/// <summary>Finds the document configured for a state (StateDocument table).</summary>
public interface IStateDocumentResolver
{
    /// <returns>The active row, or null when none is configured for that state (e.g. AK/HI/LA/PA mandatory notices).</returns>
    Task<StateDocument?> GetAsync(long clientId, string documentKind, string? stateAbbreviation, CancellationToken ct = default);
}
