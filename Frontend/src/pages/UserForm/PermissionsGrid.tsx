import { useState, useMemo } from 'react'
import type { ModuleRow, PermissionInput, ScreenRow } from '../../types/User'
import { sanitizePermissions } from '../../api/users'
import { Toggle } from '../../components/PermissionMatrix/PermissionMatrix'
import { NoMatchFound } from '../../components/ui/SearchBits'

const PERM_COLS = [
  { key: 'isViewPermission',      label: 'View' },
  { key: 'isCreatePermission',    label: 'Add' },
  { key: 'isEditPermission',      label: 'Edit' },
  { key: 'isDuplicatePermission', label: 'Clone' },
  { key: 'isUploadPermission',    label: 'Upload' },
  { key: 'isDownloadPermission',  label: 'Download' },
  { key: 'isViewSensitiveInfo',   label: 'Sensitive Data' },
  { key: 'isAccessSensitiveDoc',  label: 'Sensitive Documents' },
  { key: 'isApproveReject',       label: 'Approve/Reject' },
] as const

type PermKey = (typeof PERM_COLS)[number]['key']

const QUOTES_POLICIES = 'Quotes & Policies'

const REPORT_CLAIMS = new Set([
  'CLAIMMANAGEMENTREPORT', 'CLAIMFINANCIALREPORT', 'LOSSEXPOSUREREPORT',
  'COMPLIANCEREPORT', 'CATASTROPHEREPORT',
])
const REPORT_POLICIES = new Set(['POLICYISSUANCE', 'NEWBUSINESSPREMIUM', 'TRANSACTIONTYPEREPORT'])

function sectionName(moduleName: string, screen: ScreenRow): string {
  const code = screen.screenCode.toUpperCase()
  if (moduleName === QUOTES_POLICIES) return 'Individual'
  if (moduleName === 'Claims') return screen.screenName
  if (moduleName === 'Billing Management') return 'Payments'
  if (moduleName === 'Report Management') {
    if (code === 'MGATOISSUERREPORT') return 'Bordereaux'
    if (REPORT_CLAIMS.has(code)) return 'Claims'
    if (REPORT_POLICIES.has(code)) return 'Policies'
    if (code === 'COMMISIONS') return 'Commissions'
  }
  if (moduleName === 'Accounts Maintenance') {
    return code === 'BUSINESSACCOUNTS' ? 'Business' : 'Individual'
  }
  if (moduleName === 'Document Management') {
    if (code === 'POLICYCOMMON') return 'Policy'
    if (code === 'CLAIMSCOMMON') return 'Claims'
    if (code === 'BILLINGCOMMON') return 'Billing'
  }
  return moduleName
}

function groupScreens(moduleName: string, screens: ScreenRow[]) {
  return screens.reduce<Array<{ name: string; screens: ScreenRow[] }>>((groups, screen) => {
    const name = sectionName(moduleName, screen)
    const current = groups[groups.length - 1]
    if (current?.name === name) current.screens.push(screen)
    else groups.push({ name, screens: [screen] })
    return groups
  }, [])
}

interface Props {
  modules: ModuleRow[]
  permissions: PermissionInput[]
  onChange: (permissions: PermissionInput[]) => void
  readOnly?: boolean
  searchQuery?: string
  /** Larger legacy-style accordion used on the View User page. */
  legacy?: boolean
  /** Permissions inherited from the user's group: shown ticked and cannot be removed here. */
  lockedPermissions?: PermissionInput[]
}

function emptyPerm(screenId: number): PermissionInput {
  return {
    screenId,
    isViewPermission: false, isCreatePermission: false, isEditPermission: false,
    isDuplicatePermission: false, isUploadPermission: false, isDownloadPermission: false,
    isViewSensitiveInfo: false, isAccessSensitiveDoc: false, isApproveReject: false,
    allAccess: false,
  }
}

// SOTP-146: a permission the client's Client Rights do not include cannot be given to a user.
export function isClientAllowed(screen: Pick<ScreenRow, 'clientAllowed'> | undefined, key: PermKey): boolean {
  return !screen?.clientAllowed || screen.clientAllowed.includes(key)
}

function limited(p: PermissionInput, screen: ScreenRow | undefined): PermissionInput {
  const out = { ...p }
  for (const c of PERM_COLS) out[c.key] = out[c.key] && isClientAllowed(screen, c.key)
  out.allAccess = PERM_COLS.every(c => out[c.key])
  return out
}

function makeReadOnly(screenId: number): PermissionInput {
  return { ...emptyPerm(screenId), isViewPermission: true }
}

function makeAllAccess(screenId: number): PermissionInput {
  return {
    screenId,
    isViewPermission: true, isCreatePermission: true, isEditPermission: true,
    isDuplicatePermission: true, isUploadPermission: true, isDownloadPermission: true,
    isViewSensitiveInfo: true, isAccessSensitiveDoc: true, isApproveReject: true,
    allAccess: true,
  }
}

export default function PermissionsGrid({ modules, permissions, onChange, readOnly, searchQuery, legacy, lockedPermissions }: Props) {
  const [openMods, setOpenMods] = useState<Set<number>>(new Set())
  const [internalSearch, setInternalSearch] = useState('')

  const search = searchQuery ?? internalSearch

  const permMap = useMemo(() => {
    const m = new Map<number, PermissionInput>()
    for (const p of permissions) m.set(p.screenId, p)
    return m
  }, [permissions])

  const getPerm = (screenId: number): PermissionInput => permMap.get(screenId) ?? emptyPerm(screenId)

  const lockedMap = useMemo(() => {
    const m = new Map<number, PermissionInput>()
    for (const p of lockedPermissions ?? []) m.set(p.screenId, p)
    return m
  }, [lockedPermissions])
  const isLocked = (screenId: number, key: PermKey) => Boolean(lockedMap.get(screenId)?.[key])
  // A screen's View right is required (and locked on) as soon as any other right is granted.
  const viewRequired = (screenId: number) => {
    const p = getPerm(screenId)
    return PERM_COLS.some(c => c.key !== 'isViewPermission' && (p[c.key] || isLocked(screenId, c.key)))
  }

  function setPerm(screenId: number, key: PermKey, val: boolean) {
    if (isLocked(screenId, key)) return
    const current = getPerm(screenId)
    const updated = { ...current, [key]: val }
    if (legacy && key !== 'isViewPermission' && val) updated.isViewPermission = true
    updated.allAccess = PERM_COLS.every(c => updated[c.key])
    onChange(sanitizePermissions(permissions.filter(p => p.screenId !== screenId).concat(updated)))
  }

  function applyToModule(moduleId: number, builder: (id: number) => PermissionInput) {
    const mod = modules.find(m => m.id === moduleId)
    if (!mod) return
    const screenIds = new Set(mod.screens.map(s => s.id))
    const updated = permissions.filter(p => !screenIds.has(p.screenId))
    for (const s of mod.screens) {
      // SOTP-146: never more than the client's Client Rights allow.
      const next = limited(builder(s.id), s)
      // Rights inherited from the group stay on whichever switch is used.
      for (const c of PERM_COLS) if (isLocked(s.id, c.key)) next[c.key] = true
      next.allAccess = PERM_COLS.every(c => next[c.key])
      updated.push(next)
    }
    onChange(sanitizePermissions(updated))
    // As in legacy, the module folds up after a Read Only / All Access switch is used.
    if (legacy) setOpenMods(prev => { const n = new Set(prev); n.delete(moduleId); return n })
  }

  // A switch cannot be changed when the group already grants everything it would grant.
  function moduleLocked(mod: ModuleRow, builder: (id: number) => PermissionInput) {
    return mod.screens.length > 0 && mod.screens.every(s => {
      const target = builder(s.id)
      return PERM_COLS.every(c => !target[c.key] || isLocked(s.id, c.key))
    })
  }

  // A module's switch is on when every screen holds exactly what that switch grants.
  function moduleMatches(mod: ModuleRow, builder: (id: number) => PermissionInput) {
    return mod.screens.length > 0 && mod.screens.every(s => {
      const target = limited(builder(s.id), s);
      const p = getPerm(s.id);
      return PERM_COLS.every(c => (p[c.key] || isLocked(s.id, c.key)) === (target[c.key] || isLocked(s.id, c.key)));
    });
  }

  function toggleModule(moduleId: number) {
    setOpenMods(prev => {
      const next = new Set(prev)
      next.has(moduleId) ? next.delete(moduleId) : next.add(moduleId)
      return next
    })
  }

  const filteredModules = useMemo(() => {
    const q = search.toLowerCase().trim()
    // SOTP-146: a module with no screen left (outside the client's Client Rights) is not shown.
    const offered = modules.filter(m => m.screens.length > 0)
    if (!q) return offered
    return offered.filter(m =>
      m.moduleName.toLowerCase().includes(q) ||
      m.screens.some(s => s.screenName.toLowerCase().includes(q))
    )
  }, [modules, search])

  return (
    <div>
      {/* Internal search — only when parent doesn't own the search bar */}
      {searchQuery === undefined && (
        <div style={{ marginBottom: 14 }}>
          <div style={{ position: 'relative', maxWidth: 340 }}>
            <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#6b7280', display: 'flex', pointerEvents: 'none' }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ display: 'block' }} aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg></span>
            <input type="search" value={internalSearch} onChange={e => setInternalSearch(e.target.value)}
              placeholder="Enter module or feature name"
              style={{ paddingLeft: 28, paddingRight: 12, paddingTop: 7, paddingBottom: 7, fontSize: 13, border: '1px solid #d1d5db', borderRadius: 4, width: '100%', outline: 'none', boxSizing: 'border-box' }} />
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: legacy ? 14 : 8 }}>
        {filteredModules.length === 0 && (
          <div style={{ padding: 24, textAlign: 'center', color: '#9ca3af', fontSize: 14 }}>
            {modules.length === 0 ? 'Loading modules…' : search.trim() ? <NoMatchFound /> : 'No Data Available'}
          </div>
        )}

        {filteredModules.map(mod => {
          const open = openMods.has(mod.id)
          const sections = groupScreens(mod.moduleName, mod.screens)
          return (
            <div key={mod.id} style={{ border: '1px solid #e5e7eb', borderRadius: legacy ? 4 : 8, overflow: 'hidden' }}>

              {/* Module header */}
              <div style={{ display: 'flex', alignItems: 'center', background: open && !legacy ? '#eff6ff' : '#fff', userSelect: 'none' }}>
                <div
                  onClick={() => toggleModule(mod.id)}
                  style={{ display: 'flex', alignItems: 'center', gap: legacy ? 12 : 8, padding: legacy ? '15px 16px' : '11px 14px', flex: 1, cursor: 'pointer' }}
                >
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    width: legacy ? 20 : 20, height: legacy ? 20 : 20, borderRadius: '50%',
                    border: legacy ? '1.5px solid #111827' : '2px solid #93c5fd', color: legacy ? '#111827' : '#1d4ed8',
                    fontSize: legacy ? 16 : 13, fontWeight: legacy ? 400 : 700, flexShrink: 0, lineHeight: 1,
                  }}>
                    {open ? '−' : '+'}
                  </span>
                  <span style={{ fontWeight: legacy ? 500 : 700, fontSize: legacy ? 16 : 14, color: legacy ? '#111827' : '#1d4ed8' }}>{mod.moduleName}</span>
                </div>

                {/* UM-06: Read Only / All Access are switches — a second click turns them off
                    and clears the module's permissions (QA Q3 default, same as Group Rights). */}
                {!(legacy && readOnly) && <div style={{ display: 'flex', gap: 14, padding: '0 14px' }}>
                  <Toggle label="Read Only" disabled={Boolean(readOnly) || moduleLocked(mod, makeReadOnly)}
                    checked={moduleMatches(mod, makeReadOnly)}
                    onChange={on => applyToModule(mod.id, on ? makeReadOnly : emptyPerm)} />
                  <Toggle label="All Access" disabled={Boolean(readOnly) || moduleLocked(mod, makeAllAccess)}
                    checked={moduleMatches(mod, makeAllAccess)}
                    onChange={on => applyToModule(mod.id, on ? makeAllAccess : emptyPerm)} />
                </div>}
              </div>

              {/* Screen rows table */}
              {open && (
                <div style={{ overflowX: 'auto', borderTop: '1px solid #e5e7eb' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: legacy ? 14 : 13 }}>
                    {sections.map((section, sectionIndex) => (
                    <tbody key={`${section.name}-${sectionIndex}`}>
                      <tr style={{ background: '#f9fafb', borderTop: sectionIndex ? '1px solid #e5e7eb' : undefined }}>
                        <th style={{ padding: legacy ? '14px 14px' : '7px 12px 7px 28px', textAlign: 'left', fontWeight: 600, fontSize: legacy ? 14 : 12, color: legacy ? '#111827' : '#374151', minWidth: 180, border: legacy ? '1px solid #e5e7eb' : undefined }}>
                          {section.name}
                        </th>
                        {PERM_COLS.map(c => (
                          <th key={c.key} style={{ padding: legacy ? '14px 6px' : '7px 6px', textAlign: 'center', fontWeight: 600, fontSize: legacy ? 14 : 11, color: legacy ? '#111827' : '#374151', minWidth: 65, whiteSpace: 'nowrap', border: legacy ? '1px solid #e5e7eb' : undefined }}>
                            {c.label}
                          </th>
                        ))}
                      </tr>
                      {section.screens.map(screen => {
                        const p = getPerm(screen.id)
                        return (
                          <tr key={screen.id} style={{ borderTop: '1px solid #f3f4f6' }}>
                            <td style={{ padding: legacy ? '14px 14px' : '7px 12px 7px 28px', color: legacy ? '#4b5563' : '#374151', fontWeight: legacy ? 600 : undefined, border: legacy ? '1px solid #e5e7eb' : undefined }}>
                              {screen.screenName}
                            </td>
                            {PERM_COLS.map(col => {
                              const allowed = isClientAllowed(screen, col.key)
                              const locked = isLocked(screen.id, col.key as PermKey)
                              const val = p[col.key as PermKey] || locked
                              const forcedView = col.key === 'isViewPermission' && viewRequired(screen.id)
                              return (
                                <td key={col.key} className={legacy && !readOnly ? 'vu-perm-td' : undefined}
                                  style={{ textAlign: 'center', padding: legacy ? '10px 4px' : '7px 4px', border: legacy ? '1px solid #e5e7eb' : undefined, background: legacy && !readOnly && val ? '#d9eefb' : undefined }}>
                                  {readOnly && legacy ? (
                                    val ? (
                                      <svg width="21" height="21" viewBox="0 0 24 24" aria-label="Granted"><circle cx="12" cy="12" r="11" fill="#12a15d" /><path d="M6.8 12.4l3.6 3.6 6.8-7.2" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                                    ) : <span style={{ fontSize: 15, color: '#d1d5db' }}>–</span>
                                  ) : readOnly ? (
                                    <span style={{ fontSize: 15, color: val ? '#16a34a' : '#d1d5db' }}>
                                      {val ? '✓' : '–'}
                                    </span>
                                  ) : (
                                    <input type="checkbox" checked={(val || Boolean(legacy && forcedView)) && allowed}
                                      disabled={!allowed || locked || (Boolean(legacy) && forcedView)}
                                      aria-label={`${screen.screenName} ${col.label}`}
                                      title={allowed ? undefined : 'This permission is not included in the Client Rights'}
                                      onChange={e => setPerm(screen.id, col.key as PermKey, e.target.checked)}
                                      style={{ width: legacy ? 18 : 15, height: legacy ? 18 : 15, cursor: !allowed || locked || (legacy && forcedView) ? 'not-allowed' : 'pointer', accentColor: '#0B5AA0' }} />
                                  )}
                                </td>
                              )
                            })}
                          </tr>
                        )
                      })}
                    </tbody>
                    ))}
                  </table>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
