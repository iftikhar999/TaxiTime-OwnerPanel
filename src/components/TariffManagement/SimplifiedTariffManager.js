import {
    CurrencyDollarIcon,
    MapPinIcon,
    PencilIcon,
    PlusIcon,
    PowerIcon,
    TrashIcon
} from '@heroicons/react/24/outline';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button, LoadingSpinner } from '../ui';

const SimplifiedTariffManager = ({ tariffs, zones, onTariffsUpdated, loading }) => {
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
        extraStopFee: ''
    });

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
            extraStopFee: ''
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
            extraStopFee: tariff.extraStopFee || ''
        });
        setShowModal(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Basic validation
        if (!formData.name || !formData.baseFare || !formData.perKmRate || !formData.perMinuteRate) {
            toast.error('Please fill in all required fields');
            return;
        }

        const tariffData = {
            name: formData.name,
            description: formData.description,
            baseFare: parseFloat(formData.baseFare),
            perKmRate: parseFloat(formData.perKmRate),
            perMinuteRate: parseFloat(formData.perMinuteRate),
            minimumFare: parseFloat(formData.minimumFare),
            waitingFee: parseFloat(formData.waitingFee) || 0,
            airportFee: parseFloat(formData.airportFee) || 0,
            tollFee: parseFloat(formData.tollFee) || 0,
            extraStopFee: parseFloat(formData.extraStopFee) || 0
        };

        // Emit the submission event to parent
        onTariffsUpdated({
            type: editingTariff ? 'update' : 'create',
            data: tariffData,
            tariffId: editingTariff?.id
        });

        setShowModal(false);
        setEditingTariff(null);
    };

    const handleDelete = async (tariffId) => {
        if (!window.confirm('Are you sure you want to delete this tariff? This will unlink it from all zones.')) return;

        onTariffsUpdated({
            type: 'delete',
            tariffId
        });
    };

    const handleToggleStatus = async (tariffId) => {
        onTariffsUpdated({
            type: 'toggle',
            tariffId
        });
    };

    // Get linked zones for a tariff (simplified - just count for now)
    const getLinkedZoneCount = (tariffId) => {
        // This would be populated from zone-tariff relationships
        // For now, return 0 - will be updated when zone linking is implemented
        return 0;
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">Tariff Management</h2>
                    <p className="text-gray-600">Create and manage pricing structures</p>
                </div>
                <Button onClick={handleCreate} disabled={loading}>
                    <PlusIcon className="h-4 w-4 mr-2" />
                    Create Tariff
                </Button>
            </div>

            {/* Tariffs Grid */}
            {loading && <LoadingSpinner />}

            {tariffs.length === 0 ? (
                <div className="text-center py-12">
                    <CurrencyDollarIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No Tariffs Created</h3>
                    <p className="text-gray-600 mb-4">Create your first tariff to set pricing for rides</p>
                    <Button onClick={handleCreate}>
                        <PlusIcon className="h-4 w-4 mr-2" />
                        Create First Tariff
                    </Button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {tariffs.map((tariff) => (
                        <TariffCard
                            key={tariff.id}
                            tariff={tariff}
                            linkedZoneCount={getLinkedZoneCount(tariff.id)}
                            onEdit={() => handleEdit(tariff)}
                            onDelete={() => handleDelete(tariff.id)}
                            onToggleStatus={() => handleToggleStatus(tariff.id)}
                        />
                    ))}
                </div>
            )}

            {/* Create/Edit Modal */}
            {showModal && (
                <TariffModal
                    isEditing={!!editingTariff}
                    formData={formData}
                    setFormData={setFormData}
                    onSubmit={handleSubmit}
                    onClose={() => {
                        setShowModal(false);
                        setEditingTariff(null);
                    }}
                />
            )}
        </div>
    );
};

// Tariff Card Component
const TariffCard = ({ tariff, linkedZoneCount, onEdit, onDelete, onToggleStatus }) => {
    return (
        <div className="bg-white rounded-lg shadow border p-6">
            <div className="flex items-start justify-between mb-4">
                <div>
                    <h3 className="text-lg font-medium text-gray-900">{tariff.name}</h3>
                    {tariff.description && (
                        <p className="text-sm text-gray-600 mt-1">{tariff.description}</p>
                    )}
                </div>
                <div className="flex items-center space-x-2">
                    <button
                        onClick={onToggleStatus}
                        className={`p-1 rounded ${tariff.isActive
                                ? 'text-green-600 hover:bg-green-50'
                                : 'text-gray-400 hover:bg-gray-50'
                            }`}
                        title={tariff.isActive ? 'Active' : 'Inactive'}
                    >
                        <PowerIcon className="h-4 w-4" />
                    </button>
                </div>
            </div>

            {/* Pricing Info */}
            <div className="space-y-2 mb-4">
                <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Base Fare:</span>
                    <span className="font-medium">${tariff.baseFare}</span>
                </div>
                <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Per km:</span>
                    <span className="font-medium">${tariff.perKmRate}</span>
                </div>
                <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Per minute:</span>
                    <span className="font-medium">${tariff.perMinuteRate}</span>
                </div>
                <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Minimum:</span>
                    <span className="font-medium">${tariff.minimumFare}</span>
                </div>
            </div>

            {/* Zone Linking Info */}
            <div className="mb-4">
                <div className="flex items-center text-sm text-gray-600">
                    <MapPinIcon className="h-4 w-4 mr-1" />
                    {linkedZoneCount} zone{linkedZoneCount !== 1 ? 's' : ''} linked
                </div>
            </div>

            {/* Actions */}
            <div className="flex space-x-2">
                <Button size="sm" variant="secondary" onClick={onEdit} className="flex-1">
                    <PencilIcon className="h-4 w-4 mr-1" />
                    Edit
                </Button>
                <Button size="sm" variant="danger" onClick={onDelete}>
                    <TrashIcon className="h-4 w-4" />
                </Button>
            </div>
        </div>
    );
};

// Tariff Creation/Edit Modal
const TariffModal = ({ isEditing, formData, setFormData, onSubmit, onClose }) => {
    const handleInputChange = (field, value) => {
        setFormData(prev => ({
            ...prev,
            [field]: value
        }));
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-lg w-full mx-4 max-h-[90vh] overflow-hidden">
                <div className="p-6 border-b">
                    <h3 className="text-lg font-medium text-gray-900">
                        {isEditing ? 'Edit Tariff' : 'Create New Tariff'}
                    </h3>
                </div>

                <form onSubmit={onSubmit} className="p-6 space-y-4 max-h-96 overflow-y-auto">
                    {/* Basic Info */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Name *
                        </label>
                        <input
                            type="text"
                            value={formData.name}
                            onChange={(e) => handleInputChange('name', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            placeholder="e.g., Standard Rate, Airport Rate"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Description
                        </label>
                        <textarea
                            value={formData.description}
                            onChange={(e) => handleInputChange('description', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            rows="2"
                            placeholder="Optional description"
                        />
                    </div>

                    {/* Core Pricing */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Base Fare * ($)
                            </label>
                            <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={formData.baseFare}
                                onChange={(e) => handleInputChange('baseFare', e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Per km Rate * ($)
                            </label>
                            <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={formData.perKmRate}
                                onChange={(e) => handleInputChange('perKmRate', e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                required
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Per Minute * ($)
                            </label>
                            <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={formData.perMinuteRate}
                                onChange={(e) => handleInputChange('perMinuteRate', e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Minimum Fare * ($)
                            </label>
                            <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={formData.minimumFare}
                                onChange={(e) => handleInputChange('minimumFare', e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                required
                            />
                        </div>
                    </div>

                    {/* Additional Fees */}
                    <div className="border-t pt-4">
                        <h4 className="text-sm font-medium text-gray-900 mb-3">Additional Fees (Optional)</h4>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Waiting Fee ($)
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={formData.waitingFee}
                                    onChange={(e) => handleInputChange('waitingFee', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Airport Fee ($)
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={formData.airportFee}
                                    onChange={(e) => handleInputChange('airportFee', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Toll Fee ($)
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={formData.tollFee}
                                    onChange={(e) => handleInputChange('tollFee', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Extra Stop Fee ($)
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={formData.extraStopFee}
                                    onChange={(e) => handleInputChange('extraStopFee', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                />
                            </div>
                        </div>
                    </div>
                </form>

                <div className="p-6 border-t flex space-x-3">
                    <Button variant="secondary" onClick={onClose} className="flex-1">
                        Cancel
                    </Button>
                    <Button onClick={onSubmit} className="flex-1">
                        {isEditing ? 'Update' : 'Create'} Tariff
                    </Button>
                </div>
            </div>
        </div>
    );
};

export default SimplifiedTariffManager;