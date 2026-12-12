using InsureEdge.API.Filters;
using InsureEdge.Application.Interfaces;
using InsureEdge.Domain.Enums;
using InsureEdge.Infrastructure.Data;
using InsureEdge.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace InsureEdge.API.Controllers;

// Admin-only test endpoints. Same rule as JobsController: signed-in staff with Edit
// rights on User Groups; producers are refused.
[ApiController]
[Route("api/admin")]
[Authorize]
[ProducerForbidden]
public class AdminController : ControllerBase
{
    private const string AdminScreen = "USERGROUPPAGE";

    private readonly InsureEdgeDbContext _db;
    private readonly RenewalQuoteService _renewalService;
    private readonly ICurrentTenantService _tenant;
    private readonly ILogger<AdminController> _logger;

    public AdminController(InsureEdgeDbContext db, RenewalQuoteService renewalService, ICurrentTenantService tenant, ILogger<AdminController> logger)
    {
        _logger = logger;
        _db = db;
        _renewalService = renewalService;
        _tenant = tenant;
    }

    /// <summary>
    /// TEMPORARY: Manually trigger renewal creation for a specific policy
    /// Remove this endpoint before production deployment
    /// </summary>
    [HttpPost("trigger-renewal/{policyNumber}")]
    [Permission(AdminScreen, PermissionType.Edit)]
    public async Task<IActionResult> TriggerRenewal(string policyNumber)
    {
        try
        {
            // Find the policy
            var policy = await _db.Policies
                .FirstOrDefaultAsync(p => p.PolicyNumber == policyNumber && p.ClientId == _tenant.ClientId);

            if (policy == null)
                return NotFound(new { error = $"Policy {policyNumber} not found" });

            var result = await _renewalService.CreateRenewalQuoteAsync(
                priorPolicyNumber: policyNumber,
                renewalOfferDate: DateOnly.FromDateTime(DateTime.UtcNow),
                createdBy: 0  // System user
            );

            if (!result.Success)
                return BadRequest(new { error = result.Message, details = result.Message });

            return Ok(new
            {
                success = true,
                message = "Renewal quote created successfully",
                quoteNumber = result.QuoteNumber,
                policyNumber = policyNumber,
                note = "The renewal quote has been automatically created. Check the database or UI to view it."
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Manual renewal trigger failed for {PolicyNumber}", policyNumber);
            return StatusCode(500, new { error = "Could not create the renewal quote. See the server log." });
        }
    }
}
