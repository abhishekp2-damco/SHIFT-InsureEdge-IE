import { useEffect, useMemo, useRef, useState } from 'react';
import PaginationBar from '../components/PaginationBar';
import { payeesApi, type PayeeListItemDto, type PayeeKpiDto } from '../api/payees';
import { useSessionState } from '../hooks/useSessionState';
import { useColumnOrder } from '../hooks/useColumnOrder';

import { NoMatchFound } from '../components/ui/SearchBits';
// ─── Types ────────────────────────────────────────────────────────────────────
type ColKey = 'payeeName' | 'payeeType' | 'claimId' | 'policyId' | 'paymentMethod' | 'complianceCheck' | 'dateOfLoss' | 'lossType' | 'amount' | 'status';

interface ConditionFilter { cond1: string; val1: string; logic: 'And' | 'Or'; cond2: string; val2: string; }
interface AppliedFilters { value?: string[]; condition?: ConditionFilter; }

type PayeeRow = PayeeListItemDto;

// ─── Column definitions ───────────────────────────────────────────────────────
const ALL_COLS: { key: ColKey; label: string }[] = [
  { key: 'payeeName',      label: 'Payee Name' },
  { key: 'payeeType',      label: 'Payee Type' },
  { key: 'claimId',        label: 'Claim ID' },
  { key: 'policyId',       label: 'Policy ID' },
  { key: 'paymentMethod',  label: 'Payment Method' },
  { key: 'complianceCheck',label: 'Compliance Check Status' },
  { key: 'dateOfLoss',     label: 'Date of Loss' },
  { key: 'lossType',       label: 'Loss Type' },
  { key: 'amount',         label: 'Amount' },
  { key: 'status',         label: 'Status' },
];

const CONDITION_OPS = [
  '(not set)', 'Contains', 'Does Not Contain', 'Starts With',
  'Ends With', 'Equal', 'Not Equal', 'Is Empty', 'Is Not Empty',
];

// ─── Filter logic ─────────────────────────────────────────────────────────────
function applyCondOp(op: string, cellVal: string, testVal: string): boolean {
  const c = cellVal.toLowerCase(), t = testVal.toLowerCase();
  switch (op) {
    case 'Contains':         return c.includes(t);
    case 'Does Not Contain': return !c.includes(t);
    case 'Starts With':      return c.startsWith(t);
    case 'Ends With':        return c.endsWith(t);
    case 'Equal':            return c === t;
    case 'Not Equal':        return c !== t;
    case 'Is Empty':         return cellVal === '' || cellVal === '-';
    case 'Is Not Empty':     return cellVal !== '' && cellVal !== '-';
    default:                 return true;
  }
}

function matchesCond(cellVal: string, f: ConditionFilter): boolean {
  const r1 = !f.cond1 || f.cond1 === '(not set)' ? true : applyCondOp(f.cond1, cellVal, f.val1);
  const r2 = !f.cond2 || f.cond2 === '(not set)' ? true : applyCondOp(f.cond2, cellVal, f.val2);
  if ((!f.cond1 || f.cond1 === '(not set)') && (!f.cond2 || f.cond2 === '(not set)')) return true;
  if (!f.cond1 || f.cond1 === '(not set)') return r2;
  if (!f.cond2 || f.cond2 === '(not set)') return r1;
  return f.logic === 'And' ? r1 && r2 : r1 || r2;
}


function getCellValue(row: PayeeRow, key: ColKey): string {
  return row[key];
}

// ─── Icons ────────────────────────────────────────────────────────────────────
function SearchIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;
}

function FilterArrow({ active }: { active?: boolean }) {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={active ? '#0B5AA0' : '#9ca3af'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 5h16l-6 7v5l-4 2v-7L4 5z" />
    </svg>
  );
}

// ─── Stat card icons ──────────────────────────────────────────────────────────
function PayeeStatIcon() {
  return (
    <svg width="42" height="42" viewBox="0 0 42 42" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M16.2018 26.1827C18.3444 26.1827 20.4219 26.7698 22.235 27.8842H25.2157C27.8201 27.8842 30.0618 29.4657 31.0322 31.7185L34.8941 27.7628C36.517 26.1399 39.1578 26.1397 40.7807 27.7628C41.5669 28.5476 42 29.5929 42 30.7056C42 31.8182 41.5665 32.8637 40.78 33.6492L34.2835 40.1467C33.0885 41.3418 31.4992 42 29.8091 42H20.3136C19.6491 42 18.9924 41.8934 18.3622 41.6824L11.7484 39.4705H7.38281V42H0V28.3607H9.45282C11.4244 26.9341 13.7484 26.1827 16.2018 26.1827ZM2.46094 39.5391H4.92188V30.8216H2.46094V39.5391ZM16.2015 28.6436C14.157 28.6437 12.2272 29.3068 10.6208 30.5611L10.2869 30.8216H7.38281V37.0095H12.149L19.1427 39.3484C19.5208 39.4748 19.9149 39.5391 20.3136 39.5391H29.8091C30.8419 39.5391 31.8129 39.1368 32.5433 38.4064L39.0403 31.9085C39.3622 31.5873 39.5391 31.1601 39.5391 30.7056C39.5391 30.2511 39.3622 29.8242 39.0413 29.5037C38.3788 28.8412 37.3026 28.8397 36.6388 29.4986L30.8338 35.4447H19.4155V32.9838H28.883C28.3677 31.4521 26.9189 30.3452 25.2157 30.3452H21.5066L21.198 30.1414C19.7152 29.1615 17.9874 28.6436 16.2015 28.6436ZM31.2289 0.000640868V23.707H10.7711V0L31.2289 0.000640868ZM13.232 21.2461H28.768V2.46126L13.232 2.46094V21.2461ZM22.5737 4.59375V6.45484C23.8168 6.76499 24.6601 7.46064 24.7145 7.50652L23.1296 9.38874L23.1376 9.39547C23.1265 9.38634 22.0106 8.49529 20.8199 8.85426C20.3213 9.0047 20.2228 9.33017 20.2037 9.46306C20.191 9.55208 20.1844 9.76224 20.3639 9.91682C20.6911 10.0601 21.6836 10.4881 22.748 10.8813C25.0516 11.7324 25.6273 13.4077 25.3976 14.6919C25.1495 16.0797 24.0255 17.1565 22.574 17.5047V19.3331H20.113V17.4384C19.1235 17.1776 18.2328 16.6505 17.5598 15.9067L16.7344 14.9941L18.5592 13.3432L19.3847 14.2555C19.8657 14.7872 20.606 15.1184 21.39 15.1591H21.6748C22.3982 15.1148 22.8997 14.6802 22.9749 14.2587C23.0791 13.6754 22.1747 13.2928 21.895 13.1894C20.5202 12.6815 19.299 12.1373 19.2469 12.114C19.1876 12.0875 19.1305 12.0563 19.0761 12.0208C18.1028 11.3851 17.6013 10.2708 17.7678 9.11285C17.9446 7.88238 18.8417 6.88045 20.1089 6.49809C20.1102 6.49769 20.1114 6.49753 20.1127 6.49714V4.59375H22.5737Z" fill="#0B5AA0" />
    </svg>
  );
}
function PolicyStatIcon() {
  return (
    <svg width="42" height="42" viewBox="0 0 42 42" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M16.2012 26.1824C18.3437 26.1824 20.4216 26.7702 22.2346 27.8844H25.2164C27.8206 27.8848 30.0621 29.4668 31.0323 31.7194L34.894 27.7635C36.5169 26.1406 39.1568 26.1406 40.7797 27.7635C41.5659 28.5482 42 29.5936 42 30.7064C41.9998 31.8188 41.5661 32.8639 40.7797 33.6491L34.2829 40.1461C33.0878 41.3412 31.4983 42 29.808 42H20.313C19.6488 42 18.9926 41.8929 18.3627 41.6821L11.7489 39.4714H7.3828V42H0V28.3603H9.45206C11.4234 26.9338 13.748 26.1824 16.2012 26.1824ZM2.46095 39.539H4.92188V30.8213H2.46095V39.539ZM16.2012 28.6432C14.1569 28.6434 12.2273 29.3065 10.621 30.5607L10.2867 30.8213H7.3828V37.0104H12.1488L19.142 39.3483C19.5199 39.4745 19.9145 39.539 20.313 39.539H29.808C30.8408 39.539 31.8133 39.1375 32.5439 38.4071L39.0407 31.908C39.3622 31.5871 39.5388 31.1604 39.539 30.7064C39.539 30.252 39.3616 29.825 39.0407 29.5046C38.3783 28.8422 37.3031 28.8399 36.6393 29.4985L30.8335 35.4457H19.4148V32.9847H28.8832C28.3681 31.4534 26.9193 30.3458 25.2164 30.3454H21.5065L21.1989 30.1423C19.7161 29.1625 17.9871 28.6432 16.2012 28.6432ZM31.2293 23.7071H10.7707V0H31.2293V23.7071ZM13.2316 21.2461H28.7683V2.46095H13.2316V21.2461ZM22.6735 10.2867H27.0005L19.8208 19.0005H18.8528L19.6383 13.4716H16.0002L22.4828 3.99903H23.4528L22.6735 10.2867Z" fill="#01854C" />
    </svg>
  );
}
function ClaimStatIcon() {
  return (
    <svg width="42" height="42" viewBox="0 0 42 42" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M16.2021 26.1826C18.3446 26.1827 20.4224 26.7694 22.2354 27.8838H25.2158C27.8202 27.8839 30.0619 29.466 31.0322 31.7188L34.8945 27.7627C36.5174 26.1401 39.1574 26.14 40.7803 27.7627C41.5665 28.5475 42 29.5933 42 30.7061C41.9999 31.8185 41.5667 32.864 40.7803 33.6494L34.2832 40.1465C33.0882 41.3415 31.4987 42 29.8086 42H20.3135C19.6491 42 18.9925 41.8935 18.3623 41.6826L11.748 39.4707H7.38281V42H0V28.3604H9.45312C11.4246 26.9339 13.7489 26.1826 16.2021 26.1826ZM2.46094 39.5391H4.92188V30.8213H2.46094V39.5391ZM16.2012 28.6436C14.1568 28.6437 12.2274 29.3072 10.6211 30.5615L10.2871 30.8213H7.38281V37.0098H12.1494L19.1426 39.3486C19.5206 39.4749 19.9148 39.539 20.3135 39.5391H29.8086C30.8414 39.5391 31.8125 39.1366 32.543 38.4062L39.04 31.9082C39.3618 31.5871 39.539 31.1603 39.5391 30.7061C39.5391 30.2515 39.3619 29.8245 39.041 29.5039C38.3785 28.8415 37.3025 28.8401 36.6387 29.499L30.834 35.4443H19.415V32.9834H28.8828C28.3674 31.452 26.9189 30.3448 25.2158 30.3447H21.5068L21.1982 30.1416C19.7154 29.1617 17.9871 28.6436 16.2012 28.6436ZM31.2285 0.000976562V23.707H10.7715V0L31.2285 0.000976562ZM13.2324 21.2461H28.7676V2.46094H13.2324V21.2461ZM21 6C21.83 6 22.6099 6.15768 23.3398 6.47266C24.0698 6.78766 24.7051 7.21488 25.2451 7.75488C25.7851 8.29488 26.2123 8.93016 26.5273 9.66016C26.8423 10.3901 27 11.17 27 12C27 12.83 26.8423 13.6099 26.5273 14.3398C26.2123 15.0698 25.7851 15.7051 25.2451 16.2451C24.7051 16.7851 24.0698 17.2123 23.3398 17.5273C22.6099 17.8423 21.83 18 21 18C20.17 18 19.3901 17.8423 18.6602 17.5273C17.9302 17.2123 17.2949 16.7851 16.7549 16.2451C16.2149 15.7051 15.7877 15.0698 15.4727 14.3398C15.1577 13.6099 15 12.83 15 12C15 11.16 15.1548 10.3773 15.4648 9.65234C15.7748 8.92738 16.2003 8.29021 16.7402 7.74023L21 12V6Z" fill="#CB8000" />
    </svg>
  );
}
function AmountStatIcon() {
  return (
    <svg width="42" height="42" viewBox="0 0 42 42" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M16.2021 26.1826C18.3446 26.1827 20.4224 26.7694 22.2354 27.8838H25.2158C27.8202 27.8839 30.0619 29.466 31.0322 31.7188L34.8945 27.7627C36.5174 26.1401 39.1574 26.14 40.7803 27.7627C41.5665 28.5475 42 29.5933 42 30.7061C41.9999 31.8185 41.5667 32.864 40.7803 33.6494L34.2832 40.1465C33.0882 41.3415 31.4987 42 29.8086 42H20.3135C19.6491 42 18.9925 41.8935 18.3623 41.6826L11.748 39.4707H7.38281V42H0V28.3604H9.45312C11.4246 26.9339 13.749 26.1826 16.2021 26.1826ZM2.46094 39.5391H4.92188V30.8213H2.46094V39.5391ZM16.2012 28.6436C14.1568 28.6437 12.2274 29.3072 10.6211 30.5615L10.2871 30.8213H7.38281V37.0098H12.1494L19.1426 39.3486C19.5206 39.4749 19.9148 39.539 20.3135 39.5391H29.8086C30.8414 39.5391 31.8125 39.1366 32.543 38.4062L39.04 31.9082C39.3618 31.5871 39.539 31.1602 39.5391 30.7061C39.5391 30.2515 39.3619 29.8245 39.041 29.5039C38.3785 28.8415 37.3025 28.8401 36.6387 29.499L30.834 35.4443H19.415V32.9834H28.8828C28.3674 31.452 26.9189 30.3448 25.2158 30.3447H21.5068L21.1982 30.1416C19.7154 29.1617 17.9871 28.6436 16.2012 28.6436ZM31.2285 0.000976562V23.707H10.7715V0L31.2285 0.000976562ZM13.2324 21.2461H28.7676V2.46094H13.2324V21.2461ZM27 11L21.7197 16V13.2725C21.0798 13.2725 20.4546 13.3318 19.8447 13.4502C19.2348 13.5686 18.6423 13.7467 18.0674 13.9834C17.4925 14.2201 16.9503 14.5067 16.4404 14.8428C15.9304 15.1789 15.45 15.5644 15 16V15.0908C15 14.5037 15.0802 13.9401 15.2402 13.4004C15.4002 12.8607 15.6251 12.3542 15.915 11.8809C16.205 11.4074 16.5548 10.9782 16.9648 10.5947C17.3748 10.2113 17.8273 9.8799 18.3223 9.60059C18.8173 9.32123 19.3527 9.10562 19.9277 8.9541C20.5025 8.80267 21.0999 8.72756 21.7197 8.72754V6L27 11Z" fill="#DB3131" />
    </svg>
  );
}

// ─── Status Pill ──────────────────────────────────────────────────────────────
function StatusPill({ value }: { value: string }) {
  if (value === 'Approved') {
    return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 12px', borderRadius: 999, border: '1px solid #008c55', background: '#d7f7e4', color: '#006b3c', fontSize: 12, fontWeight: 700 }}><span style={{ width: 5, height: 5, borderRadius: '50%', background: '#008c55' }} />Approved</span>;
  }
  if (value === 'Draft') {
    return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 12px', borderRadius: 999, border: '1px solid #d89000', background: '#fff4d6', color: '#9a6400', fontSize: 12, fontWeight: 700 }}><span style={{ width: 5, height: 5, borderRadius: '50%', background: '#d89000' }} />Draft</span>;
  }
  return <span style={{ fontSize: 12 }}>{value}</span>;
}

// ─── Column Panel ─────────────────────────────────────────────────────────────
function ColumnPanel({ anchorRect, visibleCols, onToggle, onClose }: {
  anchorRect: DOMRect;
  visibleCols: Set<ColKey>;
  onToggle: (key: ColKey, on: boolean) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function h(e: MouseEvent) { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); }
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [onClose]);

  return (
    <div ref={ref} onClick={e => e.stopPropagation()} style={{ position: 'fixed', top: anchorRect.bottom + 4, left: anchorRect.left, zIndex: 9999, background: '#fff', border: '1px solid #d1d5db', borderRadius: 6, boxShadow: '0 4px 18px rgba(0,0,0,0.15)', width: 240, padding: '10px 0' }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: '#111827', padding: '4px 16px 10px', borderBottom: '1px solid #e5e7eb', marginBottom: 4 }}>
        Modify Columns Display
      </div>
      <div style={{ maxHeight: 380, overflowY: 'auto' }}>
        {ALL_COLS.map(col => (
          <label key={col.key} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 16px', cursor: 'pointer', background: visibleCols.has(col.key) ? '#ddeeff' : 'transparent' }}>
            <input type="checkbox" checked={visibleCols.has(col.key)} onChange={e => onToggle(col.key, e.target.checked)} style={{ accentColor: '#0B5AA0', width: 15, height: 15, flexShrink: 0 }} />
            <span style={{ fontSize: 13, color: '#374151' }}>{col.label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

// ─── Filter Popup ─────────────────────────────────────────────────────────────
function FilterPopup({ anchorRect, colKey: _colKey, allValues, applied, onApply, onCancel, onClear }: {
  anchorRect: DOMRect;
  colKey: ColKey;
  allValues: string[];
  applied: AppliedFilters | undefined;
  onApply: (f: AppliedFilters) => void;
  onCancel: () => void;
  onClear: () => void;
}) {
  const [tab, setTab] = useState<'condition' | 'value'>(applied?.condition ? 'condition' : 'value');
  const [valSearch, setValSearch] = useState('');
  const [selected, setSelected] = useState<string[]>(applied?.value ?? allValues);
  const [cond1, setCond1] = useState(applied?.condition?.cond1 ?? '(not set)');
  const [val1,  setVal1]  = useState(applied?.condition?.val1 ?? '');
  const [logic, setLogic] = useState<'And' | 'Or'>(applied?.condition?.logic ?? 'And');
  const [cond2, setCond2] = useState(applied?.condition?.cond2 ?? '(not set)');
  const [val2,  setVal2]  = useState(applied?.condition?.val2 ?? '');

  const visible = allValues.filter(v => v.toLowerCase().includes(valSearch.toLowerCase()));
  const allChecked = visible.length > 0 && visible.every(v => selected.includes(v));
  function toggleAll() { allChecked ? setSelected(s => s.filter(v => !visible.includes(v))) : setSelected(s => [...new Set([...s, ...visible])]); }
  function toggle(v: string) { setSelected(s => s.includes(v) ? s.filter(x => x !== v) : [...s, v]); }

  const left = Math.min(anchorRect.left, window.innerWidth - 292);
  const top  = Math.min(anchorRect.bottom + 4, window.innerHeight - 480);

  const btnBase: React.CSSProperties = { flex: 1, padding: '7px 0', border: '1px solid #d1d5db', borderRadius: 4, fontSize: 12, cursor: 'pointer' };

  return (
    <div onClick={e => e.stopPropagation()} style={{ position: 'fixed', top, left, zIndex: 9999, background: '#fff', border: '1px solid #d1d5db', borderRadius: 6, boxShadow: '0 6px 20px rgba(0,0,0,0.15)', width: 282 }}>
      {/* Tabs */}
      <div style={{ display: 'flex', borderBottom: '1px solid #e5e7eb' }}>
        {(['condition', 'value'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} style={{ flex: 1, padding: '9px 0', fontSize: 12, fontWeight: tab === t ? 700 : 400, background: 'none', border: 'none', cursor: 'pointer', color: tab === t ? '#0B5AA0' : '#6b7280', borderBottom: tab === t ? '2px solid #0B5AA0' : '2px solid transparent' }}>
            {t === 'condition' ? 'Filter by Condition' : 'Filter by Value'}
          </button>
        ))}
      </div>

      {tab === 'value' ? (
        <>
          <div style={{ padding: '10px 10px 6px' }}>
            <input type="search" autoFocus value={valSearch} onChange={e => setValSearch(e.target.value)} placeholder="Search" style={{ width: '100%', padding: '6px 10px', fontSize: 12, border: '1px solid #d1d5db', borderRadius: 4, boxSizing: 'border-box', outline: 'none' }} />
          </div>
          <div style={{ padding: '0 6px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 8px', borderRadius: 4, cursor: 'pointer', background: '#e8f0fa', marginBottom: 2, fontSize: 13, fontWeight: 500 }}>
              <input type="checkbox" checked={allChecked} onChange={toggleAll} style={{ accentColor: '#0B5AA0', width: 14, height: 14 }} />
              Select All
            </label>
            <div style={{ maxHeight: 180, overflowY: 'auto' }}>
              {visible.map(v => (
                <label key={v} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 8px', borderRadius: 4, cursor: 'pointer', background: selected.includes(v) ? '#e8f0fa' : 'transparent', fontSize: 13, marginBottom: 1 }}>
                  <input type="checkbox" checked={selected.includes(v)} onChange={() => toggle(v)} style={{ accentColor: '#0B5AA0', width: 14, height: 14 }} />
                  {v}
                </label>
              ))}
              {visible.length === 0 && <div style={{ padding: '10px 8px', color: '#9ca3af', fontSize: 12 }}>No values</div>}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, padding: 10, borderTop: '1px solid #e5e7eb', marginTop: 6 }}>
            <button onClick={() => onApply({ value: selected })} style={{ ...btnBase, background: '#0B5AA0', color: '#fff', border: 'none', fontWeight: 700 }}>Apply</button>
            <button onClick={onCancel} style={{ ...btnBase, background: '#fff', color: '#374151' }}>Cancel</button>
            <button onClick={onClear}  style={{ ...btnBase, background: '#fff', color: '#374151' }}>Clear</button>
          </div>
        </>
      ) : (
        <>
          <div style={{ padding: '12px 12px 0' }}>
            <div style={{ fontSize: 12, color: '#374151', marginBottom: 8 }}>Show items where the value</div>
            <select value={cond1} onChange={e => setCond1(e.target.value)} style={{ width: '100%', padding: '7px 8px', fontSize: 12, border: '1px solid #d1d5db', borderRadius: 4, marginBottom: 6, outline: 'none' }}>
              {CONDITION_OPS.map(op => <option key={op} value={op}>{op}</option>)}
            </select>
            <input value={val1} onChange={e => setVal1(e.target.value)} style={{ width: '100%', padding: '7px 8px', fontSize: 12, border: '1px solid #d1d5db', borderRadius: 4, marginBottom: 10, outline: 'none', boxSizing: 'border-box' }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginBottom: 10 }}>
              {(['And', 'Or'] as const).map(opt => (
                <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
                  <input type="radio" checked={logic === opt} onChange={() => setLogic(opt)} style={{ accentColor: '#0B5AA0', width: 14, height: 14 }} />
                  {opt}
                </label>
              ))}
            </div>
            <select value={cond2} onChange={e => setCond2(e.target.value)} style={{ width: '100%', padding: '7px 8px', fontSize: 12, border: '1px solid #d1d5db', borderRadius: 4, marginBottom: 6, outline: 'none' }}>
              {CONDITION_OPS.map(op => <option key={op} value={op}>{op}</option>)}
            </select>
            <input value={val2} onChange={e => setVal2(e.target.value)} style={{ width: '100%', padding: '7px 8px', fontSize: 12, border: '1px solid #d1d5db', borderRadius: 4, marginBottom: 2, outline: 'none', boxSizing: 'border-box' }} />
          </div>
          <div style={{ display: 'flex', gap: 6, padding: 10, borderTop: '1px solid #e5e7eb', marginTop: 8 }}>
            <button onClick={() => onApply({ condition: { cond1, val1, logic, cond2, val2 } })} style={{ ...btnBase, background: '#0B5AA0', color: '#fff', border: 'none', fontWeight: 700 }}>Apply</button>
            <button onClick={onCancel} style={{ ...btnBase, background: '#fff', color: '#374151' }}>Cancel</button>
            <button onClick={onClear}  style={{ ...btnBase, background: '#fff', color: '#374151' }}>Clear</button>
          </div>
        </>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function PayeeListPage() {
  const [rows,          setRows]          = useState<PayeeRow[]>([]);
  const [kpi,           setKpi]           = useState<PayeeKpiDto | null>(null);
  const [loading,       setLoading]       = useState(true);
  const [search,        setSearch]        = useState('');
  const [page,          setPage]          = useState(1);
  const [pageSize,      setPageSize]      = useState(10);
  const [visibleCols,   setVisibleCols]   = useState<Set<ColKey>>(new Set(ALL_COLS.map(c => c.key)));
  const { order: colOrder, dragging: draggingCol, headerProps } = useColumnOrder<ColKey>(ALL_COLS.map(c => c.key));
  const [showColPanel,  setShowColPanel]  = useState(false);
  const [colPanelRect,  setColPanelRect]  = useState<DOMRect | null>(null);
  const [activeFilter,  setActiveFilter]  = useState<ColKey | null>(null);
  const [filterRect,    setFilterRect]    = useState<DOMRect | null>(null);
  const [columnFilters, setColumnFilters] = useSessionState<Record<string, AppliedFilters>>('grid-filters:payees', {});

  useEffect(() => {
    Promise.all([payeesApi.getList(), payeesApi.getKpi()])
      .then(([list, kpiData]) => { setRows(list); setKpi(kpiData); })
      .finally(() => setLoading(false));
  }, []);

  // Unique values per column for filter popup
  const colValues = useMemo(() => {
    const m: Record<string, string[]> = {};
    ALL_COLS.forEach(col => {
      m[col.key] = [...new Set(rows.map(r => getCellValue(r, col.key)))].sort();
    });
    return m;
  }, [rows]);

  const filteredRows = useMemo(() => {
    let r = rows;
    const q = search.trim().toLowerCase();
    if (q) r = r.filter(row => ALL_COLS.some(c => getCellValue(row, c.key).toLowerCase().includes(q)));
    Object.entries(columnFilters).forEach(([key, f]) => {
      const k = key as ColKey;
      if (f.value && f.value.length < (colValues[k]?.length ?? 0)) {
        r = r.filter(row => f.value!.includes(getCellValue(row, k)));
      }
      if (f.condition) {
        r = r.filter(row => matchesCond(getCellValue(row, k), f.condition!));
      }
    });
    return r;
  }, [search, columnFilters, colValues, rows]);

  const pageRows = filteredRows.slice((page - 1) * pageSize, page * pageSize);
  const visibleColDefs = colOrder.map(key => ALL_COLS.find(col => col.key === key)!).filter(col => visibleCols.has(col.key));

  function isFiltered(key: ColKey) {
    const f = columnFilters[key];
    if (!f) return false;
    if (f.value && f.value.length < (colValues[key]?.length ?? 0)) return true;
    if (f.condition && (f.condition.cond1 !== '(not set)' || f.condition.cond2 !== '(not set)')) return true;
    return false;
  }

  const TH: React.CSSProperties = {
    padding: '10px 12px', borderBottom: '2px solid #e5e7eb', borderRight: '1px solid #e5e7eb',
    textAlign: 'left', whiteSpace: 'nowrap', fontSize: 13, fontWeight: 600, color: '#374151', background: '#fff',
  };
  const TD: React.CSSProperties = {
    padding: '10px 12px', borderRight: '1px solid #edf1f5', fontSize: 13, color: '#111827',
  };

  if (loading) {
    return <div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>Loading...</div>;
  }

  return (
    <div
      style={{ padding: 16, background: '#fff', minHeight: '100%' }}
      onClick={() => { setActiveFilter(null); setShowColPanel(false); }}
    >
      <h1 style={{ fontSize: 20, fontWeight: 800, color: '#111827', marginBottom: 16 }}>Payee List</h1>

      {/* Stat Cards — 4 columns */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 14, marginBottom: 26 }}>
        {([
          { label: 'Total Payee',   value: String(kpi?.totalPayees ?? 0),                                                color: '#0B5AA0', icon: <PayeeStatIcon /> },
          { label: 'Total Policy',  value: String(kpi?.totalPolicies ?? 0),                                              color: '#01854C', icon: <PolicyStatIcon /> },
          { label: 'Total Claim',   value: String(kpi?.totalClaims ?? 0),                                                color: '#CB8000', icon: <ClaimStatIcon /> },
          { label: 'Total Amount',  value: (kpi?.totalAmount ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 }), color: '#DB3131', icon: <AmountStatIcon /> },
        ]).map(s => (
          <div key={s.label} style={{ minHeight: 80, background: 'linear-gradient(90deg, #fff8ff 0%, #f2ffff 100%)', borderRadius: 6, padding: '14px 16px', border: '1px solid #e4eaf0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 13, color: '#111827', marginBottom: 4, fontWeight: 500 }}>{s.label}</div>
              <div style={{ fontSize: s.label === 'Total Amount' ? 22 : 30, fontWeight: 800, color: s.color, lineHeight: 1 }}>{s.value}</div>
            </div>
            {s.icon}
          </div>
        ))}
      </div>

      {/* Search */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
        <div style={{ position: 'relative', width: 290 }}>
          <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#64748b', lineHeight: 1 }}><SearchIcon /></span>
          <input type="search"
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search by Keyword"
            style={{ paddingLeft: 36, fontSize: 13, width: 290, height: 34, border: '1px solid #aeb7c2', borderRadius: 3, outline: 'none', boxSizing: 'border-box' }}
          />
        </div>
      </div>

      {/* Table */}
      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 6 }}>
        <table style={{ width: '100%', minWidth: 1500, borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr>
              {/* ≡ col header — serial number in body rows */}
              <th
                style={{ ...TH, width: 48, textAlign: 'center', cursor: 'pointer', userSelect: 'none' }}
                onClick={e => {
                  e.stopPropagation();
                  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                  setColPanelRect(rect);
                  setShowColPanel(v => !v);
                }}
              >
                <span style={{ fontSize: 16, color: '#4b5563' }}>≡</span>
              </th>
              {/* Data columns */}
              {visibleColDefs.map(col => (
                <th {...headerProps(col.key)} key={col.key} style={{ ...TH, cursor: 'grab', opacity: draggingCol === col.key ? 0.55 : 1 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    {col.label}
                    <span
                      style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', lineHeight: 1 }}
                      onClick={e => {
                        e.stopPropagation();
                        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                        if (activeFilter === col.key) { setActiveFilter(null); }
                        else { setFilterRect(rect); setActiveFilter(col.key); }
                      }}
                    >
                      <FilterArrow active={isFiltered(col.key)} />
                    </span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={visibleColDefs.length + 1} style={{ padding: 60, textAlign: 'center', color: '#94a3b8', fontWeight: 600 }}>
                  {((search.trim() || Object.keys(columnFilters).length > 0) && rows.length > 0) ? <NoMatchFound /> : 'No Data Available'}
                </td>
              </tr>
            ) : pageRows.map((row, idx) => (
              <tr key={row.id} style={{ borderBottom: '1px solid #edf1f5' }}>
                {/* Serial (under ≡ header) */}
                <td style={{ ...TD, textAlign: 'center', color: '#64748b', width: 48 }}>
                  {(page - 1) * pageSize + idx + 1}
                </td>
                {/* Data cells */}
                {visibleColDefs.map(col => (
                  <td key={col.key} style={{ ...TD }}>
                    {col.key === 'payeeName' ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        {row.initials && (
                          <span className="grid-avatar" style={{ width: 26, height: 26, borderRadius: '50%', background: row.avatarColor, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, flexShrink: 0, letterSpacing: 0.3 }}>
                            {row.initials}
                          </span>
                        )}
                        <span style={{ color: row.payeeName === '-' ? '#94a3b8' : '#005da8', fontWeight: row.payeeName === '-' ? 400 : 600 }}>
                          {row.payeeName}
                        </span>
                      </span>
                    ) : col.key === 'status' ? (
                      <StatusPill value={row.status} />
                    ) : col.key === 'complianceCheck' ? (
                      <span style={{ color: row.complianceCheck === 'Pass' ? '#15803d' : '#94a3b8', fontWeight: row.complianceCheck === 'Pass' ? 600 : 400 }}>
                        {row.complianceCheck}
                      </span>
                    ) : col.key === 'claimId' ? (
                      <span style={{ color: '#005da8', fontWeight: 500 }}>{getCellValue(row, col.key)}</span>
                    ) : (
                      <span style={{ color: getCellValue(row, col.key) === '-' ? '#94a3b8' : '#111827' }}>
                        {getCellValue(row, col.key)}
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ marginTop: 12 }}>
        <PaginationBar
          page={page} pageSize={pageSize} total={filteredRows.length}
          onPageChange={setPage}
          onPageSizeChange={size => { setPageSize(size); setPage(1); }}
        />
      </div>

      {/* Column Panel */}
      {showColPanel && colPanelRect && (
        <ColumnPanel
          anchorRect={colPanelRect}
          visibleCols={visibleCols}
          onToggle={(key, on) => setVisibleCols(prev => { const n = new Set(prev); on ? n.add(key) : n.delete(key); return n; })}
          onClose={() => setShowColPanel(false)}
        />
      )}

      {/* Filter Popup */}
      {activeFilter && filterRect && (
        <FilterPopup
          anchorRect={filterRect}
          colKey={activeFilter}
          allValues={colValues[activeFilter] ?? []}
          applied={columnFilters[activeFilter]}
          onApply={f => { setColumnFilters(prev => ({ ...prev, [activeFilter]: f })); setActiveFilter(null); setPage(1); }}
          onCancel={() => setActiveFilter(null)}
          onClear={() => { setColumnFilters(prev => { const n = { ...prev }; delete n[activeFilter!]; return n; }); setActiveFilter(null); setPage(1); }}
        />
      )}
    </div>
  );
}
