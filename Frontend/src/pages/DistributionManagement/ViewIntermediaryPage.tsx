import { useState, useEffect, useRef } from 'react';
import { KeyRound, Search, Upload, UserRound, Pencil, ChevronsUp } from 'lucide-react';
import { passwordResetApi } from '../../api/passwordReset';
import './ProducerView.css';
import AddProducersPage from './AddProducersPage';
import type { IntermediaryRecord } from '../../types/Distribution';
import { distributionApi as api } from '../../api/distribution';
import SearchableSelect from '../../components/ui/SearchableSelect';
import BulkUploadModal from './BulkUploadModal';
import IntermediaryTypeSelect from './IntermediaryTypeSelect';
import {
  INTERMEDIARY_COUNTRIES,
  includeLegacyValue,
  jurisdictionOptions,
  toSelectOptions,
} from './IntermediaryReferenceData';
import { SPECIALTY_INSURANCE_TYPE } from './ProductReferenceData';
import ProducerLicenseInput, { validateProducerLicense } from './ProducerLicenseInput';
import { IntermediaryAddressFields } from './IntermediaryAddressFields';
import * as fv from '../../utils/fieldValidation';

import { NoMatchFound, SearchClear } from '../../components/ui/SearchBits';
import { RightsAccordion, ALL_PERMS, DEFAULT_PERMS, FEATURE_SCREEN_CODE, initModules, isFeaturePermAllowed } from './AssignRightsPage';
import type { ModuleRow, Perm } from './AssignRightsPage';
interface ViewIntermediaryPageProps {
  record: IntermediaryRecord;
  onBack: () => void;
  onEditStep: (step: 1 | 2 | 3 | 4) => void;
}

// ── Icons ─────────────────────────────────────────────────────────────────────

function PencilIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/>
      <path d="M10 11v6"/><path d="M14 11v6"/>
      <path d="M9 6V4h6v2"/>
    </svg>
  );
}

// Legacy-size row action icons (edit pencil / delete bin) and the up-down sort arrows used in table headers.
function LegacyPencilIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17 3.5a2.1 2.1 0 0 1 3 3L7.5 19 3 20.5 4.5 16z" /><path d="m15 5.5 3 3" />
    </svg>
  );
}
function LegacyTrashIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18M8 6V4h8v2" /><path d="M5.5 6l1 15h11l1-15" /><path d="M10 10v8M14 10v8M7.5 10v8M16.5 10v8" />
    </svg>
  );
}
function SortArrowsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 20V5M4 9l4-4 4 4M16 4v15M12 15l4 4 4-4" /></svg>
  );
}

function FunnelIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true"><path d="M3 4h18l-7 8.5V20l-4-2v-5.5L3 4z" /></svg>
  );
}
function MenuFoldIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M3 12h10M3 18h18M21 9l-3 3 3 3" /></svg>
  );
}
function HamburgerIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
  );
}

function FieldError({ message }: { message?: string }) {
  return message ? <span className="ferr">{message}</span> : null;
}

// ── Custom hook: fetch dropdown options from common_master_type ────────────────

function useDropdown(type: string): string[] {
  const [opts, setOpts] = useState<string[]>([]);
  useEffect(() => {
    api.commonMaster.list(type)
      .then((rows: any[]) => setOpts(rows.map((r: any) => r.dropdown_value ?? r.label)))
      .catch(() => {});
  }, [type]);
  return opts;
}

// ── Custom hook: fetch products from DB ───────────────────────────────────────

function useProducts(isSubProduct?: boolean): any[] {
  const [products, setProducts] = useState<any[]>([]);
  useEffect(() => {
    api.products.list(isSubProduct)
      .then((rows: any[]) => setProducts(rows))
      .catch(() => {});
  }, [isSubProduct]);
  return products;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const STATUS_CLS: Record<string, string> = {
  Active:   'badge badge--active',
  Inactive: 'badge badge--inactive',
  Draft:    'badge badge--draft',
};

const US_STATES = [
  'AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA',
  'KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ',
  'NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT',
  'VA','WA','WV','WI','WY',
];

// SOTP-145: full state names (legacy rows may still hold the two-letter code).
const US_STATE_NAMES: Record<string, string> = {
  AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',FL:'Florida',GA:'Georgia',
  HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',
  MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',
  NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',
  SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming',
};
const stateFullName = (s?: string | null) => { const v = (s ?? '').trim(); return US_STATE_NAMES[v.toUpperCase()] ?? v; };

// Producer non-resident license: letters, digits and hyphen, at most 10 characters.
const NR_LICENSE_PATTERN = /^[A-Za-z0-9-]{1,10}$/;
const toNrLicense = (raw: string) => raw.replace(/[^A-Za-z0-9-]/g, '').slice(0, 10);

const US_STATE_LIST = Object.values(US_STATE_NAMES);

// Searchable single-select used by the Add Non-Resident State(s) pop-ups (legacy look: search box + list, no abbreviations).
// The list is fixed-positioned so it is not clipped by the pop-up body.
function StateSearchSelect({ value, onChange, options, hasError, ariaLabel = 'Non-Resident State' }: {
  value: string; onChange: (v: string) => void; options: string[]; hasError?: boolean; ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [rect, setRect] = useState<{ top: number; left: number; width: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const q = search.trim().toLowerCase();
  const filtered = options.filter(o => o.toLowerCase().includes(q));

  useEffect(() => {
    if (!open) { setSearch(''); return; }
    const close = (ev: MouseEvent) => {
      const t = ev.target as HTMLElement;
      if (ref.current && !ref.current.contains(t) && !t.closest('.vi-state-list')) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const toggle = () => {
    if (!open && ref.current) {
      const r = ref.current.getBoundingClientRect();
      setRect({ top: r.bottom + 2, left: r.left, width: r.width });
    }
    setOpen(o => !o);
  };

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={open} onClick={toggle} onKeyDown={ev => { if (ev.key === 'Escape') setOpen(false); }}
        className={`vi-select${hasError ? ' fi--err' : ''}`}
        style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', textAlign: 'left', cursor: 'pointer', borderColor: open ? '#0B5AA0' : undefined, background: '#fff' }}>
        <span style={{ color: value ? '#111827' : '#6b7280', flex: 1 }}>{value || 'Select...'}</span>
        {value && <span role="button" aria-label="Clear selection" onClick={ev => { ev.stopPropagation(); onChange(''); }} style={{ padding: '0 8px', fontSize: 18, lineHeight: 1, color: '#252a31' }}>×</span>}
        <svg width="12" height="12" viewBox="0 0 10 10" fill="none" stroke="#252a31" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
          style={{ transform: open ? 'rotate(180deg)' : undefined, flex: '0 0 auto' }} aria-hidden="true"><path d="M1.5 3.5L5 7l3.5-3.5" /></svg>
      </button>
      {open && rect && (
        <div className="vi-state-list" style={{ position: 'fixed', zIndex: 3000, top: rect.top, left: rect.left, width: rect.width, background: '#fff', border: '1px solid #d1d5db', borderRadius: 4, boxShadow: '0 4px 14px rgba(0,0,0,.16)' }}>
          <div style={{ position: 'relative', borderBottom: '1px solid #eef0f3' }}>
            <Search size={14} aria-hidden="true" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#6b7280' }} />
            <input type="search" className="vi-state-search" autoFocus placeholder="Search..." value={search} onChange={ev => setSearch(ev.target.value)} onKeyDown={ev => { if (ev.key === 'Escape') setOpen(false); }}
              style={{ width: '100%', boxSizing: 'border-box', height: 42, padding: '0 10px 0 34px', border: 0, outline: 'none', fontSize: 14 }} />
          </div>
          <div role="listbox" style={{ maxHeight: 240, overflowY: 'auto' }}>
            {filtered.map(o => (
              <div key={o} role="option" aria-selected={o === value} onMouseDown={() => { onChange(o); setOpen(false); }}
                style={{ padding: '12px 14px', fontSize: 14, cursor: 'pointer', background: o === value ? '#eaf3fb' : '#fff' }}
                >{o}</div>
            ))}
            {filtered.length === 0 && (options.length === 0
              ? <div style={{ padding: '22px 14px', textAlign: 'center', fontSize: 14, color: '#111827' }}>There are no options to show.</div>
              : <NoMatchFound />)}
          </div>
        </div>
      )}
    </div>
  );
}

// Floating "Top" button (legacy parity): appears once the page is scrolled and returns the view to the top.
function ScrollTopButton() {
  const ref = useRef<HTMLButtonElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const scrollParent = (el: HTMLElement | null): HTMLElement | Window => {
      let node = el?.parentElement ?? null;
      while (node) {
        const oy = getComputedStyle(node).overflowY;
        if ((oy === 'auto' || oy === 'scroll') && node.scrollHeight > node.clientHeight) return node;
        node = node.parentElement;
      }
      return window;
    };
    const targets = new Set<HTMLElement | Window>([window]);
    let node = ref.current?.parentElement ?? null;
    while (node) { targets.add(node); node = node.parentElement; }
    const onScroll = () => {
      let top = window.scrollY;
      targets.forEach(t => { if (t !== window) top = Math.max(top, (t as HTMLElement).scrollTop); });
      setVisible(top > 120);
    };
    targets.forEach(t => t.addEventListener('scroll', onScroll, { passive: true }));
    onScroll();
    return () => targets.forEach(t => t.removeEventListener('scroll', onScroll));
  }, []);
  const goTop = () => {
    let node = ref.current?.parentElement ?? null;
    while (node) { if (node.scrollTop > 0) node.scrollTo({ top: 0, behavior: 'smooth' }); node = node.parentElement; }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  return (
    <button ref={ref} type="button" aria-label="Back to top" onClick={goTop}
      style={{ position: 'fixed', right: 28, bottom: 92, zIndex: 900, width: 46, height: 46, borderRadius: '50%', border: 0, background: '#0B5AA0', color: '#fff', display: visible ? 'flex' : 'none', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 2px 8px rgba(0,0,0,.25)', fontSize: 9, lineHeight: 1 }}>
      <ChevronsUp size={22} /><span>Top</span>
    </button>
  );
}

type TabId = 'details' | 'rights' | 'products' | 'producers' | 'timeline';

// ══════════════════════════════════════════════════════════════════
// TAB 1 — INTERMEDIARY DETAILS
// ══════════════════════════════════════════════════════════════════

function DetailsTab({ record, onRecordChange }: {
  record: IntermediaryRecord;
  onRecordChange: (r: IntermediaryRecord) => void;
}) {
  const legalEntityOpts     = useDropdown('LEGALENTITY');

  const [editPrimary, setEditPrimary] = useState(false);
  const [primForm, setPrimForm] = useState<any>({ status: record.status !== 'Inactive' });
  const primFormRef = useRef<any>({ status: record.status !== 'Inactive' });

  const [editAddr, setEditAddr] = useState(false);
  const [addrForm, setAddrForm] = useState<any>({});
  const [addrErrors, setAddrErrors] = useState<Record<string, string>>({});
  const addrFormRef = useRef<any>({});

  const [editContact, setEditContact] = useState(false);
  const [contacts, setContacts] = useState<any[]>([]);
  const [contactErrors, setContactErrors] = useState<Record<string, string>>({});
  const contactsRef = useRef<any[]>([]);

  const [nrStates, setNrStates]     = useState<any[]>([]);
  const [nrSearch, setNrSearch]     = useState('');
  const [nrDetSort, setNrDetSort] = useState<{ key: string; dir: 1 | -1 }>({ key: '', dir: 1 });
  const [nrEditing, setNrEditing]   = useState<any>(null);
  const [nrEditVal, setNrEditVal]   = useState({ state: '', license: '' });
  const [showNrAdd, setShowNrAdd]   = useState(false);
  const [nrNewState, setNrNewState] = useState('');
  const [nrNewLic,   setNrNewLic]   = useState('');
  const [nrNewErr,   setNrNewErr]   = useState('');

  useEffect(() => {
    const iid = record.id as number;
    if (!iid) return;

    api.intermediaries.get(iid).then((data: any) => {
      const form = {
        name:                   data.intermediary_name            ?? '',
        dba:                    data.doing_business_as            ?? '',
        legalEntity:            data.legal_entity                 ?? '',
        federalTaxId:           data.federal_tax_id               ?? '',
        intermediaryType:       data.type_of_intermediary         ?? '',
        country:                data.country                      ?? '',
        residentState:          data.residential_state            ?? '',
        licenseNumber:          data.license                      ?? '',
        fullProducerVisibility: data.allow_full_producer_visibility ?? false,
        commEmail:              data.commission_disburse_email    ?? '',
        status:                 data.status !== 'Inactive',
      };
      setPrimForm(form);
      primFormRef.current = form;
    }).catch((error: any) => { console.error('Failed to load intermediary details.', error); });

    api.contacts.list(iid).then((rows: any[]) => {
      const mapped = rows
        .sort((a: any, b: any) => (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0))
        .map((c: any) => ({
          id:        c.id,
          name:      c.name               ?? '',
          title:     c.title              ?? '',
          email:     c.email_id           ?? '',
          phone:     c.telephone_number   ?? '',
          altPhone:  c.alt_telephone_no   ?? '',
          extension: c.extension          ?? '',
          isPrimary: c.is_primary         ?? false,
        }));
      setContacts(mapped);
      contactsRef.current = mapped;
    }).catch((error: any) => { if (error?.response?.status !== 404) console.error('Failed to load intermediary contacts.', error); });

    api.nrStates.list(iid).then((rows: any[]) => {
      setNrStates(rows.map((nr: any) => ({ id: nr.id, state: nr.state ?? '', license: nr.license ?? '' })));
    }).catch((error: any) => { if (error?.response?.status !== 404) console.error('Failed to load intermediary NR states.', error); });

    api.address.get(iid).then((addr: any) => {
      if (!addr) return;
      const form = {
        addrLine1:   addr.address_line1 ?? '',
        addrLine2:   addr.address_line2 ?? '',
        addrCountry: addr.country       ?? '',
        addrState:   addr.state         ?? '',
        city:        addr.city          ?? '',
        county:      addr.county        ?? '',
        zipCode:     addr.zip_code      ?? '',
        latitude:    addr.latitude      ?? '',
        longitude:   addr.longitude     ?? '',
        _addrId:     addr.id,
      };
      setAddrForm(form);
      addrFormRef.current = form;
    }).catch((error: any) => { if (error?.response?.status !== 404) console.error('Failed to load intermediary address.', error); });
  }, [record.id]);

  async function savePrimary() {
    const iid = record.id as number;
    const newStatus: 'Active' | 'Inactive' = primForm.status ? 'Active' : 'Inactive';
    try {
      if (iid) {
        await api.intermediaries.update(iid, {
          intermediary_name:              primForm.name,
          doing_business_as:              primForm.dba,
          legal_entity:                   primForm.legalEntity,
          federal_tax_id:                 primForm.federalTaxId,
          type_of_intermediary:           primForm.intermediaryType,
          country:                        primForm.country,
          residential_state:              primForm.residentState,
          license:                        primForm.licenseNumber,
          allow_full_producer_visibility: primForm.fullProducerVisibility,
          commission_disburse_email:      primForm.commEmail,
          status:                         newStatus,
          status_toggle:                  primForm.status,
        });
      }
      primFormRef.current = { ...primForm };
      onRecordChange({ ...record, status: newStatus, name: primForm.name });
      setEditPrimary(false);
    } catch (e: any) {
      alert(e.message ?? 'Failed to save');
    }
  }
  function cancelPrimary() { setPrimForm({ ...primFormRef.current }); setEditPrimary(false); }

  async function saveAddr() {
    const iid = record.id as number;
    // QA §2 standard messages; County is US-only.
    const isCanada = addrForm.addrCountry === fv.CANADA;
    const requiredAddressFields: Array<[string, string]> = [
      ['addrLine1', 'Address Line 1'], ['addrCountry', 'Country'], ['addrState', fv.stateLabel(addrForm.addrCountry)],
      ['city', 'City'], ...(isCanada ? [] : [['county', 'County'] as [string, string]]),
    ];
    const nextErrors = requiredAddressFields.reduce<Record<string, string>>((errors, [field, label]) => {
      if (!String(addrForm[field] ?? '').trim()) errors[field] = fv.required(label);
      return errors;
    }, {});
    fv.checkZip(nextErrors, 'zipCode', addrForm.zipCode, addrForm.addrCountry);
    setAddrErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    const payload = {
      address_line1: addrForm.addrLine1,
      address_line2: addrForm.addrLine2,
      country:       addrForm.addrCountry,
      state:         addrForm.addrState,
      city:          addrForm.city,
      county:        addrForm.county,
      zip_code:      addrForm.zipCode,
      latitude:      addrForm.latitude  || null,
      longitude:     addrForm.longitude || null,
    };
    try {
      if (iid) {
        if (addrForm._addrId) {
          await api.address.update(iid, addrForm._addrId, payload);
        } else {
          const created = await api.address.create(iid, payload);
          setAddrForm((prev: any) => ({ ...prev, _addrId: created.id }));
          addrFormRef.current = { ...addrForm, _addrId: created.id };
        }
      }
      addrFormRef.current = { ...addrForm };
      setEditAddr(false);
    } catch (e: any) {
      alert(e.message ?? 'Failed to save address');
    }
  }
  function cancelAddr() { setAddrForm({ ...addrFormRef.current }); setEditAddr(false); }

  async function saveContacts() {
    const iid = record.id as number;
    const errors: Record<string, string> = {};
    contacts.forEach((contact, index) => fv.checkPhonesDiffer(errors, `${index}_phone`, `${index}_altPhone`, contact.phone, contact.altPhone));
    setContactErrors(errors);
    if (Object.keys(errors).length > 0) return;
    try {
      if (iid) {
        for (const c of contacts) {
          const payload = {
            name:               c.name,
            title:              c.title,
            telephone_number:   c.phone,
            alt_telephone_no:   c.altPhone,
            extension:          c.extension,
            email_id:           c.email,
            is_primary:         c.isPrimary,
          };
          if (c.id && typeof c.id === 'number') {
            await api.contacts.update(iid, c.id, payload);
          } else {
            await api.contacts.create(iid, payload);
          }
        }
      }
      contactsRef.current = contacts;
      setEditContact(false);
    } catch (e: any) {
      alert(e.message ?? 'Failed to save contacts');
    }
  }
  function cancelContacts() { setContacts([...contactsRef.current]); setEditContact(false); }

  function startEditContacts() {
    // Existing records retain their loaded values. A new draft is needed only
    // when this intermediary has never had a contact persisted.
    setContacts(current => current.length > 0 ? current : [{
      id: `contact-${Date.now()}`, name: '', title: '', email: '', phone: '',
      altPhone: '', extension: '', isPrimary: true,
    }]);
    setEditContact(true);
  }

  async function addNrState() {
    if (!nrNewState) { setNrNewErr('Provide Non-Resident State to continue'); return; }
    const iid = record.id as number;
    try {
      if (nrEditing !== null && iid && typeof nrEditing === 'number') {
        const updated = await api.nrStates.update(iid, nrEditing, { state: nrNewState, license: nrNewLic, is_available_in_search: false });
        setNrStates(prev => prev.map(x => x.id === nrEditing ? { ...x, state: updated.state ?? nrNewState, license: updated.license ?? nrNewLic } : x));
      } else if (iid) {
        const created = await api.nrStates.create(iid, { state: nrNewState, license: nrNewLic, is_available_in_search: false });
        setNrStates(prev => [...prev, { id: created.id, state: created.state, license: created.license ?? '' }]);
      } else {
        setNrStates(prev => [...prev, { id: `nr${Date.now()}`, state: nrNewState, license: nrNewLic }]);
      }
      setNrNewState(''); setNrNewLic(''); setNrNewErr(''); setNrEditing(null); setShowNrAdd(false);
    } catch (e: any) {
      alert(e.message ?? 'Failed to add state');
    }
  }

  async function deleteNrState(id: any) {
    const iid = record.id as number;
    try {
      if (iid && typeof id === 'number') {
        await api.nrStates.remove(iid, id);
      }
      setNrStates(prev => prev.filter(s => s.id !== id));
    } catch (e: any) {
      alert(e.message ?? 'Failed to delete state');
    }
  }

  function startEditNr(s: any) { setNrEditing(s.id); setNrNewState(stateFullName(s.state)); setNrNewLic(s.license ?? ''); setNrNewErr(''); setShowNrAdd(true); }

  async function saveEditNr(id: any) {
    const iid = record.id as number;
    try {
      if (iid && typeof id === 'number') {
        await api.nrStates.update(iid, id, { state: nrEditVal.state, license: nrEditVal.license, is_available_in_search: false });
      }
      setNrStates(prev => prev.map(s => s.id === id ? { ...s, ...nrEditVal } : s));
      setNrEditing(null);
    } catch (e: any) {
      alert(e.message ?? 'Failed to update state');
    }
  }

  const residentStateName = stateFullName(primForm.residentState || record.residentState || '');
  const nrStateOptions = US_STATE_LIST.filter(n => n !== residentStateName && (n === nrNewState || !nrStates.some(x => x.id !== nrEditing && stateFullName(x.state) === n)));
  const filteredNr = nrSearch.trim()
    ? nrStates.filter(s => `${stateFullName(s.state)} ${s.license ?? ''}`.toLowerCase().includes(nrSearch.toLowerCase()))
    : nrStates;
  const sortedNr = nrDetSort.key
    ? [...filteredNr].sort((x, y) => String(nrDetSort.key === 'state' ? stateFullName(x.state) : x.license ?? '').localeCompare(String(nrDetSort.key === 'state' ? stateFullName(y.state) : y.license ?? ''), undefined, { numeric: true }) * nrDetSort.dir)
    : filteredNr;

  const primary   = contacts[0] ?? {};
  const secondary = contacts[1] ?? null;

  function fp(k: string) { return (v: string) => setPrimForm((p: any) => ({ ...p, [k]: v })); }
  function fa(k: string) { return (v: string) => setAddrForm((p: any) => ({ ...p, [k]: v })); }
  function setCountry(target: 'primary' | 'address', value: string) {
    if (target === 'primary') {
      setPrimForm((prev: any) => ({
        ...prev,
        country: value,
        residentState: jurisdictionOptions(value).includes(prev.residentState) ? prev.residentState : '',
      }));
      return;
    }
    setAddrForm((prev: any) => ({
      ...prev,
      addrCountry: value,
      addrState: jurisdictionOptions(value).includes(prev.addrState) ? prev.addrState : '',
    }));
  }

  return (
    <div className="vi-connected-card">
      <ScrollTopButton />
      {/* Two-column top row */}
      <div className="vi-details-grid">
        {/* Left column */}
        <div className="vi-details-col">

          {/* Primary Information card */}
          <div className="vi-card">
            <div className="vi-card__hdr">
              <span className="vi-card__title">Primary Information</span>
              <div className="vi-card__hdr-actions">
                {!editPrimary ? (
                  <button className="vi-icon-btn" title="Edit" onClick={() => { setPrimForm({ ...primFormRef.current }); setEditPrimary(true); }}>
                    <PencilIcon />
                  </button>
                ) : (
                  <>
                    <button className="vi-btn-cancel" onClick={cancelPrimary}>Cancel</button>
                    <button className="vi-btn-save"   onClick={savePrimary}>Save</button>
                  </>
                )}
              </div>
            </div>
            <div className="vi-card__body">
              {!editPrimary ? (
                <>
                  <div className="vi-profile-box">
                    <div className="vi-profile-large">
                      <svg viewBox="0 0 80 90" fill="none" width="72" height="80">
                        <circle cx="40" cy="26" r="20" fill="#b0b8c4"/>
                        <path d="M2 88 Q2 58 40 58 Q78 58 78 88Z" fill="#b0b8c4"/>
                      </svg>
                    </div>
                  </div>

                  <div className="vi-field-grid">
                    <div className="vi-field">
                      <span className="vi-label">Name</span>
                      <span className="vi-value">{primForm.name || '—'}</span>
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">Doing Business As</span>
                      <span className="vi-value vi-value--muted">{primForm.dba || '—'}</span>
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">Legal Entity</span>
                      <span className="vi-value">{primForm.legalEntity || '—'}</span>
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">Federal Tax ID</span>
                      <span className="vi-value vi-value--mono">{primForm.federalTaxId || record.federalTaxId || '—'}</span>
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">Intermediary ID</span>
                      <span className="vi-value vi-value--mono">{String(record.id).padStart(5, '0')}</span>
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">Status</span>
                      <span className={STATUS_CLS[record.status] ?? 'badge badge--draft'}>• {record.status}</span>
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">Type of Intermediary</span>
                      <span className="vi-value">{primForm.intermediaryType || record.intermediaryType || '—'}</span>
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">Country</span>
                      <span className="vi-value">{primForm.country || '—'}</span>
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">Resident State</span>
                      <span className="vi-value">{primForm.residentState || record.residentState || '—'}</span>
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">License Number</span>
                      <span className="vi-value vi-value--mono">{primForm.licenseNumber || '—'}</span>
                    </div>
                    <div className="vi-field" style={{ gridColumn: '1 / -1' }}>
                      <span className="vi-label">Allow Full Producer Visibility</span>
                      <span className="vi-value">{primForm.fullProducerVisibility ? 'Yes' : 'No'}</span>
                    </div>
                  </div>
                  <div className="vi-sub-title">Commission Disbursement Credentials</div>
                  <div className="vi-field-grid">
                    <div className="vi-field">
                      <span className="vi-label">Business Name</span>
                      <span className="vi-value vi-value--muted">{primForm.commBusinessName || primForm.name || '—'}</span>
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">Email</span>
                      <span className="vi-value vi-value--muted">{primForm.commEmail || '—'}</span>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="vi-id-banner">
                    <span>Intermediary ID -{String(record.id).padStart(5, '0')}</span>
                    <small>Auto Generated</small>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 16 }}>
                    <div className="vi-field">
                      <span className="vi-label">Status</span>
                      <label className="vi-toggle-wrap">
                        <label className="vi-toggle">
                          <input type="checkbox" checked={!!primForm.status}
                            onChange={e => fp('status')(e.target.checked as any)} />
                          <span className="vi-toggle-slider" />
                        </label>
                        <span className="vi-toggle-label">{primForm.status ? 'Active' : 'Inactive'}</span>
                      </label>
                    </div>
                    <div className="vi-field" style={{ alignItems: 'flex-end' }}>
                      <span className="vi-label">Allow Full Producer Visibility</span>
                      <label className="vi-toggle-wrap">
                        <label className="vi-toggle">
                          <input type="checkbox" checked={!!primForm.fullProducerVisibility}
                            onChange={e => fp('fullProducerVisibility')(e.target.checked as any)} />
                          <span className="vi-toggle-slider" />
                        </label>
                      </label>
                    </div>
                  </div>

                  <LogoDropzone label="Upload Logo" />

                  <div className="vi-field-grid">
                    <div className="vi-field">
                      <span className="vi-label">* Name</span>
                      <input className="vi-input" value={primForm.name || ''} onChange={e => fp('name')(e.target.value)} />
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">Doing Business As</span>
                      <input className="vi-input" value={primForm.dba || ''} onChange={e => fp('dba')(e.target.value)} />
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">* Legal Entity</span>
                      <select className="vi-select" value={primForm.legalEntity || ''} onChange={e => fp('legalEntity')(e.target.value)}>
                        <option value="">Select…</option>
                        {legalEntityOpts.map(t => <option key={t}>{t}</option>)}
                      </select>
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">* Federal Tax ID</span>
                      <input className="vi-input" value={primForm.federalTaxId || ''} onChange={e => fp('federalTaxId')(e.target.value)} />
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">* Type of Intermediary</span>
                      <IntermediaryTypeSelect
                        className="vi-select"
                        value={primForm.intermediaryType || ''}
                        onChange={fp('intermediaryType')}
                      />
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">* Country</span>
                      <SearchableSelect
                        value={primForm.country || ''}
                        onChange={value => setCountry('primary', value)}
                        options={toSelectOptions(INTERMEDIARY_COUNTRIES, primForm.country || '')}
                        placeholder="Search..."
                        clearable
                      />
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">* Resident State</span>
                      <select className="vi-select" value={primForm.residentState || ''} onChange={e => fp('residentState')(e.target.value)}>
                        <option value="">Select…</option>
                        {includeLegacyValue(jurisdictionOptions(primForm.country || ''), primForm.residentState || '').map(s => <option key={s}>{s}</option>)}
                      </select>
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">* License</span>
                      <input className="vi-input" value={primForm.licenseNumber || ''} onChange={e => fp('licenseNumber')(e.target.value)} />
                    </div>
                  </div>

                  <div className="vi-sub-title">Commission Disbursement Credentials</div>
                  <p style={{ fontSize: 12, color: '#2563eb', margin: '0 0 12px', lineHeight: 1.5 }}>
                    An email address is required to create an account in DisburseCloud, which is our vendor to disburse monthly commissions.
                    Please enter the email address which you want to use to create an account in DisburseCloud.
                    This will be included in an email to the Intermediary once the record has been created.
                  </p>
                  <div className="vi-field-grid">
                    <div className="vi-field">
                      <span className="vi-label">Business Name</span>
                      <input className="vi-input" value={primForm.name || ''} disabled
                        style={{ background: '#f3f4f6', color: '#9ca3af', cursor: 'not-allowed' }} />
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">* Email</span>
                      <input className="vi-input" value={primForm.commEmail || ''} onChange={e => fp('commEmail')(e.target.value)} />
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right column */}
        <div className="vi-details-col">

          {/* Home Office / Legal Address */}
          <div className="vi-card">
            <div className="vi-card__hdr">
              <span className="vi-card__title">Home Office / Legal Address</span>
              <div className="vi-card__hdr-actions">
                {!editAddr ? (
                  <button className="vi-icon-btn" title="Edit" onClick={() => { setAddrForm({ ...addrFormRef.current }); setAddrErrors({}); setEditAddr(true); }}>
                    <PencilIcon />
                  </button>
                ) : (
                  <>
                    <button className="vi-btn-cancel" onClick={cancelAddr}>Cancel</button>
                    <button className="vi-btn-save"   onClick={saveAddr}>Save</button>
                  </>
                )}
              </div>
            </div>
            <div className="vi-card__body">
              {!editAddr ? (
                <div className="vi-field-grid">
                  <div className="vi-field" style={{ gridColumn: '1 / -1' }}>
                    <span className="vi-label">Address Line 1</span>
                    <span className="vi-value">{addrForm.addrLine1 || '—'}</span>
                  </div>
                  <div className="vi-field" style={{ gridColumn: '1 / -1' }}>
                    <span className="vi-label">Address Line 2</span>
                    <span className="vi-value vi-value--muted">{addrForm.addrLine2 || '—'}</span>
                  </div>
                  <div className="vi-field">
                    <span className="vi-label">Country</span>
                    <span className="vi-value">{addrForm.addrCountry || '—'}</span>
                  </div>
                  <div className="vi-field">
                    <span className="vi-label">State</span>
                    <span className="vi-value">{addrForm.addrState || '—'}</span>
                  </div>
                  <div className="vi-field">
                    <span className="vi-label">City</span>
                    <span className="vi-value">{addrForm.city || '—'}</span>
                  </div>
                  <div className="vi-field">
                    <span className="vi-label">County</span>
                    <span className="vi-value vi-value--muted">{addrForm.county || '—'}</span>
                  </div>
                  <div className="vi-field">
                    <span className="vi-label">Zip Code</span>
                    <span className="vi-value vi-value--mono">{addrForm.zipCode || '—'}</span>
                  </div>
                  <div className="vi-field">
                    <span className="vi-label">Latitude</span>
                    <span className="vi-value vi-value--muted">{addrForm.latitude || '—'}</span>
                  </div>
                  <div className="vi-field">
                    <span className="vi-label">Longitude</span>
                    <span className="vi-value vi-value--muted">{addrForm.longitude || '—'}</span>
                  </div>
                </div>
              ) : (
                <div className="card distribution-form-card">
                  <IntermediaryAddressFields
                    value={{ googleSearch: addrForm.googleSearch || '', enterManually: addrForm.enterManually ?? false,
                      addrLine1: addrForm.addrLine1 || '', addrLine2: addrForm.addrLine2 || '', addrCountry: addrForm.addrCountry || '',
                      addrState: addrForm.addrState || '', city: addrForm.city || '', county: addrForm.county || '', zipCode: addrForm.zipCode || '',
                      latitude: addrForm.latitude || '', longitude: addrForm.longitude || '' }}
                    errors={addrErrors}
                    onChange={(field, nextValue) => {
                      setAddrForm((previous: any) => ({ ...previous, [field]: nextValue }));
                      setAddrErrors(previous => ({ ...previous, [field]: '' }));
                    }}
                  />
                  {false && <>
                  <div className="vi-field">
                    <span className="vi-label">Country</span>
                    <SearchableSelect
                      value={addrForm.addrCountry || ''}
                      onChange={value => setCountry('address', value)}
                      options={toSelectOptions(INTERMEDIARY_COUNTRIES, addrForm.addrCountry || '')}
                      placeholder="Search..."
                      clearable
                    />
                  </div>
                  <div className="vi-field">
                    <span className="vi-label">State</span>
                    <select className="vi-select" value={addrForm.addrState || ''} onChange={e => fa('addrState')(e.target.value)}>
                      <option value="">Select…</option>
                      {includeLegacyValue(jurisdictionOptions(addrForm.addrCountry || ''), addrForm.addrState || '').map(s => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="vi-field">
                    <span className="vi-label">City</span>
                    <input className="vi-input" value={addrForm.city || ''} onChange={e => fa('city')(e.target.value)} />
                  </div>
                  <div className="vi-field">
                    <span className="vi-label">County</span>
                    <input className="vi-input" value={addrForm.county || ''} onChange={e => fa('county')(e.target.value)} />
                  </div>
                  <div className="vi-field">
                    <span className="vi-label">Zip Code</span>
                    <input className="vi-input" value={addrForm.zipCode || ''} onChange={e => fa('zipCode')(e.target.value)} />
                  </div>
                  <div className="vi-field">
                    <span className="vi-label">Latitude</span>
                    <input className="vi-input" value={addrForm.latitude || ''} onChange={e => fa('latitude')(e.target.value)} />
                  </div>
                  <div className="vi-field">
                    <span className="vi-label">Longitude</span>
                    <input className="vi-input" value={addrForm.longitude || ''} onChange={e => fa('longitude')(e.target.value)} />
                  </div>
                  </>}
                </div>
              )}
            </div>
          </div>

          {/* Contact Details */}
          <div className="vi-card">
            <div className="vi-card__hdr">
              <span className="vi-card__title">Contact Details</span>
              <div className="vi-card__hdr-actions">
                {!editContact ? (
                  <button className="vi-icon-btn" title="Edit" onClick={startEditContacts}>
                    <PencilIcon />
                  </button>
                ) : (
                  <>
                    <button className="vi-btn-cancel" onClick={cancelContacts}>Cancel</button>
                    <button className="vi-btn-save"   onClick={saveContacts}>Save</button>
                  </>
                )}
              </div>
            </div>
            <div className="vi-card__body">
              {!editContact ? (
                <>
                  <div className="vi-sub-title" style={{ marginTop: 0 }}>Primary Contact</div>
                  <div className="vi-field-grid vi-field-grid--3">
                    <div className="vi-field">
                      <span className="vi-label">Name</span>
                      <span className="vi-value">{primary.name || '—'}</span>
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">Title</span>
                      <span className="vi-value">{primary.title || '—'}</span>
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">Email ID</span>
                      <span className="vi-value vi-value--muted">{primary.email || '—'}</span>
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">Telephone Number</span>
                      <span className="vi-value vi-value--mono">{fv.formatPhoneView(primary.phone) || '—'}</span>
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">Extension</span>
                      <span className="vi-value vi-value--muted">{primary.extension || '—'}</span>
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">Alternative Telephone Number</span>
                      <span className="vi-value vi-value--muted">{fv.formatPhoneView(primary.altPhone) || '—'}</span>
                    </div>
                  </div>
                  {secondary && (
                    <>
                      <div className="vi-sub-title">Secondary Contact</div>
                      <div className="vi-field-grid">
                        <div className="vi-field">
                          <span className="vi-label">Name</span>
                          <span className="vi-value">{secondary.name || '—'}</span>
                        </div>
                        <div className="vi-field">
                          <span className="vi-label">Title</span>
                          <span className="vi-value">{secondary.title || '—'}</span>
                        </div>
                        <div className="vi-field">
                          <span className="vi-label">Email</span>
                          <span className="vi-value vi-value--muted">{secondary.email || '—'}</span>
                        </div>
                        <div className="vi-field">
                          <span className="vi-label">Phone</span>
                          <span className="vi-value vi-value--mono">{fv.formatPhoneView(secondary.phone) || '—'}</span>
                        </div>
                      </div>
                    </>
                  )}
                </>
              ) : (
                <>
                  <div className="vi-sub-title" style={{ marginTop: 0 }}>Primary Contact</div>
                  <div className="vi-field-grid">
                    <div className="vi-field">
                      <span className="vi-label">Name</span>
                      <input className="vi-input" value={contacts[0]?.name || ''}
                        onChange={e => setContacts(c => c.map((x, i) => i === 0 ? { ...x, name: e.target.value } : x))} />
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">Title</span>
                      <input className="vi-input" value={contacts[0]?.title || ''}
                        onChange={e => setContacts(c => c.map((x, i) => i === 0 ? { ...x, title: e.target.value } : x))} />
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">Email</span>
                      <input className="vi-input" value={contacts[0]?.email || ''}
                        onChange={e => setContacts(c => c.map((x, i) => i === 0 ? { ...x, email: e.target.value } : x))} />
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">Phone</span>
                      <input className="vi-input" value={contacts[0]?.phone || ''}
                        onChange={e => setContacts(c => c.map((x, i) => i === 0 ? { ...x, phone: e.target.value } : x))} />
                      {contactErrors['0_phone'] && <span className="vi-producer-error">{contactErrors['0_phone']}</span>}
                    </div>
                    <div className="vi-field">
                      <span className="vi-label">Alternative Telephone Number</span>
                      <input className="vi-input" value={contacts[0]?.altPhone || ''}
                        onChange={e => setContacts(c => c.map((x, i) => i === 0 ? { ...x, altPhone: e.target.value } : x))} />
                      {contactErrors['0_altPhone'] && <span className="vi-producer-error">{contactErrors['0_altPhone']}</span>}
                    </div>
                  </div>
                  {contacts[1] !== undefined && (
                    <>
                      <div className="vi-sub-title">Secondary Contact</div>
                      <div className="vi-field-grid">
                        <div className="vi-field">
                          <span className="vi-label">Name</span>
                          <input className="vi-input" value={contacts[1]?.name || ''}
                            onChange={e => setContacts(c => c.map((x, i) => i === 1 ? { ...x, name: e.target.value } : x))} />
                        </div>
                        <div className="vi-field">
                          <span className="vi-label">Title</span>
                          <input className="vi-input" value={contacts[1]?.title || ''}
                            onChange={e => setContacts(c => c.map((x, i) => i === 1 ? { ...x, title: e.target.value } : x))} />
                        </div>
                        <div className="vi-field">
                          <span className="vi-label">Email</span>
                          <input className="vi-input" value={contacts[1]?.email || ''}
                            onChange={e => setContacts(c => c.map((x, i) => i === 1 ? { ...x, email: e.target.value } : x))} />
                        </div>
                        <div className="vi-field">
                          <span className="vi-label">Phone</span>
                          <input className="vi-input" value={contacts[1]?.phone || ''}
                            onChange={e => setContacts(c => c.map((x, i) => i === 1 ? { ...x, phone: e.target.value } : x))} />
                          {contactErrors['1_phone'] && <span className="vi-producer-error">{contactErrors['1_phone']}</span>}
                        </div>
                        <div className="vi-field">
                          <span className="vi-label">Alternative Telephone Number</span>
                          <input className="vi-input" value={contacts[1]?.altPhone || ''}
                            onChange={e => setContacts(c => c.map((x, i) => i === 1 ? { ...x, altPhone: e.target.value } : x))} />
                          {contactErrors['1_altPhone'] && <span className="vi-producer-error">{contactErrors['1_altPhone']}</span>}
                        </div>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Non-Resident States — full width */}
      <div className="vi-nr-section">
        <h3 style={{ fontSize: 16, fontWeight: 700, color: '#1f2937', margin: '0 0 12px' }}>
          Non-Resident State(s)
        </h3>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <label className="vi-nr-search"><Search size={16} aria-hidden="true" />
            <input type="search" aria-label="Search by state or License" placeholder="Search by state or License" value={nrSearch} onChange={e => setNrSearch(e.target.value)} />
          </label>
          <button className="vi-btn-primary" onClick={() => { setNrEditing(null); setNrNewState(''); setNrNewLic(''); setNrNewErr(''); setShowNrAdd(true); }}>+ Add State</button>
        </div>

        {showNrAdd && (
          <div className="vi-modal-overlay" onClick={() => { setShowNrAdd(false); setNrEditing(null); setNrNewState(''); setNrNewLic(''); setNrNewErr(''); }}>
            <div className="vi-modal vi-modal--sm" role="dialog" aria-modal="true" aria-label="Add Non-Resident State" onClick={e => e.stopPropagation()}>
              <div className="vi-modal__hdr"><h3 className="vi-modal__title">Add Non-Resident State(s)</h3>
                <button className="vi-modal__close" aria-label="Close" onClick={() => { setShowNrAdd(false); setNrEditing(null); setNrNewState(''); setNrNewLic(''); setNrNewErr(''); }}>×</button></div>
              <div className="vi-modal__body" style={{ display: 'grid', gap: 14 }}>
                <label className="vi-form-field"><span><span style={{ color: '#c62828' }}>* </span>Non-Resident State</span>
                  <StateSearchSelect value={nrNewState} hasError={!!nrNewErr} options={nrStateOptions} onChange={v => { setNrNewState(v); setNrNewErr(''); }} />
                  {nrNewErr && <span className="vi-producer-error" role="alert">{nrNewErr}</span>}</label>
                <label className="vi-form-field">License Number
                  <ProducerLicenseInput className="vi-input" value={nrNewLic} onChange={setNrNewLic} /></label>
              </div>
              <div className="vi-modal__foot"><button className="vi-btn-cancel" onClick={() => { setShowNrAdd(false); setNrEditing(null); setNrNewState(''); setNrNewLic(''); setNrNewErr(''); }}>Cancel</button>
                <button className="vi-btn-save" onClick={addNrState}>Add</button></div>
            </div>
          </div>
        )}

        <div className="vi-table-wrap">
          <table className="vi-table vi-table--legacy">
            <thead>
              <tr>
                <th className="vi-th-actions">Actions</th>
                {([['state', 'State Name'], ['license', 'License Number']] as [string, string][]).map(([key, label]) =>
                  <th key={key}><button type="button" className="vi-th-sort" onClick={() => setNrDetSort(prev => ({ key, dir: prev.key === key && prev.dir === 1 ? -1 : 1 }))}>
                    <span>{label}</span><SortArrowsIcon />
                  </button></th>)}
              </tr>
            </thead>
            <tbody>
              {filteredNr.length === 0
                ? <tr><td colSpan={3} className="vi-empty">No non-resident states added.</td></tr>
                : sortedNr.map(s => (
                  <tr key={s.id}>
                    <td className="vi-td-action">
                      <button className="vi-tbl-icon-btn" title="Edit" onClick={() => startEditNr(s)}><LegacyPencilIcon /></button>
                      <button className="vi-tbl-icon-btn vi-tbl-icon-btn--del" title="Delete" onClick={() => deleteNrState(s.id)}><LegacyTrashIcon /></button>
                    </td>
                    <td>{stateFullName(s.state)}</td>
                    <td>{s.license || '—'}</td>
                  </tr>
                ))
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// Legacy-style upload area (Intermediary logo / Producer profile picture): dashed box, bold title, two hint lines
// and a blue outlined Browse File button. The chosen image is previewed in the page only; no upload endpoint exists yet.
function LogoDropzone({ label }: { label: string }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState('');
  const pick = (file?: File | null) => {
    if (file && /^image\/(png|jpe?g|gif)$/.test(file.type)) setUrl(previous => { if (previous) URL.revokeObjectURL(previous); return URL.createObjectURL(file); });
  };
  return (
    <div className="vi-dz">
      <span className="vi-dz__label">{label}</span>
      <div className="vi-dz__zone"
        onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}
        onClick={() => fileRef.current?.click()}>
        {url && <img className="vi-dz__preview" src={url} alt="Selected file preview" />}
        <p className="vi-dz__title">Drag and Drop File Here or Select a File</p>
        <p className="vi-dz__hint">Supported formats are PNG, JPEG &amp; GIF.</p>
        <p className="vi-dz__hint">File size : 10 KB-10 MB</p>
        <button type="button" className="vi-dz__btn" onClick={e => { e.stopPropagation(); fileRef.current?.click(); }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2" /></svg>
          Browse File
        </button>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif" hidden onChange={e => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// TAB 2 — ASSIGNED RIGHTS
// ══════════════════════════════════════════════════════════════════

type AccessLevel = 'none' | 'readonly' | 'allaccess';

function accessFromPerms(p: any): AccessLevel {
  if (!p) return 'none';
  if (p.isCreatePermission || p.isEditPermission || p.isApproveReject ||
      p.isUploadPermission || p.isDownloadPermission) return 'allaccess';
  if (p.isViewPermission) return 'readonly';
  return 'none';
}

const PERM_FIELD: Record<Perm, string> = {
  view: 'isViewPermission', add: 'isCreatePermission', edit: 'isEditPermission', clone: 'isDuplicatePermission',
  upload: 'isUploadPermission', download: 'isDownloadPermission', sensitiveData: 'isViewSensitiveInfo',
  sensitiveDocs: 'isAccessSensitiveDoc', approveReject: 'isApproveReject',
};

// The legacy rights list (same modules / sub-groups / features as the Assign Rights wizard) filled with the saved
// permissions. Each feature is tied to its app_screen through FEATURE_SCREEN_CODE.
function buildRightsModules(screens: any[], permMap: Record<number, any>, expandedIds: Set<string>): ModuleRow[] {
  const byCode = new Map<string, any>(screens.map(sc => [String(sc.screen_code ?? ''), sc]));
  return initModules().map(m => {
    const subGroups = m.subGroups.map(sg => ({
      ...sg,
      features: sg.features.map(f => {
        const sc = byCode.get(FEATURE_SCREEN_CODE[f.id] ?? '');
        const saved = sc ? permMap[sc.id] : undefined;
        const perms = { ...DEFAULT_PERMS };
        (Object.keys(PERM_FIELD) as Perm[]).forEach(k => { perms[k] = !!saved?.[PERM_FIELD[k]]; });
        // SOTP-146: only what the client's Client Rights allow can be ticked.
        const clientAllowed: unknown = sc?.client_allowed;
        const allowed = Array.isArray(clientAllowed)
          ? (Object.keys(PERM_FIELD) as Perm[]).filter(k => clientAllowed.includes(PERM_FIELD[k]))
          : null;
        return { ...f, perms, allowed };
      }),
    }));
    const feats = subGroups.flatMap(sg => sg.features);
    const allAccess = feats.length > 0 && feats.every(f => ALL_PERMS.every(p => f.perms[p] || !isFeaturePermAllowed(f, p)));
    const readOnly = feats.length > 0 && feats.every(f => f.perms.view && ALL_PERMS.every(p => p === 'view' || !f.perms[p]));
    return { ...m, expanded: expandedIds.has(m.id), readOnly, allAccess, subGroups };
  });
}

function RightsTab({ record, onRecordChange: _onRecordChange }: {
  record: IntermediaryRecord;
  onRecordChange: (r: IntermediaryRecord) => void;
}) {
  const iid = record.id as number;

  const [screens,   setScreens]   = useState<any[]>([]);
  const [permMap,   setPermMap]   = useState<Record<number, any>>({});
  const [modules,   setModules]   = useState<ModuleRow[]>([]);
  const [editing,   setEditing]   = useState(false);
  const [saving,    setSaving]    = useState(false);
  const [search,    setSearch]    = useState('');

  useEffect(() => {
    if (!iid) return;
    Promise.all([
      api.screens.listAll(true),
      api.screenPermissions.listByIntermediary(iid),
    ]).then(([allScreens, existingPerms]) => {
      const pm: Record<number, any> = {};
      existingPerms.forEach((p: any) => { pm[p.screenId] = p; });
      setScreens(allScreens);
      setPermMap(pm);
      setModules(buildRightsModules(allScreens, pm, new Set()));
    }).catch(() => {});
  }, [iid]);

  const openIds = () => new Set(modules.filter(m => m.expanded).map(m => m.id));

  async function saveRights() {
    setSaving(true);
    try {
      const byCode = new Map<string, any>(screens.map(sc => [String(sc.screen_code ?? ''), sc]));
      const permissions = modules.flatMap(m => m.subGroups.flatMap(sg => sg.features)).flatMap(f => {
        const sc = byCode.get(FEATURE_SCREEN_CODE[f.id] ?? '');
        if (!sc) return [];
        const body: any = { screenId: Number(sc.id) };
        (Object.keys(PERM_FIELD) as Perm[]).forEach(k => { body[PERM_FIELD[k]] = !!f.perms[k]; });
        return Object.values(body).some(v => v === true) ? [body] : [];
      });
      const saved = await api.screenPermissions.saveByIntermediary(iid, permissions);
      const pm: Record<number, any> = {};
      (saved ?? []).forEach((p: any) => { pm[p.screenId] = p; });
      setPermMap(pm);
      setModules(buildRightsModules(screens, pm, openIds()));
      setEditing(false);
    } catch (e: any) {
      alert(e.message ?? 'Failed to save rights');
    } finally {
      setSaving(false);
    }
  }

  function cancelEdit() {
    setModules(buildRightsModules(screens, permMap, openIds()));
    setEditing(false);
  }

  return (
    <div className="rgt-rights-card vi-rights-card">
      <div className="rgt-rights-hdr">
        <div className="rgt-rights-hdr-text">
          <h2 className="rgt-rights-htitle">{record.name}-Rights</h2>
          <p className="rgt-rights-hsub">You can grant access to the system's module and their sub-modules for the chosen intermediary</p>
        </div>
        <div className="vi-rights-tools">
          <div className="rgt-search-wrap vi-rights-search">
            <span className="rgt-search-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ display: 'block' }} aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg></span>
            <input type="search" className={`rgt-search-input${search ? ' has-clear' : ''}`} placeholder="Enter module or feature name"
              value={search} onChange={e => setSearch(e.target.value)} />
            <SearchClear value={search} onClear={() => setSearch('')} />
          </div>
          {!editing ? (
            <button className="vi-icon-btn" title="Edit Rights" onClick={() => setEditing(true)}><PencilIcon /></button>
          ) : (
            <>
              <button className="vi-btn-cancel" onClick={cancelEdit} disabled={saving}>Cancel</button>
              <button className="vi-btn-save" onClick={saveRights} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
            </>
          )}
        </div>
      </div>
      {(editing || search.trim()) && <RightsAccordion modules={modules} onChange={setModules} search={search} disabled={!editing} />}
      <ScrollTopButton />
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// TAB 3 — ASSIGNED PRODUCTS
// ══════════════════════════════════════════════════════════════════

const EMPTY_PROD_FORM = {
  insuranceType: '', lineOfBusinessId: '' as string | number, subProductId: '' as string | number,
  state: '', newBusinessPct: '', renewalPct: '', effectiveDate: '',
};

const PROD_COLS = [
  { key: 'effectiveDate', label: 'Effective Date' }, { key: 'lob', label: 'Line of Business' }, { key: 'sub', label: 'Sub-Product' },
  { key: 'type', label: 'Insurance Type' }, { key: 'nb', label: 'New Business %' }, { key: 'rn', label: 'Renewal %' }, { key: 'state', label: 'State' },
];
const COND_OPS: { v: string; l: string }[] = [
  { v: '', l: '(not set)' }, { v: 'eq', l: 'Equals' }, { v: 'ne', l: 'Does not equal' }, { v: 'gt', l: 'Greater than' }, { v: 'lt', l: 'Less than' },
  { v: 'begins', l: 'Begins with' }, { v: 'ends', l: 'Ends with' }, { v: 'contains', l: 'Contains' }, { v: 'ncontains', l: 'Does not contain' },
];
interface ColFilter { op1: string; val1: string; join: 'and' | 'or'; op2: string; val2: string; values: string[] | null }
const EMPTY_FILTER: ColFilter = { op1: '', val1: '', join: 'and', op2: '', val2: '', values: null };
function condOk(v: string, op: string, arg: string): boolean {
  if (!op) return true;
  const a = arg.toLowerCase(), t = v.toLowerCase();
  const nv = parseFloat(v), na = parseFloat(arg);
  switch (op) {
    case 'eq': return t === a;
    case 'ne': return t !== a;
    case 'gt': return !isNaN(nv) && !isNaN(na) ? nv > na : t > a;
    case 'lt': return !isNaN(nv) && !isNaN(na) ? nv < na : t < a;
    case 'begins': return t.startsWith(a);
    case 'ends': return t.endsWith(a);
    case 'contains': return t.includes(a);
    case 'ncontains': return !t.includes(a);
    default: return true;
  }
}

function ProductsTab({ record, onRecordChange: _onRecordChange }: {
  record: IntermediaryRecord;
  onRecordChange: (r: IntermediaryRecord) => void;
}) {
  const lobs        = useProducts(false);
  const subProds    = useProducts(true);

  const [rows, setRows] = useState<any[]>([]);

  // D1-31: the company list comes from Client Management — never a hardcoded fallback.
  const [clientCompanies, setClientCompanies] = useState<{ id: number; name: string }[]>([]);
  const companies: string[] = clientCompanies.map(c => c.name);

  const [selectedCompany, setSelectedCompany] = useState<string>('');
  const selectedCompanyId = clientCompanies.find(c => c.name === selectedCompany)?.id;

  useEffect(() => {
    api.clients.getMe()
      .then((detail: any) => {
        const list = (detail?.companies ?? [])
          .map((c: any) => ({ id: Number(c.id), name: String(c.companyName ?? c.company_name ?? '') }))
          .filter((c: { name: string }) => c.name);
        setClientCompanies(list);
        setSelectedCompany(prev => prev || list[0]?.name || '');
      })
      .catch(() => setClientCompanies([]));
  }, []);
  const [panelCollapsed,  setPanelCollapsed]  = useState(false);
  const [searchQuery,     setSearchQuery]     = useState('');
  const [prodSort, setProdSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [colFilters, setColFilters] = useState<Record<string, ColFilter>>({});
  const [filterOpen, setFilterOpen] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<'cond' | 'value'>('cond');
  const [filterDraft, setFilterDraft] = useState<ColFilter>({ ...EMPTY_FILTER });
  const [hiddenCols, setHiddenCols] = useState<Set<string>>(new Set());
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const vis = (k: string) => !hiddenCols.has(k);
  const [showModal,       setShowModal]       = useState(false);
  const [editTarget,      setEditTarget]      = useState<any | null>(null);
  const [deleteTarget,    setDeleteTarget]    = useState<any | null>(null);
  const [form, setForm] = useState({ ...EMPTY_PROD_FORM });
  const [productErrors, setProductErrors] = useState<Record<string, string>>({});
  const insurTypes = includeLegacyValue([SPECIALTY_INSURANCE_TYPE], form.insuranceType);
  const availableLobs = lobs
    .filter((product: any) => product.product_type === form.insuranceType || Number(product.id) === Number(form.lineOfBusinessId))
    .filter((product: any, index: number, products: any[]) =>
      products.findIndex(candidate => candidate.product_name === product.product_name) === index);
  const availableSubProducts = subProds
    .filter((product: any) => Number(product.parent_product_id) === Number(form.lineOfBusinessId)
      || Number(product.id) === Number(form.subProductId))
    .filter((product: any, index: number, products: any[]) =>
      products.findIndex(candidate => candidate.product_name === product.product_name) === index);

  function lobName(id: any): string {
    if (!id) return '—';
    const p = lobs.find(l => l.id === Number(id)) ?? subProds.find(l => l.id === Number(id));
    return p?.product_name ?? String(id);
  }

  useEffect(() => {
    const iid = record.id as number;
    if (!iid) return;
    api.commissions.list(iid).then((dbRows: any[]) => {
      const mapped = dbRows.map((row: any) => ({
        id:               row.id,
        companyId:        row.company_id,
        insuranceType:    row.insurance_type       ?? '',
        lineOfBusinessId: row.product_id           ?? '',
        subProductId:     row.sub_product_id       ?? '',
        states:           row.juridiction_state ? [row.juridiction_state] : [],
        newBusinessPct:   row.new_business_commission ?? '',
        renewalPct:       row.renewal_commission      ?? '',
        effectiveDate:    row.effective_date ? String(row.effective_date).slice(0, 10) : '',
      }));
      setRows(mapped);
    }).catch(() => {});
  }, [record.id]);

  const displayedRows = rows.filter((r: any) => {
    if (selectedCompanyId === undefined || Number(r.companyId) !== selectedCompanyId) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return lobName(r.lineOfBusinessId).toLowerCase().includes(q)
        || lobName(r.subProductId).toLowerCase().includes(q)
        || (r.insuranceType ?? '').toLowerCase().includes(q);
  });

  const sortVal = (r: any, k: string): string | number => {
    switch (k) {
      case 'effectiveDate': return r.effectiveDate ?? '';
      case 'lob': return lobName(r.lineOfBusinessId).toLowerCase();
      case 'sub': return lobName(r.subProductId).toLowerCase();
      case 'type': return (r.insuranceType ?? '').toLowerCase();
      case 'nb': return Number(r.newBusinessPct) || 0;
      case 'rn': return Number(r.renewalPct) || 0;
      case 'state': return (Array.isArray(r.states) ? r.states.join(', ') : '').toLowerCase();
      default: return '';
    }
  };
  const dispVal = (r: any, k: string): string => {
    switch (k) {
      case 'effectiveDate': return r.effectiveDate ?? '';
      case 'lob': return lobName(r.lineOfBusinessId);
      case 'sub': return lobName(r.subProductId);
      case 'type': return r.insuranceType ?? '';
      case 'nb': return r.newBusinessPct === '' || r.newBusinessPct == null ? '' : String(r.newBusinessPct);
      case 'rn': return r.renewalPct === '' || r.renewalPct == null ? '' : String(r.renewalPct);
      case 'state': return Array.isArray(r.states) ? r.states.join(', ') : '';
      default: return '';
    }
  };
  const rowPasses = (r: any) => Object.entries(colFilters).every(([k, f]) => {
    const v = dispVal(r, k);
    if (f.values && !f.values.includes(v)) return false;
    const c1 = condOk(v, f.op1, f.val1), c2 = condOk(v, f.op2, f.val2);
    if (f.op1 && f.op2) return f.join === 'and' ? c1 && c2 : c1 || c2;
    return c1 && c2;
  });
  const filteredRows = displayedRows.filter(rowPasses);
  const sortedRows = prodSort
    ? [...filteredRows].sort((a, b) => {
        const x = sortVal(a, prodSort.key), y = sortVal(b, prodSort.key);
        return (x < y ? -1 : x > y ? 1 : 0) * prodSort.dir;
      })
    : filteredRows;
  const toggleSort = (key: string) => setProdSort(prev => prev?.key === key ? { key, dir: prev.dir === 1 ? -1 : 1 } : { key, dir: 1 });
  const filterActive = (k: string) => { const f = colFilters[k]; return !!f && (!!f.op1 || !!f.op2 || f.values !== null); };
  const applyFilter = (k: string) => {
    setColFilters(prev => ({ ...prev, [k]: filterDraft }));
    setFilterOpen(null);
  };
  const sortTh = (key: string, label: string) => {
    const distinct = Array.from(new Set(displayedRows.map(r => dispVal(r, key)))).sort();
    const setD = (patch: Partial<ColFilter>) => setFilterDraft(d => ({ ...d, ...patch }));
    return (
    <th className="vi-prod-th--sort">
      <span className="vi-prod-th__lbl" onClick={() => toggleSort(key)}>{label}{prodSort?.key === key ? (prodSort.dir === 1 ? ' ▲' : ' ▼') : ''}</span>
      <button type="button" className={`vi-prod-th__filter${filterActive(key) ? ' is-active' : ''}`} title="Filter"
        onClick={() => { setFilterDraft(colFilters[key] ?? { ...EMPTY_FILTER }); setFilterTab('cond'); setColMenuOpen(false); setFilterOpen(filterOpen === key ? null : key); }}><FunnelIcon /></button>
      {filterOpen === key && (
        <div className="vi-prod-filter" onClick={e => e.stopPropagation()}>
          <div className="vi-prod-filter__tabs">
            <button type="button" className={filterTab === 'cond' ? 'on' : ''} onClick={() => setFilterTab('cond')}>Filter by Condition</button>
            <button type="button" className={filterTab === 'value' ? 'on' : ''} onClick={() => setFilterTab('value')}>Filter by Value</button>
          </div>
          {filterTab === 'cond' ? (
            <div className="vi-prod-filter__pane">
              <div className="vi-prod-filter__lbl">Show items where the value</div>
              <select className="vi-select" value={filterDraft.op1} onChange={e => setD({ op1: e.target.value })}>
                {COND_OPS.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
              </select>
              <input className="vi-input" value={filterDraft.val1} onChange={e => setD({ val1: e.target.value })} />
              <div className="vi-prod-filter__join">
                <label><input type="radio" checked={filterDraft.join === 'and'} onChange={() => setD({ join: 'and' })} /> And</label>
                <label><input type="radio" checked={filterDraft.join === 'or'} onChange={() => setD({ join: 'or' })} /> Or</label>
              </div>
              <select className="vi-select" value={filterDraft.op2} onChange={e => setD({ op2: e.target.value })}>
                {COND_OPS.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
              </select>
              <input className="vi-input" value={filterDraft.val2} onChange={e => setD({ val2: e.target.value })} />
            </div>
          ) : (
            <div className="vi-prod-filter__pane vi-prod-filter__values">
              {distinct.length === 0 && <div style={{ color: '#9ca3af', fontSize: 13 }}>No values</div>}
              {distinct.map(v => {
                const checked = filterDraft.values === null || filterDraft.values.includes(v);
                return (
                  <label key={v || '(blank)'}>
                    <input type="checkbox" checked={checked} onChange={() => {
                      const cur = filterDraft.values ?? distinct;
                      setD({ values: checked ? cur.filter(x => x !== v) : [...cur, v] });
                    }} /> {v || '(blank)'}
                  </label>
                );
              })}
            </div>
          )}
          <div className="vi-prod-filter__btns">
            <button type="button" className="vi-btn-save" onClick={() => applyFilter(key)}>Apply</button>
            <button type="button" className="vi-btn-cancel" onClick={() => setFilterOpen(null)}>Cancel</button>
            <button type="button" className="vi-btn-cancel" onClick={() => { setColFilters(f => { const n = { ...f }; delete n[key]; return n; }); setFilterOpen(null); }}>Clear</button>
          </div>
        </div>
      )}
    </th>
    );
  };

  function openAdd() {
    setEditTarget(null);
    setForm({ ...EMPTY_PROD_FORM });
    setProductErrors({});
    setShowModal(true);
  }

  function openEdit(row: any) {
    setEditTarget(row);
    setForm({
      insuranceType:    row.insuranceType    ?? '',
      lineOfBusinessId: row.lineOfBusinessId ?? '',
      subProductId:     row.subProductId     ?? '',
      state:            Array.isArray(row.states) ? (row.states[0] ?? '') : '',
      newBusinessPct:   String(row.newBusinessPct ?? ''),
      renewalPct:       String(row.renewalPct     ?? ''),
      effectiveDate:    row.effectiveDate    ?? '',
    });
    setProductErrors({});
    setShowModal(true);
  }

  async function saveProduct() {
    const errors: Record<string, string> = {};
    if (!form.insuranceType || form.insuranceType.trim().toLowerCase().startsWith('select')) errors.insuranceType = 'Provide Insurance Type to continue';
    if (form.lineOfBusinessId === '' || Number(form.lineOfBusinessId) <= 0) errors.lineOfBusinessId = 'Provide Line of Business to continue';
    if (form.subProductId === '' || Number(form.subProductId) <= 0) errors.subProductId = 'Provide Sub-Product to continue';
    if (!form.state || form.state.trim().toLowerCase().startsWith('select')) errors.state = 'Provide State to continue';
    if (form.newBusinessPct === '') errors.newBusinessPct = 'Provide New Business Commission to continue';
    if (form.renewalPct === '') errors.renewalPct = 'Provide Renewal Commission to continue';
    if (!form.effectiveDate) errors.effectiveDate = 'Provide Effective Date to continue';
    if (Object.keys(errors).length > 0) {
      setProductErrors(errors);
      return;
    }

    const iid = record.id as number;
    const payload = {
      company_id:              selectedCompanyId,
      product_id:              form.lineOfBusinessId !== '' ? Number(form.lineOfBusinessId) : null,
      sub_product_id:          form.subProductId     !== '' ? Number(form.subProductId)     : null,
      juridiction_state:       form.state            || null,
      insurance_type:          form.insuranceType    || null,
      effective_date:          form.effectiveDate    || null,
      new_business_commission: form.newBusinessPct   !== '' ? Number(form.newBusinessPct) : null,
      renewal_commission:      form.renewalPct       !== '' ? Number(form.renewalPct)     : null,
    };
    try {
      if (editTarget) {
        const updated = await api.commissions.update(iid, editTarget.id, payload);
        setRows(prev => prev.map((r: any) => r.id === editTarget.id ? {
          ...r,
          insuranceType:    updated.insurance_type,
          lineOfBusinessId: updated.product_id,
          subProductId:     updated.sub_product_id,
          states:           updated.juridiction_state ? [updated.juridiction_state] : [],
          newBusinessPct:   updated.new_business_commission,
          renewalPct:       updated.renewal_commission,
          effectiveDate:    updated.effective_date ? String(updated.effective_date).slice(0, 10) : '',
        } : r));
      } else {
        const created = await api.commissions.create(iid, payload);
        setRows(prev => [...prev, {
          id:               created.id,
          companyId:        created.company_id,
          insuranceType:    created.insurance_type,
          lineOfBusinessId: created.product_id,
          subProductId:     created.sub_product_id,
          states:           created.juridiction_state ? [created.juridiction_state] : [],
          newBusinessPct:   created.new_business_commission,
          renewalPct:       created.renewal_commission,
          effectiveDate:    created.effective_date ? String(created.effective_date).slice(0, 10) : '',
        }]);
      }
      setShowModal(false);
    } catch (e: any) {
      alert(e.response?.data?.error ?? e.message ?? 'Failed to save product');
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const iid = record.id as number;
    try {
      if (iid && typeof deleteTarget.id === 'number') {
        await api.commissions.remove(iid, deleteTarget.id);
      }
      setRows(prev => prev.filter((r: any) => r.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (e: any) {
      alert(e.message ?? 'Failed to delete');
    }
  }

  function ff(k: string) {
    return (v: string) => setForm(p => {
      const next = { ...p, [k]: v };
      if (k === 'insuranceType') {
        next.lineOfBusinessId = '';
        next.subProductId = '';
      }
      if (k === 'lineOfBusinessId') next.subProductId = '';
      return next;
    });
  }

  return (
    <div className="vi-products-layout" style={{ gridTemplateColumns: panelCollapsed ? '48px 1fr' : '260px 1fr' }}>

      {/* Left: company list */}
      {!panelCollapsed && (
        <div className="vi-company-panel">
          <div className="vi-company-panel__hdr">
            <span>List of Client Companies</span>
            <button className="vi-company-panel__collapse" title="Collapse"
              onClick={() => setPanelCollapsed(true)}><MenuFoldIcon /></button>
          </div>
          <div className="vi-company-list">
            {companies.length === 0 && <div className="vi-company-item" style={{ color: '#9ca3af', cursor: 'default' }}>No Data Available</div>}
            {companies.map(co => (
              <div key={co}
                className={`vi-company-item${selectedCompany === co ? ' vi-company-item--active' : ''}`}
                onClick={() => { setSelectedCompany(co); setSearchQuery(''); }}>
                {selectedCompany === co && <span className="vi-company-item__check">✓</span>}
                <span>{co}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {panelCollapsed && (
        <div className="vi-company-strip">
          <button className="vi-company-panel__collapse" title="Expand" onClick={() => setPanelCollapsed(false)}><HamburgerIcon /></button>
          <span className="vi-company-strip__label">List of Client Companies</span>
        </div>
      )}

      {/* Right: products panel */}
      <div className="vi-products-panel">
        <div className="vi-products-panel__hdr">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div>
              <div className="vi-products-panel__title">{selectedCompany || 'Select a company'}</div>
              <div className="vi-products-panel__sub">Add Default Commission for LOB &amp; State</div>
            </div>
          </div>
          <div className="vi-products-panel__actions">
            <div className="vi-prod-search"><Search size={18} /><input type="search" placeholder="Search by Keyword" value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)} /></div>
            <button className="vi-btn-primary" onClick={() => selectedCompanyId === undefined ? alert('No client company is available. Add a company in Client Management first.') : openAdd()}><span style={{ fontSize: 20, lineHeight: 1, marginRight: 8 }}>+</span>Add Product</button>
          </div>
        </div>

        <div className="vi-products-panel__body">
          <table className="vi-prod-table">
            <thead>
              <tr>
                <th style={{ width: 44, textAlign: 'center' }} className="vi-prod-th--menu">
                  <button type="button" className="vi-prod-th__filter" title="Modify Columns Display"
                    onClick={() => { setFilterOpen(null); setColMenuOpen(o => !o); }}><HamburgerIcon /></button>
                  {colMenuOpen && (
                    <div className="vi-prod-filter vi-prod-colmenu" onClick={e => e.stopPropagation()}>
                      <div className="vi-prod-colmenu__title">Modify Columns Display</div>
                      <label className="vi-prod-colmenu__row on locked"><input type="checkbox" checked disabled /> Actions</label>
                      {PROD_COLS.map(c => (
                        <label key={c.key} className={`vi-prod-colmenu__row${vis(c.key) ? ' on' : ''}`}>
                          <input type="checkbox" checked={vis(c.key)} onChange={() => setHiddenCols(prev => {
                            const n = new Set(prev); if (n.has(c.key)) n.delete(c.key); else n.add(c.key); return n;
                          })} /> {c.label}
                        </label>
                      ))}
                      <label className="vi-prod-colmenu__row locked"><input type="checkbox" checked={false} disabled /> Is PolicyExist</label>
                    </div>
                  )}
                </th>
                <th style={{ width: 90 }}>Actions</th>
                {PROD_COLS.filter(c => vis(c.key)).map(c => sortTh(c.key, c.label))}
              </tr>
            </thead>
            <tbody>
              {displayedRows.length === 0
                ? <tr><td colSpan={2 + PROD_COLS.filter(c => vis(c.key)).length} className="vi-prod-empty">{selectedCompanyId === undefined ? 'Select a company to view its products.' : 'No Data Available'}</td></tr>
                : sortedRows.map((r: any, i: number) => (
                  <tr key={r.id}>
                    <td className="vi-td-num">{i + 1}</td>
                    <td className="vi-td-action">
                      <button className="vi-tbl-icon-btn" title="Edit"
                        onClick={() => openEdit(r)}><LegacyPencilIcon /></button>
                      <button className="vi-tbl-icon-btn vi-tbl-icon-btn--del" title="Delete"
                        onClick={() => setDeleteTarget(r)}><LegacyTrashIcon /></button>
                    </td>
                    {vis('effectiveDate') && <td>{r.effectiveDate || '—'}</td>}
                    {vis('lob') && <td>{lobName(r.lineOfBusinessId)}</td>}
                    {vis('sub') && <td>{lobName(r.subProductId)}</td>}
                    {vis('type') && <td>{r.insuranceType || '—'}</td>}
                    {vis('nb') && <td>{r.newBusinessPct ? `${r.newBusinessPct}%` : '—'}</td>}
                    {vis('rn') && <td>{r.renewalPct ? `${r.renewalPct}%` : '—'}</td>}
                    {vis('state') && <td>{Array.isArray(r.states) ? r.states.join(', ') || '—' : '—'}</td>}
                  </tr>
                ))
              }
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {showModal && (
        <div className="vi-modal-overlay" onClick={() => setShowModal(false)}>
          <div className="vi-modal" onClick={e => e.stopPropagation()}>
            <div className="vi-modal__hdr">
              <h3 className="vi-modal__title">{editTarget ? 'Edit Product' : 'Add Product'}</h3>
              <button className="vi-modal__close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <div className="vi-modal__body">
              <div className="vi-form-row">
                <div className="vi-form-field">
                  <span className="vi-form-label"><span className="req">*</span> Insurance Type</span>
                  <SearchableSelect appearance="user-reference" clearable placeholder="Select..." resetKey={String(showModal)}
                    options={insurTypes.map(t => ({ value: t, label: t }))} value={String(form.insuranceType ?? '')}
                    onChange={v => { ff('insuranceType')(v); setProductErrors(p => ({ ...p, insuranceType: '', lineOfBusinessId: '', subProductId: '' })); }} />
                  <FieldError message={productErrors.insuranceType} />
                </div>
                <div className="vi-form-field">
                  <span className="vi-form-label"><span className="req">*</span> Line of Business</span>
                  <SearchableSelect appearance="user-reference" clearable placeholder="Select..." resetKey={String(showModal)}
                    options={availableLobs.map(l => ({ value: String(l.id), label: l.product_name }))} value={String(form.lineOfBusinessId ?? '')}
                    onChange={v => { ff('lineOfBusinessId')(v); setProductErrors(p => ({ ...p, lineOfBusinessId: '', subProductId: '' })); }} />
                  <FieldError message={productErrors.lineOfBusinessId} />
                </div>
              </div>
              <div className="vi-form-row">
                <div className="vi-form-field">
                  <span className="vi-form-label"><span className="req">*</span> Sub-Product</span>
                  <SearchableSelect appearance="user-reference" clearable placeholder="Select..." resetKey={String(showModal)}
                    options={availableSubProducts.map(x => ({ value: String(x.id), label: x.product_name }))} value={String(form.subProductId ?? '')}
                    onChange={v => { ff('subProductId')(v); setProductErrors(p => ({ ...p, subProductId: '' })); }} />
                  <FieldError message={productErrors.subProductId} />
                </div>
                <div className="vi-form-field">
                  <span className="vi-form-label"><span className="req">*</span> State</span>
                  <SearchableSelect appearance="user-reference" clearable placeholder="Select..." resetKey={String(showModal)}
                    options={US_STATES.map(x => ({ value: x, label: x }))} value={String(form.state ?? '')}
                    onChange={v => { ff('state')(v); setProductErrors(p => ({ ...p, state: '' })); }} />
                  <FieldError message={productErrors.state} />
                </div>
              </div>
              <div className="vi-form-row">
                <div className="vi-form-field">
                  <span className="vi-form-label"><span className="req">*</span> New Business Commission %</span>
                  <input className={`vi-input${productErrors.newBusinessPct ? ' vi-input--err' : ''}`} type="number" min="0" max="100"
                    value={form.newBusinessPct}
                    onChange={e => { ff('newBusinessPct')(e.target.value); setProductErrors(p => ({ ...p, newBusinessPct: '' })); }}
                    placeholder="e.g. 15" />
                  <FieldError message={productErrors.newBusinessPct} />
                </div>
                <div className="vi-form-field">
                  <span className="vi-form-label"><span className="req">*</span> Renewal Commission %</span>
                  <input className={`vi-input${productErrors.renewalPct ? ' vi-input--err' : ''}`} type="number" min="0" max="100"
                    value={form.renewalPct}
                    onChange={e => { ff('renewalPct')(e.target.value); setProductErrors(p => ({ ...p, renewalPct: '' })); }}
                    placeholder="e.g. 20" />
                  <FieldError message={productErrors.renewalPct} />
                </div>
              </div>
              <div className="vi-form-row vi-form-row--1">
                <div className="vi-form-field">
                  <span className="vi-form-label"><span className="req">*</span> Effective Date</span>
                  <input className={`vi-input${productErrors.effectiveDate ? ' vi-input--err' : ''}`} type="date" value={form.effectiveDate}
                    onChange={e => { ff('effectiveDate')(e.target.value); setProductErrors(p => ({ ...p, effectiveDate: '' })); }} />
                  <FieldError message={productErrors.effectiveDate} />
                </div>
              </div>
            </div>
            <div className="vi-modal__foot">
              <button className="vi-btn-cancel" onClick={() => setShowModal(false)}>Cancel</button>
              <button className="vi-btn-save" onClick={saveProduct}>
                {editTarget ? 'Update' : 'Add'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteTarget && (
        <div className="vi-modal-overlay" onClick={() => setDeleteTarget(null)}>
          <div className="vi-modal vi-modal--sm" onClick={e => e.stopPropagation()}>
            <div className="vi-modal__body">
              <div className="vi-delete-confirm">
                <div className="vi-delete-confirm__icon">🗑️</div>
                <p className="vi-delete-confirm__title">Are you sure?</p>
                <p className="vi-delete-confirm__sub">
                  This will permanently remove <strong>{lobName(deleteTarget.lineOfBusinessId) || 'this product'}</strong>.
                </p>
                <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
                  <button className="vi-btn-cancel" onClick={() => setDeleteTarget(null)}>No, Keep It</button>
                  <button className="vi-btn-danger" onClick={confirmDelete}>Yes, Delete</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// TAB 4 — PRODUCERS
// ══════════════════════════════════════════════════════════════════

function producerDisplayName(form: any): string {
  return [form.firstName, form.middleName, form.lastName].filter(Boolean).join(' ') || 'Unnamed Producer';
}

function ProducerCard({ producer, allProducers, onUpdate, intermediaryId }: {
  intermediaryId?: number;
  producer: any;
  allProducers: any[];
  onUpdate: (updated: any) => Promise<void>;
}) {
  const pcLicOpts = useDropdown('PCLICENSETYPE');

  const [expanded,    setExpanded]    = useState(false);
  const [editPrim,    setEditPrim]    = useState(false);
  const [editContact, setEditContact] = useState(false);
  const [editAddr,    setEditAddr]    = useState(false);
  const [primForm,    setPrimForm]    = useState<any>({});
  const [primErrors,  setPrimErrors]  = useState<Record<string, string>>({});
  const [contactForm, setContactForm] = useState<any>({});
  const [contactErrors, setContactErrors] = useState<Record<string, string>>({});
  const [addrForm,    setAddrForm]    = useState<any>({});

  const [resetting, setResetting] = useState(false);
  const [resetMessage, setResetMessage] = useState('');
  const [address, setAddress] = useState<any>({});
  const [states, setStates] = useState<any[]>([]);
  const [addressError, setAddressError] = useState('');
  const [statesError, setStatesError] = useState('');
  const [loadingDetails, setLoadingDetails] = useState(true);
  const [stateSearch, setStateSearch] = useState('');
  const [showStateModal, setShowStateModal] = useState(false);
  const [editingStateId, setEditingStateId] = useState<number | null>(null);
  const [nrSort, setNrSort] = useState<{ key: string; dir: 1 | -1 }>({ key: '', dir: 1 });
  const emptyStateForm = { state: '', req: 'Combined', combined: '', pl: '', cl: '' };
  const [stateForm, setStateForm] = useState(emptyStateForm);
  const [stateErrors, setStateErrors] = useState<Record<string, string>>({});
  const [stateError, setStateError] = useState('');
  const [intermediaryStates, setIntermediaryStates] = useState<string[]>([]);
  const [savingState, setSavingState] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoadingDetails(true);
    Promise.allSettled([
      api.producerAddress.get(Number(producer.id)),
      api.producerNrStates.list(Number(producer.id)),
    ]).then(([addr, nr]) => {
      if (cancelled) return;
      if (addr.status === 'fulfilled') {
        const row = addr.value ?? {};
        setAddress({ _addressId: row.id, addrLine1: row.address_line1 ?? '', addrLine2: row.address_line2 ?? '',
          addrCountry: row.country ?? '', addrState: row.state ?? '', city: row.city ?? '',
          county: row.county ?? '', zipCode: row.zip_code ?? '', latitude: row.latitude ?? '', longitude: row.longitude ?? '' });
        setAddressError('');
      } else if ((addr.reason as any)?.response?.status !== 404) setAddressError('Office address could not be loaded.');
      if (nr.status === 'fulfilled') { setStates(nr.value); setStatesError(''); }
      else if ((nr.reason as any)?.response?.status !== 404) setStatesError('Non-resident states could not be loaded.');
      setLoadingDetails(false);
    });
    return () => { cancelled = true; };
  }, [producer.id]);

  useEffect(() => {
    if (!intermediaryId) return;
    let cancelled = false;
    api.nrStates.list(intermediaryId)
      .then((rows: any[]) => { if (!cancelled) setIntermediaryStates(rows.map(row => stateFullName(row.state)).filter(Boolean)); })
      .catch(() => { if (!cancelled) setIntermediaryStates([]); });
    return () => { cancelled = true; };
  }, [intermediaryId, showStateModal]);

  async function resetPassword() {
    if (!producer.form?.email || resetting) return;
    setResetting(true); setResetMessage('');
    try {
      const response = await passwordResetApi.request(producer.form.email);
      setResetMessage(response.data?.message || 'Password reset requested.');
    } catch { setResetMessage('Unable to request a password reset. Please try again.'); }
    finally { setResetting(false); }
  }

  async function saveAddress() {
    setSavingAddress(true);
    try {
      const payload = {
        address_line1: addrForm.addrLine1, address_line2: addrForm.addrLine2,
        country: addrForm.addrCountry, state: addrForm.addrState, city: addrForm.city,
        county: addrForm.county, zip_code: addrForm.zipCode,
        latitude: addrForm.latitude || null, longitude: addrForm.longitude || null,
      };
      const saved = address._addressId
        ? await api.producerAddress.update(Number(producer.id), address._addressId, payload)
        : await api.producerAddress.create(Number(producer.id), payload);
      setAddress({ _addressId: saved.id, addrLine1: addrForm.addrLine1, addrLine2: addrForm.addrLine2,
        addrCountry: addrForm.addrCountry, addrState: addrForm.addrState, city: addrForm.city,
        county: addrForm.county, zipCode: addrForm.zipCode, latitude: addrForm.latitude, longitude: addrForm.longitude }); setAddressError(''); setEditAddr(false);
    } catch { setAddressError('Office address could not be saved. Please try again.'); }
    finally { setSavingAddress(false); }
  }

  function openEditState(row: any) {
    setStateForm({
      state: stateFullName(row.state),
      req: row.pc_licensing_requirement || 'Combined',
      combined: row.plcl_combined_license || row.license_number || '',
      pl: row.pl_license || '',
      cl: row.cl_license || '',
    });
    setEditingStateId(row.id); setStateErrors({}); setStateError(''); setShowStateModal(true);
  }

  async function deleteState(row: any) {
    try {
      await api.producerNrStates.remove(Number(producer.id), row.id);
      setStates(prev => prev.filter(x => x.id !== row.id));
    } catch { setStatesError('The state could not be deleted. Please try again.'); }
  }

  async function addState() {
    const errors: Record<string, string> = {};
    if (!stateForm.state) errors.state = 'Provide Non-Resident State to continue';
    const check = (key: string, value: string, label: string) => {
      if (!value.trim()) errors[key] = `Provide ${label} to continue`;
      else if (!NR_LICENSE_PATTERN.test(value)) errors[key] = `Provide valid ${label} to continue`;
    };
    if (stateForm.req === 'Combined') check('combined', stateForm.combined, 'P&C Combined License');
    else { check('pl', stateForm.pl, 'PL License'); check('cl', stateForm.cl, 'CL License'); }
    setStateErrors(errors);
    if (Object.keys(errors).length > 0) return;
    if (states.some(row => row.id !== editingStateId && stateFullName(row.state) === stateForm.state)) { setStateError('This state is already listed.'); return; }
    setSavingState(true); setStateError('');
    try {
      const combined = stateForm.req === 'Combined';
      const payload = {
        state: stateForm.state,
        pc_licensing_requirement: stateForm.req,
        plcl_combined_license: combined ? stateForm.combined : null,
        pl_license: combined ? null : stateForm.pl,
        cl_license: combined ? null : stateForm.cl,
      };
      if (editingStateId !== null) {
        const row = await api.producerNrStates.update(Number(producer.id), editingStateId, payload);
        setStates(prev => prev.map(x => x.id === editingStateId ? row : x));
      } else {
        const row = await api.producerNrStates.create(Number(producer.id), payload);
        setStates(prev => [...prev, row]);
      }
      setStatesError(''); setShowStateModal(false); setEditingStateId(null);
    } catch { setStateError('The state could not be saved. Please try again.'); }
    finally { setSavingState(false); }
  }

  const filteredStates = states.filter(row => [stateFullName(row.state), row.pc_licensing_requirement, row.license_number, row.pl_license, row.cl_license, row.plcl_combined_license]
    .some(value => String(value ?? '').toLowerCase().includes(stateSearch.trim().toLowerCase())));
  const sortedStates = nrSort.key
    ? [...filteredStates].sort((x, y) => String(nrSort.key === 'state' ? stateFullName(x.state) : x[nrSort.key] ?? '').localeCompare(String(nrSort.key === 'state' ? stateFullName(y.state) : y[nrSort.key] ?? ''), undefined, { numeric: true }) * nrSort.dir)
    : filteredStates;
  const f = { ...producer.form, ...address };
  const name     = producerDisplayName(f);

  function mergeAndSave(patch: any) {
    const updated = { ...producer, form: { ...f, ...patch } };
    return onUpdate(updated);
  }

  async function savePrimaryInformation() {
    const errors: Record<string, string> = {};
    if (primForm.licReq === 'Combined') {
      const error = validateProducerLicense(primForm.combinedLicense || '');
      if (error) errors.combinedLicense = error;
    } else {
      const plError = validateProducerLicense(primForm.plLicense || '');
      const clError = validateProducerLicense(primForm.clLicense || '');
      if (plError) errors.plLicense = plError;
      if (clError) errors.clLicense = clError;
    }
    setPrimErrors(errors);
    if (Object.keys(errors).length > 0) return;
    try {
      await mergeAndSave(primForm);
      setEditPrim(false);
    } catch (error: any) {
      alert(error.message ?? 'Failed to update producer');
    }
  }

  async function saveContactInformation() {
    const errors: Record<string, string> = {};
    fv.checkPhonesDiffer(errors, 'phone', 'altPhone', contactForm.phone, contactForm.altPhone);
    setContactErrors(errors);
    if (Object.keys(errors).length > 0) return;
    try {
      await mergeAndSave(contactForm);
      setEditContact(false);
    } catch (error: any) {
      alert(error.message ?? 'Failed to update producer contact details');
    }
  }

  function fp(k: string) { return (v: any) => setPrimForm((p: any) => ({ ...p, [k]: v })); }
  function fc(k: string) { return (v: string) => setContactForm((p: any) => ({ ...p, [k]: v })); }
  function fa(k: string) { return (v: string) => setAddrForm((p: any) => ({ ...p, [k]: v })); }

  const otherProducers = allProducers.filter(p => p.id !== producer.id && p.saved);

  return (
    <div className={`vi-producer-card${expanded ? ' vi-producer-card--open' : ''}`}>

      {/* Card header */}
      <button type="button" className="vi-producer-card__hdr" aria-expanded={expanded}
        aria-controls={`producer-details-${producer.id}`} onClick={() => setExpanded(e => !e)}>
        <span className="vi-producer-card__hdr-left">
          <span className="vi-producer-card__expand" aria-hidden="true">{expanded ? '-' : '+'}</span>
          <span className="vi-producer-card__name">{name}</span>
        </span>
      </button>

      {/* Expanded body */}
      {expanded && (
        <div className="vi-producer-card__body" id={`producer-details-${producer.id}`}>

          {/* Left: Primary Information */}
          <div className="vi-producer-section">
            <div className="vi-card__hdr">
              <span className="vi-card__title">Producer Primary Information</span>
              {!editPrim ? (
                <button className="vi-icon-btn" aria-label="Edit producer information" onClick={e => { e.stopPropagation(); setPrimForm({ ...f }); setPrimErrors({}); setEditPrim(true); }}>
                  <Pencil size={14} strokeWidth={1.4} />
                </button>
              ) : (
                <div className="vi-card__hdr-actions">
                  <button className="vi-btn-cancel" onClick={() => setEditPrim(false)}>Cancel</button>
                  <button className="vi-btn-save" onClick={savePrimaryInformation}>Save</button>
                </div>
              )}
            </div>
            {!editPrim ? (
              <div className="vi-prod-profile-row">
                <div className="vi-producer-portrait">
                  {f.profilePicUrl ? <img src={f.profilePicUrl} alt={`${name} profile`} /> : <UserRound size={64} strokeWidth={0} fill="currentColor" aria-hidden="true" />}
                </div>
              </div>
            ) : (
              <>
                <div className="vi-id-banner">
                  <span>Producer ID -{producer.code || producer.id}</span>
                  <small>Auto Generated</small>
                </div>
                <div className="vi-status-row">
                  <span className="vi-status-row__lbl">Status :</span>
                  <label className="vi-toggle">
                    <input type="checkbox" checked={!!primForm.status} onChange={e => fp('status')(e.target.checked)} />
                    <span className="vi-toggle-slider" />
                  </label>
                </div>
                <LogoDropzone label="Upload Producer Profile Picture" />
              </>
            )}

            {!editPrim ? (
              <div className="vi-field-grid">
                <div className="vi-field"><span className="vi-label">First Name</span><span className="vi-value">{f.firstName || '-'}</span></div>
                <div className="vi-field"><span className="vi-label">Middle / Initial Name</span><span className="vi-value vi-value--muted">{f.middleName || '-'}</span></div>
                <div className="vi-field"><span className="vi-label">Last Name</span><span className="vi-value">{f.lastName || '-'}</span></div>
                <div className="vi-field"><span className="vi-label">Suffix</span><span className="vi-value vi-value--muted">{f.suffix || '-'}</span></div>
                <div className="vi-field"><span className="vi-label">Producer ID</span><span className="vi-value vi-value--mono">{producer.code || producer.id}</span></div>
                <div className="vi-field">
                  <span className="vi-label">Status</span>
                  <span className="vi-value">{f.status ? 'Active' : 'Inactive'}</span>
                </div>
                <div className="vi-field"><span className="vi-label">Country</span><span className="vi-value">{f.country === 'USA' || f.country === 'US' ? 'United States' : f.country || '-'}</span></div>
                <div className="vi-field"><span className="vi-label">Residential State</span><span className="vi-value">{f.residentState || '-'}</span></div>
                <div className="vi-field"><span className="vi-label">P&amp;C Licensing Type</span><span className="vi-value">{f.licReq || '-'}</span></div>
                <div className="vi-field"><span className="vi-label">P&amp;C Combined License</span><span className="vi-value">{f.combinedLicense || '-'}</span></div>
                <div className="vi-field"><span className="vi-label">PL License</span><span className="vi-value">{f.plLicense || '-'}</span></div>
                <div className="vi-field"><span className="vi-label">CL License</span><span className="vi-value">{f.clLicense || '-'}</span></div>
                <div className="vi-field"><span className="vi-label">Is Manager</span><span className="vi-value">{f.isManager ? 'Yes' : 'No'}</span></div>
                <div className="vi-field">
                  <span className="vi-label">Reports To</span>
                  <span className="vi-value vi-value--muted">
                    {f.reportsTo
                      ? (allProducers.find(p => String(p.id) === String(f.reportsTo)) ? producerDisplayName(allProducers.find(p => String(p.id) === String(f.reportsTo)).form) : f.reportsTo)
                      : '-'}
                  </span>
                </div>
              </div>
            ) : (
              <div className="vi-field-grid">
                <div className="vi-field"><span className="vi-label">First Name</span><input className="vi-input" value={primForm.firstName || ''} onChange={e => fp('firstName')(e.target.value)} /></div>
                <div className="vi-field"><span className="vi-label">Middle / Initial Name</span><input className="vi-input" value={primForm.middleName || ''} onChange={e => fp('middleName')(e.target.value)} /></div>
                <div className="vi-field"><span className="vi-label">Last Name</span><input className="vi-input" value={primForm.lastName || ''} onChange={e => fp('lastName')(e.target.value)} /></div>
                <div className="vi-field"><span className="vi-label">Suffix</span><input className="vi-input" value={primForm.suffix || ''} onChange={e => fp('suffix')(e.target.value)} /></div>
                <div className="vi-field"><span className="vi-label">Country</span><input className="vi-input" value={primForm.country || ''} onChange={e => fp('country')(e.target.value)} /></div>
                <div className="vi-field">
                  <span className="vi-label">Residential State</span>
                  <select className="vi-select" value={primForm.residentState || ''} onChange={e => fp('residentState')(e.target.value)}>
                    <option value="">Select…</option>
                    {US_STATES.map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div className="vi-field">
                  <span className="vi-label">P&amp;C Licensing Type</span>
                  <select className="vi-select" value={primForm.licReq || 'Separate'} onChange={e => fp('licReq')(e.target.value)}>
                    {(pcLicOpts.length ? pcLicOpts : ['Separate', 'Combined']).map(o => <option key={o}>{o}</option>)}
                  </select>
                </div>
                {primForm.licReq === 'Combined'
                  ? <div className="vi-field"><span className="vi-label">P&amp;C Combined License</span><ProducerLicenseInput className={`vi-input${primErrors.combinedLicense ? ' fi--err' : ''}`} value={primForm.combinedLicense || ''} onChange={fp('combinedLicense')} /><FieldError message={primErrors.combinedLicense} /></div>
                  : <>
                      <div className="vi-field"><span className="vi-label">PL License</span><ProducerLicenseInput className={`vi-input${primErrors.plLicense ? ' fi--err' : ''}`} value={primForm.plLicense || ''} onChange={fp('plLicense')} /><FieldError message={primErrors.plLicense} /></div>
                      <div className="vi-field"><span className="vi-label">CL License</span><ProducerLicenseInput className={`vi-input${primErrors.clLicense ? ' fi--err' : ''}`} value={primForm.clLicense || ''} onChange={fp('clLicense')} /><FieldError message={primErrors.clLicense} /></div>
                    </>
                }
                <div className="vi-field">
                  <span className="vi-label">Is Manager</span>
                  <label className="vi-toggle-wrap">
                    <label className="vi-toggle">
                      <input type="checkbox" checked={!!primForm.isManager} onChange={e => fp('isManager')(e.target.checked)} />
                      <span className="vi-toggle-slider" />
                    </label>
                    <span className="vi-toggle-label">{primForm.isManager ? 'Yes' : 'No'}</span>
                  </label>
                </div>
                <div className="vi-field">
                  <span className="vi-label">Reports To</span>
                  <select className="vi-select" value={primForm.reportsTo || ''} onChange={e => fp('reportsTo')(e.target.value)}>
                    <option value="">-</option>
                    {otherProducers.map(p => <option key={p.id} value={p.id}>{producerDisplayName(p.form)}</option>)}
                  </select>
                </div>
              </div>
            )}
            <div className="vi-producer-reset">
              <button className="vi-btn-reset" disabled={resetting || !f.email} onClick={resetPassword}>
                <KeyRound size={15} />{resetting ? 'Requesting reset...' : 'Reset Producer Password'}
              </button>
              <p>Selecting the Reset User Password will generate an email to the user's registered email with a temporary password and password reset instructions</p>
              {resetMessage && <p role="status">{resetMessage}</p>}
            </div>
          </div>

          {/* Right: Contact Details + Office Address */}
          <div className="vi-producer-section">
            <div className="vi-card__hdr">
              <span className="vi-card__title">Contact Details</span>
              {!editContact ? (
                <button className="vi-icon-btn" aria-label="Edit contact details" onClick={e => { e.stopPropagation(); setContactForm({ ...f }); setEditContact(true); }}>
                  <Pencil size={14} strokeWidth={1.4} />
                </button>
              ) : (
                <div className="vi-card__hdr-actions">
                  <button className="vi-btn-cancel" onClick={() => setEditContact(false)}>Cancel</button>
                  <button className="vi-btn-save" onClick={saveContactInformation}>Save</button>
                </div>
              )}
            </div>
            {!editContact ? (
              <div className="vi-field-grid">
                <div className="vi-field"><span className="vi-label">Telephone Number</span><span className="vi-value vi-value--mono">{fv.formatPhoneView(f.phone) || '-'}</span></div>
                <div className="vi-field"><span className="vi-label">Extension</span><span className="vi-value">{f.extension || '-'}</span></div>
                <div className="vi-field"><span className="vi-label">Alternative Telephone Number</span><span className="vi-value vi-value--mono">{fv.formatPhoneView(f.altPhone) || '-'}</span></div>
                <div className="vi-field"><span className="vi-label">Email ID</span><span className="vi-value vi-value--muted">{f.email || '-'}</span></div>
              </div>
            ) : (
              <div className="vi-field-grid">
                <div className="vi-field"><span className="vi-label">Telephone Number</span><input className="vi-input" value={contactForm.phone || ''} onChange={e => fc('phone')(e.target.value)} />{contactErrors.phone && <span className="vi-producer-error">{contactErrors.phone}</span>}</div>
                <div className="vi-field"><span className="vi-label">Extension</span><input className="vi-input" value={contactForm.extension || ''} onChange={e => fc('extension')(e.target.value)} /></div>
                <div className="vi-field"><span className="vi-label">Alternative Telephone Number</span><input className="vi-input" value={contactForm.altPhone || ''} onChange={e => fc('altPhone')(e.target.value)} />{contactErrors.altPhone && <span className="vi-producer-error">{contactErrors.altPhone}</span>}</div>
                <div className="vi-field"><span className="vi-label">Email ID</span><input className="vi-input" value={contactForm.email || ''} onChange={e => fc('email')(e.target.value)} /></div>
              </div>
            )}

            <div className="vi-card__hdr vi-producer-address-heading"><span className="vi-card__title">Office Address</span>
              {!editAddr ? (
                <button className="vi-icon-btn" aria-label="Edit office address" onClick={e => { e.stopPropagation(); setAddrForm({ ...f, googleSearch: '', enterManually: false }); setEditAddr(true); }}>
                  <Pencil size={14} strokeWidth={1.4} />
                </button>
              ) : (
                <div className="vi-card__hdr-actions">
                  <button className="vi-btn-cancel" onClick={() => setEditAddr(false)}>Cancel</button>
                  <button className="vi-btn-save" disabled={savingAddress} onClick={saveAddress}>{savingAddress ? 'Saving...' : 'Save'}</button>
                </div>
              )}
            </div>
            {addressError && <p className="vi-producer-error" role="status">{addressError}</p>}
            {!editAddr ? (
              <div className="vi-field-grid vi-producer-address-grid" aria-busy={loadingDetails}>
                <div className="vi-field vi-address-line"><span className="vi-label">Address Line 1</span><span className="vi-value">{f.addrLine1 || '-'}</span></div>
                <div className="vi-field vi-address-line"><span className="vi-label">Address Line 2</span><span className="vi-value vi-value--muted">{f.addrLine2 || '-'}</span></div>
                <div className="vi-field"><span className="vi-label">Country</span><span className="vi-value">{f.addrCountry || '-'}</span></div>
                <div className="vi-field"><span className="vi-label">State</span><span className="vi-value">{f.addrState || '-'}</span></div>
                <div className="vi-field"><span className="vi-label">City</span><span className="vi-value">{f.city || '-'}</span></div>
                <div className="vi-field"><span className="vi-label">County</span><span className="vi-value vi-value--muted">{f.county || '-'}</span></div>
                <div className="vi-field"><span className="vi-label">Zip Code</span><span className="vi-value vi-value--mono">{f.zipCode || '-'}</span></div>
                <div className="vi-field"><span className="vi-label">Latitude</span><span className="vi-value vi-value--muted">{f.latitude || '-'}</span></div>
                <div className="vi-field"><span className="vi-label">Longitude</span><span className="vi-value vi-value--muted">{f.longitude || '-'}</span></div>
              </div>
            ) : (
              <div className="vi-field-grid">
                <div className="vi-field" style={{ gridColumn: '1 / -1' }}><span className="vi-label">Address Line 1</span><input className="vi-input" value={addrForm.addrLine1 || ''} onChange={e => fa('addrLine1')(e.target.value)} maxLength={fv.ADDRESS_LINE_MAX} /></div>
                <div className="vi-field" style={{ gridColumn: '1 / -1' }}><span className="vi-label">Address Line 2</span><input className="vi-input" value={addrForm.addrLine2 || ''} onChange={e => fa('addrLine2')(e.target.value)} maxLength={fv.ADDRESS_LINE_MAX} /></div>
                <div className="vi-field"><span className="vi-label">Country</span><input className="vi-input" value={addrForm.addrCountry || ''} onChange={e => fa('addrCountry')(e.target.value)} /></div>
                <div className="vi-field">
                  <span className="vi-label">State</span>
                  <select className="vi-select" value={addrForm.addrState || ''} onChange={e => fa('addrState')(e.target.value)}>
                    <option value="">Select…</option>
                    {US_STATES.map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div className="vi-field"><span className="vi-label">City</span><input className="vi-input" value={addrForm.city || ''} onChange={e => fa('city')(e.target.value)} maxLength={fv.CITY_MAX} /></div>
                <div className="vi-field"><span className="vi-label">County</span><input className="vi-input" value={addrForm.county || ''} onChange={e => fa('county')(e.target.value)} maxLength={fv.COUNTY_MAX} /></div>
                <div className="vi-field"><span className="vi-label">Zip Code</span><input className="vi-input" value={addrForm.zipCode || ''} onChange={e => fa('zipCode')(e.target.value)} /></div>
                <div className="vi-field"><span className="vi-label">Latitude</span><input className="vi-input" value={addrForm.latitude || ''} onChange={e => fa('latitude')(e.target.value)} /></div>
                <div className="vi-field"><span className="vi-label">Longitude</span><input className="vi-input" value={addrForm.longitude || ''} onChange={e => fa('longitude')(e.target.value)} /></div>
              </div>
            )}
          </div>

          {/* NR States - full width */}
          <div className="vi-producer-nrstates">
            <div className="vi-producer-nr-toolbar">
              <h3 className="vi-nr-title">Non-Resident State(s)</h3>
              <div className="vi-producer-nr-controls">
                <label className="vi-producer-search"><Search size={14} aria-hidden="true" />
                  <input type="search" aria-label="Search by state or License" placeholder="Search by state or License" value={stateSearch} onChange={e => setStateSearch(e.target.value)} />
                </label>
                <button className="vi-btn-primary" onClick={() => { setStateForm(emptyStateForm); setEditingStateId(null); setStateErrors({}); setStateError(''); setShowStateModal(true); }}>+ Add State</button>
              </div>
            </div>
            {loadingDetails ? <p className="vi-producer-empty">Loading...</p>
              : statesError ? <p className="vi-producer-error" role="status">{statesError}</p>
              : filteredStates.length === 0 ? <p className="vi-producer-empty">{stateSearch.trim() && states.length > 0 ? <NoMatchFound /> : 'No Data Available'}</p>
              : <div className="vi-table-wrap"><table className="vi-table vi-table--legacy">
                  <thead><tr>
                    <th className="vi-th-actions">Actions</th>
                    {([['state', 'State Name'], ['pc_licensing_requirement', 'P&C Licensing Requirement'], ['plcl_combined_license', 'P&C Combined License'], ['pl_license', 'PL License'], ['cl_license', 'CL License']] as [string, string][]).map(([key, label]) =>
                      <th key={key}><button type="button" className="vi-th-sort" onClick={() => setNrSort(prev => ({ key, dir: prev.key === key && prev.dir === 1 ? -1 : 1 }))}>
                        <span>{label}</span>
                        <SortArrowsIcon />
                      </button></th>)}
                  </tr></thead>
                  <tbody>{sortedStates.map((row, index) => <tr key={row.id ?? index}>
                    <td className="vi-td-action">
                      <button type="button" className="vi-tbl-icon-btn" title="Edit" aria-label={'Edit ' + stateFullName(row.state)} onClick={() => openEditState(row)}><LegacyPencilIcon /></button>
                      <button type="button" className="vi-tbl-icon-btn vi-tbl-icon-btn--del" title="Delete" aria-label={'Delete ' + stateFullName(row.state)} onClick={() => deleteState(row)}><LegacyTrashIcon /></button>
                    </td>
                    <td>{stateFullName(row.state)}</td><td>{row.pc_licensing_requirement || '-'}</td><td>{row.plcl_combined_license || row.license_number || '-'}</td>
                    <td>{row.pl_license || '-'}</td><td>{row.cl_license || '-'}</td>
                  </tr>)}</tbody>
                </table></div>}
          </div>
          {showStateModal && <div className="vi-modal-overlay" onClick={() => !savingState && (setShowStateModal(false), setEditingStateId(null))}>
            <div className="vi-modal vi-modal--sm" role="dialog" aria-modal="true" aria-label="Add Non-Resident State" onClick={e => e.stopPropagation()}>
              <div className="vi-modal__hdr"><h3 className="vi-modal__title">Add Non-Resident State(s)</h3>
                <button className="vi-modal__close" aria-label="Close" disabled={savingState} onClick={() => { setShowStateModal(false); setEditingStateId(null); }}>×</button></div>
              <div className="vi-modal__body" style={{ display: 'grid', gap: 14 }}>
                <label className="vi-form-field"><span><span style={{ color: '#c62828' }}>* </span>Non-Resident State</span>
                  <StateSearchSelect value={stateForm.state} hasError={!!stateErrors.state}
                    options={[...new Set(intermediaryStates)].filter(name => name === stateForm.state || !states.some(row => stateFullName(row.state) === name))}
                    onChange={v => { setStateForm(prev => ({ ...prev, state: v })); setStateErrors(prev => ({ ...prev, state: '' })); }} />
                  {stateErrors.state && <span className="vi-producer-error" role="alert">{stateErrors.state}</span>}</label>
                <label className="vi-form-field"><span><span style={{ color: '#c62828' }}>* </span>P&amp;C Licensing Requirement</span>
                  <select className="vi-select" value={stateForm.req} onChange={e => { setStateForm(prev => ({ ...prev, req: e.target.value })); setStateErrors({}); }}>
                    <option value="Combined">Combined</option>
                    <option value="Separate">Separate</option>
                  </select></label>
                {stateForm.req === 'Combined'
                  ? <label className="vi-form-field"><span><span style={{ color: '#c62828' }}>* </span>P&amp;C Combined License</span>
                      <input className={`vi-input${stateErrors.combined ? ' fi--err' : ''}`} maxLength={10} autoComplete="off" value={stateForm.combined} onChange={e => { setStateForm(prev => ({ ...prev, combined: toNrLicense(e.target.value) })); setStateErrors(prev => ({ ...prev, combined: '' })); }} />
                      {stateErrors.combined && <span className="vi-producer-error" role="alert">{stateErrors.combined}</span>}</label>
                  : <>
                      <label className="vi-form-field"><span><span style={{ color: '#c62828' }}>* </span>PL License</span>
                        <input className={`vi-input${stateErrors.pl ? ' fi--err' : ''}`} maxLength={10} autoComplete="off" value={stateForm.pl} onChange={e => { setStateForm(prev => ({ ...prev, pl: toNrLicense(e.target.value) })); setStateErrors(prev => ({ ...prev, pl: '' })); }} />
                        {stateErrors.pl && <span className="vi-producer-error" role="alert">{stateErrors.pl}</span>}</label>
                      <label className="vi-form-field"><span><span style={{ color: '#c62828' }}>* </span>CL License</span>
                        <input className={`vi-input${stateErrors.cl ? ' fi--err' : ''}`} maxLength={10} autoComplete="off" value={stateForm.cl} onChange={e => { setStateForm(prev => ({ ...prev, cl: toNrLicense(e.target.value) })); setStateErrors(prev => ({ ...prev, cl: '' })); }} />
                        {stateErrors.cl && <span className="vi-producer-error" role="alert">{stateErrors.cl}</span>}</label>
                    </>}
                {stateError && <p role="alert" className="vi-producer-error">{stateError}</p>}
              </div>
              <div className="vi-modal__foot"><button className="vi-btn-cancel" disabled={savingState} onClick={() => { setShowStateModal(false); setEditingStateId(null); }}>Cancel</button>
                <button className="vi-btn-save" disabled={savingState} onClick={addState}>{savingState ? 'Saving...' : 'Add'}</button></div>
            </div>
          </div>}
        </div>
      )}
    </div>
  );
}

function ProducersTab({ record, onAddProducer }: {
  record: IntermediaryRecord;
  onAddProducer: () => void;
}) {

  const scrollRef = useRef<HTMLDivElement>(null);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [producers,    setProducers]    = useState<any[]>([]);
  const [showBulkUpload, setShowBulkUpload] = useState(false);

  useEffect(() => {
    const iid = record.id as number;
    if (!iid) return;
    let cancelled = false;
    setLoading(true); setLoadError('');
    api.producers.listByIntermediary(iid).then((rows: any[]) => {
      const mapped = rows.map((p: any) => ({
        id:      p.id,
        code: p.producer_code,
        saved:   true,
        expanded: false,
        errors:  {},
        form: {
          status:          p.status_toggle ?? (p.status === 'Active'),
          profilePicUrl:   p.profile_pic_url ?? '',
          firstName:       p.first_name    ?? '',
          middleName:      p.middle_name   ?? '',
          lastName:        p.last_name     ?? '',
          suffix:          p.suffix        ?? '',
          country:         p.country       ?? '',
          residentState:   p.residential_state ?? '',
          licReq:          p.pc_license_requirement ?? p.pc_licence_requirement ?? 'Separate',
          combinedLicense: p.plcl_combined_license  ?? '',
          plLicense:       p.pl_license    ?? '',
          clLicense:       p.cl_license    ?? '',
          isManager:       p.is_manager    ?? false,
          reportsTo:       p.manager_id    ?? '',
          phoneCC:         p.telephone_number_cc ?? '',
          altPhoneCC:      p.alt_telephone_number_cc ?? '',
          gender:          p.gender ?? '',
          personalBio:     p.personal_bio ?? '',
          phone:           p.telephone_number      ?? '',
          extension:       p.extension             ?? '',
          altPhone:        p.alt_telephone_number  ?? '',
          email:           p.email                 ?? '',
          addrLine1: '', addrLine2: '', addrCountry: '',
          addrState: '', city: '', county: '',
          zipCode: '', latitude: '', longitude: '',
          nrStates: [],
        },
      }));
      if (!cancelled) { setProducers(mapped); setLoading(false); }
    }).catch(() => { if (!cancelled) { setLoadError('Producers could not be loaded.'); setLoading(false); } });
    return () => { cancelled = true; };
  }, [record.id]);

  async function updateProducer(updated: any) {
    const iid = record.id as number;
    const form = updated.form ?? {};
    await api.producers.update(Number(updated.id), {
      intermediary_id: iid,
      status: form.status ? 'Active' : 'Inactive',
      status_toggle: form.status ?? true,
      first_name: form.firstName,
      middle_name: form.middleName || null,
      last_name: form.lastName,
      suffix: form.suffix || null,
      pc_licence_requirement: form.licReq,
      country: form.country || null,
      residential_state: form.residentState || null,
      pl_license: form.licReq === 'Separate' ? (form.plLicense || null) : null,
      cl_license: form.licReq === 'Separate' ? (form.clLicense || null) : null,
      plcl_combined_license: form.licReq === 'Combined' ? (form.combinedLicense || null) : null,
      telephone_number_cc: form.phoneCC || null,
      alt_telephone_number_cc: form.altPhoneCC || null,
      gender: form.gender || null,
      personal_bio: form.personalBio || null,
      telephone_number: form.phone || null,
      alt_telephone_number: form.altPhone || null,
      extension: form.extension ? Number(form.extension) : null,
      email: form.email || null,
      is_manager: form.isManager ?? false,
      manager_id: form.reportsTo ? Number(form.reportsTo) : null,
    });
    setProducers(prev => prev.map(p => p.id === updated.id ? updated : p));
  }

  const savedProducers = producers.filter(p => p.saved);

  return (
    <div className="vi-producers-view" ref={scrollRef}>

      {loading ? <p className="vi-empty">Loading producers...</p> : loadError ? <p role="alert" className="vi-producer-error">{loadError}</p> : savedProducers.length === 0
        ? <p className="vi-empty">No producers added.</p>
        : savedProducers.map(p => (
            <ProducerCard key={p.id} producer={p} allProducers={producers} onUpdate={updateProducer} intermediaryId={Number(record.id)} />
          ))
      }

      <div className="vi-producers-hdr">
        <div className="vi-producers-hdr__actions">
          <button className="vi-btn-outline" onClick={() => setShowBulkUpload(true)}><Upload size={15} /> Producer Bulk Upload</button>
          <button className="vi-btn-outline" onClick={onAddProducer}>
            + Add Producers
          </button>
        </div>
      </div>

      <button className="vi-producer-top" aria-label="Back to top" onClick={() => scrollRef.current?.scrollTo({ top: 0 })}><ChevronsUp size={22} /><span>Top</span></button>

      {showBulkUpload && <BulkUploadModal onClose={() => setShowBulkUpload(false)} />}


    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ══════════════════════════════════════════════════════════════════

export default function ViewIntermediaryPage({ record: initialRecord, onBack }: ViewIntermediaryPageProps) {
  const [activeTab, setActiveTab] = useState<TabId>('details');
  const [creatingProducer, setCreatingProducer] = useState(false);
  const [producerAddRequests, setProducerAddRequests] = useState(0);
  const [record, setRecord] = useState<IntermediaryRecord>(initialRecord);


  const tabs: { id: TabId; label: string }[] = [
    { id: 'details',   label: 'Intermediary Details' },
    { id: 'rights',    label: 'Assigned Rights'      },
    { id: 'products',  label: 'Assigned Products'    },
    { id: 'producers', label: 'Producers'            },
    { id: 'timeline',  label: 'Timeline'             },
  ];

  return (
    <>
      {producerAddRequests > 0 && <div style={{ display: creatingProducer ? undefined : 'none' }}>
        <AddProducersPage key={record.id} intermediaryId={Number(record.id)} addRequests={producerAddRequests} onBack={() => setCreatingProducer(false)} />
      </div>}
      {!creatingProducer && <main className={`app-page distribution-detail-page${activeTab === 'producers' ? ' vi-producers-page' : ' vi-fixed-layout'}`}>
        <div className="distribution-detail-header">
          <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 6 }}>
            <span style={{ cursor: 'pointer', color: '#0B5AA0' }} onClick={onBack}>Distribution Management</span>
            {' / '}{activeTab === 'producers' ? 'View Intermediary' : 'Intermediary Details'}
          </div>
          <div className="distribution-detail-header__row">
            <div className="distribution-detail-title-wrap">
              <h1 className="distribution-detail-title">{record.name}</h1>
              <span className={STATUS_CLS[record.status] ?? 'badge badge--draft'}>• {record.status}</span>
            </div>
            {activeTab === 'producers' && <button className="btn-secondary" type="button" style={{ fontSize: 13, padding: '7px 16px' }} onClick={onBack}>Back</button>}
          </div>
        </div>

        <div className="vi-tabs">
          {tabs.map(t => (
            <button key={t.id} type="button"
              className={`vi-tab${activeTab === t.id ? ' vi-tab--active' : ''}`}
              onClick={() => setActiveTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>

        {activeTab !== 'producers' && <div className="vi-scroll-body">
        {activeTab === 'details' && (
          <DetailsTab record={record} onRecordChange={setRecord} />
        )}

        {activeTab === 'rights' && (
          <RightsTab record={record} onRecordChange={setRecord} />
        )}

        {activeTab === 'products' && (
          <ProductsTab record={record} onRecordChange={setRecord} />
        )}

        {activeTab === 'timeline' && (
          <div className="vi-coming-soon">
            <div className="vi-coming-soon__icon">🕐</div>
            <p className="vi-coming-soon__text">Coming Soon</p>
            <p className="vi-coming-soon__sub">Timeline view is under development.</p>
          </div>
        )}
        </div>}
        {activeTab !== 'producers' && <footer className="vi-fixed-footer"><button className="vi-btn-outline" type="button" onClick={onBack}>Back</button></footer>}

        {activeTab === 'producers' && (
          <>
            <ProducersTab record={record} onAddProducer={() => { setProducerAddRequests(value => value + 1); setCreatingProducer(true); }} />
            <footer className="vi-producer-footer"><button className="vi-btn-outline" onClick={onBack}>Back</button></footer>
          </>
        )}
      </main>}
    </>
  );
}
