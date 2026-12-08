import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { usersApi, referenceApi } from '../../api/users'
import type { UserDetail, CountryRow, StateRow, GroupRow, ManagerRow, OptionRow, ModuleRow, PermissionInput } from '../../types/User'
import SearchableSelect from '../../components/ui/SearchableSelect'
import DatePicker from '../../components/ui/DatePicker'
import { AddressFields, type AddressFieldName, type AddressFieldsValue } from '../../components/address/AddressFields'
import PermissionsGrid from '../UserForm/PermissionsGrid'
import * as fv from '../../utils/fieldValidation'
import PhoneCountrySelect, { PHONE_COUNTRY_US } from '../../components/ui/PhoneCountrySelect'

const GENDERS = ['Male', 'Female', 'Non-Binary', 'Unknown/Unspecified']
const DEPARTMENTS = [
  'Operations', 'Fraud_SIU', 'ProgramManagement', 'VendorManagement',
  'CatastropheManagement', 'UserExperience', 'Underwriting', 'ProductManagement',
  'Actuarial', 'SalesDistribution', 'PolicyAdministration', 'Claims',
  'Reinsurance', 'RiskManagement', 'ComplianceRegulatory', 'Legal',
  'InternalAudit', 'FinanceAccounting', 'DataAnalytics', 'CustomerService',
].map(d => ({ value: d, label: d }))
const DOB_MIN = '01-01-1900'

function PencilIcon() {
  return (
    <svg width="20" height="20" style={{ width: 20, height: 20, flex: 'none', display: 'block' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  )
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#4b5563" strokeWidth="2" strokeLinecap="round">
      <circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" />
    </svg>
  )
}

function UploadIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>
}

function ResetIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" />
    </svg>
  )
}

type Section = 'primary' | 'address' | 'contact'

interface EditState {
  status: boolean
  firstName: string; middleName: string; lastName: string; suffix: string
  dateOfBirth: string // MM-DD-YYYY
  gender: string
  isRemoteWorking: boolean; isManager: boolean
  officeLocation: string; groupId: string; department: string; reportsTo: string
  sameAsOffice: boolean; googleSearch: string; enterManually: boolean
  addressLine1: string; addressLine2: string
  country: string; state: string; city: string; county: string; zipCode: string
  latitude: string; longitude: string
  telephone: string; extension: string; altTelephone: string; email: string
}

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '0 12px', height: 35, fontSize: 14,
  border: '1px solid #adb5c0', borderRadius: 4,
  outline: 'none', background: '#f2f4f8', boxSizing: 'border-box',
}

function Label({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <div style={{ fontSize: 13, color: '#111827', marginBottom: 5 }}>
      {required && <span style={{ color: '#ef4444', marginRight: 2 }}>*</span>}
      {children}
    </div>
  )
}

function FieldError({ msg }: { msg?: string }) {
  return msg ? <div style={{ fontSize: 13, color: '#dc2626', marginTop: 4 }}>{msg}</div> : null
}

// Read-only value: small caption, value, thin underline (legacy look).
function Field({ label, value }: { label: string; value?: string | null }) {
  if (/telephone|phone/i.test(label)) value = fv.formatPhoneView(value)
  return (
    <div style={{ borderBottom: '1px solid #eceef2', paddingBottom: 8, minWidth: 0 }}>
      <div style={{ fontSize: 13, color: '#374151', marginBottom: 3 }}>{label}</div>
      <div style={{ fontSize: 15, color: '#111827', minHeight: 22, overflowWrap: 'anywhere' }}>{value || '-'}</div>
    </div>
  )
}

function RadioGroup({ name, value, onChange }: { name: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div style={{ display: 'flex', gap: 44, marginTop: 6 }}>
      <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: 'pointer' }}>
        <input type="radio" name={name} checked={value} onChange={() => onChange(true)} style={{ accentColor: '#0B5AA0', width: 18, height: 18 }} />
        Yes
      </label>
      <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: 'pointer' }}>
        <input type="radio" name={name} checked={!value} onChange={() => onChange(false)} style={{ accentColor: '#0B5AA0', width: 18, height: 18 }} />
        No
      </label>
    </div>
  )
}

function SectionHead({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 20px 12px', minHeight: 36 }}>
      <span style={{ fontSize: 19, fontWeight: 700, color: '#111827' }}>{title}</span>
      {children}
    </div>
  )
}

function PencilButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label="Edit" className="vu-pencil" data-tip="Edit">
      <PencilIcon />
    </button>
  )
}

function EditButtons({ onCancel, onSave, saving }: { onCancel: () => void; onSave: () => void; saving: boolean }) {
  return (
    <div style={{ display: 'flex', gap: 12 }}>
      <button type="button" onClick={onCancel} className="btn-secondary" style={{ fontSize: 14, height: 35, minWidth: 88, padding: '0 14px' }}>Cancel</button>
      <button type="button" onClick={onSave} disabled={saving} className="btn-primary" style={{ fontSize: 14, height: 35, minWidth: 88, padding: '0 14px' }}>
        {saving ? 'Saving...' : 'Save'}
      </button>
    </div>
  )
}

function PhoneInput({ value, onChange, hasError }: { value: string; onChange: (v: string) => void; hasError?: boolean }) {
  const [country, setCountry] = useState(PHONE_COUNTRY_US)
  return (
    <div style={{ display: 'flex' }} className="vu-phone">
      <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #adb5c0', borderRight: 'none', borderRadius: '4px 0 0 4px', background: '#e9ecf1', flexShrink: 0 }}>
        <PhoneCountrySelect value={country} onChange={setCountry} />
      </div>
      <input value={value} onChange={e => onChange(fv.formatPhone(e.target.value))} placeholder="(###) ###-####" maxLength={14}
        style={{ ...inputStyle, borderColor: hasError ? '#dc2626' : '#adb5c0', borderRadius: '0 4px 4px 0', flex: 1, width: 'auto' }} />
    </div>
  )
}

const SECTION_FIELDS: Record<Section, (keyof EditState)[]> = {
  primary: ['status', 'firstName', 'middleName', 'lastName', 'suffix', 'dateOfBirth', 'gender', 'isRemoteWorking', 'isManager', 'officeLocation', 'groupId', 'department', 'reportsTo'],
  address: ['sameAsOffice', 'googleSearch', 'enterManually', 'addressLine1', 'addressLine2', 'country', 'state', 'city', 'county', 'zipCode', 'latitude', 'longitude'],
  contact: ['telephone', 'extension', 'altTelephone', 'email'],
}
const SECTION_KEYS: Record<Section, string[]> = SECTION_FIELDS
// Copy one card's fields from `from` onto `base`.
function mergeSection(base: EditState, from: EditState, section: Section): EditState {
  const next = { ...base } as Record<string, unknown>
  for (const k of SECTION_FIELDS[section]) next[k] = from[k]
  return next as unknown as EditState
}
function omitKeys(obj: Record<string, string>, keys: string[]) {
  const n = { ...obj }
  for (const k of keys) delete n[k]
  return n
}

function toEditState(user: UserDetail): EditState {
  return {
    status: user.status === 'Active',
    firstName: user.firstName ?? '', middleName: user.middleName ?? '',
    lastName: user.lastName ?? '', suffix: user.suffix ?? '',
    dateOfBirth: fv.isoToMmddyyyy(user.dateOfBirth), gender: user.gender ?? '',
    isRemoteWorking: user.isRemoteWorking, isManager: user.isManager,
    officeLocation: user.officeLocation ?? '',
    groupId: user.groups?.[0]?.id ? String(user.groups[0].id) : '',
    department: user.department ?? '',
    reportsTo: user.reportsTo ? String(user.reportsTo) : '',
    sameAsOffice: false, googleSearch: '', enterManually: false,
    addressLine1: user.addressLine1 ?? '', addressLine2: user.addressLine2 ?? '',
    country: user.countryCode ?? '', state: user.stateCode ?? '',
    city: user.city ?? '', county: user.county ?? '', zipCode: user.zipCode ?? '',
    latitude: user.latitude != null ? String(user.latitude) : '',
    longitude: user.longitude != null ? String(user.longitude) : '',
    telephone: fv.formatPhone(user.telephoneNumber), extension: user.extension ?? '',
    altTelephone: fv.formatPhone(user.altTelephoneNumber), email: user.email ?? '',
  }
}

// The PUT endpoint replaces every profile column, so every save must carry the full profile.
function toPayload(e: EditState, permissions: PermissionInput[], groupIds: number[]) {
  return {
    firstName: e.firstName, middleName: e.middleName || undefined,
    lastName: e.lastName, suffix: e.suffix || undefined,
    email: e.email.trim(), dateOfBirth: fv.mmddyyyyToIso(e.dateOfBirth) || undefined,
    gender: e.gender || undefined,
    isRemoteWorking: e.isRemoteWorking, isManager: e.isManager,
    officeLocation: e.officeLocation || undefined,
    department: e.department || undefined,
    reportsTo: e.reportsTo ? Number(e.reportsTo) : undefined,
    addressLine1: e.addressLine1 || undefined, addressLine2: e.addressLine2 || undefined,
    countryCode: e.country || undefined, stateCode: e.state || undefined,
    city: e.city || undefined, county: e.county || undefined, zipCode: e.zipCode || undefined,
    latitude: e.latitude ? Number(e.latitude) : undefined,
    longitude: e.longitude ? Number(e.longitude) : undefined,
    telephoneNumber: e.telephone || undefined, extension: e.extension || undefined,
    altTelephoneNumber: e.altTelephone || undefined,
    groupIds, permissions,
  }
}

export default function ViewUser() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [user, setUser] = useState<UserDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<Set<Section>>(new Set())
  const [edit, setEdit] = useState<EditState | null>(null)
  const editingRef = useRef<Set<Section>>(new Set())
  editingRef.current = editing
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [notice, setNotice] = useState('')
  const [editErrors, setEditErrors] = useState<Record<string, string>>({})
  const [imageUrl, setImageUrl] = useState('')
  const [dragging, setDragging] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const [showTop, setShowTop] = useState(false)
  useEffect(() => {
    const h = (e: Event) => { const t = e.target as HTMLElement | Document; const y = t instanceof Document ? t.documentElement.scrollTop : (t as HTMLElement).scrollTop; setShowTop(y > 300) }
    document.addEventListener('scroll', h, true)
    return () => document.removeEventListener('scroll', h, true)
  }, [])

  const [countries, setCountries] = useState<CountryRow[]>([])
  const [states, setStates] = useState<StateRow[]>([])
  const [groups, setGroups] = useState<GroupRow[]>([])
  const [managers, setManagers] = useState<ManagerRow[]>([])
  const [officeOpts, setOfficeOpts] = useState<OptionRow[]>([])
  const [modules, setModules] = useState<ModuleRow[]>([])
  const [permissions, setPermissions] = useState<PermissionInput[]>([])
  const [rightsEditing, setRightsEditing] = useState(false)
  const [rightsDraft, setRightsDraft] = useState<PermissionInput[]>([])
  const [rightsSearch, setRightsSearch] = useState('')
  const [groupPerms, setGroupPerms] = useState<PermissionInput[]>([])

  useEffect(() => {
    referenceApi.countries().then(setCountries).catch(() => {})
    referenceApi.groups().then(setGroups).catch(() => {})
    referenceApi.managers().then(setManagers).catch(() => {})
    referenceApi.officeLocations().then(setOfficeOpts).catch(() => {})
    referenceApi.modules().then(setModules).catch(() => {})
  }, [])

  // States follow the country being edited; in view mode they resolve the saved state code to a name.
  const stateCountry = edit?.country ?? user?.countryCode
  useEffect(() => {
    if (stateCountry) referenceApi.states(stateCountry).then(setStates).catch(() => setStates([]))
    else setStates([])
  }, [stateCountry])

  // "Same as Office Location" copies the office address and follows a later office change.
  useEffect(() => {
    if (!editing.has('address') || !edit?.sameAsOffice || !edit.officeLocation) return
    let cancelled = false
    referenceApi.officeAddress(edit.officeLocation).then(addr => {
      if (cancelled || !addr) return
      const country = countries.find(c => c.code === addr.countryCode || c.name === addr.countryCode)?.code ?? addr.countryCode ?? ''
      setEdit(f => f ? {
        ...f,
        addressLine1: addr.addressLine1 ?? '', addressLine2: addr.addressLine2 ?? '',
        country, state: addr.stateCode ?? '', city: addr.city ?? '', county: addr.county ?? '',
        zipCode: addr.zipCode ?? '',
        latitude: addr.latitude != null ? String(addr.latitude) : '',
        longitude: addr.longitude != null ? String(addr.longitude) : '',
      } : f)
    }).catch(() => { /* best-effort */ })
    return () => { cancelled = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edit?.sameAsOffice, edit?.officeLocation, countries, editing])

  // Google returns a state name; persist the reference-state code instead.
  useEffect(() => {
    if (!edit) return
    const match = states.find(s => s.name === edit.state)
    if (match && match.code !== edit.state) setEdit(f => f ? { ...f, state: match.code } : f)
  }, [states, edit])

  function loadUser() {
    if (!id) return
    usersApi.get(Number(id)).then(u => {
      setUser(u)
      setPermissions(u.permissions ?? [])
      const gid = u.groups?.[0]?.id
      if (gid) referenceApi.groupPermissions(gid).then(setGroupPerms).catch(() => setGroupPerms([]))
      else setGroupPerms([])
      setLoading(false)
      // A saved card shows its stored values again; cards still being edited keep their drafts.
      setEdit(prev => {
        if (!prev) return prev
        const fresh = toEditState(u)
        return (['primary', 'address', 'contact'] as Section[]).reduce(
          (acc, sec) => (editingRef.current.has(sec) ? acc : mergeSection(acc, fresh, sec)), prev)
      })
    }).catch(() => setLoading(false))
  }
  useEffect(loadUser, [id])

  // Each card keeps its own draft, so primary, address and contact can all be edited at the same time.
  function startEdit(section: Section) {
    if (!user) return
    setEdit(prev => mergeSection(prev ?? toEditState(user), toEditState(user), section))
    setEditing(prev => new Set(prev).add(section))
    setSaveError(''); setNotice('')
    setEditErrors(p => omitKeys(p, SECTION_KEYS[section]))
    if (section === 'primary') setImageUrl('')
  }

  function cancelEdit(section: Section) {
    if (user) setEdit(prev => prev ? mergeSection(prev, toEditState(user), section) : prev)
    setEditing(prev => { const n = new Set(prev); n.delete(section); return n })
    setSaveError(''); setEditErrors(p => omitKeys(p, SECTION_KEYS[section]))
  }

  function setF<K extends keyof EditState>(key: K, value: EditState[K]) {
    setEdit(f => f ? { ...f, [key]: value } : f)
  }

  const countryNameOf = (code: string) => countries.find(c => c.code === code)?.name ?? code

  function validate(section: Section, e: EditState): Record<string, string> {
    const errs: Record<string, string> = {}
    const req = (key: keyof EditState, label: string) => { if (fv.isBlank(e[key] as string)) errs[key] = fv.required(label) }
    if (section === 'primary') {
      req('firstName', 'First Name'); req('lastName', 'Last Name')
      if (e.dateOfBirth && !fv.isValidDate(e.dateOfBirth, DOB_MIN, fv.todayMmDdYyyy())) errs.dateOfBirth = fv.invalid('Date of Birth')
      req('gender', 'Gender'); req('officeLocation', 'Office Location'); req('groupId', 'Group')
      req('department', 'Department / Function')
      if (!e.isManager) req('reportsTo', 'Reports To')
    } else if (section === 'address') {
      const cn = countryNameOf(e.country)
      req('addressLine1', 'Address Line 1')
      fv.checkMaxLength(errs, 'addressLine1', e.addressLine1, 'Address Line 1', fv.ADDRESS_LINE_MAX)
      fv.checkMaxLength(errs, 'addressLine2', e.addressLine2, 'Address Line 2', fv.ADDRESS_LINE_MAX)
      req('country', 'Country')
      if (fv.isBlank(e.state)) errs.state = fv.required(fv.stateLabel(cn))
      req('city', 'City')
      fv.checkMaxLength(errs, 'city', e.city, 'City', fv.CITY_MAX)
      fv.checkMaxLength(errs, 'county', e.county, 'County', fv.COUNTY_MAX)
      fv.checkZip(errs, 'zipCode', e.zipCode, cn)
      if (e.sameAsOffice && fv.isBlank(e.officeLocation)) errs.officeLocation = fv.required('Office Location')
    } else {
      fv.checkPhone(errs, 'telephone', e.telephone, 'Telephone Number', true)
      fv.checkExtension(errs, 'extension', e.extension)
      fv.checkPhone(errs, 'altTelephone', e.altTelephone, 'Alternative Telephone Number')
      fv.checkPhonesDiffer(errs, 'telephone', 'altTelephone', e.telephone, e.altTelephone)
    }
    return errs
  }

  async function saveSection(section: Section) {
    if (!edit || !user) return
    const errs = validate(section, edit)
    setEditErrors(p => ({ ...omitKeys(p, SECTION_KEYS[section]), ...errs }))
    if (Object.keys(errs).length > 0) return
    setSaving(true); setSaveError('')
    try {
      // Only this card's draft is saved; the other cards keep their stored values until they are saved.
      const merged = mergeSection(toEditState(user), edit, section)
      await usersApi.update(Number(id), toPayload(
        merged, permissions,
        // Only the primary section can change the group; other sections keep the existing memberships.
        section === 'primary'
          ? (edit.groupId ? [Number(edit.groupId)] : [])
          : (user.groups?.map(g => g.id) ?? []),
      ))
      if (section === 'primary' && edit.status !== (user.status === 'Active')) {
        await usersApi.updateStatus(Number(id), edit.status ? 'Active' : 'Inactive')
      }
      setEditing(prev => { const n = new Set(prev); n.delete(section); return n })
      loadUser()
    } catch (err: unknown) {
      setSaveError(fv.apiErrorMessage(err, 'Failed to save'))
    } finally { setSaving(false) }
  }

  async function saveRights() {
    if (!user) return
    setSaving(true); setSaveError('')
    try {
      // Rights inherited from the group are always part of what is saved.
      const byScreen = new Map(rightsDraft.map(p => [p.screenId, { ...p }]))
      for (const g of groupPerms) {
        const cur = byScreen.get(g.screenId) ?? { ...g, isViewPermission: false, isCreatePermission: false, isEditPermission: false, isDuplicatePermission: false, isUploadPermission: false, isDownloadPermission: false, isViewSensitiveInfo: false, isAccessSensitiveDoc: false, isApproveReject: false, allAccess: false }
        const m = { ...cur } as PermissionInput
        for (const k of ['isViewPermission', 'isCreatePermission', 'isEditPermission', 'isDuplicatePermission', 'isUploadPermission', 'isDownloadPermission', 'isViewSensitiveInfo', 'isAccessSensitiveDoc', 'isApproveReject'] as const) if (g[k]) m[k] = true
        byScreen.set(g.screenId, m)
      }
      const finalRights = Array.from(byScreen.values())
      await usersApi.update(Number(id), toPayload(toEditState(user), finalRights, user.groups?.map(g => g.id) ?? []))
      setPermissions(finalRights)
      setRightsEditing(false)
    } catch (err: unknown) {
      setSaveError(fv.apiErrorMessage(err, 'Failed to save user rights'))
    } finally { setSaving(false) }
  }

  async function resetPassword() {
    setNotice(''); setSaveError('')
    try {
      await usersApi.resetPassword(Number(id))
      setNotice("A password reset email has been sent to the user's registered email address.")
    } catch (err: unknown) {
      setSaveError(fv.apiErrorMessage(err, 'Unable to send the password reset email'))
    }
  }

  const groupOpts = groups.map(g => ({ value: String(g.id), label: g.groupName }))
  const managerOpts = managers.filter(m => m.id !== user?.id).map(m => ({ value: String(m.id), label: `${m.firstName} ${m.lastName}` }))
  const countryOpts = countries.map(c => ({ value: c.code, label: c.name }))
  const stateOpts = states.map(s => ({ value: s.code, label: s.name }))

  const countryName = user ? (countries.find(c => c.code === user.countryCode)?.name ?? user.countryCode) : ''
  const stateName = user ? (states.find(s => s.code === user.stateCode)?.name ?? user.stateCode) : ''
  const reportsToManager = user?.reportsTo ? managers.find(m => m.id === user.reportsTo) : null
  const managerName = reportsToManager ? `${reportsToManager.firstName} ${reportsToManager.lastName}` : null

  const addressValue: AddressFieldsValue | null = edit ? {
    googleSearch: edit.googleSearch, enterManually: edit.enterManually,
    addressLine1: edit.addressLine1, addressLine2: edit.addressLine2,
    country: edit.country, state: edit.state, city: edit.city, county: edit.county, zipCode: edit.zipCode,
    latitude: edit.latitude, longitude: edit.longitude,
  } : null
  const setAddress = (field: AddressFieldName, value: string | boolean) => {
    if (field === 'country') {
      const country = countryOpts.find(o => o.value === value || o.label === value)?.value ?? String(value)
      setEdit(f => f ? { ...f, country, county: countryNameOf(country) === fv.CANADA ? '' : f.county } : f)
      return
    }
    if (field === 'state') {
      const state = stateOpts.find(o => o.value === value || o.label === value)?.value ?? String(value)
      setF('state', state); return
    }
    setEdit(f => f ? { ...f, [field]: value } : f)
  }

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 240, fontSize: 13, color: '#9ca3af' }}>
      Loading...
    </div>
  )
  if (!user) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 240, fontSize: 13, color: '#9ca3af' }}>
      User not found
    </div>
  )

  const isPrimaryEdit = editing.has('primary')
  const isAddressEdit = editing.has('address')
  const isContactEdit = editing.has('contact')

  const row2: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }
  const view2: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px 24px' }
  const view3: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px 24px' }
  const body: React.CSSProperties = { padding: '2px 20px 20px' }
  const fieldStyle = (key: string): React.CSSProperties =>
    editErrors[key] ? { ...inputStyle, borderColor: '#dc2626' } : inputStyle

  return (
    <div ref={topRef} className="vu-page" style={{ display: 'flex', flexDirection: 'column', minHeight: '100%', background: '#fff' }}>

      {/* Page header */}
      <div style={{ background: '#fff', padding: '16px 20px 12px' }}>
        <div style={{ fontSize: 22, fontWeight: 700, color: '#111827', lineHeight: 1.2 }}>{user.firstName} {user.lastName}</div>
        <div style={{ fontSize: 12, color: '#111827', marginTop: 5 }}><span style={{ color: '#6b7280' }}>User Management</span> / View User</div>
      </div>

      {saveError && (
        <div style={{ margin: '12px 16px 0', padding: '10px 14px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 6, fontSize: 13, color: '#dc2626' }}>
          {saveError}
        </div>
      )}
      {notice && (
        <div style={{ margin: '12px 16px 0', padding: '10px 14px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 6, fontSize: 13, color: '#15803d' }}>
          {notice}
        </div>
      )}

      <div style={{ flex: 1, padding: 16 }}>
        {/* One connected container: primary info on the left, address + contact on the right */}
        <div style={{
          display: 'grid', gridTemplateColumns: '2fr 3fr', background: '#fff',
          border: '1px solid #e5e7eb', borderRadius: 6, marginBottom: 16,
          boxShadow: '0 1px 3px rgba(15,23,42,0.06)',
        }}>

          {/* LEFT: User Primary Information */}
          <div style={{ borderRight: '1px solid #e5e7eb', display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <SectionHead title="User Primary Information">
              {isPrimaryEdit
                ? <EditButtons onCancel={() => cancelEdit('primary')} onSave={() => saveSection('primary')} saving={saving} />
                : <PencilButton onClick={() => startEdit('primary')} />}
            </SectionHead>

            {isPrimaryEdit && edit ? (
              <div style={body}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#e6f7ee', borderRadius: 4, padding: '10px 12px', marginBottom: 16 }}>
                  <span style={{ fontSize: 14, color: '#14532d' }}>User ID -{user.userCode}</span>
                  <span style={{ fontSize: 11, color: '#1f2937' }}>Auto Generated</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <span style={{ fontSize: 14, fontWeight: 700, color: '#111827' }}>Status :</span>
                  <button type="button" onClick={() => setF('status', !edit.status)} aria-pressed={edit.status}
                    style={{
                      position: 'relative', display: 'inline-flex', width: 44, height: 24,
                      borderRadius: 999, border: 'none', cursor: 'pointer',
                      background: edit.status ? '#0B5AA0' : '#d1d5db', transition: 'background 0.2s', padding: 0,
                    }}>
                    <span style={{
                      position: 'absolute', top: 3, left: edit.status ? 23 : 3,
                      width: 18, height: 18, borderRadius: '50%', background: '#fff',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.2)', transition: 'left 0.2s',
                    }} />
                  </button>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <Label>Upload User Profile Image</Label>
                  <div
                    onDragOver={e => { e.preventDefault(); setDragging(true) }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={e => {
                      e.preventDefault(); setDragging(false)
                      const f = e.dataTransfer.files[0]
                      if (f?.type.startsWith('image/')) setImageUrl(URL.createObjectURL(f))
                    }}
                    onClick={() => fileRef.current?.click()}
                    style={{
                      border: `1px dashed ${dragging ? '#0B5AA0' : '#d1d5db'}`, borderRadius: 4, padding: '18px 16px 16px',
                      background: dragging ? '#eff6ff' : '#fafafa', cursor: 'pointer', textAlign: 'center',
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
                    }}>
                    {imageUrl ? (
                      <img src={imageUrl} alt="" style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover' }} />
                    ) : (
                      <>
                        <div style={{ fontSize: 14, color: '#111827', fontWeight: 600 }}>Drag and Drop File Here or Select a File</div>
                        <div style={{ fontSize: 12, color: '#4b5563' }}>Supported formats are PNG, JPEG &amp; GIF.</div>
                        <div style={{ fontSize: 12, color: '#4b5563' }}>File size : 10 KB-10 MB</div>
                        <button type="button" onClick={e => { e.stopPropagation(); fileRef.current?.click() }}
                          className="vi-dz__btn"><UploadIcon /> Browse File</button>
                      </>
                    )}
                  </div>
                  <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }}
                    onChange={e => { const f = e.target.files?.[0]; if (f) setImageUrl(URL.createObjectURL(f)) }} />
                </div>

                <div style={row2}>
                  <div><Label required>First Name</Label><input value={edit.firstName} onChange={e => setF('firstName', e.target.value)} style={fieldStyle('firstName')} /><FieldError msg={editErrors.firstName} /></div>
                  <div><Label>Middle / Initial Name</Label><input value={edit.middleName} onChange={e => setF('middleName', e.target.value)} style={inputStyle} /></div>
                </div>
                <div style={row2}>
                  <div><Label required>Last Name</Label><input value={edit.lastName} onChange={e => setF('lastName', e.target.value)} style={fieldStyle('lastName')} /><FieldError msg={editErrors.lastName} /></div>
                  <div><Label>Suffix</Label><input value={edit.suffix} onChange={e => setF('suffix', e.target.value)} style={inputStyle} /></div>
                </div>
                <div style={row2}>
                  <div>
                    <Label>Date of Birth</Label>
                    <DatePicker large value={edit.dateOfBirth} onChange={v => setF('dateOfBirth', fv.formatDateInput(v))} hasError={Boolean(editErrors.dateOfBirth)} />
                    <FieldError msg={editErrors.dateOfBirth} />
                  </div>
                  <div>
                    <Label required>Gender</Label>
                    <SearchableSelect value={edit.gender} onChange={v => setF('gender', v)} placeholder="Select" appearance="user-reference" searchable={false} options={[{ value: '', label: 'Select' }, ...GENDERS.map(g => ({ value: g, label: g }))]} />
                    <FieldError msg={editErrors.gender} />
                  </div>
                </div>
                <div style={{ marginBottom: 16 }}>
                  <Label required>Works Remotely</Label>
                  <RadioGroup name="remote-edit" value={edit.isRemoteWorking} onChange={v => setF('isRemoteWorking', v)} />
                </div>
                <div style={{ marginBottom: 16 }}>
                  <Label required>Office Location</Label>
                  <SearchableSelect appearance="user-reference" options={officeOpts} value={edit.officeLocation} onChange={v => setF('officeLocation', v)} placeholder="Select..." clearable />
                  <FieldError msg={editErrors.officeLocation} />
                </div>
                <div style={{ marginBottom: 16 }}>
                  <Label required>Group</Label>
                  <SearchableSelect appearance="user-reference" options={groupOpts} value={edit.groupId} onChange={v => setF('groupId', v)} placeholder="Select..." clearable />
                  <FieldError msg={editErrors.groupId} />
                </div>
                <div style={{ marginBottom: 16 }}>
                  <Label required>Department / Function</Label>
                  <SearchableSelect appearance="user-reference" options={DEPARTMENTS} value={edit.department} onChange={v => setF('department', v)} placeholder="Select..." clearable />
                  <FieldError msg={editErrors.department} />
                </div>
                <div style={row2}>
                  <div>
                    <Label required>Is a Manager</Label>
                    <RadioGroup name="manager-edit" value={edit.isManager} onChange={v => setF('isManager', v)} />
                  </div>
                  <div>
                    <Label required={!edit.isManager}>Reports To</Label>
                    <SearchableSelect appearance="user-reference" options={managerOpts} value={edit.reportsTo} onChange={v => setF('reportsTo', v)} placeholder="Select..." clearable />
                    <FieldError msg={editErrors.reportsTo} />
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ ...body, display: 'flex', flexDirection: 'column', flex: 1 }}>
                {/* Photo placeholder (no photo is stored for a user yet) */}
                <div style={{ background: '#f3f5f9', borderRadius: 10, height: 172, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
                  <div style={{ width: 150, height: 150, background: '#d9d9d9', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', overflow: 'hidden' }}>
                    <svg width="105" height="105" viewBox="0 0 24 24" fill="#a8a8a8" aria-hidden="true">
                      <circle cx="12" cy="8" r="4.2" /><path d="M3 24c0-5 4-8.5 9-8.5s9 3.5 9 8.5z" />
                    </svg>
                  </div>
                </div>

                <div style={view2}>
                  <Field label="User ID" value={user.userCode} />
                  <Field label="Status" value={user.status} />
                  <Field label="First Name" value={user.firstName} />
                  <Field label="Middle / Initial Name" value={user.middleName} />
                  <Field label="Last Name" value={user.lastName} />
                  <Field label="Suffix" value={user.suffix} />
                  <Field label="Date of Birth" value={fv.isoToMmddyyyy(user.dateOfBirth)} />
                  <Field label="Gender" value={user.gender} />
                  <Field label="Work Remotely" value={user.isRemoteWorking ? 'Yes' : 'No'} />
                  <Field label="Office Location" value={user.officeLocation} />
                </div>

                <div style={{ margin: '16px 0', borderBottom: '1px solid #eceef2', paddingBottom: 10 }}>
                  <div style={{ fontSize: 12, color: '#374151', marginBottom: 6 }}>Group(s)</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, minHeight: 20 }}>
                    {user.groups?.length
                      ? user.groups.map(g => (
                        <span key={g.id} style={{ padding: '2px 12px', fontSize: 12, border: '1px solid #0B5AA0', color: '#0B5AA0', borderRadius: 3, background: '#fff', fontWeight: 600 }}>{g.groupName}</span>
                      ))
                      : <span style={{ fontSize: 14 }}>-</span>}
                  </div>
                </div>

                <div style={{ marginBottom: 16 }}><Field label="Department / Function" value={user.department} /></div>
                <div style={view2}>
                  <Field label="Is Manager" value={user.isManager ? 'Yes' : 'No'} />
                  <Field label="Reports To" value={managerName || undefined} />
                </div>

                <div style={{ flex: 1 }} />
                <div style={{ background: '#f3f5f9', borderRadius: 4, padding: '16px 14px', marginTop: 20, textAlign: 'center' }}>
                  <button type="button" onClick={resetPassword}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 8, height: 38, padding: '0 32px', fontSize: 14, color: '#0B5AA0', background: '#fff', border: '1px solid #0B5AA0', borderRadius: 4, cursor: 'pointer' }}>
                    <ResetIcon /> Reset User Password
                  </button>
                  <div style={{ fontSize: 12, color: '#111827', marginTop: 12, lineHeight: 1.7 }}>
                    Selecting the Reset User Password will generate an email to the user's registered email with a temporary password and password reset instructions
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT: Address + Contact Details */}
          <div style={{ minWidth: 0 }}>

            <SectionHead title="Address">
              {isAddressEdit
                ? <EditButtons onCancel={() => cancelEdit('address')} onSave={() => saveSection('address')} saving={saving} />
                : <PencilButton onClick={() => startEdit('address')} />}
            </SectionHead>

            {isAddressEdit && edit && addressValue ? (
              <div style={body}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, cursor: 'pointer' }}>
                  <input type="checkbox" checked={edit.sameAsOffice}
                    onChange={e => {
                      setF('sameAsOffice', e.target.checked)
                      if (e.target.checked && !edit.officeLocation) setEditErrors(p => ({ ...p, officeLocation: fv.required('Office Location') }))
                    }}
                    style={{ accentColor: '#0B5AA0', width: 18, height: 18 }} />
                  <span style={{ fontSize: 14, color: '#111827' }}>Same as Office Location</span>
                </label>
                <FieldError msg={editErrors.officeLocation} />
                <AddressFields
                  value={addressValue}
                  onChange={setAddress}
                  countryOptions={countryOpts}
                  stateOptions={stateOpts}
                  disabled={edit.sameAsOffice}
                  countyRequired={false}
                  coordinatesReadOnly={false}
                  errors={editErrors}
                  stateLabel={fv.stateLabel(countryNameOf(edit.country))}
                  zipLabel={fv.zipLabel(countryNameOf(edit.country))}
                />
              </div>
            ) : (
              <div style={body}>
                <div style={{ ...view2, marginBottom: 16 }}>
                  <Field label="Address Line 1" value={user.addressLine1} />
                  <Field label="Address Line 2" value={user.addressLine2} />
                </div>
                <div style={{ ...view3, marginBottom: 16 }}>
                  <Field label="Country" value={countryName || undefined} />
                  <Field label={fv.stateLabel(countryName)} value={stateName || undefined} />
                  <Field label="City" value={user.city} />
                </div>
                <div style={view3}>
                  <Field label="County" value={user.county} />
                  <Field label={fv.zipLabel(countryName)} value={user.zipCode} />
                  <span />
                  <Field label="Latitude" value={user.latitude != null ? String(user.latitude) : undefined} />
                  <Field label="Longitude" value={user.longitude != null ? String(user.longitude) : undefined} />
                </div>
              </div>
            )}

            <div style={{ borderTop: '1px solid #e5e7eb' }}>
              <SectionHead title="Contact Details">
                {isContactEdit
                  ? <EditButtons onCancel={() => cancelEdit('contact')} onSave={() => saveSection('contact')} saving={saving} />
                  : <PencilButton onClick={() => startEdit('contact')} />}
              </SectionHead>

              {isContactEdit && edit ? (
                <div style={body}>
                  <div style={row2}>
                    <div>
                      <Label required>Telephone Number</Label>
                      <PhoneInput value={edit.telephone} onChange={v => setF('telephone', v)} hasError={Boolean(editErrors.telephone)} />
                      <FieldError msg={editErrors.telephone} />
                    </div>
                    <div>
                      <Label>Extension</Label>
                      <input value={edit.extension} onChange={e => setF('extension', fv.digitsOnly(e.target.value, 6))} inputMode="numeric" maxLength={6} style={fieldStyle('extension')} />
                      <FieldError msg={editErrors.extension} />
                    </div>
                  </div>
                  <div style={row2}>
                    <div>
                      <Label>Alternative Telephone Number</Label>
                      <PhoneInput value={edit.altTelephone} onChange={v => setF('altTelephone', v)} hasError={Boolean(editErrors.altTelephone)} />
                      <FieldError msg={editErrors.altTelephone} />
                    </div>
                    <div>
                      <Label required>Email ID</Label>
                      {/* The email is the user's login, so it is shown but not editable here. */}
                      <input type="email" value={edit.email} disabled style={{ ...inputStyle, background: '#dfe1e5', borderColor: '#cdd1d6', color: '#7b8089', cursor: 'not-allowed' }} />
                    </div>
                  </div>
                </div>
              ) : (
                <div style={body}>
                  <div style={view3}>
                    <Field label="Telephone Number" value={user.telephoneNumber} />
                    <Field label="Extension" value={user.extension} />
                    <span />
                    <Field label="Alternative Telephone Number" value={user.altTelephoneNumber} />
                    <Field label="Email ID" value={user.email} />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* User Rights */}
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 6, boxShadow: '0 1px 3px rgba(15,23,42,0.06)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 20px 12px' }}>
            <div>
              <div style={{ fontSize: 19, fontWeight: 700, color: '#111827' }}>
                User - Rights <span className="vu-info" data-tip="A disabled checkbox indicates that you do not have permission to access it">i</span>
              </div>
              <div style={{ fontSize: 13, color: '#111827', marginTop: 4 }}>You can grant access to the system module and their sub-module for the user</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {rightsEditing ? (
                <EditButtons onCancel={() => setRightsEditing(false)} onSave={saveRights} saving={saving} />
              ) : (
                <>
                  <div style={{ position: 'relative' }}>
                    <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}><SearchIcon /></span>
                    <input type="search" value={rightsSearch} onChange={e => setRightsSearch(e.target.value)}
                      placeholder="Enter module or feature name"
                      style={{ ...inputStyle, paddingLeft: 36, width: 450, fontSize: 14, background: '#fff', borderColor: '#9aa3ad' }} />
                  </div>
                  <PencilButton onClick={() => { setRightsDraft([...permissions]); setRightsEditing(true) }} />
                </>
              )}
            </div>
          </div>
          <div style={{ padding: '6px 20px 22px' }}>
            <PermissionsGrid
              legacy
              lockedPermissions={rightsEditing ? groupPerms : undefined}
              modules={modules}
              permissions={rightsEditing ? rightsDraft : permissions}
              onChange={rightsEditing ? setRightsDraft : () => {}}
              readOnly={!rightsEditing}
              searchQuery={rightsSearch}
            />
          </div>
        </div>
      </div>

      {/* Footer */}
      <div style={{ background: '#fff', borderTop: '1px solid #e5e7eb', padding: '12px 20px', display: 'flex', justifyContent: 'flex-end', position: 'sticky', bottom: 0, zIndex: 5 }}>
        <button type="button" onClick={() => navigate('/users')} className="btn-secondary" style={{ fontSize: 14, height: 38, minWidth: 120, padding: '0 20px' }}>
          Back
        </button>
      </div>
      {showTop && (
        <button type="button" className="vu-top" onClick={() => topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })} aria-label="Back to top">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 11 6-6 6 6M6 18l6-6 6 6" /></svg>
          <span>Top</span>
        </button>
      )}
    </div>
  )
}
