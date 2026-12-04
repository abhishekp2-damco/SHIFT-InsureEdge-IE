// Shared pieces for search fields (SOTP-143): the legacy "Clear ⓧ" control and the "No match found !" panel.

/** Blue "Clear ⓧ" control shown at the right edge of a search input once it has text. Place inside a position:relative wrapper. */
export function SearchClear({ value, onClear }: { value: string; onClear: () => void }) {
  if (!value) return null;
  return (
    <button type="button" aria-label="Clear search" onClick={onClear}
      style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', display: 'inline-flex', alignItems: 'center', gap: 6, border: 0, background: 'transparent', padding: 0, cursor: 'pointer', color: '#0B5AA0', fontSize: 13, lineHeight: 1 }}>
      <span>Clear</span>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="8" fill="#0B5AA0" />
        <path d="M5.2 5.2l5.6 5.6M10.8 5.2l-5.6 5.6" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </button>
  );
}

/** Bold "No match found !" with the legacy helper line. */
export function NoMatchFound() {
  return (
    <div role="status" style={{ textAlign: 'center', padding: '28px 12px', color: '#111827' }}>
      <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>No match found !</div>
      <div style={{ fontSize: 14 }}>Try adjusting your parameters to view updated results.</div>
    </div>
  );
}
