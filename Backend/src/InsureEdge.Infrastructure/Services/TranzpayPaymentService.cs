using System.Globalization;
using System.Text.Json;
using InsureEdge.Application.DTOs.Tranzpay;
using InsureEdge.Application.Interfaces;
using InsureEdge.Domain.Entities;
using InsureEdge.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace InsureEdge.Infrastructure.Services;

public sealed class TranzpayPaymentService
{
    private static readonly HashSet<string> SensitiveKeys = new(StringComparer.OrdinalIgnoreCase)
    {
        "Password", "CardNumber", "CVV", "CVV2", "BankAccountNumber", "AccountNumber",
        "BankRoutingNumber", "RoutingNumber", "VaultToken",
    };

    private readonly InsureEdgeDbContext _db;
    private readonly ICurrentTenantService _tenant;
    private readonly ITranzpayClient _client;
    private readonly IConfiguration _configuration;
    private readonly ILogger<TranzpayPaymentService> _log;

    public TranzpayPaymentService(
        InsureEdgeDbContext db,
        ICurrentTenantService tenant,
        ITranzpayClient client,
        IConfiguration configuration,
        ILogger<TranzpayPaymentService> log)
    {
        _db = db;
        _tenant = tenant;
        _client = client;
        _configuration = configuration;
        _log = log;
    }

    public async Task<TranzpayInitiationResult> InitiateAsync(
        long paymentTransactionId,
        CancellationToken cancellationToken = default)
    {
        var row = await _db.PolicyPaymentTransactions
            .Include(x => x.PolicyPremium)!.ThenInclude(x => x!.Policy)!.ThenInclude(x => x!.Account)
            .Include(x => x.PolicyPremium)!.ThenInclude(x => x!.Policy)!.ThenInclude(x => x!.Insured)
            .FirstOrDefaultAsync(x => x.Id == paymentTransactionId && x.ClientId == _tenant.ClientId, cancellationToken)
            ?? throw new KeyNotFoundException("Policy payment transaction was not found.");

        if (row.IsPaid == true || IsSuccess(row.TransactionStatus))
            return new(true, null, row.CustomerReferenceId ?? "", "SUCCESS", "Payment is already complete.");
        if (row.AmountDue <= 0)
            throw new InvalidOperationException("The payment amount must be greater than zero.");

        var policy = row.PolicyPremium?.Policy
            ?? throw new InvalidOperationException("The payment transaction is not linked to a policy.");
        var reference = row.CustomerReferenceId;
        if (string.IsNullOrWhiteSpace(reference))
        {
            reference = $"TP-{row.ClientId}-{row.Id}-{Guid.NewGuid():N}";
            reference = reference[..Math.Min(reference.Length, 50)];
            row.CustomerReferenceId = reference;
        }

        row.TransactionStatus = "PROCESSING";
        row.PaymentMethod = "TRANZPAY";
        row.UpdatedBy = _tenant.UserId;
        row.UpdatedOn = DateTime.UtcNow;
        await _db.SaveChangesAsync(cancellationToken);

        var insured = policy.Insured;
        var fullName = policy.InsuredName
            ?? string.Join(' ', new[] { insured?.FirstName, insured?.LastName }.Where(x => !string.IsNullOrWhiteSpace(x)))
            ?? "InsureEdge Customer";
        if (string.IsNullOrWhiteSpace(fullName)) fullName = "InsureEdge Customer";

        var returnUrl = RequiredUrl("TRANZPAY_RETURN_URL").Replace("{transactionId}", row.Id.ToString(CultureInfo.InvariantCulture));
        var postBackUrl = RequiredUrl("TRANZPAY_POSTBACK_URL");
        var cancelUrl = RequiredUrl("TRANZPAY_CANCEL_URL");
        var request = new TranzpayThirdPartyRequest(
            "ThirdParty", "ThirdParty", "", "", "",
            insured?.FirstName, insured?.LastName, fullName,
            JoinAddress(insured?.AddressLine1, insured?.AddressLine2), insured?.City, insured?.State, insured?.ZipCode,
            DigitsOnly(insured?.Telephone), insured?.Email,
            returnUrl, postBackUrl, cancelUrl,
            reference, "Y", insured?.CustomerId ?? reference, policy.PolicyNumber, reference,
            row.AmountDue.ToString("0.00", CultureInfo.InvariantCulture), "", "", "JSON");

        TranzpayGatewayResult gateway;
        try
        {
            gateway = await _client.InitiateThirdPartyAsync(request, cancellationToken);
        }
        catch (Exception ex)
        {
            row.TransactionStatus = "REVIEW_REQUIRED";
            row.ResponseCode = "UNKNOWN";
            row.UpdatedOn = DateTime.UtcNow;
            await _db.SaveChangesAsync(cancellationToken);
            _log.LogError(ex, "Tranzpay initiation outcome is unknown for payment {PaymentId}", row.Id);
            throw;
        }

        ApplyGatewayResult(row, gateway, allowSuccess: gateway.IsHttpSuccess);
        await _db.SaveChangesAsync(cancellationToken);

        var status = NormalizeStatus(gateway.Status, gateway.ResponseCode);
        var accepted = gateway.IsHttpSuccess && !IsFailure(status);
        if (accepted && !IsSuccess(status) && string.IsNullOrWhiteSpace(gateway.RedirectUrl))
        {
            row.TransactionStatus = "CREATE_FAILED";
            row.ResponseCode ??= "MISSING_REDIRECT";
            await _db.SaveChangesAsync(cancellationToken);
            return new(false, null, reference, row.TransactionStatus, "Tranzpay did not return a hosted-payment URL.");
        }

        return new(accepted, gateway.RedirectUrl, reference, row.TransactionStatus ?? status,
            accepted ? gateway.ResponseMessage : gateway.ResponseMessage ?? "Tranzpay rejected the payment request.");
    }

    public async Task<PolicyPaymentTransaction?> HandleCallbackAsync(
        TranzpayCallbackData callback,
        CancellationToken cancellationToken = default)
    {
        var row = await FindCallbackTransactionAsync(callback.ReferenceId, callback.TransactionId, cancellationToken);
        if (row == null) return null;

        row.TranzpayCallbackReceivedOn = DateTime.UtcNow;
        row.TransactionId ??= callback.TransactionId;
        row.ResponseCode = Truncate(callback.ResponseCode, 50);
        row.ResponseJson = SanitizeAndTruncate(callback.RawPayload);
        row.UpdatedOn = DateTime.UtcNow;

        var callbackStatus = NormalizeStatus(callback.Status, callback.ResponseCode);
        if (IsFailure(callbackStatus))
        {
            row.TransactionStatus = callbackStatus;
            row.IsPaid = false;
            await _db.SaveChangesAsync(cancellationToken);
            return row;
        }

        row.TransactionStatus = "CALLBACK_RECEIVED";
        await _db.SaveChangesAsync(cancellationToken);
        await VerifyAsync(row, cancellationToken);
        return row;
    }

    public async Task<bool> VerifyAsync(PolicyPaymentTransaction row, CancellationToken cancellationToken = default)
    {
        var lookupId = row.TransactionId ?? row.CustomerReferenceId;
        if (string.IsNullOrWhiteSpace(lookupId)) return false;

        row.TranzpayVerificationAttempts++;
        row.TranzpayLastCheckedOn = DateTime.UtcNow;
        try
        {
            var gateway = await _client.GetTransactionAsync(lookupId, cancellationToken);
            if (!gateway.IsHttpSuccess)
            {
                await _db.SaveChangesAsync(cancellationToken);
                return false;
            }
            ApplyGatewayResult(row, gateway, allowSuccess: gateway.IsHttpSuccess);
            await _db.SaveChangesAsync(cancellationToken);
            return IsSuccess(row.TransactionStatus);
        }
        catch (Exception ex)
        {
            _log.LogWarning(ex, "Unable to verify Tranzpay payment {PaymentId}", row.Id);
            await _db.SaveChangesAsync(cancellationToken);
            return false;
        }
    }

    internal static void ApplyGatewayResult(PolicyPaymentTransaction row, TranzpayGatewayResult gateway, bool allowSuccess)
    {
        var status = NormalizeStatus(gateway.Status, gateway.ResponseCode);
        row.TransactionId = Truncate(gateway.TransactionId, 50) ?? row.TransactionId;
        row.ResponseCode = Truncate(gateway.ResponseCode, 50);
        row.ResponseJson = SanitizeAndTruncate(gateway.RawJson);
        row.UpdatedOn = DateTime.UtcNow;

        if (IsSuccess(status) && allowSuccess)
        {
            row.TransactionStatus = "SUCCESS";
            row.IsPaid = true;
            row.TransactionPaymentDate ??= DateOnly.FromDateTime(DateTime.UtcNow);
        }
        else if (IsFailure(status))
        {
            row.TransactionStatus = status;
            row.IsPaid = false;
        }
        else
        {
            row.TransactionStatus = "PENDING";
            row.IsPaid = false;
        }
    }

    internal static string NormalizeStatus(string? status, string? responseCode = null)
    {
        var normalized = new string((status ?? "").Where(char.IsLetterOrDigit).ToArray()).ToUpperInvariant();
        if (normalized is "SUCCESS" or "APPROVED" or "PAID" or "COMPLETED" || responseCode == "00" && normalized == "SUCCESS")
            return "SUCCESS";
        if (normalized is "FAILED" or "FAILURE" or "DECLINED" or "ERROR" or "CANCELED" or "CANCELLED")
            return normalized == "CANCELED" ? "CANCELLED" : normalized;
        return string.IsNullOrEmpty(normalized) ? "PENDING" : normalized;
    }

    internal static bool IsSuccess(string? status) => string.Equals(status, "SUCCESS", StringComparison.OrdinalIgnoreCase);
    internal static bool IsFailure(string? status) => status is "FAILED" or "FAILURE" or "DECLINED" or "ERROR" or "CANCELLED" or "CREATE_FAILED";

    internal static string SanitizeAndTruncate(string raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return "";
        try
        {
            using var document = JsonDocument.Parse(raw);
            var sanitized = Sanitize(document.RootElement);
            return Truncate(JsonSerializer.Serialize(sanitized), 2000) ?? "";
        }
        catch (JsonException)
        {
            if (raw.Contains('='))
            {
                var pairs = raw.Split('&', StringSplitOptions.RemoveEmptyEntries)
                    .Select(part => part.Split('=', 2))
                    .Select(parts => new
                    {
                        Key = Uri.UnescapeDataString(parts[0].Replace('+', ' ')),
                        Value = parts.Length == 2 ? Uri.UnescapeDataString(parts[1].Replace('+', ' ')) : "",
                    })
                    .Select(pair => $"{Uri.EscapeDataString(pair.Key)}={Uri.EscapeDataString(SensitiveKeys.Contains(pair.Key) ? "[REDACTED]" : pair.Value)}");
                return Truncate(string.Join('&', pairs), 2000) ?? "";
            }
            return Truncate(raw, 2000) ?? "";
        }
    }

    private static object? Sanitize(JsonElement element) => element.ValueKind switch
    {
        JsonValueKind.Object => element.EnumerateObject().ToDictionary(
            p => p.Name,
            p => SensitiveKeys.Contains(p.Name) ? (object?)"[REDACTED]" : Sanitize(p.Value)),
        JsonValueKind.Array => element.EnumerateArray().Select(Sanitize).ToArray(),
        JsonValueKind.String => element.GetString(),
        JsonValueKind.Number => element.TryGetDecimal(out var number) ? number : element.GetRawText(),
        JsonValueKind.True => true,
        JsonValueKind.False => false,
        _ => null,
    };

    private Task<PolicyPaymentTransaction?> FindCallbackTransactionAsync(
        string? referenceId, string? transactionId, CancellationToken cancellationToken) =>
        _db.PolicyPaymentTransactions.FirstOrDefaultAsync(x =>
            (!string.IsNullOrWhiteSpace(referenceId) && x.CustomerReferenceId == referenceId)
            || (!string.IsNullOrWhiteSpace(transactionId) && x.TransactionId == transactionId), cancellationToken);

    private string RequiredUrl(string key) => !string.IsNullOrWhiteSpace(_configuration[key])
        ? _configuration[key]!.Trim()
        : throw new InvalidOperationException($"{key} is not configured.");

    private static string? JoinAddress(string? line1, string? line2) =>
        string.Join(", ", new[] { line1, line2 }.Where(x => !string.IsNullOrWhiteSpace(x)));
    private static string? DigitsOnly(string? value) => string.IsNullOrWhiteSpace(value)
        ? null : new string(value.Where(char.IsDigit).ToArray());
    private static string? Truncate(string? value, int max) => value?.Length > max ? value[..max] : value;
}
