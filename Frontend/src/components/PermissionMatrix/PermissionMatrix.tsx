// US-006/US-012: Permission matrix — one expandable card per module, 9 permission columns.
// BR-009: "Read Only" per module sets View=true, all others=false for that module's screens.
// BR-010: "All Access" per module sets all 9=true for that module's screens.
// US-013: Search filter narrows visible screens.
// QA UGM-09: card per module with its own header row; Read Only / All Access are toggle
// switches; modules keep the API order (module.sort_order), not alphabetical.
import { Fragment, useState, useMemo, type ReactNode } from 'react';
import type { ScreenPermissionDto, ScreenPermissionSaveDto } from '../../types/Group';
import { NoMatchFound, SearchClear } from '../ui/SearchBits';

interface Props {
  permissions: ScreenPermissionDto[];
  readOnly?: boolean;
  /** Legacy view page: no switches, granted rights shown as green ticks. */
  viewMode?: boolean;
  /** Search text owned by the page (legacy layout); hides the built-in search box. */
  searchQuery?: string;
  onChange?: (updated: ScreenPermissionSaveDto[]) => void;
  /** Rendered left of the search box (e.g. a section title). SOTP-146 Client Rights. */
  header?: ReactNode;
  /** Per-module "Read Only" toggle. Default true; Client Rights has only "All Access". */
  showReadOnlyToggle?: boolean;
  /** Permissions that are always granted and cannot be unticked (shown checked + disabled). */
  isLocked?: (screen: ScreenPermissionDto, key: PermissionKey) => boolean;
}

export type PermissionKey = Exclude<keyof ScreenPermissionSaveDto, 'screenId'>;

export const PERMISSION_COLS: { key: PermissionKey; label: string }[] = [
  { key: 'isViewPermission',      label: 'View' },
  { key: 'isCreatePermission',    label: 'Add' },
  { key: 'isEditPermission',      label: 'Edit' },
  { key: 'isDuplicatePermission', label: 'Clone' },
  { key: 'isUploadPermission',    label: 'Upload' },
  { key: 'isDownloadPermission',  label: 'Download' },
  { key: 'isViewSensitiveInfo',   label: 'Sensitive Data' },
  { key: 'isAccessSensitiveDoc',  label: 'Sensitive Documents' },
  { key: 'isApproveReject',       label: 'Approve/Reject' },
];

export const PERMISSION_KEYS: PermissionKey[] = PERMISSION_COLS.map(c => c.key);

// The H&B OutSystems matrix does not expose every permission for every Quotes &
// Policies screen. Key by screen code so display-label changes cannot alter the
// permission model. Screens not listed here support the complete permission set.
const SCREEN_PERMISSION_KEYS: Partial<Record<string, readonly PermissionKey[]>> = {
  NEWBUSINESSINDIVIDUAL: [
    'isViewPermission', 'isCreatePermission', 'isEditPermission', 'isUploadPermission',
  ],
  ENDORSEMENTINDIVIDUAL: [
    'isViewPermission', 'isCreatePermission', 'isEditPermission', 'isViewSensitiveInfo',
  ],
  RENEWALINDIVIDUAL: ['isViewPermission', 'isCreatePermission', 'isEditPermission'],
  POLICIESINDIVIDUAL: ['isViewPermission', 'isCreatePermission', 'isEditPermission'],
  POLICYSUMMARY: ['isViewPermission', 'isCreatePermission', 'isEditPermission'],
};

export const OUTSYSTEMS_MODULE_ORDER: Record<string, number> = {
  Dashboard: 1,
  'Quotes & Policies': 2,
  Claims: 3,
  'User Management': 4,
  'User Groups Management': 5,
  'Distribution Management': 6,
  'Billing Management': 7,
  'Report Management': 8,
  'Client Management': 9,
  'Accounts Maintenance': 10,
  'Insurance Product Maintenance': 11,
  'Document Management': 12,
};

function applicableKeys(screen: Pick<ScreenPermissionDto, 'screenCode'>): readonly PermissionKey[] {
  return SCREEN_PERMISSION_KEYS[screen.screenCode.toUpperCase()] ?? PERMISSION_KEYS;
}

type ApplicabilityScreen = Pick<ScreenPermissionDto, 'screenCode' | 'clientAllowed'>;

function isAllowedByClientRights(screen: ApplicabilityScreen, key: PermissionKey): boolean {
  return !screen.clientAllowed || screen.clientAllowed.includes(key);
}

// SOTP-146: a permission is offered only if the screen supports it AND the client's Client
// Rights include it (screen.clientAllowed, sent by GET /groups/screens; absent = no limit).
export function isPermissionApplicable(screen: ApplicabilityScreen, key: PermissionKey): boolean {
  return applicableKeys(screen).includes(key) && isAllowedByClientRights(screen, key);
}

export function permissionUnavailableTitle(screen: ApplicabilityScreen, key: PermissionKey): string {
  return applicableKeys(screen).includes(key) && !isAllowedByClientRights(screen, key)
    ? 'This permission is not included in the Client Rights'
    : 'This permission does not apply to this screen';
}

export function permissionSectionLabel(moduleName: string): string {
  return moduleName === 'Quotes & Policies' ? 'Individual' : moduleName;
}

export function comparePermissionModules(left: string, right: string): number {
  return (OUTSYSTEMS_MODULE_ORDER[left] ?? Number.MAX_SAFE_INTEGER)
    - (OUTSYSTEMS_MODULE_ORDER[right] ?? Number.MAX_SAFE_INTEGER);
}

export function normalizePermissionSave(
  screen: ScreenPermissionDto,
  isLocked?: (screen: ScreenPermissionDto, key: PermissionKey) => boolean,
): ScreenPermissionSaveDto {
  const normalized = { screenId: screen.screenId } as ScreenPermissionSaveDto;
  for (const key of PERMISSION_KEYS) {
    normalized[key] = isPermissionApplicable(screen, key) && (Boolean(screen[key]) || Boolean(isLocked?.(screen, key)));
  }
  return normalized;
}

function build(screenId: number, on: (key: PermissionKey) => boolean): ScreenPermissionSaveDto {
  const p = { screenId } as ScreenPermissionSaveDto;
  for (const key of PERMISSION_KEYS) p[key] = on(key);
  return p;
}
const makeReadOnly = (screen: ScreenPermissionDto) =>
  build(screen.screenId, key => key === 'isViewPermission' && isPermissionApplicable(screen, key));
const makeAllAccess = (screen: ScreenPermissionDto) =>
  build(screen.screenId, key => isPermissionApplicable(screen, key));
const makeNoAccess = (screen: ScreenPermissionDto) => build(screen.screenId, () => false);

// Legacy layout: every screen offers all nine rights, still limited by the client's Client Rights (SOTP-146).
function isOfferedInLayout(screen: ApplicabilityScreen, key: PermissionKey, large: boolean): boolean {
  return large ? isAllowedByClientRights(screen, key) : isPermissionApplicable(screen, key);
}

export default function PermissionMatrix({ permissions, readOnly, viewMode, onChange, searchQuery, header, showReadOnlyToggle = true, isLocked }: Props) {
  const large = true; // legacy layout: all nine rights can be ticked on every screen
  const [innerSearch, setSearch] = useState('');
  const external = searchQuery !== undefined;
  const search = external ? searchQuery : innerSearch;
  const [draft, setDraft] = useState<Record<number, ScreenPermissionSaveDto>>(() => {
    const map: Record<number, ScreenPermissionSaveDto> = {};
    for (const p of permissions) map[p.screenId] = normalizePermissionSave(p, isLocked);
    return map;
  });

  // Sync draft when permissions list changes (e.g. first load of screens)
  const permKey = permissions.map(p => p.screenId).join(',');
  const [lastKey, setLastKey] = useState(permKey);
  if (permKey !== lastKey) {
    const map: Record<number, ScreenPermissionSaveDto> = {};
    for (const p of permissions) map[p.screenId] = normalizePermissionSave(p, isLocked);
    setDraft(map);
    setLastKey(permKey);
  }

  const filtered = useMemo(() => {
    if (!search.trim()) return permissions;
    const q = search.toLowerCase();
    return permissions.filter(p =>
      p.screenName.toLowerCase().includes(q) || p.moduleName.toLowerCase().includes(q));
  }, [permissions, search]);

  // Map keeps insertion order, i.e. the API's module order.
  const modules = useMemo(() => {
    const map = new Map<string, ScreenPermissionDto[]>();
    for (const p of filtered) {
      if (!map.has(p.moduleName)) map.set(p.moduleName, []);
      map.get(p.moduleName)!.push(p);
    }
    return new Map(Array.from(map.entries()).sort(([left], [right]) =>
      comparePermissionModules(left, right)));
  }, [filtered]);

  const applyToScreens = (
    moduleScreens: ScreenPermissionDto[],
    builder: (screen: ScreenPermissionDto) => ScreenPermissionSaveDto,
  ) => {
    if (readOnly) return;
    const updated = { ...draft };
    for (const screen of moduleScreens) {
      const built = builder(screen);
      if (isLocked) for (const key of PERMISSION_KEYS) if (isLocked(screen, key)) built[key] = true;
      updated[screen.screenId] = built;
    }
    setDraft(updated);
    onChange?.(Object.values(updated));
  };

  const updateOne = (screen: ScreenPermissionDto, field: PermissionKey, value: boolean) => {
    if (readOnly || !isOfferedInLayout(screen, field, large) || isLocked?.(screen, field)) return;
    const screenId = screen.screenId;
    const updated = { ...draft, [screenId]: { ...draft[screenId], [field]: value } };
    if (large && field !== 'isViewPermission' && value) updated[screenId].isViewPermission = true;
    setDraft(updated);
    onChange?.(Object.values(updated));
  };

  if (permissions.length === 0) {
    return (
      <div style={{ padding: '32px 0', textAlign: 'center', color: '#9ca3af', fontSize: 14 }}>
        Loading screens…
      </div>
    );
  }

  return (
    <div>
      {/* Search */}
      {external && header}
      {!external && <div className="rgt-search-row" style={{ display: 'flex', justifyContent: header ? 'space-between' : 'flex-end', alignItems: 'flex-start', gap: 16 }}>
        {header}
        <div className="rgt-search-wrap" style={{ width: 'min(100%, 574px)', maxWidth: 'none' }}>
          <span className="rgt-search-icon" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
          </span>
          <input
            className="rgt-search-input has-clear"
            type="search"
            aria-label="Search modules or features"
            placeholder="Enter module or feature name"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <SearchClear value={search} onClear={() => setSearch('')} />
        </div>
      </div>}

      {modules.size === 0 && (
        search.trim()
          ? <NoMatchFound />
          : <div style={{ padding: '24px 0', textAlign: 'center', color: '#9ca3af', fontSize: 13 }}>No Data Available</div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {Array.from(modules.entries()).map(([moduleName, screens]) => (
          <ModuleCard
            key={moduleName}
            moduleName={moduleName}
            screens={screens}
            draft={draft}
            readOnly={!!readOnly}
            showReadOnlyToggle={showReadOnlyToggle}
            isLocked={isLocked}
            search={search}
            viewMode={viewMode}
            onUpdate={updateOne}
            onApplyToModule={builder => applyToScreens(screens, builder)}
            large={large}
          />
        ))}
      </div>
    </div>
  );
}

function ModuleCard({
  moduleName, screens, draft, readOnly, showReadOnlyToggle, isLocked, search = '', viewMode, onUpdate, onApplyToModule, large = false,
}: {
  viewMode?: boolean;
  large?: boolean;
  moduleName: string;
  screens: ScreenPermissionDto[];
  draft: Record<number, ScreenPermissionSaveDto>;
  readOnly: boolean;
  showReadOnlyToggle: boolean;
  isLocked?: (screen: ScreenPermissionDto, key: PermissionKey) => boolean;
  search?: string;
  onUpdate: (screen: ScreenPermissionDto, field: PermissionKey, value: boolean) => void;
  onApplyToModule: (builder: (screen: ScreenPermissionDto) => ScreenPermissionSaveDto) => void;
}) {
  // SOTP-146 AC5: a search opens every matching module so its sub-modules show; the user can
  // still close one. Clearing the search leaves the modules as they are.
  const [open, setOpen] = useState(() => search.trim() !== '');
  const [lastSearch, setLastSearch] = useState(search);
  if (search !== lastSearch) {
    setLastSearch(search);
    if (search.trim()) setOpen(true);
  }

  const matches = (builder: (screen: ScreenPermissionDto) => ScreenPermissionSaveDto) =>
    screens.every(s => {
      const expected = builder(s);
      return PERMISSION_KEYS.every(k => !!draft[s.screenId]?.[k] === (expected[k] || !!isLocked?.(s, k)));
    });
  const mkReadOnly = large ? (sc: ScreenPermissionDto) => build(sc.screenId, k => k === 'isViewPermission' && isAllowedByClientRights(sc, k)) : makeReadOnly;
  const mkAllAccess = large ? (sc: ScreenPermissionDto) => build(sc.screenId, k => isAllowedByClientRights(sc, k)) : makeAllAccess;
  const isReadOnly = matches(mkReadOnly);
  const isAllAccess = matches(mkAllAccess);

  // Quotes & Policies is split into Individual and Business tables, each with its own header row (legacy).
  const sectionOf = (sc: ScreenPermissionDto) =>
    moduleName === 'Quotes & Policies'
      ? (/BUSINESS$/.test(sc.screenCode.toUpperCase()) && !/INDIVIDUAL$/.test(sc.screenCode.toUpperCase()) ? 'Business' : 'Individual')
      : permissionSectionLabel(moduleName);
  const sectionNames = Array.from(new Set(screens.map(sectionOf))).sort((a, b) => (a === 'Business' ? 1 : 0) - (b === 'Business' ? 1 : 0));
  const sections = sectionNames.map(name => ({ name, rows: screens.filter(sc => sectionOf(sc) === name) }));
  const shownName = (sc: ScreenPermissionDto) => sc.screenName.replace(/\s*\(Business\)\s*$/i, '');

  return (
    <div style={{ border: '1px solid #e5e7eb', borderRadius: 4, overflow: 'hidden', background: '#fff' }}>
      {/* Module header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: large ? 24 : 16, flexWrap: 'wrap',
        padding: large ? '12px 20px' : '9px 12px', background: '#fff',
        borderBottom: open ? '1px solid #d9dde4' : 'none',
      }}>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(o => !o)}
          style={{
            flex: 1, display: 'flex', alignItems: 'center', gap: 8, padding: 0, width: 'auto',
            background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left',
            fontSize: large ? 16 : 13, fontWeight: large ? 500 : 600, color: large ? '#111827' : '#252a31', minHeight: large ? 34 : undefined,
          }}
        >
          <span aria-hidden="true" style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: large ? 20 : 16, height: large ? 20 : 16, border: large ? '1.5px solid #111827' : '1px solid #6b7280', borderRadius: '50%',
            fontSize: large ? 16 : 13, lineHeight: 1, fontWeight: 400, color: large ? '#111827' : '#4b5563',
          }}>{open ? '−' : '+'}</span>
          {moduleName}
        </button>
        {!viewMode && showReadOnlyToggle && <Toggle
          label="Read Only"
          large={large}
          checked={isReadOnly}
          disabled={readOnly}
          onChange={on => { onApplyToModule(on ? mkReadOnly : makeNoAccess); if (large) setOpen(true); }}
        />}
        {!viewMode && <Toggle
          label="All Access"
          large={large}
          checked={isAllAccess}
          disabled={readOnly}
          onChange={on => { onApplyToModule(on ? mkAllAccess : makeNoAccess); if (large) setOpen(true); }}
        />}
      </div>

      {open && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: large ? 14 : 13 }}>
            <tbody>
              {sections.map(sec => (
                <Fragment key={sec.name}>
                  <tr style={{ background: '#fff' }}>
                    <th style={thStyle('left', 200, large)}>{sec.name}</th>
                    {PERMISSION_COLS.map(c => (
                      <th key={c.key} style={thStyle('center', large ? 65 : 75, large)}>{c.label}</th>
                    ))}
                  </tr>
                  {sec.rows.map(screen => {
                    const d = draft[screen.screenId];
                    // Any other right needs View as well: it is shown ticked and locked (legacy).
                    const viewForced = PERMISSION_COLS.some(c => c.key !== 'isViewPermission' && !!d?.[c.key]);
                    return (
                      <tr key={screen.screenId} style={{ borderTop: large ? undefined : '1px solid #f3f4f6' }}>
                        <td style={{ padding: large ? '14px 14px' : '7px 12px', color: large ? '#4b5563' : '#374151', fontWeight: large ? 600 : undefined, border: large ? '1px solid #e5e7eb' : undefined }}>{shownName(screen)}</td>
                        {PERMISSION_COLS.map(col => {
                          // SOTP-146: a right outside the client's Client Rights is never offered.
                          const applicable = isOfferedInLayout(screen, col.key, large);
                          const forced = applicable && col.key === 'isViewPermission' && viewForced;
                          const locked = applicable && !!isLocked?.(screen, col.key);
                          const val = applicable && (!!d?.[col.key] || forced || locked);
                          return (
                            <td key={col.key} style={{ textAlign: 'center', padding: large ? '10px 4px' : '7px 4px', border: large ? '1px solid #e5e7eb' : undefined, background: large && val && !viewMode ? '#d9eefb' : undefined }}>
                              {viewMode ? (val ? (
                                <svg width="22" height="22" viewBox="0 0 22 22" role="img" aria-label="Granted" style={{ display: 'block', margin: '0 auto' }}><circle cx="11" cy="11" r="10" fill="#0f9d58" /><path d="m6.3 11.3 3.1 3.1 6.3-6.5" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                              ) : null) : applicable ? (
                                <input
                                  type="checkbox"
                                  aria-label={`${shownName(screen)} ${col.label}`}
                                  checked={val}
                                  disabled={readOnly || forced || locked}
                                  title={locked ? 'Always granted: needed to manage users and groups' : undefined}
                                  onChange={e => onUpdate(screen, col.key, e.target.checked)}
                                  style={{ width: large ? 18 : 15, height: large ? 18 : 15, cursor: readOnly || forced || locked ? 'not-allowed' : 'pointer', accentColor: '#0B5AA0' }}
                                />
                              ) : (
                                <span
                                  aria-label={`${screen.screenName} ${col.label} not available`}
                                  title={permissionUnavailableTitle(screen, col.key)}
                                  style={{ color: '#b8bec7', fontSize: 17, lineHeight: 1 }}
                                >⊘</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function Toggle({ label, checked, disabled, onChange, large }: {
  label: string; checked: boolean; disabled: boolean; onChange: (on: boolean) => void; large?: boolean;
}) {
  return (
    <label style={{ display: 'inline-flex', alignItems: 'center', gap: large ? 12 : 7, fontSize: large ? 14 : 12, fontWeight: 500, color: large ? '#111827' : '#374151', cursor: disabled ? 'default' : 'pointer', margin: 0 }}>
      {label}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        style={{
          position: 'relative', display: 'inline-flex', width: large ? 44 : 32, height: large ? 24 : 17, flexShrink: 0,
          borderRadius: 999, border: 'none', padding: 0,
          cursor: disabled ? 'not-allowed' : 'pointer',
          background: checked ? '#1769aa' : '#d1d5db', transition: 'background 0.2s',
        }}
      >
        <span style={{
          position: 'absolute', top: 2, left: checked ? (large ? 22 : 17) : 2, width: large ? 20 : 13, height: large ? 20 : 13,
          borderRadius: '50%', background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.2)', transition: 'left 0.2s',
        }} />
      </button>
    </label>
  );
}

function thStyle(align: 'left' | 'center', minWidth: number, large?: boolean): React.CSSProperties {
  return {
    textAlign: align, padding: large ? '14px 8px' : '8px 12px', fontWeight: 600, fontSize: large ? 14 : 12,
    color: large ? '#111827' : '#6b7280', borderBottom: '1px solid #e5e7eb', border: large ? '1px solid #e5e7eb' : undefined,
    minWidth, whiteSpace: 'nowrap',
  };
}
