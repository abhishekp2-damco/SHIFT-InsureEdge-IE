using System.Text.Json.Serialization;

namespace InsureEdge.Application.DTOs.Tranzpay;

public sealed record TranzpayThirdPartyRequest(
    [property: JsonPropertyName("ApiName")] string ApiName,
    [property: JsonPropertyName("TransactionType")] string TransactionType,
    [property: JsonPropertyName("UserName")] string UserName,
    [property: JsonPropertyName("Password")] string Password,
    [property: JsonPropertyName("ProducerID")] string ProducerId,
    [property: JsonPropertyName("BillingNameFirst")] string? BillingNameFirst,
    [property: JsonPropertyName("BillingNameLast")] string? BillingNameLast,
    [property: JsonPropertyName("BillingFullName")] string BillingFullName,
    [property: JsonPropertyName("BillingAddress")] string? BillingAddress,
    [property: JsonPropertyName("BillingCity")] string? BillingCity,
    [property: JsonPropertyName("BillingState")] string? BillingState,
    [property: JsonPropertyName("BillingZipCode")] string? BillingZipCode,
    [property: JsonPropertyName("PhoneNumber")] string? PhoneNumber,
    [property: JsonPropertyName("Email")] string? Email,
    [property: JsonPropertyName("RedirectUrl")] string RedirectUrl,
    [property: JsonPropertyName("PostBackUrl")] string PostBackUrl,
    [property: JsonPropertyName("CancelUrl")] string CancelUrl,
    [property: JsonPropertyName("ThirdPartyCallID")] string ThirdPartyCallId,
    [property: JsonPropertyName("AddVault")] string AddVault,
    [property: JsonPropertyName("CustomerID")] string CustomerId,
    [property: JsonPropertyName("PolicyNumber")] string PolicyNumber,
    [property: JsonPropertyName("ReferenceID")] string ReferenceId,
    [property: JsonPropertyName("TransactionAmount")] string TransactionAmount,
    [property: JsonPropertyName("Language")] string Language,
    [property: JsonPropertyName("PaymentType")] string PaymentType,
    [property: JsonPropertyName("Format")] string Format);

public sealed record TranzpayGatewayResult(
    bool IsHttpSuccess,
    string? ResponseCode,
    string? ResponseMessage,
    string? TransactionId,
    string? Status,
    string? RedirectUrl,
    string RawJson);

public sealed record TranzpayInitiationResult(
    bool Success,
    string? RedirectUrl,
    string ReferenceId,
    string Status,
    string? Message);

public sealed record TranzpayCallbackData(
    string? ReferenceId,
    string? TransactionId,
    string? Status,
    string? ResponseCode,
    string RawPayload);
