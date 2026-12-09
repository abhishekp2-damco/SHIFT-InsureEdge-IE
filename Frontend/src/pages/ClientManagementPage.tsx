// AI_GENERATED | HUMAN_VALIDATION_REQUIRED
import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { clientManagementApi } from '../api/clientManagement';
import type {
  ClientDetail,
  AddressDto,
  ContactDto,
  CompanyDto,
  ProductAccessDto,
  SaveClientInfoRequest,
  SaveAddressRequest,
  SaveContactRequest,
  SaveOfficeRequest,
  SaveCompanyRequest,
  SaveProductAccessRequest,
  JurisdictionDto,
} from '../types/ClientManagement';
import { AddressEditor, type AddressForm, toAddressForm } from './ClientManagement/AddressEditor';
import {
  ContactListEditor, ExtensionInput, Field, MultiSelect, OptionSelect, PHONE_CC_US, PhoneInput, Select, TextInput, YearPicker,
  formatPhoneWithFlag, toContactRequest, validateContactList,
} from './ClientManagement/ClientFormFields';
import { OfficeLocations } from './ClientManagement/OfficeLocations';
import { ClientCompanyInformation, ClientCompanyProducts } from './ClientManagement/ClientCompanySections';
import { ClientRightsTab } from './ClientManagement/ClientRights';
import {
  BUSINESS_DESCRIPTION_MAX, CANADA, COMPANY_TYPES, COUNTRIES, EST_DWP_OPTIONS, type Errors, US_STATES as US_STATE_NAMES,
  apiErrorMessage, changeDomicileCountry, clearDomicileErrors, digitsOnly, formatFederalTaxId, regionOptions, stateLabel, todayMmDdYyyy,
  validateAddress, validateBusinessDescription, validateClientInfo, validateClientLogoFile, zipLabel,
} from './ClientManagement/validation';
import * as fv from '../utils/fieldValidation';

// ── Styles (matching app design system) ───────────────────────────────────────
const inp: React.CSSProperties = {
  height: 34, border: '1px solid #aeb7c2', borderRadius: 3,
  background: '#f6f8fb', padding: '0 10px', fontSize: 13, width: '100%',
  boxSizing: 'border-box',
};
const panel: React.CSSProperties = {
  border: '1px solid #d8dee6', borderRadius: 4, background: '#fff',
  padding: 16, marginBottom: 16,
};
const editingPanel: React.CSSProperties = { ...panel, border: '1px solid #bfdbfe' };
const btnPrimary: React.CSSProperties = {
  height: 34, padding: '0 16px', background: '#0B5AA0', color: '#fff',
  border: 'none', borderRadius: 3, fontSize: 13, fontWeight: 700, cursor: 'pointer',
};
const btnSecondary: React.CSSProperties = {
  height: 34, padding: '0 16px', background: '#fff', color: '#0B5AA0',
  border: '1px solid #d8dee6', borderRadius: 3, fontSize: 13, cursor: 'pointer',
};
const btnDanger: React.CSSProperties = {
  height: 34, padding: '0 14px', background: '#fff', color: '#dc2626',
  border: '1px solid #fca5a5', borderRadius: 3, fontSize: 13, cursor: 'pointer',
};

// ── US States ─────────────────────────────────────────────────────────────────
const US_STATES = [
  { code: 'AL', name: 'Alabama' }, { code: 'AK', name: 'Alaska' }, { code: 'AZ', name: 'Arizona' },
  { code: 'AR', name: 'Arkansas' }, { code: 'CA', name: 'California' }, { code: 'CO', name: 'Colorado' },
  { code: 'CT', name: 'Connecticut' }, { code: 'DE', name: 'Delaware' }, { code: 'FL', name: 'Florida' },
  { code: 'GA', name: 'Georgia' }, { code: 'HI', name: 'Hawaii' }, { code: 'ID', name: 'Idaho' },
  { code: 'IL', name: 'Illinois' }, { code: 'IN', name: 'Indiana' }, { code: 'IA', name: 'Iowa' },
  { code: 'KS', name: 'Kansas' }, { code: 'KY', name: 'Kentucky' }, { code: 'LA', name: 'Louisiana' },
  { code: 'ME', name: 'Maine' }, { code: 'MD', name: 'Maryland' }, { code: 'MA', name: 'Massachusetts' },
  { code: 'MI', name: 'Michigan' }, { code: 'MN', name: 'Minnesota' }, { code: 'MS', name: 'Mississippi' },
  { code: 'MO', name: 'Missouri' }, { code: 'MT', name: 'Montana' }, { code: 'NE', name: 'Nebraska' },
  { code: 'NV', name: 'Nevada' }, { code: 'NH', name: 'New Hampshire' }, { code: 'NJ', name: 'New Jersey' },
  { code: 'NM', name: 'New Mexico' }, { code: 'NY', name: 'New York' }, { code: 'NC', name: 'North Carolina' },
  { code: 'ND', name: 'North Dakota' }, { code: 'OH', name: 'Ohio' }, { code: 'OK', name: 'Oklahoma' },
  { code: 'OR', name: 'Oregon' }, { code: 'PA', name: 'Pennsylvania' }, { code: 'RI', name: 'Rhode Island' },
  { code: 'SC', name: 'South Carolina' }, { code: 'SD', name: 'South Dakota' }, { code: 'TN', name: 'Tennessee' },
  { code: 'TX', name: 'Texas' }, { code: 'UT', name: 'Utah' }, { code: 'VT', name: 'Vermont' },
  { code: 'VA', name: 'Virginia' }, { code: 'WA', name: 'Washington' }, { code: 'WV', name: 'West Virginia' },
  { code: 'WI', name: 'Wisconsin' }, { code: 'WY', name: 'Wyoming' },
];

// ── Tiny atoms ─────────────────────────────────────────────────────────────────
function PencilIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15" />
    </svg>
  );
}

function ImageUpload({ value, contentType, onChange, label = 'Logo / Image', required, error }: {
  value?: string | null;
  contentType?: string | null;
  onChange: (base64: string, contentType: string, fileName: string) => void;
  label?: string;
  required?: boolean;
  error?: string;
}) {
  const [dragging, setDragging] = React.useState(false);
  const [fileError, setFileError] = React.useState('');
  const fileRef = React.useRef<HTMLInputElement>(null);
  const selectionVersion = React.useRef(0);

  const handleFile = (file: File) => {
    // PNG, JPEG, GIF; 10 KB – 10 MB
    const version = ++selectionVersion.current;
    const validationError = validateClientLogoFile(file);
    if (validationError) {
      onChange('', '', '');
      setFileError(validationError);
      return;
    }
    setFileError('');
    const reader = new FileReader();
    reader.onload = e => {
      if (version !== selectionVersion.current) return;
      const result = e.target?.result as string;
      // result is "data:image/png;base64,XXXX" — extract just the base64 part
      const [header, b64] = result.split(',');
      const ct = header.replace('data:', '').replace(';base64', '');
      onChange(b64, ct, file.name);
    };
    reader.onerror = () => {
      if (version !== selectionVersion.current) return;
      onChange('', '', '');
      setFileError('Please upload file based on the criteria listed');
    };
    reader.readAsDataURL(file);
  };

  const preview = value ? `data:${contentType ?? 'image/png'};base64,${value}` : null;

  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ fontSize: 12, color: '#374151', fontWeight: 500, marginBottom: 6 }}>
        {required && <span style={{ color: '#dc2626' }}>* </span>}{label}
      </div>
      <div
        onDragOver={e => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={e => {
          e.preventDefault(); setDragging(false);
          const f = e.dataTransfer.files[0];
          if (f) handleFile(f);
        }}
        onClick={() => fileRef.current?.click()}
        style={{
          border: `2px dashed ${dragging ? '#0B5AA0' : fileError || error ? '#dc2626' : '#d1d5db'}`,
          borderRadius: 8, padding: '16px 12px',
          background: dragging ? '#eff6ff' : '#fafafa',
          cursor: 'pointer', textAlign: 'center',
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
          transition: 'border-color 0.15s, background 0.15s',
        }}
      >
        {preview ? (
          <img src={preview} alt="logo" style={{ maxHeight: 72, maxWidth: 180, objectFit: 'contain', borderRadius: 4 }} />
        ) : (
          <>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3v13"/><path d="m7 8 5-5 5 5"/><path d="M5 21h14"/>
            </svg>
            <div style={{ fontSize: 12, color: '#374151', fontWeight: 500 }}>Drag and Drop or Select a File</div>
            <div style={{ fontSize: 11, color: '#9ca3af' }}>PNG, JPEG, GIF · 10 KB – 10 MB</div>
          </>
        )}
        <button type="button"
          onClick={e => { e.stopPropagation(); fileRef.current?.click(); }}
          style={{ ...btnSecondary, height: 28, padding: '0 12px', fontSize: 11, marginTop: 2 }}>
          {preview ? 'Change Image' : 'Browse File'}
        </button>
      </div>
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif" style={{ display: 'none' }}
        onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ''; }} />
      {(fileError || error) && <span className="ferr">{fileError || error}</span>}
    </div>
  );
}

function ReadField({ label, value }: { label: string; value?: string | number | null }) {
  if (/telephone|phone/i.test(label)) value = fv.formatPhoneView(value == null ? null : String(value));
  const empty = value === undefined || value === null || String(value).trim() === '';
  return (
    <div style={{ borderBottom: '1px solid #e5e7eb', paddingBottom: 8, marginBottom: 0 }}>
      <div style={{ fontSize: 12, color: '#334155', marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 14, color: '#111827', fontWeight: 500, overflowWrap: 'anywhere' }}>{empty ? '-' : value}</div>
    </div>
  );
}

function EditField({ label, value, onChange, textarea, maxLength, error }: {
  label: string; value?: string | number | null;
  onChange: (v: string) => void; textarea?: boolean; maxLength?: number; error?: string;
}) {
  return (
    <label style={{ display: 'grid', gap: 5, fontSize: 13, color: '#111827', fontWeight: 500 }}>
      {label}
      {textarea
        ? <textarea value={value ?? ''} onChange={e => onChange(e.target.value)} rows={3} maxLength={maxLength}
            style={{ ...inp, height: 'auto', padding: '6px 10px', resize: 'vertical', borderColor: error ? '#dc2626' : inp.borderColor }} />
        : <input value={value ?? ''} onChange={e => onChange(e.target.value)} maxLength={maxLength}
            style={{ ...inp, borderColor: error ? '#dc2626' : inp.borderColor }} />
      }
      {error && <span className="ferr">{error}</span>}
    </label>
  );
}

function SectionHeader({ title, editing, onEdit }: { title: string; editing: boolean; onEdit: () => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
      <h2 style={{ fontSize: 16, fontWeight: 800, color: '#111827', margin: 0 }}>{title}</h2>
      {!editing && (
        <button onClick={onEdit} title="Edit" style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#6b7280', padding: 4, display: 'flex' }}>
          <PencilIcon />
        </button>
      )}
    </div>
  );
}

function SectionActions({ onCancel, onSave, saving }: { onCancel: () => void; onSave: () => void; saving: boolean }) {
  return (
    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
      <button onClick={onCancel} style={btnSecondary} disabled={saving}>Cancel</button>
      <button onClick={onSave} style={btnPrimary} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
    </div>
  );
}

function FieldGrid({ children, cols = 3 }: { children: React.ReactNode; cols?: number }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: '20px 16px' }}>
      {children}
    </div>
  );
}

function Toast({ msg, ok }: { msg: string; ok: boolean }) {
  return (
    <div style={{
      position: 'fixed', bottom: 24, right: 24, zIndex: 9999,
      background: ok ? '#dcfce7' : '#fee2e2', color: ok ? '#16a34a' : '#dc2626',
      padding: '12px 20px', borderRadius: 6, boxShadow: '0 4px 12px rgba(0,0,0,0.12)',
      fontSize: 14, fontWeight: 500,
    }}>{msg}</div>
  );
}

// ── Delete confirm modal ───────────────────────────────────────────────────────
function DeleteModal({ label, onConfirm, onCancel }: { label: string; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ background: '#fff', borderRadius: 8, padding: 32, width: 380, textAlign: 'center', border: '1px solid #d8dee6' }}>
        <div style={{ width: 52, height: 52, borderRadius: '50%', background: '#fee2e2', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
          <TrashIcon />
        </div>
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 8, color: '#111827' }}>Delete {label}</div>
        <div style={{ color: '#6b7280', fontSize: 13, marginBottom: 24, lineHeight: 1.5 }}>Are you sure you want to delete this? This Action cannot be undone. Please confirm if you want to proceed.</div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
          <button onClick={onCancel} style={btnSecondary}>No, Keep It</button>
          <button onClick={onConfirm} style={{ ...btnPrimary, background: '#dc2626' }}>Yes, Delete It</button>
        </div>
      </div>
    </div>
  );
}

// ── Jurisdiction modal ─────────────────────────────────────────────────────────
function JurisdictionModal({ current, onSave, onClose }: {
  current: JurisdictionDto[];
  onSave: (j: JurisdictionDto[]) => void;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState(new Set(current.map(j => j.stateCode)));
  const [search, setSearch] = useState('');
  const filtered = US_STATES.filter(s => s.name.toLowerCase().includes(search.toLowerCase()));
  const allSelected = filtered.every(s => selected.has(s.code));

  const toggle = (code: string) => setSelected(prev => {
    const n = new Set(prev); n.has(code) ? n.delete(code) : n.add(code); return n;
  });
  const toggleAll = () => {
    if (allSelected) { const n = new Set(selected); filtered.forEach(s => n.delete(s.code)); setSelected(n); }
    else { const n = new Set(selected); filtered.forEach(s => n.add(s.code)); setSelected(n); }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ background: '#fff', borderRadius: 6, padding: 24, width: 560, maxHeight: '80vh', display: 'flex', flexDirection: 'column', border: '1px solid #d8dee6' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h2 style={{ fontSize: 15, fontWeight: 800, color: '#111827', margin: 0 }}>Set State Jurisdiction</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280', fontSize: 20, lineHeight: 1 }}>×</button>
        </div>
        <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 10 }}>Selected: {selected.size} state{selected.size !== 1 ? 's' : ''}</div>
        <input type="search" placeholder="Search state..." value={search} onChange={e => setSearch(e.target.value)} style={{ ...inp, marginBottom: 10 }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <input type="checkbox" checked={allSelected} onChange={toggleAll} style={{ width: 14, height: 14, accentColor: '#0B5AA0' }} />
          <span style={{ fontSize: 13, color: '#374151' }}>Select All ({filtered.length})</span>
        </div>
        <div style={{ overflowY: 'auto', flex: 1, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2 }}>
          {filtered.map(s => (
            <label key={s.code} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 8px', cursor: 'pointer', borderRadius: 3, background: selected.has(s.code) ? '#eff6ff' : 'transparent', fontSize: 13 }}>
              <input type="checkbox" checked={selected.has(s.code)} onChange={() => toggle(s.code)} style={{ width: 13, height: 13, accentColor: '#0B5AA0' }} />
              {s.name}
            </label>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
          <button onClick={onClose} style={btnSecondary}>Cancel</button>
          <button onClick={() => { onSave(US_STATES.filter(s => selected.has(s.code)).map(s => ({ stateCode: s.code, stateName: s.name }))); onClose(); }} style={btnPrimary}>Save</button>
        </div>
      </div>
    </div>
  );
}

// ── Company form modal ─────────────────────────────────────────────────────────
function CompanyModal({ company, onSave, onClose }: {
  company?: CompanyDto;
  onSave: (req: SaveCompanyRequest) => Promise<void>;
  onClose: () => void;
}) {
  const blankAddr = (type: string): SaveAddressRequest => ({ addressType: type, country: 'United States', isManual: false });
  const [form, setForm] = useState<SaveCompanyRequest>({
    id: company?.id,
    companyName: company?.companyName ?? '',
    domicileCountry: company?.domicileCountry ?? 'United States',
    stateOfDomicile: company?.stateOfDomicile ?? '',
    naicCode: company?.naicCode ?? '',
    emailId: company?.emailId ?? '',
    telephoneNumber: company?.telephoneNumber ?? '',
    telephoneNumberCc: company?.telephoneNumberCc ?? '+1',
    federalTaxId: company?.federalTaxId ?? '',
    url: company?.url ?? '',
    businessDescription: company?.businessDescription ?? '',
    status: company?.status ?? 'Active',
    legalAddress: company?.legalAddress
      ? { addressType: 'Legal', addressLine1: company.legalAddress.addressLine1, addressLine2: company.legalAddress.addressLine2, country: company.legalAddress.country ?? 'United States', state: company.legalAddress.state, city: company.legalAddress.city, county: company.legalAddress.county, zipCode: company.legalAddress.zipCode, isManual: false }
      : blankAddr('Legal'),
    mailingAddress: company?.mailingAddress
      ? { addressType: 'Mailing', addressLine1: company.mailingAddress.addressLine1, country: company.mailingAddress.country ?? 'United States', state: company.mailingAddress.state, city: company.mailingAddress.city, county: company.mailingAddress.county, zipCode: company.mailingAddress.zipCode, isManual: false }
      : blankAddr('Mailing'),
    primaryContact: {
      name: company?.primaryContact?.name ?? '',
      title: company?.primaryContact?.title ?? '',
      emailId: company?.primaryContact?.emailId ?? '',
      telephoneNumber: company?.primaryContact?.telephoneNumber ?? '',
    },
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [businessDescriptionError, setBusinessDescriptionError] = useState('');

  const upLegal = (k: keyof SaveAddressRequest, v: string) =>
    setForm(f => ({ ...f, legalAddress: { ...f.legalAddress!, [k]: v } }));
  const upMailing = (k: keyof SaveAddressRequest, v: string) =>
    setForm(f => ({ ...f, mailingAddress: { ...f.mailingAddress!, [k]: v } }));
  const upContact = (k: keyof SaveContactRequest, v: string) =>
    setForm(f => ({ ...f, primaryContact: { ...f.primaryContact, [k]: v } }));

  const handleSave = async () => {
    if (!form.companyName.trim()) { setErr('Company Name is required.'); return; }
    const descriptionError = validateBusinessDescription(form.businessDescription);
    setBusinessDescriptionError(descriptionError ?? '');
    if (descriptionError) return;
    setSaving(true); setErr('');
    try { await onSave(form); onClose(); }
    catch { setErr('Failed to save. Please try again.'); }
    finally { setSaving(false); }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ background: '#fff', borderRadius: 6, padding: 24, width: 880, maxHeight: '92vh', overflowY: 'auto', border: '1px solid #d8dee6' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <h2 style={{ fontSize: 16, fontWeight: 800, color: '#111827', margin: 0 }}>{company ? 'Edit' : 'Add'} Company</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280', fontSize: 20 }}>×</button>
        </div>
        {company && (
          <div style={{ background: '#e3faef', color: '#006b3c', fontSize: 12, padding: '6px 12px', borderRadius: 3, marginBottom: 16 }}>
            Client Company ID — {company.companyCode} &nbsp;·&nbsp; Auto Generated
          </div>
        )}
        {err && <div style={{ background: '#fee2e2', color: '#dc2626', padding: '8px 12px', borderRadius: 4, fontSize: 13, marginBottom: 14 }}>{err}</div>}

        <ImageUpload
          value={form.logoBase64 ?? company?.logoBase64}
          contentType={form.logoContentType ?? company?.logoContentType}
          onChange={(b64, ct, name) => setForm(f => ({ ...f, logoBase64: b64, logoContentType: ct, logoFileName: name }))}
        />

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
          {/* Column 1: primary info */}
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, color: '#374151', marginBottom: 14 }}>Primary Information</div>
            <div style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: 34 }}>
                <label style={{ fontSize: 13, color: '#374151' }}>Status:</label>
                {(['Active', 'Inactive'] as const).map(s => (
                  <label key={s} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, cursor: 'pointer' }}>
                    <input type="radio" checked={form.status === s} onChange={() => setForm(f => ({ ...f, status: s }))} style={{ accentColor: '#0B5AA0' }} /> {s}
                  </label>
                ))}
              </div>
              <EditField label="Company Name *" value={form.companyName} onChange={v => setForm(f => ({ ...f, companyName: v }))} />
              <EditField label="Domicile Country" value={form.domicileCountry} onChange={v => setForm(f => ({ ...f, domicileCountry: v }))} />
              <EditField label="State of Domicile" value={form.stateOfDomicile} onChange={v => setForm(f => ({ ...f, stateOfDomicile: v }))} />
              <EditField label="NAIC Code" value={form.naicCode} onChange={v => setForm(f => ({ ...f, naicCode: v }))} />
              <EditField label="Federal Tax ID" value={form.federalTaxId} onChange={v => setForm(f => ({ ...f, federalTaxId: v }))} />
              <EditField label="Email ID" value={form.emailId} onChange={v => setForm(f => ({ ...f, emailId: v }))} />
              <EditField label="Telephone Number" value={form.telephoneNumber} onChange={v => setForm(f => ({ ...f, telephoneNumber: v }))} />
              <EditField label="Website URL" value={form.url} onChange={v => setForm(f => ({ ...f, url: v }))} />
              <EditField label="Business Description" value={form.businessDescription}
                onChange={v => { setForm(f => ({ ...f, businessDescription: v })); setBusinessDescriptionError(''); }}
                maxLength={BUSINESS_DESCRIPTION_MAX} error={businessDescriptionError} textarea />
            </div>
          </div>

          {/* Column 2: legal address */}
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, color: '#374151', marginBottom: 14 }}>Home Office / Legal Address</div>
            <div style={{ display: 'grid', gap: 12 }}>
              <EditField label="Address Line 1" value={form.legalAddress?.addressLine1} onChange={v => upLegal('addressLine1', v)} maxLength={fv.ADDRESS_LINE_MAX} />
              <EditField label="Address Line 2" value={form.legalAddress?.addressLine2} onChange={v => upLegal('addressLine2', v)} maxLength={fv.ADDRESS_LINE_MAX} />
              <EditField label="Country" value={form.legalAddress?.country} onChange={v => upLegal('country', v)} />
              <EditField label="State" value={form.legalAddress?.state} onChange={v => upLegal('state', v)} />
              <EditField label="City" value={form.legalAddress?.city} onChange={v => upLegal('city', v)} maxLength={fv.CITY_MAX} />
              <EditField label="County" value={form.legalAddress?.county} onChange={v => upLegal('county', v)} maxLength={fv.COUNTY_MAX} />
              <EditField label="Zip Code" value={form.legalAddress?.zipCode} onChange={v => upLegal('zipCode', v)} />
            </div>
            <div style={{ fontSize: 13, fontWeight: 800, color: '#374151', margin: '20px 0 14px' }}>Mailing Address</div>
            <div style={{ display: 'grid', gap: 12 }}>
              <EditField label="Address Line 1" value={form.mailingAddress?.addressLine1} onChange={v => upMailing('addressLine1', v)} maxLength={fv.ADDRESS_LINE_MAX} />
              <EditField label="Country" value={form.mailingAddress?.country} onChange={v => upMailing('country', v)} />
              <EditField label="State" value={form.mailingAddress?.state} onChange={v => upMailing('state', v)} />
              <EditField label="City" value={form.mailingAddress?.city} onChange={v => upMailing('city', v)} maxLength={fv.CITY_MAX} />
              <EditField label="Zip Code" value={form.mailingAddress?.zipCode} onChange={v => upMailing('zipCode', v)} />
            </div>
          </div>

          {/* Column 3: contact */}
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, color: '#374151', marginBottom: 14 }}>Primary Contact</div>
            <div style={{ display: 'grid', gap: 12 }}>
              <EditField label="Name" value={form.primaryContact?.name} onChange={v => upContact('name', v)} />
              <EditField label="Title" value={form.primaryContact?.title} onChange={v => upContact('title', v)} />
              <EditField label="Email ID" value={form.primaryContact?.emailId} onChange={v => upContact('emailId', v)} />
              <EditField label="Telephone Number" value={form.primaryContact?.telephoneNumber} onChange={v => upContact('telephoneNumber', v)} />
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 24 }}>
          <button onClick={onClose} style={btnSecondary}>Cancel</button>
          <button onClick={handleSave} style={btnPrimary} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </div>
    </div>
  );
}

// ── Address inline-edit section (CM-02 – CM-06) ───────────────────────────────
function AddressSection({ title, addressType, addr, legalAddr, onSave, onEditingChange }: {
  title: string;
  addressType: 'Legal' | 'Mailing';
  addr?: AddressDto | null;
  // Mailing only: the saved Home Office / Legal address to copy from.
  legalAddr?: AddressDto | null;
  onSave: (req: SaveAddressRequest) => Promise<void>;
  onEditingChange: (editing: boolean) => void;
}) {
  const isMailing = addressType === 'Mailing';
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<AddressForm>(() => toAddressForm(addr));
  const [errors, setErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const startEdit = () => {
    setForm(toAddressForm(addr));
    setErrors({}); setSubmitted(false);
    setEditing(true);
    onEditingChange(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    onEditingChange(false);
  };

  const updateWith = (fn: (prev: AddressForm) => AddressForm) => setForm(prev => {
    const next = fn(prev);
    if (submitted) setErrors(validateAddress(next));
    return next;
  });

  // Q4 default: copy once and lock the fields while checked; unchecking unlocks and keeps the data.
  const toggleSameAsLegal = (checked: boolean) => updateWith(prev => checked
    ? { ...toAddressForm(legalAddr), isManual: false, isSameAsLegal: true }
    : { ...prev, isSameAsLegal: false });

  const save = async () => {
    setSubmitted(true);
    const errs = validateAddress(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      await onSave({ ...form, addressType, county: form.country === CANADA ? '' : form.county });
      setEditing(false);
      onEditingChange(false);
    } catch { /* parent shows the error toast; stay in edit mode */ }
    finally { setSaving(false); }
  };

  const viewCountry = addr?.country;
  return (
    <section style={editing ? editingPanel : panel} className="cm-scope">
      <SectionHeader title={title} editing={editing} onEdit={startEdit} />
      {editing ? (
        <>
          {isMailing && (
            <label className="manual-chk" title={legalAddr ? undefined : 'Save the Home Office / Legal Address first'}>
              <input type="checkbox" checked={!!form.isSameAsLegal} disabled={!legalAddr}
                onChange={e => toggleSameAsLegal(e.target.checked)} />
              Same as Home Office / Legal Address
            </label>
          )}
          <AddressEditor value={form} onChange={updateWith} errors={errors} disabled={isMailing && !!form.isSameAsLegal} />
          <SectionActions onCancel={cancelEdit} onSave={save} saving={saving} />
        </>
      ) : (
        <>
          {isMailing && addr?.isSameAsLegal && (
            <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 12 }}>Same as Home Office / Legal Address</div>
          )}
          <FieldGrid cols={3}>
            <ReadField label="Address Line 1" value={addr?.addressLine1} />
            <ReadField label="Address Line 2" value={addr?.addressLine2} />
            <ReadField label="Country" value={addr?.country} />
            <ReadField label={stateLabel(viewCountry)} value={addr?.state} />
            <ReadField label="City" value={addr?.city} />
            {viewCountry !== CANADA && <ReadField label="County" value={addr?.county} />}
            <ReadField label={zipLabel(viewCountry)} value={addr?.zipCode} />
            <ReadField label="Latitude" value={addr?.latitude} />
            <ReadField label="Longitude" value={addr?.longitude} />
          </FieldGrid>
        </>
      )}
    </section>
  );
}

// ── Contact Details: Primary + Secondary Contacts (CM-07, CM-08) ──────────────
function ContactReadFields({ contact }: { contact: ContactDto }) {
  return (
    <FieldGrid cols={3}>
      <ReadField label="Name" value={contact.name} />
      <ReadField label="Suffix" value={contact.suffix} />
      <ReadField label="Title" value={contact.title} />
      <ReadField label="Email ID" value={contact.emailId} />
      <ReadField label="Telephone" value={formatPhoneWithFlag(contact.telephoneNumber, contact.telephoneNumberCc)} />
      <ReadField label="Extension" value={contact.extension} />
      <ReadField label="Alternative Telephone" value={formatPhoneWithFlag(contact.altTelephoneNumber, contact.altTelephoneNumberCc)} />
    </FieldGrid>
  );
}

function ContactSection({ contact, secondaryContacts, onSave, onEditingChange }: {
  contact?: ContactDto | null;
  secondaryContacts: ContactDto[];
  onSave: (primary: SaveContactRequest, secondaries: SaveContactRequest[]) => Promise<void>;
  onEditingChange: (editing: boolean) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [primary, setPrimary] = useState<SaveContactRequest>(() => toContactRequest(contact));
  const [secondaries, setSecondaries] = useState<SaveContactRequest[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const startEdit = () => {
    setPrimary(toContactRequest(contact));
    setSecondaries(secondaryContacts.map(toContactRequest));
    setErrors({}); setSubmitted(false);
    setEditing(true);
    onEditingChange(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    onEditingChange(false);
  };

  const changePrimary = (p: SaveContactRequest) => { setPrimary(p); if (submitted) setErrors(validateContactList(p, secondaries)); };
  const changeSecondaries = (s: SaveContactRequest[]) => { setSecondaries(s); if (submitted) setErrors(validateContactList(primary, s)); };

  const save = async () => {
    setSubmitted(true);
    const errs = validateContactList(primary, secondaries);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      await onSave(primary, secondaries);
      setEditing(false);
      onEditingChange(false);
    }
    catch { /* parent shows the error toast; stay in edit mode */ }
    finally { setSaving(false); }
  };

  return (
    <section style={editing ? editingPanel : panel}>
      <SectionHeader title="Contact Details" editing={editing} onEdit={startEdit} />
      {editing ? (
        <>
          <ContactListEditor primary={primary} secondaries={secondaries} errors={errors}
            onPrimaryChange={changePrimary} onSecondariesChange={changeSecondaries} />
          <SectionActions onCancel={cancelEdit} onSave={save} saving={saving} />
        </>
      ) : contact ? (
        <>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#1f2937', marginBottom: 12 }}>Primary Contact</div>
          <ContactReadFields contact={contact} />
          {secondaryContacts.map((s, i) => (
            <div key={s.id ?? i} style={{ borderTop: '1px solid #e5e7eb', marginTop: 16, paddingTop: 16 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#1f2937', marginBottom: 12 }}>Secondary Contact {i + 1}</div>
              <ContactReadFields contact={s} />
            </div>
          ))}
        </>
      ) : (
        <div style={{ textAlign: 'center', padding: '20px 0', color: '#6b7280', fontSize: 13 }}>No Data Available</div>
      )}
    </section>
  );
}

// ── Tab 1: Client Information ──────────────────────────────────────────────────
function ClientInfoTab({ client, onRefresh, showToast, onEditingChange }: {
  client: ClientDetail;
  onRefresh: () => void;
  showToast: (msg: string, ok?: boolean) => void;
  onEditingChange: (editing: boolean) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [editingSections, setEditingSections] = useState<Set<string>>(() => new Set());
  const [form, setForm] = useState<SaveClientInfoRequest>({ companyName: client.companyName });
  const [errors, setErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState(false);
  const [domicileValidatedBySave, setDomicileValidatedBySave] = useState(false);
  const [saving, setSaving] = useState(false);

  const hasLogo = (f: SaveClientInfoRequest) => !!(f.logoBase64 ?? client.logoBase64);

  const setSectionEditing = useCallback((section: string, isEditing: boolean) => {
    setEditingSections(current => {
      const next = new Set(current);
      if (isEditing) next.add(section);
      else next.delete(section);
      return next;
    });
  }, []);

  useEffect(() => {
    onEditingChange(editing || editingSections.size > 0);
  }, [editing, editingSections, onEditingChange]);

  const startEdit = () => {
    setForm({
      companyName: client.companyName, typeOfCompany: client.typeOfCompany,
      naicCode: client.naicCode, registeredTradeMark: client.registeredTradeMark,
      domicileCountry: client.domicileCountry || 'United States', stateOfDomicile: client.stateOfDomicile,
      stateAllowedToOperate: client.stateAllowedToOperate, federalTaxId: client.federalTaxId,
      ownedBy: client.ownedBy, numberOfEmployees: client.numberOfEmployees,
      estDirectWrittenPremium: client.estDirectWrittenPremium, yearBusinessStarted: client.yearBusinessStarted,
      businessDescription: client.businessDescription, emailId: client.emailId,
      telephoneNumber: client.telephoneNumber, telephoneNumberCc: client.telephoneNumberCc ?? PHONE_CC_US,
      extension: client.extension, clientUrl: client.clientUrl,
      clientOnboardingDate: client.clientOnboardingDate || todayMmDdYyyy(), status: client.status,
    });
    setErrors({}); setSubmitted(false); setDomicileValidatedBySave(false);
    setEditing(true);
  };

  const patch = (p: Partial<SaveClientInfoRequest>) => setForm(f => {
    const next = { ...f, ...p };
    if (submitted) {
      const nextErrors = validateClientInfo(next, hasLogo(next));
      setErrors(domicileValidatedBySave ? nextErrors : clearDomicileErrors(nextErrors));
    }
    return next;
  });
  const up = (k: keyof SaveClientInfoRequest) => (v: string) => patch({ [k]: v });
  const handleDomicileCountryChange = (country: string) => {
    if (country === form.domicileCountry) return;
    setForm(current => changeDomicileCountry(current, country));
    setErrors(clearDomicileErrors);
    setDomicileValidatedBySave(false);
  };
  const handleDomicileStateChange = (state: string) => {
    setForm(current => ({ ...current, stateOfDomicile: state }));
    setErrors(clearDomicileErrors);
    setDomicileValidatedBySave(false);
  };

  const save = async () => {
    setSubmitted(true);
    setDomicileValidatedBySave(true);
    const errs = validateClientInfo(form, hasLogo(form));
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      await clientManagementApi.updateInfo({ ...form, companyName: form.companyName.trim() });
      await onRefresh();
      setEditing(false);
      showToast('Client information saved.');
    } catch (err) { showToast(apiErrorMessage(err, 'Failed to save.'), false); }
    finally { setSaving(false); }
  };

  // Section handlers rethrow so the section stays in edit mode on failure.
  const run = async (action: () => Promise<unknown>, ok: string) => {
    try { await action(); onRefresh(); showToast(ok); }
    catch (err) { showToast(apiErrorMessage(err, 'Failed to save.'), false); throw err; }
  };

  const handleSaveAddress = (req: SaveAddressRequest) => run(() => clientManagementApi.saveAddress(req), 'Address saved.');
  const handleSaveContacts = (primary: SaveContactRequest, secondaryContacts: SaveContactRequest[]) =>
    run(() => clientManagementApi.saveContacts({ primary, secondaryContacts }), 'Contact details saved.');
  const handleSaveOffice = (req: SaveOfficeRequest) => run(() => clientManagementApi.saveOffice(req), 'Office saved.');
  const handleDeleteOffice = async (officeId: number) => {
    try { await clientManagementApi.deleteOffice(officeId); onRefresh(); showToast('Office deleted.'); }
    catch (err) { showToast(apiErrorMessage(err, 'Failed to delete office.'), false); }
  };

  const domicileState = `${stateLabel(form.domicileCountry)} of Domicile`;

  return (
    <div>
      {/* Client Primary Information */}
      <section style={editing ? editingPanel : panel}>
        <SectionHeader title="Client Primary Information" editing={editing} onEdit={startEdit} />

        {/* Auto-generated ID banner */}
        <div style={{ height: 38, background: '#e3faef', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 12px', color: '#006b3c', borderRadius: 3, marginBottom: 16 }}>
          <strong style={{ fontSize: 13 }}>Client ID — {client.clientCode}</strong>
          <span style={{ fontSize: 11, color: '#374151' }}>Auto Generated</span>
        </div>

        {/* Logo */}
        {!editing && (
          <div style={{ width: 120, height: 72, background: '#f6f8fb', border: '1px solid #d8dee6', borderRadius: 3, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9ca3af', fontSize: 11, marginBottom: 16 }}>
            {client.logoBase64
              ? <img src={`data:${client.logoContentType};base64,${client.logoBase64}`} alt="logo" style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: 3 }} />
              : 'No Logo'}
          </div>
        )}

        {editing ? (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 12 }}>
              <span style={{ fontSize: 13, fontWeight: 500, color: '#111827' }}>Status</span>
              <div style={{ display: 'flex', gap: 12, height: 34, alignItems: 'center' }}>
                {(['Active', 'Inactive'] as const).map(s => (
                  <label key={s} style={{ display: 'flex', gap: 4, alignItems: 'center', fontSize: 13, cursor: 'pointer' }}>
                    <input type="radio" checked={form.status === s} onChange={() => patch({ status: s })} style={{ accentColor: '#0B5AA0' }} /> {s}
                  </label>
                ))}
              </div>
            </div>
            <ImageUpload
              label="Client Logo"
              required
              error={errors.logo}
              value={form.logoBase64 ?? client.logoBase64}
              contentType={form.logoContentType ?? client.logoContentType}
              onChange={(b64, ct, name) => patch({ logoBase64: b64, logoContentType: ct, logoFileName: name })}
            />
            <div className="fg2">
              <Field label="Company Name" required error={errors.companyName}>
                <TextInput value={form.companyName} onChange={up('companyName')} maxLength={75} error={errors.companyName} />
              </Field>
              <Field label="Registered Trade Mark">
                <TextInput value={form.registeredTradeMark} onChange={up('registeredTradeMark')} maxLength={75} />
              </Field>
              <Field label="Type of Company" required error={errors.typeOfCompany}>
                <OptionSelect value={form.typeOfCompany} onChange={up('typeOfCompany')} options={COMPANY_TYPES} error={errors.typeOfCompany} />
              </Field>
              <Field label="NAIC Code" required error={errors.naicCode}>
                <TextInput value={form.naicCode} onChange={v => patch({ naicCode: digitsOnly(v, 5) })} maxLength={5} placeholder="#####" error={errors.naicCode} />
              </Field>
              <Field label="Client Registration Date">
                <TextInput value={client.clientRegistrationDate} onChange={() => {}} readOnly />
              </Field>
              <Field label="Domicile Country" required error={errors.domicileCountry}>
                <Select value={form.domicileCountry} options={COUNTRIES} error={errors.domicileCountry}
                  onChange={handleDomicileCountryChange} />
              </Field>
              <Field label={domicileState} required error={errors.stateOfDomicile}>
                <Select value={form.stateOfDomicile} onChange={handleDomicileStateChange} options={regionOptions(form.domicileCountry)}
                  resetKey={form.domicileCountry} error={errors.stateOfDomicile} />
              </Field>
              <Field label="State Allowed to Operate">
                <MultiSelect
                  value={form.stateAllowedToOperate}
                  onChange={up('stateAllowedToOperate')}
                  options={US_STATE_NAMES}
                  ariaLabel="State Allowed to Operate"
                  placeholder="Select states..."
                />
              </Field>
              <Field label="Federal Tax ID" required error={errors.federalTaxId}>
                <TextInput value={form.federalTaxId} onChange={v => patch({ federalTaxId: formatFederalTaxId(v) })} maxLength={10} placeholder="##-#######" error={errors.federalTaxId} />
              </Field>
              <Field label="Owned By">
                <TextInput value={form.ownedBy} onChange={up('ownedBy')} maxLength={75} />
              </Field>
              <Field label="No. of Employees" error={errors.numberOfEmployees}>
                <TextInput value={form.numberOfEmployees} onChange={v => patch({ numberOfEmployees: digitsOnly(v, 10) })} maxLength={10} error={errors.numberOfEmployees} />
              </Field>
              <Field label="Est. Direct Written Premium">
                <Select value={form.estDirectWrittenPremium} onChange={up('estDirectWrittenPremium')} options={EST_DWP_OPTIONS} />
              </Field>
              <Field label="Year Business Started" error={errors.yearBusinessStarted}>
                <YearPicker value={form.yearBusinessStarted} onChange={v => patch({ yearBusinessStarted: v })} error={errors.yearBusinessStarted} />
              </Field>
              <Field label="Client On-boarding Date">
                <TextInput value={form.clientOnboardingDate} onChange={() => {}} readOnly />
              </Field>
              <Field label="Email ID" error={errors.emailId}>
                <TextInput value={form.emailId} onChange={up('emailId')} maxLength={50} error={errors.emailId} />
              </Field>
              <Field label="Telephone" error={errors.telephoneNumber}>
                <PhoneInput value={form.telephoneNumber} cc={form.telephoneNumberCc} error={errors.telephoneNumber}
                  onChange={up('telephoneNumber')} onCcChange={up('telephoneNumberCc')} />
              </Field>
              <Field label="Extension" error={errors.extension}>
                <ExtensionInput value={form.extension} onChange={v => patch({ extension: v })} error={errors.extension} />
              </Field>
              <Field label="Client URL">
                <TextInput value={form.clientUrl} onChange={up('clientUrl')} maxLength={50} />
              </Field>
              <Field label="Business Description" error={errors.businessDescription} style={{ gridColumn: '1 / -1' }}>
                <TextInput value={form.businessDescription} onChange={up('businessDescription')} maxLength={BUSINESS_DESCRIPTION_MAX} error={errors.businessDescription} textarea />
              </Field>
            </div>
            <SectionActions onCancel={() => setEditing(false)} onSave={save} saving={saving} />
          </>
        ) : (
          <FieldGrid cols={3}>
            <ReadField label="Status" value={client.status} />
            <ReadField label="Company Name" value={client.companyName} />
            <ReadField label="Type of Company" value={client.typeOfCompany} />
            <ReadField label="NAIC Code" value={client.naicCode} />
            <ReadField label="Registered Trade Mark" value={client.registeredTradeMark} />
            <ReadField label="Domicile Country" value={client.domicileCountry} />
            <ReadField label={`${stateLabel(client.domicileCountry)} of Domicile`} value={client.stateOfDomicile} />
            <ReadField label="State Allowed to Operate" value={client.stateAllowedToOperate} />
            <ReadField label="Federal Tax ID" value={client.federalTaxId} />
            <ReadField label="Owned By" value={client.ownedBy} />
            <ReadField label="No. of Employees" value={client.numberOfEmployees} />
            <ReadField label="Est. Direct Written Premium" value={client.estDirectWrittenPremium} />
            <ReadField label="Year Business Started" value={client.yearBusinessStarted} />
            <ReadField label="Client On-boarding Date" value={client.clientOnboardingDate} />
            <ReadField label="Email ID" value={client.emailId} />
            <ReadField label="Telephone" value={formatPhoneWithFlag(client.telephoneNumber, client.telephoneNumberCc)} />
            <ReadField label="Extension" value={client.extension} />
            <ReadField label="Client URL" value={client.clientUrl} />
            <div style={{ gridColumn: '1 / -1' }}>
              <ReadField label="Business Description" value={client.businessDescription} />
            </div>
          </FieldGrid>
        )}
      </section>

      <AddressSection
        title="Home Office / Legal Address"
        addressType="Legal"
        addr={client.legalAddress}
        onSave={handleSaveAddress}
        onEditingChange={isEditing => setSectionEditing('legalAddress', isEditing)}
      />
      <AddressSection
        title="Mailing Address"
        addressType="Mailing"
        addr={client.mailingAddress}
        legalAddr={client.legalAddress}
        onSave={handleSaveAddress}
        onEditingChange={isEditing => setSectionEditing('mailingAddress', isEditing)}
      />
      <ContactSection
        contact={client.primaryContact}
        secondaryContacts={client.secondaryContacts ?? []}
        onSave={handleSaveContacts}
        onEditingChange={isEditing => setSectionEditing('contacts', isEditing)}
      />

      <OfficeLocations offices={client.offices} onSave={handleSaveOffice} onDelete={handleDeleteOffice} />
    </div>
  );
}

// ── Tab 2: Client Company Information ─────────────────────────────────────────
function CompanyInfoTab({ client, onRefresh, showToast }: {
  client: ClientDetail;
  onRefresh: () => void;
  showToast: (msg: string, ok?: boolean) => void;
}) {
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [showCompanyModal, setShowCompanyModal] = useState<'add' | CompanyDto | null>(null);
  const [deletingCompanyId, setDeletingCompanyId] = useState<number | null>(null);

  const toggleExpand = (id: number) =>
    setExpanded(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const handleSaveCompany = async (req: SaveCompanyRequest) => {
    try {
      await clientManagementApi.saveCompany(req);
      onRefresh();
      showToast('Company saved.');
    } catch { showToast('Failed to save company.', false); throw new Error(); }
  };

  const handleDeleteCompany = async () => {
    if (deletingCompanyId == null) return;
    await clientManagementApi.deleteCompany(deletingCompanyId);
    setDeletingCompanyId(null);
    onRefresh();
    showToast('Company deleted.');
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}>
        <button onClick={() => setShowCompanyModal('add')} style={btnPrimary}>+ Add Company</button>
      </div>

      {client.companies.length === 0 && (
        <div style={{ ...panel, textAlign: 'center', padding: '36px 0', color: '#6b7280', fontSize: 13 }}>
          No companies added yet.
        </div>
      )}

      {client.companies.map(co => (
        <div key={co.id} style={{ border: '1px solid #d8dee6', borderRadius: 4, marginBottom: 10, overflow: 'hidden', background: '#fff' }}>
          {/* Accordion header */}
          <div
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: expanded.has(co.id) ? '#eff6ff' : '#f6f8fb', cursor: 'pointer', borderBottom: expanded.has(co.id) ? '1px solid #d8dee6' : 'none' }}
            onClick={() => toggleExpand(co.id)}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 22, height: 22, borderRadius: '50%', border: '2px solid #93c5fd', color: '#1d4ed8', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700, flexShrink: 0 }}>
                {expanded.has(co.id) ? '−' : '+'}
              </span>
              <span style={{ fontWeight: 700, fontSize: 14, color: '#1d4ed8' }}>{co.companyName}</span>
              <span style={{ fontSize: 11, color: '#6b7280', background: '#e5e7eb', padding: '2px 8px', borderRadius: 10 }}>{co.companyCode}</span>
              <span style={{ fontSize: 11, color: co.status === 'Active' ? '#16a34a' : '#6b7280', background: co.status === 'Active' ? '#dcfce7' : '#f3f4f6', padding: '2px 8px', borderRadius: 10 }}>{co.status}</span>
            </div>
            <div style={{ display: 'flex', gap: 6 }} onClick={e => e.stopPropagation()}>
              <button onClick={() => setShowCompanyModal(co)} title="Edit" style={{ ...btnSecondary, height: 28, padding: '0 10px', fontSize: 12, display: 'flex', alignItems: 'center', gap: 4 }}>
                <PencilIcon /> Edit
              </button>
              <button onClick={() => setDeletingCompanyId(co.id)} title="Delete" style={{ ...btnDanger, height: 28, padding: '0 10px', fontSize: 12, display: 'flex', alignItems: 'center', gap: 4 }}>
                <TrashIcon /> Delete
              </button>
            </div>
          </div>

          {expanded.has(co.id) && (
            <div style={{ padding: 16 }}>
              {/* Company Primary Info (read-only view; edit via modal) */}
              <section style={panel}>
                <div style={{ height: 38, background: '#e3faef', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 12px', color: '#006b3c', borderRadius: 3, marginBottom: 14 }}>
                  <strong style={{ fontSize: 13 }}>Client Company ID — {co.companyCode}</strong>
                  <span style={{ fontSize: 11, color: '#374151' }}>Auto Generated</span>
                </div>
                <FieldGrid cols={3}>
                  <ReadField label="Company Name" value={co.companyName} />
                  <ReadField label="Status" value={co.status} />
                  <ReadField label="Domicile Country" value={co.domicileCountry} />
                  <ReadField label="State of Domicile" value={co.stateOfDomicile} />
                  <ReadField label="NAIC Code" value={co.naicCode} />
                  <ReadField label="Federal Tax ID" value={co.federalTaxId} />
                  <ReadField label="Email ID" value={co.emailId} />
                  <ReadField label="Telephone Number" value={co.telephoneNumber} />
                  <ReadField label="URL" value={co.url} />
                  <ReadField label="Business Description" value={co.businessDescription} />
                </FieldGrid>
              </section>

              {/* Addresses */}
              <section style={panel}>
                <h2 style={{ fontSize: 16, fontWeight: 800, color: '#111827', margin: '0 0 14px' }}>Home Office / Legal Address</h2>
                <FieldGrid cols={3}>
                  <ReadField label="Address Line 1" value={co.legalAddress?.addressLine1} />
                  <ReadField label="Country" value={co.legalAddress?.country} />
                  <ReadField label="State" value={co.legalAddress?.state} />
                  <ReadField label="City" value={co.legalAddress?.city} />
                  <ReadField label="County" value={co.legalAddress?.county} />
                  <ReadField label="Zip Code" value={co.legalAddress?.zipCode} />
                </FieldGrid>
              </section>

              <section style={panel}>
                <h2 style={{ fontSize: 16, fontWeight: 800, color: '#111827', margin: '0 0 14px' }}>Mailing Address</h2>
                <FieldGrid cols={3}>
                  <ReadField label="Address Line 1" value={co.mailingAddress?.addressLine1} />
                  <ReadField label="Country" value={co.mailingAddress?.country} />
                  <ReadField label="State" value={co.mailingAddress?.state} />
                  <ReadField label="City" value={co.mailingAddress?.city} />
                  <ReadField label="County" value={co.mailingAddress?.county} />
                  <ReadField label="Zip Code" value={co.mailingAddress?.zipCode} />
                </FieldGrid>
              </section>

              <section style={panel}>
                <h2 style={{ fontSize: 16, fontWeight: 800, color: '#111827', margin: '0 0 14px' }}>Primary Contact</h2>
                <FieldGrid cols={3}>
                  <ReadField label="Name" value={co.primaryContact?.name} />
                  <ReadField label="Title" value={co.primaryContact?.title} />
                  <ReadField label="Email ID" value={co.primaryContact?.emailId} />
                  <ReadField label="Telephone Number" value={co.primaryContact?.telephoneNumber} />
                </FieldGrid>
              </section>
            </div>
          )}
        </div>
      ))}

      {showCompanyModal && (
        <CompanyModal
          company={showCompanyModal === 'add' ? undefined : showCompanyModal}
          onSave={handleSaveCompany}
          onClose={() => setShowCompanyModal(null)}
        />
      )}
      {deletingCompanyId != null && (
        <DeleteModal label="company" onConfirm={handleDeleteCompany} onCancel={() => setDeletingCompanyId(null)} />
      )}
    </div>
  );
}

// ── Tab 3: Client Company Products ────────────────────────────────────────────
function ProductsTab({ client }: { client: ClientDetail }) {
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | null>(
    client.companies.length > 0 ? client.companies[0].id : null
  );
  const [category, setCategory] = useState<'Personal' | 'Commercial' | 'Specialty'>('Personal');
  const [productAccess, setProductAccess] = useState<ProductAccessDto[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<ProductAccessDto | null>(null);
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const [jurisdictionModal, setJurisdictionModal] = useState<ProductAccessDto | null>(null);
  const [menuOpen, setMenuOpen] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const loadProducts = useCallback(async (companyId: number) => {
    const result = await clientManagementApi.getProductAccess(companyId);
    setProductAccess(result);
    setSelectedProduct(null);
  }, []);

  useEffect(() => {
    if (selectedCompanyId != null) loadProducts(selectedCompanyId);
  }, [selectedCompanyId, loadProducts]);

  const filtered = productAccess.filter(p => p.category === category);
  const selectedCompany = client.companies.find(c => c.id === selectedCompanyId);
  const totalLob = productAccess.filter(p => p.selectedSubProductCount > 0).length;
  const totalSub = productAccess.reduce((sum, p) => sum + p.selectedSubProductCount, 0);

  const toggleSubProduct = async (product: ProductAccessDto, subId: number, checked: boolean) => {
    if (!selectedCompanyId) return;
    const updatedIds = checked
      ? [...product.subProducts.filter(s => s.isSelected).map(s => s.id), subId]
      : product.subProducts.filter(s => s.isSelected && s.id !== subId).map(s => s.id);
    const req: SaveProductAccessRequest = { productId: product.productId, subProductIds: updatedIds, jurisdictions: product.jurisdictions };
    setSaving(true);
    try {
      await clientManagementApi.saveProductAccess(selectedCompanyId, req);
      await loadProducts(selectedCompanyId);
      setSelectedProduct(prev => prev?.productId === product.productId
        ? { ...product, subProducts: product.subProducts.map(s => ({ ...s, isSelected: updatedIds.includes(s.id) })), selectedSubProductCount: updatedIds.length }
        : prev);
    } finally { setSaving(false); }
  };

  const handleJurisdictionSave = async (jurisdictions: JurisdictionDto[]) => {
    if (!selectedCompanyId || !jurisdictionModal) return;
    const req: SaveProductAccessRequest = {
      productId: jurisdictionModal.productId,
      subProductIds: jurisdictionModal.subProducts.filter(s => s.isSelected).map(s => s.id),
      jurisdictions,
    };
    await clientManagementApi.saveProductAccess(selectedCompanyId, req);
    await loadProducts(selectedCompanyId);
  };

  return (
    <div style={{ display: 'flex', height: 560, border: '1px solid #d8dee6', borderRadius: 4, overflow: 'hidden', background: '#fff' }}>
      {/* Company list panel */}
      <div style={{ width: panelCollapsed ? 36 : 210, borderRight: '1px solid #d8dee6', transition: 'width 0.2s', flexShrink: 0, position: 'relative', display: 'flex', flexDirection: 'column' }}>
        <div style={{ height: 42, borderBottom: '1px solid #d8dee6', display: 'flex', alignItems: 'center', justifyContent: panelCollapsed ? 'center' : 'space-between', padding: panelCollapsed ? '0 6px' : '0 12px', background: '#f6f8fb' }}>
          {!panelCollapsed && <span style={{ fontSize: 11, fontWeight: 700, color: '#6b7280', letterSpacing: 0.5 }}>CLIENT COMPANIES</span>}
          <button onClick={() => setPanelCollapsed(!panelCollapsed)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280', fontSize: 16, padding: 0 }}>
            {panelCollapsed ? '▶' : '◀'}
          </button>
        </div>
        {!panelCollapsed && (
          <div style={{ overflowY: 'auto', flex: 1 }}>
            {client.companies.length === 0 && <div style={{ padding: 14, color: '#9ca3af', fontSize: 12 }}>No companies</div>}
            {client.companies.map(co => (
              <div key={co.id} onClick={() => setSelectedCompanyId(co.id)}
                style={{ padding: '10px 12px', cursor: 'pointer', borderBottom: '1px solid #f3f4f6', borderLeft: selectedCompanyId === co.id ? '3px solid #0B5AA0' : '3px solid transparent', background: selectedCompanyId === co.id ? '#eff6ff' : 'transparent' }}>
                <div style={{ fontSize: 13, fontWeight: selectedCompanyId === co.id ? 700 : 400, color: '#111827' }}>{co.companyName}</div>
                <div style={{ fontSize: 11, color: '#6b7280', marginTop: 2 }}>{co.companyCode}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* LOB panel */}
      <div style={{ width: 290, borderRight: '1px solid #d8dee6', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
        {selectedCompany ? (
          <>
            <div style={{ padding: '10px 14px', borderBottom: '1px solid #d8dee6', background: '#f6f8fb' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#374151' }}>{selectedCompany.companyName}</div>
              <div style={{ fontSize: 11, color: '#6b7280' }}>Line of Business & Product Access</div>
            </div>
            <div style={{ display: 'flex', borderBottom: '1px solid #d8dee6' }}>
              {(['Personal', 'Commercial', 'Specialty'] as const).map(cat => (
                <button key={cat} onClick={() => { setCategory(cat); setSelectedProduct(null); }}
                  style={{ flex: 1, height: 36, fontSize: 12, fontWeight: category === cat ? 700 : 400, border: 'none', borderBottom: category === cat ? '2px solid #0B5AA0' : '2px solid transparent', background: 'transparent', cursor: 'pointer', color: category === cat ? '#0B5AA0' : '#6b7280' }}>
                  {cat}
                </button>
              ))}
            </div>
            <div style={{ overflowY: 'auto', flex: 1 }}>
              {filtered.map(p => (
                <div key={p.productId} onClick={() => setSelectedProduct(p)}
                  style={{ padding: '11px 14px', cursor: 'pointer', borderBottom: '1px solid #f3f4f6', background: selectedProduct?.productId === p.productId ? '#eff6ff' : 'transparent', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 500, color: '#111827' }}>{p.productName}</div>
                    <div style={{ fontSize: 11, color: '#6b7280', marginTop: 2 }}>Jurisdictions: {p.jurisdictionCount}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {p.selectedSubProductCount > 0 && (
                      <span style={{ background: '#dbeafe', color: '#1e40af', borderRadius: 10, padding: '2px 7px', fontSize: 11, fontWeight: 700 }}>{p.selectedSubProductCount}</span>
                    )}
                    <div style={{ position: 'relative' }}>
                      <button onClick={e => { e.stopPropagation(); setMenuOpen(menuOpen === p.productId ? null : p.productId); }}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280', fontSize: 18, padding: '0 4px', lineHeight: 1 }}>⋮</button>
                      {menuOpen === p.productId && (
                        <div style={{ position: 'absolute', right: 0, top: '100%', background: '#fff', border: '1px solid #d8dee6', borderRadius: 4, zIndex: 20, minWidth: 190, boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
                          <button onClick={e => { e.stopPropagation(); setJurisdictionModal(p); setMenuOpen(null); }}
                            style={{ display: 'block', width: '100%', textAlign: 'left', padding: '10px 14px', background: 'none', border: 'none', cursor: 'pointer', fontSize: 13, color: '#111827' }}>
                            Set State Jurisdiction
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              {filtered.length === 0 && <div style={{ padding: 20, color: '#9ca3af', fontSize: 13, textAlign: 'center' }}>No LOBs in this category</div>}
            </div>
          </>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, color: '#9ca3af', fontSize: 13 }}>Select a company to view LOBs</div>
        )}
      </div>

      {/* Sub-products panel */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {selectedProduct ? (
          <>
            <div style={{ height: 42, padding: '0 16px', borderBottom: '1px solid #d8dee6', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#f6f8fb' }}>
              <span style={{ fontWeight: 700, fontSize: 13, color: '#111827' }}>{selectedProduct.productName} — Sub Products</span>
              {saving && <span style={{ fontSize: 12, color: '#6b7280' }}>Saving…</span>}
            </div>
            <div style={{ padding: '12px 16px', overflowY: 'auto', flex: 1 }}>
              {selectedProduct.subProducts.map(sp => (
                <div key={sp.id} onClick={() => toggleSubProduct(selectedProduct, sp.id, !sp.isSelected)}
                  style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 3, marginBottom: 6, cursor: 'pointer', background: sp.isSelected ? '#f0fdf4' : '#f6f8fb', border: `1px solid ${sp.isSelected ? '#86efac' : '#d8dee6'}` }}>
                  <span style={{ width: 22, height: 22, borderRadius: '50%', flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: sp.isSelected ? '#16a34a' : '#e5e7eb', color: '#fff', fontSize: 13, fontWeight: 700 }}>
                    {sp.isSelected ? '✓' : ''}
                  </span>
                  <span style={{ fontSize: 13, fontWeight: sp.isSelected ? 600 : 400, color: '#111827' }}>{sp.subProductName}</span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, color: '#9ca3af', fontSize: 13 }}>
            Select a Line of Business to view sub-products
          </div>
        )}
        <div style={{ padding: '10px 16px', borderTop: '1px solid #d8dee6', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 20, fontSize: 13, background: '#f6f8fb' }}>
          <span style={{ color: '#374151' }}>LOBs selected: <strong>{totalLob}</strong></span>
          <span style={{ color: '#374151' }}>Sub-products selected: <strong>{totalSub}</strong></span>
        </div>
      </div>

      {jurisdictionModal && (
        <JurisdictionModal
          current={jurisdictionModal.jurisdictions}
          onSave={handleJurisdictionSave}
          onClose={() => setJurisdictionModal(null)}
        />
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function ClientManagementPage() {
  const navigate = useNavigate();
  const [client, setClient] = useState<ClientDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'info' | 'rights' | 'companies' | 'products'>('info');
  const [viewResetKey, setViewResetKey] = useState(0);
  const [clientViewEditing, setClientViewEditing] = useState(false);
  const [companyDraftActive, setCompanyDraftActive] = useState(false);
  const [showCancelDraft, setShowCancelDraft] = useState(false);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3000);
  };

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setClient(await clientManagementApi.getMyDetail()); }
    catch { setError('Failed to load client profile.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const returnToModuleLanding = useCallback(() => {
    setShowCancelDraft(false);
    setCompanyDraftActive(false);
    setActiveTab('info');
    setClientViewEditing(false);
    // The View screen and its Edit sections share this route. Remount the View
    // content so every section exits Edit mode and discards unsaved local state.
    setViewResetKey(current => current + 1);
    navigate('/client-management', { replace: true });
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [navigate]);

  const handleBack = () => {
    if (activeTab === 'info' && !clientViewEditing) {
      navigate('/dashboard');
      return;
    }
    returnToModuleLanding();
  };

  const TABS = [
    { key: 'info' as const, label: 'Client Information' },
    // SOTP-146: same position as the Add Client wizard's "Assign Client Rights" step.
    { key: 'rights' as const, label: 'Client Rights' },
    { key: 'companies' as const, label: 'Client Company Information' },
    { key: 'products' as const, label: 'Client Company Products' },
  ];

  if (loading) return <div style={{ padding: 40, textAlign: 'center', color: '#6b7280', fontSize: 14 }}>Loading client profile…</div>;
  if (error) return <div style={{ padding: 40, textAlign: 'center', color: '#dc2626', fontSize: 14 }}>{error}</div>;
  if (!client) return <div style={{ padding: 40, textAlign: 'center', color: '#6b7280', fontSize: 14 }}>No client data found.</div>;

  return (
    <div style={{ padding: '16px 20px 60px', background: '#fff', minHeight: '100%' }}>
      {/* Breadcrumb + title */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 6 }}>Client Management / View Client</div>
        <h1 style={{ fontSize: 20, fontWeight: 800, color: '#111827', margin: 0 }}>{client.companyName}</h1>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', borderBottom: '2px solid #e5e7eb', marginBottom: 20, gap: 0 }}>
        {TABS.map(t => (
          <button key={t.key} onClick={() => setActiveTab(t.key)}
            style={{
              padding: '9px 20px', border: 'none', background: 'transparent', cursor: 'pointer',
              fontWeight: activeTab === t.key ? 700 : 400, fontSize: 14,
              color: activeTab === t.key ? '#0B5AA0' : '#6b7280',
              borderBottom: activeTab === t.key ? '2px solid #0B5AA0' : '2px solid transparent',
              marginBottom: -2,
            }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === 'info' && <ClientInfoTab key={viewResetKey} client={client} onRefresh={load} showToast={showToast} onEditingChange={setClientViewEditing} />}
      {activeTab === 'rights' && <ClientRightsTab client={client} toast={showToast} />}
      {activeTab === 'companies' && <ClientCompanyInformation client={client} refresh={load} toast={showToast} onDraftStateChange={setCompanyDraftActive} />}
      {activeTab === 'products' && <ClientCompanyProducts client={client} toast={showToast} />}

      {/* Fixed footer with Back */}
      <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, height: 52, background: '#fff', boxShadow: '0 -2px 8px rgba(15,23,42,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', padding: '0 28px', zIndex: 35 }}>
        <button onClick={() => companyDraftActive && activeTab === 'companies' ? setShowCancelDraft(true) : handleBack()} style={btnSecondary}>Back</button>
      </div>

      {showCancelDraft && <div style={{ position: 'fixed', inset: 0, zIndex: 1500, background: 'rgba(0,0,0,.28)', display: 'grid', placeItems: 'center' }}>
        <div role="dialog" aria-modal="true" aria-labelledby="cancel-company-title" style={{ width: 250, background: '#fff', borderRadius: 5, boxShadow: '0 5px 16px rgba(0,0,0,.22)', padding: '14px 13px 10px', textAlign: 'center' }}>
          <div aria-hidden="true" style={{ fontSize: 28, lineHeight: 1, marginBottom: 8 }}>⚠</div>
          <strong id="cancel-company-title" style={{ display: 'block', fontSize: 12, marginBottom: 8 }}>Are you sure you want to cancel this?</strong>
          <p style={{ margin: '0 0 12px', color: '#586273', fontSize: 10, lineHeight: 1.45 }}>Please confirm if you want to cancel your<br />current transactions. As your data is not saved?</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button type="button" onClick={returnToModuleLanding} style={{ height: 28, border: 0, borderRadius: 3, background: '#0B5AA0', color: '#fff', fontSize: 11, fontWeight: 600 }}>Continue</button>
            <button type="button" onClick={() => setShowCancelDraft(false)} style={{ height: 28, border: '1px solid #d8dee6', borderRadius: 3, background: '#fff', color: '#0B5AA0', fontSize: 11 }}>Cancel</button>
          </div>
        </div>
      </div>}

      {toast && <Toast msg={toast.msg} ok={toast.ok} />}
    </div>
  );
}
