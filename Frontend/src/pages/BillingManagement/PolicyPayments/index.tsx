import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { billingApi } from '../../../api/distribution';
import { showPagination } from '../../../utils/fieldValidation';
import { useSessionState } from '../../../hooks/useSessionState';
import {
  ColPanel, FilterPopup, FunnelIcon, RefreshIcon, evalOp,
  type AppliedFilters, type ColFilter, type SortState,
} from '../../../components/grid/GridHelpers';

// ── Types ──────────────────────────────────────────────────────────────────────

interface PolicyPaymentRow {
  id: number;
  transaction_id: number;
  policy_holder_name: string;
  policy_number: string;
  quote_number: string;
  transaction_type: string;
  product: string;
  mortgagee: string;
  effective_date: string | null;
  expiration_date: string | null;
  payment_plan: string;
  due_date: string | null;
  total_premium: number;
  installment_amount_due: number;
  total_due: number;
}

type ColKey = Exclude<keyof PolicyPaymentRow, 'id' | 'transaction_id'>;

const COL_DEFS: { key: ColKey; label: string }[] = [
  { key: 'policy_holder_name',     label: 'Policy Holder Name'     },
  { key: 'policy_number',          label: 'Policy Number'          },
  { key: 'quote_number',           label: 'Quote Number'           },
  { key: 'transaction_type',       label: 'Transaction Type'       },
  { key: 'product',                label: 'Product'                },
  { key: 'mortgagee',              label: 'Mortgagee'              },
  { key: 'effective_date',         label: 'Effective Date'         },
  { key: 'expiration_date',        label: 'Expiration Date'        },
  { key: 'payment_plan',           label: 'Payment Plan'           },
  { key: 'due_date',               label: 'Due Date'               },
  { key: 'total_premium',          label: 'Total Premium'          },
  { key: 'installment_amount_due', label: 'Installment Amount Due' },
  { key: 'total_due',              label: 'Total Due'              },
];
const LABELS = Object.fromEntries(COL_DEFS.map(c => [c.key, c.label])) as Record<string, string>;
const DEFAULT_VIS = Object.fromEntries(COL_DEFS.map(c => [c.key, true])) as Record<ColKey, boolean>;
const PAGE_SIZE_OPTIONS = [10, 20, 50];

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtDate(v: string | null): string {
  if (!v) return '';
  const [y, m, d] = v.split('T')[0].split('-');
  return `${m}-${d}-${y}`;
}

function fmtNum(v: number | null | undefined): string {
  if (v === null || v === undefined) return '';
  return Number(v).toFixed(2);
}

const DATE_KEYS = new Set<string>(['effective_date', 'expiration_date', 'due_date']);
const MONEY_KEYS = new Set<string>(['total_premium', 'installment_amount_due', 'total_due']);

function colDisplay(row: PolicyPaymentRow, key: string): string {
  const v = (row as unknown as Record<string, unknown>)[key];
  if (DATE_KEYS.has(key))  return fmtDate(v as string | null);
  if (MONEY_KEYS.has(key)) return fmtNum(v as number);
  return String(v ?? '');
}

function EyeIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" /><circle cx="12" cy="12" r="2.8" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" />
    </svg>
  );
}

function ToggleCircle({ open }: { open: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <circle cx="12" cy="12" r="9.5" /><path d="M7.5 12h9" />{!open && <path d="M12 7.5v9" />}
    </svg>
  );
}

function ChevronSelect() {
  return (
    <svg className="bill-select-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function PolicyPaymentsPage({ onPolicyViewed }: { onPolicyViewed: () => void }) {
  const navigate = useNavigate();

  const [searchOpen,  setSearchOpen]  = useState(true);
  const [billType,    setBillType]    = useState('Mortgagee');
  const [mortgagee,   setMortgagee]   = useState('');
  const [loanNum,     setLoanNum]     = useState('');
  const [holderName,  setHolderName]  = useState('');
  const [policyNum,   setPolicyNum]   = useState('');
  const [address,     setAddress]     = useState('');

  const [allRows,  setAllRows]  = useState<PolicyPaymentRow[]>([]);
  const [loading,  setLoading]  = useState(false);

  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>(DEFAULT_VIS);
  const [colPanelOpen, setColPanelOpen] = useState(false);
  const [colPanelAnchor, setColPanelAnchor] = useState({ top: 0, left: 0 });
  const colBtnRef = useRef<HTMLButtonElement>(null);
  const [filterPopup, setFilterPopup] = useState<{ col: string; anchor: { top: number; left: number } } | null>(null);
  const [filters, setFilters] = useSessionState<AppliedFilters>('grid-filters:billing:policy-payments:v2', {});
  const [sort, setSort] = useState<SortState | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const fetchData = useCallback((q: Record<string, string>) => {
    setLoading(true);
    billingApi.searchPolicyPayments(q)
      .then(rows => { setAllRows(rows); setPage(1); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { fetchData({}); }, [fetchData]);
  useEffect(() => { setPage(1); }, [filters, sort]);

  const filtered = useMemo(() => {
    let r = allRows;
    for (const [col, f] of Object.entries(filters)) {
      r = r.filter(row => {
        const cell = colDisplay(row, col);
        if (f.kind === 'value') return f.values.includes(cell);
        const p1 = evalOp(f.op1, cell, f.val1);
        const p2 = evalOp(f.op2, cell, f.val2);
        return f.logic === 'and' ? p1 && p2 : p1 || p2;
      });
    }
    return r;
  }, [allRows, filters]);

  const sorted = useMemo(() => {
    if (!sort) return filtered;
    return [...filtered].sort((a, b) => {
      const av = colDisplay(a, sort.col), bv = colDisplay(b, sort.col);
      return sort.dir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
    });
  }, [filtered, sort]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const pageRows   = sorted.slice((page - 1) * pageSize, page * pageSize);
  const displayCols = COL_DEFS.filter(c => visibleCols[c.key]);
  const activeFilters = Object.keys(filters).length;

  function handleSearch() {
    fetchData({
      billType,
      mortgageeName:       mortgagee,
      loanNumber:          loanNum,
      policyholderName:    holderName,
      policyNumber:        policyNum,
      policyholderAddress: address,
    });
  }

  function handleReset() {
    setBillType('Mortgagee');
    setMortgagee(''); setLoanNum('');
    setHolderName(''); setPolicyNum(''); setAddress('');
    fetchData({});
  }

  function handleViewPolicy(row: PolicyPaymentRow) {
    billingApi.logPolicyView(row.id).catch(() => {});
    onPolicyViewed();
    navigate(`/billing/make-payment/${row.transaction_id}`);
  }

  function handleSort(col: string) {
    setSort(s => s?.col === col && s.dir === 'asc' ? { col, dir: 'desc' } : { col, dir: 'asc' });
  }
  function openFilter(col: string, e: React.MouseEvent) {
    e.stopPropagation();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setFilterPopup(p => p?.col === col ? null : { col, anchor: { top: rect.bottom + 4, left: rect.left } });
  }
  function applyFilter(col: string, f: ColFilter | null) {
    setFilters(prev => { const n = { ...prev }; if (f == null) delete n[col]; else n[col] = f; return n; });
  }
  function getOptions(col: string) {
    return [...new Set(allRows.map(r => colDisplay(r, col)))].sort();
  }
  function onEnter(e: React.KeyboardEvent) { if (e.key === 'Enter') handleSearch(); }

  function renderPages() {
    const nums: number[] = [];
    for (let i = Math.max(1, page - 2); i <= Math.min(totalPages, page + 2); i++) nums.push(i);
    return nums.map(n => <button key={n} className={`page-btn${n === page ? ' active' : ''}`} onClick={() => setPage(n)}>{n}</button>);
  }

  return (
    <div className="page-content billing-page">
      <div className="page-title">Policy Payments</div>

      {/* Quick Search */}
      <div className="bill-search-card">
        <div className="bill-search-head">
          <span className="bill-search-title">Quick Search</span>
          <button type="button" className="bill-search-toggle" aria-label={searchOpen ? 'Collapse Quick Search' : 'Expand Quick Search'}
            aria-expanded={searchOpen} onClick={() => setSearchOpen(o => !o)}>
            <ToggleCircle open={searchOpen} />
          </button>
        </div>

        {searchOpen && (
          <div className="bill-search-body">
            <div className="bill-row bill-row-1">
              <div className="bill-field">
                <label>Bill Type</label>
                <div className="bill-select">
                  <select value={billType} onChange={e => setBillType(e.target.value)}>
                    <option value="Mortgagee">Mortgagee</option>
                  </select>
                  <ChevronSelect />
                </div>
              </div>
              <div className="bill-field">
                <label>Mortgagee Name</label>
                <input value={mortgagee} onChange={e => setMortgagee(e.target.value)} onKeyDown={onEnter} />
              </div>
              <div className="bill-field">
                <label>Loan Number</label>
                <input value={loanNum} onChange={e => setLoanNum(e.target.value)} onKeyDown={onEnter} />
              </div>
            </div>
            <div className="bill-row bill-row-2">
              <div className="bill-field">
                <label>Policyholder Name</label>
                <input value={holderName} onChange={e => setHolderName(e.target.value)} onKeyDown={onEnter} />
              </div>
              <div className="bill-field">
                <label>Policy Number</label>
                <input value={policyNum} onChange={e => setPolicyNum(e.target.value)} onKeyDown={onEnter} />
              </div>
              <div className="bill-field">
                <label>Policyholder Address</label>
                <input value={address} onChange={e => setAddress(e.target.value)} onKeyDown={onEnter} />
              </div>
            </div>
            <div className="bill-actions">
              <button type="button" className="bill-btn" onClick={handleReset}>Reset</button>
              <button type="button" className="bill-btn" onClick={handleSearch}><SearchIcon /> Search</button>
            </div>
          </div>
        )}
      </div>

      {/* Grid */}
      <div className="register-card bill-grid-card">
        {activeFilters > 0 && (
          <div className="applied-filters-bar">
            <span className="applied-filters-label">Applied Filter(s):</span>
            <div className="applied-filter-chips">
              {Object.entries(filters).map(([col, f]) => (
                <span key={col} className="applied-filter-chip">
                  {LABELS[col] ?? col} {f.kind === 'value' ? `(${f.values.length})` : '(cond)'}
                  <button onClick={() => applyFilter(col, null)}>×</button>
                </span>
              ))}
            </div>
            <button className="clear-all-filters-btn" onClick={() => setFilters({})}><RefreshIcon /> Clear All</button>
          </div>
        )}

        <div className="bill-table-wrap">
          <table className="data-table bill-table">
            <thead>
              <tr>
                <th className="bill-col-num">
                  <button
                    ref={colBtnRef}
                    className={`col-panel-trigger${colPanelOpen ? ' col-panel-open' : ''}`}
                    onMouseDown={e => {
                      e.stopPropagation(); e.preventDefault();
                      if (!colPanelOpen && colBtnRef.current) {
                        const r = colBtnRef.current.getBoundingClientRect();
                        setColPanelAnchor({ top: r.bottom + 4, left: r.left });
                      }
                      setColPanelOpen(p => !p);
                    }}
                  >&#9776;</button>
                </th>
                <th className="bill-col-action"><div className="th-inner"><span className="th-label">Action</span></div></th>
                {displayCols.map(col => {
                  const has = !!filters[col.key];
                  const isSort = sort?.col === col.key;
                  return (
                    <th key={col.key} className={has ? 'th-filtered' : ''}>
                      <div className="th-inner">
                        <span className="th-label" style={{ cursor: 'pointer' }} onClick={() => handleSort(col.key)}>
                          {col.label}{isSort && <span className="sort-arrow">{sort!.dir === 'asc' ? ' ↑' : ' ↓'}</span>}
                        </span>
                        <button className={`col-filter-icon${has ? ' filter-on' : ''}${filterPopup?.col === col.key ? ' filter-open' : ''}`} onClick={e => openFilter(col.key, e)}>
                          <FunnelIcon />
                        </button>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={displayCols.length + 2} className="no-data">Loading…</td></tr>}
              {!loading && pageRows.length === 0 && (
                <tr><td colSpan={displayCols.length + 2} className="no-data">{activeFilters > 0 && allRows.length > 0 ? 'No match found !' : 'No Data Available'}</td></tr>
              )}
              {!loading && pageRows.map((row, i) => (
                <tr key={row.id} className="data-row" onClick={() => handleViewPolicy(row)}>
                  <td className="row-num">{(page - 1) * pageSize + i + 1}</td>
                  <td><div className="action-cell"><button className="action-btn" title="View" onClick={e => { e.stopPropagation(); handleViewPolicy(row); }}><EyeIcon /></button></div></td>
                  {displayCols.map(col => (
                    <td key={col.key} className={MONEY_KEYS.has(col.key) ? 'bill-num' : ''}>
                      {colDisplay(row, col.key)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!loading && showPagination(sorted.length) && (
          <div className="table-footer">
            <span>
              Showing&nbsp;
              <select className="page-size-select" value={pageSize} onChange={e => { setPageSize(Number(e.target.value)); setPage(1); }}>
                {PAGE_SIZE_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              &nbsp;records · {sorted.length.toLocaleString()} results
            </span>
            <div className="pagination">
              <button className="page-btn" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>&#8249;</button>
              {renderPages()}
              <button className="page-btn" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>&#8250;</button>
            </div>
          </div>
        )}
      </div>

      {filterPopup && (
        <FilterPopup
          colKey={filterPopup.col}
          colLabel={LABELS[filterPopup.col] ?? filterPopup.col}
          options={getOptions(filterPopup.col)}
          current={filters[filterPopup.col] ?? null}
          anchor={filterPopup.anchor}
          onApply={f => applyFilter(filterPopup.col, f)}
          onClose={() => setFilterPopup(null)}
        />
      )}

      {colPanelOpen && (
        <ColPanel
          colDefs={COL_DEFS}
          visibleCols={visibleCols}
          onToggle={key => setVisibleCols(v => ({ ...v, [key]: !v[key as ColKey] }))}
          onClose={() => setColPanelOpen(false)}
          anchor={colPanelAnchor}
          anchorEl={colBtnRef.current}
        />
      )}
    </div>
  );
}
