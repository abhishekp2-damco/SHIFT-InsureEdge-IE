// SOTP-146: Client Rights are the upper limit for everything the client's users can be granted:
// User Groups, User Rights (User Management), Distribution "Assigned Rights", and the effective
// permissions resolved on every request.
//   - A client that has never saved Client Rights (no screen_permissions rows with group_id NULL)
//     has no limit.
//   - Once saved, a permission on a screen is allowed only if the client holds it too.
//   - Screens that Client Rights do not list are outside the limit (always fully allowed): the
//     "Client Management" module, which Shift keeps out of Client Rights so the client can never
//     lock itself out of this screen, and hidden (not visible) screens. Saving stores the
//     Client Management screens as fully granted, so a saved configuration always has rows and
//     "has rows" reliably means "configured".
//   - View on "User Management" and "User Groups Management" is always part of Client Rights
//     (shown checked and disabled), so the client can always reach its users and groups.
using InsureEdge.Application.DTOs.Group;

namespace InsureEdge.Application.Services;

public static class ClientRightsLimit
{
    public const string ExemptModuleName = "Client Management";

    public static bool IsExemptModule(string? moduleName) =>
        string.Equals(moduleName?.Trim(), ExemptModuleName, StringComparison.OrdinalIgnoreCase);

    public static readonly string[] AlwaysViewModuleNames = ["User Management", "User Groups Management"];

    public static bool IsAlwaysViewModule(string? moduleName) =>
        AlwaysViewModuleNames.Any(m => string.Equals(moduleName?.Trim(), m, StringComparison.OrdinalIgnoreCase));

    /// <summary>A screen Client Rights do not list: hidden, or in the Client Management module.</summary>
    public static bool IsExemptScreen(bool isVisible, string? moduleName) => !isVisible || IsExemptModule(moduleName);

    public static bool HasAny(ScreenPermissionSaveDto p) =>
        p.IsViewPermission || p.IsCreatePermission || p.IsEditPermission || p.IsDuplicatePermission ||
        p.IsUploadPermission || p.IsDownloadPermission || p.IsViewSensitiveInfo || p.IsAccessSensitiveDoc ||
        p.IsApproveReject;

    public static ScreenPermissionSaveDto Full(long screenId) =>
        new(screenId, true, true, true, true, true, true, true, true, true);

    public static ScreenPermissionSaveDto None(long screenId) =>
        new(screenId, false, false, false, false, false, false, false, false, false);

    // Builds the limit from the stored rights: exempt screens are fully allowed.
    // View on the always-view screens is added too (also for rights saved before that rule).
    public static Dictionary<long, ScreenPermissionSaveDto> BuildLimit(
        IEnumerable<ScreenPermissionSaveDto> rights, IEnumerable<long> exemptScreenIds,
        IEnumerable<long>? alwaysViewScreenIds = null)
    {
        var limit = rights.ToDictionary(r => r.ScreenId);
        foreach (var id in alwaysViewScreenIds ?? [])
            limit[id] = (limit.GetValueOrDefault(id) ?? None(id)) with { IsViewPermission = true };
        foreach (var id in exemptScreenIds) limit[id] = Full(id);
        return limit;
    }

    public static bool IsFull(ScreenPermissionSaveDto p) =>
        p.IsViewPermission && p.IsCreatePermission && p.IsEditPermission && p.IsDuplicatePermission &&
        p.IsUploadPermission && p.IsDownloadPermission && p.IsViewSensitiveInfo && p.IsAccessSensitiveDoc &&
        p.IsApproveReject;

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
