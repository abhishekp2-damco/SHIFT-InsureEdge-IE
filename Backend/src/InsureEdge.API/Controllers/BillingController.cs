using InsureEdge.Application.Interfaces;
using InsureEdge.Infrastructure.Data;
using InsureEdge.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PdfSharpCore.Drawing;
using PdfSharpCore.Pdf;

namespace InsureEdge.API.Controllers;

[ApiController, Authorize, Route("api/billing")]
public sealed class BillingController(
    InsureEdgeDbContext db,
    ICurrentTenantService tenant,
    TranzpayPaymentService tranzpay) : ControllerBase
{
    [HttpGet("policy-payments")]
    public async Task<IActionResult> SearchPolicyPayments(
        [FromQuery] string? billType,
        [FromQuery] string? mortgageeName,
        [FromQuery] string? loanNumber,
        [FromQuery] string? policyholderName,
        [FromQuery] string? policyNumber,
        [FromQuery] string? policyholderAddress,
        CancellationToken cancellationToken)
    {
        var query = FilterPolicyPayments(
            db.PolicyPaymentTransactions.AsNoTracking()
                .Include(x => x.PolicyPremium)!.ThenInclude(x => x!.Policy)!.ThenInclude(x => x!.Mortgages)
                .Where(x => x.ClientId == tenant.ClientId && x.IsPaid != true),
            mortgageeName, loanNumber, policyholderName, policyNumber, policyholderAddress);

        var rows = await query.OrderBy(x => x.DueDate).ThenBy(x => x.Id).ToListAsync(cancellationToken);
        var totalDueByPremium = rows.GroupBy(x => x.PolicyPremiumId).ToDictionary(g => g.Key, g => g.Sum(x => x.AmountDue));
        return Ok(rows.Select(x =>
        {
            var policy = x.PolicyPremium!.Policy!;
            return new
            {
                id = policy.Id,
                transaction_id = x.Id,
                policy_holder_name = policy.InsuredName ?? "",
                policy_number = policy.PolicyNumber,
                quote_number = policy.QuoteNumber ?? "",
                transaction_type = policy.PolicyType ?? "Policy Payment",
                product = policy.SubProduct ?? policy.Lob ?? "",
                mortgagee = policy.Mortgages.FirstOrDefault(m => m.IsDeleted != true)?.MortgageName ?? "",
                effective_date = policy.EffectiveDate,
                expiration_date = policy.ExpiryDate,
                payment_plan = x.PolicyPremium.PaymentFrequency,
                due_date = x.DueDate,
                total_premium = x.PolicyPremium.TotalPremiumWithInstallmentFee,
                installment_amount_due = x.AmountDue,
                total_due = totalDueByPremium[x.PolicyPremiumId],
            };
        }));
    }

    // Search filters for the policy payments list. Contains-matching uses LIKE, which is
    // case-insensitive under the database's CI collation (SQL_Latin1_General_CP1_CI_AS).
    // The search text is escaped so %, _ and [ match literally.
    public static IQueryable<Domain.Entities.PolicyPaymentTransaction> FilterPolicyPayments(
        IQueryable<Domain.Entities.PolicyPaymentTransaction> query,
        string? mortgageeName,
        string? loanNumber,
        string? policyholderName,
        string? policyNumber,
        string? policyholderAddress)
    {
        if (!string.IsNullOrWhiteSpace(policyholderName))
        {
            var pattern = ContainsPattern(policyholderName);
            query = query.Where(x => EF.Functions.Like(x.PolicyPremium!.Policy!.InsuredName ?? "", pattern, LikeEscape));
        }
        if (!string.IsNullOrWhiteSpace(policyNumber))
        {
            var pattern = ContainsPattern(policyNumber);
            query = query.Where(x => EF.Functions.Like(x.PolicyPremium!.Policy!.PolicyNumber, pattern, LikeEscape));
        }
        if (!string.IsNullOrWhiteSpace(policyholderAddress))
        {
            var pattern = ContainsPattern(policyholderAddress);
            query = query.Where(x => EF.Functions.Like(x.PolicyPremium!.Policy!.Address ?? "", pattern, LikeEscape));
        }
        if (!string.IsNullOrWhiteSpace(mortgageeName))
        {
            var pattern = ContainsPattern(mortgageeName);
            query = query.Where(x => x.PolicyPremium!.Policy!.Mortgages.Any(m => EF.Functions.Like(m.MortgageName ?? "", pattern, LikeEscape)));
        }
        if (!string.IsNullOrWhiteSpace(loanNumber))
        {
            var pattern = ContainsPattern(loanNumber);
            query = query.Where(x => x.PolicyPremium!.Policy!.Mortgages.Any(m => EF.Functions.Like(m.LoanNumber ?? "", pattern, LikeEscape)));
        }
        return query;
    }

    private const string LikeEscape = "\\";

    public static string ContainsPattern(string value) =>
        "%" + value.Trim()
            .Replace("\\", "\\\\")
            .Replace("%", "\\%")
            .Replace("_", "\\_")
            .Replace("[", "\\[") + "%";

    [HttpGet("payment-detail/{transactionId:long}")]
    public async Task<IActionResult> GetPaymentDetail(long transactionId, CancellationToken cancellationToken)
    {
        var row = await PaymentQuery().AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == transactionId && x.ClientId == tenant.ClientId, cancellationToken);
        if (row == null) return NotFound();

        var premium = row.PolicyPremium!;
        var policy = premium.Policy!;
        var outstanding = await db.PolicyPaymentTransactions.AsNoTracking()
            .Where(x => x.ClientId == tenant.ClientId && x.PolicyPremiumId == premium.Id && x.IsPaid != true)
            .SumAsync(x => x.AmountDue, cancellationToken);
        return Ok(new
        {
            header = new
            {
                policy_id = policy.Id,
                policy_number = policy.PolicyNumber,
                insured_name = policy.InsuredName ?? "",
                mortgagee = policy.Mortgages.FirstOrDefault(x => x.IsDeleted != true)?.MortgageName ?? "",
                total_premium = premium.TotalPremiumWithInstallmentFee,
                total_installment_due = row.AmountDue,
                gateway_status = row.TransactionStatus,
                gateway_reference_id = row.CustomerReferenceId,
                is_paid = row.IsPaid == true,
            },
            transactions = new[]
            {
                new
                {
                    id = row.Id,
                    transaction_type = policy.PolicyType ?? "Policy Payment",
                    product = policy.SubProduct ?? policy.Lob ?? "",
                    effective_date = policy.EffectiveDate,
                    expiration_date = policy.ExpiryDate,
                    due_date = row.DueDate,
                    total_premium_usd = premium.TotalPremiumWithInstallmentFee,
                    due_usd = row.AmountDue,
                    total_due_usd = outstanding,
                    amount_usd = row.AmountDue,
                },
            },
        });
    }

    [HttpPost("policy-payments/{transactionId:long}/pay")]
    public async Task<IActionResult> RecordManualPayment(
        long transactionId,
        [FromBody] ManualPaymentRequest request,
        CancellationToken cancellationToken)
    {
        var row = await db.PolicyPaymentTransactions
            .FirstOrDefaultAsync(x => x.Id == transactionId && x.ClientId == tenant.ClientId, cancellationToken);
        if (row == null) return NotFound();
        if (row.IsPaid == true) return Ok(new { success = true, already_paid = true });
        if (string.IsNullOrWhiteSpace(request.PaymentMethod)) return BadRequest(new { error = "Payment method is required." });
        if (request.PaymentRefAmount.HasValue && Math.Abs(request.PaymentRefAmount.Value - row.AmountDue) > 0.009m)
            return BadRequest(new { error = "Payment reference amount must equal the installment amount due." });

        row.IsPaid = true;
        row.TransactionStatus = "SUCCESS";
        row.PaymentMethod = request.PaymentMethod.Trim();
        row.TransactionPaymentDate = request.PaymentDate;
        row.TransactionId = string.IsNullOrWhiteSpace(request.PaymentRefNumber) ? row.TransactionId : request.PaymentRefNumber.Trim();
        row.ResponseCode = "MANUAL";
        row.UpdatedBy = tenant.UserId;
        row.UpdatedOn = DateTime.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
        return Ok(new { success = true });
    }

    [HttpPost("policy-payments/{transactionId:long}/tranzpay/initiate")]
    public async Task<IActionResult> InitiateTranzpay(long transactionId, CancellationToken cancellationToken)
    {
        try
        {
            var result = await tranzpay.InitiateAsync(transactionId, cancellationToken);
            return result.Success ? Ok(result) : StatusCode(StatusCodes.Status502BadGateway, result);
        }
        catch (KeyNotFoundException ex) { return NotFound(new { error = ex.Message }); }
        catch (InvalidOperationException ex) { return BadRequest(new { error = ex.Message }); }
    }

    [HttpGet("policy-payments/{transactionId:long}/tranzpay/status")]
    public async Task<IActionResult> GetTranzpayStatus(long transactionId, CancellationToken cancellationToken)
    {
        var row = await db.PolicyPaymentTransactions.AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == transactionId && x.ClientId == tenant.ClientId, cancellationToken);
        return row == null ? NotFound() : Ok(new
        {
            transaction_id = row.Id,
            reference_id = row.CustomerReferenceId,
            status = row.TransactionStatus ?? "PENDING",
            is_paid = row.IsPaid == true,
            response_code = row.ResponseCode,
        });
    }

    [HttpGet("policy-payments/{transactionId:long}/receipt")]
    public async Task<IActionResult> DownloadReceipt(long transactionId, CancellationToken cancellationToken)
    {
        var row = await PaymentQuery().AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == transactionId && x.ClientId == tenant.ClientId, cancellationToken);
        if (row == null) return NotFound();
        if (row.IsPaid != true) return Conflict(new { error = "A receipt is available only after successful payment." });

        var policy = row.PolicyPremium!.Policy!;
        using var document = new PdfDocument();
        var page = document.AddPage();
        using var graphics = XGraphics.FromPdfPage(page);
        var title = new XFont("Arial", 18, XFontStyle.Bold);
        var heading = new XFont("Arial", 11, XFontStyle.Bold);
        var body = new XFont("Arial", 11, XFontStyle.Regular);
        graphics.DrawString("InsureEdge Financial Receipt", title, XBrushes.DarkBlue, new XPoint(50, 70));
        DrawReceiptLine(graphics, heading, body, 110, "Receipt Number", $"IE-{row.Id}");
        DrawReceiptLine(graphics, heading, body, 140, "Policy Number", policy.PolicyNumber);
        DrawReceiptLine(graphics, heading, body, 170, "Insured", policy.InsuredName ?? "");
        DrawReceiptLine(graphics, heading, body, 200, "Payment Date", row.TransactionPaymentDate?.ToString("MM-dd-yyyy") ?? "");
        DrawReceiptLine(graphics, heading, body, 230, "Payment Method", row.PaymentMethod ?? "Tranzpay");
        DrawReceiptLine(graphics, heading, body, 260, "Gateway Transaction", row.TransactionId ?? "");
        DrawReceiptLine(graphics, heading, body, 290, "Amount", $"USD {row.AmountDue:0.00}");
        graphics.DrawString("Payment received successfully.", body, XBrushes.Black, new XPoint(50, 340));
        using var stream = new MemoryStream();
        document.Save(stream, false);
        return File(stream.ToArray(), "application/pdf", $"InsureEdge-Receipt-{row.Id}.pdf");
    }

    [HttpGet("recent-activity")]
    public async Task<IActionResult> RecentActivity(CancellationToken cancellationToken)
    {
        var rows = await db.PolicyPaymentTransactions.AsNoTracking()
            .Where(x => x.ClientId == tenant.ClientId && x.UpdatedOn != null)
            .OrderByDescending(x => x.UpdatedOn).Take(10).ToListAsync(cancellationToken);
        return Ok(rows.Select(x => new
        {
            id = x.Id,
            record_id = x.Id,
            activity_description = $"Payment {x.TransactionStatus ?? "PENDING"} - USD {x.AmountDue:0.00}",
            created_date_time = x.UpdatedOn ?? x.CreatedOn,
            activity_type = "Policy Payment",
        }));
    }

    [HttpPost("recent-activity/{policyId:long}")]
    public IActionResult LogPolicyView(long policyId) => Ok(new { policy_id = policyId });

    private IQueryable<InsureEdge.Domain.Entities.PolicyPaymentTransaction> PaymentQuery() =>
        db.PolicyPaymentTransactions
            .Include(x => x.PolicyPremium)!.ThenInclude(x => x!.Policy)!.ThenInclude(x => x!.Mortgages);

    private static void DrawReceiptLine(XGraphics graphics, XFont heading, XFont body, double y, string label, string value)
    {
        graphics.DrawString(label + ":", heading, XBrushes.Black, new XPoint(50, y));
        graphics.DrawString(value, body, XBrushes.Black, new XPoint(190, y));
    }
}

public sealed record ManualPaymentRequest(
    string PaymentMethod,
    DateOnly PaymentDate,
    string? PaymentRefNumber,
    decimal? PaymentRefAmount);
