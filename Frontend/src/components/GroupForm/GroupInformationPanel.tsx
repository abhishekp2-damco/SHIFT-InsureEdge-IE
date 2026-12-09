// US-002/US-004: Group Information panel — Name, Code (read-only), Email, Leader, Desc, Status (legacy layout)
import type { UserSelectDto } from '../../types/User';
import SearchableSelect from '../ui/SearchableSelect';
import { GROUP_NAME_MAX, GROUP_EMAIL_MAX, GROUP_DESC_MAX, isAllowedGroupNameInput, sanitizeGroupNameInput } from './groupValidation';

export interface GroupInfoValues {
  groupName: string;
  groupLeader: number;
  groupEmailId: string;
  groupDesc: string;
  status: 'Active' | 'Inactive';
}

interface Props {
  values: GroupInfoValues;
  onChange: (field: keyof GroupInfoValues, value: string | number | boolean) => void;
  errors: Partial<Record<keyof GroupInfoValues, string>>;
  users: UserSelectDto[];
  groupCode?: string;
  showStatus?: boolean;
  readOnly?: boolean;
  headerActions?: React.ReactNode;
}

const fieldInput: React.CSSProperties = {
  width: '100%', padding: '0 12px', height: 35, fontSize: 14, boxSizing: 'border-box',
  border: '1px solid #b4bccb', borderRadius: 4, outline: 'none', background: '#f3f5fa',
};

function Label({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <div style={{ fontSize: 13, color: '#111827', marginBottom: 5 }}>
      {required && <span style={{ color: '#ef4444', marginRight: 2 }}>*</span>}
      {children}
    </div>
  );
}

function Err({ msg }: { msg?: string }) {
  return msg ? <div style={{ fontSize: 13, color: '#dc2626', marginTop: 4 }}>{msg}</div> : null;
}

export default function GroupInformationPanel({
  values, onChange, errors, users, groupCode, showStatus = false, readOnly, headerActions
}: Props) {
  const errStyle = (key: keyof GroupInfoValues): React.CSSProperties =>
    errors[key] ? { ...fieldInput, borderColor: '#dc2626' } : fieldInput;
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ padding: '18px 20px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 62 }}>
        <span style={{ fontSize: 19, fontWeight: 700, color: '#111827' }}>User Group Information</span>
        {headerActions}
      </div>
      <div style={{ padding: '2px 20px 20px' }}>
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          background: "#e2fbef", borderRadius: 4, padding: '10px 12px', marginBottom: 16,
        }}>
          <span style={{ fontSize: 15, color: "#065f46" }}>Group ID - {groupCode ?? '----'}</span>
          <span style={{ fontSize: 12, fontWeight: 500, color: "#111827", whiteSpace: 'nowrap' }}>Auto Generated</span>
        </div>

        {showStatus && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
            <span style={{ fontSize: 14, fontWeight: 700, color: '#111827' }}>Status :</span>
            <button
              type="button"
              role="switch"
              aria-label="Group status"
              aria-checked={values.status === 'Active'}
              onClick={() => onChange('status', values.status === 'Active' ? 'Inactive' : 'Active')}
              disabled={readOnly}
              style={{
                position: 'relative', display: 'inline-flex', width: 44, height: 24,
                borderRadius: 999, border: 'none', cursor: readOnly ? 'not-allowed' : 'pointer',
                background: values.status === 'Active' ? '#0B5AA0' : '#d1d5db',
                transition: 'background 0.2s', padding: 0, flexShrink: 0,
              }}
            >
              <span style={{
                position: 'absolute', top: 3, left: values.status === 'Active' ? 23 : 3,
                width: 18, height: 18, borderRadius: '50%', background: '#fff',
                boxShadow: '0 1px 3px rgba(0,0,0,0.2)', transition: 'left 0.2s',
              }} />
            </button>
          </div>
        )}

        <div style={{ marginBottom: 16 }}>
          <Label required>Group Name</Label>
          <input
            value={values.groupName}
            onBeforeInput={event => {
              const inserted = (event.nativeEvent as InputEvent).data;
              if (inserted && !isAllowedGroupNameInput(inserted)) event.preventDefault();
            }}
            onKeyDown={event => {
              if (event.key.length === 1 && !isAllowedGroupNameInput(event.key)) event.preventDefault();
            }}
            onChange={e => onChange('groupName', sanitizeGroupNameInput(e.target.value))}
            maxLength={GROUP_NAME_MAX}
            pattern={"[A-Za-z0-9 &.'/-]+"}
            title="Use only letters, numbers, spaces, and - & . ' /"
            disabled={readOnly}
            style={errStyle('groupName')}
          />
          <Err msg={errors.groupName} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
          <div>
            <Label>Group Email ID</Label>
            <input
              type="text"
              value={values.groupEmailId}
              onChange={e => onChange('groupEmailId', e.target.value)}
              maxLength={GROUP_EMAIL_MAX}
              disabled={readOnly}
              style={errStyle('groupEmailId')}
            />
            <Err msg={errors.groupEmailId} />
          </div>
          <div>
            <Label required>Group Leader</Label>
            <SearchableSelect
              appearance="user-reference"
              value={values.groupLeader ? String(values.groupLeader) : ''}
              onChange={v => onChange('groupLeader', Number(v) || 0)}
              placeholder="Select..."
              clearable
              options={users.map(u => ({ value: String(u.id), label: u.fullName }))}
            />
            <Err msg={errors.groupLeader} />
          </div>
        </div>

        <div>
          <Label>Group Description</Label>
          <textarea
            className="vu-textarea"
            value={values.groupDesc}
            onChange={e => onChange('groupDesc', e.target.value)}
            maxLength={GROUP_DESC_MAX}
            disabled={readOnly}
            style={{ height: 92, ...(errors.groupDesc ? { borderColor: '#dc2626' } : null) }}
          />
          <Err msg={errors.groupDesc} />
        </div>
      </div>
    </div>
  );
}
