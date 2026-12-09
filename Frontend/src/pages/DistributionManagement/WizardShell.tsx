import React, { useEffect, useRef, useState } from 'react';

const STEPS = [
  { n: 1, l1: 'Add', l2: 'Intermediary Details' },
  { n: 2, l1: 'Assign', l2: 'Rights' },
  { n: 3, l1: 'Assign', l2: 'Products' },
  { n: 4, l1: 'Add', l2: 'Producers' },
  { n: 5, l1: 'Review', l2: 'and Submit' },
];

function draftName(): string {
  try {
    const s1 = sessionStorage.getItem('shift_step1');
    return (s1 && JSON.parse(s1)?.form?.name) || '';
  } catch { return ''; }
}

// Shared page frame for wizard steps 2-5: same heading, step bar, scroll area and sticky footer as step 1.
export default function WizardShell({ activeStep, onBack, children, footer, className = '' }: {
  activeStep: number;
  onBack: () => void;
  children: React.ReactNode;
  footer: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const [showTop, setShowTop] = useState(false);
  const name = draftName();

  const scrollerRef = useRef<HTMLElement | Window>(window);
  useEffect(() => {
    let node: HTMLElement | null = ref.current;
    let scroller: HTMLElement | Window = window;
    while (node) {
      const oy = getComputedStyle(node).overflowY;
      if (oy === 'auto' || oy === 'scroll') { scroller = node; break; }
      node = node.parentElement;
    }
    scrollerRef.current = scroller;
    const top = () => (scroller === window ? window.scrollY : (scroller as HTMLElement).scrollTop);
    const onScroll = () => setShowTop(top() > 120);
    scroller.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => scroller.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <main className={`app-page distribution-form-page wiz-shell ${className}`} ref={ref}>
        <div className="page-header">
          <div>
            <h1 className="page-title">Add Intermediary{name ? ` / ${name}` : ''}</h1>
            <p className="distribution-breadcrumb">
              <span className="distribution-breadcrumb__link" onClick={onBack}>Distribution Management</span>
              {' / '}
              <span>Add Intermediary</span>
            </p>
          </div>
        </div>

        <div className="distribution-stepper">
          {STEPS.map((step, idx) => (
            <div key={step.n} className="wiz-item">
              <div className="wiz-step">
                <div className={`wiz-circle${step.n === activeStep ? ' wiz-circle--active' : step.n < activeStep ? ' wiz-circle--done' : ''}`}>
                  {step.n < activeStep ? '✓' : step.n}
                </div>
                <div className={`wiz-lbl${step.n === activeStep ? ' wiz-lbl--active' : ''}`}>
                  <span>{step.l1}</span><span>{step.l2}</span>
                </div>
              </div>
              {idx < STEPS.length - 1 && <div className={`wiz-connector${step.n < activeStep ? ' wiz-connector--done' : ''}`} />}
            </div>
          ))}
        </div>

        {children}

        <div className="form-sticky-footer">{footer}</div>
      </main>

      {showTop && (
        <button className="float-top" type="button" aria-label="Back to top"
          onClick={() => scrollerRef.current.scrollTo({ top: 0, behavior: 'smooth' })}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 11l6-6 6 6M6 18l6-6 6 6" /></svg>
          <span style={{ fontSize: 9, lineHeight: 1 }}>Top</span>
        </button>
      )}
    </>
  );
}
