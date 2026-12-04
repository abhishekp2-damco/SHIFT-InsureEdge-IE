// Ported from OutSystems IntermediaryCommissionDisburseCloud: monthly batch that pays out
// each ACTIVE intermediary's due commissions via DisburseCloud's CreateDisbursement API.
// It processes all clients and stores vendor references before sending to prevent duplicates.
using Dapper;
using InsureEdge.Application.Interfaces;
using InsureEdge.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using System.Data.Common;

namespace InsureEdge.Infrastructure.BackgroundJobs;

public interface IIntermediaryCommissionDisburseTimerJob
{
    Task SynchronizeStatusesAsync(CancellationToken cancellationToken = default);
    Task ExecuteAsync(DateOnly commissionPeriod, CancellationToken cancellationToken = default);
}

public class IntermediaryCommissionDisburseTimerJob : IIntermediaryCommissionDisburseTimerJob
{
    private readonly InsureEdgeDbContext _db;
    private readonly IDisburseCloudClient _disburseCloud;
    private readonly ILogger<IntermediaryCommissionDisburseTimerJob> _log;

    public IntermediaryCommissionDisburseTimerJob(
        InsureEdgeDbContext db, IDisburseCloudClient disburseCloud, ILogger<IntermediaryCommissionDisburseTimerJob> log)
    {
        _db = db;
        _disburseCloud = disburseCloud;
        _log = log;
    }

    private record IntermediaryRow(
        long Id, long ClientId, string IntermediaryName, string? FederalTaxId,
        string? ContactEmail, string? ContactFirstLastName, string? Phone,
        string? AddressLine1, string? AddressLine2, string? City, string? State, string? ZipCode, string? Country,
        string CommissionDisburseEmail);

    private record CommissionRow(long CommissionPaymentTransactionId, string? PolicyNumber, decimal CommissionAmount);
    private record StatusReference(string DisbursementUuid, string PayeeUuid);

    public async Task<bool> CancelDisbursementAsync(
        string disbursementUuid, string payeeUuid, CancellationToken cancellationToken = default)
    {
        var (isSuccess, rawJson) = await _disburseCloud.CancelDisbursementAsync(
            disbursementUuid, payeeUuid, cancellationToken);
        if (!isSuccess)
        {
            _log.LogWarning("DisburseCloud cancellation failed for {DisbursementUuid}/{PayeeUuid}",
                disbursementUuid, payeeUuid);
            return false;
        }

        var conn = await OpenAsync(cancellationToken);
        await conn.ExecuteAsync(
            $@"UPDATE t SET TransactionStatus = N'CANCELED', ResponseCode = N'CANCELED',
                  ResponseJSON = @responseJson, CancelledOn = CAST(GETDATE() AS date),
                  IsPaid = 0, UpdatedOn = GETUTCDATE()
              {ByReference}",
            new { disbursementUuid, payeeUuid, responseJson = TruncateResponse(rawJson) });
        return true;
    }

    // SQL Server: CommissionPaymentTransaction is a legacy table; ClientId and PayeeReferenceId are in its
    // CommissionPaymentTransaction_App companion, so statements join the two (t = legacy, a = companion).
    private const string ByReference = @"
        FROM [CommissionPaymentTransaction] t JOIN [CommissionPaymentTransaction_App] a ON a.Id = t.Id
        WHERE t.CustomerReferenceId = @disbursementUuid AND a.PayeeReferenceId = @payeeUuid";

    private async Task<DbConnection> OpenAsync(CancellationToken cancellationToken)
    {
        var conn = _db.Database.GetDbConnection();
        if (conn.State != System.Data.ConnectionState.Open) await conn.OpenAsync(cancellationToken);
        return conn;
    }

    public async Task SynchronizeStatusesAsync(CancellationToken cancellationToken = default)
    {
        var conn = await OpenAsync(cancellationToken);

        var references = (await conn.QueryAsync<StatusReference>(
            @"SELECT DISTINCT t.CustomerReferenceId AS DisbursementUuid, a.PayeeReferenceId AS PayeeUuid
              FROM [CommissionPaymentTransaction] t JOIN [CommissionPaymentTransaction_App] a ON a.Id = t.Id
              WHERE t.CustomerReferenceId IS NOT NULL AND a.PayeeReferenceId IS NOT NULL
                AND ISNULL(t.IsPaid, 0) = 0
                AND UPPER(ISNULL(t.TransactionStatus, N'')) NOT IN
                    (N'SUCCESS', N'FAILED', N'CANCELED', N'CANCELLED', N'CREATE_FAILED')")).ToList();

        foreach (var reference in references)
        {
            var (payee, rawJson, isError) = await _disburseCloud.GetDisbursementPayeeAsync(
                reference.DisbursementUuid, reference.PayeeUuid, cancellationToken);
            if (isError || string.IsNullOrWhiteSpace(payee?.Status))
            {
                _log.LogWarning("Unable to synchronize DisburseCloud status for {DisbursementUuid}/{PayeeUuid}",
                    reference.DisbursementUuid, reference.PayeeUuid);
                continue;
            }

            var normalizedStatus = NormalizeStatus(payee.Status);
            var paid = normalizedStatus == "SUCCESS";
            await conn.ExecuteAsync(
                $@"UPDATE t SET TransactionStatus = @normalizedStatus,
                      ResponseCode = @normalizedStatus,
                      ResponseJSON = @responseJson,
                      IsPaid = @paid,
                      TransactionPaymentDate = CASE WHEN @paid = 1 THEN CAST(GETDATE() AS date) ELSE t.TransactionPaymentDate END,
                      CancelledOn = CASE WHEN @normalizedStatus IN (N'CANCELED', N'CANCELLED') THEN CAST(GETDATE() AS date) ELSE t.CancelledOn END,
                      UpdatedOn = GETUTCDATE()
                  {ByReference}",
                new
                {
                    normalizedStatus,
                    responseJson = TruncateResponse(rawJson),
                    paid,
                    disbursementUuid = reference.DisbursementUuid,
                    payeeUuid = reference.PayeeUuid,
                });
        }
    }

    public async Task ExecuteAsync(CancellationToken cancellationToken = default)
    {
        await ExecuteAsync(DateOnly.FromDateTime(DateTime.UtcNow), cancellationToken);
    }

    public async Task ExecuteAsync(DateOnly commissionPeriod, CancellationToken cancellationToken = default)
    {
        var conn = await OpenAsync(cancellationToken);

        // Dates are passed as DateTime: Dapper has no DateOnly parameter support.
        var periodStart = new DateOnly(commissionPeriod.Year, commissionPeriod.Month, 1).ToDateTime(TimeOnly.MinValue);
        var periodEnd = periodStart.AddMonths(1);

        // GetIntermediariesByClientId: ACTIVE intermediaries with a primary contact, their
        // own address (ProducerId IS NULL), and a CommissionDisburseEmail set.
        // Intermediary and IntermediaryContact are legacy tables; IntermediaryAddress is an app table.
        var intermediaries = (await conn.QueryAsync<IntermediaryRow>(
            @"SELECT i.Id, i.ClientId, i.IntermediaryName, i.FedralTaxId AS FederalTaxId,
                     ic.Email AS ContactEmail, ic.Name AS ContactFirstLastName, RTRIM(ic.TelephoneNumber) AS Phone,
                     ia.AddressLine1, ia.AddressLine2, ia.City, ia.State, ia.ZipCode, ia.Country,
                     i.CommissionDisburseEmail
              FROM [Intermediary] i
              CROSS APPLY (
                  SELECT TOP 1 contact.Email, contact.Name, contact.TelephoneNumber
                  FROM [IntermediaryContact] contact
                  JOIN [IntermediaryContact_App] contactApp ON contactApp.Id = contact.Id
                  WHERE contact.IntermediaryId = i.Id
                    AND contactApp.ClientId = i.ClientId
                    AND contact.IsPrimary = 1
                  ORDER BY contact.Id
              ) ic
              LEFT JOIN [IntermediaryAddress] ia ON ia.IntermediaryId = i.Id AND ia.ClientId = i.ClientId
              WHERE UPPER(i.Status) = N'ACTIVE'
                AND NULLIF(i.CommissionDisburseEmail, N'') IS NOT NULL
              ORDER BY i.ClientId, i.IntermediaryCode")).ToList();

        _log.LogInformation("IntermediaryCommissionDisburse: {Count} eligible intermediaries across all clients", intermediaries.Count);

        foreach (var i in intermediaries)
        {
            var commissions = (await conn.QueryAsync<CommissionRow>(
                @"SELECT cpt.Id AS CommissionPaymentTransactionId, p.PolicyNumber,
                         cpt.CommissionAmountDue AS CommissionAmount
                  FROM [CommissionPaymentTransaction] cpt
                  JOIN [CommissionPaymentTransaction_App] cpta ON cpta.Id = cpt.Id
                  JOIN [PolicyCommission] pc ON pc.Id = cpt.PolicyCommissionId AND pc.IntermediaryId = @intermediaryId
                  LEFT JOIN [Policy] p ON p.Id = pc.PolicyId
                  WHERE cpt.DueDate >= @periodStart AND cpt.DueDate < @periodEnd
                    AND cpta.ClientId = @clientId
                    AND ISNULL(cpt.IsPaid, 0) = 0
                    AND cpt.TransactionStatus = N'PENDING'
                    AND (UPPER(p.PolicyStatus) = N'ACTIVE' OR p.Id IS NULL)
                  ORDER BY p.PolicyNumber",
                new { intermediaryId = i.Id, clientId = i.ClientId, periodStart, periodEnd })).ToList();

            if (commissions.Count == 0) continue; // Payees.Empty? True → skip, not an error.

            var total = commissions.Sum(c => c.CommissionAmount);
            var (firstName, lastName) = SplitName(i.ContactFirstLastName);
            var disbursementUuid = Guid.NewGuid().ToString();
            var payeeUuid = Guid.NewGuid().ToString();
            var transactionIds = commissions.Select(c => c.CommissionPaymentTransactionId).ToArray();

            int claimed;
            bool batchClaimed;
            await using (var claimTransaction = await conn.BeginTransactionAsync(cancellationToken))
            {
                claimed = await conn.ExecuteAsync(new CommandDefinition(
                    @"UPDATE [CommissionPaymentTransaction]
                      SET TransactionStatus = N'PROCESSING', CustomerReferenceId = @disbursementUuid, UpdatedOn = GETUTCDATE()
                      WHERE Id IN @transactionIds AND TransactionStatus = N'PENDING' AND ISNULL(IsPaid, 0) = 0",
                    new { transactionIds, disbursementUuid },
                    transaction: claimTransaction,
                    cancellationToken: cancellationToken));
                if (claimed == transactionIds.Length)
                    await conn.ExecuteAsync(new CommandDefinition(
                        "UPDATE [CommissionPaymentTransaction_App] SET PayeeReferenceId = @payeeUuid WHERE Id IN @transactionIds",
                        new { transactionIds, payeeUuid },
                        transaction: claimTransaction,
                        cancellationToken: cancellationToken));
                batchClaimed = await FinalizeBatchClaimAsync(
                    claimTransaction, claimed, transactionIds.Length, cancellationToken);
            }

            if (!batchClaimed)
            {
                _log.LogWarning("DisburseCloud batch claim changed {Claimed} of {Expected} rows; skipping to prevent duplicates", claimed, transactionIds.Length);
                continue;
            }

            var request = new CreateDisbursementRequest(
                Disbursement_uuid: disbursementUuid,
                Large_disbursement: false,
                Authorization_parties: null,
                Payees: new List<DisbursementPayee>
                {
                    new(
                        // The generic OutSystems API sample uses 1, while the captured response
                        // fixture uses 3. The available monthly-flow artifact does not contain an
                        // executable assignment, so retain the existing value pending confirmation
                        // of DisburseCloud's numeric code for Agency.
                        Payee_type_id: 3,
                        Amount: total,
                        Payee_uuid: payeeUuid,
                        Email: i.CommissionDisburseEmail,
                        First_name: firstName,
                        Last_name: lastName,
                        Business_name: i.IntermediaryName,
                        Address_one: i.AddressLine1,
                        Address_two: i.AddressLine2,
                        City: i.City,
                        State: i.State,
                        Zip_code: i.ZipCode,
                        Country: NormalizeCountry(i.Country),
                        Phone: NormalizePhone(i.Phone),
                        Delivery_options: new DeliveryOptions(Email: true, Sms: false, Direct_disburse: false, Automatic_disburst: null),
                        Allowed_payment_method_ids: new List<int> { 1 },
                        Permission_required_from: null,
                        Field_values: null,
                        Payment_method_settings: null,
                        Attached_document_uuid: null,
                        Attached_document_ids: null,
                        Mail_to_name: i.IntermediaryName,
                        Issue_date: null,
                        Status: null,
                        Id: null,
                        Original_payee_id: null,
                        Is_scheduled: false,
                        Status_id: null,
                        Is_sent_to_thirdParty: false,
                        Is_it_international_payment: false,
                        Notify_payee: true,
                        Recipient_instructions: null,
                        Check_number: null,
                        Company_logo_url: null),
                },
                Payor_email: null,
                Super_payor_email: null,
                Support_employee_email: null,
                Created_at: null,
                Id: null,
                Company_id: null,
                IsCompanyAccountUsed: null,
                Is_dc_disbursement: null,
                Is_dc_disbursement_approved: null);

            CreateDisbursementResponse? response;
            string rawJson;
            bool isError;
            try
            {
                (response, rawJson, isError) = await _disburseCloud.CreateDisbursementAsync(request, cancellationToken);
            }
            catch (Exception ex)
            {
                // The network outcome is unknown. Do not retry automatically because the
                // vendor may have accepted the stable UUID before the connection failed.
                _log.LogError(ex, "DisburseCloud CreateDisbursement outcome is unknown for {DisbursementUuid}", disbursementUuid);
                await conn.ExecuteAsync(
                    @"UPDATE [CommissionPaymentTransaction]
                      SET TransactionStatus = N'REVIEW_REQUIRED', ResponseCode = N'UNKNOWN', UpdatedOn = GETUTCDATE()
                      WHERE Id IN @transactionIds AND TransactionStatus = N'PROCESSING'",
                    new { transactionIds });
                continue;
            }
            if (isError)
            {
                _log.LogWarning("DisburseCloud API Response failed for Client ID {ClientId}, Intermediary {IntermediaryId}: {Json}",
                    i.ClientId, i.Id, rawJson);
                await conn.ExecuteAsync(
                    @"UPDATE [CommissionPaymentTransaction]
                      SET TransactionStatus = N'CREATE_FAILED', ResponseCode = N'ERROR',
                          ResponseJSON = @rawJson, UpdatedOn = GETUTCDATE()
                      WHERE Id IN @transactionIds AND TransactionStatus = N'PROCESSING'",
                    new { transactionIds, rawJson = TruncateResponse(rawJson) });
                continue;
            }

            // Creation is not payment. Persist vendor references and await status polling.
            var vendorStatus = response?.Payees?.FirstOrDefault()?.Status ?? "CREATED";
            // PayeeReferenceId (companion) was already set when the batch was claimed.
            await conn.ExecuteAsync(
                @"UPDATE [CommissionPaymentTransaction]
                  SET TransactionStatus = @vendorStatus,
                      TransactionId = @transactionId,
                      CustomerReferenceId = @disbursementUuid,
                      ResponseCode = N'CREATED',
                      ResponseJSON = @responseJson,
                      IsPaid = 0,
                      UpdatedOn = GETUTCDATE()
                  WHERE Id IN @transactionIds AND TransactionStatus = N'PROCESSING'",
                new
                {
                    transactionIds,
                    vendorStatus,
                    transactionId = response?.Id,
                    disbursementUuid,
                    payeeUuid,
                    responseJson = TruncateResponse(rawJson),
                });

            _log.LogInformation("IntermediaryCommissionDisburse: created {Amount} for intermediary {IntermediaryId} ({Count} commission rows); awaiting payment status",
                total, i.Id, commissions.Count);
        }
    }

    private static (string? First, string? Last) SplitName(string? fullName)
    {
        if (string.IsNullOrWhiteSpace(fullName)) return (null, null);
        var parts = fullName.Trim().Split(' ', 2);
        return parts.Length == 2 ? (parts[0], parts[1]) : (parts[0], null);
    }

    private static string? NormalizePhone(string? phone)
    {
        if (string.IsNullOrWhiteSpace(phone)) return null;
        var digits = new string(phone.Where(char.IsDigit).ToArray());
        return digits.Length == 11 && digits.StartsWith('1') ? digits[1..] : digits;
    }

    private static string? NormalizeCountry(string? country)
    {
        if (string.IsNullOrWhiteSpace(country)) return null;
        return country.Equals("US", StringComparison.OrdinalIgnoreCase)
            || country.Equals("USA", StringComparison.OrdinalIgnoreCase)
            || country.Equals("United States", StringComparison.OrdinalIgnoreCase)
            ? null
            : country.Trim().ToUpperInvariant();
    }

    private static string NormalizeStatus(string status)
    {
        var normalized = new string(status.Where(char.IsLetterOrDigit).ToArray()).ToUpperInvariant();
        return normalized.StartsWith("DISBURSEMENT") ? normalized[12..] : normalized;
    }

    private static string TruncateResponse(string response) =>
        response.Length <= 2000 ? response : response[..2000];

    internal static async Task<bool> FinalizeBatchClaimAsync(
        DbTransaction transaction,
        int claimed,
        int expected,
        CancellationToken cancellationToken = default)
    {
        if (claimed != expected)
        {
            await transaction.RollbackAsync(cancellationToken);
            return false;
        }

        await transaction.CommitAsync(cancellationToken);
        return true;
    }
}
