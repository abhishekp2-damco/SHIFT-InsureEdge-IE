// US-002: Add new group — 3-panel form: Group Info + Members + Permission Matrix
// VR-001..VR-004: inline validation before submit
// BR-001: GroupCode previewed on create and authoritatively assigned by backend
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import GroupInformationPanel, { type GroupInfoValues } from '../components/GroupForm/GroupInformationPanel';
import GroupMembersPanel from '../components/GroupForm/GroupMembersPanel';
import { validateGroupInfo } from '../components/GroupForm/groupValidation';
import { InfoTooltip, LeaveConfirmModal, GROUP_RIGHTS_TOOLTIP } from '../components/GroupForm/GroupFormParts';
import PermissionMatrix, { PERMISSION_KEYS } from '../components/PermissionMatrix/PermissionMatrix';
import { useCreateGroup } from '../hooks/useGroups';
import { authApi } from '../api/auth';
import { groupsApi } from '../api/groups';
import type { ScreenPermissionSaveDto, ScreenPermissionDto } from '../types/Group';

export default function AddGroupPage() {
  const navigate = useNavigate();
  const createGroup = useCreateGroup();

  const [info, setInfo] = useState<GroupInfoValues>({
    groupName: '', groupLeader: 0, groupEmailId: '',
    groupDesc: '', status: 'Active',
  });
  const [infoErrors, setInfoErrors] = useState<Partial<Record<keyof GroupInfoValues, string>>>({});
  const [memberIds, setMemberIds] = useState<number[]>([]);
  const [permissions, setPermissions] = useState<ScreenPermissionSaveDto[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [rightsSearch, setRightsSearch] = useState('');
  const topRef = useRef<HTMLDivElement>(null);
  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const h = (e: Event) => { const t = e.target as HTMLElement | Document; const y = t instanceof Document ? t.documentElement.scrollTop : (t as HTMLElement).scrollTop; setShowTop(y > 300); };
    document.addEventListener('scroll', h, true);
    return () => document.removeEventListener('scroll', h, true);
  }, []);

  const { data: users = [], isLoading: usersLoading, isError: usersFailed } = useQuery({
    queryKey: ['users'],
    queryFn: () => authApi.getUsers(),
  });

  const { data: nextCode } = useQuery({
    queryKey: ['groups', 'next-code'],
    queryFn: () => groupsApi.getNextCode(),
  });

  // Fetch all screens and convert to ScreenPermissionDto[] (all permissions default false)
  const { data: allScreens = [] } = useQuery<ScreenPermissionDto[]>({
    queryKey: ['screens'],
    queryFn: async () => {
      const items = await groupsApi.getScreens();
      return items.map(s => ({
        screenId: s.screenId,
        screenCode: s.screenCode,
        screenName: s.screenName,
        moduleId: s.moduleId,
        moduleName: s.moduleName,
        clientAllowed: s.clientAllowed,
        isViewPermission: false,
        isCreatePermission: false,
        isEditPermission: false,
        isDuplicatePermission: false,
        isUploadPermission: false,
        isDownloadPermission: false,
        isViewSensitiveInfo: false,
        isAccessSensitiveDoc: false,
        isApproveReject: false,
      }));
    },
  });

  const validate = (): boolean => {
    const errs = validateGroupInfo(info);
    setInfoErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleInfoChange = (field: keyof GroupInfoValues, value: string | number | boolean) => {
    setInfo(prev => ({ ...prev, [field]: value }));
    // Validation is submit-driven. Clear a previous message while the user edits,
    // then validate the current value only when Save is clicked again.
    setInfoErrors(prev => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  // QA UGM-18: only warn on Cancel when something has been entered.
  const isDirty = !!(info.groupName.trim() || info.groupLeader || info.groupEmailId.trim() || info.groupDesc.trim()
    || info.status !== 'Active' || memberIds.length
    || permissions.some(p => PERMISSION_KEYS.some(k => p[k])));

  const handleCancel = () => {
    if (isDirty) setConfirmCancel(true);
    else navigate('/groups');
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setSubmitError(null);
    try {
      const result = await createGroup.mutateAsync({
        groupName: info.groupName.trim(),
        groupLeader: info.groupLeader,
        groupEmailId: info.groupEmailId.trim(),
        groupDesc: info.groupDesc.trim(),
        isDepartment: false,
        isInactive: info.status === 'Inactive',
        memberIds,
        permissions,
      });
      navigate(`/groups/${result.id}`);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { errors?: string[]; message?: string; title?: string } } };
      const detail = e.response?.data?.errors?.join(', ')
        ?? e.response?.data?.message
        ?? e.response?.data?.title
        ?? 'Failed to create group.';
      setSubmitError(detail);
    }
  };

  return (
    <div ref={topRef} className="vu-page" style={{ display: 'flex', flexDirection: 'column', minHeight: '100%', background: '#fff' }}>
      <div style={{ padding: '16px 20px 12px' }}>
        <div style={{ fontSize: 22, fontWeight: 700, color: '#111827', lineHeight: 1.2 }}>Add User Group</div>
        <div style={{ fontSize: 12, color: '#111827', marginTop: 5 }}>
          <span style={{ color: '#6b7280' }}>User Group Management</span> / Add User Group
        </div>
      </div>

      {submitError && (
        <div style={{ margin: '0 16px 12px', background: '#fee2e2', color: 'var(--color-danger)', padding: '12px 16px', borderRadius: 6, fontSize: 14 }}>
          {submitError}
        </div>
      )}

      <div style={{ flex: 1, padding: 16 }}>
        {/* One connected container: group information on the left, members on the right (as in legacy) */}
        <div style={{
          display: 'grid', gridTemplateColumns: '1fr 2fr', background: '#fff',
          border: '1px solid #e5e7eb', borderRadius: 6, marginBottom: 16,
          boxShadow: '0 1px 3px rgba(15,23,42,0.06)', alignItems: 'stretch',
        }}>
          <div style={{ borderRight: '1px solid #e5e7eb', minWidth: 0 }}>
            <GroupInformationPanel
              values={info}
              onChange={handleInfoChange}
              errors={infoErrors}
              users={users}
              groupCode={nextCode?.groupCode}
              showStatus
            />
          </div>
          <GroupMembersPanel
            selectedIds={memberIds}
            users={users}
            onChange={setMemberIds}
            isLoading={usersLoading}
            loadError={usersFailed ? 'Unable to load eligible users. Please try again.' : null}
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
              <div style={{ fontSize: 13, color: '#111827', marginTop: 4 }}>
                You can grant access to the system module and their sub-module for the user group
              </div>
            </div>
            <div style={{ position: 'relative', width: 450, maxWidth: '100%' }}>
              <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#4b5563', display: 'flex' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ display: 'block' }} aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
              </span>
              <input type="search" value={rightsSearch} onChange={e => setRightsSearch(e.target.value)}
                placeholder="Enter module or feature name" aria-label="Search modules or features"
                style={{ width: '100%', height: 35, padding: '0 12px 0 36px', fontSize: 14, boxSizing: 'border-box', border: '1px solid #9aa3ad', borderRadius: 4, background: '#fff', outline: 'none' }} />
            </div>
          </div>
          <div style={{ padding: '6px 20px 22px' }}>
            <PermissionMatrix
              permissions={allScreens}
              onChange={setPermissions}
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

      <div style={{ background: '#fff', borderTop: '1px solid #e5e7eb', padding: '12px 20px', display: 'flex', justifyContent: 'flex-end', gap: 12, position: 'sticky', bottom: 0, zIndex: 5 }}>
        <button className="btn-secondary" onClick={handleCancel} style={{ fontSize: 14, height: 38, minWidth: 120, padding: '0 20px' }}>Cancel</button>
        <button
          className="btn-primary"
          onClick={handleSubmit}
          disabled={createGroup.isPending}
          style={{ fontSize: 14, height: 38, minWidth: 120, padding: '0 20px' }}
        >
          {createGroup.isPending ? 'Saving...' : 'Save'}
        </button>
      </div>

      {confirmCancel && (
        <LeaveConfirmModal
          message="Are you sure you want to navigate out of User Group Creation screen? Your data may not be saved."
          onStay={() => setConfirmCancel(false)}
          onLeave={() => navigate('/groups')}
        />
      )}
    </div>
  );
}
