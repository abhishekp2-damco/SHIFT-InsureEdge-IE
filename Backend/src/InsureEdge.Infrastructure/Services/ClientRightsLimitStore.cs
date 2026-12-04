// SOTP-146: loads a client's Client Rights as the limit for its User Groups. See ClientRightsLimit.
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

        var limit = rows.ToDictionary(r => r.ScreenId);
        // View on Client Management screens is always part of Client Rights, also for rights saved
        // before that rule existed (ClientRightsLimit.AlwaysViewModuleName).
        var alwaysViewScreenIds = await db.AppScreens
            .Where(s => s.Module != null && s.Module.ModuleName.Trim().ToLower() == ClientRightsLimit.AlwaysViewModuleName.ToLower())
            .Select(s => s.Id)
            .ToListAsync();
        foreach (var id in alwaysViewScreenIds)
            limit[id] = (limit.GetValueOrDefault(id) ?? ClientRightsLimit.None(id)) with { IsViewPermission = true };
        return limit;
    }
}
