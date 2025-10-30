import {
    CurrencyDollarIcon,
    MapIcon,
    PlusIcon,
    Squares2X2Icon,
    WrenchScrewdriverIcon
} from '@heroicons/react/24/outline';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Button, LoadingSpinner } from '../components/ui';
import { tariffsAPI, zonesAPI } from '../services/api';

// Import our new enhanced components
import ZoneTemplates from '../components/ZoneManagement/ZoneTemplates';
import ZoneCard from '../components/ZoneManagement/ZoneCard';
import EnhancedMapDrawing from '../components/ZoneManagement/EnhancedMapDrawing';
import PricingWizard from '../components/PricingManagement/PricingWizard';
import PricingMatrix from '../components/PricingManagement/PricingMatrix';
import PricingTemplates from '../components/PricingManagement/PricingTemplates';

const Zones = () => {
    const [loading, setLoading] = useState(true);
    const [zones, setZones] = useState([]);
    const [tariffs, setTariffs] = useState([]);
    
    // View state management
    const [activeView, setActiveView] = useState('overview'); // overview, zones, pricing, matrix
    const [selectedZone, setSelectedZone] = useState(null);
    
    // Zone creation state
    const [showZoneTemplates, setShowZoneTemplates] = useState(false);
    const [showZoneDrawing, setShowZoneDrawing] = useState(false);
    const [currentTemplate, setCurrentTemplate] = useState(null);
    
    // Pricing state
    const [showPricingWizard, setShowPricingWizard] = useState(false);
    const [showPricingTemplates, setShowPricingTemplates] = useState(false);
    const [selectedZoneForPricing, setSelectedZoneForPricing] = useState(null);

    // Map center - default to NYC
    const [mapCenter, setMapCenter] = useState([40.7128, -74.0060]);

    // Attempt to center map on user's current location
    useEffect(() => {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const { latitude, longitude } = position.coords;
                    setMapCenter([latitude, longitude]);
                },
                (error) => {
                    console.warn('Geolocation error:', error);
                }
            );
        }
    }, []);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            setLoading(true);

            // Load zones with tariff counts
            const zonesResponse = await zonesAPI.getZones().catch(() => ({ zones: [] }));
            setZones(zonesResponse.zones || []);

            // Load tariffs  
            const tariffsResponse = await tariffsAPI.getTariffs().catch(() => ({ tariffs: [] }));
            setTariffs(tariffsResponse.tariffs || []);

        } catch (error) {
            console.error('Data load error:', error);
            toast.error('Failed to load zones and tariffs');
        } finally {
            setLoading(false);
        }
    };

    // Zone Management Handlers
    const handleTemplateSelect = (template) => {
        setCurrentTemplate(template);
        setShowZoneTemplates(false);
        setShowZoneDrawing(true);
    };

    const handleZoneCreated = async (zoneData) => {
        try {
            const response = await zonesAPI.createZone(zoneData);
            if (response.zone) {
                setZones(prev => [response.zone, ...prev]);
                toast.success('Zone created successfully!');
                setShowZoneDrawing(false);
                setCurrentTemplate(null);
            }
        } catch (error) {
            console.error('Error creating zone:', error);
            toast.error('Failed to create zone');
        }
    };

    const handleZoneEdited = async (zoneData) => {
        try {
            const response = await zonesAPI.updateZone(zoneData.id, zoneData);
            if (response.zone) {
                setZones(prev => prev.map(z => z.id === zoneData.id ? response.zone : z));
                toast.success('Zone updated successfully!');
            }
        } catch (error) {
            console.error('Error updating zone:', error);
            toast.error('Failed to update zone');
        }
    };

    const handleZoneDeleted = async (zoneId) => {
        if (!confirm('Are you sure you want to delete this zone?')) return;
        
        try {
            await zonesAPI.deleteZone(zoneId);
            setZones(prev => prev.filter(z => z.id !== zoneId));
            toast.success('Zone deleted successfully!');
        } catch (error) {
            console.error('Error deleting zone:', error);
            toast.error('Failed to delete zone');
        }
    };

    // Pricing Management Handlers
    const handleCreatePricing = (options = {}) => {
        setSelectedZoneForPricing(options.zoneId || null);
        setShowPricingWizard(true);
    };

    const handleEditTariff = (tariff) => {
        setSelectedZoneForPricing(tariff.zoneId);
        setShowPricingWizard(true);
        // Could pass tariff data to wizard for editing
    };

    const handlePricingCreated = async (pricingData) => {
        try {
            if (Array.isArray(pricingData)) {
                // Bulk creation from wizard
                const response = await tariffsAPI.createBulkTariffs({ tariffs: pricingData });
                if (response.created) {
                    setTariffs(prev => [...prev, ...response.created]);
                    toast.success(`${response.created.length} pricing rules created!`);
                }
            } else {
                // Single tariff creation
                const response = await tariffsAPI.createTariff(pricingData);
                if (response.tariff) {
                    setTariffs(prev => [response.tariff, ...prev]);
                    toast.success('Pricing rule created!');
                }
            }
            setShowPricingWizard(false);
            setSelectedZoneForPricing(null);
        } catch (error) {
            console.error('Error creating pricing:', error);
            toast.error('Failed to create pricing rules');
        }
    };

    const handleViewZonePricing = (zone) => {
        setSelectedZone(zone);
        setActiveView('pricing');
    };

    const handleSelectZone = (zone) => {
        setSelectedZone(zone);
        // Could show zone details or highlight on map
    };

    const handleZoneSubmit = async (event) => {
        event.preventDefault();

        if (!zoneForm.name || zoneForm.coordinates.length === 0) {
            toast.error('Zone name and map coordinates are required');
            return;
        }

        try {
            setSavingZone(true);

            // Transform frontend data to match backend expectations
            const submitData = {
                zoneName: zoneForm.name,  // Backend expects 'zoneName' not 'name'
                zoneType: zoneForm.type || 'SERVICE_AREA',
                polygonGeojson: zoneForm.coordinates, // Backend expects 'polygonGeojson' not 'coordinates'
                priceMultiplier: parseFloat(zoneForm.priceMultiplier) || 1.0,
                pickupAllowed: zoneForm.active !== false, // Use active status for pickupAllowed
                dropoffAllowed: zoneForm.active !== false,
                notes: zoneForm.description || null
            };

            if (editingZone) {
                await zonesAPI.updateZone(editingZone.id, submitData);
                toast.success('Zone updated successfully');
            } else {
                await zonesAPI.createZone(submitData);
                toast.success('Zone created successfully');
            }

            setShowZoneModal(false);
            setEditingZone(null);
            resetZoneForm();
            await loadData();

        } catch (error) {
            console.error('Zone save error:', error);
            toast.error(error.response?.data?.error || 'Failed to save zone');
        } finally {
            setSavingZone(false);
        }
    };

    const handleTariffSubmit = async (event) => {
        event.preventDefault();

        const requiredFields = ['baseFare', 'perKmRate', 'perMinuteRate', 'minimumFare'];
        const missingField = requiredFields.find(field => !tariffForm[field]);

        if (missingField) {
            toast.error(`${missingField} is required`);
            return;
        }

        try {
            setSavingTariff(true);

            // Transform frontend data to match backend expectations
            const submitData = {
                serviceMode: tariffForm.serviceType || 'TAXI', // Backend expects 'serviceMode' not 'serviceType'
                vehicleType: tariffForm.vehicleType || 'SEDAN',
                zoneId: tariffForm.zoneId || null,
                baseFare: parseFloat(tariffForm.baseFare),
                perKmRate: parseFloat(tariffForm.perKmRate),
                perMinuteRate: parseFloat(tariffForm.perMinuteRate),
                minimumFare: parseFloat(tariffForm.minimumFare),
                waitingFeePerMinute: parseFloat(tariffForm.waitingRate) || 0, // Backend expects 'waitingFeePerMinute' not 'waitingRate'
                cancellationFee: parseFloat(tariffForm.cancellationFee) || 0,
                currency: tariffForm.currency || 'USD'
            };

            if (editingTariff) {
                await tariffsAPI.updateTariff(editingTariff.id, submitData);
                toast.success('Tariff updated successfully');
            } else {
                await tariffsAPI.createTariff(submitData);
                toast.success('Tariff created successfully');
            }

            setShowTariffModal(false);
            setEditingTariff(null);
            resetTariffForm();
            await loadData();

        } catch (error) {
            console.error('Tariff save error:', error);
            toast.error(error.response?.data?.error || 'Failed to save tariff');
        } finally {
            setSavingTariff(false);
        }
    };

    const handleEditZone = (zone) => {
        setEditingZone(zone);
        setZoneForm({
            name: zone.name || '',
            type: zone.type || 'SERVICE_AREA',
            priceMultiplier: zone.priceMultiplier || 1.0,
            coordinates: zone.coordinates || [],
            description: zone.description || '',
            active: zone.active !== false
        });
        setShowZoneModal(true);
    };

    const handleEditTariff = (tariff) => {
        setEditingTariff(tariff);
        setTariffForm({
            name: tariff.name || '',
            serviceType: tariff.serviceType || 'TAXI',
            vehicleType: tariff.vehicleType || 'SEDAN',
            zoneId: tariff.zoneId || '',
            baseFare: tariff.baseFare || '',
            perKmRate: tariff.perKmRate || '',
            perMinuteRate: tariff.perMinuteRate || '',
            minimumFare: tariff.minimumFare || '',
            waitingRate: tariff.waitingRate || '',
            cancellationFee: tariff.cancellationFee || '',
            currency: tariff.currency || 'USD'
        });
        setShowTariffModal(true);
    };

    const handleDeleteZone = async (zoneId) => {
        if (!window.confirm('Are you sure you want to delete this zone?')) return;

        try {
            await zonesAPI.deleteZone(zoneId);
            toast.success('Zone deleted successfully');
            await loadData();
        } catch (error) {
            console.error('Zone delete error:', error);
            toast.error('Failed to delete zone');
        }
    };

    const handleDeleteTariff = async (tariffId) => {
        if (!window.confirm('Are you sure you want to delete this tariff?')) return;

        try {
            await tariffsAPI.deleteTariff(tariffId);
            toast.success('Tariff deleted successfully');
            await loadData();
        } catch (error) {
            console.error('Tariff delete error:', error);
            toast.error('Failed to delete tariff');
        }
    };

    const handleToggleZoneStatus = async (zone) => {
        try {
            const newActiveStatus = !zone.active;
            
            const submitData = {
                zoneName: zone.name,
                zoneType: zone.type || 'SERVICE_AREA',
                polygonGeojson: zone.coordinates,
                priceMultiplier: zone.priceMultiplier || 1.0,
                pickupAllowed: newActiveStatus,
                dropoffAllowed: newActiveStatus,
                notes: zone.description || null
            };

            await zonesAPI.updateZone(zone.id, submitData);
            toast.success(`Zone ${newActiveStatus ? 'activated' : 'deactivated'} successfully`);
            await loadData();
        } catch (error) {
            console.error('Zone toggle error:', error);
            toast.error('Failed to update zone status');
        }
    };

    const resetZoneForm = () => {
        setZoneForm({
            name: '',
            type: 'SERVICE_AREA',
            priceMultiplier: 1.0,
            coordinates: [],
            description: '',
            active: true
        });
    };

    const resetTariffForm = () => {
        setTariffForm({
            name: '',
            serviceType: 'TAXI',
            vehicleType: 'SEDAN',
            zoneId: '',
            baseFare: '',
            perKmRate: '',
            perMinuteRate: '',
            minimumFare: '',
            waitingRate: '',
            cancellationFee: '',
            currency: 'USD'
        });
    };

    const formatCurrency = (amount, currency = 'USD') => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: currency
        }).format(amount || 0);
    };

    const zoneTypes = [
        { value: 'SERVICE_AREA', label: 'Service Area' },
        { value: 'SURGE_ZONE', label: 'Surge Zone' },
        { value: 'RESTRICTED_AREA', label: 'Restricted Area' },
        { value: 'AIRPORT_ZONE', label: 'Airport Zone' }
    ];

    const serviceTypes = [
        { value: 'TAXI', label: 'Taxi' },
        { value: 'DELIVERY', label: 'Delivery' },
        { value: 'COURIER', label: 'Courier' }
    ];

    const vehicleTypes = [
        { value: 'SEDAN', label: 'Sedan' },
        { value: 'SUV', label: 'SUV' },
        { value: 'HATCHBACK', label: 'Hatchback' },
        { value: 'VAN', label: 'Van' },
        { value: 'TRUCK', label: 'Truck' },
        { value: 'MOTORCYCLE', label: 'Motorcycle' }
    ];

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <LoadingSpinner size="large" />
                <p className="ml-4 text-gray-600">Loading zones and tariffs...</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Zone Management</h1>
                    <p className="text-gray-600">Create service zones and configure pricing tariffs</p>
                </div>
            </div>

            {/* Tab Navigation */}
            <div className="border-b border-gray-200">
                <nav className="-mb-px flex space-x-8">
                    <button
                        onClick={() => setActiveTab('zones')}
                        className={`py-2 px-1 border-b-2 font-medium text-sm flex items-center space-x-2 ${activeTab === 'zones'
                            ? 'border-blue-500 text-blue-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                            }`}
                    >
                        <MapIcon className="w-5 h-5" />
                        <span>Service Zones ({zones.length})</span>
                    </button>
                    <button
                        onClick={() => setActiveTab('tariffs')}
                        className={`py-2 px-1 border-b-2 font-medium text-sm flex items-center space-x-2 ${activeTab === 'tariffs'
                            ? 'border-blue-500 text-blue-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                            }`}
                    >
                        <CurrencyDollarIcon className="w-5 h-5" />
                        <span>Pricing Tariffs ({tariffs.length})</span>
                    </button>
                </nav>
            </div>

            {/* Zones Tab */}
            {activeTab === 'zones' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Zone List */}
                    <Card>
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-lg font-semibold text-gray-900">Service Zones</h2>
                            <Button
                                variant="primary"
                                size="sm"
                                icon={<PlusIcon className="w-4 h-4" />}
                                onClick={() => {
                                    resetZoneForm();
                                    setEditingZone(null);
                                    setShowZoneModal(true);
                                }}
                            >
                                New Zone
                            </Button>
                        </div>

                        {zones.length === 0 ? (
                            <div className="text-center py-8 text-gray-500">
                                <MapIcon className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                                <p className="text-lg font-medium">No zones created yet</p>
                                <p>Create your first service zone to get started</p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {zones.map((zone) => (
                                    <div key={zone.id} className="border border-gray-200 rounded-lg p-4">
                                        <div className="flex justify-between items-start">
                                            <div className="flex-1">
                                                <h3 className="font-medium text-gray-900">{zone.name}</h3>
                                                <p className="text-sm text-gray-500">
                                                    {zoneTypes.find(t => t.value === zone.type)?.label || zone.type}
                                                </p>
                                                {zone.description && (
                                                    <p className="text-sm text-gray-600 mt-1">{zone.description}</p>
                                                )}
                                                <div className="mt-2 flex items-center space-x-4 text-xs text-gray-500">
                                                    <span>Multiplier: {zone.priceMultiplier}x</span>
                                                    <button
                                                        onClick={() => handleToggleZoneStatus(zone)}
                                                        className={`px-2 py-1 rounded-full cursor-pointer hover:opacity-80 transition-opacity ${zone.active
                                                            ? 'bg-green-100 text-green-800'
                                                            : 'bg-red-100 text-red-800'
                                                        }`}
                                                        title={`Click to ${zone.active ? 'deactivate' : 'activate'} zone`}
                                                    >
                                                        {zone.active ? 'Active' : 'Inactive'}
                                                    </button>
                                                </div>
                                            </div>
                                            <div className="flex items-center space-x-2">
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    icon={<PencilIcon className="w-4 h-4" />}
                                                    onClick={() => handleEditZone(zone)}
                                                    title="Edit zone"
                                                />
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    icon={<TrashIcon className="w-4 h-4" />}
                                                    onClick={() => handleDeleteZone(zone.id)}
                                                    className="text-red-600 hover:text-red-700"
                                                    title="Delete zone"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>

                    {/* Interactive Map */}
                    <Card>
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-lg font-semibold text-gray-900">Interactive Map</h2>
                            <div className="text-sm text-gray-600">
                                <p>🔵 Click polygon tool to draw zone boundaries</p>
                                <p>✏️ Click edit tool to modify existing zones</p>
                            </div>
                        </div>

                        {/* Leaflet Map Container */}
                        <div className="w-full h-96 rounded-lg border border-gray-200 overflow-hidden">
                            <MapContainer
                                center={mapCenter}
                                zoom={mapZoom}
                                style={{ height: '100%', width: '100%' }}
                                whenCreated={(mapInstance) => {
                                    mapRef.current = mapInstance;
                                }}
                            >
                                <TileLayer
                                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                                />
                                
                                <FeatureGroup>
                                    <EditControl
                                        position="topright"
                                        onCreated={handleDrawCreated}
                                        onEdited={handleDrawEdited}
                                        onDeleted={handleDrawDeleted}
                                        draw={{
                                            rectangle: false,
                                            circle: false,
                                            circlemarker: false,
                                            marker: false,
                                            polyline: false,
                                            polygon: {
                                                allowIntersection: false,
                                                showArea: true,
                                                metric: true,
                                                shapeOptions: {
                                                    color: '#3B82F6',
                                                    fillOpacity: 0.3
                                                }
                                            }
                                        }}
                                    />
                                    
                                    {/* Display existing zones */}
                                    {zones.map((zone) => (
                                        zone.coordinates && zone.coordinates.length > 0 && (
                                            <Polygon
                                                key={zone.id}
                                                positions={zone.coordinates}
                                                pathOptions={{
                                                    color: zone.active ? '#10B981' : '#EF4444',
                                                    fillOpacity: 0.2
                                                }}
                                            />
                                        )
                                    ))}
                                </FeatureGroup>
                            </MapContainer>
                        </div>
                        
                        <div className="mt-4 text-sm text-gray-600 space-y-1">
                            <p><strong>Instructions:</strong></p>
                            <p>• Use the polygon tool (⬜) to draw a new zone</p>
                            <p>• Click points on the map to create boundaries</p>
                            <p>• Click edit tool (✏️) to modify existing zones</p>
                            <p>• Click delete tool (🗑️) to remove a zone</p>
                            <p>• Fill in zone details below and click "Create Zone"</p>
                        </div>
                    </Card>
                </div>
            )}

            {/* Tariffs Tab */}
            {activeTab === 'tariffs' && (
                <div>
                    <Card>
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-lg font-semibold text-gray-900">Pricing Tariffs</h2>
                            <Button
                                variant="primary"
                                icon={<PlusIcon className="w-4 h-4" />}
                                onClick={() => {
                                    resetTariffForm();
                                    setEditingTariff(null);
                                    setShowTariffModal(true);
                                }}
                            >
                                New Tariff
                            </Button>
                        </div>

                        {tariffs.length === 0 ? (
                            <div className="text-center py-8 text-gray-500">
                                <CurrencyDollarIcon className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                                <p className="text-lg font-medium">No tariffs configured</p>
                                <p>Create pricing rules for different services and vehicle types</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {tariffs.map((tariff) => (
                                    <div key={tariff.id} className="border border-gray-200 rounded-lg p-4">
                                        <div className="flex justify-between items-start mb-3">
                                            <div>
                                                <h3 className="font-medium text-gray-900">{tariff.name}</h3>
                                                <p className="text-sm text-gray-500">
                                                    {tariff.serviceType} • {tariff.vehicleType}
                                                </p>
                                            </div>
                                            <div className="flex items-center space-x-1">
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    icon={<PencilIcon className="w-4 h-4" />}
                                                    onClick={() => handleEditTariff(tariff)}
                                                />
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    icon={<TrashIcon className="w-4 h-4" />}
                                                    onClick={() => handleDeleteTariff(tariff.id)}
                                                    className="text-red-600 hover:text-red-700"
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-2 text-sm">
                                            <div className="flex justify-between">
                                                <span className="text-gray-600">Base Fare:</span>
                                                <span className="font-medium">{formatCurrency(tariff.baseFare, tariff.currency)}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-gray-600">Per Km:</span>
                                                <span className="font-medium">{formatCurrency(tariff.perKmRate, tariff.currency)}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-gray-600">Per Minute:</span>
                                                <span className="font-medium">{formatCurrency(tariff.perMinuteRate, tariff.currency)}</span>
                                            </div>
                                            <div className="flex justify-between border-t pt-2">
                                                <span className="text-gray-600">Minimum:</span>
                                                <span className="font-medium">{formatCurrency(tariff.minimumFare, tariff.currency)}</span>
                                            </div>
                                            {tariff.zoneId && (
                                                <div className="text-xs text-blue-600 mt-2">
                                                    Linked to: {zones.find(z => z.id === tariff.zoneId)?.name || 'Unknown Zone'}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>
                </div>
            )}

            {/* Zone Modal */}
            <Modal
                isOpen={showZoneModal}
                onClose={() => {
                    setShowZoneModal(false);
                    setEditingZone(null);
                    resetZoneForm();
                }}
                title={editingZone ? 'Edit Zone' : 'Create New Zone'}
            >
                <form onSubmit={handleZoneSubmit} className="space-y-4">
                    <FormInput
                        label="Zone Name"
                        value={zoneForm.name}
                        onChange={(e) => setZoneForm(prev => ({ ...prev, name: e.target.value }))}
                        placeholder="Downtown Area"
                        required
                    />

                    <FormSelect
                        label="Zone Type"
                        value={zoneForm.type}
                        onChange={(e) => setZoneForm(prev => ({ ...prev, type: e.target.value }))}
                        required
                    >
                        {zoneTypes.map(type => (
                            <option key={type.value} value={type.value}>{type.label}</option>
                        ))}
                    </FormSelect>

                    <FormInput
                        label="Price Multiplier"
                        type="number"
                        step="0.1"
                        min="0.1"
                        value={zoneForm.priceMultiplier}
                        onChange={(e) => setZoneForm(prev => ({ ...prev, priceMultiplier: parseFloat(e.target.value) }))}
                        required
                    />

                    <FormTextarea
                        label="Description"
                        value={zoneForm.description}
                        onChange={(e) => setZoneForm(prev => ({ ...prev, description: e.target.value }))}
                        placeholder="Optional description for this zone"
                        rows={3}
                    />

                    <div className="flex items-center">
                        <input
                            type="checkbox"
                            id="zoneActive"
                            checked={zoneForm.active}
                            onChange={(e) => setZoneForm(prev => ({ ...prev, active: e.target.checked }))}
                            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        <label htmlFor="zoneActive" className="ml-2 text-sm text-gray-700">
                            Zone is active
                        </label>
                    </div>

                    <div className="border-t pt-4">
                        <p className="text-sm text-gray-600 mb-2">
                            Use the map above to draw zone boundaries, or manually input coordinates:
                        </p>
                        <FormTextarea
                            label="Coordinates (JSON)"
                            value={JSON.stringify(zoneForm.coordinates, null, 2)}
                            onChange={(e) => {
                                try {
                                    const coords = JSON.parse(e.target.value);
                                    setZoneForm(prev => ({ ...prev, coordinates: coords }));
                                } catch (error) {
                                    // Invalid JSON, ignore
                                }
                            }}
                            placeholder='[[lat, lng], [lat, lng], ...]'
                            rows={4}
                            className="font-mono text-xs"
                        />
                    </div>

                    <div className="flex justify-end space-x-3 pt-4">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => {
                                setShowZoneModal(false);
                                setEditingZone(null);
                                resetZoneForm();
                            }}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            variant="primary"
                            loading={savingZone}
                        >
                            {editingZone ? 'Update Zone' : 'Create Zone'}
                        </Button>
                    </div>
                </form>
            </Modal>

            {/* Tariff Modal */}
            <Modal
                isOpen={showTariffModal}
                onClose={() => {
                    setShowTariffModal(false);
                    setEditingTariff(null);
                    resetTariffForm();
                }}
                title={editingTariff ? 'Edit Tariff' : 'Create New Tariff'}
            >
                <form onSubmit={handleTariffSubmit} className="space-y-4">
                    <FormInput
                        label="Tariff Name"
                        value={tariffForm.name}
                        onChange={(e) => setTariffForm(prev => ({ ...prev, name: e.target.value }))}
                        placeholder="Standard Taxi Rate"
                        required
                    />

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormSelect
                            label="Service Type"
                            value={tariffForm.serviceType}
                            onChange={(e) => setTariffForm(prev => ({ ...prev, serviceType: e.target.value }))}
                            required
                        >
                            {serviceTypes.map(type => (
                                <option key={type.value} value={type.value}>{type.label}</option>
                            ))}
                        </FormSelect>

                        <FormSelect
                            label="Vehicle Type"
                            value={tariffForm.vehicleType}
                            onChange={(e) => setTariffForm(prev => ({ ...prev, vehicleType: e.target.value }))}
                            required
                        >
                            {vehicleTypes.map(type => (
                                <option key={type.value} value={type.value}>{type.label}</option>
                            ))}
                        </FormSelect>
                    </div>

                    <FormSelect
                        label="Linked Zone (Optional)"
                        value={tariffForm.zoneId}
                        onChange={(e) => setTariffForm(prev => ({ ...prev, zoneId: e.target.value }))}
                    >
                        <option value="">No specific zone</option>
                        {zones.map(zone => (
                            <option key={zone.id} value={zone.id}>{zone.name}</option>
                        ))}
                    </FormSelect>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormInput
                            label="Base Fare"
                            type="number"
                            step="0.01"
                            min="0"
                            value={tariffForm.baseFare}
                            onChange={(e) => setTariffForm(prev => ({ ...prev, baseFare: e.target.value }))}
                            required
                        />

                        <FormInput
                            label="Per Kilometer Rate"
                            type="number"
                            step="0.01"
                            min="0"
                            value={tariffForm.perKmRate}
                            onChange={(e) => setTariffForm(prev => ({ ...prev, perKmRate: e.target.value }))}
                            required
                        />

                        <FormInput
                            label="Per Minute Rate"
                            type="number"
                            step="0.01"
                            min="0"
                            value={tariffForm.perMinuteRate}
                            onChange={(e) => setTariffForm(prev => ({ ...prev, perMinuteRate: e.target.value }))}
                            required
                        />

                        <FormInput
                            label="Minimum Fare"
                            type="number"
                            step="0.01"
                            min="0"
                            value={tariffForm.minimumFare}
                            onChange={(e) => setTariffForm(prev => ({ ...prev, minimumFare: e.target.value }))}
                            required
                        />

                        <FormInput
                            label="Waiting Rate (per minute)"
                            type="number"
                            step="0.01"
                            min="0"
                            value={tariffForm.waitingRate}
                            onChange={(e) => setTariffForm(prev => ({ ...prev, waitingRate: e.target.value }))}
                        />

                        <FormInput
                            label="Cancellation Fee"
                            type="number"
                            step="0.01"
                            min="0"
                            value={tariffForm.cancellationFee}
                            onChange={(e) => setTariffForm(prev => ({ ...prev, cancellationFee: e.target.value }))}
                        />
                    </div>

                    <FormSelect
                        label="Currency"
                        value={tariffForm.currency}
                        onChange={(e) => setTariffForm(prev => ({ ...prev, currency: e.target.value }))}
                        required
                    >
                        <option value="USD">USD - US Dollar</option>
                        <option value="EUR">EUR - Euro</option>
                        <option value="GBP">GBP - British Pound</option>
                        <option value="CAD">CAD - Canadian Dollar</option>
                        <option value="AUD">AUD - Australian Dollar</option>
                    </FormSelect>

                    <div className="flex justify-end space-x-3 pt-4">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => {
                                setShowTariffModal(false);
                                setEditingTariff(null);
                                resetTariffForm();
                            }}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            variant="primary"
                            loading={savingTariff}
                        >
                            {editingTariff ? 'Update Tariff' : 'Create Tariff'}
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
};

export default Zones;