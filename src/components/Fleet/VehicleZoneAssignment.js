import { CheckIcon, LinkIcon, MapIcon, PlusIcon, TrashIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { vehicleZonesAPI, zonesAPI } from '../../services/api';
import { Button, LoadingSpinner } from '../ui';

const VehicleZoneAssignment = ({ vehicle, isOpen, onClose, onZonesUpdated }) => {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [availableZones, setAvailableZones] = useState([]);
    const [assignedZones, setAssignedZones] = useState([]);
    const [selectedZoneIds, setSelectedZoneIds] = useState([]);
    const [showAssignModal, setShowAssignModal] = useState(false);

    // Permission form state
    const [permissions, setPermissions] = useState({
        isApproved: true,
        canOperate: true
    });

    useEffect(() => {
        if (isOpen && vehicle) {
            loadData();
        }
    }, [isOpen, vehicle]);

    const loadData = async () => {
        try {
            setLoading(true);

            // Load all available zones
            const zonesResponse = await zonesAPI.getZones();
            setAvailableZones(zonesResponse.zones || []);

            // Load assigned zones for this vehicle
            const assignedResponse = await vehicleZonesAPI.getVehicleZones(vehicle.id);
            setAssignedZones(assignedResponse.vehicleZones || []);

        } catch (error) {
            console.error('Error loading zones:', error);
            toast.error('Failed to load zones');
        } finally {
            setLoading(false);
        }
    };

    const handleAssignZones = async () => {
        if (selectedZoneIds.length === 0) {
            toast.error('Please select at least one zone');
            return;
        }

        try {
            setSaving(true);

            await vehicleZonesAPI.linkZones(
                vehicle.id,
                selectedZoneIds,
                permissions.isApproved,
                permissions.canOperate
            );

            toast.success(`${selectedZoneIds.length} zone(s) assigned successfully!`);
            setSelectedZoneIds([]);
            setShowAssignModal(false);
            // Reset permissions
            setPermissions({ isApproved: true, canOperate: true });
            await loadData();
            onZonesUpdated && onZonesUpdated();
        } catch (error) {
            console.error('Error assigning zones:', error);
            toast.error(error.response?.data?.message || 'Failed to assign zones');
        } finally {
            setSaving(false);
        }
    };

    const handleUnassignZone = async (zoneId) => {
        if (!window.confirm('Are you sure you want to unassign this zone from the vehicle?')) return;

        try {
            await vehicleZonesAPI.unlinkZone(vehicle.id, zoneId);
            toast.success('Zone unassigned successfully');
            await loadData();
            onZonesUpdated && onZonesUpdated();
        } catch (error) {
            console.error('Error unassigning zone:', error);
            toast.error(error.response?.data?.message || 'Failed to unassign zone');
        }
    };

    const handleTogglePermission = async (zoneId, currentPermissions) => {
        try {
            const updatedPermissions = {
                isApproved: !currentPermissions.isApproved,
                canOperate: currentPermissions.canOperate
            };

            await vehicleZonesAPI.updatePermissions(vehicle.id, zoneId, updatedPermissions);
            toast.success('Permissions updated');
            await loadData();
            onZonesUpdated && onZonesUpdated();
        } catch (error) {
            console.error('Error updating permissions:', error);
            toast.error('Failed to update permissions');
        }
    };

    const handleToggleSelection = (zoneId) => {
        setSelectedZoneIds(prev => {
            if (prev.includes(zoneId)) {
                return prev.filter(id => id !== zoneId);
            } else {
                return [...prev, zoneId];
            }
        });
    };

    const getUnassignedZones = () => {
        const assignedIds = assignedZones.map(vz => vz.zone.id);
        return availableZones.filter(z => !assignedIds.includes(z.id) && z.status === 'ACTIVE');
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col">
                {/* Header */}
                <div className="px-6 py-4 border-b border-gray-200">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                                <span className="text-2xl">🚗</span>
                            </div>
                            <div>
                                <h2 className="text-xl font-bold text-gray-900">Assign Zones</h2>
                                <p className="text-sm text-gray-600">
                                    {vehicle.make} {vehicle.model} • {vehicle.licensePlate}
                                </p>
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
                            <span className="ml-3 text-gray-600">Loading zones...</span>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {/* Assigned Zones */}
                            <div>
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="text-lg font-semibold text-gray-900">
                                        Assigned Zones ({assignedZones.length})
                                    </h3>
                                    <Button
                                        onClick={() => setShowAssignModal(true)}
                                        className="bg-blue-600 hover:bg-blue-700"
                                        size="sm"
                                    >
                                        <PlusIcon className="w-4 h-4 mr-2" />
                                        Assign Zone
                                    </Button>
                                </div>

                                {assignedZones.length === 0 ? (
                                    <div className="text-center py-8 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                                        <MapIcon className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                                        <p className="text-gray-600 font-medium">No zones assigned yet</p>
                                        <p className="text-sm text-gray-500 mt-1">
                                            Assign zones where this vehicle can operate
                                        </p>
                                        <Button
                                            onClick={() => setShowAssignModal(true)}
                                            className="mt-4 bg-blue-600 hover:bg-blue-700"
                                            size="sm"
                                        >
                                            <PlusIcon className="w-4 h-4 mr-2" />
                                            Assign First Zone
                                        </Button>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {assignedZones.map((vehicleZone) => (
                                            <div
                                                key={vehicleZone.zone.id}
                                                className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
                                            >
                                                <div className="flex items-start justify-between">
                                                    <div className="flex-1">
                                                        <div className="flex items-center space-x-2">
                                                            <div
                                                                className="w-8 h-8 rounded-lg flex items-center justify-center"
                                                                style={{
                                                                    backgroundColor: vehicleZone.zone.color
                                                                        ? `${vehicleZone.zone.color}20`
                                                                        : '#f3f4f6'
                                                                }}
                                                            >
                                                                {vehicleZone.zone.icon || '📍'}
                                                            </div>
                                                            <h4 className="text-lg font-semibold text-gray-900">
                                                                {vehicleZone.zone.zoneName}
                                                            </h4>
                                                            <span className={`px-2 py-1 text-xs font-medium rounded-full ${vehicleZone.zone.status === 'ACTIVE'
                                                                    ? 'bg-green-100 text-green-800'
                                                                    : 'bg-gray-100 text-gray-800'
                                                                }`}>
                                                                {vehicleZone.zone.status}
                                                            </span>
                                                        </div>

                                                        {vehicleZone.zone.description && (
                                                            <p className="text-sm text-gray-600 mt-1 ml-10">
                                                                {vehicleZone.zone.description}
                                                            </p>
                                                        )}

                                                        {/* Permissions & Status */}
                                                        <div className="mt-3 ml-10 flex flex-wrap gap-2">
                                                            <button
                                                                onClick={() => handleTogglePermission(
                                                                    vehicleZone.zone.id,
                                                                    vehicleZone
                                                                )}
                                                                className={`flex items-center space-x-1 px-3 py-1 rounded-full text-xs font-medium transition-colors ${vehicleZone.isApproved
                                                                        ? 'bg-green-100 text-green-800 hover:bg-green-200'
                                                                        : 'bg-red-100 text-red-800 hover:bg-red-200'
                                                                    }`}
                                                            >
                                                                {vehicleZone.isApproved ? (
                                                                    <>
                                                                        <CheckIcon className="w-3 h-3" />
                                                                        <span>Approved</span>
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <XMarkIcon className="w-3 h-3" />
                                                                        <span>Not Approved</span>
                                                                    </>
                                                                )}
                                                            </button>

                                                            <span className={`px-3 py-1 rounded-full text-xs font-medium ${vehicleZone.canOperate
                                                                    ? 'bg-blue-100 text-blue-800'
                                                                    : 'bg-gray-100 text-gray-800'
                                                                }`}>
                                                                {vehicleZone.canOperate ? 'Can Operate' : 'Cannot Operate'}
                                                            </span>

                                                            {vehicleZone.zone.tariffCount > 0 && (
                                                                <span className="px-3 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                                                                    {vehicleZone.zone.tariffCount} Tariff{vehicleZone.zone.tariffCount !== 1 ? 's' : ''}
                                                                </span>
                                                            )}
                                                        </div>

                                                        {/* Timestamps */}
                                                        <div className="mt-2 ml-10 text-xs text-gray-500">
                                                            Assigned: {new Date(vehicleZone.assignedAt).toLocaleDateString()}
                                                        </div>
                                                    </div>

                                                    {/* Actions */}
                                                    <div className="flex flex-col space-y-2 ml-4">
                                                        <button
                                                            onClick={() => handleUnassignZone(vehicleZone.zone.id)}
                                                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                            title="Unassign Zone"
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

            {/* Assign Zone Modal */}
            {showAssignModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60] p-4">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[80vh] flex flex-col">
                        <div className="px-6 py-4 border-b border-gray-200">
                            <div className="flex items-center justify-between">
                                <h3 className="text-lg font-bold text-gray-900">Assign Zones to Vehicle</h3>
                                <button
                                    onClick={() => {
                                        setShowAssignModal(false);
                                        setSelectedZoneIds([]);
                                        setPermissions({ isApproved: true, canOperate: true });
                                    }}
                                    className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                                >
                                    <XMarkIcon className="w-5 h-5 text-gray-500" />
                                </button>
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto px-6 py-4">
                            {getUnassignedZones().length === 0 ? (
                                <div className="text-center py-8">
                                    <MapIcon className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                                    <p className="text-gray-600 font-medium">No available zones</p>
                                    <p className="text-sm text-gray-500 mt-1">
                                        All active zones are already assigned to this vehicle
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <p className="text-sm text-gray-600">
                                        Select zones where <span className="font-semibold">{vehicle.licensePlate}</span> can operate
                                    </p>

                                    {/* Permission Settings */}
                                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                                        <h4 className="text-sm font-semibold text-blue-900 mb-3">Default Permissions</h4>
                                        <div className="space-y-2">
                                            <label className="flex items-center space-x-3 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={permissions.isApproved}
                                                    onChange={(e) => setPermissions(prev => ({
                                                        ...prev,
                                                        isApproved: e.target.checked
                                                    }))}
                                                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                                                />
                                                <span className="text-sm text-gray-700">
                                                    <strong>Approved:</strong> Vehicle is approved to operate in selected zones
                                                </span>
                                            </label>
                                            <label className="flex items-center space-x-3 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={permissions.canOperate}
                                                    onChange={(e) => setPermissions(prev => ({
                                                        ...prev,
                                                        canOperate: e.target.checked
                                                    }))}
                                                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                                                />
                                                <span className="text-sm text-gray-700">
                                                    <strong>Can Operate:</strong> Vehicle can actively take rides in these zones
                                                </span>
                                            </label>
                                        </div>
                                    </div>

                                    {/* Zone Selection */}
                                    <div className="space-y-2">
                                        {getUnassignedZones().map((zone) => (
                                            <label
                                                key={zone.id}
                                                className={`flex items-start p-4 border rounded-lg cursor-pointer transition-all ${selectedZoneIds.includes(zone.id)
                                                        ? 'border-blue-500 bg-blue-50'
                                                        : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                                                    }`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={selectedZoneIds.includes(zone.id)}
                                                    onChange={() => handleToggleSelection(zone.id)}
                                                    className="mt-1 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                                                />
                                                <div className="ml-3 flex-1">
                                                    <div className="flex items-center space-x-2">
                                                        <div
                                                            className="w-6 h-6 rounded flex items-center justify-center text-sm"
                                                            style={{
                                                                backgroundColor: zone.color
                                                                    ? `${zone.color}20`
                                                                    : '#f3f4f6'
                                                            }}
                                                        >
                                                            {zone.icon || '📍'}
                                                        </div>
                                                        <span className="font-semibold text-gray-900">{zone.zoneName}</span>
                                                        <span className="px-2 py-0.5 bg-green-100 text-green-800 text-xs font-medium rounded-full">
                                                            Active
                                                        </span>
                                                        {zone.tariffCount > 0 && (
                                                            <span className="px-2 py-0.5 bg-purple-100 text-purple-800 text-xs font-medium rounded-full">
                                                                {zone.tariffCount} Tariff{zone.tariffCount !== 1 ? 's' : ''}
                                                            </span>
                                                        )}
                                                    </div>
                                                    {zone.description && (
                                                        <p className="text-sm text-gray-600 mt-1">{zone.description}</p>
                                                    )}
                                                    <div className="mt-1 text-xs text-gray-500">
                                                        {zone.zoneType} • {zone.geometryType}
                                                    </div>
                                                </div>
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="px-6 py-4 border-t border-gray-200 bg-gray-50">
                            <div className="flex justify-between items-center">
                                <span className="text-sm text-gray-600">
                                    {selectedZoneIds.length} zone(s) selected
                                </span>
                                <div className="flex space-x-3">
                                    <Button
                                        onClick={() => {
                                            setShowAssignModal(false);
                                            setSelectedZoneIds([]);
                                            setPermissions({ isApproved: true, canOperate: true });
                                        }}
                                        variant="outline"
                                        disabled={saving}
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        onClick={handleAssignZones}
                                        disabled={selectedZoneIds.length === 0 || saving}
                                        className="bg-blue-600 hover:bg-blue-700"
                                    >
                                        {saving ? (
                                            <>
                                                <LoadingSpinner size="sm" className="mr-2" />
                                                Assigning...
                                            </>
                                        ) : (
                                            <>
                                                <LinkIcon className="w-4 h-4 mr-2" />
                                                Assign {selectedZoneIds.length > 0 && `(${selectedZoneIds.length})`}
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

export default VehicleZoneAssignment;
