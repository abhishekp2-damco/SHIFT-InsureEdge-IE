import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usersApi } from '../../api/users';
import type { UserListItem } from '../../types/User';
import StatCards from '../../components/StatCards/StatCards';
import PaginationBar from '../../components/PaginationBar';
import { useColumnOrder } from '../../hooks/useColumnOrder';
import {
  ColumnFilterPopup, applyColumnFilters, distinctValues, hasActiveFilters, type ColumnFilters,
} from '../../components/grid/ColumnFilter';
import { useSessionState } from '../../hooks/useSessionState';
import { formatPhoneView } from '../../utils/fieldValidation';
import { NoMatchFound } from '../../components/ui/SearchBits';

const PAGE_SIZE = 10;
// While a column filter is in use, every user is loaded so the filter covers all pages (QA UGM-05).
const ALL_ROWS_PAGE_SIZE = 10000;
type SortDir = 'asc' | 'desc';
type ColKey = 'userName' | 'userId' | 'groups' | 'contact' | 'email' | 'office' | 'address' | 'status';

interface ColDef { key: ColKey; label: string; locked?: boolean; width?: number; sortable?: boolean; }

const ALL_COLS: ColDef[] = [
  { key: 'userName', label: 'User Name',       locked: true,  width: 180, sortable: true },
  { key: 'userId',   label: 'User ID',          locked: false, width: 100, sortable: true },
  { key: 'groups',   label: 'Group(s)',          locked: false, width: 160 },
  { key: 'contact',  label: 'Contact Number',    locked: false, width: 130 },
  { key: 'email',    label: 'Email Id',          locked: false, width: 200 },
  { key: 'office',   label: 'Office Location',   locked: false, width: 160 },
  { key: 'address',  label: 'Address',           locked: false },
  { key: 'status',   label: 'Status',            locked: true,  width: 110, sortable: true },
];

function useOutsideClick(ref: React.RefObject<HTMLElement | null>, cb: () => void) {
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) cb();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [ref, cb]);
}

function getCellValue(u: UserListItem, key: ColKey): string {
  switch (key) {
    case 'userName': return [u.firstName, u.lastName].filter(Boolean).join(' ') || '';
    case 'userId':   return u.userCode ?? '';
    case 'groups':   return u.groups.map(g => g.groupName).join(', ');
    case 'contact':  return formatPhoneView(u.telephoneNumber);
    case 'email':    return u.email ?? '';
    case 'office':   return u.officeLocation ?? '';
    case 'address':  return [u.addressLine1, u.city].filter(Boolean).join(', ');
    case 'status':   return u.status ?? '';
    default:         return '';
  }
}

function SearchSmallIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;
}
function ColumnsIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M8 6h10M8 12h10M8 18h10" /><path d="M5 6h.01M5 12h.01M5 18h.01" /></svg>;
}
function FilterIcon({ active }: { active: boolean }) {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={active ? '#0B5AA0' : '#9ca3af'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16l-6 7v5l-4 2v-7L4 5z" /></svg>;
}
function EyeIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>;
}
function UploadIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v13" /><path d="m7 8 5-5 5 5" /><path d="M5 21h14" /></svg>;
}

// ─── Modify Columns Panel ──────────────────────────────────────────────────────
function ModifyColumnsPanel({
  visibleCols, onToggle, onClose, anchorRect,
}: {
  visibleCols: Set<ColKey>;
  onToggle: (key: ColKey) => void;
  onClose: () => void;
  anchorRect: DOMRect;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useOutsideClick(ref, onClose);
  return (
    <div ref={ref} style={{
      position: 'fixed',
      top: anchorRect.bottom + 4,
      left: anchorRect.left,
      zIndex: 9999,
      background: '#fff', border: '1px solid #d1d5db', borderRadius: 8,
      boxShadow: '0 8px 24px rgba(0,0,0,0.14)', width: 280,
    }}>
      <div style={{ padding: '12px 16px', borderBottom: '1px solid #e5e7eb', fontWeight: 700, fontSize: 14, color: '#111827' }}>
        Modify Columns Display
      </div>
      <div style={{ padding: '8px 0' }}>
        {ALL_COLS.map(col => {
          const checked = visibleCols.has(col.key);
          return (
            <label key={col.key} style={{
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '8px 16px', cursor: col.locked ? 'default' : 'pointer',
              background: checked ? '#eff6ff' : 'transparent',
              opacity: col.locked ? 0.7 : 1,
            }}>
              <input
                type="checkbox"
                checked={checked}
                disabled={col.locked}
                onChange={() => !col.locked && onToggle(col.key)}
                style={{ width: 15, height: 15, accentColor: '#0B5AA0' }}
              />
              <span style={{ fontSize: 13, color: '#374151' }}>{col.label}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

export default function UserManagementPage() {
  const navigate = useNavigate();
  const [allItems, setAllItems] = useState<UserListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [kpi, setKpi] = useState({ totalUsers: 0, active: 0, inactive: 0 });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('first_name');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [loading, setLoading] = useState(false);
  // UM-02: drag a header onto another to reorder columns.
  const { order: colOrder, dragging: draggingCol, headerProps } = useColumnOrder<ColKey>(ALL_COLS.map(c => c.key));
  const [visibleCols, setVisibleCols] = useState<Set<ColKey>>(
    new Set(ALL_COLS.map(c => c.key))
  );
  const [showModifyCols, setShowModifyCols] = useState(false);
  const [modifyColsRect, setModifyColsRect] = useState<DOMRect | null>(null);
  const modifyColsRef = useRef<HTMLButtonElement>(null);

  // Column filters (QA UGM-05). The server pages the list, so filtering only the current page
  // missed matches on other pages; while a filter is open or applied, load every row instead
  // and page the filtered result here.
  const [filters, setFilters] = useSessionState<ColumnFilters<ColKey>>('grid-filters:users', {});
  const [openFilterCol, setOpenFilterCol] = useState<ColKey | null>(null);
  const [filterAnchorRects, setFilterAnchorRects] = useState<Partial<Record<ColKey, DOMRect>>>({});
  const [everyRow, setEveryRow] = useState<UserListItem[] | null>(null);
  const filtering = hasActiveFilters(filters);
  const needAllRows = filtering || openFilterCol !== null;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await usersApi.list({ search, page, pageSize, sortBy, sortDir });
      setAllItems(res.items);
      setTotal(res.total);
      setKpi({ totalUsers: Number(res.totalUsers), active: Number(res.active), inactive: Number(res.inactive) });
    } finally { setLoading(false); }
  }, [search, page, pageSize, sortBy, sortDir]);

  useEffect(() => { load(); }, [load]);

  // Every row for filtering; reloaded when the search or sort changes.
  useEffect(() => { setEveryRow(null); }, [search, sortBy, sortDir]);
  useEffect(() => {
    if (!needAllRows || everyRow) return;
    let cancelled = false;
    usersApi.list({ search, page: 1, pageSize: ALL_ROWS_PAGE_SIZE, sortBy, sortDir })
      .then(res => { if (!cancelled) setEveryRow(res.items); })
      .catch(() => { if (!cancelled) setEveryRow([]); });
    return () => { cancelled = true; };
  }, [needAllRows, everyRow, search, sortBy, sortDir]);

  useEffect(() => {
    const t = setTimeout(() => { setSearch(searchInput); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  function handleSort(col: string) {
    if (sortBy === col) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortBy(col); setSortDir('asc'); }
    setPage(1);
  }

  const toggleCol = (key: ColKey) =>
    setVisibleCols(prev => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });

  const filteredAll = filtering ? applyColumnFilters(everyRow ?? [], filters, getCellValue) : [];
  const filtered = filtering ? filteredAll.slice((page - 1) * pageSize, page * pageSize) : allItems;
  const totalRows = filtering ? filteredAll.length : total;
  const tableLoading = filtering ? everyRow === null : loading;

  const setFilter = (key: ColKey, f: ColumnFilters<ColKey>[ColKey]) => {
    setFilters(prev => {
      const next = { ...prev };
      if (f) next[key] = f; else delete next[key];
      return next;
    });
    setPage(1);
  };

  const hasFilter = (key: ColKey) => !!filters[key];

  const renderedCols = colOrder.map(k => ALL_COLS.find(c => c.key === k)!).filter(c => visibleCols.has(c.key));

  const SortCaret = ({ col }: { col: string }) => {
    if (sortBy !== col) return null;
    return <span style={{ marginLeft: 4, fontSize: 10, color: '#0B5AA0' }}>{sortDir === 'asc' ? '^' : 'v'}</span>;
  };

  return (
    <div style={{ padding: 16, background: '#fff', border: '1px solid #e2e8f0', borderRadius: 6, minHeight: 'calc(100vh - 88px)', boxShadow: '0 1px 3px rgba(15,23,42,0.10)' }}>
      {/* Title */}
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ fontSize: 20, fontWeight: 700, color: '#111827' }}>User Management</h1>
      </div>

      {/* Stat cards */}
      <StatCards total={kpi.totalUsers} activeCount={kpi.active} inactiveCount={kpi.inactive} />

      {/* Toolbar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 22 }}>
        <div style={{ position: 'relative', width: 290 }}>
          <span style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: '#9ca3af', pointerEvents: 'none', lineHeight: 1 }}>
            <SearchSmallIcon />
          </span>
          <input type="search"
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            placeholder="Search by Keyword"
            style={{ paddingLeft: 36, fontSize: 13, width: 290, height: 34, borderRadius: 3, borderColor: '#aeb7c2' }}
          />
        </div>

        <div style={{ flex: 1 }} />

        <button className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, padding: '7px 14px' }}>
          <UploadIcon />
          Import Users
        </button>

        <button className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, padding: '7px 16px', whiteSpace: 'nowrap' }}
          onClick={() => navigate('/users/new')}>
          + Add User
        </button>
      </div>

      {/* Table */}
      <div style={{ background: '#fff' }}>
        <div style={{ overflowX: 'auto', overflowY: 'visible' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#fff' }}>
                {/* Modify columns icon */}
                <th style={{ width: 42, padding: '10px 10px', borderBottom: '2px solid #e5e7eb', borderRight: '1px solid #e5e7eb' }}>
                  <button
                    ref={modifyColsRef}
                    onClick={e => {
                      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                      setModifyColsRect(rect);
                      setShowModifyCols(o => !o);
                    }}
                    title="Modify Columns"
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#6b7280', lineHeight: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 4 }}
                  >
                    <ColumnsIcon />
                  </button>
                  {showModifyCols && modifyColsRect && (
                    <ModifyColumnsPanel
                      visibleCols={visibleCols}
                      onToggle={toggleCol}
                      onClose={() => setShowModifyCols(false)}
                      anchorRect={modifyColsRect}
                    />
                  )}
                </th>

                {/* Action */}
                <th style={{ width: 70, padding: '10px 12px', borderBottom: '2px solid #e5e7eb', borderRight: '1px solid #e5e7eb', fontWeight: 600, fontSize: 12, color: '#374151' }}>
                  Action
                </th>

                {/* Dynamic columns */}
                {renderedCols.map(col => (
                  <th
                    key={col.key}
                    {...headerProps(col.key)}
                    style={{
                      padding: '10px 12px', borderBottom: '2px solid #e5e7eb', borderRight: '1px solid #e5e7eb',
                      fontWeight: 600, fontSize: 12, color: '#374151', whiteSpace: 'nowrap',
                      width: col.width, cursor: col.sortable ? 'pointer' : 'grab',
                      userSelect: 'none', opacity: draggingCol === col.key ? 0.5 : 1,
                    }}
                    onClick={() => {
                      if (col.key === 'userName') handleSort('first_name');
                      else if (col.key === 'userId') handleSort('user_code');
                      else if (col.key === 'status') handleSort('status');
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                      {col.label}
                      {col.sortable && <SortCaret col={col.key === 'userName' ? 'first_name' : col.key === 'userId' ? 'user_code' : 'status'} />}
                      {/* Filter icon */}
                      <span
                        onClick={e => {
                          e.stopPropagation();
                          if (openFilterCol === col.key) {
                            setOpenFilterCol(null);
                          } else {
                            const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                            setFilterAnchorRects(p => ({ ...p, [col.key]: rect }));
                            setOpenFilterCol(col.key);
                          }
                        }}
                        style={{
                          marginLeft: 4, cursor: 'pointer',
                          color: hasFilter(col.key) ? '#0B5AA0' : '#9ca3af',
                          display: 'inline-flex', alignItems: 'center',
                        }}
                        title="Filter"
                      >
                        <FilterIcon active={hasFilter(col.key)} />
                      </span>
                    </span>
                    {/* Filter popup — fixed positioning so it escapes table overflow */}
                    {openFilterCol === col.key && filterAnchorRects[col.key] && (
                      <ColumnFilterPopup
                        title={col.label}
                        values={distinctValues(everyRow ?? [], u => getCellValue(u, col.key))}
                        loading={everyRow === null}
                        current={filters[col.key]}
                        onApply={f => setFilter(col.key, f)}
                        onClose={() => setOpenFilterCol(null)}
                        anchorRect={filterAnchorRects[col.key]!}
                      />
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tableLoading ? (
                <tr><td colSpan={2 + renderedCols.length} style={{ padding: 48, textAlign: 'center' }}>
                  <span className="spinner" />
                </td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={2 + renderedCols.length} style={{ padding: 48, textAlign: 'center', color: '#9ca3af' }}>
                  {((search.trim() || filtering) && kpi.totalUsers > 0) ? <NoMatchFound /> : 'No Data Available'}
                </td></tr>
              ) : filtered.map((u, idx) => {
                const fullName = [u.firstName, u.lastName].filter(Boolean).join(' ') || '—';
                const phone = formatPhoneView(u.telephoneNumber) || '—';
                const groupStr = u.groups.map(g => g.groupName).join(', ') || '—';
                const addr = [u.addressLine1, u.city].filter(Boolean).join(', ') || '—';
                const isActive = (u.status || '').toLowerCase() !== 'inactive';
                return (
                  <tr
                    key={u.id}
                    style={{
                      borderBottom: '1px solid #f3f4f6',
                      background: idx % 2 === 1 ? '#fafafa' : '#fff',
                    }}
                  >
                    {/* Row # in first column */}
                    <td style={{ padding: '10px 8px', textAlign: 'center', color: '#0B5AA0', fontSize: 12, fontWeight: 600, borderRight: '1px solid #f3f4f6' }}>
                      {(page - 1) * pageSize + idx + 1}
                    </td>
                    {/* Action */}
                    <td style={{ padding: '10px 12px', textAlign: 'center', borderRight: '1px solid #f3f4f6' }}>
                      <button
                        onClick={() => navigate(`/users/${u.id}/view`)}
                        title="View"
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280', padding: 4 }}
                      >
                        <EyeIcon />
                      </button>
                    </td>
                    {/* Dynamic cells */}
                    {renderedCols.map(col => (
                      <td key={col.key} style={{ padding: '10px 12px', borderRight: '1px solid #f3f4f6', maxWidth: col.key === 'address' ? 200 : undefined }}>
                        {col.key === 'userName' ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <span className="grid-avatar" style={{
                              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                              width: 24, height: 24, borderRadius: '50%', background: '#dbeafe',
                              color: '#1d4ed8', fontSize: 10, fontWeight: 700, flexShrink: 0,
                            }}>
                              {fullName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'U'}
                            </span>
                            <button
                              onClick={() => navigate(`/users/${u.id}/view`)}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: '#0B5AA0', fontWeight: 500, fontSize: 13, textAlign: 'left' }}
                            >
                              {fullName}
                            </button>
                          </span>
                        ) : col.key === 'userId' ? (
                          <span style={{ color: '#374151', fontWeight: 600 }}>{u.userCode ?? '—'}</span>
                        ) : col.key === 'groups' ? (
                          <span style={{ color: '#374151', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 160 }}>{groupStr}</span>
                        ) : col.key === 'contact' ? (
                          <span style={{ color: '#374151', whiteSpace: 'nowrap' }}>{phone}</span>
                        ) : col.key === 'email' ? (
                          <span style={{ color: '#374151', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 200 }}>{u.email ?? '—'}</span>
                        ) : col.key === 'office' ? (
                          <span style={{ color: '#374151' }}>{u.officeLocation ?? '—'}</span>
                        ) : col.key === 'address' ? (
                          <span style={{ color: '#6b7280', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 200 }}>{addr}</span>
                        ) : col.key === 'status' ? (
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                            minWidth: 80, height: 24, padding: '0 12px', borderRadius: 999,
                            border: `1px solid ${isActive ? '#008c55' : '#d82929'}`,
                            background: isActive ? '#d7f7e4' : '#ffe9e9',
                            color: isActive ? '#006b3c' : '#b91c1c',
                            fontSize: 12, fontWeight: 700,
                          }}>
                            <span style={{ width: 5, height: 5, borderRadius: '50%', background: isActive ? '#008c55' : '#d82929' }} />
                            {u.status || 'Active'}
                          </span>
                        ) : null}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <PaginationBar
          page={page}
          pageSize={pageSize}
          total={totalRows}
          onPageChange={setPage}
          onPageSizeChange={size => { setPageSize(size); setPage(1); }}
        />
      </div>
    </div>
  );
}
