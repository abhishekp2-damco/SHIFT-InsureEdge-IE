using System.Net.Http.Json;
using System.Text.Json;
using InsureEdge.Application.DTOs.Tranzpay;
using InsureEdge.Application.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace InsureEdge.Infrastructure.Services;

public sealed class TranzpayClient : ITranzpayClient
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        PropertyNameCaseInsensitive = true,
    };

    private readonly IHttpClientFactory _httpFactory;
    private readonly ILogger<TranzpayClient> _log;
    private readonly string _baseUrl;
    private readonly string _username;
    private readonly string _password;
    private readonly string _producerId;

    public TranzpayClient(
        IHttpClientFactory httpFactory,
        IConfiguration configuration,
        ILogger<TranzpayClient> log)
    {
        _httpFactory = httpFactory;
        _log = log;
        _baseUrl = configuration["TRANZPAY_BASE_URL"]?.Trim()
            ?? "https://demo.tranzpay.com/api/transaction.php";
        _username = configuration["TRANZPAY_USERNAME"]?.Trim() ?? "";
        _password = configuration["TRANZPAY_PASSWORD"] ?? "";
        _producerId = configuration["TRANZPAY_PRODUCER_ID"]?.Trim() ?? "";
    }

    internal (string Username, string Password, string ProducerId) Credentials()
    {
        if (string.IsNullOrWhiteSpace(_username)
            || string.IsNullOrWhiteSpace(_password)
            || string.IsNullOrWhiteSpace(_producerId))
            throw new InvalidOperationException("Tranzpay credentials are not configured.");
        return (_username, _password, _producerId);
    }

    public Task<TranzpayGatewayResult> InitiateThirdPartyAsync(
        TranzpayThirdPartyRequest request,
        CancellationToken cancellationToken = default)
    {
        var credentials = Credentials();
        return SendAsync(request with
        {
            UserName = credentials.Username,
            Password = credentials.Password,
            ProducerId = credentials.ProducerId,
        }, cancellationToken);
    }

    public async Task<TranzpayGatewayResult> GetTransactionAsync(
        string transactionOrReferenceId,
        CancellationToken cancellationToken = default)
    {
        var credentials = Credentials();
        var request = new Dictionary<string, string>
        {
            ["ApiName"] = "GetTransactionByTransactionID",
            ["TransactionType"] = "GetTransactionByTransactionID",
            ["UserName"] = credentials.Username,
            ["Password"] = credentials.Password,
            ["ProducerID"] = credentials.ProducerId,
            ["TransactionID"] = transactionOrReferenceId,
            ["ReferenceID"] = transactionOrReferenceId,
            ["Format"] = "JSON",
        };
        return await SendAsync(request, cancellationToken);
    }

    private async Task<TranzpayGatewayResult> SendAsync<T>(T payload, CancellationToken cancellationToken)
    {
        Credentials();
        var client = _httpFactory.CreateClient("tranzpay");
        using var response = await client.PostAsJsonAsync(_baseUrl, payload, JsonOptions, cancellationToken);
        var raw = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode)
            _log.LogWarning("Tranzpay request failed with HTTP {StatusCode}", response.StatusCode);
        return Parse(response.IsSuccessStatusCode, raw);
    }

    internal static TranzpayGatewayResult Parse(bool httpSuccess, string raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
            return new(httpSuccess, null, null, null, null, null, raw);

        try
        {
            using var document = JsonDocument.Parse(raw);
            var root = document.RootElement;
            var responseCode = Find(root, "ResponseCode", "Code");
            var responseMessage = Find(root, "ResponseMessage", "Message", "Msg", "AdditionalInfo");
            var transactionId = Find(root, "TransactionID", "TransactionId", "ThirdPartyCallID");
            var status = Find(root, "Status", "StatusMessage", "TransactionStatus");
            var redirectUrl = Find(root, "Link", "Clink", "RedirectUrl", "GatewayConnect", "GatewayUrl", "PaymentUrl", "URL");
            return new(httpSuccess, responseCode, responseMessage, transactionId, status, redirectUrl, raw);
        }
        catch (JsonException)
        {
            return new(httpSuccess, null, raw.Length <= 500 ? raw : raw[..500], null, null, null, raw);
        }
    }

    private static string? Find(JsonElement element, params string[] names)
    {
        if (element.ValueKind == JsonValueKind.Object)
        {
            foreach (var property in element.EnumerateObject())
            {
                if (names.Any(name => property.Name.Equals(name, StringComparison.OrdinalIgnoreCase)))
                {
                    if (property.Value.ValueKind == JsonValueKind.String) return property.Value.GetString();
                    if (property.Value.ValueKind is JsonValueKind.Number or JsonValueKind.True or JsonValueKind.False)
                        return property.Value.ToString();
                }
            }
            foreach (var property in element.EnumerateObject())
            {
                var found = Find(property.Value, names);
                if (!string.IsNullOrWhiteSpace(found)) return found;
            }
        }
        else if (element.ValueKind == JsonValueKind.Array)
        {
            foreach (var item in element.EnumerateArray())
            {
                var found = Find(item, names);
                if (!string.IsNullOrWhiteSpace(found)) return found;
            }
        }
        return null;
    }
}
