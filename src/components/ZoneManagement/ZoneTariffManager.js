import { CurrencyDollarIcon, LinkIcon, PlusIcon, StarIcon, TrashIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { StarIcon as StarIconSolid } from '@heroicons/react/24/solid';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { tariffsAPI, zonesAPI } from '../../services/api';
import { Button, LoadingSpinner } from '../ui';
import { formatAmount, useCurrency } from '../../utils/currency';

const ZoneTariffManager = ({ zone, isOpen, onClose, onTariffsUpdated }) => {
    useCurrency();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [availableTariffs, setAvailableTariffs] = useState([]);
    const [linkedTariffs, setLinkedTariffs] = useState([]);
    const [selectedTariffIds, setSelectedTariffIds] = useState([]);
    const [showLinkModal, setShowLinkModal] = useState(false);

    useEffect(() => {
        if (isOpen && zone) {
            loadData();
        }
    }, [isOpen, zone]);

    const loadData = async () => {
        try {
            setLoading(true);

            // Load all available tariffs
            const tariffsResponse = await tariffsAPI.getTariffs();
            setAvailableTariffs(tariffsResponse.data || tariffsResponse.tariffs || []);

            // Load linked tariffs for this zone
            const linkedResponse = await zonesAPI.getZoneTariffs(zone.id);
            setLinkedTariffs(linkedResponse.zoneTariffs || linkedResponse.tariffs || []);

        } catch (error) {
            console.error('Error loading tariffs:', error);
            toast.error('Failed to load tariffs');
        } finally {
            setLoading(false);
        }
    };

    const handleLinkTariffs = async () => {
        if (selectedTariffIds.length === 0) {
            toast.error('Please select at least one tariff');
            return;
        }

        try {
            setSaving(true);

            // Check if this is the first tariff being linked
            const setAsDefault = linkedTariffs.length === 0;

            const response = await zonesAPI.linkTariffs(zone.id, selectedTariffIds, setAsDefault);

            toast.success(`${selectedTariffIds.length} tariff(s) linked successfully!`);
            setSelectedTariffIds([]);
            setShowLinkModal(false);
            if (response?.zoneTariffs) {
                setLinkedTariffs(response.zoneTariffs);
            } else {
                await loadData();
            }
            onTariffsUpdated && onTariffsUpdated();
        } catch (error) {
            console.error('Error linking tariffs:', error);
            toast.error(error.response?.data?.message || 'Failed to link tariffs');
        } finally {
            setSaving(false);
        }
    };

    const handleUnlinkTariff = async (tariffId) => {
        if (!window.confirm('Are you sure you want to unlink this tariff from the zone?')) return;

        try {
            const response = await zonesAPI.unlinkTariff(zone.id, tariffId);
            toast.success('Tariff unlinked successfully');
            if (response?.zoneTariffs) {
                setLinkedTariffs(response.zoneTariffs);
            } else {
                await loadData();
            }
            onTariffsUpdated && onTariffsUpdated();
        } catch (error) {
            console.error('Error unlinking tariff:', error);
            toast.error(error.response?.data?.message || 'Failed to unlink tariff');
        }
    };

    const handleSetDefault = async (tariffId) => {
        try {
            const response = await zonesAPI.setDefaultTariff(zone.id, tariffId);
            toast.success('Default tariff updated');
            if (response?.zoneTariffs) {
                setLinkedTariffs(response.zoneTariffs);
            } else {
                await loadData();
            }
            onTariffsUpdated && onTariffsUpdated();
        } catch (error) {
            console.error('Error setting default tariff:', error);
            toast.error('Failed to set default tariff');
        }
    };

    const handleToggleSelection = (tariffId) => {
        setSelectedTariffIds(prev => {
            if (prev.includes(tariffId)) {
                return prev.filter(id => id !== tariffId);
            } else {
                return [...prev, tariffId];
            }
        });
    };

    const getUnlinkedTariffs = () => {
        const linkedIds = linkedTariffs
            .map(zt => zt?.tariff?.id)
            .filter(Boolean);
        return availableTariffs.filter(t => !linkedIds.includes(t.id) && t.isActive);
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col">
                {/* Header */}
                <div className="px-6 py-4 border-b border-gray-200">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                            <div
                                className="w-10 h-10 rounded-lg flex items-center justify-center"
                                style={{ backgroundColor: zone.color ? `${zone.color}20` : '#f3f4f6' }}
                            >
                                {zone.icon || '📍'}
                            </div>
                            <div>
                                <h2 className="text-xl font-bold text-gray-900">Manage Tariffs</h2>
                                <p className="text-sm text-gray-600">{zone.zoneName}</p>
                            </div>
                        </div>
                        <button
                            onClick={onClose}
                            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                        >
                            <XMarkIcon className="w-6 h-6 text-gray-500" />
                        </button>
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto px-6 py-4">
                    {loading ? (
                        <div className="flex items-center justify-center py-12">
                            <LoadingSpinner size="lg" />
                            <span className="ml-3 text-gray-600">Loading tariffs...</span>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {/* Linked Tariffs */}
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="text-lg font-semibold text-gray-900">
                                        Linked Tariffs ({linkedTariffs.length})
                                    </h3>
                                    <Button
                                        onClick={() => setShowLinkModal(true)}
                                        className="bg-blue-600 hover:bg-blue-700"
                                        size="sm"
                                    >
                                        <PlusIcon className="w-4 h-4 mr-2" />
                                        Link Tariff
                                    </Button>
                                </div>

                                {linkedTariffs.length === 0 ? (
                                    <div className="text-center py-8 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                                        <LinkIcon className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                                        <p className="text-gray-600 font-medium">No tariffs linked yet</p>
                                        <p className="text-sm text-gray-500 mt-1">
                                            Link tariffs to define pricing for this zone
                                        </p>
                                        <Button
                                            onClick={() => setShowLinkModal(true)}
                                            className="mt-4 bg-blue-600 hover:bg-blue-700"
                                            size="sm"
                                        >
                                            <PlusIcon className="w-4 h-4 mr-2" />
                                            Link First Tariff
                                        </Button>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {linkedTariffs
                                            .sort((a, b) => (a.priority || 999) - (b.priority || 999))
                                            .map((zoneTariff) => (
                                                <div
                                                    key={zoneTariff.tariff.id}
                                                    className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
                                                >
                                                    <div className="flex items-start justify-between">
                                                        <div className="flex-1">
                                                            <div className="flex items-center space-x-2">
                                                                <h4 className="text-lg font-semibold text-gray-900">
                                                                    {zoneTariff.tariff.name}
                                                                </h4>
                                                                {zoneTariff.isDefault && (
                                                                    <span className="flex items-center px-2 py-1 bg-yellow-100 text-yellow-800 text-xs font-medium rounded-full">
                                                                        <StarIconSolid className="w-3 h-3 mr-1" />
                                                                        Default
                                                                    </span>
                                                                )}
                                                                <span className={`px-2 py-1 text-xs font-medium rounded-full ${zoneTariff.tariff.isActive
                                                                        ? 'bg-green-100 text-green-800'
                                                                        : 'bg-gray-100 text-gray-800'
                                                                    }`}>
                                                                    {zoneTariff.tariff.isActive ? 'Active' : 'Inactive'}
                                                                </span>
                                                            </div>

                                                            {zoneTariff.tariff.description && (
                                                                <p className="text-sm text-gray-600 mt-1">
                                                                    {zoneTariff.tariff.description}
                                                                </p>
                                                            )}

                                                            {/* Pricing Summary */}
                                                            <div className="mt-3 grid grid-cols-4 gap-3">
                                                                <div className="bg-gray-50 rounded px-3 py-2">
                                                                    <div className="text-xs text-gray-500">Base Fare</div>
                                                                    <div className="text-sm font-semibold text-gray-900">
                                                                        {formatAmount(zoneTariff.tariff.baseFare)}
                                                                    </div>
                                                                </div>
                                                                <div className="bg-gray-50 rounded px-3 py-2">
                                                                    <div className="text-xs text-gray-500">Per KM</div>
                                                                    <div className="text-sm font-semibold text-gray-900">
                                                                        {formatAmount(zoneTariff.tariff.perKmRate)}
                                                                    </div>
                                                                </div>
                                                                <div className="bg-gray-50 rounded px-3 py-2">
                                                                    <div className="text-xs text-gray-500">Per Min</div>
                                                                    <div className="text-sm font-semibold text-gray-900">
                                                                        {formatAmount(zoneTariff.tariff.perMinuteRate)}
                                                                    </div>
                                                                </div>
                                                                <div className="bg-gray-50 rounded px-3 py-2">
                                                                    <div className="text-xs text-gray-500">Minimum</div>
                                                                    <div className="text-sm font-semibold text-gray-900">
                                                                        {formatAmount(zoneTariff.tariff.minimumFare)}
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            {/* Priority */}
                                                            {zoneTariff.priority !== null && (
                                                                <div className="mt-2 text-xs text-gray-500">
                                                                    Priority: {zoneTariff.priority}
                                                                </div>
                                                            )}
                                                        </div>

                                                        {/* Actions */}
                                                        <div className="flex flex-col space-y-2 ml-4">
                                                            {!zoneTariff.isDefault && (
                                                                <button
                                                                    onClick={() => handleSetDefault(zoneTariff.tariff.id)}
                                                                    className="p-2 text-yellow-600 hover:bg-yellow-50 rounded-lg transition-colors"
                                                                    title="Set as Default"
                                                                >
                                                                    <StarIcon className="w-5 h-5" />
                                                                </button>
                                                            )}
                                                            <button
                                                                onClick={() => handleUnlinkTariff(zoneTariff.tariff.id)}
                                                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                                title="Unlink Tariff"
                                                            >
                                                                <TrashIcon className="w-5 h-5" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 py-4 border-t border-gray-200 bg-gray-50">
                    <div className="flex justify-end">
                        <Button
                            onClick={onClose}
                            variant="outline"
                        >
                            Close
                        </Button>
                    </div>
                </div>
            </div>

            {/* Link Tariff Modal */}
            {showLinkModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60] p-4">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[80vh] flex flex-col">
                        <div className="px-6 py-4 border-b border-gray-200">
                            <div className="flex items-center justify-between">
                                <h3 className="text-lg font-bold text-gray-900">Link Tariffs to Zone</h3>
                                <button
                                    onClick={() => {
                                        setShowLinkModal(false);
                                        setSelectedTariffIds([]);
                                    }}
                                    className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                                >
                                    <XMarkIcon className="w-5 h-5 text-gray-500" />
                                </button>
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto px-6 py-4">
                            {getUnlinkedTariffs().length === 0 ? (
                                <div className="text-center py-8">
                                    <CurrencyDollarIcon className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                                    <p className="text-gray-600 font-medium">No available tariffs</p>
                                    <p className="text-sm text-gray-500 mt-1">
                                        All active tariffs are already linked to this zone
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    <p className="text-sm text-gray-600 mb-4">
                                        Select one or more tariffs to link to <span className="font-semibold">{zone.zoneName}</span>
                                    </p>
                                    {getUnlinkedTariffs().map((tariff) => (
                                        <label
                                            key={tariff.id}
                                            className={`flex items-start p-4 border rounded-lg cursor-pointer transition-all ${selectedTariffIds.includes(tariff.id)
                                                    ? 'border-blue-500 bg-blue-50'
                                                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                                                }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={selectedTariffIds.includes(tariff.id)}
                                                onChange={() => handleToggleSelection(tariff.id)}
                                                className="mt-1 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                                            />
                                            <div className="ml-3 flex-1">
                                                <div className="flex items-center space-x-2">
                                                    <span className="font-semibold text-gray-900">{tariff.name}</span>
                                                    <span className="px-2 py-0.5 bg-green-100 text-green-800 text-xs font-medium rounded-full">
                                                        Active
                                                    </span>
                                                </div>
                                                {tariff.description && (
                                                    <p className="text-sm text-gray-600 mt-1">{tariff.description}</p>
                                                )}
                                                <div className="mt-2 flex space-x-4 text-xs text-gray-600">
                                                    <span>Base: {formatAmount(tariff.baseFare)}</span>
                                                    <span>Per KM: {formatAmount(tariff.perKmRate)}</span>
                                                    <span>Per Min: {formatAmount(tariff.perMinuteRate)}</span>
                                                    <span>Min: {formatAmount(tariff.minimumFare)}</span>
                                                </div>
                                            </div>
                                        </label>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="px-6 py-4 border-t border-gray-200 bg-gray-50">
                            <div className="flex justify-between items-center">
                                <span className="text-sm text-gray-600">
                                    {selectedTariffIds.length} tariff(s) selected
                                </span>
                                <div className="flex space-x-3">
                                    <Button
                                        onClick={() => {
                                            setShowLinkModal(false);
                                            setSelectedTariffIds([]);
                                        }}
                                        variant="outline"
                                        disabled={saving}
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        onClick={handleLinkTariffs}
                                        disabled={selectedTariffIds.length === 0 || saving}
                                        className="bg-blue-600 hover:bg-blue-700"
                                    >
                                        {saving ? (
                                            <>
                                                <LoadingSpinner size="sm" className="mr-2" />
                                                Linking...
                                            </>
                                        ) : (
                                            <>
                                                <LinkIcon className="w-4 h-4 mr-2" />
                                                Link {selectedTariffIds.length > 0 && `(${selectedTariffIds.length})`}
                                            </>
                                        )}
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ZoneTariffManager;
