import {
    CurrencyDollarIcon,
    MapPinIcon,
    PencilIcon,
    PlusIcon,
    PowerIcon,
    TrashIcon
} from '@heroicons/react/24/outline';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Button, LoadingSpinner } from '../components/ui';
import { tariffsAPI, zonesAPI } from '../services/api';
import { formatAmount, useCurrency } from '../utils/currency';

const Tariffs = () => {
    // Re-render fares whenever the global currency code is set.
    useCurrency();
    const [loading, setLoading] = useState(true);
    const [tariffs, setTariffs] = useState([]);
    const [zones, setZones] = useState([]);
    // Read-only super-admin platform tariffs for FOOD and COURIER —
    // owners can't change these, just see them.
    const [platformTariffs, setPlatformTariffs] = useState(null);
    useEffect(() => {
        let cancelled = false;
        tariffsAPI.getPlatformServiceTariffs()
            .then(res => { if (!cancelled) setPlatformTariffs(res?.data || null); })
            .catch(() => { /* silent — not critical for the rest of the page */ });
        return () => { cancelled = true; };
    }, []);
    const [showModal, setShowModal] = useState(false);
    const [editingTariff, setEditingTariff] = useState(null);
    const [formData, setFormData] = useState({
        name: '',
        description: '',
        baseFare: '',
        perKmRate: '',
        perMinuteRate: '',
        minimumFare: '',
        waitingFee: '',
        airportFee: '',
        tollFee: '',
        peakHourMultiplier: '1.0',
        nightTimeMultiplier: '1.0',
        zoneIds: [] // Optional zones to link immediately
    });

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            setLoading(true);

            // Load tariffs from V2 API
            const tariffsResponse = await tariffsAPI.getTariffs();
            setTariffs(tariffsResponse.data || []);

            // Load zones for linking
            const zonesResponse = await zonesAPI.getZones();
            setZones(zonesResponse.zones || []);

        } catch (error) {
            console.error('Load data error:', error);
            toast.error('Failed to load tariffs');
        } finally {
            setLoading(false);
        }
    };

    const handleCreate = () => {
        setEditingTariff(null);
        setFormData({
            name: '',
            description: '',
            baseFare: '',
            perKmRate: '',
            perMinuteRate: '',
            minimumFare: '',
            waitingFee: '',
            airportFee: '',
            tollFee: '',
            peakHourMultiplier: '1.0',
            nightTimeMultiplier: '1.0',
            zoneIds: []
        });
        setShowModal(true);
    };

    const handleEdit = (tariff) => {
        setEditingTariff(tariff);
        setFormData({
            name: tariff.name || '',
            description: tariff.description || '',
            baseFare: tariff.baseFare || '',
            perKmRate: tariff.perKmRate || '',
            perMinuteRate: tariff.perMinuteRate || '',
            minimumFare: tariff.minimumFare || '',
            waitingFee: tariff.waitingFee || '',
            airportFee: tariff.airportFee || '',
            tollFee: tariff.tollFee || '',
            peakHourMultiplier: tariff.peakHourMultiplier || '1.0',
            nightTimeMultiplier: tariff.nightTimeMultiplier || '1.0',
            zoneIds: tariff.linkedZones?.map(z => z.zoneId) || []
        });
        setShowModal(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        try {
            if (editingTariff) {
                await tariffsAPI.updateTariff(editingTariff.id, formData);
                toast.success('Tariff updated successfully');
            } else {
                await tariffsAPI.createTariff(formData);
                toast.success('Tariff created successfully');
            }

            setShowModal(false);
            loadData();
        } catch (error) {
            console.error('Submit error:', error);
            toast.error(error.response?.data?.message || 'Failed to save tariff');
        }
    };

    const handleDelete = async (tariffId) => {
        if (!window.confirm('Are you sure you want to delete this tariff?')) {
            return;
        }

        try {
            await tariffsAPI.deleteTariff(tariffId);
            toast.success('Tariff deleted successfully');
            loadData();
        } catch (error) {
            console.error('Delete error:', error);
            toast.error(error.response?.data?.message || 'Failed to delete tariff');
        }
    };

    // Bulk-select state for the Tariffs grid. Same pattern as Zones —
    // a Set of ids, a sticky action bar that only appears when at least
    // one tariff is ticked, and a sequential delete loop so we don't
    // hammer the API or get partial success without UI feedback.
    const [selectedTariffIds, setSelectedTariffIds] = useState(() => new Set());
    const [bulkDeleting, setBulkDeleting] = useState(false);
    const toggleTariffSelected = (id) => {
        setSelectedTariffIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };
    const selectAllTariffs = () => setSelectedTariffIds(new Set(tariffs.map((t) => t.id)));
    const clearTariffSelection = () => setSelectedTariffIds(new Set());
    const handleBulkDeleteTariffs = async () => {
        const ids = Array.from(selectedTariffIds);
        if (ids.length === 0) return;
        if (!window.confirm(`Delete ${ids.length} tariff${ids.length === 1 ? '' : 's'}? This cannot be undone.`)) return;
        setBulkDeleting(true);
        const failed = [];
        for (const id of ids) {
            try {
                await tariffsAPI.deleteTariff(id);
            } catch (err) {
                console.error('Bulk delete tariff failed:', id, err);
                failed.push(id);
            }
        }
        setBulkDeleting(false);
        clearTariffSelection();
        await loadData();
        if (failed.length === 0) {
            toast.success(`Deleted ${ids.length} tariff${ids.length === 1 ? '' : 's'}`);
        } else {
            toast.error(`Deleted ${ids.length - failed.length} of ${ids.length}; ${failed.length} failed`);
        }
    };

    const handleToggle = async (tariffId) => {
        try {
            await tariffsAPI.toggleTariff(tariffId);
            toast.success('Tariff status updated');
            loadData();
        } catch (error) {
            console.error('Toggle error:', error);
            toast.error('Failed to toggle tariff status');
        }
    };

    const handleZoneSelection = (zoneId) => {
        setFormData(prev => ({
            ...prev,
            zoneIds: prev.zoneIds.includes(zoneId)
                ? prev.zoneIds.filter(id => id !== zoneId)
                : [...prev.zoneIds, zoneId]
        }));
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <LoadingSpinner size="lg" />
            </div>
        );
    }

    return (
        <div className="p-6">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Tariff Management</h1>
                    <p className="text-gray-600 mt-1">
                        Manage independent tariffs - No vehicle type required!
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    {tariffs.length > 0 && (
                        <Button
                            variant="secondary"
                            onClick={selectedTariffIds.size === tariffs.length ? clearTariffSelection : selectAllTariffs}
                        >
                            {selectedTariffIds.size === tariffs.length ? 'Clear selection' : 'Select all'}
                        </Button>
                    )}
                    <Button onClick={handleCreate}>
                        <PlusIcon className="h-5 w-5 mr-2" />
                        Create Tariff
                    </Button>
                </div>
            </div>

            {/* Platform service tariffs (read-only) — Food and Courier
                rates are set platform-wide by the super-admin. Owners
                surface them here so operators can see what their food
                and courier jobs will be priced at. */}
            {platformTariffs && (
                <div className="mb-6 rounded-lg border border-blue-200 bg-blue-50/50 p-4">
                    <div className="flex items-start gap-2 mb-3">
                        <div className="flex-1">
                            <h3 className="text-sm font-semibold text-gray-900">Platform service tariffs</h3>
                            <p className="text-xs text-gray-600 mt-0.5">Set by super-admin · applies to every company · read-only.</p>
                        </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {[
                            { key: 'FOOD',    label: 'Food',    icon: '🍔' },
                            { key: 'COURIER', label: 'Courier', icon: '📦' },
                        ].map(({ key, label, icon }) => {
                            const t = platformTariffs[key];
                            if (!t) return null;
                            return (
                                <div key={key} className="rounded-md bg-white border border-gray-200 p-3">
                                    <div className="flex items-center gap-2 mb-2">
                                        <span className="text-lg">{icon}</span>
                                        <span className="text-sm font-semibold text-gray-900">{label}</span>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2 text-xs">
                                        <div>
                                            <div className="text-gray-500">Base fare</div>
                                            <div className="font-mono text-gray-900">{formatAmount(t.baseFare, t.currency)}</div>
                                        </div>
                                        <div>
                                            <div className="text-gray-500">Per km</div>
                                            <div className="font-mono text-gray-900">{formatAmount(t.perKmRate, t.currency)}</div>
                                        </div>
                                        {key === 'COURIER' && (
                                            <div>
                                                <div className="text-gray-500">Per stop</div>
                                                <div className="font-mono text-gray-900">{formatAmount(t.perStopFee, t.currency)}</div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Bulk-delete action bar — visible only when at least one
                tariff is ticked. Sticky so it stays at the top while
                scrolling a long grid. */}
            {selectedTariffIds.size > 0 && (
                <div className="sticky top-0 z-10 mb-4 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 flex items-center justify-between shadow-sm">
                    <div className="text-sm text-amber-900">
                        <strong>{selectedTariffIds.size}</strong> tariff{selectedTariffIds.size === 1 ? '' : 's'} selected
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="secondary" onClick={clearTariffSelection} disabled={bulkDeleting}>
                            Cancel
                        </Button>
                        <Button
                            onClick={handleBulkDeleteTariffs}
                            disabled={bulkDeleting}
                            className="bg-red-600 hover:bg-red-700 text-white"
                        >
                            {bulkDeleting ? 'Deleting…' : `Delete ${selectedTariffIds.size} tariff${selectedTariffIds.size === 1 ? '' : 's'}`}
                        </Button>
                    </div>
                </div>
            )}

            {/* Tariffs Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {tariffs.map((tariff) => {
                    const isSelected = selectedTariffIds.has(tariff.id);
                    return (
                    <div
                        key={tariff.id}
                        className={`bg-white rounded-lg shadow-sm border p-6 relative ${isSelected ? 'border-blue-500 ring-2 ring-blue-200' : 'border-gray-200'}`}
                    >
                        {/* Bulk-select tick — top-left of card. */}
                        <label
                            className="absolute top-2 left-2 z-10 bg-white rounded shadow border border-gray-200 p-1.5 cursor-pointer hover:bg-blue-50"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleTariffSelected(tariff.id)}
                                className="h-4 w-4 text-blue-600 rounded"
                            />
                        </label>
                        {/* Header */}
                        <div className="flex items-start justify-between mb-4">
                            <div className="flex-1">
                                <h3 className="text-lg font-semibold text-gray-900">{tariff.name}</h3>
                                {tariff.description && (
                                    <p className="text-sm text-gray-600 mt-1">{tariff.description}</p>
                                )}
                            </div>
                            <button
                                onClick={() => handleToggle(tariff.id)}
                                className={`ml-2 p-1.5 rounded-full ${tariff.isActive
                                        ? 'bg-green-100 text-green-600'
                                        : 'bg-gray-100 text-gray-400'
                                    }`}
                            >
                                <PowerIcon className="h-5 w-5" />
                            </button>
                        </div>

                        {/* Pricing */}
                        <div className="space-y-2 mb-4">
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-600">Base Fare:</span>
                                <span className="font-medium">{formatAmount(tariff.baseFare)}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-600">Per Km:</span>
                                <span className="font-medium">{formatAmount(tariff.perKmRate)}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-600">Per Min:</span>
                                <span className="font-medium">{formatAmount(tariff.perMinuteRate)}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-600">Minimum:</span>
                                <span className="font-medium">{formatAmount(tariff.minimumFare)}</span>
                            </div>
                        </div>

                        {/* Linked Zones */}
                        {tariff.linkedZones && tariff.linkedZones.length > 0 && (
                            <div className="mb-4 pt-4 border-t border-gray-200">
                                <div className="flex items-center text-sm text-gray-600 mb-2">
                                    <MapPinIcon className="h-4 w-4 mr-1" />
                                    Linked Zones ({tariff.linkedZones.length})
                                </div>
                                <div className="flex flex-wrap gap-1">
                                    {tariff.linkedZones.slice(0, 3).map((zone) => (
                                        <span
                                            key={zone.zoneId}
                                            className={`text-xs px-2 py-1 rounded-full ${zone.isDefault
                                                    ? 'bg-blue-100 text-blue-700'
                                                    : 'bg-gray-100 text-gray-700'
                                                }`}
                                        >
                                            {zone.zoneName}
                                            {zone.isDefault && ' ⭐'}
                                        </span>
                                    ))}
                                    {tariff.linkedZones.length > 3 && (
                                        <span className="text-xs px-2 py-1 bg-gray-100 text-gray-700 rounded-full">
                                            +{tariff.linkedZones.length - 3} more
                                        </span>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Stats */}
                        <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                            <div className="flex items-center text-sm text-gray-600">
                                <CurrencyDollarIcon className="h-4 w-4 mr-1" />
                                {tariff.ridesCount || 0} rides
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => handleEdit(tariff)}
                                    className="p-1.5 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded"
                                >
                                    <PencilIcon className="h-4 w-4" />
                                </button>
                                <button
                                    onClick={() => handleDelete(tariff.id)}
                                    /* per-card delete kept; bulk-delete bar handles multi */
                                    className="p-1.5 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded"
                                    disabled={tariff.ridesCount > 0}
                                >
                                    <TrashIcon className="h-4 w-4" />
                                </button>
                            </div>
                        </div>
                    </div>
                    );
                })}
            </div>

            {tariffs.length === 0 && (
                <div className="text-center py-12">
                    <CurrencyDollarIcon className="mx-auto h-12 w-12 text-gray-400" />
                    <h3 className="mt-2 text-sm font-medium text-gray-900">No tariffs</h3>
                    <p className="mt-1 text-sm text-gray-500">
                        Get started by creating a new tariff.
                    </p>
                    <div className="mt-6">
                        <Button onClick={handleCreate}>
                            <PlusIcon className="h-5 w-5 mr-2" />
                            Create Tariff
                        </Button>
                    </div>
                </div>
            )}

            {/* Create/Edit Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                        <form onSubmit={handleSubmit}>
                            {/* Modal Header */}
                            <div className="px-6 py-4 border-b border-gray-200">
                                <h2 className="text-xl font-semibold">
                                    {editingTariff ? 'Edit Tariff' : 'Create Tariff'}
                                </h2>
                                <p className="text-sm text-gray-600 mt-1">
                                    No vehicle type required - tariffs are now independent!
                                </p>
                            </div>

                            {/* Modal Body */}
                            <div className="px-6 py-4 space-y-4">
                                {/* Basic Info */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Tariff Name *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                        placeholder="e.g., Standard Tariff"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Description
                                    </label>
                                    <textarea
                                        value={formData.description}
                                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                        rows={2}
                                        placeholder="Optional description"
                                    />
                                </div>

                                {/* Pricing Grid */}
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Base Fare * ($)
                                        </label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            required
                                            value={formData.baseFare}
                                            onChange={(e) => setFormData({ ...formData, baseFare: e.target.value })}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Per Km Rate * ($)
                                        </label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            required
                                            value={formData.perKmRate}
                                            onChange={(e) => setFormData({ ...formData, perKmRate: e.target.value })}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Per Minute Rate * ($)
                                        </label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            required
                                            value={formData.perMinuteRate}
                                            onChange={(e) => setFormData({ ...formData, perMinuteRate: e.target.value })}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Minimum Fare * ($)
                                        </label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            required
                                            value={formData.minimumFare}
                                            onChange={(e) => setFormData({ ...formData, minimumFare: e.target.value })}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Waiting Fee ($/min)
                                        </label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            value={formData.waitingFee}
                                            onChange={(e) => setFormData({ ...formData, waitingFee: e.target.value })}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Airport Fee ($)
                                        </label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            value={formData.airportFee}
                                            onChange={(e) => setFormData({ ...formData, airportFee: e.target.value })}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Peak Hour Multiplier
                                        </label>
                                        <input
                                            type="number"
                                            step="0.1"
                                            value={formData.peakHourMultiplier}
                                            onChange={(e) => setFormData({ ...formData, peakHourMultiplier: e.target.value })}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Night Time Multiplier
                                        </label>
                                        <input
                                            type="number"
                                            step="0.1"
                                            value={formData.nightTimeMultiplier}
                                            onChange={(e) => setFormData({ ...formData, nightTimeMultiplier: e.target.value })}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                                        />
                                    </div>
                                </div>

                                {/* Zone Linking (Optional) */}
                                {!editingTariff && zones.length > 0 && (
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                            Link to Zones (Optional)
                                        </label>
                                        <div className="max-h-32 overflow-y-auto border border-gray-200 rounded-lg p-2">
                                            {zones.map((zone) => (
                                                <label
                                                    key={zone.id}
                                                    className="flex items-center p-2 hover:bg-gray-50 rounded cursor-pointer"
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.zoneIds.includes(zone.id)}
                                                        onChange={() => handleZoneSelection(zone.id)}
                                                        className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                                                    />
                                                    <span className="ml-2 text-sm text-gray-700">{zone.name}</span>
                                                </label>
                                            ))}
                                        </div>
                                        <p className="text-xs text-gray-500 mt-1">
                                            You can link tariffs to zones later from the Zones page
                                        </p>
                                    </div>
                                )}
                            </div>

                            {/* Modal Footer */}
                            <div className="px-6 py-4 border-t border-gray-200 flex justify-end gap-3">
                                <Button
                                    type="button"
                                    variant="secondary"
                                    onClick={() => setShowModal(false)}
                                >
                                    Cancel
                                </Button>
                                <Button type="submit">
                                    {editingTariff ? 'Update' : 'Create'} Tariff
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Tariffs;
