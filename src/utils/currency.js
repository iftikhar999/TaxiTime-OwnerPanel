/**
 * Owner-panel global currency formatter.
 *
 * Single source of truth for "what currency does this company bill in?".
 * Resolved once at app boot from /owner/settings.billingCurrency (or
 * derived from companies.hqCountry as fallback) and reused by every
 * page that displays money. Outputs the ISO 3-letter code so the same
 * value renders identically on every device — no locale-dependent
 * glyphs that can flip a "QAR" deployment into Arabic ﷼ script when
 * the system font happens to render the Unicode symbol in RTL.
 *
 * Usage:
 *   - At app boot: `setCurrencyFromCompany(settings)` (called from App.js)
 *   - Anywhere: `formatAmount(123.45)` → "QAR 123.45"
 *               `formatSigned(-50)`    → "-QAR 50.00"
 *               `getCurrencyCode()`     → "QAR"
 *               `useCurrency()`         → returns current code, subscribes
 *                                         the component to changes.
 */

import { useEffect, useState } from 'react';

// Mapping copied from the same table the backend uses
// (services/companyPolicy.js + scripts/seed-customer-tariffs-all-companies.js)
// so the two stay aligned without an extra round-trip.
const COUNTRY_TO_CURRENCY = {
  QA: 'QAR', AE: 'AED', SA: 'SAR', KW: 'KWD', BH: 'BHD', OM: 'OMR',
  NZ: 'NZD', AU: 'AUD', US: 'USD', GB: 'GBP', PK: 'PKR', IN: 'INR',
};

let CURRENT = 'USD';
const listeners = new Set();

export const getCurrencyCode = () => CURRENT;

export const setCurrencyCode = (code) => {
  const next = String(code || '').trim().toUpperCase() || 'USD';
  if (next === CURRENT) return;
  CURRENT = next;
  listeners.forEach((fn) => { try { fn(CURRENT); } catch (_) { /* noop */ } });
};

/** Convenience for "I have a settings/company response, set whatever
 *  field looks like the currency". Tolerates a few shapes the backend
 *  has used over the project's lifetime. */
export const setCurrencyFromCompany = (data) => {
  if (!data || typeof data !== 'object') return;
  const root = data.data || data;
  const code = root.billingCurrency
    || root.currency
    || root.companyCurrency
    || (root.hqCountry ? COUNTRY_TO_CURRENCY[String(root.hqCountry).toUpperCase()] : null);
  if (code) setCurrencyCode(code);
};

const formatNumber = (n) =>
  Math.abs(Number(n) || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const formatAmount = (n) => `${CURRENT} ${formatNumber(n)}`;
export const formatSigned = (n) => {
  const v = Number(n) || 0;
  return `${v < 0 ? '-' : ''}${CURRENT} ${formatNumber(v)}`;
};

/** React hook — returns the current code and re-renders when it changes. */
export const useCurrency = () => {
  const [code, setCode] = useState(CURRENT);
  useEffect(() => {
    const fn = (next) => setCode(next);
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  }, []);
  return code;
};
