import React, { useState, useRef, useEffect } from 'react';
import { distributionApi as api } from '../../api/distribution';
import SearchableSelect from '../../components/ui/SearchableSelect';
import PhoneCountrySelect, { PHONE_COUNTRY_US } from '../../components/ui/PhoneCountrySelect';
import { IntermediaryAddressFields } from './IntermediaryAddressFields';
import IntermediaryTypeSelect from './IntermediaryTypeSelect';
import { LICENSE_PATTERN, toLicense } from './ProducerLicenseInput';
import * as fv from '../../utils/fieldValidation';
import {
  INTERMEDIARY_COUNTRIES,
  US_STATES,
  includeLegacyValue,
  jurisdictionOptions,
  toSelectOptions,
} from './IntermediaryReferenceData';

const WIZARD_STEPS = [
  { n: 1, l1: 'Add',    l2: 'Intermediary Details' },
  { n: 2, l1: 'Assign', l2: 'Rights'               },
  { n: 3, l1: 'Assign', l2: 'Products'             },
  { n: 4, l1: 'Add',    l2: 'Producers'            },
  { n: 5, l1: 'Review', l2: 'and Submit'           },
];

const LEGAL_ENTITY_OPTS = ['Corporation', 'Limited Liability Company', 'Partnership', 'Sole Proprietorship'];

interface Contact {
  id: string; persistedId?: number; isAlsoProducer: boolean;
  name: string; title: string; email: string;
  phone: string; extension: string; altPhone: string;
}

interface NRState { id: string; persistedId?: number; state: string; license: string; }

interface Form {
  status: boolean; allowFPV: boolean;
  name: string; dba: string; legalEntity: string; federalTaxId: string;
  intermediaryType: string; country: string; residentState: string; licenseNumber: string;
  googleSearch: string; enterManually: boolean;
  addrLine1: string; addrLine2: string; addrCountry: string; addrState: string;
  city: string; county: string; zipCode: string; latitude: string; longitude: string;
  businessName: string; disbursementEmail: string;
  addressId?: number;
}

const EMPTY_FORM: Form = {
  status: false, allowFPV: true,
  name: '', dba: '', legalEntity: '', federalTaxId: '', intermediaryType: '',
  country: '', residentState: '', licenseNumber: '',
  googleSearch: '', enterManually: false,
  addrLine1: '', addrLine2: '', addrCountry: 'United States', addrState: '',
  city: '', county: '', zipCode: '', latitude: '', longitude: '',
  businessName: '', disbursementEmail: '',
};

function normalizeCountry(value: string | null | undefined): string {
  if (!value) return '';
  const v = String(value).trim();
  if (/^(usa|us|u\.s\.|united states of america)$/i.test(v)) return 'United States';
  return v;
}

function uniqueOptions(options: readonly string[], current: string): string[] {
  return current && !options.includes(current) ? [current, ...options] : [...options];
}

async function loadIntermediaryStep1(id: number) {
  const [details, address, contacts, nrStates] = await Promise.all([
    api.intermediaries.get(id).catch(() => null),
    api.address.get(id).catch(() => null),
    api.contacts.list(id).catch(() => []),
    api.nrStates.list(id).catch(() => []),
  ]);

  const form: Form = {
    ...EMPTY_FORM,
    status: (details?.status ?? 'Active') !== 'Inactive',
    allowFPV: details?.allow_full_producer_visibility ?? true,
    name: details?.intermediary_name ?? '',
    dba: details?.doing_business_as ?? '',
    legalEntity: details?.legal_entity ?? '',
    federalTaxId: details?.federal_tax_id ?? '',
    intermediaryType: details?.type_of_intermediary ?? '',
    country: normalizeCountry(details?.country),
    residentState: details?.residential_state ?? '',
    licenseNumber: details?.license ?? '',
    addrLine1: address?.address_line1 ?? '',
    addrLine2: address?.address_line2 ?? '',
    addrCountry: normalizeCountry(address?.country) || 'United States',
    addrState: address?.state ?? '',
    city: address?.city ?? '',
    county: address?.county ?? '',
    zipCode: address?.zip_code ?? '',
    latitude: address?.latitude == null ? '' : String(address.latitude),
    longitude: address?.longitude == null ? '' : String(address.longitude),
    addressId: address?.id,
    businessName: details?.commission_disburse_business_name ?? details?.intermediary_name ?? '',
    disbursementEmail: details?.commission_disburse_email ?? '',
  };

  const mappedContacts: Contact[] = (contacts as any[])
    .sort((a, b) => (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0))
    .map((c, index) => ({
      id: String(c.id ?? index + 1),
      isAlsoProducer: c.is_also_producer ?? false,
      name: c.name ?? '',
      title: c.title ?? '',
      email: c.email_id ?? '',
      phone: c.telephone_number ?? '',
      extension: c.extension ?? '',
      altPhone: c.alt_telephone_no ?? '',
    }));

  const mappedNrStates: NRState[] = (nrStates as any[]).map((nr, index) => ({
    id: String(nr.id ?? index + 1),
    state: nr.state ?? '',
    license: nr.license ?? '',
  }));

  return {
    form,
    contacts: mappedContacts.length > 0 ? mappedContacts : [{ id: '1', isAlsoProducer: false, name: '', title: '', email: '', phone: '', extension: '', altPhone: '' }],
    nrStates: mappedNrStates,
  };
}
function formatEIN(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 9);
  if (digits.length <= 2) return digits;
  return digits.slice(0, 2) + '-' + digits.slice(2);
}

function formatUSPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 10);
  if (!digits) return '';
  if (digits.length <= 3)  return `(${digits}`;
  if (digits.length <= 6)  return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

function blockNonDigit(e: React.KeyboardEvent<HTMLInputElement>) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const allowed = ['Backspace','Delete','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Tab','Home','End'];
  if (!allowed.includes(e.key) && !/^\d$/.test(e.key)) e.preventDefault();
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="wi-toggle" onClick={() => onChange(!checked)}>
      <span className={`wi-toggle__track${checked ? ' wi-toggle__track--on' : ''}`}>
        <span className="wi-toggle__thumb" />
      </span>
    </label>
  );
}

function ClearSelect({ value, onChange, options, placeholder }: {
  value: string; onChange: (v: string) => void; options: string[]; placeholder?: string;
}) {
  return (
    <div className="cs-wrap">
      <select className="cs-select" value={value} onChange={e => onChange(e.target.value)}>
        <option value="">{placeholder ?? 'Select...'}</option>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
      {value && <button className="cs-clear" type="button" onClick={() => onChange('')}>×</button>}
      <span className="cs-arrow">▼</span>
    </div>
  );
}

function PhoneField({ value, onChange, hasError }: {
  value: string; onChange: (v: string) => void; hasError?: boolean;
}) {
  const [country, setCountry] = useState(PHONE_COUNTRY_US);
  return (
    <div className={`ph-wrap${hasError ? ' ph-wrap--err' : ''}`}>
      <PhoneCountrySelect value={country} onChange={setCountry} />
      <input className="ph-input" type="tel" value={value}
        onChange={e => onChange(formatUSPhone(e.target.value))}
        onKeyDown={blockNonDigit}
        placeholder="(###) ###-####"
        maxLength={14} />
    </div>
  );
}

function Err({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <span className="ferr"><span className="ferr__ico">⊘</span>{msg}</span>;
}

export default function AddIntermediaryPage({ onBack, onNext }: { onBack: () => void; onNext?: () => void }) {
  const [editId, setEditId] = useState<number | null>(null);

  const [form, setForm] = useState<Form>(EMPTY_FORM);

  const [contacts, setContacts] = useState<Contact[]>([
    { id: '1', isAlsoProducer: false, name: '', title: '', email: '', phone: '', extension: '', altPhone: '' },
  ]);
  const [nrStates, setNrStates] = useState<NRState[]>([]);
  const [nrSearch, setNrSearch] = useState('');
  const [nrSort, setNrSort] = useState<{ key: 'state' | 'license'; dir: 1 | -1 } | null>(null);
  const [editNrId, setEditNrId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showCancel, setShowCancel] = useState(false);
  const [showAddState, setShowAddState] = useState(false);
  const [modalNR, setModalNR] = useState({ state: '', license: '' });
  const [modalErr, setModalErr] = useState<Record<string, string>>({});
  const [logo, setLogo] = useState<File | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoErr, setLogoErr] = useState('');
  const [toast] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const [showTop, setShowTop] = useState(false);
  // The page scrolls inside the app shell, so find the real scroll container instead of assuming it is <main>.
  const scrollerRef = useRef<HTMLElement | Window>(window);
  useEffect(() => {
    let node: HTMLElement | null = mainRef.current as HTMLElement | null;
    let scroller: HTMLElement | Window = window;
    while (node) {
      const oy = getComputedStyle(node).overflowY;
      if (oy === 'auto' || oy === 'scroll') { scroller = node; break; }
      node = node.parentElement;
    }
    scrollerRef.current = scroller;
    const top = () => (scroller === window ? window.scrollY : (scroller as HTMLElement).scrollTop);
    const onScroll = () => setShowTop(top() > 120);
    scroller.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => scroller.removeEventListener('scroll', onScroll);
  }, []);

  const sf = (k: keyof Form, v: unknown) => setForm(p => ({ ...p, [k]: v }));

  function setCountry(countryField: 'country' | 'addrCountry', stateField: 'residentState' | 'addrState', value: string) {
    setForm(prev => ({
      ...prev,
      [countryField]: value,
      [stateField]: jurisdictionOptions(value).includes(prev[stateField]) ? prev[stateField] : '',
    }));
  }

  useEffect(() => {
    let cancelled = false;

    const applyStep = (step: { form?: Form; contacts?: Contact[]; nrStates?: NRState[] }) => {
      if (cancelled) return;
      if (step.form) setForm(step.form);
      if (step.contacts && step.contacts.length > 0) setContacts(step.contacts);
      if (step.nrStates) setNrStates(step.nrStates);
    };

    try {
      const rawEditId = sessionStorage.getItem('shift_edit_id');
      const parsedEditId = rawEditId ? Number(rawEditId) : null;
      if (parsedEditId && Number.isFinite(parsedEditId)) setEditId(parsedEditId);

      const saved = sessionStorage.getItem('shift_step1');
      if (saved) {
        applyStep(JSON.parse(saved));
        return () => { cancelled = true; };
      }

      if (parsedEditId && Number.isFinite(parsedEditId)) {
        loadIntermediaryStep1(parsedEditId)
          .then(step => {
            if (cancelled) return;
            applyStep(step);
            sessionStorage.setItem('shift_step1', JSON.stringify(step));
          })
          .catch(() => undefined);
      }
    } catch { /* ignore */ }

    return () => { cancelled = true; };
  }, []);

  const handleFile = (file: File) => {
    // PNG, JPEG, GIF; 10 KB – 10 MB
    if (!['image/png', 'image/jpeg', 'image/gif'].includes(file.type) || file.size < 10240 || file.size > 10485760) {
      setLogoErr(fv.invalid('Logo')); setLogo(null); return;
    }
    setLogoErr(''); setLogo(file); setLogoUrl(URL.createObjectURL(file));
  };

  const updContact = (id: string, k: keyof Contact, v: unknown) =>
    setContacts(p => p.map(c => c.id === id ? { ...c, [k]: v } : c));

  const addContact = () => setContacts(p => [
    ...p,
    { id: String(Date.now()), isAlsoProducer: false, name: '', title: '', email: '', phone: '', extension: '', altPhone: '' },
  ]);

  const displayId = editId ? String(editId).padStart(5, '0') : '00062';
  const pageVerb = editId ? 'Edit' : 'Add';

  const filteredNR = nrStates.filter(s =>
    s.state.toLowerCase().includes(nrSearch.toLowerCase()) ||
    s.license.toLowerCase().includes(nrSearch.toLowerCase())
  );
  const sortedNR = nrSort ? [...filteredNR].sort((a, b) => a[nrSort.key].localeCompare(b[nrSort.key]) * nrSort.dir) : filteredNR;
  const toggleNrSort = (key: 'state' | 'license') => setNrSort(p => (p && p.key === key ? { key, dir: p.dir === 1 ? -1 : 1 } : { key, dir: 1 }));

  const saveExistingStep1 = async (id: number) => {
    await api.intermediaries.update(id, {
      intermediary_name: form.name,
      doing_business_as: form.dba || null,
      legal_entity: form.legalEntity,
      federal_tax_id: form.federalTaxId,
      type_of_intermediary: form.intermediaryType,
      country: form.country,
      residential_state: form.residentState,
      license: form.licenseNumber,
      allow_full_producer_visibility: form.allowFPV,
      commission_disburse_business_name: form.enterManually ? form.name : form.businessName,
      commission_disburse_email: form.disbursementEmail,
      status: form.status ? 'Active' : 'Inactive',
      status_toggle: form.status,
    });

    const addressPayload = {
      address_line1: form.addrLine1,
      address_line2: form.addrLine2 || null,
      country: form.addrCountry,
      state: form.addrState,
      city: form.city,
      county: form.county,
      zip_code: form.zipCode,
      latitude: form.latitude || null,
      longitude: form.longitude || null,
    };
    if (form.addressId) await api.address.update(id, form.addressId, addressPayload);
    else {
      const created = await api.address.create(id, addressPayload);
      setForm(prev => ({ ...prev, addressId: created?.id }));
    }

    await Promise.all(contacts.map((contact, index) => {
      const payload = {
        name: contact.name,
        title: contact.title,
        email_id: contact.email,
        telephone_number: contact.phone,
        extension: contact.extension || null,
        alt_telephone_no: contact.altPhone || null,
        is_primary: index === 0,
        is_also_producer: contact.isAlsoProducer,
      };
      return contact.persistedId
        ? api.contacts.update(id, contact.persistedId, payload)
        : api.contacts.create(id, payload);
    }));

    await Promise.all(nrStates.map(nr => {
      const payload = { state: nr.state, license: nr.license, is_available_in_search: false };
      return nr.persistedId
        ? api.nrStates.update(id, nr.persistedId, payload)
        : api.nrStates.create(id, payload);
    }));
  };
  // QA §2 standard messages (D1-27). Field labels match the on-screen labels.
  const computeErrors = (): Record<string, string> => {
    const e: Record<string, string> = {};
    const req = (k: string, v: string, label: string) => { if (!v.trim()) e[k] = fv.required(label); };
    req('name', form.name, 'Name');
    req('legalEntity', form.legalEntity, 'Legal Entity');
    if (!form.federalTaxId.trim()) e['federalTaxId'] = fv.required('Federal Tax ID');
    else if (!/^\d{2}-\d{7}$/.test(form.federalTaxId)) e['federalTaxId'] = fv.invalid('Federal Tax ID');
    req('intermediaryType', form.intermediaryType, 'Type of Intermediary');
    req('country', form.country, 'Country');
    req('residentState', form.residentState, `Resident ${fv.stateLabel(form.country)}`);
    // D1-29/30: License is optional; letters and digits allowed.
    if (form.licenseNumber.trim() && !LICENSE_PATTERN.test(form.licenseNumber)) e['licenseNumber'] = fv.invalid('License');
    req('addrLine1', form.addrLine1, 'Address Line 1');
    req('addrCountry', form.addrCountry, 'Country');
    req('addrState', form.addrState, fv.stateLabel(form.addrCountry));
    req('city', form.city, 'City');
    if (form.addrCountry !== fv.CANADA) req('county', form.county, 'County');
    fv.checkZip(e, 'zipCode', form.zipCode, form.addrCountry);
    contacts.forEach((c, i) => {
      const p = `c${i}`;
      req(`${p}_name`, c.name, 'Name');
      req(`${p}_title`, c.title, 'Title');
      fv.checkEmail(e, `${p}_email`, c.email, 'Email ID', true);
      fv.checkPhone(e, `${p}_phone`, c.phone, 'Telephone Number', true);
      fv.checkExtension(e, `${p}_extension`, c.extension);
      fv.checkPhone(e, `${p}_altPhone`, c.altPhone, 'Alternative Telephone Number');
      fv.checkPhonesDiffer(e, `${p}_phone`, `${p}_altPhone`, c.phone, c.altPhone);
    });
    if (!form.enterManually) req('businessName', form.businessName, 'Business Name');
    fv.checkEmail(e, 'disbursementEmail', form.disbursementEmail, 'Email', true);
    return e;
  };

  const validate = () => {
    setSubmitted(true);
    const e = computeErrors();
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  // D1-28: after the first Save attempt, errors clear as soon as each field becomes valid.
  useEffect(() => {
    if (submitted) setErrors(computeErrors());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, contacts, submitted]);

  const handleCancel = () => {
    const isDirty =
      form.name !== '' || form.dba !== '' || form.legalEntity !== '' ||
      form.federalTaxId !== '' || form.intermediaryType !== '' ||
      form.country !== '' || form.residentState !== '' || form.licenseNumber !== '' ||
      form.googleSearch !== '' || form.addrLine1 !== '' || form.addrLine2 !== '' ||
      form.addrState !== '' || form.city !== '' || form.county !== '' ||
      form.zipCode !== '' || form.businessName !== '' || form.disbursementEmail !== '' ||
      logo !== null || nrStates.length > 0 ||
      contacts.some(c => c.name !== '' || c.title !== '' || c.email !== '' || c.phone !== '');
    if (isDirty) setShowCancel(true);
    else onBack();
  };

  const handleSaveNext = async () => {
    if (!validate()) return;
    try {
      if (editId) await saveExistingStep1(editId);
      sessionStorage.setItem('shift_step1', JSON.stringify({ form, contacts, nrStates }));
      onNext?.();
    } catch (err: any) {
      alert(err?.message ?? 'Failed to save intermediary details.');
    }
  };

  const handleAddStateSave = () => {
    const me: Record<string, string> = {};
    if (!modalNR.state) me['state'] = fv.required('State');
    if (!modalNR.license.trim()) me['license'] = fv.required('License Number');
    else if (!LICENSE_PATTERN.test(modalNR.license)) me['license'] = fv.invalid('License Number');
    if (modalNR.state && nrStates.some(s => s.state === modalNR.state && s.id !== editNrId)) me['state'] = 'This state is already added.';
    setModalErr(me);
    if (Object.keys(me).length) return;
    if (editNrId) setNrStates(p => p.map(s => (s.id === editNrId ? { ...s, ...modalNR } : s)));
    else setNrStates(p => [...p, { id: String(Date.now()), ...modalNR }]);
    setModalNR({ state: '', license: '' }); setModalErr({}); setShowAddState(false); setEditNrId(null);
  };

  const closeAddState = () => { setShowAddState(false); setEditNrId(null); setModalNR({ state: '', license: '' }); setModalErr({}); };

  return (
    <>
      {toast && <div className="toast" role="alert">{toast}</div>}

      {/* Scrollable main */}
      <main className="app-page distribution-form-page" ref={mainRef}>

        {/* Page head */}
        <div className="page-header">
          <div>
            <h1 className="page-title">{pageVerb} Intermediary</h1>
            <p className="distribution-breadcrumb">
              <span className="distribution-breadcrumb__link" onClick={onBack}>Distribution Management</span>
              {' / '}
              <span>{pageVerb} Intermediary</span>
            </p>
          </div>
        </div>

        {/* Wizard bar */}
        <div className="distribution-stepper">
          {WIZARD_STEPS.map((step, idx) => (
            <div key={step.n} className="wiz-item">
              <div className="wiz-step">
                <div className={`wiz-circle${step.n === 1 ? ' wiz-circle--active' : ''}`}>{step.n}</div>
                <div className={`wiz-lbl${step.n === 1 ? ' wiz-lbl--active' : ''}`}>
                  <span>{step.l1}</span><span>{step.l2}</span>
                </div>
              </div>
              {idx < WIZARD_STEPS.length - 1 && <div className="wiz-connector" />}
            </div>
          ))}
        </div>

        <div className="dist-connected">
        {/* Two-column cards */}
        <div className="app-section-grid distribution-form-grid">

          {/* ── LEFT CARD ── */}
          <div className="card distribution-form-card">
            <h2 className="wi-sec-title">Intermediary Details</h2>

            {/* ID Banner */}
            <div className="id-banner">
              <span className="id-banner__text">Intermediary ID -{displayId}</span>
              <span className="id-banner__tag">Auto Generated</span>
            </div>

            {/* Toggles */}
            <div className="toggle-row">
              <div className="toggle-grp">
                <span className="toggle-lbl">Status :</span>
                <Toggle checked={form.status} onChange={v => sf('status', v)} />
              </div>
              <div className="toggle-grp">
                <span className="toggle-lbl">Allow Full Producer Visibility</span>
                <Toggle checked={form.allowFPV} onChange={v => sf('allowFPV', v)} />
              </div>
            </div>

            {/* Logo */}
            <div className="logo-sec">
              <p className="logo-sec__lbl">Upload Logo</p>
              <div className="logo-zone"
                onDragOver={e => e.preventDefault()}
                onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
                onClick={() => !logo && fileRef.current?.click()}>
                {logo ? (
                  <div className="logo-preview">
                    <img src={logoUrl!} alt="Logo" className="logo-preview__img" />
                    <div className="logo-preview__btns">
                      <button className="btn-txt" type="button"
                        onClick={e => { e.stopPropagation(); fileRef.current?.click(); }}>Replace File</button>
                      <button className="btn-txt btn-txt--red" type="button"
                        onClick={e => { e.stopPropagation(); setLogo(null); setLogoUrl(null); }}>Remove File</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="logo-zone__title">Drag and Drop File Here or Select a File</p>
                    <p className="logo-zone__hint">Supported formats are PNG, JPEG &amp; GIF.</p>
                    <p className="logo-zone__hint">File size : 10 KB-10 MB</p>
                    <button className="btn-browse" type="button"
                      onClick={e => { e.stopPropagation(); fileRef.current?.click(); }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ marginRight: 6, verticalAlign: '-2px' }}><path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2" /></svg>Browse File</button>
                  </>
                )}
              </div>
              {logoErr && <Err msg={logoErr} />}
              <input ref={fileRef} type="file" accept=".png,.jpg,.jpeg,.gif" className="hidden-file"
                onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
            </div>

            {/* Name + DBA */}
            <div className="fg2 fg-mb">
              <div className="fc">
                <label className="fl"><span className="req">*</span> Name</label>
                <input className={`fi${errors.name ? ' fi--err' : ''}`}
                  value={form.name} onChange={e => sf('name', e.target.value)} />
                <Err msg={errors.name} />
              </div>
              <div className="fc">
                <label className="fl">Doing Business As</label>
                <input className="fi" value={form.dba} onChange={e => sf('dba', e.target.value)} />
              </div>
            </div>

            {/* Legal Entity + Federal Tax ID */}
            <div className="fg2 fg-mb">
              <div className="fc">
                <label className="fl"><span className="req">*</span> Legal Entity</label>
                <div className="sw">
                  <select className={`fs${errors.legalEntity ? ' fi--err' : ''}`}
                    value={form.legalEntity} onChange={e => sf('legalEntity', e.target.value)}>
                    <option value="">Select...</option>
                    {uniqueOptions(LEGAL_ENTITY_OPTS, form.legalEntity).map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                  <span className="sw__arr">▼</span>
                </div>
                <Err msg={errors.legalEntity} />
              </div>
              <div className="fc">
                <label className="fl"><span className="req">*</span> Federal Tax ID</label>
                <input className={`fi${errors.federalTaxId ? ' fi--err' : ''}`}
                  value={form.federalTaxId} onChange={e => sf('federalTaxId', formatEIN(e.target.value))}
                  onKeyDown={blockNonDigit}
                  placeholder="12-3456789"
                  maxLength={10} />
                <Err msg={errors.federalTaxId} />
              </div>
            </div>

            {/* Type + Country */}
            <div className="fg2 fg-mb">
              <div className="fc">
                <label className="fl"><span className="req">*</span> Type of Intermediary</label>
                <div className="sw">
                  <IntermediaryTypeSelect
                    className={`fs${errors.intermediaryType ? ' fi--err' : ''}`}
                    value={form.intermediaryType}
                    onChange={value => sf('intermediaryType', value)}
                  />
                  <span className="sw__arr">▼</span>
                </div>
                <Err msg={errors.intermediaryType} />
              </div>
              <div className="fc">
                <label className="fl"><span className="req">*</span> Country</label>
                <SearchableSelect
                  value={form.country}
                  onChange={value => setCountry('country', 'residentState', value)}
                  options={toSelectOptions(INTERMEDIARY_COUNTRIES, form.country)}
                  placeholder="Search..."
                  clearable
                  appearance="user-reference"
                />
                <Err msg={errors.country} />
              </div>
            </div>

            {/* Resident State + License */}
            <div className="fg2 fg-mb">
              <div className="fc">
                <label className="fl"><span className="req">*</span> Resident {fv.stateLabel(form.country)}</label>
                <SearchableSelect
                  value={form.residentState}
                  onChange={value => sf('residentState', value)}
                  options={toSelectOptions(jurisdictionOptions(form.country), form.residentState)}
                  placeholder="Select..."
                  appearance="user-reference"
                />
                <Err msg={errors.residentState} />
              </div>
              <div className="fc">
                {/* D1-29/30: optional, alphanumeric */}
                <label className="fl-plain">License</label>
                <input className={`fi${errors.licenseNumber ? ' fi--err' : ''}`}
                  value={form.licenseNumber} onChange={e => sf('licenseNumber', toLicense(e.target.value))}
                  maxLength={10} />
                <Err msg={errors.licenseNumber} />
              </div>
            </div>
          </div>

          {/* ── RIGHT CARD ── */}
          <div className="card distribution-form-card">
            <h2 className="wi-sec-title">Home Office / Legal Address</h2>
            <IntermediaryAddressFields value={form} errors={errors} onChange={sf} coordinatesReadOnly={false} />

            {/* Contact Details */}
            <div className="contact-divider" />
            <h2 className="wi-sec-title">Contact Details</h2>

            {contacts.map((c, idx) => (
              <div key={c.id} className="contact-blk">
                <div className="contact-hdr">
                  <h3 className="contact-name">{idx === 0 ? 'Primary Contact' : `Secondary Contact ${idx}`}</h3>
                  {idx > 0 && (
                    <button className="contact-del" type="button"
                      aria-label="Delete contact" onClick={() => setContacts(p => p.filter(x => x.id !== c.id))}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 11v6M14 11v6" /></svg></button>
                  )}
                </div>
                <label className="producer-chk">
                  <input type="checkbox" checked={c.isAlsoProducer}
                    onChange={e => updContact(c.id, 'isAlsoProducer', e.target.checked)} />
                  Is also a Producer
                </label>
                <div className="fg3 fg-mb">
                  <div className="fc">
                    <label className="fl"><span className="req">*</span> Name</label>
                    <input className={`fi${errors[`c${idx}_name`] ? ' fi--err' : ''}`}
                      value={c.name} onChange={e => updContact(c.id, 'name', e.target.value)} />
                    <Err msg={errors[`c${idx}_name`]} />
                  </div>
                  <div className="fc">
                    <label className="fl"><span className="req">*</span> Title</label>
                    <input className={`fi${errors[`c${idx}_title`] ? ' fi--err' : ''}`}
                      value={c.title} onChange={e => updContact(c.id, 'title', e.target.value)} />
                    <Err msg={errors[`c${idx}_title`]} />
                  </div>
                  <div className="fc">
                    <label className="fl"><span className="req">*</span> Email ID</label>
                    <input className={`fi${errors[`c${idx}_email`] ? ' fi--err' : ''}`}
                      type="email" value={c.email} onChange={e => updContact(c.id, 'email', e.target.value)} />
                    <Err msg={errors[`c${idx}_email`]} />
                  </div>
                </div>
                <div className="fg3 fg-mb">
                  <div className="fc">
                    <label className="fl"><span className="req">*</span> Telephone Number</label>
                    <PhoneField value={c.phone} onChange={v => updContact(c.id, 'phone', v)}
                      hasError={!!errors[`c${idx}_phone`]} />
                    <Err msg={errors[`c${idx}_phone`]} />
                  </div>
                  <div className="fc">
                    <label className="fl-plain">Extension</label>
                    <input className={`fi${errors[`c${idx}_extension`] ? ' fi--err' : ''}`} value={c.extension}
                      placeholder="######" maxLength={6}
                      onChange={e => updContact(c.id, 'extension', fv.digitsOnly(e.target.value, 6))} />
                    <Err msg={errors[`c${idx}_extension`]} />
                  </div>
                  <div className="fc">
                    <label className="fl-plain">Alternative Telephone Number</label>
                    <PhoneField value={c.altPhone} onChange={v => updContact(c.id, 'altPhone', v)}
                      hasError={!!errors[`c${idx}_altPhone`]} />
                    <Err msg={errors[`c${idx}_altPhone`]} />
                  </div>
                </div>
              </div>
            ))}

            <div className="add-contacts-row">
              <button className="btn-add-contacts" type="button" onClick={addContact}>+ Add Contacts</button>
            </div>
          </div>
        </div>

        {/* Commission Disbursement */}
        <div className="card distribution-form-card">
          <h2 className="wi-sec-title">Commission Disbursement Credentials</h2>
          <p className="disburse-desc">
            An email address is required to create an account in DisburseCloud, which is our vendor to disburse
            monthly commissions. Please enter the email address which you want to use to create an account in
            DisburseCloud. This will be included in an email to the Intermediary once the record has been created.
          </p>
          <div className="fg-disburse">
            <div className="fc">
              <label className="fl"><span className="req">*</span> Business Name</label>
              <input className={`fi${errors.businessName ? ' fi--err' : ''}${form.enterManually ? ' fi--disabled' : ''}`}
                disabled={form.enterManually} value={form.enterManually ? form.name : form.businessName} onChange={e => sf('businessName', e.target.value)} />
              <Err msg={errors.businessName} />
            </div>
            <div className="fc">
              <label className="fl"><span className="req">*</span> Email</label>
              <input className={`fi${errors.disbursementEmail ? ' fi--err' : ''}`}
                type="email" value={form.disbursementEmail}
                onChange={e => sf('disbursementEmail', e.target.value)} />
              <Err msg={errors.disbursementEmail} />
            </div>
          </div>
        </div>

        {/* Non-Resident States */}
        <div className="card distribution-form-card distribution-form-card--last">
          <h2 className="wi-sec-title">Non-Resident State(s)</h2>
          <div className="nr-bar">
            <div className="nr-search-wrap">
              <span className="nr-search-ico" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg></span>
              <input type="search" className="nr-search" placeholder="Search by state or License"
                value={nrSearch} onChange={e => setNrSearch(e.target.value)} />
            </div>
            <button className="btn-add-state" type="button" onClick={() => setShowAddState(true)}><span aria-hidden="true" style={{ marginRight: 6 }}>+</span>Add State</button>
          </div>
          {nrStates.length === 0
            ? <div className="nr-empty">No Data Available</div>
            : (
              <table className="nr-table">
                <thead><tr><th className="nr-th-act">Actions</th>
                  <th><span className="nr-th-sort">State Name<button type="button" className="nr-sortbtn" aria-label="Sort by state" onClick={() => toggleNrSort('state')}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 20V5M4 9l4-4 4 4M16 4v15M12 15l4 4 4-4" /></svg></button></span></th>
                  <th><span className="nr-th-sort">License Number<button type="button" className="nr-sortbtn" aria-label="Sort by license" onClick={() => toggleNrSort('license')}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 20V5M4 9l4-4 4 4M16 4v15M12 15l4 4 4-4" /></svg></button></span></th></tr></thead>
                <tbody>
                  {sortedNR.map(r => (
                    <tr key={r.id}>
                      <td className="nr-act">
                        <button className="nr-ibtn" type="button" aria-label="Edit state" onClick={() => { setEditNrId(r.id); setModalNR({ state: r.state, license: r.license }); setModalErr({}); setShowAddState(true); }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1zM14 7l3 3" /></svg></button>
                        <button className="nr-ibtn" type="button" aria-label="Delete state"
                          onClick={() => setNrStates(p => p.filter(s => s.id !== r.id))}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 11v6M14 11v6" /></svg></button>
                      </td>
                      <td>{r.state}</td>
                      <td>{r.license}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
        </div>

        </div>

        <div className="form-sticky-footer">
          <button className="btn-secondary" type="button" onClick={handleCancel}>Cancel</button>
          <button className="btn-primary" type="button" onClick={handleSaveNext}>Save &amp; Next</button>
        </div>
      </main>

      {/* Floating Top */}
      {showTop && <button className="float-top" type="button" aria-label="Back to top"
        onClick={() => scrollerRef.current.scrollTo({ top: 0, behavior: 'smooth' })}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 11l6-6 6 6M6 18l6-6 6 6" /></svg>
        <span style={{ fontSize: 9, lineHeight: 1 }}>Top</span>
      </button>}


      {/* Cancel confirmation modal */}
      {showCancel && (
        <div className="vi-modal-overlay" onClick={() => setShowCancel(false)}>
          <div className="vi-modal vi-modal--sm" onClick={e => e.stopPropagation()}>
            <div style={{ textAlign: 'center', padding: '28px 24px 24px' }}>
              <div style={{ fontSize: 38, marginBottom: 14 }}>⚠️</div>
              <h3 style={{ fontSize: 15, fontWeight: 700, color: '#1f2937', margin: '0 0 8px' }}>
                Are you sure you want to navigate out of this Intermediary?
              </h3>
              <p style={{ fontSize: 13, color: '#6b7280', margin: '0 0 22px' }}>
                Your data may not be saved.
              </p>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
                <button className="vi-btn-outline" onClick={() => setShowCancel(false)}>Stay Here</button>
                <button className="vi-btn-danger" onClick={() => { setShowCancel(false); onBack(); }}>Yes</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add State modal */}
      {showAddState && (
        <div className="nrm-overlay" onClick={closeAddState}>
          <div className="nrm" onClick={e => e.stopPropagation()}>
            <div className="nrm__hdr">
              <h3 className="nrm__title">{editNrId ? 'Edit' : 'Add'} Non-Resident State(s)</h3>
              <button className="nrm__close" type="button" aria-label="Close" onClick={closeAddState}><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
            </div>
            <div className="nrm__body">
              <div className="fc fg-mb">
                <label className="fl"><span className="req">*</span> Non-Resident State</label>
                <div className="sw">
                  <select className={`fs${modalErr.state ? ' fi--err' : ''}`}
                    value={modalNR.state} onChange={e => setModalNR(p => ({ ...p, state: e.target.value }))}>
                    <option value="">Select...</option>
                    {uniqueOptions(US_STATES, modalNR.state).map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <span className="sw__arr">▼</span>
                </div>
                <Err msg={modalErr.state} />
              </div>
              <div className="fc">
                <label className="fl"><span className="req">*</span> License Number</label>
                <input className={`fi${modalErr.license ? ' fi--err' : ''}`}
                  value={modalNR.license} maxLength={10} onChange={e => setModalNR(p => ({ ...p, license: toLicense(e.target.value) }))} />
                <Err msg={modalErr.license} />
              </div>
            </div>
            <div className="nrm__foot">
              <button className="nrm-btn nrm-btn--outline" type="button" onClick={closeAddState}>Cancel</button>
              <button className="nrm-btn nrm-btn--primary" type="button" onClick={handleAddStateSave}>Save</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}









