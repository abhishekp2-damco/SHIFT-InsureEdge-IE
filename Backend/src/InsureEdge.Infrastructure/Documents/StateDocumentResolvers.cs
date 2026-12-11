// Go-Live WP-0: risk-location state and state-specific document lookup.
// RiskAddress (legacy) keeps the state as a full name ("Florida"); the legacy [State] table maps it to "FL".
using InsureEdge.Application.Interfaces;
using InsureEdge.Domain.Entities;
using InsureEdge.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace InsureEdge.Infrastructure.Documents;

public class RiskStateResolver : IRiskStateResolver
{
    private readonly InsureEdgeDbContext _db;
    private Dictionary<string, string>? _abbreviations;

    public RiskStateResolver(InsureEdgeDbContext db) => _db = db;

    public async Task<string?> GetRiskStateAsync(long policyId, CancellationToken ct = default)
    {
        var addresses = await _db.RiskAddresses.AsNoTracking()
            .Where(a => a.PolicyId == policyId)
            .Select(a => new RiskAddressState(a.AddressType, a.State, a.LocationNumber, a.IsActive))
            .ToListAsync(ct);
        var policyState = await _db.Policies.AsNoTracking()
            .Where(p => p.Id == policyId).Select(p => p.StateProvince).FirstOrDefaultAsync(ct);

        var state = PickState(addresses, policyState);
        return state is null ? null : ToAbbreviation(state, await LoadAbbreviationsAsync(ct));
    }

    public sealed record RiskAddressState(string? AddressType, string? State, int? LocationNumber, bool? IsActive);
    private sealed record StateRow(string Name, string Abbreviation);

    /// <summary>
    /// Order: the active risk location (non-MAILING) with the lowest location number, then the mailing
    /// address, then the policy's own state. Inactive addresses are ignored.
    /// </summary>
    public static string? PickState(IEnumerable<RiskAddressState> addresses, string? policyState)
    {
        var usable = addresses.Where(a => a.IsActive != false && !string.IsNullOrWhiteSpace(a.State)).ToList();
        var location = usable
            .Where(a => !string.Equals(a.AddressType?.Trim(), "MAILING", StringComparison.OrdinalIgnoreCase))
            .OrderBy(a => a.LocationNumber ?? int.MaxValue)
            .FirstOrDefault();
        var mailing = usable.FirstOrDefault(a => string.Equals(a.AddressType?.Trim(), "MAILING", StringComparison.OrdinalIgnoreCase));
        var picked = location?.State ?? mailing?.State ?? policyState;
        return string.IsNullOrWhiteSpace(picked) ? null : picked.Trim();
    }

    /// <summary>Maps a state name to its abbreviation; a value that already is an abbreviation is returned upper-cased.</summary>
    public static string? ToAbbreviation(string state, IReadOnlyDictionary<string, string> nameToAbbreviation)
    {
        var value = state.Trim();
        if (nameToAbbreviation.TryGetValue(value, out var abbr)) return abbr;
        if (value.Length == 2 && nameToAbbreviation.Values.Contains(value.ToUpperInvariant())) return value.ToUpperInvariant();
        return null;
    }

    private async Task<Dictionary<string, string>> LoadAbbreviationsAsync(CancellationToken ct)
    {
        if (_abbreviations is not null) return _abbreviations;
        var rows = await _db.Database
            .SqlQuery<StateRow>($"SELECT Name, Abbreviation FROM [State] WHERE CountryCode = N'US' AND Abbreviation IS NOT NULL")
            .ToListAsync(ct);
        _abbreviations = rows
            .Where(r => !string.IsNullOrWhiteSpace(r.Name))
            .GroupBy(r => r.Name.Trim(), StringComparer.OrdinalIgnoreCase)
            .ToDictionary(g => g.Key, g => g.First().Abbreviation.Trim().ToUpperInvariant(), StringComparer.OrdinalIgnoreCase);
        return _abbreviations;
    }
}

public class StateDocumentResolver : IStateDocumentResolver
{
    private readonly InsureEdgeDbContext _db;

    public StateDocumentResolver(InsureEdgeDbContext db) => _db = db;

    public async Task<StateDocument?> GetAsync(long clientId, string documentKind, string? stateAbbreviation, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(stateAbbreviation)) return null;
        var state = stateAbbreviation.Trim().ToUpperInvariant();
        return await _db.StateDocuments.AsNoTracking()
            .FirstOrDefaultAsync(d => d.ClientId == clientId && d.DocumentKind == documentKind
                && d.StateAbbreviation == state && d.IsActive, ct);
    }
}
