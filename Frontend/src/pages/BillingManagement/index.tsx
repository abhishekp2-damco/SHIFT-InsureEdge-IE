import { useState, useEffect, useCallback } from 'react';
import { Routes, Route, useMatch, useNavigate } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { billingApi } from '../../api/distribution';
import { quotesPoliciesApi } from '../../api/quotesPolicies';
import PolicyPaymentsPage from './PolicyPayments';
import MakePaymentPage from './MakePayment';
import '../QuotesPolicies/QuotesPolicies.css';
import '../../components/grid/legacyGrid.css';
import './BillingLegacy.css';

interface RecentActivityItem {
  id: number;
  record_id: number;
  activity_description: string;
  created_date_time: string;
  activity_type: string;
}

// Same collapse/expand glyphs as the legacy module sidebar.
function SidebarToggleIcon({ collapsed }: { collapsed: boolean }) {
  return collapsed ? (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none">
      <path d="m2.5 5.5 3.5 3.5-3.5 3.5M8 5h7.5M8 9h7.5M8 13h7.5" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ) : (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none">
      <path d="M2.5 5h7.5M2.5 9H10M2.5 13H10m5.5-7.5L12 9l3.5 3.5" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function BillingManagementModule() {
  const [paymentsOpen, setPaymentsOpen] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [activity, setActivity] = useState<RecentActivityItem[]>([]);
  const isMakePayment = !!useMatch('/billing/make-payment/:id');
  const navigate = useNavigate();

  // Legacy: a Recent Activity card opens that policy's Policy Summary; fall back to the payment screen.
  const openActivity = async (item: RecentActivityItem) => {
    // The Policy Summary route is keyed by policy NUMBER plus ?insuredType=; resolve both from the payment.
    try {
      const header = (await billingApi.getPaymentDetail(item.record_id))?.header;
      const policyNumber: string | undefined = header?.policy_number;
      if (policyNumber) {
        let type = 'business';
        for (const t of ['business', 'individual']) {
          try { await quotesPoliciesApi.getPolicySummary(t, policyNumber); type = t; break; } catch { /* try next type */ }
        }
        navigate(`/quotes-policies/policies/${encodeURIComponent(policyNumber)}?insuredType=${type}`);
        return;
      }
    } catch { /* fall through */ }
    navigate(`/billing/make-payment/${item.record_id}`);
  };

  const loadActivity = useCallback(() => {
    billingApi.getRecentActivity()
      .then(rows => setActivity(rows))
      .catch(() => {});
  }, []);

  useEffect(() => { loadActivity(); }, [loadActivity]);

  return (
    <div className="qp-scope qp-legacy billing-legacy" style={{ height: '100%' }}>
      <div className="app-body" style={{ height: '100%' }}>
        {!isMakePayment && (
          <aside className={`sidebar landing-actions-sidebar producer-submission-actions${collapsed ? ' sidebar-collapsed' : ''}`}>
            <div className="sidebar-header">
              {!collapsed && <span>Billing Management</span>}
              <button className="sidebar-toggle" type="button" aria-expanded={!collapsed}
                aria-label={collapsed ? 'Expand menu' : 'Collapse menu'} title={collapsed ? 'Expand' : 'Collapse'}
                onClick={() => setCollapsed(c => !c)}>
                <SidebarToggleIcon collapsed={collapsed} />
              </button>
            </div>

            {collapsed ? (
              <button className="sidebar-collapsed-strip" type="button" onClick={() => setCollapsed(false)} aria-label="Expand menu">
                <span className="sidebar-collapsed-label">Billing Management</span>
              </button>
            ) : (
              <div className="landing-actions-content">
                <div className="nav-accordion">
                  <button className="nav-section-header" type="button" aria-expanded={paymentsOpen} onClick={() => setPaymentsOpen(o => !o)}>
                    <ChevronDown size={18} className={`nav-section-chevron${paymentsOpen ? ' open' : ''}`} />
                    <span>Payments</span>
                  </button>
                  {paymentsOpen && (
                    <div className="nav-item active billing-nav-item" aria-current="page"><span>Policy Payments</span></div>
                  )}
                </div>

                <div className="recent-activity">
                  <div className="recent-activity-title">Recent Activity</div>
                  {activity.map(item => (
                    <div className="activity-item" key={item.id} title={item.activity_description} role="button" tabIndex={0}
                      onClick={() => openActivity(item)}
                      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openActivity(item); } }}>
                      <div>
                        <div className="act-label">{item.activity_type}</div>
                        <div className="act-text">{item.activity_description}</div>
                      </div>
                      <span className="act-arrow">&#8250;</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        )}

        <main className="main">
          <Routes>
            <Route index element={<PolicyPaymentsPage onPolicyViewed={loadActivity} />} />
            <Route path="make-payment/:id" element={<MakePaymentPage />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
