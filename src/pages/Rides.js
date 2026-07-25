import {
    ArrowPathRoundedSquareIcon,
    CalendarDaysIcon,
    ClockIcon,
    CreditCardIcon,
    CurrencyDollarIcon,
    MapPinIcon
} from '@heroicons/react/24/outline';
import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Button, FormInput, LoadingSpinner, Card } from '../components/ui';
import { ridesAPI } from '../services/api';
import { exportRowsToCsv } from '../utils/csv';
import { formatAmount, useCurrency } from '../utils/currency';

const statusStyles = {
    COMPLETED: 'bg-emerald-100 text-emerald-700 border border-emerald-200',
    CANCELLED: 'bg-rose-100 text-rose-700 border border-rose-200',
    PENDING: 'bg-amber-100 text-amber-700 border border-amber-200',
    REQUESTED: 'bg-slate-100 text-slate-700 border border-slate-200',
    ACCEPTED: 'bg-blue-100 text-blue-700 border border-blue-200',
    DRIVER_ASSIGNED: 'bg-blue-50 text-blue-600 border border-blue-100',
    DRIVER_ARRIVED: 'bg-blue-50 text-blue-600 border border-blue-100',
    PICKED_UP: 'bg-indigo-100 text-indigo-700 border border-indigo-200',
    IN_PROGRESS: 'bg-indigo-100 text-indigo-700 border border-indigo-200',
    FAILED: 'bg-gray-200 text-gray-600 border border-gray-300'
};

const paymentStyles = {
    PAID: 'bg-emerald-100 text-emerald-700',
    COMPLETED: 'bg-emerald-100 text-emerald-700',
    PENDING: 'bg-amber-100 text-amber-700',
    REFUNDED: 'bg-blue-100 text-blue-700',
    FAILED: 'bg-rose-100 text-rose-700'
};

const statusFilters = [
    { key: 'all', label: 'All' },
    { key: 'active', label: 'Active', statuses: ['ACCEPTED', 'DRIVER_ASSIGNED', 'DRIVER_ARRIVED', 'PICKED_UP', 'IN_PROGRESS'] },
    { key: 'completed', label: 'Completed', statuses: ['COMPLETED'] },
    { key: 'pending', label: 'Pending', statuses: ['REQUESTED', 'PENDING'] },
    { key: 'cancelled', label: 'Cancelled', statuses: ['CANCELLED', 'FAILED'] }
];

// Service-type filter pills. Mirror the same set the dispatch JobBoard
// exposes so an owner sees the same buckets across surfaces. Backend
// honours the `serviceType` query param.
// Three first-class platform services. Labels match super-admin's
// kill-switch screen + the dispatch JobBoard so the owner sees one
// vocabulary across every surface. DB column stays `serviceType =
// 'DELIVERY'` for food orders — only the user-facing label changes.
const serviceTypeFilters = [
    { key: 'all',      label: 'All services' },
    { key: 'TAXI',     label: 'Taxi' },
    { key: 'DELIVERY', label: 'Food' },
    { key: 'COURIER',  label: 'Courier' }
];

const serviceBadgeStyles = {
    TAXI:     'bg-blue-100 text-blue-700 border border-blue-200',
    DELIVERY: 'bg-amber-100 text-amber-700 border border-amber-200',
    COURIER:  'bg-cyan-100 text-cyan-700 border border-cyan-200'
};

const ServiceTypeBadge = ({ serviceType }) => {
    if (!serviceType) return null;
    const className = serviceBadgeStyles[serviceType] || 'bg-slate-100 text-slate-700 border border-slate-200';
    return (
        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${className}`}>
            {serviceType}
        </span>
    );
};

const formatCurrency = (value) => {
    if (value === null || value === undefined) return '—';
    return formatAmount(value);
};

const formatDateTime = (value) => {
    if (!value) return '—';
    try {
        return new Date(value).toLocaleString();
    } catch {
        return value;
    }
};

const RideStatusBadge = ({ status }) => {
    if (!status) {
        return <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-600">Unknown</span>;
    }

    const baseClass = statusStyles[status] || 'bg-gray-100 text-gray-700 border border-gray-200';

    const label = status
        .toLowerCase()
        .split('_')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');

    return (
        <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${baseClass}`}>
            {label}
        </span>
    );
};

const PaymentBadge = ({ status }) => {
    if (!status) return null;
    const baseClass = paymentStyles[status] || 'bg-slate-100 text-slate-600';
    const label = status.charAt(0) + status.slice(1).toLowerCase();
    return (
        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${baseClass}`}>
            {label}
        </span>
    );
};

const TripLocations = ({ pickup, destination }) => (
    <div className="space-y-2 text-sm text-slate-600">
        <div className="flex items-start space-x-2">
            <MapPinIcon className="mt-0.5 h-4 w-4 text-emerald-500" />
            <div>
                <p className="font-medium text-slate-800">Pickup</p>
                <p>{pickup?.address || pickup?.label || '—'}</p>
            </div>
        </div>
        <div className="flex items-start space-x-2">
            <MapPinIcon className="mt-0.5 h-4 w-4 rotate-180 text-rose-500" />
            <div>
                <p className="font-medium text-slate-800">Drop-off</p>
                <p>{destination?.address || destination?.label || '—'}</p>
            </div>
        </div>
    </div>
);

const Rides = () => {
    // Subscribe to the global currency so a code change reformats fares
    // without a page reload.
    useCurrency();
    const [rides, setRides] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filters, setFilters] = useState({
        statusKey: 'all',
        statuses: [],
        search: '',
        fromDate: '',
        toDate: '',
        serviceType: 'all'
    });
    const [searchInput, setSearchInput] = useState('');
    const [pagination, setPagination] = useState({
        total: 0,
        page: 1,
        pageSize: 20,
        totalPages: 1
    });
    const [summary, setSummary] = useState({
        statusCounts: {},
        fareTotals: {
            estimated: 0,
            actual: 0,
            discounts: 0
        }
    });
    const [selectedRideId, setSelectedRideId] = useState(null);
    const [selectedRide, setSelectedRide] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);

    const fetchRides = useCallback(async (page = pagination.page) => {
        try {
            setLoading(true);

            const params = {
                page,
                pageSize: pagination.pageSize
            };

            if (filters.statuses.length > 0) {
                params.status = filters.statuses.join(',');
            }

            if (filters.search) {
                params.search = filters.search;
            }

            if (filters.fromDate) {
                params.fromDate = filters.fromDate;
            }

            if (filters.toDate) {
                params.toDate = filters.toDate;
            }

            if (filters.serviceType && filters.serviceType !== 'all') {
                params.serviceType = filters.serviceType;
            }

            const response = await ridesAPI.getRides(params);

            setRides(response.rides || []);
            setPagination(response.pagination || { total: 0, page: 1, pageSize: 20, totalPages: 1 });
            setSummary(response.summary || { statusCounts: {}, fareTotals: {} });

            if (selectedRideId) {
                const updatedRide = (response.rides || []).find(r => r.id === selectedRideId);
                if (updatedRide) {
                    setSelectedRide(prev => ({ ...prev, ...updatedRide }));
                }
            }
        } catch (error) {
            console.error('Failed to load rides:', error);
            toast.error('Unable to load ride activity');
        } finally {
            setLoading(false);
        }
    }, [filters.statuses, filters.search, filters.fromDate, filters.toDate, filters.serviceType, pagination.pageSize, selectedRideId]);

    useEffect(() => {
        fetchRides(1);
    }, [fetchRides]);

    const handleStatusFilterChange = (filterKey) => {
        const filter = statusFilters.find(item => item.key === filterKey);

        setFilters(prev => ({
            ...prev,
            statusKey: filterKey,
            statuses: filter?.statuses || []
        }));

        setPagination(prev => ({
            ...prev,
            page: 1
        }));
    };

    const applySearch = (event) => {
        event?.preventDefault();
        setFilters(prev => ({
            ...prev,
            search: searchInput.trim()
        }));
        setPagination(prev => ({ ...prev, page: 1 }));
    };

    const handlePageChange = (direction) => {
        const nextPage = pagination.page + direction;
        if (nextPage < 1 || nextPage > pagination.totalPages) return;
        setPagination(prev => ({ ...prev, page: nextPage }));
        fetchRides(nextPage);
    };

    const loadRideDetails = async (rideId) => {
        try {
            setDetailLoading(true);
            const response = await ridesAPI.getRide(rideId);
            setSelectedRideId(rideId);
            setSelectedRide(response.ride);
        } catch (error) {
            console.error('Failed to load ride details:', error);
            toast.error('Unable to load ride details');
        } finally {
            setDetailLoading(false);
        }
    };

    const statusCounts = useMemo(() => {
        const counts = {};
        for (const status of Object.keys(statusStyles)) {
            counts[status] = summary.statusCounts?.[status] || 0;
        }
        return counts;
    }, [summary.statusCounts]);

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900">Ride Activity</h1>
                    <p className="text-slate-600">
                        Monitor every ride across your company with real-time status, payments, and operational insights.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        className="border-slate-300 text-slate-600 hover:text-slate-900"
                        onClick={() => {
                            if (!rides.length) { toast.error('No rides to export'); return; }
                            exportRowsToCsv(
                                `rides-page-${pagination.page}-${new Date().toISOString().slice(0, 10)}.csv`,
                                rides,
                                [
                                    { key: 'rideId', label: 'Ride ID' },
                                    { key: 'status', label: 'Status' },
                                    { key: 'rideType', label: 'Type' },
                                    { label: 'Passenger', get: (r) => r.passenger?.name || '' },
                                    { label: 'Passenger Phone', get: (r) => r.passenger?.phone || '' },
                                    { label: 'Driver', get: (r) => r.driver?.name || '' },
                                    { label: 'Vehicle', get: (r) => r.vehicle?.displayName || '' },
                                    { label: 'Pickup', get: (r) => r.pickup?.address || r.pickup?.label || '' },
                                    { label: 'Destination', get: (r) => r.destination?.address || r.destination?.label || '' },
                                    { label: 'Estimated Fare', get: (r) => r.estimatedFare ?? '' },
                                    { label: 'Actual Fare', get: (r) => r.actualFare ?? '' },
                                    { label: 'Discount', get: (r) => r.discountAmount ?? '' },
                                    { key: 'paymentMethod', label: 'Payment Method' },
                                    { key: 'paymentStatus', label: 'Payment Status' },
                                    { label: 'Requested At', get: (r) => r.requestedAt ? new Date(r.requestedAt).toISOString() : '' },
                                    { label: 'Completed At', get: (r) => r.completedAt ? new Date(r.completedAt).toISOString() : '' },
                                ]
                            );
                        }}
                    >
                        Export CSV
                    </Button>
                    <Button
                        variant="outline"
                        className="border-slate-300 text-slate-600 hover:text-slate-900"
                        onClick={() => fetchRides(pagination.page)}
                        disabled={loading}
                    >
                        <ArrowPathRoundedSquareIcon className="h-5 w-5" />
                        Refresh
                    </Button>
                </div>
            </div>

            {/* Print-only styles — when printing, show only the ride detail card */}
            <style>{`
                @media print {
                    body * { visibility: hidden !important; }
                    .ride-print-target, .ride-print-target * { visibility: visible !important; }
                    .ride-print-target { position: absolute; left: 0; top: 0; width: 100%; }
                    .no-print { display: none !important; }
                }
            `}</style>

            {/* Summary cards */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Card className="flex items-center space-x-4">
                    <div className="rounded-xl bg-emerald-100 p-3 text-emerald-600">
                        <CurrencyDollarIcon className="h-6 w-6" />
                    </div>
                    <div>
                        <p className="text-sm font-medium text-slate-500">Actual Fare Total</p>
                        <p className="text-2xl font-semibold text-slate-900">
                            {formatCurrency(summary.fareTotals?.actual)}
                        </p>
                        <p className="text-xs text-slate-500">
                            Estimated: {formatCurrency(summary.fareTotals?.estimated)}
                        </p>
                    </div>
                </Card>
                <Card className="flex items-center space-x-4">
                    <div className="rounded-xl bg-blue-100 p-3 text-blue-600">
                        <CalendarDaysIcon className="h-6 w-6" />
                    </div>
                    <div>
                        <p className="text-sm font-medium text-slate-500">Completed Rides</p>
                        <p className="text-2xl font-semibold text-slate-900">{statusCounts.COMPLETED || 0}</p>
                        <p className="text-xs text-slate-500">
                            Cancelled: {statusCounts.CANCELLED || 0}
                        </p>
                    </div>
                </Card>
                <Card className="flex items-center space-x-4">
                    <div className="rounded-xl bg-amber-100 p-3 text-amber-600">
                        <ClockIcon className="h-6 w-6" />
                    </div>
                    <div>
                        <p className="text-sm font-medium text-slate-500">In Progress</p>
                        <p className="text-2xl font-semibold text-slate-900">
                            {(statusCounts.ACCEPTED || 0) +
                                (statusCounts.DRIVER_ASSIGNED || 0) +
                                (statusCounts.DRIVER_ARRIVED || 0) +
                                (statusCounts.PICKED_UP || 0) +
                                (statusCounts.IN_PROGRESS || 0)}
                        </p>
                        <p className="text-xs text-slate-500">
                            Pending: {(statusCounts.REQUESTED || 0) + (statusCounts.PENDING || 0)}
                        </p>
                    </div>
                </Card>
                <Card className="flex items-center space-x-4">
                    <div className="rounded-xl bg-rose-100 p-3 text-rose-600">
                        <CreditCardIcon className="h-6 w-6" />
                    </div>
                    <div>
                        <p className="text-sm font-medium text-slate-500">Discounts Applied</p>
                        <p className="text-2xl font-semibold text-slate-900">
                            {formatCurrency(summary.fareTotals?.discounts)}
                        </p>
                        <p className="text-xs text-slate-500">
                            Pending payments: {(summary.statusCounts?.PENDING || 0) + (summary.statusCounts?.REQUESTED || 0)}
                        </p>
                    </div>
                </Card>
            </div>

            {/* Filters */}
            <Card>
                {/* Service-type pills — TAXI vs DELIVERY vs COURIER. Sits
                    above the status filters so the owner narrows by what
                    kind of work first, then by status. */}
                <div className="mb-3 flex flex-wrap items-center gap-2">
                    {serviceTypeFilters.map(filter => (
                        <button
                            key={filter.key}
                            onClick={() => {
                                setFilters(prev => ({ ...prev, serviceType: filter.key }));
                                setPagination(prev => ({ ...prev, page: 1 }));
                            }}
                            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                                filters.serviceType === filter.key
                                    ? 'bg-slate-900 text-white shadow'
                                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                        >
                            {filter.label}
                        </button>
                    ))}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    {statusFilters.map(filter => (
                        <button
                            key={filter.key}
                            onClick={() => handleStatusFilterChange(filter.key)}
                            className={`
                                rounded-full px-4 py-2 text-sm font-medium transition-all
                                ${filters.statusKey === filter.key
                                ? 'bg-blue-600 text-white shadow'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}
                            `}
                        >
                            {filter.label}
                        </button>
                    ))}
                    <div className="ml-auto flex flex-wrap items-center gap-3">
                        <form onSubmit={applySearch} className="flex items-center gap-2">
                            <FormInput
                                value={searchInput}
                                onChange={(event) => setSearchInput(event.target.value)}
                                placeholder="Search by ride ID, passenger, driver…"
                                className="w-64"
                                inputClassName="text-sm"
                            />
                            <Button type="submit" variant="primary">
                                Search
                            </Button>
                        </form>
                        <div className="flex items-center gap-2">
                            <div>
                                <label className="block text-xs font-medium text-slate-500">From</label>
                                <input
                                    type="date"
                                    value={filters.fromDate}
                                    onChange={(event) => setFilters(prev => ({ ...prev, fromDate: event.target.value }))}
                                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-slate-500">To</label>
                                <input
                                    type="date"
                                    value={filters.toDate}
                                    onChange={(event) => setFilters(prev => ({ ...prev, toDate: event.target.value }))}
                                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                                />
                            </div>
                        </div>
                    </div>
                </div>
            </Card>

            <div className="grid gap-6 lg:grid-cols-[2fr,1fr]">
                <Card className="p-0 overflow-hidden">
                    <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                        <div>
                            <h2 className="text-lg font-semibold text-slate-900">Ride History</h2>
                            <p className="text-sm text-slate-500">
                                Showing {rides.length} of {pagination.total} ride records
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-500">
                                Page {pagination.page} of {pagination.totalPages}
                            </span>
                            <div className="flex items-center rounded-lg border border-slate-200">
                                <button
                                    className="px-3 py-2 text-sm text-slate-500 hover:text-slate-900 disabled:opacity-40"
                                    onClick={() => handlePageChange(-1)}
                                    disabled={pagination.page <= 1 || loading}
                                >
                                    Prev
                                </button>
                                <button
                                    className="border-l border-slate-200 px-3 py-2 text-sm text-slate-500 hover:text-slate-900 disabled:opacity-40"
                                    onClick={() => handlePageChange(1)}
                                    disabled={pagination.page >= pagination.totalPages || loading}
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="relative">
                        {loading ? (
                            <div className="flex h-64 items-center justify-center">
                                <LoadingSpinner size="large" />
                            </div>
                        ) : rides.length === 0 ? (
                            <div className="flex h-64 flex-col items-center justify-center space-y-2 text-slate-500">
                                <CalendarDaysIcon className="h-10 w-10 text-slate-400" />
                                <p className="text-sm font-medium">No rides found matching your filters</p>
                                <p className="text-xs">Adjust filters or refresh to see more rides.</p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {rides.map((ride) => {
                                    const isSelected = ride.id === selectedRideId;
                                    return (
                                        <div
                                            key={ride.id}
                                            onClick={() => loadRideDetails(ride.id)}
                                            className={`cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:border-blue-300 hover:shadow-md ${isSelected ? 'ring-2 ring-blue-400' : ''}`}
                                        >
                                            <div className="flex flex-col gap-4 md:flex-row md:justify-between">
                                                <div className="flex-1 space-y-3">
                                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                                        <div>
                                                            <p className="text-sm font-semibold text-slate-900">{ride.rideId}</p>
                                                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                                                <ServiceTypeBadge serviceType={ride.serviceType} />
                                                                <span>{ride.rideType}</span>
                                                                {ride.tariff?.name && (
                                                                    <span className="rounded-full bg-slate-100 px-3 py-1">{ride.tariff.name}</span>
                                                                )}
                                                                {(() => {
                                                                    const meta = ride.courierDetails || ride.deliveryDetails || null;
                                                                    if (!meta) return null;
                                                                    const w = meta.totalWeightKg ?? meta.weightKg ?? null;
                                                                    return (
                                                                        <>
                                                                            {w != null && Number(w) > 0 && (
                                                                                <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold">{Number(w).toFixed(1)} kg</span>
                                                                            )}
                                                                            {meta.fragile && (
                                                                                <span className="rounded-full bg-rose-100 px-3 py-1 font-bold uppercase tracking-wide text-rose-700">Fragile</span>
                                                                            )}
                                                                        </>
                                                                    );
                                                                })()}
                                                            </div>
                                                        </div>
                                                        <RideStatusBadge status={ride.status} />
                                                    </div>

                                                    <div className="grid gap-3 sm:grid-cols-2">
                                                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                                                            <p className="text-xs uppercase tracking-wide text-slate-500">Passenger</p>
                                                            <p className="mt-1 text-sm font-medium text-slate-800">{ride.passenger?.name || '—'}</p>
                                                            {ride.passenger?.phone && (
                                                                <p className="text-xs text-slate-500">{ride.passenger.phone}</p>
                                                            )}
                                                        </div>
                                                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                                                            <p className="text-xs uppercase tracking-wide text-slate-500">Driver</p>
                                                            <p className="mt-1 text-sm font-medium text-slate-800">{ride.driver?.name || 'Not assigned'}</p>
                                                            {ride.vehicle?.displayName && (
                                                                <p className="text-xs text-slate-500">{ride.vehicle.displayName}</p>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <TripLocations pickup={ride.pickup} destination={ride.destination} />
                                                </div>

                                                <div className="flex w-full flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600 md:w-64">
                                                    <div>
                                                        <p className="text-xs uppercase tracking-wide text-slate-500">Fare</p>
                                                        <p className="mt-1 text-base font-semibold text-slate-900">
                                                            {formatCurrency(ride.actualFare ?? ride.estimatedFare)}
                                                        </p>
                                                        {ride.estimatedFare && ride.actualFare !== ride.estimatedFare && (
                                                            <p className="text-xs text-slate-500">
                                                                Estimated {formatCurrency(ride.estimatedFare)}
                                                            </p>
                                                        )}
                                                        {ride.discountAmount ? (
                                                            <p className="text-xs text-rose-500">
                                                                Discount {formatCurrency(ride.discountAmount)}
                                                            </p>
                                                        ) : null}
                                                    </div>

                                                    <div>
                                                        <p className="text-xs uppercase tracking-wide text-slate-500">Payment</p>
                                                        <div className="mt-1 flex items-center gap-2">
                                                            <span>{ride.paymentMethod || '—'}</span>
                                                            <PaymentBadge status={ride.paymentStatus} />
                                                        </div>
                                                    </div>

                                                    <div className="space-y-1 text-xs text-slate-500">
                                                        <p>
                                                            <span className="font-medium text-slate-600">Requested:</span>{' '}
                                                            {formatDateTime(ride.requestedAt)}
                                                        </p>
                                                        <p>
                                                            <span className="font-medium text-slate-600">Completed:</span>{' '}
                                                            {formatDateTime(ride.completedAt)}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </Card>

                <div className="space-y-4">
                    <Card className="h-full ride-print-target">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="text-lg font-semibold text-slate-900">Ride Details</h2>
                                <p className="text-sm text-slate-500">
                                    Select a ride from the table to view a full breakdown.
                                </p>
                            </div>
                            {selectedRide && (
                                <div className="flex items-center gap-2 no-print">
                                    <Button
                                        variant="outline"
                                        size="small"
                                        onClick={() => window.print()}
                                    >
                                        Print
                                    </Button>
                                    <Button
                                        variant="secondary"
                                        size="small"
                                        onClick={() => {
                                            setSelectedRideId(null);
                                            setSelectedRide(null);
                                        }}
                                    >
                                        Clear
                                    </Button>
                                </div>
                            )}
                        </div>

                        {!selectedRide && !detailLoading && (
                            <div className="mt-10 flex flex-col items-center text-center text-slate-400">
                                <CalendarDaysIcon className="h-12 w-12" />
                                <p className="mt-3 text-sm">No ride selected</p>
                                <p className="text-xs">Choose a ride from the list to view its details.</p>
                            </div>
                        )}

                        {detailLoading && (
                            <div className="flex h-40 items-center justify-center">
                                <LoadingSpinner size="large" />
                            </div>
                        )}

                        {selectedRide && !detailLoading && (
                            <div className="mt-6 space-y-6">
                                <div>
                                    <p className="text-xs uppercase tracking-wide text-slate-500">Ride ID</p>
                                    <p className="text-lg font-semibold text-slate-900">{selectedRide.rideId}</p>
                                </div>

                                <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                                    <div>
                                        <p className="font-semibold text-slate-700">Passenger</p>
                                        <p>{selectedRide.passenger?.name || '—'}</p>
                                        {selectedRide.passenger?.phone && (
                                            <p className="text-slate-500">{selectedRide.passenger.phone}</p>
                                        )}
                                    </div>
                                    <div>
                                        <p className="font-semibold text-slate-700">Driver</p>
                                        <p>{selectedRide.driver?.name || '—'}</p>
                                        {selectedRide.vehicle && (
                                            <p className="text-slate-500">{selectedRide.vehicle.displayName} ({selectedRide.vehicle.licensePlate})</p>
                                        )}
                                    </div>
                                    <div>
                                        <p className="font-semibold text-slate-700">Payment</p>
                                        <p>{selectedRide.paymentMethod} · <PaymentBadge status={selectedRide.paymentStatus} /></p>
                                        <p>{formatCurrency(selectedRide.actualFare ?? selectedRide.estimatedFare)}</p>
                                    </div>
                                    <div>
                                        <p className="font-semibold text-slate-700">Timeline</p>
                                        <p>Requested: {formatDateTime(selectedRide.requestedAt)}</p>
                                        <p>Accepted: {formatDateTime(selectedRide.acceptedAt)}</p>
                                        <p>Completed: {formatDateTime(selectedRide.completedAt)}</p>
                                    </div>
                                </div>

                                <div>
                                    <p className="text-xs uppercase tracking-wide text-slate-500">Trip Route</p>
                                    <div className="mt-3">
                                        <TripLocations pickup={selectedRide.pickup} destination={selectedRide.destination} />
                                    </div>
                                </div>

                                {Array.isArray(selectedRide.stops) && selectedRide.stops.length > 0 && (
                                    <div>
                                        <p className="text-xs uppercase tracking-wide text-slate-500">Intermediate Stops</p>
                                        <div className="mt-2 space-y-2 text-sm text-slate-600">
                                            {selectedRide.stops.map((stop, index) => (
                                                <div key={index} className="flex items-start space-x-2 rounded border border-slate-200 bg-white p-3">
                                                    <MapPinIcon className="mt-0.5 h-4 w-4 text-slate-400" />
                                                    <div>
                                                        <p className="font-medium text-slate-700">{stop?.address || stop?.label || `Stop ${index + 1}`}</p>
                                                        {stop?.lat && stop?.lng && (
                                                            <p className="text-xs text-slate-500">Lat {stop.lat}, Lng {stop.lng}</p>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {selectedRide.fareBreakdown && (
                                    <div>
                                        <p className="text-xs uppercase tracking-wide text-slate-500">Fare Breakdown</p>
                                        <div className="mt-2 space-y-1 text-sm text-slate-600">
                                            {Object.entries(selectedRide.fareBreakdown).map(([key, value]) => (
                                                <div key={key} className="flex justify-between">
                                                    <span className="capitalize text-slate-500">{key.replace(/([A-Z])/g, ' $1')}</span>
                                                    <span className="font-medium text-slate-800">{formatCurrency(value)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {Array.isArray(selectedRide.payments) && selectedRide.payments.length > 0 && (
                                    <div>
                                        <p className="text-xs uppercase tracking-wide text-slate-500">Payments</p>
                                        <div className="mt-2 space-y-2 text-sm text-slate-600">
                                            {selectedRide.payments.map(payment => (
                                                <div key={payment.id} className="rounded-lg border border-slate-200 bg-white p-3">
                                                    <div className="flex items-center justify-between">
                                                        <span className="font-medium text-slate-700">{payment.provider || 'Manual'}</span>
                                                        <PaymentBadge status={payment.status} />
                                                    </div>
                                                    <div className="mt-1 flex justify-between text-xs text-slate-500">
                                                        <span>{formatDateTime(payment.createdAt)}</span>
                                                        <span>{formatCurrency(payment.amount)}</span>
                                                    </div>
                                                    {payment.transactionId && (
                                                        <p className="mt-1 text-xs text-slate-400">Txn: {payment.transactionId}</p>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </Card>
                </div>
            </div>
        </div>
    );
};

export default Rides;
