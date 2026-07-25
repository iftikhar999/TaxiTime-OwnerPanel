import React, { useState, useEffect, useCallback } from 'react';
import {
    ChartBarIcon,
    ArrowPathIcon,
    FunnelIcon,
    ClipboardDocumentIcon,
    ArrowDownTrayIcon,
    MagnifyingGlassIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    LightBulbIcon,
} from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { reportPagesAPI } from '../services/api';
import { formatAmount, useCurrency } from '../utils/currency';

const today = () => new Date().toISOString().split('T')[0];

/* ══════════════════════════════════════════════
   MAIN COMPONENT
   ══════════════════════════════════════════════ */
const Reports = () => {
    const [tab, setTab] = useState('shift-reports');
    const [startDate, setStartDate] = useState(today());
    const [endDate, setEndDate] = useState(today());
    const [dateError, setDateError] = useState('');
    const [driverId, setDriverId] = useState('');
    const [channels, setChannels] = useState(['DISPATCH', 'PASSENGER_APP', 'WEB_WIDGET']);
    const [searchTerm, setSearchTerm] = useState('');
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState(null);
    // Service-type slicer — backend exposes this as ?serviceType= and maps
    // it onto the Job/Ride.serviceType column. 'all' means no filter.
    const [serviceType, setServiceType] = useState('all');

    // Validate date range — error if empty or end < start
    const validateDateRange = useCallback((s, e) => {
        if (!s || !e) return 'Start and end date are both required';
        if (new Date(e) < new Date(s)) return 'End date must be on or after start date';
        return '';
    }, []);

    // Apply a preset range like "today", "7d", "30d", "thisMonth"
    const applyPreset = (preset) => {
        const now = new Date();
        let s = new Date();
        const e = new Date();
        switch (preset) {
            case 'today': s = new Date(); break;
            case '7d': s.setDate(now.getDate() - 6); break;
            case '30d': s.setDate(now.getDate() - 29); break;
            case 'thisMonth': s = new Date(now.getFullYear(), now.getMonth(), 1); break;
            default: s = new Date();
        }
        const toStr = (d) => d.toISOString().split('T')[0];
        const newStart = toStr(s);
        const newEnd = toStr(e);
        setDateError(validateDateRange(newStart, newEnd));
        setStartDate(newStart);
        setEndDate(newEnd);
        setPage(1);
    };

    const fetchData = useCallback(async () => {
        const err = validateDateRange(startDate, endDate);
        if (err) {
            setDateError(err);
            setData(null);
            return;
        }
        setDateError('');
        setLoading(true);
        try {
            const params = { startDate, endDate, page, limit: tab === 'driver-summary' ? 200 : 30 };
            if (driverId) params.driverId = driverId;
            if (tab !== 'shift-reports' && tab !== 'driver-summary') {
                params.channel = channels.join(',');
            }
            if (serviceType && serviceType !== 'all') {
                params.serviceType = serviceType;
            }

            let result;
            switch (tab) {
                case 'shift-reports': result = await reportPagesAPI.getShiftReports(params); break;
                case 'closed-jobs': result = await reportPagesAPI.getClosedJobs(params); break;
                case 'driver-jobs': result = await reportPagesAPI.getDriverJobs(params); break;
                case 'driver-summary': result = await reportPagesAPI.getDriverSummary(params); break;
                default: result = null;
            }
            setData(result);
        } catch (err) {
            console.error('Report fetch error:', err);
            toast.error('Failed to load report');
        } finally {
            setLoading(false);
        }
    }, [tab, startDate, endDate, driverId, channels, serviceType, page, validateDateRange]);

    useEffect(() => { fetchData(); }, [fetchData]);
    useEffect(() => { setPage(1); setDriverId(''); }, [tab]);

    const toggleChannel = (ch) => {
        setChannels((prev) =>
            prev.includes(ch) ? prev.filter((c) => c !== ch) : [...prev, ch]
        );
    };

    // CSV Export
    const exportCSV = () => {
        if (!data?.data?.length) return;
        const rows = data.data;
        const headers = Object.keys(rows[0]).filter((k) => typeof rows[0][k] !== 'object');
        const csvContent = [
            headers.join(','),
            ...rows.map((r) => headers.map((h) => {
                const v = r[h];
                return typeof v === 'string' && v.includes(',') ? `"${v}"` : v ?? '';
            }).join(',')),
        ].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${tab}_${startDate}_${endDate}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success('CSV downloaded');
    };

    const copyToClipboard = () => {
        if (!data?.data?.length) return;
        const rows = data.data;
        const headers = Object.keys(rows[0]).filter((k) => typeof rows[0][k] !== 'object');
        const text = [
            headers.join('\t'),
            ...rows.map((r) => headers.map((h) => r[h] ?? '').join('\t')),
        ].join('\n');
        navigator.clipboard.writeText(text);
        toast.success('Copied to clipboard');
    };

    // Subscribe so any currency-code change re-renders the report tables.
    useCurrency();
    const fmt = (n) => formatAmount(n);
    const pagination = data?.pagination;
    const showChannelFilter = tab === 'closed-jobs' || tab === 'driver-jobs';

    const TABS = [
        { key: 'shift-reports', label: 'Shift Reports' },
        { key: 'closed-jobs', label: 'Closed Jobs' },
        { key: 'driver-jobs', label: 'Driver Jobs' },
        { key: 'driver-summary', label: 'Driver Summary' },
    ];

    const CHANNEL_OPTIONS = [
        { key: 'DISPATCH', label: 'Dispatch Console' },
        { key: 'PASSENGER_APP', label: 'Mobile App' },
        { key: 'WEB_WIDGET', label: 'Website' },
    ];

    return (
        <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
                    <p className="text-sm text-gray-500">Shift, job, and driver reports with analytics</p>
                </div>
                <button onClick={fetchData} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
                    <ArrowPathIcon className="h-4 w-4" /> Refresh
                </button>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 border-b border-gray-200 pb-0">
                {TABS.map((t) => (
                    <button
                        key={t.key}
                        onClick={() => setTab(t.key)}
                        className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                            tab === t.key
                                ? 'border-blue-600 text-blue-600'
                                : 'border-transparent text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            {/* Filters */}
            <div className="rounded-xl border border-gray-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-end gap-3">
                    {/* Driver filter (dropdown) for driver-jobs tab */}
                    {tab === 'driver-jobs' && data?.drivers && (
                        <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1">Driver</label>
                            <select
                                value={driverId}
                                onChange={(e) => { setDriverId(e.target.value); setPage(1); }}
                                className="rounded-lg border border-gray-300 py-2 px-3 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                            >
                                <option value="">All</option>
                                {data.drivers.map((d) => (
                                    <option key={d.id} value={d.id}>{d.name}</option>
                                ))}
                            </select>
                        </div>
                    )}
                    <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">From</label>
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => {
                                const v = e.target.value;
                                setStartDate(v);
                                setDateError(validateDateRange(v, endDate));
                            }}
                            max={endDate || undefined}
                            className={`rounded-lg border py-2 px-3 text-sm focus:ring-1 ${dateError ? 'border-red-400 focus:border-red-500 focus:ring-red-500' : 'border-gray-300 focus:border-blue-500 focus:ring-blue-500'}`}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">To</label>
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => {
                                const v = e.target.value;
                                setEndDate(v);
                                setDateError(validateDateRange(startDate, v));
                            }}
                            min={startDate || undefined}
                            className={`rounded-lg border py-2 px-3 text-sm focus:ring-1 ${dateError ? 'border-red-400 focus:border-red-500 focus:ring-red-500' : 'border-gray-300 focus:border-blue-500 focus:ring-blue-500'}`}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Service</label>
                        <select
                            value={serviceType}
                            onChange={(e) => { setServiceType(e.target.value); setPage(1); }}
                            className="rounded-lg border border-gray-300 py-2 px-3 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                        >
                            <option value="all">All services</option>
                            <option value="TAXI">Taxi</option>
                            <option value="DELIVERY">Delivery</option>
                            <option value="COURIER">Courier</option>
                        </select>
                    </div>
                    <div className="flex items-end gap-1 flex-wrap">
                        {[
                            { k: 'today', label: 'Today' },
                            { k: '7d', label: 'Last 7 days' },
                            { k: '30d', label: 'Last 30 days' },
                            { k: 'thisMonth', label: 'This month' },
                        ].map(p => (
                            <button
                                key={p.k}
                                type="button"
                                onClick={() => applyPreset(p.k)}
                                className="rounded-md bg-gray-100 hover:bg-gray-200 px-2 py-1 text-xs text-gray-700"
                            >
                                {p.label}
                            </button>
                        ))}
                    </div>
                    <button
                        onClick={() => { setPage(1); fetchData(); }}
                        disabled={!!dateError}
                        className="rounded-lg bg-green-600 px-5 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <FunnelIcon className="inline h-4 w-4 mr-1" /> FILTER
                    </button>
                </div>
                {dateError && (
                    <p className="text-xs text-red-600" role="alert">{dateError}</p>
                )}

                {/* Channel checkboxes */}
                {showChannelFilter && (
                    <div className="flex items-center gap-4">
                        {CHANNEL_OPTIONS.map((c) => (
                            <label key={c.key} className="inline-flex items-center gap-1.5 text-sm text-gray-700 cursor-pointer">
                                <input type="checkbox" checked={channels.includes(c.key)}
                                    onChange={() => toggleChannel(c.key)}
                                    className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
                                {c.label}
                            </label>
                        ))}
                    </div>
                )}

                {/* Copy / CSV / Print + Search */}
                <div className="flex items-center justify-between">
                    <div className="flex gap-2">
                        <button onClick={copyToClipboard} className="rounded border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
                            <ClipboardDocumentIcon className="inline h-3.5 w-3.5 mr-1" /> Copy
                        </button>
                        <button onClick={exportCSV} className="rounded border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
                            <ArrowDownTrayIcon className="inline h-3.5 w-3.5 mr-1" /> CSV
                        </button>
                        <button onClick={() => window.print()} className="rounded border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50">
                            Print
                        </button>
                    </div>
                    <div className="relative">
                        <MagnifyingGlassIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                        <input type="text" placeholder="Search..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
                            className="rounded-lg border border-gray-300 py-1.5 pl-8 pr-3 text-sm w-48 focus:border-blue-500 focus:ring-1 focus:ring-blue-500" />
                    </div>
                </div>
            </div>

            {/* Smart Analytics Banner */}
            {data?.analytics && !loading && (
                <AnalyticsBanner analytics={data.analytics} tab={tab} fmt={fmt} />
            )}

            {/* Table Content */}
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                {loading ? (
                    <div className="flex items-center justify-center py-16">
                        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
                        <span className="ml-3 text-sm text-gray-500">Loading report...</span>
                    </div>
                ) : (
                    <>
                        {tab === 'shift-reports' && <ShiftTable data={data} search={searchTerm} fmt={fmt} />}
                        {tab === 'closed-jobs' && <ClosedJobsTable data={data} search={searchTerm} fmt={fmt} />}
                        {tab === 'driver-jobs' && <DriverJobsTable data={data} search={searchTerm} fmt={fmt} />}
                        {tab === 'driver-summary' && <DriverSummaryTable data={data} search={searchTerm} fmt={fmt} />}
                    </>
                )}
            </div>

            {/* Pagination */}
            {pagination && pagination.totalPages > 1 && (
                <div className="flex items-center justify-between text-sm text-gray-600">
                    <span>Showing page {pagination.page} of {pagination.totalPages} · {pagination.total} entries</span>
                    <div className="flex gap-2">
                        <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}
                            className="inline-flex items-center gap-1 rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-200 disabled:opacity-50">
                            <ChevronLeftIcon className="h-3 w-3" /> Previous
                        </button>
                        <button disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)}
                            className="inline-flex items-center gap-1 rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-200 disabled:opacity-50">
                            Next <ChevronRightIcon className="h-3 w-3" />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

/* ══════════════════════════════════════════════
   ANALYTICS BANNER (Smart insights)
   ══════════════════════════════════════════════ */
const AnalyticsBanner = ({ analytics, tab, fmt }) => {
    let insights = [];
    if (tab === 'shift-reports') {
        insights = [
            `Avg ${analytics.avgHoursPerShift} hrs/shift`,
            `Avg ${analytics.avgTripsPerShift} trips/shift`,
            `${fmt(analytics.avgEarningsPerHour)}/hr earning rate`,
            analytics.busiestDriver !== '-' ? `Top driver: ${analytics.busiestDriver}` : null,
        ].filter(Boolean);
    } else if (tab === 'closed-jobs') {
        insights = [
            `Avg fare: ${fmt(analytics.avgFare)}`,
            analytics.totalMobilityJobs > 0 ? `${analytics.totalMobilityJobs} Total Mobility jobs (${fmt(analytics.totalMobilityValue)})` : null,
            ...Object.entries(analytics.paymentBreakdown || {}).map(([m, v]) => `${m}: ${v.count} jobs (${fmt(v.total)})`),
        ].filter(Boolean);
    } else if (tab === 'driver-summary') {
        insights = [
            `Avg ${analytics.avgJobsPerDriver} jobs/driver`,
            `Avg ${fmt(analytics.avgRevenuePerDriver)} revenue/driver`,
            `Avg fare: ${fmt(analytics.avgFarePerJob)}`,
            analytics.topDriver !== '-' ? `Top earner: ${analytics.topDriver} (${fmt(analytics.topDriverRevenue)})` : null,
            analytics.highPerformers > 0 ? `${analytics.highPerformers} high performers` : null,
            analytics.lowPerformers > 0 ? `⚠️ ${analytics.lowPerformers} below average` : null,
        ].filter(Boolean);
    }

    if (!insights.length) return null;

    return (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-3">
            <div className="flex items-start gap-2">
                <LightBulbIcon className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-blue-800">
                    {insights.map((i, idx) => (
                        <span key={idx} className="font-medium">{i}</span>
                    ))}
                </div>
            </div>
        </div>
    );
};

/* ══════════════════════════════════════════════
   TABLE: Shift Reports
   ══════════════════════════════════════════════ */
const ShiftTable = ({ data, search, fmt }) => {
    if (!data?.data?.length) return <Empty />;
    const rows = filterRows(data.data, search, ['driverName']);
    const t = data.totals || {};
    return (
        <>
            <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-green-600 text-white">
                    <tr>
                        {['Driver Name', 'Shift Date', 'Shift Start', 'Shift End', 'Hours', 'Trips', 'Distance', 'Earnings', 'Status'].map((h) => (
                            <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold uppercase">{h}</th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                    {rows.map((r) => (
                        <tr key={r.id} className="hover:bg-gray-50">
                            <td className="px-4 py-2.5 font-medium text-gray-900">{r.driverName}</td>
                            <td className="px-4 py-2.5 text-gray-700">{r.shiftDate}</td>
                            <td className="px-4 py-2.5 text-gray-700">{r.shiftStart}</td>
                            <td className="px-4 py-2.5 text-gray-700">{r.shiftEnd}</td>
                            <td className="px-4 py-2.5 text-right text-gray-700">{r.hours}</td>
                            <td className="px-4 py-2.5 text-right text-gray-700">{r.trips}</td>
                            <td className="px-4 py-2.5 text-right text-gray-700">{r.distance?.toFixed(1)}</td>
                            <td className="px-4 py-2.5 text-right font-medium text-green-700">{fmt(r.earnings)}</td>
                            <td className="px-4 py-2.5"><StatusPill status={r.status} /></td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <TotalsRow cells={[null, null, null, null, t.hours, t.trips, t.distance?.toFixed(1), fmt(t.earnings), null]} />
        </>
    );
};

/* ══════════════════════════════════════════════
   TABLE: Closed Jobs
   ══════════════════════════════════════════════ */
const ClosedJobsTable = ({ data, search, fmt }) => {
    if (!data?.data?.length) return <Empty />;
    const rows = filterRows(data.data, search, ['driverName', 'passengerName']);
    const t = data.totals || {};
    return (
        <>
            <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-green-600 text-white">
                    <tr>
                        {['Date Time', 'Passenger', 'Route', 'Driver', 'Cost', 'Price', 'Payment', 'Channel', 'Discount'].map((h) => (
                            <th key={h} className="px-3 py-2.5 text-left text-xs font-semibold uppercase">{h}</th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                    {rows.map((r) => (
                        <tr key={r.id} className="hover:bg-gray-50">
                            <td className="px-3 py-2 text-xs text-gray-700 whitespace-nowrap">{new Date(r.dateTime).toLocaleString()}</td>
                            <td className="px-3 py-2 text-xs text-gray-700">{r.passengerName || '-'}</td>
                            <td className="px-3 py-2 text-xs text-gray-600 max-w-[280px]">
                                <span className="block truncate">From: {r.route?.from}</span>
                                {r.route?.stops?.length > 0 && r.route.stops.map((s, i) => (
                                    <span key={i} className="block truncate text-amber-600">Stop {s.order || i + 1}: {s.address}</span>
                                ))}
                                <span className="block truncate">To: {r.route?.to}</span>
                            </td>
                            <td className="px-3 py-2 text-xs text-gray-700">{r.driverName}</td>
                            <td className="px-3 py-2 text-right text-xs font-medium text-gray-900">{fmt(r.cost)}</td>
                            <td className="px-3 py-2 text-right text-xs font-medium text-gray-900">{fmt(r.price)}</td>
                            <td className="px-3 py-2 text-xs text-gray-700">{r.paymentMethod}</td>
                            <td className="px-3 py-2 text-xs text-gray-500">{r.channel}</td>
                            <td className="px-3 py-2 text-right text-xs text-gray-500">{r.discount || 0}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <TotalsRow cells={[null, null, null, null, fmt(t.cost), fmt(t.price), null, null, null]} />
        </>
    );
};

/* ══════════════════════════════════════════════
   TABLE: Driver Jobs
   ══════════════════════════════════════════════ */
const DriverJobsTable = ({ data, search, fmt }) => {
    if (!data?.data?.length) return <Empty />;
    const rows = filterRows(data.data, search, ['driverName', 'passengerName']);
    const t = data.totals || {};
    return (
        <>
            <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-green-600 text-white">
                    <tr>
                        {['Date Time', 'Passenger', 'Route', 'Vehicle', 'Driver', 'Cost', 'Price', 'Payment', 'Currency'].map((h) => (
                            <th key={h} className="px-3 py-2.5 text-left text-xs font-semibold uppercase">{h}</th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                    {rows.map((r) => (
                        <tr key={r.id} className="hover:bg-gray-50">
                            <td className="px-3 py-2 text-xs text-gray-700 whitespace-nowrap">{new Date(r.dateTime).toLocaleString()}</td>
                            <td className="px-3 py-2 text-xs text-gray-700">{r.passengerName || '-'}</td>
                            <td className="px-3 py-2 text-xs text-gray-600 max-w-[280px]">
                                <span className="block truncate">From: {r.route?.from}</span>
                                {r.route?.stops?.length > 0 && r.route.stops.map((s, i) => (
                                    <span key={i} className="block truncate text-amber-600">Stop {s.order || i + 1}: {s.address}</span>
                                ))}
                                <span className="block truncate">To: {r.route?.to}</span>
                            </td>
                            <td className="px-3 py-2 text-xs text-gray-700">{r.vehicleType}</td>
                            <td className="px-3 py-2 text-xs text-gray-700">{r.driverName}</td>
                            <td className="px-3 py-2 text-right text-xs font-medium text-gray-900">{fmt(r.cost)}</td>
                            <td className="px-3 py-2 text-right text-xs font-medium text-gray-900">{fmt(r.price)}</td>
                            <td className="px-3 py-2 text-xs text-gray-700">{r.paymentMethod}</td>
                            <td className="px-3 py-2 text-xs text-gray-500">{r.currency}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <TotalsRow cells={[null, null, null, null, null, fmt(t.cost), fmt(t.price), null, null]} />
        </>
    );
};

/* ══════════════════════════════════════════════
   TABLE: Driver Summary
   ══════════════════════════════════════════════ */
const DriverSummaryTable = ({ data, search, fmt }) => {
    if (!data?.data?.length) return <Empty />;
    const rows = filterRows(data.data, search, ['name']);
    const t = data.totals || {};
    return (
        <>
            <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-green-600 text-white">
                    <tr>
                        {['Name', 'Jobs', 'Cost', 'Payment', 'Cash', 'Card', 'EFTPOS', 'Account'].map((h) => (
                            <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold uppercase">{h}</th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                    {rows.map((r) => (
                        <tr key={r.driverId} className="hover:bg-gray-50">
                            <td className="px-4 py-2.5 font-medium text-gray-900">{r.name}</td>
                            <td className="px-4 py-2.5 text-right text-gray-700">{r.jobs}</td>
                            <td className="px-4 py-2.5 text-right font-medium text-gray-900">{fmt(r.cost)}</td>
                            <td className="px-4 py-2.5 text-right font-medium text-gray-900">{fmt(r.payment)}</td>
                            <td className="px-4 py-2.5 text-right text-gray-600">{r.cashJobs > 0 ? `${r.cashJobs} (${fmt(r.cashTotal)})` : '-'}</td>
                            <td className="px-4 py-2.5 text-right text-gray-600">{r.cardJobs > 0 ? `${r.cardJobs} (${fmt(r.cardTotal)})` : '-'}</td>
                            <td className="px-4 py-2.5 text-right text-gray-600">{r.eftposJobs > 0 ? `${r.eftposJobs} (${fmt(r.eftposTotal)})` : '-'}</td>
                            <td className="px-4 py-2.5 text-right text-gray-600">{r.accountJobs > 0 ? `${r.accountJobs} (${fmt(r.accountTotal)})` : '-'}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <TotalsRow cells={[null, t.jobs, fmt(t.cost), fmt(t.payment), null, null, null, null]} />
        </>
    );
};

/* ══════════════════════════════════════════════
   HELPERS
   ══════════════════════════════════════════════ */
const filterRows = (rows, searchTerm, fields) => {
    if (!searchTerm) return rows;
    const t = searchTerm.toLowerCase();
    return rows.filter((r) => fields.some((f) => (r[f] || '').toLowerCase().includes(t)));
};

const Empty = () => (
    <div className="py-16 text-center text-sm text-gray-500">No data found for the selected period</div>
);

const StatusPill = ({ status }) => {
    const styles = {
        ONLINE: 'bg-green-100 text-green-700',
        BUSY: 'bg-yellow-100 text-yellow-700',
        OFFLINE: 'bg-gray-100 text-gray-600',
    };
    return (
        <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${styles[status] || styles.OFFLINE}`}>
            {status}
        </span>
    );
};

const TotalsRow = ({ cells }) => (
    <div className="bg-blue-500 text-white flex">
        {cells.map((c, i) => (
            <div key={i} className={`flex-1 px-4 py-2 text-sm font-bold ${c ? 'text-right' : ''}`}>
                {c || ''}
            </div>
        ))}
    </div>
);

export default Reports;