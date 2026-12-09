// AI_GENERATED | HUMAN_VALIDATION_REQUIRED
// ADR-003: Request-time permission resolution across ScreenPermissions+GroupUser+Group(Active only).
// DBT-SEC-002 Corrective: All 9 permission types enforced server-side on every protected request.
// BR-013: Inactive groups do NOT contribute permissions.
// SOTP-146: the result is capped by the client's Client Rights (ClientRightsLimit), so menus,
// buttons and [Permission] checks never allow more than the client holds.
using InsureEdge.Application.DTOs.Group;
using InsureEdge.Application.Interfaces;
using InsureEdge.Application.Services;
using InsureEdge.Domain.Entities;
using InsureEdge.Domain.Enums;
using InsureEdge.Infrastructure.Data;
using InsureEdge.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;

namespace InsureEdge.Infrastructure.Identity;

public class PermissionResolver : IPermissionResolver
{
    private readonly InsureEdgeDbContext _db;
    private readonly ICurrentTenantService _tenant;
    // Client Rights limit per client, loaded once per request (scoped service). null value = no limit.
    private readonly Dictionary<long, (Dictionary<long, ScreenPermissionSaveDto>? Limit, Dictionary<string, long> ScreenIds)> _clientLimits = new();

    public PermissionResolver(InsureEdgeDbContext db, ICurrentTenantService tenant)
    {
        _db = db;
        _tenant = tenant;
    }

    // SQL Server: the PostgreSQL schema seeded extra hidden screens (db/010) that the OutSystems screen
    // catalogue does not have. Controllers still check them, so resolve them as the catalogue screen they
    // stood for (same mapping as database/mssql-app/006 uses for the Producers group grant).
    private static readonly Dictionary<string, string> LegacyScreenAliases = new(StringComparer.OrdinalIgnoreCase)
    {
        ["NBQUOTESSCREEN"] = "NEWBUSINESSINDIVIDUAL",
        ["RENEWALSSCREEN"] = "RENEWALINDIVIDUAL",
    };

    public static string MapScreenCode(string screenCode)
        => LegacyScreenAliases.TryGetValue(screenCode, out var mapped) ? mapped : screenCode;

    public async Task<EffectivePermissions> ResolveAsync(long userId, long clientId, string screenCode)
    {
        screenCode = MapScreenCode(screenCode);
        return await LimitToClientRightsAsync(clientId, screenCode, await ResolveGrantsAsync(userId, clientId, screenCode));
    }

    private async Task<EffectivePermissions> LimitToClientRightsAsync(long clientId, string screenCode, EffectivePermissions p)
    {
        if (!p.View && !p.Add && !p.Edit && !p.Duplicate && !p.Upload && !p.Download &&
            !p.SensitiveData && !p.SensitiveDocuments && !p.ApproveReject) return p;

        if (!_clientLimits.TryGetValue(clientId, out var entry))
        {
            var limit = await _db.LoadClientRightsLimitAsync(clientId);
            var screenIds = limit is null
                ? new Dictionary<string, long>()
                : (await _db.AppScreens.Where(s => s.ScreenCode != null).Select(s => new { s.ScreenCode, s.Id }).ToListAsync())
                    .GroupBy(s => s.ScreenCode!, StringComparer.OrdinalIgnoreCase)
                    .ToDictionary(g => g.Key, g => g.First().Id, StringComparer.OrdinalIgnoreCase);
            entry = (limit, screenIds);
            _clientLimits[clientId] = entry;
        }
        if (entry.Limit is null || !entry.ScreenIds.TryGetValue(screenCode, out var screenId)) return p;

        var allowed = ClientRightsLimit.Clamp(
            new ScreenPermissionSaveDto(screenId, p.View, p.Add, p.Edit, p.Duplicate, p.Upload, p.Download,
                p.SensitiveData, p.SensitiveDocuments, p.ApproveReject),
            entry.Limit.GetValueOrDefault(screenId));
        return new EffectivePermissions(
            allowed.IsViewPermission, allowed.IsCreatePermission, allowed.IsEditPermission,
            allowed.IsDuplicatePermission, allowed.IsUploadPermission, allowed.IsDownloadPermission,
            allowed.IsViewSensitiveInfo, allowed.IsAccessSensitiveDoc, allowed.IsApproveReject);
    }

    private async Task<EffectivePermissions> ResolveGrantsAsync(long userId, long clientId, string screenCode)
    {
        // Aggregate OR across all active groups the user belongs to (BR-013)
        var perms = await _db.ScreenPermissions
            .Where(sp =>
                sp.ClientId == clientId &&
                sp.Screen.ScreenCode == screenCode &&
                _db.GroupUsers.Any(gu =>
                    gu.UserId == userId &&
                    gu.GroupId == sp.GroupId &&
                    sp.Group.Status == GroupStatus.Active &&
                    sp.Group.ClientId == clientId))
            .ToListAsync();

        // Producer self-service login: effective permission = the "Producers" group grant
        // (above) OR the producer's own intermediary's "Assigned Rights" grant (db/026 —
        // intermediary_screen_permissions). Only applies to the requesting user's own
        // session (ProducerScope), never resolved for a different userId, so a producer
        // can never inherit another producer's intermediary's rights.
        List<IntermediaryScreenPermission> intermediaryPerms = [];
        if (userId == _tenant.UserId)
        {
            var scope = ProducerScope.FromTenant(_tenant);
            if (scope != null)
                intermediaryPerms = await _db.IntermediaryScreenPermissions
                    .Where(isp =>
                        isp.ClientId == clientId &&
                        isp.IntermediaryId == scope.IntermediaryId &&
                        isp.Screen.ScreenCode == screenCode)
                    .ToListAsync();
        }

        if (!perms.Any() && !intermediaryPerms.Any())
            return new EffectivePermissions(false, false, false, false, false, false, false, false, false);

        return new EffectivePermissions(
            View:               perms.Any(p => p.IsViewPermission)        || intermediaryPerms.Any(p => p.IsViewPermission),
            Add:                perms.Any(p => p.IsCreatePermission)      || intermediaryPerms.Any(p => p.IsCreatePermission),
            Edit:               perms.Any(p => p.IsEditPermission)        || intermediaryPerms.Any(p => p.IsEditPermission),
            Duplicate:          perms.Any(p => p.IsDuplicatePermission)   || intermediaryPerms.Any(p => p.IsDuplicatePermission),
            Upload:             perms.Any(p => p.IsUploadPermission)      || intermediaryPerms.Any(p => p.IsUploadPermission),
            Download:           perms.Any(p => p.IsDownloadPermission)    || intermediaryPerms.Any(p => p.IsDownloadPermission),
            SensitiveData:      perms.Any(p => p.IsViewSensitiveInfo)     || intermediaryPerms.Any(p => p.IsViewSensitiveInfo),
            SensitiveDocuments: perms.Any(p => p.IsAccessSensitiveDoc)    || intermediaryPerms.Any(p => p.IsAccessSensitiveDoc),
            ApproveReject:      perms.Any(p => p.IsApproveReject)         || intermediaryPerms.Any(p => p.IsApproveReject)
        );
    }
}
