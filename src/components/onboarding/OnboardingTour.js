import { useEffect, useLayoutEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useLocation } from 'react-router-dom';

/**
 * OnboardingTour — guided walkthrough for new owners.
 *
 * Fires once per browser (localStorage flag `ownerOnboardingDone`). Points
 * at sidebar nav items tagged with `data-tour="<key>"` and navigates the
 * user to each page as they click Next, so they actually see what they're
 * being told about.
 *
 * No external tour library (react-joyride etc.) — just a positioned card
 * anchored to the target element's bounding rect, plus a translucent
 * backdrop with a cut-out around the target.
 *
 * Design notes:
 *   - Re-measures on window resize / scroll / step change.
 *   - Never blocks nav — Skip is always reachable.
 *   - `sessionStorage.ownerOnboardingSnoozed` lets the user dismiss for
 *     this tab without marking "done" forever.
 */

const STORAGE_KEY = 'ownerOnboardingDone';
const SNOOZE_KEY = 'ownerOnboardingSnoozed';

const STEPS = [
  {
    target: null, // first step is a centered welcome modal
    title: '👋 Welcome to your Owner Panel',
    body:
      "Let's take a 60-second tour so you know where everything lives. " +
      "We've also pre-loaded one demo vehicle and one demo driver so you can " +
      'see how Fleet and Drivers work — you can edit or delete them any time.',
    route: '/dashboard',
    cta: "Let's go",
  },
  {
    target: 'fleet',
    title: '🚗 Fleet Management',
    body:
      'This is where you register every vehicle in your fleet — make, model, ' +
      'license plate, service type (taxi/delivery/courier), and link it to a ' +
      'driver. Go here now to see your demo vehicle.',
    route: '/fleet',
  },
  {
    target: 'drivers',
    title: '👤 Drivers',
    body:
      'Add new drivers, edit pay structure (commission, fixed rent, ' +
      'contractor vs employee), and track which drivers are active. Your ' +
      'demo driver is already linked to the demo vehicle.',
    route: '/drivers',
  },
  {
    target: 'zones',
    title: '🗺️ Zones & Tariffs',
    body:
      'Draw your operating zones on the map and set pricing per zone — base ' +
      'fare, per-km, per-minute, surge multipliers. Jobs outside your zones ' +
      'will not be auto-dispatched.',
    route: '/zones',
  },
  {
    target: 'driver-earnings',
    title: '💵 Driver Earnings & Settlements',
    body:
      'Every completed ride feeds into a driver settlement. From here you can ' +
      'approve settlements and release payouts via Stripe Connect, cash, or ' +
      'bank transfer. Run weekly on Monday morning.',
    route: '/driver-earnings',
  },
  {
    target: 'compliance',
    title: '🪪 Compliance / KYC',
    body:
      'Upload your business licence, insurance certificate, tax ID. Required ' +
      'before Stripe payouts go live. One-time setup.',
    route: '/compliance',
  },
  {
    target: 'settings',
    title: '⚙️ Settings',
    body:
      'Billing currency, dispatch mode (auto vs manual), operating hours, ' +
      'commission rate — all the defaults live here.',
    route: '/settings',
  },
  {
    target: null,
    title: '🎉 You are ready',
    body:
      "That's the whole panel. Start by opening Fleet → edit the demo vehicle " +
      'to match a real one, then add your drivers in the Drivers tab. Good luck!',
    cta: 'Finish',
  },
];

export default function OnboardingTour({ user }) {
  const [active, setActive] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();

  // Decide whether to run at all. Only for OWNER / COMPANY_ADMIN users who
  // haven't completed (or snoozed) the tour yet.
  useEffect(() => {
    if (!user) return;
    const role = (user.role || '').toUpperCase();
    if (!['OWNER', 'COMPANY_ADMIN'].includes(role)) return;
    try {
      if (localStorage.getItem(STORAGE_KEY) === 'true') return;
      if (sessionStorage.getItem(SNOOZE_KEY) === 'true') return;
    } catch (_e) {
      // storage unavailable — just skip quietly
      return;
    }
    // Give the sidebar a tick to render so querySelector can find targets.
    const t = setTimeout(() => setActive(true), 600);
    return () => clearTimeout(t);
  }, [user]);

  const step = STEPS[stepIdx];

  // Navigate to the step's route BEFORE measuring the target — this way
  // the user sees the page we're pointing at.
  useEffect(() => {
    if (!active || !step?.route) return;
    if (location.pathname !== step.route) {
      navigate(step.route);
    }
  }, [active, stepIdx, step, navigate, location.pathname]);

  // Measure target rect on step change, window resize, and scroll.
  const measure = useCallback(() => {
    if (!active) return;
    if (!step?.target) {
      setRect(null);
      return;
    }
    const el = document.querySelector(`[data-tour="${step.target}"]`);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [active, step]);

  useLayoutEffect(() => {
    // Small delay so navigate() can render the new page.
    const id = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(id);
  }, [measure, stepIdx]);

  useEffect(() => {
    if (!active) return;
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    const interval = setInterval(measure, 500); // sidebar mounts delayed sometimes
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
      clearInterval(interval);
    };
  }, [active, measure]);

  const finish = useCallback(() => {
    try { localStorage.setItem(STORAGE_KEY, 'true'); } catch (_e) { /* noop */ }
    setActive(false);
  }, []);

  const snooze = useCallback(() => {
    try { sessionStorage.setItem(SNOOZE_KEY, 'true'); } catch (_e) { /* noop */ }
    setActive(false);
  }, []);

  const next = useCallback(() => {
    if (stepIdx >= STEPS.length - 1) {
      finish();
    } else {
      setStepIdx((i) => i + 1);
    }
  }, [stepIdx, finish]);

  const prev = useCallback(() => {
    setStepIdx((i) => Math.max(0, i - 1));
  }, []);

  if (!active) return null;

  // Tooltip position: to the right of the sidebar item if rect exists,
  // otherwise centered. Clamps to viewport.
  const TOOLTIP_WIDTH = 360;
  const TOOLTIP_MARGIN = 16;
  let tooltipStyle;
  if (rect) {
    let top = rect.top;
    const left = rect.left + rect.width + TOOLTIP_MARGIN;
    // Ensure tooltip stays inside viewport vertically (~240px tall approx)
    if (top + 240 > window.innerHeight) top = window.innerHeight - 260;
    if (top < 16) top = 16;
    tooltipStyle = {
      position: 'fixed',
      top,
      left: Math.min(left, window.innerWidth - TOOLTIP_WIDTH - 16),
      width: TOOLTIP_WIDTH,
    };
  } else {
    tooltipStyle = {
      position: 'fixed',
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      width: TOOLTIP_WIDTH,
    };
  }

  const isLast = stepIdx === STEPS.length - 1;

  return createPortal(
    <>
      {/* Backdrop with a rectangular cut-out for the target */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 9998,
          pointerEvents: 'auto',
          background: rect
            ? `radial-gradient(circle at ${rect.left + rect.width / 2}px ${rect.top + rect.height / 2}px, transparent ${Math.max(rect.width, rect.height) / 2 + 8}px, rgba(15,23,42,0.70) ${Math.max(rect.width, rect.height) / 2 + 40}px)`
            : 'rgba(15,23,42,0.70)',
          transition: 'background 220ms ease',
        }}
        onClick={() => { /* eat clicks so backdrop doesn't pass through to UI */ }}
      />

      {/* Highlight ring */}
      {rect && (
        <div
          style={{
            position: 'fixed',
            top: rect.top - 4,
            left: rect.left - 4,
            width: rect.width + 8,
            height: rect.height + 8,
            borderRadius: 8,
            boxShadow: '0 0 0 3px #3b82f6, 0 0 24px rgba(59,130,246,0.65)',
            pointerEvents: 'none',
            zIndex: 9999,
            transition: 'all 220ms ease',
          }}
        />
      )}

      {/* Tooltip card */}
      <div
        style={{
          ...tooltipStyle,
          zIndex: 10000,
          background: '#ffffff',
          color: '#0f172a',
          borderRadius: 12,
          padding: '20px 22px',
          boxShadow: '0 20px 40px rgba(0,0,0,0.25)',
          fontFamily: 'system-ui,-apple-system,sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
          <div style={{ fontSize: 16, fontWeight: 700 }}>{step.title}</div>
          <div style={{ fontSize: 12, color: '#64748b' }}>
            {stepIdx + 1} / {STEPS.length}
          </div>
        </div>
        <div style={{ fontSize: 14, lineHeight: 1.55, color: '#334155', marginBottom: 18 }}>
          {step.body}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            onClick={snooze}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#64748b',
              fontSize: 12,
              cursor: 'pointer',
              textDecoration: 'underline',
            }}
          >
            Skip for now
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            {stepIdx > 0 && (
              <button
                onClick={prev}
                style={{
                  padding: '6px 14px',
                  borderRadius: 6,
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  fontSize: 13,
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                Back
              </button>
            )}
            <button
              onClick={next}
              style={{
                padding: '6px 16px',
                borderRadius: 6,
                border: 'none',
                background: '#2563eb',
                color: '#ffffff',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {isLast ? (step.cta || 'Finish') : (step.cta || 'Next →')}
            </button>
          </div>
        </div>
      </div>
    </>,
    document.body
  );
}
