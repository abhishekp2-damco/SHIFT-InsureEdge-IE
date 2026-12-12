namespace InsureEdge.Application.Services;

/// <summary>
/// Data copied from the OutSystems server (database/mssql-mirror/copy-server-data.ps1) uses OutSystems values, the new
/// app uses its own. Both live side by side in the same legacy tables, so the app reads both:
/// <list type="bullet">
/// <item>Policy.PolicyType: OutSystems stores screen codes (POLICIESINDIVIDUAL, NEWBUSINESSINDIVIDUAL, RENEWALINDIVIDUAL,
///   ENDORSEMENTINDIVIDUAL, ...); the app writes POLICY / NEWBUSINESS / RENEWAL / ENDORSEMENT.</item>
/// <item>Policy.PolicyStatus: OutSystems stores upper case (ACTIVE, NONRENEWED, ...); the app writes Active, DONOTRENEW, ...</item>
/// <item>Account.AccountType: OutSystems stores the entity type (INDIVIDUAL, CORPORATION, JOINTVENTURE, ...); the app
///   writes Individual / Business.</item>
/// </list>
/// Reads are normalised to the app's values by EF value converters (in-memory code sees only app values); SQL filters
/// use the code lists below. Writes keep the app's values. The database collation is case-insensitive.
/// </summary>
public static class LegacyValues
{
    public const string Policy = "POLICY";
    public const string NewBusiness = "NEWBUSINESS";
    public const string Renewal = "RENEWAL";
    public const string Endorsement = "ENDORSEMENT";

    // Every PolicyType value stored for each kind of row, for SQL filters (IN lists).
    public static readonly string[] PolicyCodes = { "POLICY", "POLICIESINDIVIDUAL", "POLICIESBUSINESS", "POLICYINDIVIDUAL", "POLICYBUSINESS" };
    public static readonly string[] NewBusinessCodes = { "NEWBUSINESS", "NEWBUSINESSINDIVIDUAL", "NEWBUSINESSBUSINESS" };
    public static readonly string[] RenewalCodes = { "RENEWAL", "RENEWALINDIVIDUAL", "RENEWALBUSINESS" };
    public static readonly string[] EndorsementCodes = { "ENDORSEMENT", "ENDORSEMENTINDIVIDUAL", "ENDORSEMENTBUSINESS" };

    public static string[] CodesFor(string policyType) => policyType.ToUpperInvariant() switch
    {
        Policy => PolicyCodes,
        NewBusiness => NewBusinessCodes,
        Renewal => RenewalCodes,
        Endorsement => EndorsementCodes,
        _ => new[] { policyType },
    };

    /// <summary>OutSystems policy type → app policy type. New-business codes stay as they are: the app itself stores
    /// NEWBUSINESSINDIVIDUAL and the screens already read every NEWBUSINESS* code.</summary>
    public static string NormalizePolicyType(string value)
    {
        var v = value.Trim().ToUpperInvariant();
        if (v.StartsWith("POLICIES", StringComparison.Ordinal) || v is "POLICYINDIVIDUAL" or "POLICYBUSINESS") return Policy;
        if (v.StartsWith(Renewal, StringComparison.Ordinal)) return Renewal;
        if (v.StartsWith(Endorsement, StringComparison.Ordinal)) return Endorsement;
        return value;
    }

    /// <summary>OutSystems policy status → app policy status (PolicyRules / the frontend compare these exactly).</summary>
    public static string NormalizePolicyStatus(string value) => value.Trim().ToUpperInvariant() switch
    {
        "ACTIVE" => "Active",
        "BOUND" => "Bound",
        "CANCELLED" => "Cancelled",
        "DRAFT" => "Draft",
        "EXPIRED" => "Expired",
        "INACTIVE" => "Inactive",
        "NONRENEWED" or "DONOTRENEW" => PolicyRules.StatusDoNotRenew,
        "PENDINGCANCELLATION" or "PENDING CANCELLATION" => PolicyRules.StatusPendingCancellation,
        _ => value,
    };

    /// <summary>Stored values meaning "Do not renew" (the app's and OutSystems'), for SQL filters.</summary>
    public static readonly string[] DoNotRenewStatuses = { PolicyRules.StatusDoNotRenew, "NONRENEWED" };

    /// <summary>
    /// Stored values meaning "Pending Cancellation", for SQL filters (code review CR-9). The converter normalizes
    /// on read only, so a query must list both spellings NormalizePolicyStatus accepts.
    /// </summary>
    public static readonly string[] PendingCancellationStatuses = { PolicyRules.StatusPendingCancellation, "PENDING CANCELLATION" };

    /// <summary>Stored values of an in-force policy that may be cancelled or paid: Active or Pending Cancellation.</summary>
    public static readonly string[] InForceStatuses = { "Active", PolicyRules.StatusPendingCancellation, "PENDING CANCELLATION" };

    /// <summary>OutSystems account (entity) type → app insured type: Individual, or Business for every legal entity.</summary>
    public static string NormalizeAccountType(string value)
    {
        if (string.IsNullOrWhiteSpace(value)) return value;
        return value.Trim().Equals("individual", StringComparison.OrdinalIgnoreCase) ? "Individual" : "Business";
    }
}
