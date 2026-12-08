import { useEffect, useRef, useState } from 'react';
import './DatePicker.css';

const MONTHS_LONG = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAY_NAMES = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

function buildGrid(year: number, month: number) {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const previousDays = new Date(year, month, 0).getDate();
  const cells: { d: number; m: number; y: number }[] = [];
  for (let index = firstDay - 1; index >= 0; index -= 1) {
    const previousMonth = month === 0 ? 11 : month - 1;
    cells.push({ d: previousDays - index, m: previousMonth, y: month === 0 ? year - 1 : year });
  }
  for (let day = 1; day <= daysInMonth; day += 1) cells.push({ d: day, m: month, y: year });
  const nextMonth = month === 11 ? 0 : month + 1;
  const nextYear = month === 11 ? year + 1 : year;
  let nextDay = 1;
  while (cells.length < 42) cells.push({ d: nextDay++, m: nextMonth, y: nextYear });
  return cells;
}

function CalendarIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="17" rx="1" />
      <path d="M16 2v4M8 2v4M3 9h18M7 13h2M11 13h2M15 13h2M7 17h2M11 17h2M15 17h2" />
    </svg>
  );
}

export default function DatePicker({ value, onChange, hasError, disabled, mode = 'date', placeholder, large }: {
  value: string; onChange: (value: string) => void; hasError?: boolean; disabled?: boolean;
  mode?: 'date' | 'year'; placeholder?: string;
  /** Larger calendar popup (View User page, as in legacy). */
  large?: boolean;
}) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(currentYear);
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [rect, setRect] = useState<DOMRect | null>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function close(event: MouseEvent) {
      if (popupRef.current && !popupRef.current.contains(event.target as Node)
          && anchorRef.current && !anchorRef.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  function parseDate(): { d: number; m: number; y: number } | null {
    if (!value) return null;
    const [month, day, year] = value.split('-').map(Number);
    if (!month || !day || !year || year < 1900) return null;
    return { d: day, m: month - 1, y: year };
  }

  function toggle() {
    if (!open && anchorRef.current) {
      setRect(anchorRef.current.getBoundingClientRect());
      if (mode === 'year') {
        setViewYear(/^\d{4}$/.test(value) ? Number(value) : currentYear);
      } else {
        const parsed = parseDate();
        setViewYear(parsed?.y ?? currentYear);
        setViewMonth(parsed?.m ?? now.getMonth());
      }
    }
    setOpen(show => !show);
  }

  function selectDate(day: number, month: number, year: number) {
    onChange(`${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}-${year}`);
    setOpen(false);
  }

  function previousMonth() {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(year => year - 1); }
    else setViewMonth(month => month - 1);
  }
  function nextMonth() {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(year => year + 1); }
    else setViewMonth(month => month + 1);
  }

  const selected = parseDate();
  const cells = buildGrid(viewYear, viewMonth);
  const firstVisibleYear = Math.floor(viewYear / 12) * 12;
  const years = Array.from({ length: 12 }, (_, index) => firstVisibleYear + index);
  const viewportWidth = typeof window === 'undefined' ? 1024 : window.innerWidth;
  const viewportHeight = typeof window === 'undefined' ? 768 : window.innerHeight;
  const popupHeight = mode === 'year' ? 190 : large ? 360 : 267;
  const popupWidth = mode === 'year' ? 290 : large ? 312 : 240;
  const popupLeft = rect ? Math.max(4, Math.min(rect.left, viewportWidth - popupWidth - 4)) : 0;
  const popupTop = rect ? (rect.bottom + popupHeight > viewportHeight ? rect.top - popupHeight : rect.bottom) : 0;

  return (
      <div ref={anchorRef} className={mode === 'date' ? 'shared-date-picker' : undefined} style={{ position: mode === 'year' ? 'relative' : undefined }}>
        <div className={mode === 'year' ? 'ap-modal__datewrap' : `shared-date-picker__control${open ? ' shared-date-picker__control--open' : ''}${hasError ? ' shared-date-picker__control--error' : ''}${disabled ? ' shared-date-picker__control--disabled' : ''}`}
          style={mode === 'year' ? undefined : { display: 'flex', alignItems: 'center', height: 34, border: `1px solid ${hasError ? '#c62828' : '#aeb7c2'}`, borderRadius: 3, background: hasError ? '#fff5f5' : '#f6f8fb', overflow: 'hidden' }}>
          <input type="text" value={value} disabled={disabled} inputMode={mode === 'year' ? 'numeric' : undefined}
            maxLength={mode === 'year' ? 4 : 10}
            onChange={event => onChange(mode === 'year' ? event.target.value.replace(/\D/g, '').slice(0, 4) : event.target.value)}
            placeholder={placeholder ?? (mode === 'year' ? '####' : 'MM-DD-YYYY')}
            aria-label={mode === 'year' ? 'Year Business Started' : undefined}
            className={mode === 'year' ? `ap-modal__inp ap-modal__inp--date client-year-picker__input${hasError ? ' ap-modal__inp--err' : ''}` : 'shared-date-picker__input'}
            style={mode === 'year' ? undefined : { flex: 1, minWidth: 0, border: 'none', background: 'transparent', outline: 'none', fontSize: 13, padding: '0 10px', height: '100%' }} />
          <button type="button" onClick={toggle} disabled={disabled} aria-label={mode === 'year' ? 'Choose year' : 'Choose date'}
            aria-haspopup="dialog" aria-expanded={open}
            className={mode === 'year' ? 'ap-modal__cal-btn client-year-picker__cal-btn' : 'shared-date-picker__button'}
            style={mode === 'year' ? undefined : { height: 34, width: 36, border: 'none', borderLeft: '1px solid #e5e7eb', background: 'transparent', cursor: disabled ? 'default' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <CalendarIcon />
          </button>
        </div>

      {open && rect && (
        <div ref={popupRef} role="dialog" aria-label={mode === 'year' ? 'Choose Year' : 'Choose Date'}
          className={mode === 'year' ? 'ap-cal client-year-picker__popup' : large ? 'shared-date-picker__popup shared-date-picker__popup--large' : 'shared-date-picker__popup'}
          style={mode === 'year' ? undefined : { position: 'fixed', top: popupTop, left: popupLeft, zIndex: 9999, background: '#fff', border: '1px solid #d1d5db', borderRadius: large ? 4 : 8, boxShadow: '0 8px 24px rgba(0,0,0,0.15)', width: large ? 312 : 282, padding: large ? 14 : 14 }}>
          {mode === 'year' ? (
            <>
              <div className="client-year-picker__header">
                <button type="button" className="client-year-picker__nav" aria-label="Previous years" onClick={() => setViewYear(Math.max(1600, firstVisibleYear - 12))}>‹</button>
                <strong>{viewYear}</strong>
                <button type="button" aria-label="Next years" disabled={firstVisibleYear + 12 > currentYear}
                  className="client-year-picker__nav" onClick={() => setViewYear(firstVisibleYear + 12)}>›</button>
              </div>
              <div className="client-year-picker__grid">
                {years.map(year => {
                  const isSelected = String(year) === value;
                  return (
                    <button type="button" key={year} disabled={year < 1600 || year > currentYear} aria-pressed={isSelected}
                      onClick={() => { onChange(String(year)); setOpen(false); }}
                      className={`client-year-picker__year${isSelected ? ' client-year-picker__year--selected' : ''}`}>
                      {year}
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <div style={{ fontWeight: large ? 600 : 700, fontSize: large ? 16 : 15, padding: large ? '0 6px' : 0 }}><span style={{ color: large ? '#0B5AA0' : '#111827' }}>{viewYear}</span>{' '}<span style={{ color: large ? '#0B5AA0' : '#1e40af', marginLeft: large ? 18 : 0 }}>{MONTHS_LONG[viewMonth]}</span></div>
                <div style={{ display: 'flex', gap: large ? 12 : 4, paddingRight: large ? 6 : 0 }}>
                  <button type="button" aria-label="Previous month" onClick={previousMonth} style={large ? { width: 28, height: 28, border: 0, background: 'transparent', cursor: 'pointer', fontSize: 26, lineHeight: 1, color: '#0B5AA0' } : { width: 28, height: 28, border: '1px solid #e5e7eb', borderRadius: 4, background: '#fff', cursor: 'pointer', fontSize: 16 }}>‹</button>
                  {(!large || viewYear < currentYear || (viewYear === currentYear && viewMonth < now.getMonth())) && <button type="button" aria-label="Next month" onClick={nextMonth} style={large ? { width: 28, height: 28, border: 0, background: 'transparent', cursor: 'pointer', fontSize: 26, lineHeight: 1, color: '#0B5AA0' } : { width: 28, height: 28, border: '1px solid #e5e7eb', borderRadius: 4, background: '#fff', cursor: 'pointer', fontSize: 16 }}>›</button>}
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', marginBottom: large ? 6 : 4, marginTop: large ? 10 : 0 }}>
                {DAY_NAMES.map(name => <div key={name} style={{ textAlign: 'center', fontSize: large ? 13 : 11, fontWeight: large ? 400 : 600, color: large ? '#4b5563' : '#6b7280', padding: '3px 0' }}>{name}</div>)}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: large ? 2 : 1 }}>
                {cells.map((cell, index) => {
                  const inCurrentMonth = cell.m === viewMonth;
                  const isToday = cell.d === now.getDate() && cell.m === now.getMonth() && cell.y === currentYear;
                  const isSelected = Boolean(selected && cell.d === selected.d && cell.m === selected.m && cell.y === selected.y);
                  const isFuture = large && new Date(cell.y, cell.m, cell.d) > new Date(currentYear, now.getMonth(), now.getDate());
                  return (
                    <button key={`${cell.y}-${cell.m}-${cell.d}-${index}`} type="button" disabled={isFuture} onClick={() => selectDate(cell.d, cell.m, cell.y)}
                      style={{ width: large ? 38 : '100%', height: large ? 38 : undefined, justifySelf: 'center', aspectRatio: large ? undefined : '1', padding: 0, border: large && isToday && !isSelected ? '1px solid #374151' : 'none', borderRadius: '50%', cursor: isFuture ? 'default' : 'pointer', fontSize: large ? 14 : 12, fontWeight: isToday && !large ? 700 : 400, color: isSelected ? '#fff' : isFuture ? '#c4c8ce' : inCurrentMonth ? '#111827' : '#c4c8ce', background: isSelected ? '#0B5AA0' : 'transparent', outline: isToday && !isSelected && !large ? '2px solid #374151' : 'none', outlineOffset: -2 }}>
                      {cell.d}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
