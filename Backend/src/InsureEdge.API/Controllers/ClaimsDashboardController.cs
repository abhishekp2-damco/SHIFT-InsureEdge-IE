using Dapper;
using InsureEdge.Application.Interfaces;
using InsureEdge.Infrastructure.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace InsureEdge.API.Controllers;

// SQL Server: Claim, Policy, ClaimDocument, Task (claim tasks) and User are legacy tables (synonyms);
// Claim_App.MainCauseOfLoss, Policy_App.Lob and ClaimDocument_App.ClientId live in companion tables.
// Rows are returned as dynamic objects, so every alias below is a JSON key the frontend reads — keep them.
[ApiController]
[Route("api/claims/dashboard")]
[Authorize]
public class ClaimsDashboardController(InsureEdgeDbContext dbContext, ICurrentTenantService tenant) : ControllerBase
{
    private System.Data.IDbConnection GetConnection()
    {
        var conn = dbContext.Database.GetDbConnection();
        if (conn.State != System.Data.ConnectionState.Open)
            conn.Open();
        return conn;
    }

    // 'YYYY-MM' of a datetime, as PostgreSQL TO_CHAR(x, 'YYYY-MM') produced.
    private const string Ym = "CONVERT(char(7), {0}, 126)";

    /// <summary>FNOL Reported by Month — count of non-DRAFT claims grouped by month of creation.</summary>
    [HttpGet("fnol-by-month")]
    public async Task<IActionResult> GetFnolByMonth()
    {
        var rows = await GetConnection().QueryAsync(
            @"SELECT DATENAME(month, Createdon) AS month, MONTH(Createdon) AS month_num, YEAR(Createdon) AS year, COUNT(*) AS count
              FROM [Claim]
              WHERE ClientId = @clientId AND Status <> N'DRAFT'
              GROUP BY DATENAME(month, Createdon), MONTH(Createdon), YEAR(Createdon)
              ORDER BY year, month_num",
            new { clientId = tenant.ClientId });
        return Ok(rows);
    }

    /// <summary>Average Claim Handled — count of closed/handled claims grouped by month of closure date.</summary>
    [HttpGet("avg-claim-handled")]
    public async Task<IActionResult> GetAvgClaimHandled()
    {
        var rows = await GetConnection().QueryAsync(
            @"SELECT DATENAME(month, ClaimClosureDate) AS month, MONTH(ClaimClosureDate) AS month_num,
                     YEAR(ClaimClosureDate) AS year, COUNT(*) AS count
              FROM [Claim]
              WHERE ClientId = @clientId AND ClaimClosureDate IS NOT NULL
              GROUP BY DATENAME(month, ClaimClosureDate), MONTH(ClaimClosureDate), YEAR(ClaimClosureDate)
              ORDER BY year, month_num",
            new { clientId = tenant.ClientId });
        return Ok(rows);
    }

    /// <summary>Top 10 Cause of Loss — top 10 main cause of loss by claim count for a given YYYY-MM period.</summary>
    [HttpGet("top-cause-of-loss")]
    public async Task<IActionResult> GetTopCauseOfLoss([FromQuery] string period)
    {
        var rows = await GetConnection().QueryAsync(
            $@"SELECT TOP 10 COALESCE(ca.MainCauseOfLoss, N'Unknown') AS cause_of_loss, COUNT(c.Id) AS count
              FROM [Claim] c LEFT JOIN [Claim_App] ca ON ca.Id = c.Id
              WHERE c.ClientId = @clientId AND c.Status <> N'DRAFT' AND c.Createdon IS NOT NULL
                AND {string.Format(Ym, "c.Createdon")} = @period
              GROUP BY ca.MainCauseOfLoss
              ORDER BY count DESC",
            new { clientId = tenant.ClientId, period });
        return Ok(rows);
    }

    /// <summary>Claim by LOB — count of claims grouped by policy LOB for a given YYYY-MM period.</summary>
    [HttpGet("claim-by-lob")]
    public async Task<IActionResult> GetClaimByLob([FromQuery] string period)
    {
        var rows = await GetConnection().QueryAsync(
            $@"SELECT COALESCE(pa.Lob, N'Unknown') AS lob, COUNT(c.Id) AS count
              FROM [Claim] c
              LEFT JOIN [Policy] p      ON p.Id = c.PolicyId
              LEFT JOIN [Policy_App] pa ON pa.Id = p.Id
              WHERE c.ClientId = @clientId AND c.Status <> N'DRAFT' AND c.Createdon IS NOT NULL
                AND {string.Format(Ym, "c.Createdon")} = @period
              GROUP BY pa.Lob
              ORDER BY count DESC",
            new { clientId = tenant.ClientId, period });
        return Ok(rows);
    }

    private const string MonthOptionsSql = @"
        SELECT DISTINCT DATENAME(month, Createdon) + N' ' + CAST(YEAR(Createdon) AS nvarchar(4)) AS label,
               CONVERT(char(7), Createdon, 126) AS value
        FROM [Claim]
        WHERE ClientId = @clientId AND Status <> N'DRAFT' AND Createdon IS NOT NULL
        ORDER BY value";

    /// <summary>Shared month list — distinct months with non-DRAFT claims, for dropdowns.</summary>
    [HttpGet("months")]
    public async Task<IActionResult> GetChartMonths() =>
        Ok(await GetConnection().QueryAsync(MonthOptionsSql, new { clientId = tenant.ClientId }));

    /// <summary>Claim Approval Trend — distinct months with claims, for the month dropdown.</summary>
    [HttpGet("approval-trend/months")]
    public async Task<IActionResult> GetApprovalMonths() =>
        Ok(await GetConnection().QueryAsync(MonthOptionsSql, new { clientId = tenant.ClientId }));

    /// <summary>Claim Approval Trend — count of claims by status for a given YYYY-MM period.</summary>
    [HttpGet("approval-trend")]
    public async Task<IActionResult> GetApprovalTrend([FromQuery] string period)
    {
        var rows = await GetConnection().QueryAsync(
            $@"SELECT Status AS status, COUNT(*) AS count
              FROM [Claim]
              WHERE ClientId = @clientId AND Status <> N'DRAFT' AND {string.Format(Ym, "Createdon")} = @period
              GROUP BY Status
              ORDER BY Status",
            new { clientId = tenant.ClientId, period });
        return Ok(rows);
    }

    /// <summary>Average TAT of Claim — average days from creation to claim closure date, per month.</summary>
    [HttpGet("avg-tat")]
    public async Task<IActionResult> GetAvgTat()
    {
        var rows = await GetConnection().QueryAsync(
            @"SELECT DATENAME(month, Createdon) AS month, MONTH(Createdon) AS month_num, YEAR(Createdon) AS year,
                     CAST(ROUND(AVG(DATEDIFF(SECOND, Createdon, CAST(ClaimClosureDate AS datetime)) / 86400.0), 0) AS int) AS avg_days
              FROM [Claim]
              WHERE ClientId = @clientId AND Status <> N'DRAFT' AND ClaimClosureDate IS NOT NULL
              GROUP BY DATENAME(month, Createdon), MONTH(Createdon), YEAR(Createdon)
              ORDER BY year, month_num",
            new { clientId = tenant.ClientId });
        return Ok(rows);
    }

    /// <summary>Average Claim Paid — average of claim estimate amounts per month (non-numeric estimates count as 0).</summary>
    [HttpGet("avg-claim-paid")]
    public async Task<IActionResult> GetAvgClaimPaid()
    {
        var rows = await GetConnection().QueryAsync(
            @"SELECT DATENAME(month, Createdon) AS month, MONTH(Createdon) AS month_num, YEAR(Createdon) AS year,
                     CAST(ROUND(AVG(ISNULL(TRY_CAST(ClaimEstimate AS decimal(19,4)), 0)), 0) AS bigint) AS amount
              FROM [Claim]
              WHERE ClientId = @clientId AND Status <> N'DRAFT'
              GROUP BY DATENAME(month, Createdon), MONTH(Createdon), YEAR(Createdon)
              ORDER BY year, month_num",
            new { clientId = tenant.ClientId });
        return Ok(rows);
    }

    // ── KPI summary cards ─────────────────────────────────────────────────

    /// <summary>KPI counts: total, unassigned, open, pending, referred non-DRAFT claims.</summary>
    [HttpGet("kpis")]
    public async Task<IActionResult> GetKpis()
    {
        var row = await GetConnection().QueryFirstAsync(
            @"SELECT COUNT(*) AS total,
                     ISNULL(SUM(CASE WHEN AssignedTo IS NULL     THEN 1 ELSE 0 END), 0) AS unassigned,
                     ISNULL(SUM(CASE WHEN Status = N'OPEN'       THEN 1 ELSE 0 END), 0) AS [open],
                     ISNULL(SUM(CASE WHEN Status = N'PENDING'    THEN 1 ELSE 0 END), 0) AS pending,
                     ISNULL(SUM(CASE WHEN Status = N'REFERRED'   THEN 1 ELSE 0 END), 0) AS referred
              FROM [Claim]
              WHERE ClientId = @clientId AND Status <> N'DRAFT'",
            new { clientId = tenant.ClientId });
        return Ok(row);
    }

    // ── Widget: FNOL Reported (last 5 non-draft) ──────────────────────────

    /// <summary>Last 5 non-DRAFT claims for the FNOL Reported widget.</summary>
    [HttpGet("recent-fnol")]
    public async Task<IActionResult> GetRecentFnol()
    {
        var rows = await GetConnection().QueryAsync(
            @"SELECT TOP 5 c.Id AS id,
                     COALESCE(c.ClaimNumber, N'')  AS claim_number,
                     COALESCE(p.PolicyNumber, N'') AS policy_number,
                     COALESCE(c.ClaimType, N'')    AS claim_type,
                     COALESCE(N'USD ' + c.ClaimEstimate, N'USD 0.00') AS claim_estimate
              FROM [Claim] c LEFT JOIN [Policy] p ON p.Id = c.PolicyId
              WHERE c.ClientId = @clientId AND c.Status <> N'DRAFT'
              ORDER BY c.Createdon DESC",
            new { clientId = tenant.ClientId });
        return Ok(rows);
    }

    // ── Widget: Assigned Claims (last 5 assigned to current user) ─────────

    /// <summary>Last 5 claims assigned to the current user for the Assigned Claims widget.</summary>
    [HttpGet("assigned")]
    public async Task<IActionResult> GetAssigned()
    {
        var rows = await GetConnection().QueryAsync(
            @"SELECT TOP 5 c.Id AS id,
                     COALESCE(c.ClaimNumber, N'')  AS claim_number,
                     COALESCE(p.PolicyNumber, N'') AS policy_number,
                     COALESCE(c.ClaimType, N'')    AS claim_type,
                     COALESCE(N'USD ' + c.ClaimEstimate, N'USD 0.00') AS claim_incurred
              FROM [Claim] c LEFT JOIN [Policy] p ON p.Id = c.PolicyId
              WHERE c.ClientId = @clientId AND c.Status <> N'DRAFT' AND c.AssignedTo = @userId
              ORDER BY c.Createdon DESC",
            new { clientId = tenant.ClientId, userId = tenant.UserId });
        return Ok(rows);
    }

    // ── Widget: Notifications (recent claim documents) ─────────────────────

    /// <summary>Last 5 claim documents for the Notifications &amp; Alerts widget.</summary>
    [HttpGet("notifications")]
    public async Task<IActionResult> GetNotifications()
    {
        var rows = await GetConnection().QueryAsync(
            @"SELECT TOP 5 d.ClaimId AS claim_id,
                     COALESCE(c.ClaimNumber, N'')  AS claim_number,
                     COALESCE(p.PolicyNumber, N'') AS policy_number,
                     COALESCE(c.ClaimType, N'')    AS claim_type,
                     d.FileName                    AS message
              FROM [ClaimDocument] d
              JOIN [ClaimDocument_App] da ON da.Id = d.Id
              JOIN [Claim] c ON c.Id = d.ClaimId
              LEFT JOIN [Policy] p ON p.Id = c.PolicyId
              WHERE da.ClientId = @clientId
              ORDER BY d.CreatedOn DESC",
            new { clientId = tenant.ClientId });
        return Ok(rows);
    }

    // ── Widget: Notes (recent claim tasks) ────────────────────────────────

    /// <summary>Last 5 claim tasks for the Notes widget.</summary>
    [HttpGet("notes")]
    public async Task<IActionResult> GetNotes()
    {
        var rows = await GetConnection().QueryAsync(
            @"SELECT TOP 5 t.ClaimId AS claim_id,
                     COALESCE(c.ClaimNumber, N'')  AS claim_number,
                     COALESCE(p.PolicyNumber, N'') AS policy_number,
                     COALESCE(c.ClaimType, N'')    AS claim_type,
                     COALESCE(t.TaskDescription, t.Comments, N'-') AS message
              FROM [Task] t
              JOIN [Claim] c ON c.Id = t.ClaimId
              LEFT JOIN [Policy] p ON p.Id = c.PolicyId
              WHERE t.ClientId = @clientId
              ORDER BY t.CreatedOn DESC",
            new { clientId = tenant.ClientId });
        return Ok(rows);
    }

    // ── Claim Aging ───────────────────────────────────────────────────────

    /// <summary>Open claim aging bucketed by days, one row per assigned user.</summary>
    [HttpGet("aging")]
    public async Task<IActionResult> GetAging()
    {
        // Age in seconds; legacy Claim.Createdon is stored in UTC.
        const string age = "DATEDIFF(SECOND, c.Createdon, GETUTCDATE())";
        var rows = await GetConnection().QueryAsync(
            $@"SELECT ROW_NUMBER() OVER (ORDER BY u.FirstName, u.LastName) AS [index],
                     COALESCE(u.FirstName + N' ' + u.LastName, N'Unassigned') AS user_name,
                     UPPER(COALESCE(LEFT(u.FirstName, 1) + LEFT(u.LastName, 1), N'?')) AS initials,
                     SUM(CASE WHEN {age} <  3 * 86400 THEN 1 ELSE 0 END) AS lt3,
                     SUM(CASE WHEN {age} <  5 * 86400 THEN 1 ELSE 0 END) AS lt5,
                     SUM(CASE WHEN {age} < 10 * 86400 THEN 1 ELSE 0 END) AS lt10,
                     SUM(CASE WHEN {age} < 15 * 86400 THEN 1 ELSE 0 END) AS lt15,
                     SUM(CASE WHEN {age} < 20 * 86400 THEN 1 ELSE 0 END) AS lt20,
                     SUM(CASE WHEN {age} < 25 * 86400 THEN 1 ELSE 0 END) AS lt25,
                     SUM(CASE WHEN {age} < 30 * 86400 THEN 1 ELSE 0 END) AS lt30
              FROM [Claim] c LEFT JOIN [User] u ON u.Id = c.AssignedTo
              WHERE c.ClientId = @clientId AND c.Status = N'OPEN'
              GROUP BY u.Id, u.FirstName, u.LastName",
            new { clientId = tenant.ClientId });
        return Ok(rows);
    }
}
