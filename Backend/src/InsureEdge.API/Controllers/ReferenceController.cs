using Dapper;
using InsureEdge.API.Models;
using InsureEdge.Application.Interfaces;
using InsureEdge.Application.Services;
using InsureEdge.Infrastructure.Data;
using InsureEdge.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace InsureEdge.API.Controllers;

// SQL Server: Country, State, Group, Module, AppScreen, User, ClientOffice and ScreenPermissions are legacy
// tables (synonyms); AppScreen_App, User_App and ClientOffice_App hold the app-only columns; ClientAddress is an
// app table. Column aliases keep the snake_case names the DTOs bind to.
[ApiController]
[Route("api/reference")]
[Authorize]
public class ReferenceController(InsureEdgeDbContext dbContext, ICurrentTenantService tenant) : ControllerBase
{
    private System.Data.IDbConnection GetConnection()
    {
        var conn = dbContext.Database.GetDbConnection();
        if (conn.State != System.Data.ConnectionState.Open)
            conn.Open();
        return conn;
    }

    [HttpGet("countries")]
    public async Task<IActionResult> GetCountries()
    {
        var rows = await GetConnection().QueryAsync<ReferenceCountryRow>(
            "SELECT Code AS code, Name AS name, CountryDialCode AS country_dial_code FROM [Country] ORDER BY Name");
        return Ok(rows);
    }

    [HttpGet("states")]
    public async Task<IActionResult> GetStates([FromQuery] string? country_code)
    {
        if (string.IsNullOrWhiteSpace(country_code))
            return BadRequest(new { error = "country_code is required" });
        var rows = await GetConnection().QueryAsync<ReferenceStateRow>(
            "SELECT Code AS code, Name AS name, Abbreviation AS abbreviation FROM [State] WHERE CountryCode = @country_code ORDER BY Name",
            new { country_code });
        return Ok(rows);
    }

    [HttpGet("groups")]
    public async Task<IActionResult> GetGroups()
    {
        // Legacy Group.Status is ACTIVE/INACTIVE; the collation is case-insensitive.
        var rows = await GetConnection().QueryAsync<ReferenceGroupRow>(
            "SELECT Id AS id, GroupCode AS group_code, GroupName AS group_name FROM [Group] WHERE Status = N'Active' ORDER BY GroupName");
        return Ok(rows);
    }

    [HttpGet("modules")]
    public async Task<IActionResult> GetModules()
    {
        var conn = GetConnection();
        var modules = (await conn.QueryAsync<ReferenceModuleRow>(
            "SELECT Id AS id, ModuleName AS module_name FROM [Module] ORDER BY DisplayOrder, Id")).ToList();
        // Rights-grid visibility lives in the AppScreen_App companion (see USER_MANAGEMENT_OPEN_ISSUES.md).
        var screens = (await conn.QueryAsync<ReferenceScreenRow>(
            @"SELECT s.Id AS id, s.ScreenCode AS screen_code, s.ScreenName AS screen_name, s.ModuleId AS module_id
              FROM [AppScreen] s JOIN [AppScreen_App] a ON a.Id = s.Id
              WHERE a.IsVisible = 1 ORDER BY s.Id")).ToList();
        // SOTP-146: User Rights offer only what the client holds in Client Rights. No limit =
        // ClientAllowed stays null (everything allowed).
        var limit = await dbContext.LoadClientRightsLimitAsync(tenant.ClientId);
        if (limit is not null)
        {
            foreach (var s in screens) s.ClientAllowed = ClientRightsLimit.AllowedKeys(limit.GetValueOrDefault(s.Id));
            screens = screens.Where(s => s.ClientAllowed!.Count > 0).ToList();
        }
        foreach (var m in modules)
            m.Screens = screens.Where(s => s.ModuleId == m.Id).ToList();
        // A module none of whose screens the client holds is not offered at all.
        // SQL Server: Module also holds the OutSystems modules copied as reference data, so modules with
        // no visible screens are always left out.
        return Ok(modules.Where(m => m.Screens.Count > 0).ToList());
    }

    [HttpGet("managers")]
    public async Task<IActionResult> GetManagers()
    {
        var rows = await GetConnection().QueryAsync<ReferenceManagerRow>(
            @"SELECT u.Id AS id, u.UserCode AS user_code, u.FirstName AS first_name, u.LastName AS last_name, u.Email AS email
              FROM [User] u
              WHERE u.Status = N'Active' AND NULLIF(u.UserCode, N'') IS NOT NULL
              ORDER BY u.FirstName, u.LastName");
        return Ok(rows);
    }

    // "<name> - <line1>, <city> <zip>" — shared label format for addresses and offices.
    private const string AddressLabel = @"
        CASE WHEN NULLIF(LTRIM(RTRIM({1})), N'') IS NULL THEN {0}
             ELSE CONCAT({0}, N' - ', {1},
                  CASE WHEN NULLIF(LTRIM(RTRIM(CONCAT(NULLIF(LTRIM(RTRIM({2})), N''), N' ', NULLIF(LTRIM(RTRIM({3})), N'')))), N'') IS NULL THEN N''
                       ELSE CONCAT(N', ', LTRIM(RTRIM(CONCAT(NULLIF(LTRIM(RTRIM({2})), N''), N' ', NULLIF(LTRIM(RTRIM({3})), N''))))) END)
        END";

    [HttpGet("office-locations")]
    public async Task<IActionResult> GetOfficeLocations()
    {
        var clientId = tenant.ClientId;
        var conn = GetConnection();
        var rows = (await conn.QueryAsync<ReferenceOptionRow>(
            $@"SELECT AddressType AS value,
                     {string.Format(AddressLabel, "AddressType", "AddressLine1", "City", "ZipCode")} AS label
              FROM [ClientAddress]
              WHERE ClientId = @clientId AND AddressType IS NOT NULL
              ORDER BY CASE AddressType WHEN N'Legal' THEN 0 WHEN N'Mailing' THEN 1 ELSE 2 END, AddressType",
            new { clientId })).ToList();

        // Keep separately configured offices available alongside the client's
        // Legal/Mailing addresses. The value remains the office name so existing
        // create/update payloads and persisted user values are unchanged.
        rows.AddRange(await conn.QueryAsync<ReferenceOptionRow>(
            $@"SELECT o.OfficeName AS value,
                     {string.Format(AddressLabel, "o.OfficeName", "oa.AddressLine1", "oa.City", "oa.ZipCode")} AS label
              FROM [ClientOffice] o LEFT JOIN [ClientOffice_App] oa ON oa.Id = o.Id
              WHERE o.ClientId = @clientId AND o.OfficeName IS NOT NULL
              ORDER BY o.OfficeName",
            new { clientId }));

        // Include any legacy selections not present in the current client setup,
        // so an existing user's value still displays and can be saved unchanged.
        rows.AddRange(await conn.QueryAsync<ReferenceOptionRow>(
            @"SELECT DISTINCT ua.OfficeLocation AS value, ua.OfficeLocation AS label
              FROM [User_App] ua JOIN [User] u ON u.Id = ua.Id
              WHERE u.ClientId = @clientId AND ua.OfficeLocation IS NOT NULL
              ORDER BY ua.OfficeLocation",
            new { clientId }));

        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var options = rows.Where(r => !string.IsNullOrWhiteSpace(r.Value) && seen.Add(r.Value)).ToList();
        return Ok(options);
    }

    [HttpGet("office-locations/address")]
    public async Task<IActionResult> GetOfficeAddress([FromQuery] string location)
    {
        if (string.IsNullOrWhiteSpace(location))
            return BadRequest(new { error = "location is required" });
        var clientId = tenant.ClientId;
        var row = await GetConnection().QueryFirstOrDefaultAsync<OfficeAddressRow>(
            @"SELECT TOP 1 AddressLine1, AddressLine2, Country AS CountryCode, State AS StateCode,
                     City, County, ZipCode, CAST(Latitude AS nvarchar(40)) AS Latitude, CAST(Longitude AS nvarchar(40)) AS Longitude
              FROM [ClientAddress]
              WHERE ClientId = @clientId AND AddressType = @location", new { clientId, location });
        row ??= await GetConnection().QueryFirstOrDefaultAsync<OfficeAddressRow>(
            @"SELECT TOP 1 oa.AddressLine1, oa.AddressLine2, oa.Country AS CountryCode, oa.State AS StateCode,
                     oa.City, oa.County, oa.ZipCode, CAST(oa.Latitude AS nvarchar(40)) AS Latitude, CAST(oa.Longitude AS nvarchar(40)) AS Longitude
              FROM [ClientOffice] o JOIN [ClientOffice_App] oa ON oa.Id = o.Id
              WHERE o.ClientId = @clientId AND o.OfficeName = @location", new { clientId, location });
        // fallback: use the address from a user record with that office
        row ??= await GetConnection().QueryFirstOrDefaultAsync<OfficeAddressRow>(
            @"SELECT TOP 1 AddressLine1, AddressLine2, CountryCode, StateCode, City, County, ZipCode,
                     CAST(Latitude AS nvarchar(40)) AS Latitude, CAST(Longitude AS nvarchar(40)) AS Longitude
              FROM [User_App]
              WHERE OfficeLocation = @location AND AddressLine1 IS NOT NULL", new { location });
        return Ok(row);
    }

    private sealed class OfficeAddressRow
    {
        public string? AddressLine1 { get; set; }
        public string? AddressLine2 { get; set; }
        public string? CountryCode { get; set; }
        public string? StateCode { get; set; }
        public string? City { get; set; }
        public string? County { get; set; }
        public string? ZipCode { get; set; }
        public string? Latitude { get; set; }
        public string? Longitude { get; set; }
    }

    [HttpGet("departments")]
    public async Task<IActionResult> GetDepartments()
    {
        var rows = await GetConnection().QueryAsync<string>(
            "SELECT DISTINCT Department FROM [User] WHERE NULLIF(Department, N'') IS NOT NULL ORDER BY Department");
        return Ok(rows.Select(r => new ReferenceOptionRow { Value = r, Label = r }));
    }

    [HttpGet("groups/{groupId}/permissions")]
    public async Task<IActionResult> GetGroupPermissions(int groupId)
    {
        var rows = await GetConnection().QueryAsync<UserPermissionInput>(
            @"SELECT ScreenID AS ScreenId,
                     ISNULL(IsViewPermission, 0) AS IsViewPermission, ISNULL(IsCreatePermission, 0) AS IsCreatePermission,
                     ISNULL(IsEditPermission, 0) AS IsEditPermission, ISNULL(IsDuplicatePermission, 0) AS IsDuplicatePermission,
                     ISNULL(IsUploadPermission, 0) AS IsUploadPermission, ISNULL(IsDownloadPermission, 0) AS IsDownloadPermission,
                     ISNULL(IsViewSensitiveInfo, 0) AS IsViewSensitiveInfo, ISNULL(IsAccessSensitiveDoc, 0) AS IsAccessSensitiveDoc,
                     ISNULL(IsApproveReject, 0) AS IsApproveReject
              FROM [ScreenPermissions]
              WHERE GroupId = @groupId AND ClientID = @clientId
              ORDER BY ScreenID",
            new { groupId, clientId = tenant.ClientId });
        return Ok(rows);
    }
}
