// Go-Live WP-0: run a daily job now, for testing (POST /api/admin/jobs/{name}/run).
// Signed-in staff with Edit rights on User Groups only; producers are refused.
using InsureEdge.API.Filters;
using InsureEdge.Application.Interfaces;
using InsureEdge.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace InsureEdge.API.Controllers;

[ApiController]
[Route("api/admin/jobs")]
[Authorize]
[ProducerForbidden]
public class JobsController : ControllerBase
{
    private const string AdminScreen = "USERGROUPPAGE";
    private readonly IDailyJobRunner _runner;

    public JobsController(IDailyJobRunner runner) => _runner = runner;

    [HttpGet]
    [Permission(AdminScreen, PermissionType.Edit)]
    public IActionResult List() => Ok(new { jobs = _runner.JobNames });

    [HttpPost("{name}/run")]
    [Permission(AdminScreen, PermissionType.Edit)]
    public async Task<IActionResult> Run(string name, CancellationToken ct)
    {
        var outcome = await _runner.RunAsync(name, "admin trigger", ct);
        var body = new
        {
            job = outcome.Job,
            status = outcome.Status.ToString(),
            processed = outcome.Result?.Processed,
            message = outcome.Result?.Message ?? outcome.Error,
            seconds = Math.Round(outcome.Duration.TotalSeconds, 1),
        };
        return outcome.Status switch
        {
            DailyJobRunStatus.Completed => Ok(body),
            DailyJobRunStatus.NotFound => NotFound(body),
            DailyJobRunStatus.AlreadyRunning => Conflict(body),
            _ => StatusCode(StatusCodes.Status500InternalServerError, body),
        };
    }
}
