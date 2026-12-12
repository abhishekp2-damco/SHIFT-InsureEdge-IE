// Go-Live WP-4: Pending Cancellation for late monthly installments.
//   SOTP-345: daily (3 a.m. Eastern), an Active policy with Responsible Party = Insured and Payment Frequency =
//     Monthly whose installment fell due yesterday and is still unpaid gets the state Pending Cancellation
//     notice (SOTP-360), the email for its risk state (SOTP-352 Texas, 374 five states, 381 all others), and
//     Status = Pending Cancellation.
//   SOTP-367: daily, a Pending Cancellation policy with no unpaid past-due installment left goes back to Active.

namespace InsureEdge.Application.Interfaces;

/// <summary>PolicyEmailTemplate codes of the three Pending Cancellation emails.</summary>
public static class PendingCancellationEmailTemplates
{
    /// <summary>SOTP-352: risk location in Texas.</summary>
    public const string Texas = "PendingCancellationTexas";
    /// <summary>SOTP-374: Massachusetts, New Jersey, Rhode Island, District of Columbia or Indiana.</summary>
    public const string FiveStates = "PendingCancellationFiveStates";
    /// <summary>SOTP-381: every other state.</summary>
    public const string OtherStates = "PendingCancellationOtherStates";

    public static readonly IReadOnlySet<string> FiveStateCodes =
        new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "MA", "NJ", "RI", "DC", "IN" };

    /// <summary>The template for a risk state abbreviation (unknown state = all other states).</summary>
    public static string For(string? stateAbbreviation)
    {
        var state = stateAbbreviation?.Trim() ?? "";
        if (state.Equals("TX", StringComparison.OrdinalIgnoreCase)) return Texas;
        return FiveStateCodes.Contains(state) ? FiveStates : OtherStates;
    }
}

public interface IPendingCancellationService
{
    /// <summary>SOTP-345: start Pending Cancellation for every policy whose installment fell due the day before <paramref name="today"/>.</summary>
    Task<DailyJobResult> StartPendingCancellationsAsync(DateOnly today, CancellationToken ct = default);

    /// <summary>SOTP-367: set Pending Cancellation policies back to Active once their past-due installments are paid.</summary>
    Task<DailyJobResult> ReinstatePaidPoliciesAsync(DateOnly today, CancellationToken ct = default);
}
