// SOTP-146: Client Rights are the upper limit for what the client's User Groups can be granted.
//   - A client that has never saved Client Rights (no screen_permissions rows with group_id NULL) has no limit.
//   - Once saved, a group can hold a permission on a screen only if the client holds it too.
//   - View on every "Client Management" screen is always part of Client Rights, so an admin can
//     never remove the client's own way back to the Client Rights screen. It also means a saved
//     configuration always has at least one row, so "has rows" reliably means "configured".
using InsureEdge.Application.DTOs.Group;

namespace InsureEdge.Application.Services;

public static class ClientRightsLimit
{
    public const string AlwaysViewModuleName = "Client Management";

    public static bool IsAlwaysViewModule(string? moduleName) =>
        string.Equals(moduleName?.Trim(), AlwaysViewModuleName, StringComparison.OrdinalIgnoreCase);

    public static bool HasAny(ScreenPermissionSaveDto p) =>
        p.IsViewPermission || p.IsCreatePermission || p.IsEditPermission || p.IsDuplicatePermission ||
        p.IsUploadPermission || p.IsDownloadPermission || p.IsViewSensitiveInfo || p.IsAccessSensitiveDoc ||
        p.IsApproveReject;

    public static ScreenPermissionSaveDto Full(long screenId) =>
        new(screenId, true, true, true, true, true, true, true, true, true);

    public static ScreenPermissionSaveDto None(long screenId) =>
        new(screenId, false, false, false, false, false, false, false, false, false);

    // Keeps only what `limit` also grants. A screen with no limit row allows nothing.
    public static ScreenPermissionSaveDto Clamp(ScreenPermissionSaveDto p, ScreenPermissionSaveDto? limit)
    {
        if (limit is null) return None(p.ScreenId);
        return new ScreenPermissionSaveDto(
            p.ScreenId,
            p.IsViewPermission && limit.IsViewPermission,
            p.IsCreatePermission && limit.IsCreatePermission,
            p.IsEditPermission && limit.IsEditPermission,
            p.IsDuplicatePermission && limit.IsDuplicatePermission,
            p.IsUploadPermission && limit.IsUploadPermission,
            p.IsDownloadPermission && limit.IsDownloadPermission,
            p.IsViewSensitiveInfo && limit.IsViewSensitiveInfo,
            p.IsAccessSensitiveDoc && limit.IsAccessSensitiveDoc,
            p.IsApproveReject && limit.IsApproveReject);
    }

    // `limits` null = client not configured = no limit; rows are returned unchanged.
    public static List<ScreenPermissionSaveDto> ClampAll(
        IEnumerable<ScreenPermissionSaveDto> permissions,
        IReadOnlyDictionary<long, ScreenPermissionSaveDto>? limits)
        => limits is null
            ? permissions.ToList()
            : permissions.Select(p => Clamp(p, limits.GetValueOrDefault(p.ScreenId))).ToList();

    // Permission keys (camelCase, as the frontend PermissionMatrix names them) the limit allows.
    public static List<string> AllowedKeys(ScreenPermissionSaveDto? limit)
    {
        var keys = new List<string>();
        if (limit is null) return keys;
        if (limit.IsViewPermission) keys.Add("isViewPermission");
        if (limit.IsCreatePermission) keys.Add("isCreatePermission");
        if (limit.IsEditPermission) keys.Add("isEditPermission");
        if (limit.IsDuplicatePermission) keys.Add("isDuplicatePermission");
        if (limit.IsUploadPermission) keys.Add("isUploadPermission");
        if (limit.IsDownloadPermission) keys.Add("isDownloadPermission");
        if (limit.IsViewSensitiveInfo) keys.Add("isViewSensitiveInfo");
        if (limit.IsAccessSensitiveDoc) keys.Add("isAccessSensitiveDoc");
        if (limit.IsApproveReject) keys.Add("isApproveReject");
        return keys;
    }
}
