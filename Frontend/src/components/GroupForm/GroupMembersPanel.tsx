// Group member picker used by Add Group. Selection is staged in the modal and
// only committed to the group form when Save is selected.
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import type { UserSelectDto } from '../../types/User';
import { NoMatchFound, SearchClear } from '../ui/SearchBits';
import {
  filterAndSortMembers, normalizeMemberIds, toggleMember, type MemberSort,
} from './groupMembers';

interface Props {
  selectedIds: number[];
  users: UserSelectDto[];
  onChange: (ids: number[]) => void;
  readOnly?: boolean;
  removable?: boolean;
  headerActions?: React.ReactNode;
  isLoading?: boolean;
  loadError?: string | null;
}

const SearchIcon = () => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none"
    stroke="#4b5563" strokeWidth="1.8">
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);

function MemberSearch({ value, onChange, placeholder }: {
  value: string; onChange: (value: string) => void; placeholder: string;
}) {
  return (
    <div style={{ position: 'relative', flex: 1, minWidth: 160 }}>
      <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', display: 'flex', pointerEvents: 'none' }}>
        <SearchIcon />
      </span>
      <input
        type="search"
        className="has-clear"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={event => onChange(event.target.value)}
        style={{ width: '100%', height: 35, padding: '0 12px 0 36px', borderRadius: 4, fontSize: 14, background: '#f3f5fa', border: '1px solid #b4bccb' }}
      />
      <SearchClear value={value} onClear={() => onChange('')} />
    </div>
  );
}

function AddMembersModal({ users, selectedIds, onCancel, onSave }: {
  users: UserSelectDto[];
  selectedIds: number[];
  onCancel: () => void;
  onSave: (ids: number[]) => void;
}) {
  const [draftIds, setDraftIds] = useState(() => normalizeMemberIds(selectedIds));
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<MemberSort | ''>('creationDate');
  const visibleUsers = useMemo(
    () => filterAndSortMembers(users, search, sort || 'alphabetical'),
    [users, search, sort],
  );

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [onCancel]);

  return createPortal(
    <div
      role="presentation"
      onMouseDown={event => { if (event.currentTarget === event.target) onCancel(); }}
      style={{
        position: 'fixed', inset: 0, zIndex: 600, background: 'rgba(17, 24, 39, 0.34)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-user-to-group-title"
        style={{
          width: 662, maxWidth: '100%', height: 'min(700px, calc(100vh - 32px))',
          display: 'flex', flexDirection: 'column', background: '#fff', borderRadius: 7,
          boxShadow: '0 12px 35px rgba(15, 23, 42, 0.24)', overflow: 'hidden',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px 14px', borderBottom: '1px solid #e5e7eb' }}>
          <h2 id="add-user-to-group-title" style={{ margin: 0, fontSize: 19, fontWeight: 600, color: '#111827' }}>Add User To Group</h2>
          <button type="button" aria-label="Close Add User To Group" onClick={onCancel}
            style={{ width: 32, height: 32, padding: 0, border: 0, background: 'transparent', fontSize: 32, lineHeight: 1, color: '#111827', cursor: 'pointer' }}>
            ×
          </button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '14px 20px', borderBottom: '1px solid #e5e7eb', fontSize: 14, color: '#111827' }}>
          <strong>Selected Users</strong>
          <span>Total : &nbsp;{draftIds.length}</span>
        </div>
        {draftIds.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: '12px 20px 0', maxHeight: 92, overflowY: 'auto', flex: '0 0 auto' }}>
            {users.filter(u => draftIds.includes(u.id)).map(u => (
              <span key={u.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid #0B5AA0', background: '#eaf4fc', color: '#0B5AA0', fontSize: 13, padding: '3px 8px', borderRadius: 3 }}>
                {u.fullName}
                <button type="button" aria-label={`Remove ${u.fullName}`} onClick={() => setDraftIds(c => toggleMember(c, u.id))}
                  style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer', color: '#0B5AA0', display: 'flex' }}>
                  <svg width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M2 2l8 8M10 2l-8 8" /></svg>
                </button>
              </span>
            ))}
          </div>
        )}

        <div style={{ padding: '14px 20px', flex: 1, minHeight: 0 }}>
          <div style={{ height: '100%', border: '1px solid #e5e7eb', borderRadius: 5, padding: 14, display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
              <MemberSearch value={search} onChange={setSearch} placeholder="Search By Name or Email ID" />
              <select aria-label="Sort users" value={sort} onChange={event => setSort(event.target.value as MemberSort | '')}
                style={{ width: 156, height: 35, padding: '0 10px', borderRadius: 4, fontSize: 14, background: '#fff', border: '1px solid #adb5c0' }}>
                <option value="">Sort By</option>
                <option value="alphabetical">Alphabetical</option>
                <option value="creationDate">Creation Date</option>
              </select>
            </div>

            <div style={{ overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12, alignContent: 'start' }}>
              {visibleUsers.map(user => {
                const selected = draftIds.includes(user.id);
                return (
                  <label key={user.id} style={{
                    minWidth: 0, minHeight: 56, border: `1px solid ${selected ? '#0B5AA0' : '#e1e5ea'}`,
                    background: selected ? '#eaf4fc' : '#f5f7fa', padding: '8px 10px', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 10,
                  }}>
                    <span aria-hidden="true" className="gm-avatar" style={{
                      width: 40, height: 40, flex: '0 0 40px', borderRadius: '50%', background: '#d9f0fc', color: '#0B5AA0',
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 600,
                    }}>{user.initials}</span>
                    <span style={{ minWidth: 0, flex: 1 }}>
                      <span title={user.fullName} style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 15, color: '#111827' }}>{user.fullName}</span>
                      <span title={user.email} style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13, color: '#374151' }}>{user.email}</span>
                    </span>
                    <input
                      type="checkbox"
                      aria-label={`Select ${user.fullName}`}
                      checked={selected}
                      onChange={() => setDraftIds(current => toggleMember(current, user.id))}
                      className="gl-chk"
                      style={{ flex: '0 0 auto' }}
                    />
                  </label>
                );
              })}
              {visibleUsers.length === 0 && (
                <div style={{ gridColumn: '1 / -1' }}>
                  {users.length > 0 && search.trim()
                    ? <NoMatchFound />
                    : <div style={{ padding: 28, textAlign: 'center', color: '#687386', fontSize: 11 }}>No Data Available</div>}
                </div>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, padding: '12px 20px', borderTop: '1px solid #e5e7eb' }}>
          <button type="button" className="btn-secondary" onClick={onCancel} style={{ minWidth: 140, height: 38, fontSize: 14, color: '#0B5AA0', borderColor: '#0B5AA0' }}>Cancel</button>
          <button type="button" className="btn-primary" onClick={() => onSave(normalizeMemberIds(draftIds))} style={{ minWidth: 140, height: 38, fontSize: 14 }}>Save</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function GroupMembersPanel({
  selectedIds, users, onChange, readOnly, removable, headerActions, isLoading = false, loadError = null,
}: Props) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const selectedUsers = useMemo(
    () => filterAndSortMembers(users.filter(user => selectedIds.includes(user.id)), search, 'alphabetical'),
    [users, selectedIds, search],
  );

  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ padding: '18px 20px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 62 }}>
        <span style={{ fontSize: 19, fontWeight: 700, color: '#111827' }}>{selectedIds.length} Group Members</span>
        {headerActions}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 18, padding: '2px 20px 0' }}>
        <MemberSearch value={search} onChange={setSearch} placeholder="Enter member name you are looking for" />
        {!readOnly && (
          <button
            type="button"
            className="btn-secondary"
            disabled={isLoading || !!loadError}
            onClick={() => setModalOpen(true)}
            style={{ height: 35, minWidth: 130, padding: '0 16px', fontSize: 15, color: '#0B5AA0', borderColor: '#0B5AA0', background: '#fff' }}
          >
            <span aria-hidden="true" style={{ fontSize: 22, marginRight: 8, lineHeight: 0 }}>+</span>
            Add User
          </button>
        )}
      </div>

      <div style={{ marginTop: 14, minHeight: 72, padding: '0 20px 20px' }}>
        {isLoading && <div style={{ padding: 16, textAlign: 'center', color: '#687386', fontSize: 14 }}>Loading users...</div>}
        {!isLoading && loadError && <div role="alert" style={{ padding: 16, textAlign: 'center', color: 'var(--color-danger)', fontSize: 11 }}>{loadError}</div>}
        {!isLoading && !loadError && selectedUsers.length === 0 && (
          selectedIds.length > 0 && search.trim()
            ? <NoMatchFound />
            : <div style={{ padding: 16, textAlign: 'center', color: '#111827', fontSize: 15 }}>No User Added</div>
        )}
        {!isLoading && !loadError && selectedUsers.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 12 }}>
            {selectedUsers.map(user => (
              <div key={user.id} style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, border: '1px solid #e1e5ea', background: '#f5f7fa', padding: '8px 12px' }}>
                <span aria-hidden="true" className="gm-avatar" style={{ width: 38, height: 38, flex: '0 0 38px', borderRadius: '50%', background: '#d9f0fc', color: '#0B5AA0', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 600 }}>{user.initials}</span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 15, color: '#111827' }}>{user.fullName}</span>
                  <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13, color: '#374151' }}>{user.email}</span>
                </span>
                {removable && (
                  <button type="button" className="member-remove" aria-label={`Remove ${user.fullName}`} data-tip="Remove user from this group"
                    onClick={() => onChange(selectedIds.filter(id => id !== user.id))}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5" /><path d="M8.5 8.5l7 7M15.5 8.5l-7 7" /></svg>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {modalOpen && (
        <AddMembersModal
          users={users}
          selectedIds={selectedIds}
          onCancel={() => setModalOpen(false)}
          onSave={ids => { onChange(ids); setModalOpen(false); }}
        />
      )}
    </div>
  );
}
