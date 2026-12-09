using System.Text.Json;
using InsureEdge.Application.DTOs.Tranzpay;
using InsureEdge.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace InsureEdge.API.Controllers;

[ApiController, AllowAnonymous, Route("api/integrations/tranzpay")]
public sealed class TranzpayCallbackController(
    TranzpayPaymentService payments,
    ILogger<TranzpayCallbackController> log) : ControllerBase
{
    [HttpPost("callback")]
    public async Task<IActionResult> Callback(CancellationToken cancellationToken)
    {
        var values = new Dictionary<string, string?>(StringComparer.OrdinalIgnoreCase);
        string raw;
        if (Request.HasFormContentType)
        {
            var form = await Request.ReadFormAsync(cancellationToken);
            foreach (var item in form) values[item.Key] = item.Value.ToString();
            raw = string.Join('&', form.Select(x => $"{Uri.EscapeDataString(x.Key)}={Uri.EscapeDataString(x.Value.ToString())}"));
        }
        else
        {
            using var reader = new StreamReader(Request.Body);
            raw = await reader.ReadToEndAsync(cancellationToken);
            try
            {
                using var document = JsonDocument.Parse(raw);
                Flatten(document.RootElement, values);
            }
            catch (JsonException)
            {
                log.LogWarning("Tranzpay callback contained invalid JSON");
                return BadRequest(new { error = "Invalid callback payload." });
            }
        }

        foreach (var query in Request.Query) values.TryAdd(query.Key, query.Value.ToString());
        var callback = new TranzpayCallbackData(
            Get(values, "ReferenceId", "ReferenceID", "ThirdPartyCallID"),
            Get(values, "TransactionId", "TransactionID"),
            Get(values, "Status", "StatusMessage", "TransactionStatus"),
            Get(values, "ResponseCode", "Code"),
            raw);
        if (string.IsNullOrWhiteSpace(callback.ReferenceId) && string.IsNullOrWhiteSpace(callback.TransactionId))
            return BadRequest(new { error = "ReferenceId or TransactionId is required." });

        var row = await payments.HandleCallbackAsync(callback, cancellationToken);
        return row == null
            ? NotFound(new { error = "No matching payment transaction was found." })
            : Ok(new { received = true, status = row.TransactionStatus });
    }

    private static string? Get(Dictionary<string, string?> values, params string[] names) =>
        names.Select(name => values.GetValueOrDefault(name)).FirstOrDefault(value => !string.IsNullOrWhiteSpace(value));

    private static void Flatten(JsonElement element, Dictionary<string, string?> values)
    {
        if (element.ValueKind == JsonValueKind.Object)
        {
            foreach (var property in element.EnumerateObject())
            {
                if (property.Value.ValueKind is JsonValueKind.String or JsonValueKind.Number or JsonValueKind.True or JsonValueKind.False)
                    values.TryAdd(property.Name, property.Value.ToString());
                else
                    Flatten(property.Value, values);
            }
        }
        else if (element.ValueKind == JsonValueKind.Array)
        {
            foreach (var item in element.EnumerateArray()) Flatten(item, values);
        }
    }
}
