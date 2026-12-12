import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { billingApi } from '../../../api/distribution';

// ── Types ─────────────────────────────────────────────────────────────────────

interface PaymentHeader {
  policy_id:             number;
  policy_number:         string;
  insured_name:          string;
  mortgagee:             string;
  total_premium:         number;
  total_installment_due: number;
  gateway_status?:        string | null;
  gateway_reference_id?:  string | null;
  is_paid?:               boolean;
}

interface PaymentTransaction {
  id:                number;
  transaction_type:  string;
  product:           string;
  effective_date:    string | null;
  expiration_date:   string | null;
  due_date:          string | null;
  total_premium_usd: number;
  due_usd:           number;
  total_due_usd:     number;
  amount_usd:        number;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtDate(v: string | null | undefined): string {
  if (!v) return '—';
  const part = String(v).split('T')[0];
  const [y, m, d] = part.split('-');
  return `${m}-${d}-${y}`;
}

function fmtUSD(v: number | null | undefined): string {
  if (v === null || v === undefined) return '—';
  return `USD ${Number(v).toFixed(2)}`;
}

function fmtNum(v: number | null | undefined): string {
  if (v === null || v === undefined) return '—';
  return Number(v).toFixed(2);
}

function padTime(n: number) { return String(Math.max(0, n)).padStart(2, '0'); }

// ── Calendar Icon ─────────────────────────────────────────────────────────────

function CalendarIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <rect x="3" y="4.5" width="18" height="16" rx="1.5"/><path d="M3 9h18M8 4.5V3M16 4.5V3M7 12h2M11 12h2M15 12h2M7 15.5h2M11 15.5h2M15 15.5h2"/>
    </svg>
  );
}


// ── Legacy-style date picker (OutSystems look: year + blue month, circled today, future days disabled) ──
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const isoOf = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const shownOf = (iso: string) => { if (!iso) return ''; const [y, m, d] = iso.split('-'); return `${m}-${d}-${y}`; };
function parseShown(t: string): string | null {
  const m = t.trim().match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (!m) return null;
  const mo = Number(m[1]), da = Number(m[2]), y = Number(m[3]);
  const dt = new Date(y, mo - 1, da);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== da) return null;
  return isoOf(y, mo - 1, da);
}

function LegacyDatePicker({ value, onChange, invalid }: { value: string; onChange: (iso: string) => void; invalid?: boolean }) {
  const today = new Date();
  const todayIso = isoOf(today.getFullYear(), today.getMonth(), today.getDate());
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const [text, setText] = useState(shownOf(value));
  const base = value ? new Date(value + 'T00:00:00') : today;
  const [view, setView] = useState({ y: base.getFullYear(), m: base.getMonth() });
  useEffect(() => { setText(shownOf(value)); }, [value]);
  useEffect(() => {
    if (!open || !wrapRef.current) return;
    const r = wrapRef.current.getBoundingClientRect();
    const H = 392, W = 382;
    const top = r.bottom + 4 + H > window.innerHeight ? Math.max(8, r.top - 4 - H) : r.bottom + 4;
    setPos({ top, left: Math.max(8, Math.min(r.left, window.innerWidth - W - 8)) });
  }, [open]);

  const first = new Date(view.y, view.m, 1);
  const start = new Date(view.y, view.m, 1 - first.getDay());
  const cells = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  const canNext = view.y * 12 + view.m < today.getFullYear() * 12 + today.getMonth();
  const step = (n: number) => setView(v => { const t = new Date(v.y, v.m + n, 1); return { y: t.getFullYear(), m: t.getMonth() }; });
  const commit = (t: string) => {
    const iso = parseShown(t);
    if (iso && iso <= todayIso) onChange(iso); else { setText(shownOf(value)); }
  };

  return (
    <div className="mp-date" ref={wrapRef}>
      <input type="text" value={text} autoComplete="off" className={invalid ? 'mp-err' : ''}
        onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
        onChange={e => setText(e.target.value)}
        onBlur={e => commit(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') { commit(text); setOpen(false); } if (e.key === 'Escape') setOpen(false); }} />
      <button type="button" tabIndex={-1} aria-label="Pick date" onMouseDown={e => { e.preventDefault(); setOpen(o => !o); }}>
        <CalendarIcon />
      </button>
      {open && (
        <>
          <div className="mp-cal-backdrop" onMouseDown={() => setOpen(false)} />
          <div className="mp-cal" style={{ top: pos.top, left: pos.left }} onMouseDown={e => e.preventDefault()}>
            <div className="mp-cal-head">
              <span className="mp-cal-year">{view.y}</span>
              <span className="mp-cal-month">{MONTHS[view.m]}</span>
              <span className="mp-cal-nav">
                <button type="button" aria-label="Previous month" onClick={() => step(-1)}>&#8249;</button>
                {canNext && <button type="button" aria-label="Next month" onClick={() => step(1)}>&#8250;</button>}
              </span>
            </div>
            <div className="mp-cal-grid mp-cal-dow">
              {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => <span key={d}>{d}</span>)}
            </div>
            <div className="mp-cal-grid">
              {cells.map(d => {
                const iso = isoOf(d.getFullYear(), d.getMonth(), d.getDate());
                const other = d.getMonth() !== view.m;
                const future = iso > todayIso;
                const cls = ['mp-cal-day', other || future ? 'mp-cal-off' : '', iso === todayIso ? 'mp-cal-today' : '', iso === value ? 'mp-cal-sel' : ''].join(' ');
                return (
                  <button key={iso} type="button" className={cls} disabled={future}
                    onClick={() => { onChange(iso); setOpen(false); }}>{d.getDate()}</button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function MakePaymentPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [header,       setHeader]       = useState<PaymentHeader | null>(null);
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [loading,      setLoading]      = useState(true);

  const [paymentMode, setPaymentMode] = useState('');
  const [paymentDate, setPaymentDate] = useState('');
  const [refNumber,   setRefNumber]   = useState('');
  const [refAmount,   setRefAmount]   = useState('');

  const [fieldErrors,  setFieldErrors]  = useState<{ mode?: string; date?: string }>({});
  const [showMismatch, setShowMismatch] = useState(false);
  const [showSuccess,  setShowSuccess]  = useState(false);
  const [submitting,   setSubmitting]   = useState(false);
  const [gatewaySubmitting, setGatewaySubmitting] = useState(false);
  const [gatewayStatus, setGatewayStatus] = useState<string | null>(null);
  const [gatewayPaid, setGatewayPaid] = useState(false);
  const [apiError,     setApiError]     = useState<string | null>(null);
  const [countdown,    setCountdown]    = useState(8);

  const timerRef     = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    billingApi.getPaymentDetail(Number(id))
      .then((data: any) => {
        setHeader(data.header);
        setGatewayStatus(data.header?.gateway_status ?? null);
        setGatewayPaid(data.header?.is_paid === true);
        setTransactions(data.transactions ?? []);
        if (data.header?.total_installment_due != null) {
          setRefAmount(Number(data.header.total_installment_due).toFixed(2));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!id || new URLSearchParams(window.location.search).get('tranzpay') !== 'return') return;
    let attempts = 0;
    const check = async () => {
      attempts += 1;
      try {
        const result = await billingApi.getTranzpayStatus(Number(id));
        setGatewayStatus(result.status);
        setGatewayPaid(result.is_paid);
        if (result.is_paid || ['FAILED', 'DECLINED', 'CANCELLED', 'CREATE_FAILED'].includes(result.status.toUpperCase())) return;
      } catch { /* reconciliation continues on the server */ }
      if (attempts < 10) window.setTimeout(check, 3000);
    };
    void check();
  }, [id]);

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  const startCountdown = useCallback(() => {
    setCountdown(8);
    timerRef.current = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) { clearInterval(timerRef.current!); navigate('/billing'); return 0; }
        return prev - 1;
      });
    }, 1000);
  }, [navigate]);

  function stopAndGo(path: string) {
    if (timerRef.current) clearInterval(timerRef.current);
    navigate(path);
  }

  async function handleSubmit() {
    setApiError(null);
    const errs: { mode?: string; date?: string } = {};
    if (!paymentMode) errs.mode = 'Provide Payment Mode to continue';
    if (!paymentDate) errs.date = 'Provide Payment Date to continue';
    if (Object.keys(errs).length) { setFieldErrors(errs); return; }
    setFieldErrors({});

    if (header && refAmount.trim() !== '') {
      const diff = Math.abs(parseFloat(refAmount) - Number(header.total_installment_due));
      if (!isNaN(diff) && diff > 0.009) { setShowMismatch(true); return; }
    }

    setSubmitting(true);
    try {
      await billingApi.recordPayment(Number(id), {
        paymentMethod:    paymentMode,
        paymentDate,
        paymentRefNumber: refNumber.trim() || undefined,
        paymentRefAmount: refAmount.trim() ? parseFloat(refAmount) : undefined,
      });
      setShowSuccess(true);
      startCountdown();
    } catch (err: any) {
      setApiError(err?.message ?? 'Failed to record payment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTranzpay() {
    if (!id) return;
    setApiError(null);
    setGatewaySubmitting(true);
    try {
      const result = await billingApi.initiateTranzpay(Number(id));
      setGatewayStatus(result.status);
      if (!result.redirectUrl) {
        if (result.status.toUpperCase() === 'SUCCESS') setGatewayPaid(true);
        else setApiError(result.message ?? 'Tranzpay did not return a payment page.');
        return;
      }
      window.location.assign(result.redirectUrl);
    } catch (err: any) {
      setApiError(err?.response?.data?.error ?? err?.response?.data?.message ?? err?.message ?? 'Unable to start Tranzpay checkout.');
    } finally {
      setGatewaySubmitting(false);
    }
  }

  async function downloadReceipt() {
    if (!id) return;
    try {
      const blob = await billingApi.getReceipt(Number(id));
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `InsureEdge-Receipt-${id}.pdf`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setApiError(err?.response?.data?.error ?? 'Unable to download the receipt.');
    }
  }

  if (loading) return (
    <div style={{ padding: '40px 28px', color: '#6b7280', fontSize: 13 }}>Loading…</div>
  );
  if (!header) return (
    <div style={{ padding: '40px 28px', color: '#dc2626', fontSize: 13 }}>Transaction not found.</div>
  );

  const dash = (v: string | null | undefined) => (v && String(v).trim() ? v : '-');
  const sum: [string, string][] = [
    ['Mortgagee', header.mortgagee || ''],
    ['Policy Number', header.policy_number],
    ['Insured Name', header.insured_name],
    ['Total Premium', fmtUSD(header.total_premium).replace('USD ', 'USD ').replace(/(\d)(?=(\d{3})+\.)/g, '$1,')],
    ['Total Installment Due', fmtUSD(header.total_installment_due).replace(/(\d)(?=(\d{3})+\.)/g, '$1,')],
  ];
  const money = (v: number | null | undefined) => (v == null ? '-' : Number(v).toFixed(2).replace(/(\d)(?=(\d{3})+\.)/g, '$1,'));

  return (
    <div className="mp-page">
      <div className="mp-body">
        <div className="page-title">Make Payment</div>
        <div className="mp-crumb">
          <button type="button" onClick={() => navigate('/billing')}>Policy Payments</button>
          <span> / Make Payment</span>
        </div>

        {/* Policy summary */}
        <div className="mp-card mp-summary">
          {sum.map(([l, v]) => (
            <div className="mp-sum" key={l}>
              <div className="mp-sum-l">{l}</div>
              <div className="mp-sum-v">{v || '\u00a0'}</div>
            </div>
          ))}
        </div>

        {/* Billing detail table */}
        <div className="mp-card mp-table-card">
          <div className="mp-table-wrap">
            <table className="mp-table">
              <thead>
                <tr>
                  {['Transaction Type','Product','Effective Date','Expiration Date','Due Date',
                    'Total Premium (USD)','Due (USD)','Total Due (USD)','Amount (USD)'].map(col => (
                    <th key={col}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {transactions.length === 0
                  ? <tr><td colSpan={9}>No Data Available</td></tr>
                  : transactions.map(t => (
                    <tr key={t.id}>
                      <td>{dash(t.transaction_type)}</td>
                      <td>{dash(t.product)}</td>
                      <td>{t.effective_date ? fmtDate(t.effective_date) : '-'}</td>
                      <td>{t.expiration_date ? fmtDate(t.expiration_date) : '-'}</td>
                      <td>{t.due_date ? fmtDate(t.due_date) : '-'}</td>
                      <td>{money(t.total_premium_usd)}</td>
                      <td>{money(t.due_usd)}</td>
                      <td>{money(t.total_due_usd)}</td>
                      <td>{money(t.amount_usd)}</td>
                    </tr>
                  ))
                }
              </tbody>
            </table>
          </div>
        </div>

        {/* Payment entry form */}
        <div className="mp-card mp-pay">
          <div className="mp-pay-amount">
            <div className="mp-pay-amount-v">USD {money(header.total_installment_due)}</div>
            <div className="mp-pay-amount-l">Payment Amount</div>
          </div>

          <div className="mp-pay-form">
            <div className="mp-f">
              <label><span className="mp-req">*</span> Payment Mode</label>
              <div className="mp-select">
                <select value={paymentMode} className={fieldErrors.mode ? 'mp-err' : ''}
                  onChange={e => { setPaymentMode(e.target.value); setFieldErrors(p => ({ ...p, mode: undefined })); }}>
                  <option value="">Select...</option>
                  <option value="Check">Check</option>
                  <option value="ACH Transfer">ACH Transfer</option>
                </select>
                <svg className="mp-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
              </div>
              {fieldErrors.mode && <p style={ERR_TEXT}><span style={{ color: '#dc2626' }}>&#9679; </span>{fieldErrors.mode}</p>}
            </div>

            <div className="mp-f">
              <label><span className="mp-req">*</span> Payment Date</label>
              <LegacyDatePicker value={paymentDate} invalid={!!fieldErrors.date}
                onChange={iso => { setPaymentDate(iso); setFieldErrors(p => ({ ...p, date: undefined })); }} />
              {fieldErrors.date && <p style={ERR_TEXT}><span style={{ color: '#dc2626' }}>&#9679; </span>{fieldErrors.date}</p>}
            </div>

            <div className="mp-f">
              <label>Payment Ref Number</label>
              <input type="text" value={refNumber} onChange={e => setRefNumber(e.target.value)} />
            </div>

            <div className="mp-f">
              <label>Payment Ref Amount</label>
              <input type="text" value={refAmount} onChange={e => setRefAmount(e.target.value)} />
            </div>
          </div>
        </div>

        {/* Hosted checkout (InsureEdge-only feature, kept below the legacy blocks) */}
        <div className="mp-card mp-gateway">
          <div>
            <div className="mp-gateway-t">Secure online payment</div>
            <div className="mp-gateway-d">
              Continue to Tranzpay's hosted checkout. InsureEdge does not collect or store card or bank-account details.
            </div>
            {gatewayStatus && (
              <div className="mp-gateway-s" style={{ color: gatewayPaid ? '#15803d' : '#475569' }}>
                Tranzpay status: <strong>{gatewayStatus}</strong>
              </div>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
            {gatewayPaid && <button className="mp-btn" onClick={downloadReceipt}>Download Receipt</button>}
            <button className="mp-btn mp-btn-primary" onClick={handleTranzpay} disabled={gatewaySubmitting || gatewayPaid}
              style={{ opacity: gatewaySubmitting || gatewayPaid ? 0.65 : 1 }}>
              {gatewayPaid ? 'Payment Complete' : gatewaySubmitting ? 'Connecting...' : 'Pay Now with Tranzpay'}
            </button>
          </div>
        </div>

        {apiError && <div className="mp-api-err">{apiError}</div>}
      </div>

      {/* Sticky footer */}
      <div className="mp-footer">
        <button type="button" className="mp-btn" onClick={() => navigate('/billing')}>Cancel</button>
        <button type="button" className="mp-btn mp-btn-primary" onClick={handleSubmit} disabled={submitting}
          style={{ opacity: submitting ? 0.65 : 1 }}>
          {submitting ? 'Processing…' : 'Clear Due Amount'}
        </button>
      </div>

      {/* Mismatch Warning Modal */}
      {showMismatch && (
        <ModalOverlay>
          <div style={{ width: 60, height: 60, borderRadius: '50%', background: '#fee2e2', border: '2px solid #fca5a5', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
              <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
          </div>
          <p style={{ fontSize: 14, color: '#374151', textAlign: 'center', lineHeight: 1.6, marginBottom: 24 }}>
            The payment reference amount and the<br />allocated payment amount do not match.
          </p>
          <div style={{ textAlign: 'center' }}>
            <button className="btn btn--outline" onClick={() => setShowMismatch(false)}>Close</button>
          </div>
        </ModalOverlay>
      )}

      {/* Success Modal */}
      {showSuccess && (
        <ModalOverlay>
          <div style={{ width: 60, height: 60, borderRadius: '50%', background: '#dcfce7', border: '2px solid #86efac', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          </div>
          <p style={{ fontSize: 15, fontWeight: 600, color: '#1a1a2e', textAlign: 'center', marginBottom: 20 }}>
            Outstanding Due Amounts updated successfully
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginBottom: 16 }}>
            <button className="btn btn--outline" onClick={() => stopAndGo('/billing')}>Back to Policy Payments</button>
            <button className="btn btn--outline" onClick={() => stopAndGo('/')}>Go to Dashboard</button>
          </div>
          <p style={{ fontSize: 12, color: '#6b7280', textAlign: 'center' }}>
            After <strong>00:{padTime(countdown)}</strong> seconds, the system will automatically re-direct to Policy Payments screen
          </p>
        </ModalOverlay>
      )}
    </div>
  );
}

// ── Modal overlay wrapper ─────────────────────────────────────────────────────

function ModalOverlay({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
      <div style={{ background: '#fff', borderRadius: 12, padding: '36px 44px', maxWidth: 460, width: '90%', boxShadow: '0 20px 60px rgba(0,0,0,.22)' }}>
        {children}
      </div>
    </div>
  );
}

// ── Summary Bar Field ─────────────────────────────────────────────────────────

function SummaryField({ label, value, blue, borderRight }: { label: string; value: string; blue?: boolean; borderRight?: boolean }) {
  return (
    <div style={{ flex: 1, padding: '14px 20px', borderRight: borderRight ? '1px solid #e2e8f0' : 'none' }}>
      <div style={{ fontSize: 11, color: '#2563eb', marginBottom: 4, fontWeight: 500 }}>{label}</div>
      <div style={{ fontSize: 13, color: blue ? '#2563eb' : '#1a1a2e', fontWeight: 500 }}>{value || ' '}</div>
    </div>
  );
}

// ── Shared form styles ────────────────────────────────────────────────────────

const FIELD_LABEL: React.CSSProperties = {
  display: 'block', fontSize: 12, fontWeight: 500, color: '#6b7280',
  marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.4px',
};

const FIELD_INPUT: React.CSSProperties = {
  width: '100%', padding: '8px 12px', border: '1px solid #d1d5db',
  borderRadius: 6, fontSize: 13, color: '#111827', background: '#fff',
  outline: 'none', boxSizing: 'border-box', transition: 'border 0.15s, box-shadow 0.15s',
  appearance: 'auto' as any,
};

const ERR_TEXT: React.CSSProperties = {
  fontSize: 12, color: '#dc2626', marginTop: 4,
  display: 'flex', alignItems: 'center',
};
