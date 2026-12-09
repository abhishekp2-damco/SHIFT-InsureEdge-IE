// US-003/US-004/US-005/US-006/US-007/US-011/US-012: Group detail — view + inline edit
// All three sections (Info, Members, Rights) are inline-editable; no popups.
// Group Rights always shows ALL screens merged with saved permissions.
import { useState, useMemo, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { NoMatchFound, SearchClear } from '../components/ui/SearchBits';
import {
  useGroupDetail, useUpdateGroupInfo, useSyncMembers, useSavePermissions,
} from '../hooks/useGroups';
import { authApi } from '../api/auth';
import { groupsApi } from '../api/groups';
import { usePermissions } from '../contexts/PermissionContext';
import type { ScreenPermissionSaveDto, ScreenPermissionDto, UpdateGroupInfoRequest } from '../types/Group';
import type { UserSelectDto } from '../types/User';
import {
  validateGroupInfo, isAllowedGroupNameInput, sanitizeGroupNameInput, type GroupInfoErrors, GROUP_NAME_MAX, GROUP_EMAIL_MAX, GROUP_DESC_MAX,
} from '../components/GroupForm/groupValidation';
import { InfoTooltip, GROUP_RIGHTS_TOOLTIP } from '../components/GroupForm/GroupFormParts';
import {
  PERMISSION_COLS,
  PERMISSION_KEYS,
  Toggle,
  comparePermissionModules,
  isPermissionApplicable,
  permissionUnavailableTitle,
  normalizePermissionSave,
  permissionSectionLabel,
  type PermissionKey,
} from '../components/PermissionMatrix/PermissionMatrix';

type AnyMutation<TVar> = { mutateAsync: (vars: TVar) => Promise<unknown>; isPending: boolean };

// ─── Icons ────────────────────────────────────────────────────────────────────
function PencilIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </svg>
  );
}

function PermissionStatusIcon({ granted }: { granted: boolean }) {
  if (!granted) return <span aria-label="Not granted" style={{ color: '#d1d5db', fontSize: 15 }}>—</span>;
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" role="img" aria-label="Granted">
      <circle cx="8" cy="8" r="7" fill="#00875a" />
      <path d="m4.7 8.1 2.1 2.1 4.5-4.6" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ─── Shared helpers ───────────────────────────────────────────────────────────
function InfoLabel({ label }: { label: string }) {
  return <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 3, fontWeight: 500 }}>{label}</div>;
}

function Initials({ name, size = 32 }: { name: string; size?: number }) {
  const ini = name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || '?';
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: size, height: size, borderRadius: '50%',
      background: '#dbeafe', color: '#1d4ed8',
      fontSize: size * 0.38, fontWeight: 700, flexShrink: 0,
    }}>{ini}</span>
  );
}

function SectionActions({ onCancel, onSave, saving }: { onCancel: () => void; onSave: () => void; saving: boolean }) {
  return (
    <div style={{ display: 'flex', gap: 8, marginTop: 16, justifyContent: 'flex-end' }}>
      <button className="btn-secondary" onClick={onCancel} disabled={saving} style={{ fontSize: 13 }}>Cancel</button>
      <button className="btn-primary" onClick={onSave} disabled={saving} style={{ fontSize: 13 }}>
        {saving ? 'Saving…' : 'Save Changes'}
      </button>
    </div>
  );
}

// ─── User Group Information panel ─────────────────────────────────────────────
function InfoPanel({
  group, users, canEdit,
  onSaved,
  updateInfo,
}: {
  group: { groupCode: string; groupName: string; groupEmailId: string | null; groupLeader: number | null; groupLeaderName: string | null; groupDesc: string | null; status: string; isDepartment: boolean };
  users: UserSelectDto[];
  canEdit: boolean;
  onSaved: (msg: string) => void;
  updateInfo: AnyMutation<UpdateGroupInfoRequest>;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(group.groupName);
  const [leader, setLeader] = useState<number>(group.groupLeader ?? 0);
  const [email, setEmail] = useState(group.groupEmailId ?? '');
  const [desc, setDesc] = useState(group.groupDesc ?? '');
  const [status, setStatus] = useState<'Active' | 'Inactive'>(group.status as 'Active' | 'Inactive');
  const [errs, setErrs] = useState<GroupInfoErrors>({});
  const [submitted, setSubmitted] = useState(false);

  // QA UGM-16: once Save has been tried, re-check on every change so errors clear as soon as valid.
  useEffect(() => {
    if (submitted) setErrs(validateGroupInfo({ groupName: name, groupLeader: leader, groupEmailId: email, groupDesc: desc }));
  }, [submitted, name, leader, email, desc]);

  const startEdit = () => {
    setName(group.groupName); setLeader(group.groupLeader ?? 0);
    setEmail(group.groupEmailId ?? ''); setDesc(group.groupDesc ?? '');
    setStatus(group.status as 'Active' | 'Inactive'); setErrs({}); setSubmitted(false);
    setEditing(true);
  };
  const cancel = () => setEditing(false);

  const save = async () => {
    setSubmitted(true);
    const e = validateGroupInfo({ groupName: name, groupLeader: leader, groupEmailId: email, groupDesc: desc });
    setErrs(e);
    if (Object.keys(e).length) return;
    try {
      await updateInfo.mutateAsync({ groupName: name.trim(), groupLeader: leader, groupEmailId: email.trim(), groupDesc: desc.trim(), status });
      setEditing(false);
      onSaved('Group information updated.');
    } catch { onSaved('Save failed.'); }
  };

  const leaderUser = users.find(u => u.id === group.groupLeader);

  return (
    <div style={{
      background: '#fff', borderRadius: 8, padding: 24,
      boxShadow: '0 1px 4px rgba(0,0,0,0.07)',
      border: `1px solid ${editing ? '#bfdbfe' : '#e5e7eb'}`,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <span style={{ fontSize: 15, fontWeight: 700, color: '#111827' }}>User Group Information</span>
        {canEdit && !editing && (
          <button onClick={startEdit} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280', padding: 4 }}>
            <PencilIcon />
          </button>
        )}
      </div>

      {!editing ? (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 24px' }}>
            <div style={{ marginBottom: 18 }}>
              <InfoLabel label="Group ID" />
              <div style={{ fontSize: 14, color: '#111827' }}>{group.groupCode}</div>
            </div>
            <div style={{ marginBottom: 18 }}>
              <InfoLabel label="Status" />
              <span className={`badge badge-${group.status.toLowerCase()}`}>• {group.status}</span>
            </div>
            <div style={{ marginBottom: 18, gridColumn: '1 / -1' }}>
              <InfoLabel label="Group Name" />
              <div style={{ fontSize: 14, color: '#111827' }}>{group.groupName}</div>
            </div>
          </div>
          <div style={{ marginBottom: 18 }}>
            <InfoLabel label="Group Email ID" />
            <div style={{ fontSize: 14, color: '#111827' }}>{group.groupEmailId || '-'}</div>
          </div>
          <div style={{ marginBottom: 18 }}>
            <InfoLabel label="Group Leader" />
            {leaderUser || group.groupLeaderName ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
                <Initials name={leaderUser?.fullName ?? group.groupLeaderName ?? ''} size={26} />
                <span style={{ fontSize: 14, color: '#111827' }}>{leaderUser?.fullName ?? group.groupLeaderName}</span>
              </div>
            ) : <div style={{ fontSize: 14, color: '#9ca3af' }}>-</div>}
          </div>
          <div>
            <InfoLabel label="Group Description" />
            <div style={{ fontSize: 14, color: '#111827' }}>{group.groupDesc || '-'}</div>
          </div>
        </>
      ) : (
        <>
          <div className="form-group">
            <label>Group Name <span style={{ color: '#dc2626' }}>*</span></label>
            <input
              value={name}
              onBeforeInput={event => {
                const inserted = (event.nativeEvent as InputEvent).data;
                if (inserted && !isAllowedGroupNameInput(inserted)) event.preventDefault();
              }}
              onKeyDown={event => {
                if (event.key.length === 1 && !isAllowedGroupNameInput(event.key)) event.preventDefault();
              }}
              onChange={e => setName(sanitizeGroupNameInput(e.target.value))}
              maxLength={GROUP_NAME_MAX}
              pattern={"[A-Za-z0-9 &.'/-]+"}
              title="Use only letters, numbers, spaces, and - & . ' /"
              className={errs.groupName ? 'error' : ''}
            />
            {errs.groupName && <div className="error-msg">{errs.groupName}</div>}
          </div>
          <div className="form-group">
            <label>Group Leader <span style={{ color: '#dc2626' }}>*</span></label>
            <select value={leader || ''} onChange={e => setLeader(Number(e.target.value))} className={errs.groupLeader ? 'error' : ''}>
              <option value="">— Select Leader —</option>
              {users.map(u => <option key={u.id} value={u.id}>{u.fullName}</option>)}
            </select>
            {errs.groupLeader && <div className="error-msg">{errs.groupLeader}</div>}
          </div>
          <div className="form-group">
            <label>Group Email ID</label>
            <input value={email} onChange={e => setEmail(e.target.value)} placeholder="group@example.com" maxLength={GROUP_EMAIL_MAX} className={errs.groupEmailId ? 'error' : ''} />
            {errs.groupEmailId && <div className="error-msg">{errs.groupEmailId}</div>}
          </div>
          <div className="form-group">
            <label>Group Description</label>
            <textarea value={desc} onChange={e => setDesc(e.target.value)} rows={3} maxLength={GROUP_DESC_MAX} className={errs.groupDesc ? 'error' : ''} style={{ resize: 'vertical' }} />
            {errs.groupDesc && <div className="error-msg">{errs.groupDesc}</div>}
          </div>
          <div className="form-group">
            <label>Status</label>
            <select value={status} onChange={e => setStatus(e.target.value as 'Active' | 'Inactive')}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <SectionActions onCancel={cancel} onSave={save} saving={updateInfo.isPending} />
        </>
      )}
    </div>
  );
}

// ─── Group Members panel ──────────────────────────────────────────────────────
function MembersPanel({
  memberIds, memberDetails, users, canEdit, onSaved, syncMembers,
}: {
  memberIds: number[];
  memberDetails: { userId: number; fullName: string; email: string }[];
  users: UserSelectDto[];
  canEdit: boolean;
  onSaved: (msg: string) => void;
  syncMembers: AnyMutation<number[]>;
}) {
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<number[]>(memberIds);
  const [search, setSearch] = useState('');

  const startEdit = () => { setSelected(memberIds); setSearch(''); setEditing(true); };
  const cancel = () => setEditing(false);
  const save = async () => {
    try {
      await syncMembers.mutateAsync(selected);
      setEditing(false);
      onSaved('Members updated.');
    } catch { onSaved('Save failed.'); }
  };

  const toggle = (id: number) =>
    setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

  const [adding, setAdding] = useState(false);
  const [addSearch, setAddSearch] = useState('');

  // Tile source: in edit mode follow the draft selection, in view mode the saved members.
  const detailById = useMemo(() => {
    const m = new Map<number, { userId: number; fullName: string; email: string }>();
    memberDetails.forEach(d => m.set(d.userId, d));
    users.forEach(u => m.set(u.id, { userId: u.id, fullName: u.fullName, email: u.email }));
    return m;
  }, [memberDetails, users]);
  const tileMembers = (editing ? selected : memberIds)
    .map(id => detailById.get(id))
    .filter((m): m is { userId: number; fullName: string; email: string } => !!m)
    .filter(m => !search || m.fullName.toLowerCase().includes(search.toLowerCase()) || m.email.toLowerCase().includes(search.toLowerCase()));
  const addableUsers = filteredAddable(users, selected, addSearch);

  return (
    <div style={{
      background: '#fff', borderRadius: 8, padding: 24,
      boxShadow: '0 1px 4px rgba(0,0,0,0.07)',
      border: `1px solid ${editing ? '#bfdbfe' : '#e5e7eb'}`,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <span style={{ fontSize: 15, fontWeight: 700, color: '#111827' }}>
          {(editing ? selected.length : memberIds.length)} Group Member{(editing ? selected.length : memberIds.length) !== 1 ? 's' : ''}
        </span>
        {canEdit && !editing && (
          <button onClick={startEdit} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280', padding: 4 }}>
            <PencilIcon />
          </button>
        )}
        {editing && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn-secondary" onClick={() => { setAdding(false); cancel(); }} disabled={syncMembers.isPending} style={{ fontSize: 13 }}>Cancel</button>
            <button className="btn-primary" onClick={save} disabled={syncMembers.isPending} style={{ fontSize: 13 }}>
              {syncMembers.isPending ? 'Saving…' : 'Save'}
            </button>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: 10, marginBottom: 14, alignItems: 'flex-start' }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <span style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: '#9ca3af', fontSize: 14 }}>⌕</span>
          <input type="search" className="has-clear"
            placeholder="Enter member name you are looking for"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ paddingLeft: 28, fontSize: 13, width: '100%' }}
          />
          <SearchClear value={search} onClear={() => setSearch('')} />
        </div>
        {editing && (
          <div style={{ position: 'relative' }}>
            <button type="button" className="btn-secondary" onClick={() => { setAdding(a => !a); setAddSearch(''); }}
              style={{ fontSize: 13, color: '#0B5AA0', borderColor: '#0B5AA0', whiteSpace: 'nowrap' }}>+ Add User</button>
            {adding && (
              <div style={{ position: 'absolute', right: 0, top: 'calc(100% + 4px)', width: 280, zIndex: 20, background: '#fff', border: '1px solid #d9dde4', borderRadius: 6, boxShadow: '0 4px 14px rgba(0,0,0,.14)' }}>
                <input type="search" autoFocus placeholder="Search users to add…" value={addSearch} onChange={e => setAddSearch(e.target.value)}
                  style={{ fontSize: 13, width: '100%', border: 0, borderBottom: '1px solid #e5e7eb', borderRadius: 0 }} />
                <div style={{ maxHeight: 220, overflowY: 'auto' }}>
                  {addableUsers.length === 0 && <div style={{ padding: 10, fontSize: 12, color: '#9ca3af' }}>{addSearch.trim() ? 'No match found !' : 'No users to add'}</div>}
                  {addableUsers.map(u => (
                    <div key={u.id} onClick={() => setSelected(prev => prev.includes(u.id) ? prev : [...prev, u.id])}
                      style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', cursor: 'pointer', borderBottom: '1px solid #f3f4f6' }}>
                      <Initials name={u.fullName} size={26} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13, color: '#111827', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.fullName}</div>
                        <div style={{ fontSize: 11, color: '#6b7280', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.email}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {tileMembers.length === 0 ? (
        search.trim() && (editing ? selected.length : memberIds.length) > 0
          ? <NoMatchFound />
          : <div style={{ color: '#9ca3af', fontSize: 13, padding: '8px 0', textAlign: 'center' }}>No Data Available</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
          {tileMembers.map(m => (
            <div key={m.userId} className="member-tile" style={{
              display: 'flex', alignItems: 'center', gap: 10, minWidth: 0,
              padding: '10px 12px', borderRadius: 4,
            }}>
              <Initials name={m.fullName} size={34} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div title={m.fullName} style={{ fontSize: 13, fontWeight: 500, color: '#111827', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.fullName}</div>
                <div title={m.email} style={{ fontSize: 11, color: '#6b7280', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.email}</div>
              </div>
              {editing && (
                <button type="button" className="member-remove" aria-label={`Remove ${m.fullName}`} data-tip="Remove user from this group" onClick={() => toggle(m.userId)}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5" /><path d="M8.5 8.5l7 7M15.5 8.5l-7 7" /></svg>
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function filteredAddable(users: UserSelectDto[], selected: number[], q: string) {
  const s = q.trim().toLowerCase();
  return users.filter(u => !selected.includes(u.id) && (!s || u.fullName.toLowerCase().includes(s) || u.email.toLowerCase().includes(s)));
}

// ─── Group Rights panel ───────────────────────────────────────────────────────
function buildPermission(
  screen: ScreenPermissionDto,
  enabled: (key: PermissionKey) => boolean,
): ScreenPermissionSaveDto {
  const permission = { screenId: screen.screenId } as ScreenPermissionSaveDto;
  for (const key of PERMISSION_KEYS) permission[key] = enabled(key);
  return permission;
}

const makeReadOnly = (screen: ScreenPermissionDto) =>
  buildPermission(screen, key => key === 'isViewPermission' && isPermissionApplicable(screen, key));
const makeAllAccess = (screen: ScreenPermissionDto) =>
  buildPermission(screen, key => isPermissionApplicable(screen, key));
const makeNoAccess = (screen: ScreenPermissionDto) => buildPermission(screen, () => false);

function GroupRightsPanel({
  allScreens, savedPermissions, editing, canEdit,
  onStartEdit, onSave, onCancel, saving,
}: {
  allScreens: ScreenPermissionDto[];           // full list from /api/groups/screens
  savedPermissions: ScreenPermissionDto[];     // what's saved for this group
  editing: boolean;
  canEdit: boolean;
  onStartEdit: () => void;
  onSave: (p: ScreenPermissionSaveDto[]) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [openMods, setOpenMods] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');

  // Merge: start from allScreens, overlay saved permissions
  const mergedPermissions = useMemo<ScreenPermissionDto[]>(() => {
    const savedMap = new Map(savedPermissions.map(p => [p.screenId, p]));
    // SOTP-146: clientAllowed comes from the screen list, so saved rows carry the client limit too.
    return allScreens.map(s => {
      const saved = savedMap.get(s.screenId);
      return saved
        ? { ...saved, clientAllowed: s.clientAllowed }
        : { ...s, isViewPermission: false, isCreatePermission: false, isEditPermission: false, isDuplicatePermission: false, isUploadPermission: false, isDownloadPermission: false, isViewSensitiveInfo: false, isAccessSensitiveDoc: false, isApproveReject: false };
    });
  }, [allScreens, savedPermissions]);

  const [draft, setDraft] = useState<Record<number, ScreenPermissionSaveDto>>(() => {
    const m: Record<number, ScreenPermissionSaveDto> = {};
    for (const p of mergedPermissions) m[p.screenId] = normalizePermissionSave(p);
    return m;
  });

  // Sync draft when base data changes
  const mergedKey = mergedPermissions.map(p => `${p.screenId}:${p.isViewPermission}`).join(',');
  const [lastKey, setLastKey] = useState(mergedKey);
  if (mergedKey !== lastKey && !editing) {
    const m: Record<number, ScreenPermissionSaveDto> = {};
    for (const p of mergedPermissions) m[p.screenId] = normalizePermissionSave(p);
    setDraft(m);
    setLastKey(mergedKey);
  }

  const startEdit = () => {
    // Reset draft to current merged state
    const m: Record<number, ScreenPermissionSaveDto> = {};
    for (const p of mergedPermissions) m[p.screenId] = normalizePermissionSave(p);
    setDraft(m);
    onStartEdit();
  };

  const hasAnyPerm = (p: ScreenPermissionDto) =>
    PERMISSION_KEYS.some(key => isPermissionApplicable(p, key) && Boolean(p[key]));

  const filtered = useMemo(() => {
    // In view mode only show screens where at least one permission is granted
    const base = editing ? mergedPermissions : mergedPermissions.filter(hasAnyPerm);
    if (!search.trim()) return base;
    const q = search.toLowerCase();
    return base.filter(p => p.screenName.toLowerCase().includes(q) || p.moduleName.toLowerCase().includes(q));
  }, [mergedPermissions, search, editing]);

  const modules = useMemo(() => {
    const m = new Map<string, ScreenPermissionDto[]>();
    for (const p of filtered) {
      if (!m.has(p.moduleName)) m.set(p.moduleName, []);
      m.get(p.moduleName)!.push(p);
    }
    return new Map(Array.from(m.entries()).sort(([left], [right]) =>
      comparePermissionModules(left, right)));
  }, [filtered]);

  const update = (screen: ScreenPermissionDto, key: PermissionKey, val: boolean) => {
    if (!isPermissionApplicable(screen, key)) return;
    setDraft(d => ({
      ...d,
      [screen.screenId]: { ...d[screen.screenId], [key]: val },
    }));
  };

  const applyToModule = (
    screens: ScreenPermissionDto[],
    builder: (screen: ScreenPermissionDto) => ScreenPermissionSaveDto,
  ) => setDraft(d => {
    const next = { ...d };
    for (const screen of screens) next[screen.screenId] = builder(screen);
    return next;
  });

  const moduleMatches = (screens: ScreenPermissionDto[], builder: (screen: ScreenPermissionDto) => ScreenPermissionSaveDto) =>
    screens.length > 0 && screens.every(screen => {
      const expected = builder(screen);
      return PERMISSION_KEYS.every(key => Boolean(draft[screen.screenId]?.[key]) === expected[key]);
    });

  return (
    <div style={{
      background: '#fff', borderRadius: 6, padding: 24,
      boxShadow: '0 1px 4px rgba(0,0,0,0.07)',
      border: '1px solid #d9dde4',
    }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, marginBottom: 16, flexWrap: 'wrap' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 15, fontWeight: 700, color: '#111827' }}>Group Rights</span>
            <InfoTooltip text={GROUP_RIGHTS_TOOLTIP} />
          </div>
          <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>
            You can grant access to the system module and their sub-module for the user group
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginLeft: 'auto', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <div style={{ position: 'relative', width: 340, maxWidth: '100%' }}>
            <span style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: '#6b7280', lineHeight: 0, pointerEvents: 'none' }}><SearchIcon /></span>
            <input type="search" className="has-clear" value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Enter module or feature name"
              style={{ paddingLeft: 28, fontSize: 13, width: '100%', boxSizing: 'border-box' }} />
            <SearchClear value={search} onClear={() => setSearch('')} />
          </div>
          {canEdit && !editing && (
            <button onClick={startEdit} aria-label="Edit group rights" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280', padding: 4 }}>
              <PencilIcon />
            </button>
          )}
          {editing && (
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn-secondary" onClick={onCancel} disabled={saving} style={{ fontSize: 13 }}>Cancel</button>
              <button className="btn-primary" onClick={() => onSave(Object.values(draft))} disabled={saving} style={{ fontSize: 13 }}>
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Module accordions */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {Array.from(modules.entries()).map(([modName, screens]) => {
          const open = openMods.has(modName);
          const isReadOnly = moduleMatches(screens, makeReadOnly);
          const isAllAccess = moduleMatches(screens, makeAllAccess);
          return (
            <div key={modName} style={{ border: '1px solid #d9dde4', borderRadius: 4, overflow: 'hidden', background: '#fff' }}>
              {/* Module header */}
              <div style={{ display: 'flex', alignItems: 'center', background: '#fff', userSelect: 'none' }}>
                <div
                  onClick={() => setOpenMods(prev => { const n = new Set(prev); n.has(modName) ? n.delete(modName) : n.add(modName); return n; })}
                  style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '11px 14px', flex: 1, cursor: 'pointer' }}
                >
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    width: 16, height: 16, borderRadius: '50%',
                    border: '1px solid #6b7280', color: '#4b5563', fontSize: 13, fontWeight: 400, flexShrink: 0,
                  }}>{open ? '−' : '+'}</span>
                  <span style={{ fontWeight: 600, fontSize: 13, color: '#252a31' }}>{modName}</span>
                </div>
                {editing && (
                  <div style={{ display: 'flex', gap: 16, padding: '0 14px' }}>
                    <Toggle
                      label="Read Only"
                      checked={isReadOnly}
                      disabled={saving}
                      onChange={on => applyToModule(screens, on ? makeReadOnly : makeNoAccess)}
                    />
                    <Toggle
                      label="All Access"
                      checked={isAllAccess}
                      disabled={saving}
                      onChange={on => applyToModule(screens, on ? makeAllAccess : makeNoAccess)}
                    />
                  </div>
                )}
              </div>

              {/* Screen rows */}
              {open && (
                <div style={{ overflowX: 'auto', borderTop: '1px solid #e5e7eb' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr style={{ background: '#fff' }}>
                        <th style={{ padding: '7px 12px', textAlign: 'left', fontWeight: 600, fontSize: 12, color: '#6b7280', minWidth: 180, paddingLeft: 28 }}>{permissionSectionLabel(modName)}</th>
                        {PERMISSION_COLS.map(c => (
                          <th key={c.key} style={{ padding: '7px 6px', textAlign: 'center', fontWeight: 600, fontSize: 11, color: '#6b7280', minWidth: 65, whiteSpace: 'nowrap' }}>{c.label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {screens.map(s => (
                        <tr key={s.screenId} style={{ borderTop: '1px solid #f3f4f6' }}>
                          <td style={{ padding: '7px 12px 7px 28px', color: '#374151' }}>{s.screenName}</td>
                          {PERMISSION_COLS.map(col => {
                            const applicable = isPermissionApplicable(s, col.key);
                            const val = applicable && (editing
                              ? (draft[s.screenId]?.[col.key] as boolean ?? false)
                              : Boolean(s[col.key]));
                            return (
                              <td key={col.key} style={{ textAlign: 'center', padding: '7px 4px' }}>
                                {!applicable ? (
                                  <span
                                    aria-label={`${s.screenName} ${col.label} not available`}
                                    title={permissionUnavailableTitle(s, col.key)}
                                    style={{ color: '#b8bec7', fontSize: 17, lineHeight: 1 }}
                                  >⊘</span>
                                ) : editing ? (
                                  <input type="checkbox" checked={val}
                                    aria-label={`${s.screenName} ${col.label}`}
                                    onChange={e => update(s, col.key, e.target.checked)}
                                    style={{ width: 15, height: 15, cursor: 'pointer', accentColor: '#0B5AA0' }} />
                                ) : (
                                  <PermissionStatusIcon granted={val} />
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
        {modules.size === 0 && (
          allScreens.length > 0 && search.trim()
            ? <NoMatchFound />
            : (
              <div style={{ padding: 24, textAlign: 'center', color: '#9ca3af', fontSize: 14 }}>
                {allScreens.length === 0 ? 'Loading screens…' : 'No permissions assigned to this group.'}
              </div>
            )
        )}
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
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

  const [editingPerms, setEditingPerms] = useState(false);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3000);
  };

  // Convert raw screen list to ScreenPermissionDto shape (all false by default)
  const allScreens = useMemo<ScreenPermissionDto[]>(() =>
    rawScreens.map(s => ({
      screenId: s.screenId, screenCode: s.screenCode, screenName: s.screenName,
      moduleId: s.moduleId, moduleName: s.moduleName, clientAllowed: s.clientAllowed,
      isViewPermission: false, isCreatePermission: false, isEditPermission: false,
      isDuplicatePermission: false, isUploadPermission: false, isDownloadPermission: false,
      isViewSensitiveInfo: false, isAccessSensitiveDoc: false, isApproveReject: false,
    })), [rawScreens]);

  const handleSavePerms = async (p: ScreenPermissionSaveDto[]) => {
    try {
      // Only save rows where at least one permission is true (skip all-false rows)
      const nonEmpty = p.filter(r => Object.entries(r).some(([k, v]) => k !== 'screenId' && v === true));
      await savePerms.mutateAsync(nonEmpty);
      setEditingPerms(false);
      showToast('Permissions updated.');
    } catch { showToast('Save failed.', false); }
  };

  if (isLoading) return <div style={{ padding: 32, display: 'flex', alignItems: 'center', gap: 12 }}><span className="spinner" /> Loading…</div>;
  if (isError || !group) return <div style={{ padding: 32, color: '#dc2626' }}>Group not found.</div>;

  return (
    <div className="app-page">
      {/* Breadcrumb + title */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 6 }}>
          <span style={{ cursor: 'pointer', color: '#0B5AA0' }} onClick={() => navigate('/groups')}>User Group Management</span>
          {' / '}View Group
        </div>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: '#111827' }}>{group.groupName}</h1>
      </div>

      {/* Toast */}
      {toast && (
        <div style={{
          position: 'fixed', bottom: 24, right: 24, zIndex: 9999,
          background: toast.ok ? '#dcfce7' : '#fee2e2',
          color: toast.ok ? '#16a34a' : '#dc2626',
          padding: '12px 20px', borderRadius: 8,
          boxShadow: '0 4px 12px rgba(0,0,0,0.12)', fontSize: 14, fontWeight: 500,
        }}>
          {toast.msg}
        </div>
      )}

      {/* Top row */}
      <div className="app-section-grid">
        <InfoPanel
          group={group}
          users={users}
          canEdit={perms.edit}
          onSaved={showToast}
          updateInfo={updateInfo}
        />
        <MembersPanel
          memberIds={group.members.map(m => m.userId)}
          memberDetails={group.members}
          users={users}
          canEdit={perms.edit}
          onSaved={showToast}
          syncMembers={syncMembers}
        />
      </div>

      {/* Group Rights */}
      <GroupRightsPanel
        allScreens={allScreens}
        savedPermissions={group.permissions}
        editing={editingPerms}
        canEdit={perms.edit}
        onStartEdit={() => setEditingPerms(true)}
        onSave={handleSavePerms}
        onCancel={() => setEditingPerms(false)}
        saving={savePerms.isPending}
      />

      <div style={{
        display: 'flex', justifyContent: 'flex-end', marginTop: 8, padding: '10px 12px',
        background: '#fff', border: '1px solid #d9dde4', borderRadius: 6,
      }}>
        <button className="btn-secondary" style={{ fontSize: 13, padding: '7px 32px' }} onClick={() => navigate('/groups')}>Back</button>
      </div>
    </div>
  );
}



