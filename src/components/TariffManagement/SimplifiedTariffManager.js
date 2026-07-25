/**
 * SimplifiedTariffManager
 *
 * Single panel inside "Zones & Tariffs" → Tariffs tab. Hosts BOTH
 * tariff classes side-by-side via a mode selector so the owner has
 * one canonical place to manage pricing.
 *
 *   • Zone-bound (legacy `tariffs` table) — what dispatch + driver
 *     app use for ad-hoc / street-hail rides. Linked to zones via
 *     `zone_tariffs`; only zone-linked rows surface here.
 *
 *   • Customer pricing (new `company_tariffs` table) — what the
 *     passenger app actually quotes. Bound to a (serviceMode,
 *     vehicleType, tariffKind, time-window) tuple; the passenger-side
 *     `pricingService.getTariff()` ranks rows by priority when several
 *     match the current moment.
 *
 * Backends are deliberately NOT merged — they serve different
 * consumers (per the project's "preserve business logic" rule). The
 * UI is what's unified.
 *
 * Design intent:
 *   - Group everything into clear cards so the owner sees "what
 *     this section is for" at a glance — no underlined tabs, no raw
 *     table grids buried under headings.
 *   - Customer pricing renders as one card per service mode with a
 *     vehicle-type matrix inside, mirroring how the passenger-side
 *     selection feels.
 *   - The edit modal walks through Service / Pricing / Fees / Window
 *     / Settings sections so the owner never sees 12 fields at once.
 */
import {
    BanknotesIcon,
    ClockIcon,
    CreditCardIcon,
    CurrencyDollarIcon,
    DevicePhoneMobileIcon,
    InformationCircleIcon,
    MapPinIcon,
    PencilIcon,
    PlusIcon,
    PowerIcon,
    SparklesIcon,
    TagIcon,
    TrashIcon,
    TruckIcon,
    WalletIcon,
} from '@heroicons/react/24/outline';
import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { tariffsAPI } from '../../services/api';
import { formatAmount, useCurrency } from '../../utils/currency';
import { Button, LoadingSpinner } from '../ui';

/* ──────────────────────────────────────────────────────────────────
 * Constants
 * ────────────────────────────────────────────────────────────────── */
// Owner panel restriction: owners only manage TAXI tariffs. DELIVERY
// and COURIER are platform-managed from the super-admin Service
// Tariffs page. Hardcoded here because every consumer of this
// component is the owner panel and the rule is policy, not config.
const SERVICE_MODES = ['TAXI'];
const VEHICLE_TYPES = ['HATCHBACK', 'SEDAN', 'SUV', 'VAN', 'MOTORCYCLE', 'BICYCLE', 'TRUCK'];
const TARIFF_KINDS = ['STANDARD', 'PEAK_AM', 'PEAK_PM', 'NIGHT', 'WEEKEND', 'EVENT'];

// Labels here mirror Platform Services / Fleet / dispatch so the
// owner-and-admin sees one vocabulary across every screen.
const SERVICE_THEME = {
    TAXI:     { color: 'blue',  gradient: 'from-blue-500 to-blue-600',     bg: 'bg-blue-50',   text: 'text-blue-700',   icon: TruckIcon,    label: 'Taxi' },
    DELIVERY: { color: 'amber', gradient: 'from-amber-500 to-orange-500',  bg: 'bg-amber-50',  text: 'text-amber-700',  icon: TagIcon,      label: 'Food' },
    COURIER:  { color: 'cyan',  gradient: 'from-cyan-500 to-teal-500',     bg: 'bg-cyan-50',   text: 'text-cyan-700',   icon: SparklesIcon, label: 'Courier' },
};

const KIND_BADGE = {
    STANDARD: 'bg-slate-100 text-slate-700 border-slate-200',
    PEAK_AM:  'bg-orange-100 text-orange-700 border-orange-200',
    PEAK_PM:  'bg-rose-100 text-rose-700 border-rose-200',
    NIGHT:    'bg-indigo-100 text-indigo-700 border-indigo-200',
    WEEKEND:  'bg-emerald-100 text-emerald-700 border-emerald-200',
    EVENT:    'bg-fuchsia-100 text-fuchsia-700 border-fuchsia-200',
};

const DAY_OPTIONS = [
    { digit: '0', label: 'Sun' },
    { digit: '1', label: 'Mon' },
    { digit: '2', label: 'Tue' },
    { digit: '3', label: 'Wed' },
    { digit: '4', label: 'Thu' },
    { digit: '5', label: 'Fri' },
    { digit: '6', label: 'Sat' },
];

const EMPTY_CUSTOMER_FORM = {
    name: '',
    description: '',
    serviceMode: 'TAXI',
    vehicleType: 'SEDAN',
    tariffKind: 'STANDARD',
    baseFare: '',
    perKmRate: '',
    perMinuteRate: '',
    minimumFare: '',
    bookingFee: '0',
    airportFee: '0',
    waitingFeePerMinute: '0',
    activeTimeStart: '',
    activeTimeEnd: '',
    activeDays: '',
    priority: 0,
    isActive: true,
    // Currency stays empty here — gets filled with the company's
    // billing currency at form-open time (see resetCustomerForm /
    // edit handler) so a fresh row never carries a stale QAR seed.
    currency: '',
    taxRate: '0',
};

/* ══════════════════════════════════════════════════════════════════
 * Top-level component
 * ══════════════════════════════════════════════════════════════════ */
const SimplifiedTariffManager = ({
    // Legacy zone-bound tariffs
    tariffs,
    zones,
    onTariffsUpdated,
    loading,
    // Customer-bound tariffs + payment methods
    customerTariffs = [],
    onCustomerTariffsUpdated,
    paymentMethods = { cashEnabled: true, cardEnabled: true, walletEnabled: false },
    onPaymentMethodsChange,
    companyCurrency = 'USD',
}) => {
    // Subscribe to global currency so price metrics re-render when the
    // company's billing currency resolves.
    useCurrency();
    /* Mode — switches between the two pricing surfaces. We keep customer
       pricing as the default because that's what passengers see first;
       owners managing dispatch-only fleets will still have their data
       on the zone-bound side. */
    const [mode, setMode] = useState('customer'); // 'customer' | 'zone-bound'

    /* ── Legacy modal ── */
    const [showLegacyModal, setShowLegacyModal] = useState(false);
    const [editingLegacy, setEditingLegacy] = useState(null);
    const [legacyForm, setLegacyForm] = useState({
        name: '', description: '', baseFare: '', perKmRate: '', perMinuteRate: '',
        minimumFare: '', waitingFee: '', airportFee: '', tollFee: '', extraStopFee: ''
    });

    /* ── Customer modal ── */
    const [showCustomerModal, setShowCustomerModal] = useState(false);
    const [editingCustomer, setEditingCustomer] = useState(null);
    const [customerForm, setCustomerForm] = useState(EMPTY_CUSTOMER_FORM);

    /* ════════════════════════════════════════════
       Legacy (zone-bound) handlers
       ════════════════════════════════════════════ */
    const handleLegacyCreate = () => {
        setEditingLegacy(null);
        setLegacyForm({
            name: '', description: '', baseFare: '', perKmRate: '', perMinuteRate: '',
            minimumFare: '', waitingFee: '', airportFee: '', tollFee: '', extraStopFee: ''
        });
        setShowLegacyModal(true);
    };
    const handleLegacyEdit = (tariff) => {
        setEditingLegacy(tariff);
        setLegacyForm({
            name: tariff.name || '',
            description: tariff.description || '',
            baseFare: tariff.baseFare || '',
            perKmRate: tariff.perKmRate || '',
            perMinuteRate: tariff.perMinuteRate || '',
            minimumFare: tariff.minimumFare || '',
            waitingFee: tariff.waitingFee || '',
            airportFee: tariff.airportFee || '',
            tollFee: tariff.tollFee || '',
            extraStopFee: tariff.extraStopFee || ''
        });
        setShowLegacyModal(true);
    };
    const handleLegacySubmit = (e) => {
        e.preventDefault();
        if (!legacyForm.name || !legacyForm.baseFare || !legacyForm.perKmRate || !legacyForm.perMinuteRate) {
            toast.error('Please fill in all required fields');
            return;
        }
        onTariffsUpdated({
            type: editingLegacy ? 'update' : 'create',
            data: {
                name: legacyForm.name,
                description: legacyForm.description,
                baseFare: parseFloat(legacyForm.baseFare),
                perKmRate: parseFloat(legacyForm.perKmRate),
                perMinuteRate: parseFloat(legacyForm.perMinuteRate),
                minimumFare: parseFloat(legacyForm.minimumFare),
                waitingFee: parseFloat(legacyForm.waitingFee) || 0,
                airportFee: parseFloat(legacyForm.airportFee) || 0,
                tollFee: parseFloat(legacyForm.tollFee) || 0,
                extraStopFee: parseFloat(legacyForm.extraStopFee) || 0
            },
            tariffId: editingLegacy?.id
        });
        setShowLegacyModal(false);
        setEditingLegacy(null);
    };
    const handleLegacyDelete = (tariffId) => {
        if (!window.confirm('Delete this tariff? It will be unlinked from every zone.')) return;
        onTariffsUpdated({ type: 'delete', tariffId });
    };
    const handleLegacyToggle = (tariffId) => onTariffsUpdated({ type: 'toggle', tariffId });

    // Surface only zone-linked rows — orphans are confusing here.
    const linkedZoneCountByTariff = useMemo(() => {
        const map = new Map();
        for (const z of zones || []) {
            const ts = Array.isArray(z.tariffs) ? z.tariffs : [];
            for (const t of ts) {
                if (!t || !t.id) continue;
                map.set(t.id, (map.get(t.id) || 0) + 1);
            }
            const zts = Array.isArray(z.zoneTariffs) ? z.zoneTariffs : [];
            for (const zt of zts) {
                const id = zt?.tariffId || zt?.tariff?.id;
                if (!id) continue;
                if (!map.has(id)) map.set(id, 1);
            }
        }
        return map;
    }, [zones]);
    const getLinkedZoneCount = (tariffId) => linkedZoneCountByTariff.get(tariffId) || 0;
    const linkedTariffs = (tariffs || []).filter((t) => getLinkedZoneCount(t.id) > 0);

    /* ════════════════════════════════════════════
       Customer-pricing handlers
       ════════════════════════════════════════════ */
    // Hide tariffs whose serviceMode isn't in SERVICE_MODES. Owner
    // panel limits to TAXI; legacy DELIVERY/COURIER rows attached to
    // the company stay in DB but never surface here — they're managed
    // from the super-admin's Service Tariffs page now.
    const visibleCustomerTariffs = useMemo(() => {
        return customerTariffs.filter(t => SERVICE_MODES.includes(t.serviceMode || 'TAXI'));
    }, [customerTariffs]);

    const groupedCustomer = useMemo(() => {
        const out = {};
        for (const sm of SERVICE_MODES) out[sm] = {};
        for (const t of visibleCustomerTariffs) {
            const sm = t.serviceMode || 'OTHER';
            const vt = t.vehicleType || 'GENERIC';
            if (!out[sm]) out[sm] = {};
            if (!out[sm][vt]) out[sm][vt] = [];
            out[sm][vt].push(t);
        }
        return out;
    }, [visibleCustomerTariffs]);

    const customerCountByMode = useMemo(() => {
        const counts = {};
        for (const sm of SERVICE_MODES) counts[sm] = 0;
        for (const t of visibleCustomerTariffs) {
            if (counts[t.serviceMode] != null) counts[t.serviceMode] += 1;
        }
        return counts;
    }, [visibleCustomerTariffs]);

    const openCustomerCreate = (presets = {}) => {
        setEditingCustomer(null);
        // Default currency comes from the company's configured currency
        // (USD/QAR/AED/etc) — not a hardcoded value. Owner can still
        // override per tariff if needed.
        setCustomerForm({ ...EMPTY_CUSTOMER_FORM, currency: companyCurrency, ...presets });
        setShowCustomerModal(true);
    };
    const openCustomerEdit = (t) => {
        setEditingCustomer(t);
        setCustomerForm({
            name: t.name || '',
            description: t.description || '',
            serviceMode: t.serviceMode || 'TAXI',
            vehicleType: t.vehicleType || 'SEDAN',
            tariffKind: t.tariffKind || 'STANDARD',
            baseFare: String(t.baseFare ?? ''),
            perKmRate: String(t.perKmRate ?? ''),
            perMinuteRate: String(t.perMinuteRate ?? ''),
            minimumFare: String(t.minimumFare ?? ''),
            bookingFee: String(t.bookingFee ?? 0),
            airportFee: String(t.airportFee ?? 0),
            waitingFeePerMinute: String(t.waitingFeePerMinute ?? 0),
            activeTimeStart: t.activeTimeStart || '',
            activeTimeEnd: t.activeTimeEnd || '',
            activeDays: t.activeDays || '',
            priority: t.priority ?? 0,
            isActive: t.isActive !== false,
            // Edit-existing path — fall back to the company currency
            // (NOT a hard-coded QAR) so the dropdown always shows
            // something matching the rest of the panel.
            currency: t.currency || companyCurrency,
            taxRate: String(t.taxRate ?? 0),
        });
        setShowCustomerModal(true);
    };
    const handleCustomerSubmit = (e) => {
        e.preventDefault();
        // Auto-derive priority from kind unless overridden — keeps the
        // picker's PEAK > NIGHT > STANDARD ordering correct.
        let priority = Number(customerForm.priority);
        if (!Number.isFinite(priority) || priority === 0) {
            priority = customerForm.tariffKind === 'NIGHT' ? 20
                : (customerForm.tariffKind.startsWith('PEAK')) ? 10
                : customerForm.tariffKind === 'WEEKEND' ? 5
                : customerForm.tariffKind === 'EVENT' ? 30
                : 0;
        }
        onCustomerTariffsUpdated?.({
            type: editingCustomer ? 'update' : 'create',
            data: {
                ...customerForm,
                priority,
                baseFare: Number(customerForm.baseFare),
                perKmRate: Number(customerForm.perKmRate),
                perMinuteRate: Number(customerForm.perMinuteRate),
                minimumFare: Number(customerForm.minimumFare),
                bookingFee: Number(customerForm.bookingFee || 0),
                airportFee: Number(customerForm.airportFee || 0),
                waitingFeePerMinute: Number(customerForm.waitingFeePerMinute || 0),
                taxRate: Number(customerForm.taxRate || 0),
                activeTimeStart: customerForm.activeTimeStart || null,
                activeTimeEnd: customerForm.activeTimeEnd || null,
                activeDays: customerForm.activeDays || null,
            },
            tariffId: editingCustomer?.id,
        });
        setShowCustomerModal(false);
        setEditingCustomer(null);
    };
    const handleCustomerToggle = (id) => onCustomerTariffsUpdated?.({ type: 'toggle', tariffId: id });
    const handleCustomerDelete = (t) => {
        if (!window.confirm(`Disable this tariff? Existing rides keep their locked price.`)) return;
        onCustomerTariffsUpdated?.({ type: 'delete', tariffId: t.id });
    };

    /* ════════════════════════════════════════════
       Render
       ════════════════════════════════════════════ */
    return (
        <div className="space-y-6">
            {/* ─────────── HEADER + EXPLAINER ─────────── */}
            <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 rounded-xl p-6 text-white shadow-lg">
                <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                            <CurrencyDollarIcon className="h-6 w-6 text-emerald-400" />
                            <h2 className="text-xl font-bold">Pricing Control Center</h2>
                        </div>
                        <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
                            Set what your customers pay and how they pay it. <strong className="text-white">Customer pricing</strong> drives
                            quotes in the passenger app; <strong className="text-white">Zone-bound rates</strong> are used by dispatch
                            and the driver app for street-hail rides.
                        </p>
                    </div>
                    <div className="hidden md:flex items-center gap-3 text-right">
                        <Stat label="Customer rates" value={customerTariffs.length} accent="emerald" />
                        <Stat label="Zone-linked"   value={linkedTariffs.length}    accent="sky" />
                    </div>
                </div>
            </div>

            {/* ─────────── PAYMENT METHODS BOX ─────────── */}
            <PaymentMethodsBox
                paymentMethods={paymentMethods}
                onChange={onPaymentMethodsChange}
            />

            {/* ─────────── MODE SELECTOR ─────────── */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <ModeCard
                    active={mode === 'customer'}
                    onClick={() => setMode('customer')}
                    icon={DevicePhoneMobileIcon}
                    title="Customer pricing"
                    subtitle="What the passenger app quotes — by vehicle, service & time window"
                    count={customerTariffs.length}
                    accent="emerald"
                />
                <ModeCard
                    active={mode === 'zone-bound'}
                    onClick={() => setMode('zone-bound')}
                    icon={MapPinIcon}
                    title="Zone-bound rates"
                    subtitle="What dispatch + driver app use for ad-hoc / street-hail rides"
                    count={linkedTariffs.length}
                    accent="sky"
                />
            </div>

            {/* ─────────── MODE CONTENT ─────────── */}
            {mode === 'customer' ? (
                <CustomerPricingPanel
                    loading={loading}
                    counts={customerCountByMode}
                    grouped={groupedCustomer}
                    onCreate={openCustomerCreate}
                    onEdit={openCustomerEdit}
                    onToggle={handleCustomerToggle}
                    onDelete={handleCustomerDelete}
                />
            ) : (
                <ZoneBoundPanel
                    loading={loading}
                    tariffs={tariffs}
                    linkedTariffs={linkedTariffs}
                    getLinkedZoneCount={getLinkedZoneCount}
                    onCreate={handleLegacyCreate}
                    onEdit={handleLegacyEdit}
                    onDelete={handleLegacyDelete}
                    onToggle={handleLegacyToggle}
                />
            )}

            {/* ─────────── MODALS ─────────── */}
            {showLegacyModal && (
                <LegacyTariffModal
                    isEditing={!!editingLegacy}
                    formData={legacyForm}
                    setFormData={setLegacyForm}
                    onSubmit={handleLegacySubmit}
                    onClose={() => { setShowLegacyModal(false); setEditingLegacy(null); }}
                />
            )}
            {showCustomerModal && (
                <CustomerTariffModal
                    isEditing={!!editingCustomer}
                    formData={customerForm}
                    setFormData={setCustomerForm}
                    onSubmit={handleCustomerSubmit}
                    onClose={() => { setShowCustomerModal(false); setEditingCustomer(null); }}
                />
            )}
        </div>
    );
};

/* ══════════════════════════════════════════════════════════════════
 * Small atoms
 * ══════════════════════════════════════════════════════════════════ */
const Stat = ({ label, value, accent = 'emerald' }) => {
    const ring = { emerald: 'ring-emerald-400/30 bg-emerald-500/10 text-emerald-300',
                   sky:     'ring-sky-400/30 bg-sky-500/10 text-sky-300' }[accent] || '';
    return (
        <div className={`rounded-lg ring-1 px-4 py-2 text-center ${ring}`}>
            <div className="text-2xl font-bold">{value}</div>
            <div className="text-[10px] uppercase tracking-wide opacity-90">{label}</div>
        </div>
    );
};

const ModeCard = ({ active, onClick, icon: Icon, title, subtitle, count, accent }) => {
    const accentStyles = {
        emerald: { active: 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-100', icon: 'bg-emerald-500 text-white', countActive: 'bg-emerald-600 text-white' },
        sky:     { active: 'border-sky-500     bg-sky-50     ring-2 ring-sky-100',     icon: 'bg-sky-500 text-white',     countActive: 'bg-sky-600 text-white' },
    }[accent] || {};
    return (
        <button
            type="button"
            onClick={onClick}
            className={`text-left rounded-xl border-2 p-4 transition-all hover:shadow-md ${
                active
                    ? accentStyles.active
                    : 'border-gray-200 bg-white hover:border-gray-300'
            }`}>
            <div className="flex items-start gap-3">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    active ? accentStyles.icon : 'bg-gray-100 text-gray-500'
                }`}>
                    <Icon className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                        <h3 className={`font-semibold ${active ? 'text-gray-900' : 'text-gray-700'}`}>{title}</h3>
                        <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                            active ? accentStyles.countActive : 'bg-gray-100 text-gray-600'
                        }`}>
                            {count}
                        </span>
                    </div>
                    <p className="text-xs text-gray-600 mt-0.5">{subtitle}</p>
                </div>
            </div>
        </button>
    );
};

/* ══════════════════════════════════════════════════════════════════
 * Payment methods box
 * ══════════════════════════════════════════════════════════════════ */
const PaymentMethodsBox = ({ paymentMethods, onChange }) => {
    // Two-level gating. The owner sees and toggles their own
    // preference (`ownerPreference`), but the backend AND-gates with
    // `platformLocked` (super-admin platform setting). When a method
    // is platform-locked, the owner's toggle is greyed and explained
    // — even if they had it on before, the effective value is false.
    const platformLocked = paymentMethods?.platformLocked || { cash: false, card: false, wallet: false };
    const ownerPref = paymentMethods?.ownerPreference || {
        cashEnabled: paymentMethods?.cashEnabled !== false,
        cardEnabled: paymentMethods?.cardEnabled !== false,
        walletEnabled: paymentMethods?.walletEnabled === true,
    };
    const lockedKey = (key) => key === 'cashEnabled' ? 'cash' : key === 'cardEnabled' ? 'card' : 'wallet';

    const toggle = (key) => {
        if (platformLocked[lockedKey(key)]) {
            toast.error('This method is disabled by the platform admin and cannot be turned on here.');
            return;
        }
        const next = { ...ownerPref, [key]: !ownerPref[key] };
        if (!next.cashEnabled && !next.cardEnabled && !next.walletEnabled) {
            toast.error('At least one payment method must remain enabled.');
            return;
        }
        onChange?.(next);
    };
    const items = [
        { key: 'cashEnabled',   label: 'Cash',   desc: 'Driver collects on arrival', icon: BanknotesIcon },
        { key: 'cardEnabled',   label: 'Card',   desc: 'Stripe payments via app',    icon: CreditCardIcon },
        { key: 'walletEnabled', label: 'Wallet', desc: 'Pre-paid balance in app',    icon: WalletIcon },
    ];
    const anyPlatformLock = Object.values(platformLocked).some(Boolean);
    return (
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-1">
                <BanknotesIcon className="h-5 w-5 text-emerald-600" />
                <h3 className="text-base font-semibold text-gray-900">Accepted payment methods</h3>
            </div>
            <p className="text-xs text-gray-500 mb-4">
                Applies to passenger-app bookings. At least one method must remain enabled.
                {anyPlatformLock && <span className="block mt-1 text-amber-700">Some methods are disabled by the platform admin and can't be turned on here.</span>}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {items.map(({ key, label, desc, icon: Icon }) => {
                    const lk = lockedKey(key);
                    const isLocked = platformLocked[lk];
                    const ownerOn = !!ownerPref[key];
                    // Effective on = owner pref AND platform allowed.
                    const on = ownerOn && !isLocked;
                    return (
                        <button
                            key={key}
                            type="button"
                            onClick={() => toggle(key)}
                            disabled={isLocked}
                            title={isLocked ? `Disabled by platform admin — turn on under super-admin Platform Services` : ''}
                            className={`relative text-left rounded-lg border-2 p-3 transition-all ${
                                isLocked
                                    ? 'border-gray-200 bg-gray-100 opacity-60 cursor-not-allowed'
                                    : on
                                        ? 'border-emerald-500 bg-emerald-50'
                                        : 'border-gray-200 bg-gray-50 hover:border-gray-300'
                            }`}>
                            <div className="flex items-center gap-2">
                                <div className={`w-8 h-8 rounded-md flex items-center justify-center ${
                                    on ? 'bg-emerald-500 text-white' : 'bg-white text-gray-400 border border-gray-200'
                                }`}>
                                    <Icon className="h-4 w-4" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="font-semibold text-sm text-gray-900">{label}</div>
                                    <div className="text-[11px] text-gray-500 truncate">
                                        {isLocked ? 'Disabled by platform admin' : desc}
                                    </div>
                                </div>
                                <div className={`w-9 h-5 rounded-full p-0.5 transition-colors ${
                                    on ? 'bg-emerald-500' : 'bg-gray-300'
                                }`}>
                                    <div className={`w-4 h-4 rounded-full bg-white transition-transform ${
                                        on ? 'translate-x-4' : ''
                                    }`} />
                                </div>
                            </div>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

/* ══════════════════════════════════════════════════════════════════
 * Customer-pricing panel — one card per service mode
 * ══════════════════════════════════════════════════════════════════ */
const CustomerPricingPanel = ({ loading, counts, grouped, onCreate, onEdit, onToggle, onDelete }) => {
    if (loading) return <LoadingSpinner />;
    return (
        <div className="space-y-4">
            {/* Header strip */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-gray-600">
                    <InformationCircleIcon className="h-4 w-4" />
                    Tap a service below to manage its rates. Each row is a (vehicle × time-window) combo.
                </div>
                <Button onClick={() => onCreate({})}>
                    <PlusIcon className="h-4 w-4 mr-1" /> New tariff
                </Button>
            </div>

            {/* One card per service mode */}
            <div className="space-y-4">
                {SERVICE_MODES.map((sm) => (
                    <ServiceModeCard
                        key={sm}
                        serviceMode={sm}
                        count={counts[sm] || 0}
                        rowsByVehicle={grouped[sm] || {}}
                        onCreateForMode={(presets) => onCreate({ serviceMode: sm, ...presets })}
                        onEdit={onEdit}
                        onToggle={onToggle}
                        onDelete={onDelete}
                    />
                ))}
            </div>
        </div>
    );
};

const ServiceModeCard = ({ serviceMode, count, rowsByVehicle, onCreateForMode, onEdit, onToggle, onDelete }) => {
    const theme = SERVICE_THEME[serviceMode] || SERVICE_THEME.TAXI;
    const Icon = theme.icon;
    const presentVehicles = VEHICLE_TYPES.filter(vt => (rowsByVehicle[vt] || []).length > 0);
    const allRows = presentVehicles.flatMap(vt => rowsByVehicle[vt]);

    return (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            {/* Banner */}
            <div className={`bg-gradient-to-r ${theme.gradient} px-5 py-4 text-white flex items-center justify-between`}>
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-white/20 backdrop-blur flex items-center justify-center">
                        <Icon className="h-5 w-5" />
                    </div>
                    <div>
                        <h3 className="font-bold text-lg">{serviceMode}</h3>
                        <p className="text-xs text-white/80">{theme.label} · {count} rate{count === 1 ? '' : 's'}</p>
                    </div>
                </div>
                <button
                    onClick={() => onCreateForMode({})}
                    className="rounded-lg bg-white/20 hover:bg-white/30 backdrop-blur px-3 py-1.5 text-sm font-semibold transition-colors flex items-center gap-1">
                    <PlusIcon className="h-4 w-4" /> Add rate
                </button>
            </div>

            {/* Body */}
            {count === 0 ? (
                <div className="p-8 text-center">
                    <div className={`inline-flex w-12 h-12 rounded-full ${theme.bg} items-center justify-center mb-3`}>
                        <Icon className={`h-6 w-6 ${theme.text}`} />
                    </div>
                    <h4 className="font-semibold text-gray-900 mb-1">No {serviceMode.toLowerCase()} rates yet</h4>
                    <p className="text-sm text-gray-500 mb-4">
                        Add your first rate so the passenger app can quote {theme.label.toLowerCase()}.
                    </p>
                    <Button onClick={() => onCreateForMode({})}>
                        <PlusIcon className="h-4 w-4 mr-1" /> Add first {serviceMode.toLowerCase()} rate
                    </Button>
                </div>
            ) : (
                <div className="p-4 space-y-3">
                    {presentVehicles.map(vt => (
                        <VehicleGroup
                            key={vt}
                            vehicleType={vt}
                            rows={rowsByVehicle[vt]}
                            theme={theme}
                            onEdit={onEdit}
                            onToggle={onToggle}
                            onDelete={onDelete}
                        />
                    ))}
                    {/* footer ribbon */}
                    <div className="text-xs text-gray-500 pt-2 border-t border-gray-100">
                        {allRows.length} row{allRows.length === 1 ? '' : 's'} across {presentVehicles.length} vehicle type{presentVehicles.length === 1 ? '' : 's'}
                    </div>
                </div>
            )}
        </div>
    );
};

const VehicleGroup = ({ vehicleType, rows, theme, onEdit, onToggle, onDelete }) => (
    <div className="rounded-lg border border-gray-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2 bg-gray-50 border-b border-gray-200">
            <div className="flex items-center gap-2">
                <TruckIcon className="h-4 w-4 text-gray-500" />
                <span className="font-semibold text-sm text-gray-800">{vehicleType}</span>
                <span className="text-xs text-gray-500">· {rows.length} variant{rows.length === 1 ? '' : 's'}</span>
            </div>
        </div>
        <div className="divide-y divide-gray-100">
            {rows.map(t => (
                <RateRow key={t.id} t={t} theme={theme} onEdit={onEdit} onToggle={onToggle} onDelete={onDelete} />
            ))}
        </div>
    </div>
);

const RateRow = ({ t, theme, onEdit, onToggle, onDelete }) => {
    const window =
        t.activeTimeStart && t.activeTimeEnd
            ? `${t.activeTimeStart}–${t.activeTimeEnd}${t.activeDays ? ` · ${formatDays(t.activeDays)}` : ''}`
            : 'Always on';
    return (
        <div className={`flex items-center gap-4 px-4 py-3 ${!t.isActive ? 'opacity-60' : ''}`}>
            {/* Kind chip */}
            <span className={`shrink-0 inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide border ${KIND_BADGE[t.tariffKind] || KIND_BADGE.STANDARD}`}>
                {t.tariffKind || 'STANDARD'}
            </span>

            {/* Rate breakdown — every metric goes through the global
                currency formatter so a row's `t.currency` field (or its
                absence) doesn't leak through. The QAR fallback that was
                here is gone — we always show the company's billing
                currency, set once at app boot from /owner/settings. */}
            <div className="flex-1 min-w-0 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1 text-xs">
                <Metric label="Base"     value={formatAmount(t.baseFare)} />
                <Metric label="Per km"   value={formatAmount(t.perKmRate)} />
                <Metric label="Per min"  value={formatAmount(t.perMinuteRate)} />
                <Metric label="Minimum"  value={formatAmount(t.minimumFare)} />
            </div>

            {/* Window + actions */}
            <div className="hidden md:flex items-center gap-2 text-xs text-gray-500 min-w-0">
                <ClockIcon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{window}</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
                <IconBtn onClick={() => onToggle(t.id)} title={t.isActive ? 'Disable' : 'Enable'} active={t.isActive}>
                    <PowerIcon className="h-4 w-4" />
                </IconBtn>
                <IconBtn onClick={() => onEdit(t)} title="Edit" tone="blue">
                    <PencilIcon className="h-4 w-4" />
                </IconBtn>
                <IconBtn onClick={() => onDelete(t)} title="Disable / delete" tone="red">
                    <TrashIcon className="h-4 w-4" />
                </IconBtn>
            </div>
        </div>
    );
};

const Metric = ({ label, value }) => (
    <div className="min-w-0">
        <div className="text-[10px] uppercase tracking-wide text-gray-400">{label}</div>
        <div className="font-semibold text-gray-900 truncate">{value}</div>
    </div>
);

const IconBtn = ({ onClick, title, children, active, tone }) => {
    const toneCls =
        tone === 'red'  ? 'text-gray-400 hover:text-red-600 hover:bg-red-50' :
        tone === 'blue' ? 'text-gray-400 hover:text-blue-600 hover:bg-blue-50' :
        active          ? 'text-emerald-600 hover:bg-emerald-50' :
                          'text-gray-400 hover:text-gray-700 hover:bg-gray-100';
    return (
        <button type="button" onClick={onClick} title={title}
            className={`p-1.5 rounded-md transition-colors ${toneCls}`}>
            {children}
        </button>
    );
};

const formatDays = (mask) => {
    if (!mask) return 'all days';
    const labels = mask.split('').sort().map(d => DAY_OPTIONS.find(x => x.digit === d)?.label).filter(Boolean);
    return labels.join(' ');
};

/* ══════════════════════════════════════════════════════════════════
 * Zone-bound panel — keeps the original card grid but in a polished box
 * ══════════════════════════════════════════════════════════════════ */
const ZoneBoundPanel = ({ loading, tariffs, linkedTariffs, getLinkedZoneCount, onCreate, onEdit, onDelete, onToggle }) => {
    if (loading) return <LoadingSpinner />;
    return (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="bg-gradient-to-r from-sky-500 to-blue-600 px-5 py-4 text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-white/20 backdrop-blur flex items-center justify-center">
                        <MapPinIcon className="h-5 w-5" />
                    </div>
                    <div>
                        <h3 className="font-bold text-lg">Zone-bound tariffs</h3>
                        <p className="text-xs text-white/80">Linked to service zones · {linkedTariffs.length} active</p>
                    </div>
                </div>
                <button
                    onClick={onCreate}
                    className="rounded-lg bg-white/20 hover:bg-white/30 backdrop-blur px-3 py-1.5 text-sm font-semibold transition-colors flex items-center gap-1">
                    <PlusIcon className="h-4 w-4" /> Create tariff
                </button>
            </div>

            <div className="p-5">
                {linkedTariffs.length === 0 ? (
                    <div className="text-center py-10">
                        <div className="inline-flex w-12 h-12 rounded-full bg-sky-50 items-center justify-center mb-3">
                            <CurrencyDollarIcon className="h-6 w-6 text-sky-600" />
                        </div>
                        <h4 className="font-semibold text-gray-900 mb-1">No tariffs linked to zones</h4>
                        <p className="text-sm text-gray-500 mb-4">
                            {tariffs.length > 0
                                ? `You have ${tariffs.length} tariff${tariffs.length === 1 ? '' : 's'} created — link one to a zone from the Zones tab to see it here.`
                                : 'Create your first tariff to set pricing for ad-hoc rides.'}
                        </p>
                        <Button onClick={onCreate}>
                            <PlusIcon className="h-4 w-4 mr-1" /> Create tariff
                        </Button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {linkedTariffs.map((tariff) => (
                            <TariffCard
                                key={tariff.id}
                                tariff={tariff}
                                linkedZoneCount={getLinkedZoneCount(tariff.id)}
                                onEdit={() => onEdit(tariff)}
                                onDelete={() => onDelete(tariff.id)}
                                onToggleStatus={() => onToggle(tariff.id)}
                            />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

const TariffCard = ({ tariff, linkedZoneCount, onEdit, onDelete, onToggleStatus }) => (
    <div className="bg-gradient-to-br from-white to-gray-50 rounded-lg border border-gray-200 p-4 hover:shadow-md transition-shadow">
        <div className="flex items-start justify-between mb-3">
            <div className="min-w-0">
                <h3 className="text-base font-semibold text-gray-900 truncate">{tariff.name}</h3>
                {tariff.description && (
                    <p className="text-xs text-gray-500 mt-0.5 truncate">{tariff.description}</p>
                )}
            </div>
            <button
                onClick={onToggleStatus}
                className={`p-1.5 rounded-md ${tariff.isActive ? 'text-emerald-600 hover:bg-emerald-50' : 'text-gray-400 hover:bg-gray-100'}`}
                title={tariff.isActive ? 'Active' : 'Inactive'}>
                <PowerIcon className="h-4 w-4" />
            </button>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-3 text-xs">
            <Metric label="Base"     value={formatAmount(tariff.baseFare)} />
            <Metric label="Per km"   value={formatAmount(tariff.perKmRate)} />
            <Metric label="Per min"  value={formatAmount(tariff.perMinuteRate)} />
            <Metric label="Minimum"  value={formatAmount(tariff.minimumFare)} />
        </div>

        <div className="flex items-center justify-between text-xs text-gray-500 pt-2 border-t border-gray-100">
            <span className="inline-flex items-center gap-1">
                <MapPinIcon className="h-3.5 w-3.5" />
                {linkedZoneCount} zone{linkedZoneCount !== 1 ? 's' : ''}
            </span>
            <div className="flex items-center gap-1">
                <IconBtn onClick={onEdit} title="Edit" tone="blue">
                    <PencilIcon className="h-4 w-4" />
                </IconBtn>
                <IconBtn onClick={onDelete} title="Delete" tone="red">
                    <TrashIcon className="h-4 w-4" />
                </IconBtn>
            </div>
        </div>
    </div>
);

/* ══════════════════════════════════════════════════════════════════
 * Section primitive — used inside both modals
 * ══════════════════════════════════════════════════════════════════ */
const Section = ({ icon: Icon, title, hint, children }) => (
    <div className="rounded-lg border border-gray-200 bg-white">
        <div className="flex items-center gap-2 px-4 py-2.5 border-b border-gray-100 bg-gray-50">
            {Icon && <Icon className="h-4 w-4 text-gray-500" />}
            <div className="flex-1 min-w-0">
                <h4 className="text-sm font-semibold text-gray-900">{title}</h4>
                {hint && <p className="text-[11px] text-gray-500 truncate">{hint}</p>}
            </div>
        </div>
        <div className="p-4 space-y-3">{children}</div>
    </div>
);

const Field = ({ label, hint, required, children }) => (
    <div>
        <label className="block text-xs font-medium text-gray-700 mb-1">
            {label} {required && <span className="text-red-500">*</span>}
        </label>
        {children}
        {hint && <p className="text-[11px] text-gray-500 mt-1">{hint}</p>}
    </div>
);

const baseInputCls =
    'w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500';

const NumInput = ({ value, onChange, ...rest }) => (
    <input type="number" step="0.01" value={value}
        onChange={(e) => onChange(e.target.value)}
        className={baseInputCls} {...rest} />
);

/* ══════════════════════════════════════════════════════════════════
 * Customer pricing modal — sectioned for clarity
 * ══════════════════════════════════════════════════════════════════ */
const CustomerTariffModal = ({ isEditing, formData, setFormData, onSubmit, onClose }) => {
    const set = (patch) => setFormData(prev => ({ ...prev, ...patch }));
    const theme = SERVICE_THEME[formData.serviceMode] || SERVICE_THEME.TAXI;
    const Icon = theme.icon;

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-start justify-center z-50 overflow-y-auto py-6">
            <form onSubmit={onSubmit} className="bg-gray-50 rounded-xl shadow-2xl w-full max-w-3xl mx-4 overflow-hidden">
                {/* Header */}
                <div className={`bg-gradient-to-r ${theme.gradient} px-6 py-4 text-white flex items-center justify-between`}>
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-white/20 backdrop-blur flex items-center justify-center">
                            <Icon className="h-5 w-5" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold">
                                {isEditing ? 'Edit customer tariff' : 'New customer tariff'}
                            </h3>
                            <p className="text-xs text-white/80">
                                Drives the price the passenger app quotes for this combo
                            </p>
                        </div>
                    </div>
                    <button type="button" onClick={onClose}
                        className="rounded-lg w-8 h-8 flex items-center justify-center hover:bg-white/15 transition-colors">
                        <span className="text-xl leading-none">×</span>
                    </button>
                </div>

                <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
                    {/* SERVICE & VEHICLE */}
                    <Section icon={TruckIcon} title="Service & vehicle" hint="What this rate applies to">
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Service" required>
                                <select value={formData.serviceMode}
                                    onChange={e => set({ serviceMode: e.target.value })} className={baseInputCls}>
                                    {SERVICE_MODES.map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </Field>
                            <Field label="Vehicle" required>
                                <select value={formData.vehicleType}
                                    onChange={e => set({ vehicleType: e.target.value })} className={baseInputCls}>
                                    {VEHICLE_TYPES.map(v => <option key={v} value={v}>{v}</option>)}
                                </select>
                            </Field>
                            <Field label="Kind" hint="STANDARD is the default; PEAK / NIGHT outrank it during their windows">
                                <select value={formData.tariffKind}
                                    onChange={e => set({ tariffKind: e.target.value })} className={baseInputCls}>
                                    {TARIFF_KINDS.map(k => <option key={k} value={k}>{k}</option>)}
                                </select>
                            </Field>
                            <Field label="Currency">
                                <input value={formData.currency} maxLength={3}
                                    onChange={e => set({ currency: e.target.value.toUpperCase() })}
                                    className={baseInputCls} />
                            </Field>
                        </div>
                    </Section>

                    {/* PRICING */}
                    <Section icon={CurrencyDollarIcon} title="Pricing" hint="Core fare formula">
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Base fare" required>
                                <NumInput value={formData.baseFare} onChange={v => set({ baseFare: v })} required />
                            </Field>
                            <Field label="Per km" required>
                                <NumInput value={formData.perKmRate} onChange={v => set({ perKmRate: v })} required />
                            </Field>
                            <Field label="Per minute" required>
                                <NumInput value={formData.perMinuteRate} onChange={v => set({ perMinuteRate: v })} required />
                            </Field>
                            <Field label="Minimum fare" required>
                                <NumInput value={formData.minimumFare} onChange={v => set({ minimumFare: v })} required />
                            </Field>
                        </div>
                    </Section>

                    {/* FEES */}
                    <Section icon={TagIcon} title="Fees & taxes" hint="Optional add-ons">
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Booking fee">
                                <NumInput value={formData.bookingFee} onChange={v => set({ bookingFee: v })} />
                            </Field>
                            <Field label="Airport fee">
                                <NumInput value={formData.airportFee} onChange={v => set({ airportFee: v })} />
                            </Field>
                            <Field label="Waiting / min">
                                <NumInput value={formData.waitingFeePerMinute} onChange={v => set({ waitingFeePerMinute: v })} />
                            </Field>
                            <Field label="Tax rate" hint="Decimal, e.g. 0.05 = 5%">
                                <NumInput value={formData.taxRate} onChange={v => set({ taxRate: v })} />
                            </Field>
                        </div>
                    </Section>

                    {/* WINDOW */}
                    <Section icon={ClockIcon} title="When does it apply?" hint="Leave empty for always-on">
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Active from (HH:MM)">
                                <input value={formData.activeTimeStart}
                                    onChange={e => set({ activeTimeStart: e.target.value })}
                                    placeholder="07:00" className={baseInputCls} />
                            </Field>
                            <Field label="Active until (HH:MM)" hint="Crosses midnight when end < start">
                                <input value={formData.activeTimeEnd}
                                    onChange={e => set({ activeTimeEnd: e.target.value })}
                                    placeholder="09:00" className={baseInputCls} />
                            </Field>
                        </div>
                        <Field label="Active days" hint="Empty = every day">
                            <div className="flex gap-2 flex-wrap">
                                {DAY_OPTIONS.map(({ digit, label }) => {
                                    const on = (formData.activeDays || '').includes(digit);
                                    return (
                                        <button
                                            type="button"
                                            key={digit}
                                            onClick={() => {
                                                const cur = (formData.activeDays || '').split('');
                                                const next = on ? cur.filter(d => d !== digit) : [...cur, digit].sort();
                                                set({ activeDays: next.join('') });
                                            }}
                                            className={`px-3 py-1.5 rounded-md text-sm border transition-colors ${
                                                on ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-gray-300 text-gray-700 hover:border-gray-400'
                                            }`}>
                                            {label}
                                        </button>
                                    );
                                })}
                            </div>
                        </Field>
                    </Section>

                    {/* SETTINGS */}
                    <Section icon={InformationCircleIcon} title="Settings">
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Priority (override)" hint="Auto-derived from kind unless set">
                                <NumInput value={formData.priority} onChange={v => set({ priority: v })} />
                            </Field>
                            <Field label="Status">
                                <label className="flex items-center gap-2 mt-2 text-sm text-gray-700 cursor-pointer">
                                    <input type="checkbox" checked={formData.isActive}
                                        onChange={e => set({ isActive: e.target.checked })}
                                        className="h-4 w-4 text-blue-600 rounded" />
                                    Enabled — passenger app can quote this
                                </label>
                            </Field>
                        </div>
                        <Field label="Internal note (optional)">
                            <input value={formData.description}
                                onChange={e => set({ description: e.target.value })}
                                placeholder="Ramadan special / festival pricing / …"
                                className={baseInputCls} />
                        </Field>
                    </Section>
                </div>

                <div className="p-4 border-t border-gray-200 bg-white flex justify-end gap-2">
                    <Button variant="secondary" onClick={onClose}>Cancel</Button>
                    <Button onClick={onSubmit} type="submit">
                        {isEditing ? 'Save changes' : 'Create tariff'}
                    </Button>
                </div>
            </form>
        </div>
    );
};

/* ══════════════════════════════════════════════════════════════════
 * Legacy zone-bound modal — kept simple, sectioned for consistency
 * ══════════════════════════════════════════════════════════════════ */
const LegacyTariffModal = ({ isEditing, formData, setFormData, onSubmit, onClose }) => {
    const set = (field, value) => setFormData(prev => ({ ...prev, [field]: value }));
    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-start justify-center z-50 overflow-y-auto py-6">
            <form onSubmit={onSubmit} className="bg-gray-50 rounded-xl shadow-2xl w-full max-w-2xl mx-4 overflow-hidden">
                <div className="bg-gradient-to-r from-sky-500 to-blue-600 px-6 py-4 text-white flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-white/20 backdrop-blur flex items-center justify-center">
                            <MapPinIcon className="h-5 w-5" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold">
                                {isEditing ? 'Edit zone-bound tariff' : 'Create zone-bound tariff'}
                            </h3>
                            <p className="text-xs text-white/80">Used by dispatch + driver app for street-hail rides</p>
                        </div>
                    </div>
                    <button type="button" onClick={onClose}
                        className="rounded-lg w-8 h-8 flex items-center justify-center hover:bg-white/15 transition-colors">
                        <span className="text-xl leading-none">×</span>
                    </button>
                </div>

                <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
                    <Section icon={InformationCircleIcon} title="Identity">
                        <Field label="Name" required>
                            <input type="text" value={formData.name}
                                onChange={(e) => set('name', e.target.value)}
                                className={baseInputCls}
                                placeholder="e.g. Standard rate, Airport rate" required />
                        </Field>
                        <Field label="Description">
                            <textarea value={formData.description}
                                onChange={(e) => set('description', e.target.value)}
                                className={baseInputCls} rows="2"
                                placeholder="Optional description" />
                        </Field>
                    </Section>

                    <Section icon={CurrencyDollarIcon} title="Pricing">
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Base fare" required>
                                <NumInput value={formData.baseFare} onChange={(v) => set('baseFare', v)} required />
                            </Field>
                            <Field label="Per km rate" required>
                                <NumInput value={formData.perKmRate} onChange={(v) => set('perKmRate', v)} required />
                            </Field>
                            <Field label="Per minute" required>
                                <NumInput value={formData.perMinuteRate} onChange={(v) => set('perMinuteRate', v)} required />
                            </Field>
                            <Field label="Minimum fare" required>
                                <NumInput value={formData.minimumFare} onChange={(v) => set('minimumFare', v)} required />
                            </Field>
                        </div>
                    </Section>

                    <Section icon={TagIcon} title="Additional fees" hint="Optional">
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Waiting fee">
                                <NumInput value={formData.waitingFee} onChange={(v) => set('waitingFee', v)} />
                            </Field>
                            <Field label="Airport fee">
                                <NumInput value={formData.airportFee} onChange={(v) => set('airportFee', v)} />
                            </Field>
                            <Field label="Toll fee">
                                <NumInput value={formData.tollFee} onChange={(v) => set('tollFee', v)} />
                            </Field>
                            <Field label="Extra stop fee">
                                <NumInput value={formData.extraStopFee} onChange={(v) => set('extraStopFee', v)} />
                            </Field>
                        </div>
                    </Section>
                </div>

                <div className="p-4 border-t border-gray-200 bg-white flex justify-end gap-2">
                    <Button variant="secondary" onClick={onClose}>Cancel</Button>
                    <Button onClick={onSubmit} type="submit">
                        {isEditing ? 'Update tariff' : 'Create tariff'}
                    </Button>
                </div>
            </form>
        </div>
    );
};

export default SimplifiedTariffManager;
