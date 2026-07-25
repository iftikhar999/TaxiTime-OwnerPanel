import {
    ArrowPathIcon,
    BanknotesIcon,
    CheckCircleIcon,
    ChartBarIcon,
    CreditCardIcon,
    CurrencyPoundIcon,
    MagnifyingGlassIcon,
    StarIcon,
    TruckIcon,
    UserIcon,
    XMarkIcon,
} from '@heroicons/react/24/outline';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { driversAPI, settlementsAPI, settingsAPI } from '../services/api';
import { formatAmount as fmt, formatSigned as fmtSigned, useCurrency, setCurrencyFromCompany } from '../utils/currency';

/* ── Component ───────────────────────────────────────── */

const DriverEarnings = () => {
    const [balances, setBalances] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedDriver, setSelectedDriver] = useState(null);
    const [detailBalance, setDetailBalance] = useState(null);
    const [settlements, setSettlements] = useState([]);
    const [detailLoading, setDetailLoading] = useState(false);
    const [generateModal, setGenerateModal] = useState(false);
    const [generateDates, setGenerateDates] = useState({ start: '', end: '' });
    const [generating, setGenerating] = useState(false);

    const loadBalances = useCallback(async () => {
        try {
            setLoading(true);
            const res = await settlementsAPI.getAllBalances();
            setBalances(res.data || []);
        } catch (error) {
            toast.error('Failed to load driver balances');
            console.error(error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { loadBalances(); }, [loadBalances]);

    // App.js seeds the global currency on login from /owner/settings.
    // Subscribing here forces a re-render whenever it changes (e.g. the
    // owner edits their billingCurrency in Settings → balances reformat
    // immediately).
    useCurrency();
    // Belt-and-suspenders: re-fetch settings on this page in case App.js
    // didn't get a chance (deep-link, hot-reload). No-op when the global
    // is already set to the right code.
    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const res = await settingsAPI.getCompanySettings();
                if (!cancelled) setCurrencyFromCompany(res);
            } catch (_e) { /* keep current */ }
        })();
        return () => { cancelled = true; };
    }, []);

    const openDetail = async (driver) => {
        setSelectedDriver(driver);
        setDetailLoading(true);
        try {
            const [balRes, histRes] = await Promise.all([
                settlementsAPI.getDriverBalance(driver.userId || driver.driverId),
                settlementsAPI.getDriverHistory(driver.userId || driver.driverId, { limit: 20 }),
            ]);
            setDetailBalance(balRes.data);
            // Backend returns {success:true, settlements:[...], total, page, ...}
            // (see routes/owner-settlements.js → `res.json({success:true, ...result})`)
            // so the list lives at histRes.settlements — NOT histRes.data.
            setSettlements(histRes.settlements || histRes.data || []);
        } catch (err) {
            console.error('Detail load error:', err);
        } finally {
            setDetailLoading(false);
        }
    };

    const handleGenerate = async () => {
        if (!generateDates.start || !generateDates.end) return toast.error('Select date range');
        setGenerating(true);
        try {
            const driverId = selectedDriver?.userId || selectedDriver?.driverId;
            await settlementsAPI.generateSettlement(driverId, generateDates.start, generateDates.end);
            toast.success('Settlement generated');
            setGenerateModal(false);
            openDetail(selectedDriver); // refresh
            loadBalances();
        } catch (err) {
            toast.error('Failed to generate settlement');
            console.error(err);
        } finally {
            setGenerating(false);
        }
    };

    // Track which settlement IDs currently have a status mutation in flight
    // so we can disable the Approve/Pay button and prevent duplicate sends.
    const [pendingStatusIds, setPendingStatusIds] = useState(new Set());
    const handleStatusUpdate = async (settlementId, newStatus) => {
        if (pendingStatusIds.has(settlementId)) return; // double-click guard
        setPendingStatusIds((prev) => new Set(prev).add(settlementId));
        try {
            await settlementsAPI.updateStatus(settlementId, newStatus);
            toast.success(`Settlement marked as ${newStatus}`);
            openDetail(selectedDriver);
            loadBalances();
        } catch (err) {
            toast.error('Failed to update status');
        } finally {
            setPendingStatusIds((prev) => {
                const next = new Set(prev);
                next.delete(settlementId);
                return next;
            });
        }
    };

    // Release-payout modal state. Opening this lets the owner pick how the
    // funds are disbursed (CASH/STRIPE/BANK_TRANSFER), record a reference
    // number + note, and trigger the backend's /:settlementId/release
    // endpoint — which actually moves money (Stripe Connect) or audits the
    // disbursement (cash / bank transfer).
    const [releaseModal, setReleaseModal] = useState(null); // settlement or null
    const [releaseMethod, setReleaseMethod] = useState('CASH');
    const [releaseReference, setReleaseReference] = useState('');
    const [releaseNotes, setReleaseNotes] = useState('');
    const [releasing, setReleasing] = useState(false);

    const openReleaseModal = (settlement) => {
        setReleaseMethod('CASH');
        setReleaseReference('');
        setReleaseNotes('');
        setReleaseModal(settlement);
    };

    const submitRelease = async () => {
        if (!releaseModal) return;
        if (releasing) return; // double-click guard — server writes + Stripe calls are not idempotent client-side

        // Pre-flight: STRIPE payouts require the driver to have completed
        // Stripe Connect onboarding (stripeConnectAccountId set). If not,
        // the backend will fail silently / return a confusing error — catch
        // it here with a clear message instead.
        if (releaseMethod === 'STRIPE') {
            const stripeId =
                detailBalance?.config?.stripeConnectAccountId ||
                detailBalance?.stripeConnectAccountId ||
                selectedDriver?.stripeConnectAccountId;
            if (!stripeId) {
                toast.error('Driver has not completed Stripe Connect onboarding. Use CASH or BANK_TRANSFER instead.');
                return;
            }
        }

        setReleasing(true);
        try {
            const res = await settlementsAPI.releasePayout(
                releaseModal.id,
                releaseMethod,
                { reference: releaseReference || undefined, notes: releaseNotes || undefined }
            );
            const payout = res?.data?.payout;
            const method = res?.data?.method || releaseMethod;
            if (payout?.status === 'FAILED') {
                toast.error(`Payout failed: ${payout.failureReason || 'unknown error'}`);
            } else {
                toast.success(`Released ${fmt(Number(payout?.amount || 0))} via ${method}`);
            }
            setReleaseModal(null);
            await openDetail(selectedDriver);
            await loadBalances();
        } catch (err) {
            const msg = err?.response?.data?.message || err?.message || 'Release failed';
            toast.error(msg);
        } finally {
            setReleasing(false);
        }
    };

    const filtered = balances.filter((d) => {
        if (!searchTerm) return true;
        const term = searchTerm.toLowerCase();
        return (d.name || '').toLowerCase().includes(term) || (d.driverType || '').toLowerCase().includes(term);
    });

    // Totals
    const totalOwedByDrivers = filtered.reduce((s, d) => s + (d.currentPeriod?.driverOwesCompany || 0), 0);
    const totalOwedToDrivers = filtered.reduce((s, d) => s + (d.currentPeriod?.companyOwesDriver || 0), 0);
    const totalNet = filtered.reduce((s, d) => s + (d.runningBalance || 0), 0);
    const totalTrips = filtered.reduce((s, d) => s + (d.currentPeriod?.totalTrips || 0), 0);

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Settlements & Earnings</h1>
                    <p className="text-sm text-gray-500">Manage driver settlements, commissions, and payouts</p>
                </div>
                <button
                    onClick={loadBalances}
                    className="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700"
                >
                    <ArrowPathIcon className="h-4 w-4" />
                    Refresh
                </button>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <SCard
                    icon={<CurrencyPoundIcon className="h-5 w-5 text-red-600" />}
                    label="Drivers Owe Company"
                    value={fmt(totalOwedByDrivers)}
                    bg="bg-red-50"
                />
                <SCard
                    icon={<BanknotesIcon className="h-5 w-5 text-green-600" />}
                    label="Company Owes Drivers"
                    value={fmt(totalOwedToDrivers)}
                    bg="bg-green-50"
                />
                <SCard
                    icon={<ChartBarIcon className="h-5 w-5 text-blue-600" />}
                    label="Net Balance"
                    value={fmtSigned(totalNet)}
                    bg="bg-blue-50"
                />
                <SCard
                    icon={<TruckIcon className="h-5 w-5 text-amber-600" />}
                    label="Total Trips (Period)"
                    value={totalTrips}
                    bg="bg-amber-50"
                />
            </div>

            {/* Search */}
            <div className="relative max-w-md">
                <MagnifyingGlassIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                    type="text"
                    placeholder="Search drivers..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-4 text-sm focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
                />
            </div>

            {/* Drivers Balance Table */}
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                {loading ? (
                    <div className="flex items-center justify-center py-16">
                        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-600 border-t-transparent" />
                        <span className="ml-3 text-sm text-gray-500">Loading balances...</span>
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="py-16 text-center text-sm text-gray-500">No drivers found</div>
                ) : (
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Driver</th>
                                <th className="px-4 py-3 text-center text-xs font-medium uppercase text-gray-500">Type</th>
                                <th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">Trips</th>
                                <th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">Total Fare</th>
                                <th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">Commission / Pay</th>
                                <th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">Net Balance</th>
                                <th className="px-4 py-3 text-center text-xs font-medium uppercase text-gray-500">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {filtered.map((d) => (
                                <tr key={d.driverId || d.userId} className="hover:bg-gray-50 transition-colors">
                                    <td className="whitespace-nowrap px-4 py-3">
                                        <div className="flex items-center gap-3">
                                            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-100 text-sm font-bold text-primary-700">
                                                {(d.name || 'D')[0].toUpperCase()}
                                            </div>
                                            <div>
                                                <p className="text-sm font-medium text-gray-900">{d.name || 'Driver'}</p>
                                                <p className="text-xs text-gray-500">{d.commissionPct ? `${d.commissionPct}% comm` : ''}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-3 text-center">
                                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                            d.driverType === 'EMPLOYEE' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'
                                        }`}>
                                            {d.driverType || 'CONTRACTOR'}
                                        </span>
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-3 text-right text-sm font-medium text-gray-700">
                                        {d.currentPeriod?.totalTrips || 0}
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-3 text-right text-sm text-gray-700">
                                        {fmt(d.currentPeriod?.totalFare || 0)}
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-3 text-right text-sm font-medium text-orange-600">
                                        {fmt(d.driverType === 'EMPLOYEE'
                                            ? d.currentPeriod?.fixedPayTotal || 0
                                            : d.currentPeriod?.commissionAmount || 0)}
                                    </td>
                                    <td className={`whitespace-nowrap px-4 py-3 text-right text-sm font-bold ${
                                        (d.runningBalance || 0) >= 0 ? 'text-green-600' : 'text-red-600'
                                    }`}>
                                        {fmtSigned(d.runningBalance || 0)}
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-3 text-center">
                                        <button
                                            onClick={() => openDetail(d)}
                                            className="rounded-lg bg-primary-50 px-3 py-1.5 text-xs font-medium text-primary-700 hover:bg-primary-100"
                                        >
                                            Manage
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {/* ── Driver Detail / Settlements Drawer ── */}
            {selectedDriver && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
                    <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
                        <button
                            onClick={() => { setSelectedDriver(null); setDetailBalance(null); setSettlements([]); }}
                            className="absolute right-4 top-4 text-gray-400 hover:text-gray-600"
                        >
                            <XMarkIcon className="h-5 w-5" />
                        </button>

                        {detailLoading ? (
                            <div className="flex items-center justify-center py-12">
                                <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary-600 border-t-transparent" />
                            </div>
                        ) : detailBalance ? (
                            <>
                                <div className="mb-5 flex items-center gap-4">
                                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-100 text-xl font-bold text-primary-700">
                                        {(selectedDriver.name || 'D')[0].toUpperCase()}
                                    </div>
                                    <div>
                                        <h2 className="text-xl font-bold text-gray-900">{selectedDriver.name || 'Driver'}</h2>
                                        <p className="text-sm text-gray-500">
                                            {detailBalance.config?.driverType || 'CONTRACTOR'} · {detailBalance.config?.commissionPct}% comm · Payout {detailBalance.config?.payoutFrequency}
                                        </p>
                                    </div>
                                </div>

                                {/* Live Balance Summary */}
                                <div className="grid grid-cols-3 gap-3 mb-5">
                                    <div className="rounded-xl bg-red-50 p-4 text-center">
                                        <p className="text-lg font-bold text-red-700">{fmt(detailBalance.currentPeriod?.driverOwesCompany || 0)}</p>
                                        <p className="text-xs font-medium text-red-600">Driver Owes</p>
                                    </div>
                                    <div className="rounded-xl bg-green-50 p-4 text-center">
                                        <p className="text-lg font-bold text-green-700">{fmt(detailBalance.currentPeriod?.companyOwesDriver || 0)}</p>
                                        <p className="text-xs font-medium text-green-600">Company Owes</p>
                                    </div>
                                    <div className={`rounded-xl p-4 text-center ${(detailBalance.runningBalance || 0) >= 0 ? 'bg-green-50' : 'bg-red-50'}`}>
                                        <p className={`text-lg font-bold ${(detailBalance.runningBalance || 0) >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                                            {fmtSigned(detailBalance.runningBalance || 0)}
                                        </p>
                                        <p className="text-xs font-medium text-gray-600">Net Balance</p>
                                    </div>
                                </div>

                                {/* Generate Settlement Button */}
                                <div className="mb-5 flex gap-2">
                                    <button
                                        onClick={() => {
                                            const now = new Date();
                                            const weekAgo = new Date(now);
                                            weekAgo.setDate(weekAgo.getDate() - 7);
                                            setGenerateDates({
                                                start: weekAgo.toISOString().split('T')[0],
                                                end: now.toISOString().split('T')[0],
                                            });
                                            setGenerateModal(true);
                                        }}
                                        className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700"
                                    >
                                        Generate Settlement
                                    </button>
                                </div>

                                {/* Generate Settlement Inline Form */}
                                {generateModal && (
                                    <div className="mb-5 rounded-lg border border-primary-200 bg-primary-50 p-4">
                                        <h4 className="text-sm font-semibold text-gray-700 mb-3">Generate Settlement</h4>
                                        <div className="flex gap-3 items-end">
                                            <div>
                                                <label className="block text-xs text-gray-500 mb-1">From</label>
                                                <input
                                                    type="date"
                                                    value={generateDates.start}
                                                    onChange={(e) => setGenerateDates(p => ({ ...p, start: e.target.value }))}
                                                    className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs text-gray-500 mb-1">To</label>
                                                <input
                                                    type="date"
                                                    value={generateDates.end}
                                                    onChange={(e) => setGenerateDates(p => ({ ...p, end: e.target.value }))}
                                                    className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
                                                />
                                            </div>
                                            <button
                                                onClick={handleGenerate}
                                                disabled={generating}
                                                className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50"
                                            >
                                                {generating ? 'Generating...' : 'Generate'}
                                            </button>
                                            <button
                                                onClick={() => setGenerateModal(false)}
                                                className="rounded-lg bg-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-300"
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {/* Settlement History */}
                                <h3 className="text-sm font-semibold text-gray-700 mb-3">Settlement History</h3>
                                {settlements.length === 0 ? (
                                    <p className="text-sm text-gray-500 mb-4">No settlements yet</p>
                                ) : (
                                    <div className="space-y-2 mb-4">
                                        {settlements.map((s) => (
                                            <div key={s.id} className="rounded-lg border border-gray-200 p-3 flex items-center gap-3">
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-sm font-medium text-gray-900">
                                                        {new Date(s.periodStart).toLocaleDateString()} – {new Date(s.periodEnd).toLocaleDateString()}
                                                    </p>
                                                    <p className="text-xs text-gray-500">
                                                        {s.totalTrips} trips · {s.periodType} · Cash {fmt(parseFloat(s.cashCollected || 0))} · Card {fmt(parseFloat(s.cardTotal || 0))}
                                                    </p>
                                                </div>
                                                <div className="text-right">
                                                    <p className={`text-sm font-bold ${parseFloat(s.netBalance) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                                        {fmtSigned(parseFloat(s.netBalance || 0))}
                                                    </p>
                                                    <StatusBadge status={s.status} />
                                                </div>
                                                <div className="flex gap-1">
                                                    {s.status === 'PENDING' && (
                                                        <button
                                                            onClick={() => handleStatusUpdate(s.id, 'APPROVED')}
                                                            disabled={pendingStatusIds.has(s.id)}
                                                            className="rounded bg-blue-100 px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-200 disabled:opacity-50 disabled:cursor-not-allowed"
                                                            title="Approve (no funds move)"
                                                        >
                                                            {pendingStatusIds.has(s.id) ? '…' : 'Approve'}
                                                        </button>
                                                    )}
                                                    {(s.status === 'PENDING' || s.status === 'APPROVED') && (
                                                        <button
                                                            onClick={() => openReleaseModal(s)}
                                                            disabled={releasing && releaseModal?.id === s.id}
                                                            className="rounded bg-green-100 px-2 py-1 text-xs font-medium text-green-700 hover:bg-green-200 disabled:opacity-50 disabled:cursor-not-allowed"
                                                            title="Release funds: cash, Stripe Connect, or bank transfer"
                                                        >
                                                            Release…
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </>
                        ) : (
                            <p className="text-sm text-gray-500 py-8 text-center">No data available</p>
                        )}
                    </div>
                </div>
            )}

            {/* ── Release Payout Modal ────────────────────────────── */}
            {releaseModal && (
                <div
                    className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
                    onClick={() => !releasing && setReleaseModal(null)}
                >
                    <div
                        className="w-full max-w-md bg-white rounded-2xl shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="p-5 border-b border-gray-100">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h3 className="text-lg font-bold text-gray-900">
                                        Release settlement
                                    </h3>
                                    <p className="text-xs text-gray-500 mt-0.5">
                                        Period {new Date(releaseModal.periodStart).toLocaleDateString()} – {new Date(releaseModal.periodEnd).toLocaleDateString()}
                                    </p>
                                </div>
                                <button
                                    onClick={() => !releasing && setReleaseModal(null)}
                                    className="rounded-full p-1 hover:bg-gray-100"
                                    disabled={releasing}
                                >
                                    <XMarkIcon className="w-5 h-5 text-gray-500" />
                                </button>
                            </div>
                            <div className="mt-3 rounded-lg bg-green-50 border border-green-200 p-3">
                                <p className="text-xs text-gray-600">Amount to release</p>
                                <p className="text-2xl font-bold text-green-700">
                                    {fmtSigned(parseFloat(releaseModal.netAmount ?? releaseModal.netBalance ?? 0))}
                                </p>
                            </div>
                        </div>

                        <div className="p-5 space-y-4">
                            {/* Method picker */}
                            <div>
                                <label className="text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                    Method
                                </label>
                                <div className="mt-2 grid grid-cols-3 gap-2">
                                    {[
                                        { key: 'CASH', label: 'Cash', hint: 'Handed off in person' },
                                        { key: 'STRIPE', label: 'Stripe', hint: 'Auto via Connect' },
                                        { key: 'BANK_TRANSFER', label: 'Bank', hint: 'Manual transfer' },
                                    ].map((m) => (
                                        <button
                                            key={m.key}
                                            type="button"
                                            disabled={releasing}
                                            onClick={() => setReleaseMethod(m.key)}
                                            className={`rounded-lg border-2 p-3 text-left transition ${
                                                releaseMethod === m.key
                                                    ? 'border-green-500 bg-green-50'
                                                    : 'border-gray-200 hover:border-gray-300'
                                            }`}
                                        >
                                            <p className={`text-sm font-bold ${
                                                releaseMethod === m.key ? 'text-green-700' : 'text-gray-700'
                                            }`}>{m.label}</p>
                                            <p className="text-[10px] text-gray-500 mt-0.5 leading-tight">{m.hint}</p>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Reference */}
                            <div>
                                <label className="text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                    Reference / Transaction # (optional)
                                </label>
                                <input
                                    type="text"
                                    value={releaseReference}
                                    onChange={(e) => setReleaseReference(e.target.value)}
                                    placeholder={
                                        releaseMethod === 'CASH'
                                            ? 'e.g. Receipt #12345'
                                            : releaseMethod === 'BANK_TRANSFER'
                                                ? 'e.g. Bank wire ref A1B2C3'
                                                : 'Auto-generated by Stripe'
                                    }
                                    disabled={releasing || releaseMethod === 'STRIPE'}
                                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:border-green-500 disabled:bg-gray-50"
                                />
                            </div>

                            {/* Notes */}
                            <div>
                                <label className="text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                    Notes (optional)
                                </label>
                                <textarea
                                    value={releaseNotes}
                                    onChange={(e) => setReleaseNotes(e.target.value)}
                                    rows={2}
                                    placeholder="Anything else to record…"
                                    disabled={releasing}
                                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:border-green-500"
                                />
                            </div>

                            {releaseMethod === 'STRIPE' && (
                                <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-blue-900">
                                    <strong>Stripe Connect payout:</strong> transfers directly to the
                                    driver's bank account. Requires the driver to have completed
                                    Stripe Connect onboarding. If the Connect account isn't set up,
                                    the request fails without touching the settlement.
                                </div>
                            )}
                        </div>

                        <div className="p-5 border-t border-gray-100 flex gap-2 justify-end">
                            <button
                                onClick={() => setReleaseModal(null)}
                                disabled={releasing}
                                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={submitRelease}
                                disabled={releasing}
                                className="rounded-lg bg-green-600 px-5 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50 flex items-center gap-2"
                            >
                                {releasing ? (
                                    <>
                                        <ArrowPathIcon className="w-4 h-4 animate-spin" />
                                        Releasing…
                                    </>
                                ) : (
                                    <>Release funds</>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

/* ── Sub-components ──────────────────────────────────── */

const SCard = ({ icon, label, value, bg }) => (
    <div className={`rounded-xl border border-gray-200 ${bg} p-4`}>
        <div className="flex items-center gap-3">
            {icon}
            <div>
                <p className="text-xs font-medium text-gray-500">{label}</p>
                <p className="text-xl font-bold text-gray-900">{value}</p>
            </div>
        </div>
    </div>
);

const StatusBadge = ({ status }) => {
    const map = {
        PENDING: 'bg-gray-100 text-gray-600',
        APPROVED: 'bg-blue-100 text-blue-700',
        PAID: 'bg-green-100 text-green-700',
        DISPUTED: 'bg-red-100 text-red-700',
    };
    return (
        <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${map[status] || map.PENDING}`}>
            {status}
        </span>
    );
};

export default DriverEarnings;
