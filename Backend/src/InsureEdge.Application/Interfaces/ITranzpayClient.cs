using InsureEdge.Application.DTOs.Tranzpay;

namespace InsureEdge.Application.Interfaces;

public interface ITranzpayClient
{
    Task<TranzpayGatewayResult> InitiateThirdPartyAsync(
        TranzpayThirdPartyRequest request,
        CancellationToken cancellationToken = default);

    Task<TranzpayGatewayResult> GetTransactionAsync(
        string transactionOrReferenceId,
        CancellationToken cancellationToken = default);
}
