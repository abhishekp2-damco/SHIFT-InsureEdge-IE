// SOTP-146: loads a client's Client Rights as the limit for everything its users can be granted.
// See ClientRightsLimit.
using InsureEdge.Application.DTOs.Group;
using InsureEdge.Application.Services;
using InsureEdge.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace InsureEdge.Infrastructure.Services;

public static class ClientRightsLimitStore
{
    // null when the client has never saved Client Rights (= no limit).
    public static async Task<Dictionary<long, ScreenPermissionSaveDto>?> LoadClientRightsLimitAsync(
        this InsureEdgeDbContext db, long clientId)
    {
        var rows = await db.ClientScreenPermissions
            .Where(p => p.ClientId == clientId)
            .Select(p => new ScreenPermissionSaveDto(
                p.ScreenId, p.IsViewPermission, p.IsCreatePermission, p.IsEditPermission,
                p.IsDuplicatePermission, p.IsUploadPermission, p.IsDownloadPermission,
                p.IsViewSensitiveInfo, p.IsAccessSensitiveDoc, p.IsApproveReject))
            .ToListAsync();
        if (rows.Count == 0) return null;
        return ClientRightsLimit.BuildLimit(rows, await db.ClientRightsExemptScreenIdsAsync(),
            await db.ClientRightsAlwaysViewScreenIdsAsync());
    }

    // Visible User Management / User Groups Management screens: View always granted.
    public static async Task<List<long>> ClientRightsAlwaysViewScreenIdsAsync(this InsureEdgeDbContext db)
    {
        var names = ClientRightsLimit.AlwaysViewModuleNames.Select(n => n.ToLower()).ToList();
        return await db.AppScreens
            .Where(s => s.IsVisible && s.Module != null && names.Contains(s.Module.ModuleName.Trim().ToLower()))
            .Select(s => s.Id)
            .ToListAsync();
    }

    // Screens Client Rights do not list (hidden, or in the Client Management module).
    public static async Task<List<long>> ClientRightsExemptScreenIdsAsync(this InsureEdgeDbContext db)
    {
        var exemptModule = ClientRightsLimit.ExemptModuleName.ToLower();
        return await db.AppScreens
            .Where(s => !s.IsVisible || (s.Module != null && s.Module.ModuleName.Trim().ToLower() == exemptModule))
            .Select(s => s.Id)
            .ToListAsync();
    }

    // Applies the client's limit to a set of permissions; unchanged when the client has no limit.
    public static async Task<List<ScreenPermissionSaveDto>> ClampToClientRightsAsync(
        this InsureEdgeDbContext db, long clientId, IEnumerable<ScreenPermissionSaveDto> permissions)
        => ClientRightsLimit.ClampAll(permissions, await db.LoadClientRightsLimitAsync(clientId));
}
