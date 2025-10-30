import { BoltIcon, LinkIcon, MapIcon, PencilIcon, PlusIcon, TrashIcon } from '@heroicons/react/24/outline';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { zonesAPI } from '../../services/api';
import { Button, LoadingSpinner } from '../ui';
import GoogleMapDrawing from './GoogleMapDrawing';
import ZoneOverviewMap from './ZoneOverviewMap';

const SimplifiedZoneManager = ({ zones, tariffs, onZonesUpdated, onTariffsUpdated }) => {
    const [loading, setLoading] = useState(false);
    const [showMapDrawing, setShowMapDrawing] = useState(false);
    const [editingZone, setEditingZone] = useState(null);
    const [showTariffLinking, setShowTariffLinking] = useState(false);
    const [selectedZone, setSelectedZone] = useState(null);
    const [zoneTariffs, setZoneTariffs] = useState({});

    const normalizeStructuredField = (value, fallback = null) => {
        if (value === null || value === undefined) return fallback;
        if (typeof value === 'string') {
            try {
                return JSON.parse(value);
            } catch (error) {
                console.warn('Failed to parse stored field', error);
                return fallback ?? value;
            }
        }
        return value;
    };

    // Derive zone-tariff relationships whenever zones change
    useEffect(() => {
        if (!Array.isArray(zones)) {
            setZoneTariffs({});
            return;
        }

        const relationships = {};
        zones.forEach(zone => {
            const linked = zone?.zoneTariffs?.map(zt => zt.tariff)?.filter(Boolean)
                || zone?.tariffs
                || [];
            relationships[zone.id] = linked;
        });
        setZoneTariffs(relationships);
    }, [zones]);

    const getZoneCenter = (zone) => {
        const centerPoint = normalizeStructuredField(zone?.centerPoint, null);
        if (centerPoint?.lat && centerPoint?.lng) {
            return {
                lat: Number(centerPoint.lat),
                lng: Number(centerPoint.lng)
            };
        }

        const coordinates = normalizeStructuredField(zone?.coordinates, []);
        if (Array.isArray(coordinates) && coordinates.length > 0) {
            const sum = coordinates.reduce((acc, coord) => {
                return {
                    lat: acc.lat + Number(coord.lat),
                    lng: acc.lng + Number(coord.lng)
                };
            }, { lat: 0, lng: 0 });
            return {
                lat: sum.lat / coordinates.length,
                lng: sum.lng / coordinates.length
            };
        }

        const bounds = normalizeStructuredField(zone?.bounds, null);
        if (bounds && bounds.north !== undefined && bounds.south !== undefined) {
            return {
                lat: (Number(bounds.north) + Number(bounds.south)) / 2,
                lng: (Number(bounds.east) + Number(bounds.west)) / 2
            };
        }

        return null;
    };

    const handleCreateZone = () => {
        setEditingZone(null);
        setShowMapDrawing(true);
    };

    const handleEditZone = (zone) => {
        setEditingZone(zone);
        setShowMapDrawing(true);
    };

    const handleZoneCreated = async (zoneData) => {
        try {
            const { coordinates, geometryType, ...otherData } = zoneData;

            // Convert different geometry types based on backend expectation
            let processedData = {
                ...otherData,
                geometryType: geometryType?.toUpperCase() || 'POLYGON'
            };

            const geomType = geometryType?.toUpperCase();

            if (geomType === 'POLYGON' && coordinates) {
                processedData.coordinates = coordinates;
            } else if (geomType === 'CIRCLE') {
                if (zoneData.centerPoint && zoneData.radius) {
                    processedData.centerPoint = zoneData.centerPoint;
                    processedData.radius = zoneData.radius;
                }
            } else if (geomType === 'RECTANGLE') {
                if (zoneData.bounds) {
                    processedData.bounds = zoneData.bounds;
                }
            }

            const response = await zonesAPI.createZone(processedData);

            if (response.zone) {
                toast.success('Zone created successfully!');
                setShowMapDrawing(false);
                setEditingZone(null);
                onZonesUpdated();
            } else {
                toast.error(response.message || 'Failed to create zone');
            }
        } catch (error) {
            console.error('Error creating zone:', error);
            toast.error('Error creating zone: ' + error.message);
        }
    };

    const handleZoneUpdated = async (zoneData) => {
        try {
            setLoading(true);

            // Prepare data based on geometry type for backend
            const { coordinates, geometryType, ...otherData } = zoneData;

            const geomType = (geometryType || '').toUpperCase();

            const updateData = {
                ...otherData,
                geometryType: geomType || 'POLYGON'
            };

            if (geomType === 'POLYGON' && coordinates) {
                updateData.coordinates = coordinates;
            } else if (geomType === 'CIRCLE') {
                if (zoneData.centerPoint) {
                    updateData.centerPoint = zoneData.centerPoint;
                } else if (coordinates?.lat && coordinates?.lng) {
                    updateData.centerPoint = { lat: coordinates.lat, lng: coordinates.lng };
                }
                if (zoneData.radius !== undefined) {
                    updateData.radius = zoneData.radius;
                } else if (coordinates?.radius !== undefined) {
                    updateData.radius = coordinates.radius;
                }
            } else if (geomType === 'RECTANGLE') {
                if (zoneData.bounds) {
                    updateData.bounds = zoneData.bounds;
                } else if (coordinates) {
                    updateData.bounds = coordinates;
                }
            }

            const response = await zonesAPI.updateZone(editingZone.id, updateData);

            if (response.zone) {
                toast.success('Zone updated successfully!');
                setShowMapDrawing(false);
                setEditingZone(null);
                onZonesUpdated();
            } else {
                toast.error(response.message || 'Failed to update zone');
            }
        } catch (error) {
            console.error('Error updating zone:', error);
            toast.error('Failed to update zone');
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteZone = async (zoneId) => {
        if (!window.confirm('Are you sure you want to delete this zone? All linked tariffs will be unlinked.')) return;

        try {
            setLoading(true);
            await zonesAPI.deleteZone(zoneId);
            toast.success('Zone deleted successfully!');
            onZonesUpdated();
        } catch (error) {
            console.error('Error deleting zone:', error);
            toast.error('Failed to delete zone');
        } finally {
            setLoading(false);
        }
    };

    const handleManageTariffs = (zone) => {
        setSelectedZone(zone);
        setShowTariffLinking(true);
    };

    const handleToggleZoneStatus = async (zone) => {
        if (!zone?.id) return;
        const nextStatus = zone.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
        try {
            const response = await zonesAPI.updateZone(zone.id, { status: nextStatus });
            if (response.zone) {
                toast.success(`Zone marked as ${nextStatus === 'ACTIVE' ? 'active' : 'inactive'}`);
                onZonesUpdated();
            }
        } catch (error) {
            console.error('Error toggling zone status:', error);
            toast.error('Failed to update zone status');
        }
    };

    const handleTariffLink = async (tariffId, isLinked) => {
        try {
            if (isLinked) {
                await zonesAPI.linkTariffs(selectedZone.id, [tariffId]);
                toast.success('Tariff linked to zone!');
            } else {
                await zonesAPI.unlinkTariff(selectedZone.id, tariffId);
                toast.success('Tariff unlinked from zone!');
            }
            setZoneTariffs(prev => {
                const current = prev[selectedZone.id] || [];
                let updated;
                if (isLinked) {
                    const tariffToAdd = tariffs.find(t => t.id === tariffId) || current.find(t => t.id === tariffId);
                    updated = tariffToAdd && !current.some(t => t.id === tariffId)
                        ? [...current, tariffToAdd]
                        : current;
                } else {
                    updated = current.filter(t => t.id !== tariffId);
                }
                return {
                    ...prev,
                    [selectedZone.id]: updated
                };
            });
            onZonesUpdated();
        } catch (error) {
            console.error('Error managing tariff link:', error?.response?.data || error.message, error);
            toast.error(`Failed to ${isLinked ? 'link' : 'unlink'} tariff: ${error?.response?.data?.error || error.message}`);
        }
    };

    const editingTemplate = editingZone ? {
        id: editingZone.id,
        zoneName: editingZone.zoneName || editingZone.name,
        description: editingZone.description,
        zoneType: editingZone.zoneType || 'CUSTOM',
        coordinates: normalizeStructuredField(editingZone.coordinates, []),
        centerPoint: normalizeStructuredField(editingZone.centerPoint, null),
        radius: editingZone.radius ?? normalizeStructuredField(editingZone.radius, null),
        bounds: normalizeStructuredField(editingZone.bounds, null),
        geometryType: editingZone.geometryType || editingZone.rawBoundaries?.geometryType || 'POLYGON',
        icon: editingZone.icon || '📍'
    } : null;

    const drawingMapCenter = editingTemplate?.centerPoint || getZoneCenter(editingZone) || { lat: 40.7128, lng: -74.0060 };

    const overviewCenter = (() => {
        if (!Array.isArray(zones) || zones.length === 0) return { lat: 40.7128, lng: -74.0060 };
        const zoneWithCenter = zones.find(z => getZoneCenter(z));
        return getZoneCenter(zoneWithCenter) || { lat: 40.7128, lng: -74.0060 };
    })();

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">Zone Management</h2>
                    <p className="text-gray-600">Draw zones and link tariffs - simple and flexible</p>
                </div>
                <Button onClick={handleCreateZone} disabled={loading}>
                    <PlusIcon className="h-4 w-4 mr-2" />
                    Create Zone
                </Button>
            </div>

            {/* Zones Grid */}
            {loading && <LoadingSpinner />}

            {zones.length === 0 ? (
                <div className="text-center py-12">
                    <MapIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No Zones Created</h3>
                    <p className="text-gray-600 mb-4">Create your first service zone to get started</p>
                    <Button onClick={handleCreateZone}>
                        <PlusIcon className="h-4 w-4 mr-2" />
                        Create First Zone
                    </Button>
                </div>
            ) : (
                <div className="grid gap-6 lg:grid-cols-[1.45fr,1fr]">
                    <div className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-2 gap-4">
                            {zones.map((zone) => (
                                <ZoneCard
                                    key={zone.id}
                                    zone={zone}
                                    tariffs={zoneTariffs[zone.id] || []}
                                    onEdit={() => handleEditZone(zone)}
                                    onDelete={() => handleDeleteZone(zone.id)}
                                    onManageTariffs={() => handleManageTariffs(zone)}
                                    onToggleStatus={() => handleToggleZoneStatus(zone)}
                                />
                            ))}
                        </div>
                    </div>
                    <div className="lg:sticky lg:top-24 h-full">
                        <ZoneOverviewMap zones={zones} mapCenter={overviewCenter} />
                    </div>
                </div>
            )}

            {/* Zone Creation/Edit Modal */}
            <GoogleMapDrawing
                isOpen={showMapDrawing}
                onClose={() => {
                    setShowMapDrawing(false);
                    setEditingZone(null);
                }}
                onZoneCreated={handleZoneCreated}
                onZoneEdited={handleZoneUpdated}
                template={editingTemplate}
                zones={zones.filter(z => !editingZone || z.id !== editingZone.id)}
                mapCenter={drawingMapCenter}
            />

            {/* Tariff Linking Modal */}
            {showTariffLinking && selectedZone && (
                <TariffLinkingModal
                    zone={selectedZone}
                    allTariffs={tariffs}
                    linkedTariffs={zoneTariffs[selectedZone.id] || []}
                    onClose={() => {
                        setShowTariffLinking(false);
                        setSelectedZone(null);
                    }}
                    onTariffToggle={handleTariffLink}
                />
            )}
        </div>
    );
};

// Simple Zone Card Component
const statusStyles = {
    ACTIVE: 'bg-emerald-100 text-emerald-700 border border-emerald-200',
    INACTIVE: 'bg-slate-100 text-slate-600 border border-slate-200',
    MAINTENANCE: 'bg-amber-100 text-amber-700 border border-amber-200'
};

const ZoneCard = ({ zone, tariffs, onEdit, onDelete, onManageTariffs, onToggleStatus }) => {
    const status = zone.status || (zone.isActive ? 'ACTIVE' : 'INACTIVE');
    const tariffTags = Array.isArray(tariffs) ? tariffs : [];

    return (
        <div className="relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all hover:shadow-lg">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-500 via-sky-500 to-blue-300 opacity-60" />
            <div className="p-6 space-y-4">
                <div className="flex items-start justify-between">
                    <div>
                        <div className="flex items-center space-x-2">
                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-xl">
                                {zone.icon || '📍'}
                            </div>
                            <div>
                                <h3 className="text-lg font-semibold text-slate-900">{zone.zoneName || zone.name}</h3>
                                <p className="text-xs uppercase tracking-wide text-slate-400">
                                    {zone.zoneType || 'Service Area'}
                                </p>
                            </div>
                        </div>
                        {zone.description && (
                            <p className="mt-3 text-sm text-slate-600">{zone.description}</p>
                        )}
                    </div>
                    <div className="flex flex-col items-end space-y-2">
                        <button
                            onClick={(event) => {
                                event.stopPropagation();
                                onToggleStatus && onToggleStatus();
                            }}
                            className={`inline-flex items-center space-x-1 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${statusStyles[status] || statusStyles.ACTIVE}`}
                        >
                            <span>{status === 'ACTIVE' ? 'Active' : status === 'INACTIVE' ? 'Inactive' : status}</span>
                        </button>
                        <span className="text-xs text-slate-400">
                            Priority {zone.priority ?? 0}
                        </span>
                    </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>Geometry</span>
                        <span>{zone.geometryType || 'POLYGON'}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                        <span>Center</span>
                        <span>
                            {zone.centerPoint?.lat
                                ? `${zone.centerPoint.lat.toFixed(4)}, ${zone.centerPoint.lng.toFixed(4)}`
                                : 'N/A'}
                        </span>
                    </div>
                </div>

                <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm text-slate-600">
                        <div className="flex items-center space-x-2">
                            <LinkIcon className="h-4 w-4 text-slate-400" />
                            <span>
                                {tariffTags.length} tariff{tariffTags.length === 1 ? '' : 's'} linked
                            </span>
                        </div>
                        <button
                            onClick={(event) => {
                                event.stopPropagation();
                                onManageTariffs && onManageTariffs();
                            }}
                            className="text-xs font-medium text-blue-600 hover:text-blue-800"
                        >
                            Manage
                        </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {tariffTags.length === 0 ? (
                            <span className="rounded-full border border-dashed border-slate-300 px-3 py-1 text-xs text-slate-400">
                                No tariffs linked
                            </span>
                        ) : (
                            tariffTags.slice(0, 6).map(tariff => (
                                <span
                                    key={tariff.id}
                                    className="inline-flex items-center space-x-1 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700"
                                >
                                    <BoltIcon className="h-3.5 w-3.5 text-blue-500" />
                                    <span>{tariff.name}</span>
                                </span>
                            ))
                        )}
                        {tariffTags.length > 6 && (
                            <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-500">
                                +{tariffTags.length - 6} more
                            </span>
                        )}
                    </div>
                </div>
            </div>

            <div className="border-t border-slate-200 bg-slate-50 px-6 py-4">
                <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={onEdit} className="flex-1">
                        <PencilIcon className="h-4 w-4 mr-1" />
                        Edit
                    </Button>
                    <Button size="sm" variant="secondary" onClick={onManageTariffs} className="flex-1">
                        <LinkIcon className="h-4 w-4 mr-1" />
                        Tariffs
                    </Button>
                    <Button size="sm" variant="danger" onClick={onDelete}>
                        <TrashIcon className="h-4 w-4" />
                    </Button>
                </div>
            </div>
        </div>
    );
};

// Tariff Linking Modal
const TariffLinkingModal = ({ zone, allTariffs, linkedTariffs, onClose, onTariffToggle }) => {
    const linkedTariffIds = linkedTariffs.map(t => t.id);

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 max-h-[80vh] overflow-hidden">
                <div className="p-6 border-b">
                    <h3 className="text-lg font-medium text-gray-900">
                        Manage Tariffs for {zone.zoneName || zone.name}
                    </h3>
                    <p className="text-sm text-gray-600 mt-1">
                        Link or unlink tariffs for this zone
                    </p>
                </div>

                <div className="p-6 max-h-96 overflow-y-auto">
                    {allTariffs.length === 0 ? (
                        <div className="text-center py-8 text-gray-500">
                            No tariffs available. Create tariffs first.
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {allTariffs.map((tariff) => {
                                const isLinked = linkedTariffIds.includes(tariff.id);
                                return (
                                    <div key={tariff.id} className="flex items-center justify-between p-3 border rounded-lg">
                                        <div>
                                            <div className="font-medium text-gray-900">{tariff.name}</div>
                                            <div className="text-sm text-gray-600">
                                                Base: ${tariff.baseFare} • Per km: ${tariff.perKmRate}
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => onTariffToggle(tariff.id, !isLinked)}
                                            className={`px-3 py-1 text-sm rounded-full ${isLinked
                                                ? 'bg-green-100 text-green-800 hover:bg-green-200'
                                                : 'bg-gray-100 text-gray-800 hover:bg-gray-200'
                                                }`}
                                        >
                                            {isLinked ? 'Linked' : 'Link'}
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                <div className="p-6 border-t">
                    <Button onClick={onClose} className="w-full">
                        Done
                    </Button>
                </div>
            </div>
        </div>
    );
};

export default SimplifiedZoneManager;
