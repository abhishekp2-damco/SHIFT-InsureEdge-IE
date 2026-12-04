// SOTP-146: Client Management "Assign Client Rights": a screen-level grant for a client
// (tenant). Same 9 boolean flags as ScreenPermissions (groups). See db/057_client_screen_permissions.sql.
namespace InsureEdge.Domain.Entities;

public class ClientScreenPermission
{
    public long Id { get; set; }
    public long ClientId { get; set; }
    public long ScreenId { get; set; }
    public bool IsViewPermission { get; set; }
    public bool IsCreatePermission { get; set; }
    public bool IsEditPermission { get; set; }
    public bool IsDuplicatePermission { get; set; }
    public bool IsUploadPermission { get; set; }
    public bool IsDownloadPermission { get; set; }
    public bool IsViewSensitiveInfo { get; set; }
    public bool IsAccessSensitiveDoc { get; set; }
    public bool IsApproveReject { get; set; }
    public long? UpdatedBy { get; set; }
    public DateTimeOffset UpdatedOn { get; set; }

    public AppScreen? Screen { get; set; }
}
