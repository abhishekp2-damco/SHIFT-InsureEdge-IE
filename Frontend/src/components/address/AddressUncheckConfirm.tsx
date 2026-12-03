import { ADDRESS_UNCHECK_MSG } from '../../utils/fieldValidation';

// QA UM-13 / D1-02: confirmation before "Enter Address Manually" is unchecked.
// Legacy look: warning triangle, plain message, divider, then Cancel (outline) / Continue (solid blue).
export function AddressUncheckConfirm({ onCancel, onContinue }: { onCancel: () => void; onContinue: () => void }) {
  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="address-uncheck-msg" onClick={e => e.stopPropagation()}
        style={{ width: 'min(340px, calc(100vw - 32px))', background: '#fff', borderRadius: 6, boxShadow: '0 12px 35px rgba(15, 23, 42, 0.28)', overflow: 'hidden' }}>
        <div style={{ textAlign: 'center', padding: '16px 22px 14px' }}>
          <svg width="28" height="25" viewBox="0 0 24 22" aria-hidden="true" style={{ display: 'block', margin: '0 auto 10px' }}>
            <path d="M12 1.5 23 20.5H1z" fill="#111827" />
            <path d="M12 8.2v6.2" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            <circle cx="12" cy="17.2" r="1.15" fill="#fff" />
          </svg>
          <div id="address-uncheck-msg" style={{ fontSize: 14, lineHeight: 1.55, color: '#252a31' }}>
            {ADDRESS_UNCHECK_MSG}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 16, padding: '10px 16px', borderTop: '1px solid #e5e7eb' }}>
          <button type="button" autoFocus onClick={onCancel}
            style={{ flex: 1, height: 36, borderRadius: 3, border: '1px solid #d9dde4', background: '#fff', color: '#0B5AA0', fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>Cancel</button>
          <button type="button" onClick={onContinue}
            style={{ flex: 1, height: 36, borderRadius: 3, border: 0, background: '#0B5AA0', color: '#fff', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>Continue</button>
        </div>
      </div>
    </div>
  );
}
