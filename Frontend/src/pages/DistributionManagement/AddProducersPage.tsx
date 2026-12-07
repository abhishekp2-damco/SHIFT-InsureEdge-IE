import React, { useState, useRef, useEffect } from 'react';
import { distributionApi as _api } from '../../api/distribution';
import BulkUploadModal from './BulkUploadModal';
import { includeLegacyValue, jurisdictionOptions } from './IntermediaryReferenceData';
import './ProducerCreation.css';
import WizardShell from './WizardShell';
import PhoneCountrySelect, { PHONE_COUNTRY_US } from '../../components/ui/PhoneCountrySelect';
import SearchableSelect from '../../components/ui/SearchableSelect';
import ProducerLicenseInput, { LICENSE_PATTERN, toLicense, validateProducerLicense } from './ProducerLicenseInput';
import { IntermediaryAddressFields } from './IntermediaryAddressFields';
import * as fv from '../../utils/fieldValidation';

import { NoMatchFound } from '../../components/ui/SearchBits';
const WIZARD_STEPS = [
  { n: 1, l1: 'Add',    l2: 'Intermediary Details' },
  { n: 2, l1: 'Assign', l2: 'Rights'               },
  { n: 3, l1: 'Assign', l2: 'Products'             },
  { n: 4, l1: 'Add',    l2: 'Producers'            },
  { n: 5, l1: 'Review', l2: 'and Submit'           },
];

const COUNTRY_OPTS = ['United States', 'Canada'];

const US_STATES = [
  'Alabama','Alaska','Arizona','Arkansas','California','Colorado','Connecticut','Delaware',
  'Florida','Georgia','Hawaii','Idaho','Illinois','Indiana','Iowa','Kansas','Kentucky',
  'Louisiana','Maine','Maryland','Massachusetts','Michigan','Minnesota','Mississippi',
  'Missouri','Montana','Nebraska','Nevada','New Hampshire','New Jersey','New Mexico',
  'New York','North Carolina','North Dakota','Ohio','Oklahoma','Oregon','Pennsylvania',
  'Rhode Island','South Carolina','South Dakota','Tennessee','Texas','Utah','Vermont',
  'Virginia','Washington','West Virginia','Wisconsin','Wyoming',
];

interface NRRow { id: string; state: string; license: string; }

export interface ProducerForm {
  suffix?: string; isManager?: boolean; reportsTo?: string;
  sameAsIntermediary?: boolean; enterManually?: boolean; googleSearch?: string;
  addrLine1?: string; addrLine2?: string; addrCountry?: string; addrState?: string;
  city?: string; county?: string; zipCode?: string; latitude?: string; longitude?: string;
  status: boolean;
  firstName: string; middleName: string; lastName: string;
  country: string; residentState: string;
  licReq: string; combinedLicense: string; plLicense: string; clLicense: string;
  pcLicenseRequirement: string;
  phoneCC: string; phone: string; ext: string; altPhone: string; altExt: string;
  email: string;
  profilePic: File | null;
  nrRows: NRRow[];
}

interface ProducerEntry {
  id: string;
  dbId?: number;
  producerCode?: string;
  draftToken?: string;
  reserving?: boolean;
  reservationError?: string;
  saveMessage?: string;
  expanded: boolean;
  saved: boolean;
  form: ProducerForm;
  errors: Record<string, string>;
}

const DEFAULT_FORM: ProducerForm = {
  status: true, firstName: '', middleName: '', lastName: '',
  country: 'United States', residentState: '', licReq: 'Combined',
  combinedLicense: '', plLicense: '', clLicense: '',
  pcLicenseRequirement: 'Combined',
  phoneCC: '1', phone: '', ext: '', altPhone: '', altExt: '', email: '',
  profilePic: null, nrRows: [],
};

function newProducerDraft(id: string): ProducerEntry {
  return { id, expanded: true, saved: false, form: { ...DEFAULT_FORM, nrRows: [] }, errors: {} };
}

function existingProducerEntry(row: any): ProducerEntry {
  return { id: 'saved-' + row.id, dbId: row.id, producerCode: row.producer_code, saved: true, expanded: false, errors: {},
    form: { ...DEFAULT_FORM, nrRows: [], status: row.status_toggle ?? row.status === 'Active',
      firstName: row.first_name ?? '', middleName: row.middle_name ?? '', lastName: row.last_name ?? '', suffix: row.suffix ?? '',
      country: row.country ?? '', residentState: row.residential_state ?? '', licReq: row.pc_license_requirement ?? row.pc_licence_requirement ?? 'Combined',
      combinedLicense: row.plcl_combined_license ?? '', plLicense: row.pl_license ?? '', clLicense: row.cl_license ?? '',
      phoneCC: row.telephone_number_cc ?? '1', phone: row.telephone_number ?? '', altPhone: row.alt_telephone_number ?? '',
      ext: String(row.extension ?? ''), email: row.email ?? '', isManager: row.is_manager ?? false, reportsTo: String(row.manager_id ?? '') } };
}

function formatUSPhone(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 10);
  if (!d) return '';
  if (d.length <= 3)  return `(${d}`;
  if (d.length <= 6)  return `(${d.slice(0,3)}) ${d.slice(3)}`;
  return `(${d.slice(0,3)}) ${d.slice(3,6)}-${d.slice(6)}`;
}

function blockNonDigit(e: React.KeyboardEvent<HTMLInputElement>) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const allowed = ['Backspace','Delete','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Tab','Home','End'];
  if (!allowed.includes(e.key) && !/^\d$/.test(e.key)) e.preventDefault();
}

function PhoneField({ value, onChange, hasError }: { value: string; onChange: (v: string) => void; hasError?: boolean }) {
  const [country, setCountry] = useState(PHONE_COUNTRY_US);
  return (
    <div className={`ph-wrap${hasError ? ' ph-wrap--err' : ''}`}>
      <PhoneCountrySelect value={country} onChange={setCountry} />
      <input className="ph-input" type="tel" value={value}
        onChange={e => onChange(formatUSPhone(e.target.value))}
        onKeyDown={blockNonDigit} placeholder="(###) ###-####" maxLength={14} />
    </div>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" className={`prod-toggle${checked ? ' prod-toggle--on' : ''}`}
      onClick={() => onChange(!checked)}>
      <span className="prod-toggle__thumb" />
    </button>
  );
}

function ClearSelect({ value, onChange, options, placeholder, disabled }: {
  value: string; onChange: (v: string) => void; options: string[];
  placeholder?: string; disabled?: boolean;
}) {
  return (
    <div className="cs-wrap">
      <select className={`cs-select${disabled ? ' cs-select--dis' : ''}`} value={value}
        onChange={e => onChange(e.target.value)} disabled={disabled}>
        <option value="">{placeholder ?? 'Select...'}</option>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
      {value && !disabled && <button className="cs-clear" type="button" onClick={() => onChange('')}>×</button>}
      <span className="cs-arrow">▼</span>
    </div>
  );
}

function Err({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <span className="ferr"><span className="ferr__ico">⊘</span>{msg}</span>;
}

// QA §2 standard messages (D1-27). Licenses are optional but must be alphanumeric (D1-29/30).
export function getProducerErrors(form: ProducerForm): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.firstName.trim()) errors.firstName = fv.required('First Name');
  if (!form.lastName.trim()) errors.lastName = fv.required('Last Name');
  if (!form.country.trim()) errors.country = fv.required('Country');
  if (!form.residentState) errors.residentState = fv.required(`Resident ${fv.stateLabel(form.country)}`);
  if (form.licReq === 'Combined') {
    const error = validateProducerLicense(form.combinedLicense);
    if (error) errors.combinedLicense = error;
  }
  if (form.licReq === 'Separate') {
    const plError = validateProducerLicense(form.plLicense);
    const clError = validateProducerLicense(form.clLicense);
    if (plError) errors.plLicense = plError;
    if (clError) errors.clLicense = clError;
  }
  fv.checkPhone(errors, 'phone', form.phone, 'Telephone Number', true);
  fv.checkExtension(errors, 'ext', form.ext);
  fv.checkPhone(errors, 'altPhone', form.altPhone, 'Alternative Telephone Number');
  fv.checkPhonesDiffer(errors, 'phone', 'altPhone', form.phone, form.altPhone);
  fv.checkEmail(errors, 'email', form.email, 'Email ID', true);
  return errors;
}

function EditIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
    </svg>
  );
}

function TrashIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/>
      <path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
    </svg>
  );
}

interface ProducerCardProps {
  standalone?: boolean;
  intermediaryId?: number;
  managers?: { id: number; name: string }[];
  saving?: boolean;
  producer: ProducerEntry;
  index: number;
  savedNames: string[];
  countryOpts: string[];
  onRetryReservation?: (id: string) => void;
  onUpdate: (id: string, patch: Partial<ProducerForm>) => void;
  onValidateSave: (id: string) => void;
  onToggleExpand: (id: string) => void;
  onDelete: (id: string) => void;
  onOpenAddNR: (id: string) => void;
  onRemoveNR: (producerId: string, nrId: string) => void;
  onEditNR: (producerId: string, row: NRRow) => void;
}

function ProducerCard({
  producer, index, savedNames, countryOpts, standalone = false, intermediaryId, managers = [], saving = false,
  onUpdate, onValidateSave, onToggleExpand, onDelete, onOpenAddNR, onRemoveNR, onEditNR, onRetryReservation,
}: ProducerCardProps) {
  const { id, expanded, saved, form, errors } = producer;
  const sf = (k: keyof ProducerForm, v: unknown) => onUpdate(id, { [k]: v } as Partial<ProducerForm>);
  const picRef = useRef<HTMLInputElement>(null);
  const displayName = [form.firstName, form.middleName, form.lastName].filter(Boolean).join(' ') || `Producer ${index + 1}`;

  const [stateSearch, setStateSearch] = useState('');
  const [nrSort, setNrSort] = useState<{ key: 'state' | 'license'; dir: 1 | -1 } | null>(null);
  const toggleNrSort = (key: 'state' | 'license') => setNrSort(p => (p && p.key === key ? { key, dir: p.dir === 1 ? -1 : 1 } : { key, dir: 1 }));
  const [pictureUrl, setPictureUrl] = useState('');
  const [detailError, setDetailError] = useState('');
  const [copyingAddress, setCopyingAddress] = useState(false);
  useEffect(() => {
    if (!form.profilePic) { setPictureUrl(''); return; }
    const url = URL.createObjectURL(form.profilePic);
    setPictureUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [form.profilePic]);

  function selectPicture(file?: File) {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/gif'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      setDetailError('Choose a PNG, JPEG or GIF file up to 10 MB.'); return;
    }
    setDetailError(''); sf('profilePic', file);
  }

  async function copyIntermediaryAddress(checked: boolean) {
    if (!checked) { sf('sameAsIntermediary', false); return; }
    setCopyingAddress(true); setDetailError('');
    try {
      let row: any;
      if (intermediaryId) row = await _api.address.get(intermediaryId);
      else {
        const f = JSON.parse(sessionStorage.getItem('shift_step1') || '{}')?.form ?? {};
        row = f.addrLine1 ? { address_line1: f.addrLine1, address_line2: f.addrLine2, country: f.addrCountry, state: f.addrState, city: f.city,
          county: f.county, zip_code: f.zipCode, latitude: f.latitude, longitude: f.longitude } : null;
      }
      if (!row) throw new Error('No intermediary address is available.');
      onUpdate(id, { sameAsIntermediary: true, enterManually: false,
        addrLine1: row.address_line1 ?? '', addrLine2: row.address_line2 ?? '',
        addrCountry: row.country ?? '', addrState: row.state ?? '', city: row.city ?? '',
        county: row.county ?? '', zipCode: row.zip_code ?? '', latitude: String(row.latitude ?? ''), longitude: String(row.longitude ?? '') });
    } catch { setDetailError('The intermediary address could not be loaded. Enter the address manually.'); }
    finally { setCopyingAddress(false); }
  }

  function inputField(key: keyof ProducerForm, label: string, required = false, disabled = false) {
    return <label className="pc-field" key={key}><span>{required && <span className="req">* </span>}{label}</span>
      <input className={errors[key] ? 'fi fi--err' : 'fi'} aria-required={required} disabled={disabled}
        value={String(form[key] ?? '')} onChange={event => sf(key, event.target.value)} />
      <Err msg={errors[key]} />
    </label>;
  }
  const manualDisabled = !form.enterManually || !!form.sameAsIntermediary;
  const filteredStates = form.nrRows.filter(row => (row.state + ' ' + row.license).toLowerCase().includes(stateSearch.trim().toLowerCase()));
  const visibleStates = nrSort ? [...filteredStates].sort((a, b) => a[nrSort.key].localeCompare(b[nrSort.key]) * nrSort.dir) : filteredStates;

  return <section className="pc-card" id={id} aria-label={displayName}>
    <header className="pc-card-header">
      <button type="button" className="pc-expand" aria-expanded={expanded} onClick={() => onToggleExpand(id)}><span aria-hidden="true">{expanded ? '\u2296' : '\u2295'}</span> {displayName}</button>
      {!producer.dbId && index > 0 && <button type="button" aria-label="Remove unsaved producer" onClick={() => onDelete(id)}><TrashIcon /></button>}
    </header>
    {expanded && <>
      <fieldset className="pc-details" disabled={saving || saved}>
        <section className="pc-primary">
          <h2>Producer Primary Information</h2>
          <div className="pc-generated"><span>Producer ID - {producer.producerCode || (producer.reserving ? 'Generating...' : standalone ? 'Unavailable' : 'Auto Generated')}</span><small>Auto Generated</small></div>
          {producer.reservationError && <p role="alert" className="ferr">{producer.reservationError} <button type="button" disabled={producer.reserving} onClick={() => onRetryReservation?.(id)}>Retry ID</button></p>}
          <div className="pc-status">Status: <Toggle checked={form.status} onChange={value => sf('status', value)} /></div>
          <p className="pc-picture-label">Upload Producer Profile Picture</p>
          <div className="pc-upload" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); if (!saving && !saved) selectPicture(event.dataTransfer.files[0]); }}>
            {pictureUrl && <img src={pictureUrl} alt="Selected producer profile" />}
            <span>Drag and Drop File Here or Select a File</span>
            <small>Supported formats are PNG, JPEG &amp; GIF.<br />File size: up to 10 MB</small>
            <button type="button" onClick={() => picRef.current?.click()}>Browse File</button>
            <input ref={picRef} type="file" accept="image/png,image/jpeg,image/gif" hidden onChange={event => selectPicture(event.target.files?.[0])} />
          </div>
          <div className="pc-grid">
            {inputField('firstName', 'First Name', true)}{inputField('middleName', 'Middle / Initial Name')}
            {inputField('lastName', 'Last Name', true)}{inputField('suffix', 'Suffix')}
            <label className="pc-field"><span><span className="req">* </span>Country</span><SearchableSelect appearance="user-reference" clearable options={countryOpts.map(o => ({ value: o, label: o }))} value={form.country}
              onChange={country => onUpdate(id, { country, residentState: '' })} /><Err msg={errors.country} /></label>
            <label className="pc-field"><span><span className="req">* </span>Resident State</span><SearchableSelect appearance="user-reference" clearable options={includeLegacyValue(jurisdictionOptions(form.country), form.residentState).map(o => ({ value: o, label: o }))}
              value={form.residentState} onChange={value => sf('residentState', value)} /><Err msg={errors.residentState} /></label>
            <label className="pc-field"><span><span className="req">* </span>P&amp;C Licensing Requirement</span><select value={form.licReq} onChange={event => sf('licReq', event.target.value)}>
              <option value="">Select...</option><option>Separate</option><option>Combined</option></select></label><span />
            {form.licReq === 'Combined' ? <><label className="pc-field"><span>P&amp;C Combined License</span><ProducerLicenseInput className="fi" value={form.combinedLicense} onChange={value => sf('combinedLicense', value)} /><Err msg={errors.combinedLicense} /></label><span /></>
              : <>{(['plLicense', 'clLicense'] as const).map(key => <label className="pc-field" key={key}><span>{key === 'plLicense' ? 'PL License' : 'CL License'}</span><ProducerLicenseInput className="fi" value={form[key]} onChange={value => sf(key, value)} /><Err msg={errors[key]} /></label>)}</>}
            <div className="pc-field"><span><span className="req">* </span>Is a Manager</span><div className="pc-radio">{[true, false].map(value => <label key={String(value)}><input type="radio" name={`manager-${id}`} checked={!!form.isManager === value} onChange={() => onUpdate(id, { isManager: value, reportsTo: '' })} />{value ? 'Yes' : 'No'}</label>)}</div></div>
            <div className="pc-field"><span><span className="req">* </span>Reports To</span><SearchableSelect appearance="user-reference" emptyText="There are no options to show." disabled={!!form.isManager}
              options={managers.map(manager => ({ value: String(manager.id), label: manager.name }))} value={String(form.reportsTo || '')} onChange={value => sf('reportsTo', value)} /></div>
          </div>
        </section>
        <section className="pc-contact">
          <h2>Contact Details</h2>
          <div className="pc-grid pc-contact-grid">
            <label className="pc-field"><span><span className="req">* </span>Telephone Number</span><PhoneField value={form.phone} onChange={value => sf('phone', value)} hasError={!!errors.phone} /><Err msg={errors.phone} /></label>
            {inputField('ext', 'Extension')}
            <label className="pc-field"><span>Alternative Telephone Number</span><PhoneField value={form.altPhone} onChange={value => sf('altPhone', value)} hasError={!!errors.altPhone} /><Err msg={errors.altPhone} /></label>
            <label className="pc-field"><span><span className="req">* </span>Email ID</span><input className="fi" type="email" value={form.email} onChange={event => sf('email', event.target.value)} /><Err msg={errors.email} /></label>
          </div>
          <div className="pc-address-header"><h2>Office Address</h2><label><input type="checkbox" disabled={copyingAddress} checked={!!form.sameAsIntermediary} onChange={event => void copyIntermediaryAddress(event.target.checked)} />Same as Intermediary Location</label></div>
          <IntermediaryAddressFields
            value={{ googleSearch: form.googleSearch || '', enterManually: !!form.enterManually, addrLine1: form.addrLine1 || '', addrLine2: form.addrLine2 || '', addrCountry: form.addrCountry || 'United States', addrState: form.addrState || '', city: form.city || '', county: form.county || '', zipCode: form.zipCode || '', latitude: form.latitude || '', longitude: form.longitude || '' }}
            errors={errors}
            disabled={!!form.sameAsIntermediary}
            coordinatesReadOnly={false}
            onChange={(field, value) => onUpdate(id, { [field]: value })}
          />
          {detailError && <p className="ferr" role="alert">{detailError}</p>}
        </section>
      </fieldset>
      <section className="pc-nr"><h2>Non-Resident State(s)</h2><div className="pc-nr-controls"><input type="search" aria-label="Search by state or License" placeholder="Search by state or License" value={stateSearch} onChange={event => setStateSearch(event.target.value)} /><button disabled={saving || saved} type="button" onClick={() => onOpenAddNR(id)}>+ Add State</button></div>
        {visibleStates.length === 0 ? <p className="pc-empty">{stateSearch.trim() && form.nrRows.length > 0 ? <NoMatchFound /> : 'No Data Available'}</p> : <table className="nr-table pc-nr-table"><thead><tr><th className="nr-th-act">Actions</th><th><span className="nr-th-sort">State Name<button type="button" className="nr-sortbtn" aria-label="Sort by state" onClick={() => toggleNrSort('state')}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 20V5M4 9l4-4 4 4M16 4v15M12 15l4 4 4-4" /></svg></button></span></th><th><span className="nr-th-sort">License Number<button type="button" className="nr-sortbtn" aria-label="Sort by license" onClick={() => toggleNrSort('license')}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 20V5M4 9l4-4 4 4M16 4v15M12 15l4 4 4-4" /></svg></button></span></th></tr></thead><tbody>{visibleStates.map(row => <tr key={row.id}><td className="nr-act"><button type="button" className="nr-ibtn" disabled={saving || saved} aria-label={`Edit ${row.state}`} onClick={() => onEditNR(id, row)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1zM14 7l3 3" /></svg></button><button type="button" className="nr-ibtn" disabled={saving || saved} aria-label={`Remove ${row.state}`} onClick={() => onRemoveNR(id, row.id)}><TrashIcon size={16} /></button></td><td>{row.state}</td><td>{row.license}</td></tr>)}</tbody></table>}
      </section>
      {producer.saveMessage && <p className="pc-save-message" role="status">{producer.saveMessage}</p>}
      <footer className="pc-save"><button type="button" disabled={saving || saved || (standalone && !producer.draftToken)} onClick={() => onValidateSave(id)}>{saving ? 'Saving...' : saved ? 'Saved' : 'Save'}</button></footer>
    </>}
  </section>;

}

// Reuses the same create endpoint and field contract as View Intermediary.
// The backend assigns both the database ID and the display producer code.
export async function createStandaloneProducer(intermediaryId: number, form: ProducerForm, draftToken?: string) {
  let os_user_id: number | null = null;
  try {
    const user = await _api.users.create({ email: form.email, name: [form.firstName, form.lastName].filter(Boolean).join(' ') });
    os_user_id = user.id;
  } catch { /* Existing user setup is non-fatal to producer creation. */ }
  const created = await _api.producers.create({
    ...(draftToken ? { producer_draft_token: draftToken } : {}),
    intermediary_id: intermediaryId, status: form.status ? 'Active' : 'Inactive', status_toggle: form.status,
    first_name: form.firstName, middle_name: form.middleName || null, last_name: form.lastName, suffix: form.suffix || null,
    pc_licence_requirement: form.licReq, country: form.country, residential_state: form.residentState,
    pl_license: form.licReq === 'Separate' ? form.plLicense : null,
    cl_license: form.licReq === 'Separate' ? form.clLicense : null,
    plcl_combined_license: form.licReq === 'Combined' ? form.combinedLicense : null,
    telephone_number_cc: form.phoneCC ? '+' + form.phoneCC.replace(/^\+/, '') : null,
    telephone_number: form.phone, alt_telephone_number_cc: form.altPhone ? '+1' : null,
    alt_telephone_number: form.altPhone || null, extension: form.ext ? Number(form.ext) : null,
    email: form.email, is_manager: form.isManager ?? false,
    manager_id: !form.isManager && form.reportsTo ? Number(form.reportsTo) : null, os_user_id,
    address: form.addrLine1 ? { address_line1: form.addrLine1, address_line2: form.addrLine2 || '',
      country: form.addrCountry || 'United States', state: form.addrState || '', city: form.city || '', county: form.county || '',
      zip_code: form.zipCode || '', latitude: form.latitude || null, longitude: form.longitude || null } : null,
    nr_states: form.nrRows.map(row => ({ state: row.state, license_number: row.license })),
  });
  const warnings: string[] = [];
  if (form.profilePic) warnings.push('The profile picture is a local preview; this API does not support picture uploads.');
  return { created, warnings };
}

export default function AddProducersPage({ onBack, onNext, intermediaryId, addRequests = 1 }: { onBack: () => void; onNext?: () => void; intermediaryId?: number; addRequests?: number }) {
  const standalone = intermediaryId !== undefined;
  const [managers, setManagers] = useState<{ id: number; name: string }[]>([]);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [savingIds, setSavingIds] = useState<string[]>([]);
  const inFlight = useRef(new Set<string>());
  const nextDraftKey = useRef(1);
  const seenAddRequests = useRef(0);
  const reservationQueue = useRef<Promise<void>>(Promise.resolve());
  const [producers, setProducers] = useState<ProducerEntry[]>(() => standalone ? [] : [newProducerDraft('draft-0')]);
  const [countryOpts] = useState(COUNTRY_OPTS);
  const [toast, setToast] = useState<{ msg: string; type: 'info' | 'error' } | null>(null);
  const [addNRFor, setAddNRFor] = useState<string | null>(null);
  const [editNRId, setEditNRId] = useState<string | null>(null);
  const [modalNR, setModalNR] = useState({ state: '', license: '' });
  const [modalNRErr, setModalNRErr] = useState<{ state?: string; license?: string }>({});
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const mainRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (standalone) return;
    try {
      const saved = sessionStorage.getItem('shift_step4');
      if (saved) {
        const r = JSON.parse(saved);
        if (Array.isArray(r) && r.length > 0) setProducers(r);
      }
    } catch { /* ignore */ }
  }, [standalone]);

  useEffect(() => {
    if (intermediaryId === undefined) return;
    let cancelled = false;
    _api.producers.listByIntermediary(intermediaryId).then(rows => {
      if (!cancelled) {
        setManagers(rows.map(row => ({ id: row.id, name: [row.first_name, row.middle_name, row.last_name].filter(Boolean).join(' ') })));
        setProducers(previous => [...rows.filter(row => !previous.some(entry => entry.dbId === row.id)).map(existingProducerEntry), ...previous]);
      }
    }).catch(() => { if (!cancelled) setToast({ msg: 'Reports To options could not be loaded.', type: 'error' }); });
    return () => { cancelled = true; };
  }, [intermediaryId]);

  function showToast(msg: string, type: 'info' | 'error' = 'info') {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }

  function updateProducer(id: string, patch: Partial<ProducerForm>) {
    const normalized = patch.ext !== undefined ? { ...patch, ext: fv.digitsOnly(patch.ext, 6) } : patch;
    setProducers(p => p.map(e => {
      if (e.id !== id) return e;
      const form = { ...e.form, ...normalized };
      // D1-28: once errors are showing, re-validate so each one clears as soon as it's fixed.
      return { ...e, form, errors: Object.keys(e.errors).length ? getProducerErrors(form) : e.errors };
    }));
  }

  function toggleExpand(id: string) {
    setProducers(p => p.map(e => e.id !== id ? e : { ...e, expanded: !e.expanded }));
  }

  async function validateAndSave(id: string) {
    const entry = producers.find(e => e.id === id);
    if (!entry || inFlight.current.has(id) || (standalone && entry.dbId)) return;
    if (standalone && !entry.draftToken) return;
    const errs = getProducerErrors(entry.form);
    if (Object.keys(errs).length > 0) {
      setProducers(p => p.map(e => e.id !== id ? e : { ...e, errors: errs }));
      showToast('Please fix the errors before saving.', 'error');
      return;
    }
    if (standalone && intermediaryId !== undefined) {
      inFlight.current.add(id); setSavingIds(previous => [...previous, id]);
      try {
        const { created, warnings } = await createStandaloneProducer(intermediaryId, entry.form, entry.draftToken);
        setProducers(previous => previous.map(item => item.id !== id ? item : { ...item, dbId: created.id,
          producerCode: created.producer_code, saved: true, errors: {}, saveMessage: ['Producer saved.', ...warnings].join(' ') }));
        setManagers(previous => [...previous, { id: created.id, name: [entry.form.firstName, entry.form.lastName].join(' ') }]);
      } catch (error: any) {
        setProducers(previous => previous.map(item => item.id !== id ? item : { ...item, saveMessage: error.response?.data?.error || 'Producer could not be saved. Please try again.' }));
      } finally {
        inFlight.current.delete(id); setSavingIds(previous => previous.filter(value => value !== id));
      }
      return;
    }
    setProducers(p => p.map(e => e.id !== id ? e : { ...e, saved: true, expanded: false, errors: {} }));
  }

  function saveAndNext() {
    const validated = producers.map(producer => {
      const errors = getProducerErrors(producer.form);
      return Object.keys(errors).length > 0
        ? { ...producer, saved: false, expanded: true, errors }
        : { ...producer, errors: {} };
    });
    if (validated.some(producer => Object.keys(producer.errors).length > 0)) {
      setProducers(validated);
      showToast('Please fix the errors before saving.', 'error');
      return;
    }

    try {
      const serializable = validated.map(p => ({ ...p, form: { ...p.form, profilePic: null } }));
      sessionStorage.setItem('shift_step4', JSON.stringify(serializable));
    } catch { /* ignore */ }
    onNext?.();
  }

  function reserveDraftId(id: string) {
    if (intermediaryId === undefined) return;
    setProducers(previous => previous.map(entry => entry.id === id ? { ...entry, reserving: true, reservationError: undefined } : entry));
    // Serial requests preserve card order even when Add is clicked rapidly.
    reservationQueue.current = reservationQueue.current.then(async () => {
      try {
        const reservation = await _api.producers.reserveId(intermediaryId);
        setProducers(previous => previous.map(entry => entry.id === id ? { ...entry, reserving: false,
          producerCode: reservation.producer_code, draftToken: reservation.producer_draft_token } : entry));
      } catch (error: any) {
        setProducers(previous => previous.map(entry => entry.id === id ? { ...entry, reserving: false,
          reservationError: error.response?.data?.error || 'Producer ID could not be generated.' } : entry));
      }
    });
  }

  function addProducer() {
    // Construct the draft outside the updater: React StrictMode may invoke updaters twice.
    let key: string;
    do { key = 'draft-' + nextDraftKey.current++; } while (producers.some(entry => entry.id === key));
    const draft = newProducerDraft(key);
    setProducers(previous => [...previous, draft]);
    if (standalone) reserveDraftId(draft.id);
  }

  useEffect(() => {
    if (!standalone) return;
    while (seenAddRequests.current < addRequests) {
      seenAddRequests.current++;
      addProducer();
    }
  }, [standalone, addRequests]);

  function openEditNR(producerId: string, row: NRRow) {
    setEditNRId(row.id);
    setAddNRFor(producerId);
    setModalNR({ state: row.state, license: row.license });
    setModalNRErr({});
  }

  function openAddNR(producerId: string) {
    setEditNRId(null);
    setAddNRFor(producerId);
    setModalNR({ state: '', license: '' });
    setModalNRErr({});
  }

  function closeAddNR() { setAddNRFor(null); setEditNRId(null); }

  function saveNR() {
    const errs: { state?: string; license?: string } = {};
    if (!modalNR.state) errs.state = fv.required('State');
    if (!modalNR.license.trim()) errs.license = fv.required('License');
    else if (!LICENSE_PATTERN.test(modalNR.license)) errs.license = fv.invalid('License');
    if (standalone) { const licenseError = validateProducerLicense(modalNR.license); if (licenseError) errs.license = licenseError; }
    if (addNRFor) {
      const entry = producers.find(e => e.id === addNRFor);
      if (entry && entry.form.nrRows.some(r => r.state === modalNR.state && r.id !== editNRId)) {
        errs.state = 'This state is already added.';
      }
    }
    setModalNRErr(errs);
    if (Object.keys(errs).length) return;
    if (!addNRFor) return;
    const nrRow: NRRow = { id: editNRId ?? String(Date.now()), state: modalNR.state, license: modalNR.license };
    setProducers(p => p.map(e => e.id !== addNRFor ? e : {
      ...e, form: { ...e.form, nrRows: editNRId ? e.form.nrRows.map(r => (r.id === editNRId ? nrRow : r)) : [...e.form.nrRows, nrRow] },
    }));
    closeAddNR();
  }

  function removeNR(producerId: string, nrId: string) {
    setProducers(p => p.map(e => e.id !== producerId ? e : {
      ...e, form: { ...e.form, nrRows: e.form.nrRows.filter(r => r.id !== nrId) },
    }));
  }

  function getSavedNames(producerId: string): string[] {
    return producers.filter(e => e.id !== producerId && e.saved)
      .map(e => [e.form.firstName, e.form.middleName, e.form.lastName].filter(Boolean).join(' '));
  }

  function handleDeleteClick(id: string) { setDeleteConfirmId(id); }
  function handleConfirmDelete() {
    if (deleteConfirmId) setProducers(p => p.filter(e => e.id !== deleteConfirmId));
    setDeleteConfirmId(null);
  }
  function handleCancelDelete() { setDeleteConfirmId(null); }

  const toastEl = toast && (
    <div className={`prod-toast prod-toast--${toast.type}`}>
      <span className="prod-toast__icon">{toast.type === 'info' ? '!' : '✕'}</span>
      <span>{toast.msg}</span>
      <button className="prod-toast__close" onClick={() => setToast(null)}>×</button>
    </div>
  );
  const overlays = (
    <>
      {showBulkUpload && <BulkUploadModal onClose={() => setShowBulkUpload(false)} />}
      {/* Add Non-Resident State modal */}
      {addNRFor && (
        <div className="nrm-overlay" onClick={closeAddNR}>
          <div className="nrm" onClick={e => e.stopPropagation()}>
            <div className="nrm__hdr">
              <h3 className="nrm__title">{editNRId ? 'Edit' : 'Add'} Non-Resident State(s)</h3>
              <button className="nrm__close" type="button" aria-label="Close" onClick={closeAddNR}><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
            </div>
            <div className="nrm__body">
              <div className="fc fg-mb">
                <label className="fl"><span className="req">*</span> Non-Resident State</label>
                <div className="sw">
                  <select className={`fs${modalNRErr.state ? ' fi--err' : ''}`}
                    value={modalNR.state} onChange={e => setModalNR(p => ({ ...p, state: e.target.value }))}>
                    <option value="">Select...</option>
                    {US_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <span className="sw__arr">▼</span>
                </div>
                {modalNRErr.state && <span className="ferr">{modalNRErr.state}</span>}
              </div>
              <div className="fc">
                <label className="fl"><span className="req">*</span> License Number</label>
                <input className={`fi${modalNRErr.license ? ' fi--err' : ''}`}
                  value={modalNR.license} maxLength={10} onChange={e => setModalNR(p => ({ ...p, license: toLicense(e.target.value) }))} />
                {modalNRErr.license && <span className="ferr">{modalNRErr.license}</span>}
              </div>
            </div>
            <div className="nrm__foot">
              <button className="nrm-btn nrm-btn--outline" type="button" onClick={closeAddNR}>Cancel</button>
              <button className="nrm-btn nrm-btn--primary" type="button" onClick={saveNR}>Save</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {deleteConfirmId && (
        <div className="overlay" onClick={handleCancelDelete}>
          <div className="prod-del-modal" onClick={e => e.stopPropagation()}>
            <div className="prod-del-modal__icon-wrap">
              <TrashIcon size={36} />
            </div>
            <h3 className="prod-del-modal__title">Are you sure you want to delete this?</h3>
            <p className="prod-del-modal__desc">
              This Action cannot be undone. Please confirm if you want to proceed
            </p>
            <div className="prod-del-modal__foot">
              <button className="prod-del-modal__btn prod-del-modal__btn--keep"
                onClick={handleCancelDelete}>No, Keep It</button>
              <button className="prod-del-modal__btn prod-del-modal__btn--del"
                onClick={handleConfirmDelete}>Yes, Delete</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
  const listAndActions = (
    <>
      {/* Producer cards */}
      <div className="prod-list">
        {producers.map((prod, idx) => (
          <ProducerCard
            key={prod.id}
            producer={prod}
            standalone={standalone}
            intermediaryId={intermediaryId}
            managers={managers}
            saving={savingIds.includes(prod.id)}
            index={idx}
            savedNames={getSavedNames(prod.id)}
            countryOpts={countryOpts}
            onRetryReservation={reserveDraftId}
            onUpdate={updateProducer}
            onValidateSave={validateAndSave}
            onToggleExpand={toggleExpand}
            onDelete={handleDeleteClick}
            onOpenAddNR={openAddNR}
            onRemoveNR={removeNR}
            onEditNR={openEditNR}
          />
        ))}
      </div>

      {/* Action buttons */}
      <div className="prod-actions">
        <button className="prod-btn-bulk" type="button"
          onClick={() => standalone ? setShowBulkUpload(true) : showToast('Functionality Coming Soon', 'info')}>
          ↑ Producer Bulk Upload
        </button>
        <button className="prod-btn-add" type="button" onClick={addProducer}>
          + Add Producers
        </button>
      </div>

      <div style={{ height: 76 }} />
    </>
  );

  if (!standalone) return (
    <>
      {toastEl}
      <WizardShell activeStep={4} onBack={onBack} className="pc-page pc-wizard" footer={<>
        <button type="button" className="btn-secondary" disabled={savingIds.length > 0} onClick={onBack}>Previous</button>
        <button type="button" className="btn-primary" onClick={saveAndNext}>Save &amp; Next</button>
      </>}>
        {listAndActions}
        {overlays}
      </WizardShell>
    </>
  );

  return (
    <>
      {toastEl}
      <main className="wi-main pc-page" ref={mainRef}>
        {listAndActions}
        <div style={{ height: 76 }} />
        <button className="float-top" type="button"
          onClick={() => mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}>
          <span style={{ fontSize: 16 }}>⌃</span>
          <span style={{ fontSize: 9 }}>Top</span>
        </button>
        <div className="fixed-footer">
          <button className="prod-footer-prev" type="button" disabled={savingIds.length > 0} onClick={onBack}>Back</button>
        </div>
        {overlays}
      </main>
    </>
  );
}
