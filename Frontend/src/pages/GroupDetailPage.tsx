// US-003/US-004/US-005/US-006/US-007/US-011/US-012: Group detail — view + inline edit (legacy layout)
// Info, Members and Rights each switch to edit mode with their own pencil; the edit forms are the Add Group panels.
// Group Rights always shows ALL screens merged with saved permissions.
import { useState, useMemo, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { SearchClear } from '../components/ui/SearchBits';
import {
  useGroupDetail, useUpdateGroupInfo, useSyncMembers, useSavePermissions,
} from '../hooks/useGroups';
import { authApi } from '../api/auth';
import { groupsApi } from '../api/groups';
import { usePermissions } from '../contexts/PermissionContext';
import type { ScreenPermissionSaveDto, ScreenPermissionDto } from '../types/Group';
import {
  validateGroupInfo, type GroupInfoErrors,
} from '../components/GroupForm/groupValidation';
import { InfoTooltip, GROUP_RIGHTS_TOOLTIP } from '../components/GroupForm/GroupFormParts';
import GroupInformationPanel, { type GroupInfoValues } from '../components/GroupForm/GroupInformationPanel';
import GroupMembersPanel from '../components/GroupForm/GroupMembersPanel';
import PermissionMatrix, { normalizePermissionSave } from '../components/PermissionMatrix/PermissionMatrix';

function PencilIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7.5 18.5 3 20l1.5-4.5z" />
      <path d="m14.5 5.5 3 3" />
    </svg>
  );
}

function EditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="gd-edit" aria-label={label} data-tip="Edit" onClick={onClick}>
      <PencilIcon />
    </button>
  );
}

function SaveCancel({ onCancel, onSave, saving }: { onCancel: () => void; onSave: () => void; saving: boolean }) {
  return (
    <div style={{ display: 'flex', gap: 12 }}>
      <button type="button" className="btn-secondary" onClick={onCancel} disabled={saving} style={{ height: 43, minWidth: 108, fontSize: 15, color: '#0B5AA0' }}>Cancel</button>
      <button type="button" className="btn-primary" onClick={onSave} disabled={saving} style={{ height: 43, minWidth: 108, fontSize: 15 }}>
        {saving ? 'Saving…' : 'Save'}
      </button>
    </div>
  );
}

function ViewField({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <div style={{ gridColumn: full ? '1 / -1' : undefined, borderBottom: '1px solid #e5e7eb', paddingBottom: 6, minHeight: 56 }}>
      <div style={{ fontSize: 13, color: '#4b5563', marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 16, color: '#111827', minHeight: 22 }}>{children}</div>
    </div>
  );
}

export default function GroupDetailPage() {
  const { id } = useParams<{ id: string }>();
  const groupId = Number(id);
  const navigate = useNavigate();
  const perms = usePermissions('USERGROUPPAGE');

  const { data: group, isLoading, isError } = useGroupDetail(groupId);
  const { data: users = [] } = useQuery({ queryKey: ['users'], queryFn: () => authApi.getUsers() });
  const { data: rawScreens = [] } = useQuery({ queryKey: ['screens'], queryFn: () => groupsApi.getScreens() });

  const updateInfo = useUpdateGroupInfo(groupId);
  const syncMembers = useSyncMembers(groupId);
  const savePerms = useSavePermissions(groupId);

  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3000);
  };

  const topRef = useRef<HTMLDivElement>(null);
  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const h = (e: Event) => { const t = e.target as HTMLElement | Document; const y = t instanceof Document ? t.documentElement.scrollTop : (t as HTMLElement).scrollTop; setShowTop(y > 300); };
    document.addEventListener('scroll', h, true);
    return () => document.removeEventListener('scroll', h, true);
  }, []);

  // ── Group information ──
  const [editInfo, setEditInfo] = useState(false);
  const [info, setInfo] = useState<GroupInfoValues>({ groupName: '', groupLeader: 0, groupEmailId: '', groupDesc: '', status: 'Active' });
  const [infoErrors, setInfoErrors] = useState<GroupInfoErrors>({});
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => {
    if (submitted) setInfoErrors(validateGroupInfo(info));
  }, [submitted, info]);

  const startEditInfo = () => {
    if (!group) return;
    setInfo({
      groupName: group.groupName, groupLeader: group.groupLeader ?? 0, groupEmailId: group.groupEmailId ?? '',
      groupDesc: group.groupDesc ?? '', status: group.status as 'Active' | 'Inactive',
    });
    setInfoErrors({}); setSubmitted(false); setEditInfo(true);
  };
  const saveInfo = async () => {
    setSubmitted(true);
    const e = validateGroupInfo(info);
    setInfoErrors(e);
    if (Object.keys(e).length) return;
    try {
      await updateInfo.mutateAsync({
        groupName: info.groupName.trim(), groupLeader: info.groupLeader, groupEmailId: info.groupEmailId.trim(),
        groupDesc: info.groupDesc.trim(), status: info.status,
      });
      setEditInfo(false);
      showToast('Group information updated.');
    } catch { showToast('Save failed.', false); }
  };

  // ── Members ──
  const [editMembers, setEditMembers] = useState(false);
  const [memberDraft, setMemberDraft] = useState<number[]>([]);
  const savedMemberIds = useMemo(() => (group?.members ?? []).map(m => m.userId), [group]);
  // Users that are members but missing from the selectable list still need a tile.
  const memberUsers = useMemo(() => {
    const byId = new Map(users.map(u => [u.id, u]));
    for (const m of group?.members ?? []) {
      if (!byId.has(m.userId)) {
        byId.set(m.userId, {
          id: m.userId, fullName: m.fullName, email: m.email,
          initials: m.fullName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase(),
        });
      }
    }
    return Array.from(byId.values());
  }, [users, group]);
  const saveMembers = async () => {
    try {
      await syncMembers.mutateAsync(memberDraft);
      setEditMembers(false);
      showToast('Members updated.');
    } catch { showToast('Save failed.', false); }
  };

  // ── Rights ──
  const [editRights, setEditRights] = useState(false);
  const [rightsSearch, setRightsSearch] = useState('');
  const [rightsDraft, setRightsDraft] = useState<ScreenPermissionSaveDto[]>([]);
  const [rightsRun, setRightsRun] = useState(0);

  const mergedPermissions = useMemo<ScreenPermissionDto[]>(() => {
    const savedMap = new Map((group?.permissions ?? []).map(p => [p.screenId, p]));
    // SOTP-146: clientAllowed comes from the screen list, so saved rows carry the client limit too.
    return rawScreens.map(s => { const saved = savedMap.get(s.screenId); return saved ? { ...saved, clientAllowed: s.clientAllowed } : {
      screenId: s.screenId, screenCode: s.screenCode, screenName: s.screenName,
      moduleId: s.moduleId, moduleName: s.moduleName, clientAllowed: s.clientAllowed,
      isViewPermission: false, isCreatePermission: false, isEditPermission: false,
      isDuplicatePermission: false, isUploadPermission: false, isDownloadPermission: false,
      isViewSensitiveInfo: false, isAccessSensitiveDoc: false, isApproveReject: false,
    }; });
  }, [rawScreens, group]);

  const startEditRights = () => {
    setRightsDraft(mergedPermissions.map(p => normalizePermissionSave(p)));
    setRightsRun(r => r + 1);
    setEditRights(true);
  };
  const saveRights = async () => {
    try {
      // Only save rows where at least one permission is true (skip all-false rows)
      const nonEmpty = rightsDraft.filter(r => Object.entries(r).some(([k, v]) => k !== 'screenId' && v === true));
      await savePerms.mutateAsync(nonEmpty);
      setEditRights(false);
      showToast('Permissions updated.');
    } catch { showToast('Save failed.', false); }
  };

  if (isLoading) return <div style={{ padding: 32, display: 'flex', alignItems: 'center', gap: 12 }}><span className="spinner" /> Loading…</div>;
  if (isError || !group) return <div style={{ padding: 32, color: '#dc2626' }}>Group not found.</div>;

  const leaderUser = users.find(u => u.id === group.groupLeader);
  const leaderName = leaderUser?.fullName ?? group.groupLeaderName ?? '';
  const leaderInitials = leaderName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div ref={topRef} className="vu-page" style={{ display: 'flex', flexDirection: 'column', minHeight: '100%', background: '#fff' }}>
      <div style={{ padding: '16px 20px 12px' }}>
        <div style={{ fontSize: 22, fontWeight: 700, color: '#111827', lineHeight: 1.2 }}>{group.groupName}</div>
        <div style={{ fontSize: 13, color: '#111827', marginTop: 5 }}>
          <span style={{ cursor: 'pointer' }} onClick={() => navigate('/groups')}>User Group Management</span>
          {' / '}<span style={{ color: '#6b7280' }}>View Group</span>
        </div>
      </div>

      {toast && (
        <div style={{
          position: 'fixed', bottom: 24, right: 24, zIndex: 9999,
          background: toast.ok ? '#dcfce7' : '#fee2e2', color: toast.ok ? '#16a34a' : '#dc2626',
          padding: '12px 20px', borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.12)', fontSize: 14, fontWeight: 500,
        }}>
          {toast.msg}
        </div>
      )}

      <div style={{ flex: 1, padding: 16 }}>
        <div style={{
          display: 'grid', gridTemplateColumns: '2fr 3fr', background: '#fff',
          border: '1px solid #e5e7eb', borderRadius: 6, marginBottom: 16,
          boxShadow: '0 1px 3px rgba(15,23,42,0.06)', alignItems: 'stretch',
        }}>
          <div style={{ borderRight: '1px solid #e5e7eb', minWidth: 0 }}>
            {editInfo ? (
              <GroupInformationPanel
                values={info}
                onChange={(field, value) => setInfo(prev => ({ ...prev, [field]: value }))}
                errors={infoErrors}
                users={users}
                groupCode={group.groupCode}
                showStatus
                headerActions={<SaveCancel onCancel={() => setEditInfo(false)} onSave={saveInfo} saving={updateInfo.isPending} />}
              />
            ) : (
              <div>
                <div style={{ padding: '18px 20px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 62 }}>
                  <span style={{ fontSize: 19, fontWeight: 700, color: '#111827' }}>User Group Information</span>
                  {perms.edit && <EditButton label="Edit group information" onClick={startEditInfo} />}
                </div>
                <div style={{ padding: '14px 20px 24px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px 20px' }}>
                  <ViewField label="Group ID">{group.groupCode}</ViewField>
                  <ViewField label="Status">{group.status}</ViewField>
                  <ViewField label="Group Name" full>{group.groupName}</ViewField>
                  <ViewField label="Group Email ID">{group.groupEmailId || '-'}</ViewField>
                  <ViewField label="Group Leader">
                    {leaderName ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                        <span aria-hidden="true" className="gm-avatar" style={{ width: 36, height: 36, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>{leaderInitials}</span>
                        {leaderName}
                      </span>
                    ) : '-'}
                  </ViewField>
                  <ViewField label="Group Description" full>{group.groupDesc || '-'}</ViewField>
                </div>
              </div>
            )}
          </div>

          <GroupMembersPanel
            selectedIds={editMembers ? memberDraft : savedMemberIds}
            users={memberUsers}
            onChange={setMemberDraft}
            readOnly={!editMembers}
            removable={editMembers}
            headerActions={editMembers
              ? <SaveCancel onCancel={() => setEditMembers(false)} onSave={saveMembers} saving={syncMembers.isPending} />
              : (perms.edit ? <EditButton label="Edit group members" onClick={() => { setMemberDraft(savedMemberIds); setEditMembers(true); }} /> : null)}
          />
        </div>

        {/* Group Rights */}
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 6, boxShadow: '0 1px 3px rgba(15,23,42,0.06)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', padding: '18px 20px 12px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 19, fontWeight: 700, color: '#111827' }}>Group Rights</span>
                <InfoTooltip text={GROUP_RIGHTS_TOOLTIP} />
              </div>
              <div style={{ fontSize: 14, color: '#111827', marginTop: 4 }}>
                You can grant access to the system module and their sub-module for the user group
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginLeft: 'auto' }}>
              <div style={{ position: 'relative', width: 450, maxWidth: '100%' }}>
                <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#4b5563', display: 'flex' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ display: 'block' }} aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
                </span>
                <input type="search" className="has-clear" value={rightsSearch} onChange={e => setRightsSearch(e.target.value)}
                  placeholder="Enter module or feature name" aria-label="Search modules or features"
                  style={{ width: '100%', height: 43, padding: '0 12px 0 36px', fontSize: 15, boxSizing: 'border-box', border: '1px solid #9aa3ad', borderRadius: 4, background: '#fff', outline: 'none' }} />
                <SearchClear value={rightsSearch} onClear={() => setRightsSearch('')} />
              </div>
              {editRights
                ? <SaveCancel onCancel={() => setEditRights(false)} onSave={saveRights} saving={savePerms.isPending} />
                : (perms.edit && <EditButton label="Edit group rights" onClick={startEditRights} />)}
            </div>
          </div>
          <div style={{ padding: '6px 20px 22px' }}>
            <PermissionMatrix
              key={`rights-${rightsRun}-${editRights ? 'e' : 'v'}-${mergedPermissions.length}-${group.permissions.length}`}
              permissions={mergedPermissions}
              viewMode={!editRights}
              readOnly={!editRights}
              onChange={setRightsDraft}
              searchQuery={rightsSearch}
            />
          </div>
        </div>
      </div>

      {showTop && (
        <button type="button" className="vu-top" onClick={() => topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })} aria-label="Back to top">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 11 6-6 6 6M6 18l6-6 6 6" /></svg>
          <span>Top</span>
        </button>
      )}

      <div style={{ background: '#fff', borderTop: '1px solid #e5e7eb', padding: '12px 20px', display: 'flex', justifyContent: 'flex-end', position: 'sticky', bottom: 0, zIndex: 5 }}>
        <button className="btn-secondary" onClick={() => navigate('/groups')} style={{ fontSize: 15, height: 43, minWidth: 170, color: '#0B5AA0' }}>Back</button>
      </div>
    </div>
  );
}
