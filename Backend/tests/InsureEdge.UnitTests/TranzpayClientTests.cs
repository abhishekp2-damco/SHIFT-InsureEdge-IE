using System.Net;
using System.Text;
using System.Text.Json;
using FluentAssertions;
using InsureEdge.Application.DTOs.Tranzpay;
using InsureEdge.Infrastructure.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace InsureEdge.UnitTests;

public class TranzpayClientTests
{
    [Fact]
    public async Task Hosted_checkout_injects_configured_credentials_and_parses_redirect()
    {
        var handler = new CaptureHandler(new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent("""{"ResponseCode":"00","Status":"Pending","TransactionID":"TRZ-1","Clink":"https://checkout.example/pay"}""", Encoding.UTF8, "application/json"),
        });
        var client = CreateClient(handler);

        var result = await client.InitiateThirdPartyAsync(Request());

        result.RedirectUrl.Should().Be("https://checkout.example/pay");
        result.TransactionId.Should().Be("TRZ-1");
        using var sent = JsonDocument.Parse(handler.Body!);
        sent.RootElement.GetProperty("UserName").GetString().Should().Be("demo-user");
        sent.RootElement.GetProperty("Password").GetString().Should().Be("literal-hash-value");
        sent.RootElement.GetProperty("ProducerID").GetString().Should().Be("9999999");
    }

    [Fact]
    public void Parser_finds_values_in_nested_gateway_response()
    {
        var result = TranzpayClient.Parse(true,
            """{"GatewayResponse":{"ResponseCode":"00","ResponseMessage":"Approved"},"Transaction":{"Status":"Success","TransactionID":"T-9","Link":"https://pay"}}""");

        result.ResponseCode.Should().Be("00");
        result.Status.Should().Be("Success");
        result.TransactionId.Should().Be("T-9");
        result.RedirectUrl.Should().Be("https://pay");
    }

    [Fact]
    public void Stored_gateway_json_redacts_payment_credentials()
    {
        var sanitized = TranzpayPaymentService.SanitizeAndTruncate(
            """{"Password":"secret","CardNumber":"4111111111111111","CVV":"123","nested":{"RoutingNumber":"011000015"},"Status":"Success"}""");

        sanitized.Should().NotContain("secret").And.NotContain("4111111111111111").And.NotContain("011000015");
        sanitized.Should().Contain("[REDACTED]").And.Contain("Success");
    }

    [Fact]
    public void Stored_form_callback_redacts_payment_credentials()
    {
        var sanitized = TranzpayPaymentService.SanitizeAndTruncate(
            "ReferenceID=TP-1&CardNumber=4111111111111111&RoutingNumber=011000015&Status=Pending");

        sanitized.Should().Contain("ReferenceID=TP-1").And.Contain("Status=Pending");
        sanitized.Should().NotContain("4111111111111111").And.NotContain("011000015");
    }

    [Fact]
    public void Http_failure_body_cannot_mark_payment_paid()
    {
        var row = new InsureEdge.Domain.Entities.PolicyPaymentTransaction();
        var response = new TranzpayGatewayResult(false, "00", "Approved", "T-1", "Success", null, "{}");

        TranzpayPaymentService.ApplyGatewayResult(row, response, allowSuccess: response.IsHttpSuccess);

        row.IsPaid.Should().BeFalse();
        row.TransactionStatus.Should().Be("PENDING");
    }

    [Theory]
    [InlineData("Approved", "SUCCESS")]
    [InlineData("Paid", "SUCCESS")]
    [InlineData("Declined", "DECLINED")]
    [InlineData("Debit Initiated", "DEBITINITIATED")]
    [InlineData(null, "PENDING")]
    public void Statuses_are_normalized_without_treating_pending_as_paid(string? input, string expected)
    {
        TranzpayPaymentService.NormalizeStatus(input).Should().Be(expected);
    }

    private static TranzpayClient CreateClient(CaptureHandler handler)
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["TRANZPAY_BASE_URL"] = "https://demo.tranzpay.test/api/transaction.php",
            ["TRANZPAY_USERNAME"] = "demo-user",
            ["TRANZPAY_PASSWORD"] = "literal-hash-value",
            ["TRANZPAY_PRODUCER_ID"] = "9999999",
        }).Build();
        return new TranzpayClient(new Factory(new HttpClient(handler)), config, NullLogger<TranzpayClient>.Instance);
    }

    private static TranzpayThirdPartyRequest Request() => new(
        "ThirdParty", "ThirdParty", "", "", "", "Jane", "Doe", "Jane Doe",
        "1 Main St", "Miami", "FL", "33101", "3055550100", "jane@example.com",
        "https://app/return", "https://api/callback", "https://app/cancel", "TP-1", "Y",
        "C-1", "P-1", "TP-1", "125.00", "", "", "JSON");

    private sealed class Factory(HttpClient client) : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => client;
    }

    private sealed class CaptureHandler(HttpResponseMessage response) : HttpMessageHandler
    {
        public string? Body { get; private set; }
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Body = request.Content == null ? null : await request.Content.ReadAsStringAsync(cancellationToken);
            return response;
        }
    }
}
