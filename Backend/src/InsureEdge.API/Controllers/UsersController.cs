using System.Data.Common;
using Dapper;
using InsureEdge.Application.Interfaces;
using InsureEdge.Application.Services;
using InsureEdge.Application.Validation;
using InsureEdge.API.Models;
using InsureEdge.Application.DTOs.Group;
using InsureEdge.Domain.Entities;
using InsureEdge.Infrastructure.Data;
using InsureEdge.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace InsureEdge.API.Controllers;

// SQL Server: users live in the legacy InsureEdge_System_DEV.dbo.[User] table (synonym [User]); the app-only
// fields (password hash, active flag, address, ...) are in [User_App]. Writes go through EF, which handles the
// split, the legacy Yes/No and int columns, and required legacy columns. Reads stay as SQL for paging/sorting.
[ApiController]
[Route("api/users")]
[Authorize]
public class UsersController(
    InsureEdgeDbContext dbContext,
    ICurrentTenantService tenant,
    PasswordResetService passwordReset,
    ILogger<UsersController> logger) : ControllerBase
{
    // Legacy User.Status holds ACTIVE/INACTIVE; the API keeps returning Active/Inactive.
    private const string StatusExpr =
        "CASE WHEN UPPER(COALESCE(NULLIF(u.Status, N''), CASE WHEN ua.IsActive = 1 THEN N'Active' ELSE N'Inactive' END)) = N'ACTIVE' THEN N'Active' ELSE N'Inactive' END";

    private const string BaseSelect = $@"
        u.Id                    AS id,
        NULLIF(u.UserCode, N'') AS user_code,
        {StatusExpr}            AS status,
        COALESCE(u.StatusToggle, ua.IsActive, 0) AS status_toggle,
        u.FirstName             AS first_name,
        u.MiddleName            AS middle_name,
        u.LastName              AS last_name,
        u.Suffix                AS suffix,
        u.Email                 AS email,
        CAST(u.DateofBirth AS datetime2) AS date_of_birth,
        u.Gender                AS gender,
        CASE WHEN u.IsRemoteWorking = N'Yes' THEN 1 ELSE 0 END AS is_remote_working,
        CASE WHEN u.IsManager = N'Yes' THEN 1 ELSE 0 END       AS is_manager,
        ua.OfficeLocation       AS office_location,
        u.Department            AS department,
        ua.AddressLine1         AS address_line1,
        ua.AddressLine2         AS address_line2,
        ua.CountryCode          AS country_code,
        ua.StateCode            AS state_code,
        ua.City                 AS city,
        ua.County               AS county,
        ua.ZipCode              AS zip_code,
        ua.Latitude             AS latitude,
        ua.Longitude            AS longitude,
        NULLIF(u.TelephoneNumber, N'')   AS telephone_number,
        NULLIF(u.TelephoneNumberCC, N'') AS telephone_number_cc,
        u.AltTelephoneNumber    AS alt_telephone_number,
        u.AltTelephoneNumberCC  AS alt_telephone_number_cc,
        CAST(u.Extension AS nvarchar(20)) AS extension,
        u.Bio                   AS bio,
        u.CreatedOn             AS created_on,
        u.UpdatedOn             AS updated_on,
        u.ReportsTo             AS reports_to,
        LTRIM(RTRIM(COALESCE(mgr.FirstName, N'') + N' ' + COALESCE(mgr.LastName, N''))) AS manager_name,
        c.Name                  AS country_name,
        st.Name                 AS state_name";

    private const string BaseFrom = @"
        FROM [User] u
        LEFT JOIN [User_App] ua ON ua.Id = u.Id
        LEFT JOIN [User] mgr    ON mgr.Id = u.ReportsTo
        LEFT JOIN [Country] c   ON c.Code = ua.CountryCode
        LEFT JOIN [State] st    ON st.Code = ua.StateCode AND st.CountryCode = ua.CountryCode";

    // Managed users only (not auth-only rows such as the seeded local admin before it gets a code).
    private const string ManagedFilter = "NULLIF(u.UserCode, N'') IS NOT NULL";

    private static readonly Dictionary<string, string> SortColumns = new()
    {
        ["created_on"] = "u.CreatedOn", ["first_name"] = "u.FirstName", ["last_name"] = "u.LastName",
        ["email"] = "u.Email", ["status"] = "u.Status", ["user_code"] = "u.UserCode",
    };

    private async Task<DbConnection> OpenConnectionAsync()
    {
        var conn = dbContext.Database.GetDbConnection();
        if (conn.State != System.Data.ConnectionState.Open) await conn.OpenAsync();
        return conn;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] string search = "",
        [FromQuery] string status = "",
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string sortBy = "created_on",
        [FromQuery] string sortDir = "desc")
    {
        var orderCol = SortColumns.GetValueOrDefault(sortBy, "u.CreatedOn");
        var orderDir = sortDir == "asc" ? "ASC" : "DESC";
        page = Math.Max(1, page); pageSize = Math.Clamp(pageSize, 1, 500);

        var conditions = new List<string> { ManagedFilter };
        var parameters = new DynamicParameters();
        if (!string.IsNullOrWhiteSpace(search))
        {
            // The database collation is case-insensitive, so LIKE matches PostgreSQL's ILIKE.
            parameters.Add("search", $"%{search}%");
            conditions.Add(@"(u.FirstName LIKE @search OR u.LastName LIKE @search OR
                 u.Email LIKE @search OR u.UserCode LIKE @search OR u.Department LIKE @search)");
        }
        if (!string.IsNullOrWhiteSpace(status))
        {
            parameters.Add("status", status);
            conditions.Add($"{StatusExpr} = @status");
        }
        var where = "WHERE " + string.Join(" AND ", conditions);

        var conn = await OpenConnectionAsync();
        var total = await conn.ExecuteScalarAsync<int>(
            $"SELECT COUNT(*) FROM [User] u LEFT JOIN [User_App] ua ON ua.Id = u.Id {where}", parameters);

        parameters.Add("offset", (page - 1) * pageSize);
        parameters.Add("limit", pageSize);
        var rows = (await conn.QueryAsync<UserListItem>(
            $@"SELECT {BaseSelect}
            {BaseFrom}
            {where}
            ORDER BY {orderCol} {orderDir}, u.Id {orderDir}
            OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY",
            parameters)).ToList();

        if (rows.Count > 0)
        {
            var groups = await conn.QueryAsync<(long UserId, long Id, string GroupName)>(
                @"SELECT gu.UserId, gu.GroupId AS Id, g.GroupName
                FROM [GroupUser] gu JOIN [Group] g ON g.Id = gu.GroupId
                WHERE gu.UserId IN @ids",
                new { ids = rows.Select(r => (long)r.Id).ToArray() });
            var groupMap = groups.GroupBy(g => g.UserId).ToDictionary(
                g => g.Key, g => g.Select(x => new UserGroupRef { Id = (int)x.Id, GroupName = x.GroupName }).ToList());
            foreach (var row in rows)
                row.Groups = groupMap.TryGetValue(row.Id, out var g) ? g : [];
        }

        var kpi = await conn.QuerySingleAsync<UserKpiResult>(
            $@"SELECT COUNT(*) AS Total,
                   ISNULL(SUM(CASE WHEN {StatusExpr} = N'Active'   THEN 1 ELSE 0 END), 0) AS Active,
                   ISNULL(SUM(CASE WHEN {StatusExpr} = N'Inactive' THEN 1 ELSE 0 END), 0) AS Inactive
            FROM [User] u LEFT JOIN [User_App] ua ON ua.Id = u.Id
            WHERE {ManagedFilter}");

        return Ok(new UserListResponse
        {
            Items = rows, Total = total, Page = page, PageSize = pageSize,
            TotalUsers = kpi.Total, Active = kpi.Active, Inactive = kpi.Inactive,
        });
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var conn = await OpenConnectionAsync();
        var user = await conn.QuerySingleOrDefaultAsync<UserDetail>(
            $"SELECT {BaseSelect} {BaseFrom} WHERE u.Id = @id", new { id });
        if (user is null) return NotFound(new { error = "User not found" });

        user.Groups = (await conn.QueryAsync<UserGroupRef>(
            @"SELECT g.Id, g.GroupName FROM [GroupUser] gu JOIN [Group] g ON g.Id = gu.GroupId
              WHERE gu.UserId = @id", new { id })).ToList();

        user.Permissions = (await conn.QueryAsync<UserPermissionRow>(
            @"SELECT us.ScreenID AS ScreenId, s.ScreenCode, s.ScreenName, m.ModuleName,
                   ISNULL(us.IsViewPermission, 0) AS IsViewPermission, ISNULL(us.IsCreatePermission, 0) AS IsCreatePermission,
                   ISNULL(us.IsEditPermission, 0) AS IsEditPermission, ISNULL(us.IsDuplicatePermission, 0) AS IsDuplicatePermission,
                   ISNULL(us.IsUploadPermission, 0) AS IsUploadPermission, ISNULL(us.IsDownloadPermission, 0) AS IsDownloadPermission,
                   ISNULL(us.IsViewSensitiveInfo, 0) AS IsViewSensitiveInfo, ISNULL(us.IsAccessSensitiveDoc, 0) AS IsAccessSensitiveDoc,
                   ISNULL(us.IsApproveReject, 0) AS IsApproveReject, ISNULL(us.AllAccess, 0) AS AllAccess
            FROM [UserScreen] us
            JOIN [AppScreen] s ON s.Id = us.ScreenID
            JOIN [Module]    m ON m.Id = s.ModuleId
            WHERE us.UserId = @id", new { id })).ToList();

        return Ok(user);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateUserRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.FirstName) ||
            string.IsNullOrWhiteSpace(req.LastName)  ||
            string.IsNullOrWhiteSpace(req.Email))
            return BadRequest(new { error = "firstName, lastName and email are required" });
        if (ValidateUser(req) is { } invalid) return invalid;
        // The legacy User table has no unique index on Email, so uniqueness is enforced here.
        if (await EmailTakenAsync(req.Email, exceptUserId: null))
            return Conflict(new { error = "Email already exists" });

        await using var tx = await dbContext.Database.BeginTransactionAsync();
        try
        {
            var user = new User
            {
                ClientId = tenant.ClientId,
                UserCode = await GenerateUserCodeAsync(),
                Status = "Active",
                StatusToggle = true,
                IsActive = true,
                CreatedOn = DateTime.UtcNow,
                // The random password is intentionally never exposed; the onboarding link sets a real one.
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(Guid.NewGuid().ToString("N")),
            };
            Apply(req, user);
            dbContext.Users.Add(user);
            await dbContext.SaveChangesAsync();

            await ReplaceGroupsAsync(user.Id, req.GroupIds);
            await ReplacePermissionsAsync(user.Id, req.Permissions);
            await tx.CommitAsync();

            // An SMTP failure does not undo the already-valid user record; password reset remains available.
            try
            {
                await passwordReset.GenerateOnboardingTokenAsync(
                    user.Id, req.Email, req.Email, $"{req.FirstName} {req.LastName}".Trim(), "");
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "User {UserId} was created, but the onboarding email could not be sent.", user.Id);
            }

            return StatusCode(201, new { id = user.Id, userCode = user.UserCode });
        }
        catch (Exception ex)
        {
            await tx.RollbackAsync();
            return StatusCode(500, new { error = ex.Message });
        }
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateUserRequest req)
    {
        if (ValidateUser(req) is { } invalid) return invalid;
        var user = await dbContext.Users.FirstOrDefaultAsync(u => u.Id == id);
        if (user == null) return NotFound(new { error = "User not found" });
        if (await EmailTakenAsync(req.Email, exceptUserId: id))
            return Conflict(new { error = "Email already exists" });

        await using var tx = await dbContext.Database.BeginTransactionAsync();
        try
        {
            Apply(req, user);
            user.UpdatedOn = DateTime.UtcNow;
            await dbContext.SaveChangesAsync();
            await ReplaceGroupsAsync(id, req.GroupIds);
            await ReplacePermissionsAsync(id, req.Permissions);
            await tx.CommitAsync();
            return Ok(new { success = true });
        }
        catch (Exception ex)
        {
            await tx.RollbackAsync();
            return StatusCode(500, new { error = ex.Message });
        }
    }

    // QA UM-14/15: same rules as the Add/Edit User form.
    private BadRequestObjectResult? ValidateUser(CreateUserRequest req)
    {
        var errors = UserValidator.Validate(req.AddressLine1, req.AddressLine2, req.City, req.County,
            req.TelephoneNumber, req.AltTelephoneNumber);
        return errors.Count > 0 ? BadRequest(new { error = errors[0], errors }) : null;
    }

    private sealed class ResetTarget { public string Email { get; set; } = ""; public long ClientId { get; set; } public bool IsActive { get; set; } }

    // Admin-triggered "Reset User Password": emails the user a reset link (same flow as Forgot Password).
    [HttpPost("{id:int}/reset-password")]
    public async Task<IActionResult> ResetPassword(int id)
    {
        var conn = await OpenConnectionAsync();
        var target = await conn.QuerySingleOrDefaultAsync<ResetTarget>(
            // SQL Server: legacy User (synonym) plus its User_App companion; active = the same rule as the user list.
            $@"SELECT u.Email AS Email, ISNULL(u.ClientId, 0) AS ClientId,
                      CAST(CASE WHEN {StatusExpr} = N'Active' THEN 1 ELSE 0 END AS bit) AS IsActive
               FROM [User] u LEFT JOIN [User_App] ua ON ua.Id = u.Id WHERE u.Id = @id",
            new { id });
        if (target is null) return NotFound(new { error = "User not found" });
        if (!target.IsActive)
            return BadRequest(new { error = "Password cannot be reset for an inactive user" });

        try
        {
            await passwordReset.RequestResetAsync(target.Email, target.ClientId);
            return Ok(new { success = true });
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Password reset email for user {UserId} could not be sent.", id);
            return StatusCode(500, new { error = "The password reset email could not be sent. Please try again." });
        }
    }

    [HttpPatch("{id:int}/status")]
    public async Task<IActionResult> UpdateStatus(int id, [FromBody] UserStatusUpdateRequest req)
    {
        if (req.Status is not ("Active" or "Inactive"))
            return BadRequest(new { error = "status must be Active or Inactive" });
        var user = await dbContext.Users.FirstOrDefaultAsync(u => u.Id == id);
        if (user == null) return NotFound(new { error = "User not found" });
        SetActive(user, req.Status == "Active");
        await dbContext.SaveChangesAsync();
        return Ok(new { success = true });
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var user = await dbContext.Users.FirstOrDefaultAsync(u => u.Id == id);
        if (user == null) return Ok(new { success = true });
        SetActive(user, false);
        await dbContext.SaveChangesAsync();
        return Ok(new { success = true });
    }

    private static void SetActive(User user, bool active)
    {
        user.IsActive = active;
        user.Status = active ? "Active" : "Inactive";
        user.StatusToggle = active;
        user.UpdatedOn = DateTime.UtcNow;
    }

    private static void Apply(CreateUserRequest req, User user)
    {
        user.FirstName = req.FirstName;
        user.LastName = req.LastName;
        user.Email = req.Email;
        user.MiddleName = req.MiddleName;
        user.Suffix = req.Suffix;
        user.DateOfBirth = req.DateOfBirth.HasValue ? DateOnly.FromDateTime(req.DateOfBirth.Value) : null;
        user.Gender = req.Gender;
        user.IsRemoteWorking = req.IsRemoteWorking;
        user.OfficeLocation = req.OfficeLocation;
        user.Department = req.Department;
        user.IsManager = req.IsManager;
        user.ReportsTo = req.ReportsTo;
        user.AddressLine1 = req.AddressLine1;
        user.AddressLine2 = req.AddressLine2;
        user.CountryCode = req.CountryCode;
        user.StateCode = req.StateCode;
        user.City = req.City;
        user.County = req.County;
        user.ZipCode = req.ZipCode;
        user.Latitude = req.Latitude;
        user.Longitude = req.Longitude;
        user.TelephoneNumber = req.TelephoneNumber;
        user.TelephoneNumberCc = req.TelephoneNumberCc;
        user.AltTelephoneNumber = req.AltTelephoneNumber;
        user.AltTelephoneNumberCc = req.AltTelephoneNumberCc;
        user.Extension = req.Extension;
        user.Bio = req.Bio;
    }

    private Task<bool> EmailTakenAsync(string email, long? exceptUserId) =>
        dbContext.Users.AnyAsync(u => u.Email == email && u.ClientId == tenant.ClientId
                                      && (exceptUserId == null || u.Id != exceptUserId));

    private async Task<string> GenerateUserCodeAsync()
    {
        var conn = await OpenConnectionAsync();
        var last = await conn.QuerySingleOrDefaultAsync<string>(
            @"SELECT TOP 1 UserCode FROM [User] WHERE UserCode LIKE N'IE%' AND LEN(UserCode) = 6 ORDER BY UserCode DESC",
            transaction: dbContext.Database.CurrentTransaction?.GetDbTransaction());
        if (last is null || !int.TryParse(last[2..], out var num)) return "IE0001";
        return "IE" + (num + 1).ToString("D4");
    }

    private async Task ReplaceGroupsAsync(long userId, List<int> groupIds)
    {
        var existing = await dbContext.GroupUsers.Where(g => g.UserId == userId).ToListAsync();
        dbContext.GroupUsers.RemoveRange(existing);
        foreach (var gid in groupIds.Distinct())
            dbContext.GroupUsers.Add(new GroupUser { UserId = userId, GroupId = gid, ClientId = tenant.ClientId });
        await dbContext.SaveChangesAsync();
    }

    private static UserPermissionInput LimitToClientRights(UserPermissionInput p, ScreenPermissionSaveDto? limit)
    {
        var allowed = ClientRightsLimit.Clamp(new ScreenPermissionSaveDto(p.ScreenId,
            p.IsViewPermission, p.IsCreatePermission, p.IsEditPermission, p.IsDuplicatePermission,
            p.IsUploadPermission, p.IsDownloadPermission, p.IsViewSensitiveInfo, p.IsAccessSensitiveDoc,
            p.IsApproveReject), limit);
        return new UserPermissionInput
        {
            ScreenId = p.ScreenId,
            IsViewPermission = allowed.IsViewPermission,
            IsCreatePermission = allowed.IsCreatePermission,
            IsEditPermission = allowed.IsEditPermission,
            IsDuplicatePermission = allowed.IsDuplicatePermission,
            IsUploadPermission = allowed.IsUploadPermission,
            IsDownloadPermission = allowed.IsDownloadPermission,
            IsViewSensitiveInfo = allowed.IsViewSensitiveInfo,
            IsAccessSensitiveDoc = allowed.IsAccessSensitiveDoc,
            IsApproveReject = allowed.IsApproveReject,
            AllAccess = p.AllAccess && ClientRightsLimit.IsFull(allowed),
        };
    }

    // Legacy UserScreen has no unique (UserId, ScreenID) key, so permissions are replaced wholesale.
    private async Task ReplacePermissionsAsync(long userId, List<UserPermissionInput> permissions)
    {
        var conn = await OpenConnectionAsync();
        var tx = dbContext.Database.CurrentTransaction?.GetDbTransaction();

        // SOTP-146: a user never gets more than the user's client holds in Client Rights.
        var clientId = await conn.ExecuteScalarAsync<long?>(
            "SELECT ClientId FROM [User] WHERE Id = @userId", new { userId }, tx) ?? tenant.ClientId;
        var limit = await dbContext.LoadClientRightsLimitAsync(clientId);
        if (limit is not null)
            permissions = permissions
                .Select(p => LimitToClientRights(p, limit.GetValueOrDefault(p.ScreenId)))
                .Where(p => p.IsViewPermission || p.IsCreatePermission || p.IsEditPermission ||
                            p.IsDuplicatePermission || p.IsUploadPermission || p.IsDownloadPermission ||
                            p.IsViewSensitiveInfo || p.IsAccessSensitiveDoc || p.IsApproveReject)
                .ToList();

        await conn.ExecuteAsync("DELETE FROM [UserScreen] WHERE UserId = @userId", new { userId }, tx);
        foreach (var p in permissions.GroupBy(p => p.ScreenId).Select(g => g.Last()))
            await conn.ExecuteAsync(
                @"INSERT INTO [UserScreen] (
                    UserId, ScreenID, ClientID,
                    IsViewPermission, IsCreatePermission, IsEditPermission,
                    IsDuplicatePermission, IsUploadPermission, IsDownloadPermission,
                    IsViewSensitiveInfo, IsAccessSensitiveDoc, IsApproveReject, AllAccess, Visibility
                ) VALUES (
                    @userId, @screenId, @clientId,
                    @isView, @isCreate, @isEdit,
                    @isDuplicate, @isUpload, @isDownload,
                    @isViewSensitive, @isAccessDoc, @isApprove, @allAccess, 1
                )",
                new
                {
                    userId, screenId = p.ScreenId, clientId = tenant.ClientId,
                    isView = p.IsViewPermission, isCreate = p.IsCreatePermission, isEdit = p.IsEditPermission,
                    isDuplicate = p.IsDuplicatePermission, isUpload = p.IsUploadPermission, isDownload = p.IsDownloadPermission,
                    isViewSensitive = p.IsViewSensitiveInfo, isAccessDoc = p.IsAccessSensitiveDoc,
                    isApprove = p.IsApproveReject, allAccess = p.AllAccess,
                }, tx);
    }
}
