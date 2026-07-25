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
import PricingMatrix from '../components/PricingManagement/PricingMatrix';
import PricingTemplates from '../components/PricingManagement/PricingTemplates';
import PricingWizard from '../components/PricingManagement/PricingWizard';
import GoogleMapDrawing from '../components/ZoneManagement/GoogleMapDrawing';
import ZoneCard from '../components/ZoneManagement/ZoneCard';
import ZoneOverviewMap from '../components/ZoneManagement/ZoneOverviewMap';
import ZoneTariffManager from '../components/ZoneManagement/ZoneTariffManager';
import ZoneTariffManageView from '../components/ZoneManagement/ZoneTariffManageView';
import ZoneTemplates from '../components/ZoneManagement/ZoneTemplates';

const Zones = () => {
    const [loading, setLoading] = useState(true);
    const [zones, setZones] = useState([]);
    const [tariffs, setTariffs] = useState([]);

    // View state management
    const [activeView, setActiveView] = useState('overview'); // overview, zones, pricing, matrix
    // const [selectedZone, setSelectedZone] = useState(null); // Removed unused state

    // Zone creation state - simplified flow
    const [showZoneTemplates, setShowZoneTemplates] = useState(false);
    const [showZoneDrawing, setShowZoneDrawing] = useState(false);
    const [currentTemplate, setCurrentTemplate] = useState(null);
    // const [quickCreateMode, setQuickCreateMode] = useState(false); // Removed unused state

    // Pricing state
    const [showPricingWizard, setShowPricingWizard] = useState(false);
    const [showPricingTemplates, setShowPricingTemplates] = useState(false);
    const [selectedZoneForPricing, setSelectedZoneForPricing] = useState(null);

    // Tariff management state
    const [showTariffManager, setShowTariffManager] = useState(false);
    const [selectedZoneForTariffs, setSelectedZoneForTariffs] = useState(null);

    // Bulk-select state for multi-zone delete. `selectedZoneIds` is the
    // set of currently-ticked zones; the action bar appears whenever it's
    // non-empty. We keep it as a Set for O(1) toggle and pass `.has()`
    // down to ZoneCard so the card knows whether it's selected.
    const [selectedZoneIds, setSelectedZoneIds] = useState(() => new Set());
    const [bulkDeleting, setBulkDeleting] = useState(false);
    const toggleZoneSelected = (zoneId) => {
        setSelectedZoneIds((prev) => {
            const next = new Set(prev);
            if (next.has(zoneId)) next.delete(zoneId);
            else next.add(zoneId);
            return next;
        });
    };
    const selectAllZones = () => setSelectedZoneIds(new Set(zones.map((z) => z.id)));
    const clearZoneSelection = () => setSelectedZoneIds(new Set());
    // Tariff bulk-select state — same shape/pattern as zones above so
    // the Manage view can offer multi-delete for tariffs in one click.
    const [selectedTariffIds, setSelectedTariffIds] = useState(() => new Set());
    const [bulkDeletingTariffs, setBulkDeletingTariffs] = useState(false);
    const toggleTariffSelected = (tariffId) => {
        setSelectedTariffIds((prev) => {
            const next = new Set(prev);
            if (next.has(tariffId)) next.delete(tariffId);
            else next.add(tariffId);
            return next;
        });
    };
    const selectAllTariffs = () => setSelectedTariffIds(new Set(tariffs.map((t) => t.id)));
    const clearTariffSelection = () => setSelectedTariffIds(new Set());
    const handleBulkDeleteTariffs = async () => {
        const ids = Array.from(selectedTariffIds);
        if (ids.length === 0) return;
        if (!window.confirm(`Delete ${ids.length} tariff${ids.length === 1 ? '' : 's'}? They'll be detached from every zone they're attached to.`)) return;
        setBulkDeletingTariffs(true);
        const failed = [];
        for (const id of ids) {
            try { await tariffsAPI.deleteTariff(id); }
            catch (err) { console.error('bulk delete tariff failed:', id, err); failed.push(id); }
        }
        setBulkDeletingTariffs(false);
        clearTariffSelection();
        await loadData({ showLoading: false });
        if (failed.length === 0) toast.success(`Deleted ${ids.length} tariff${ids.length === 1 ? '' : 's'}`);
        else toast.error(`Deleted ${ids.length - failed.length} of ${ids.length}; ${failed.length} failed`);
    };

    const handleBulkDeleteZones = async () => {
        const ids = Array.from(selectedZoneIds);
        if (ids.length === 0) return;
        if (!window.confirm(`Delete ${ids.length} zone${ids.length === 1 ? '' : 's'}? Their pricing rules will be removed too.`)) return;
        setBulkDeleting(true);
        const failed = [];
        // Delete sequentially so we don't hammer the backend / hit
        // rate-limit middleware. Each successful delete is reflected
        // immediately in local state so the UI shows progress.
        for (const id of ids) {
            try {
                await zonesAPI.deleteZone(id);
                setZones((prev) => prev.filter((z) => z.id !== id));
                setTariffs((prev) => prev.filter((t) => t.zoneId !== id));
            } catch (err) {
                console.error('Bulk delete zone failed:', id, err);
                failed.push(id);
            }
        }
        setBulkDeleting(false);
        clearZoneSelection();
        if (failed.length === 0) {
            toast.success(`Deleted ${ids.length} zone${ids.length === 1 ? '' : 's'}`);
        } else {
            toast.error(`Deleted ${ids.length - failed.length} of ${ids.length}; ${failed.length} failed`);
        }
    };

    // Map center - default to NYC (Google Maps format: {lat, lng})
    const [mapCenter, setMapCenter] = useState({ lat: 40.7128, lng: -74.0060 });

    // Attempt to center map on company location or user's location
    useEffect(() => {
        // TODO: Get company's default location from profile/settings
        // For now, try to use user's current location
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const { latitude, longitude } = position.coords;
                    setMapCenter({ lat: latitude, lng: longitude });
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

    const loadData = async ({ showLoading = true } = {}) => {
        try {
            if (showLoading) {
                setLoading(true);
            }

            // Load zones with tariff counts
            const zonesResponse = await zonesAPI.getZones().catch(() => ({ zones: [] }));
            setZones(zonesResponse.zones || []);

            // Load tariffs  
            const tariffsResponse = await tariffsAPI.getTariffs().catch(() => ({ data: [] }));
            setTariffs(tariffsResponse.data || tariffsResponse.tariffs || []);

        } catch (error) {
            console.error('Data load error:', error);
            toast.error('Failed to load zones and tariffs');
        } finally {
            if (showLoading) {
                setLoading(false);
            }
        }
    };

    // Zone Management Handlers
    const handleTemplateSelect = (template) => {
        setCurrentTemplate(template);
        setShowZoneTemplates(false);
        setShowZoneDrawing(true);
        // setQuickCreateMode(false); // Not needed anymore
    };

    const handleQuickCreate = () => {
        setCurrentTemplate(null);
        // setQuickCreateMode(true); // Not needed anymore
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
                await loadData({ showLoading: false }); // Refresh to get updated tariff counts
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
                setShowZoneDrawing(false);
                setCurrentTemplate(null);
                await loadData({ showLoading: false });
            }
        } catch (error) {
            console.error('Error updating zone:', error);
            toast.error('Failed to update zone');
        }
    };

    const handleZoneDeleted = async (zoneOrId) => {
        const zoneId = typeof zoneOrId === 'string' ? zoneOrId : zoneOrId?.id;
        const zoneLabel = typeof zoneOrId === 'object' ? (zoneOrId.zoneName || zoneOrId.name) : '';

        if (!zoneId) {
            toast.error('Invalid zone selected for deletion');
            return;
        }

        const confirmationMessage = zoneLabel
            ? `Are you sure you want to delete "${zoneLabel}"? This will also delete all associated pricing rules.`
            : 'Are you sure you want to delete this zone? This will also delete all associated pricing rules.';

        if (!window.confirm(confirmationMessage)) return;

        try {
            await zonesAPI.deleteZone(zoneId);
            setZones(prev => prev.filter(z => z.id !== zoneId));
            setTariffs(prev => prev.filter(t => t.zoneId !== zoneId));
            toast.success('Zone deleted successfully!');
        } catch (error) {
            console.error('Error deleting zone:', error);
            toast.error('Failed to delete zone');
        }
    };

    const handleEditZone = (zone) => {
        if (!zone) return;

        // Ensure we pass a fresh copy so edits don't mutate list state
        const zoneTemplate = {
            ...zone,
            coordinates: Array.isArray(zone.coordinates) ? zone.coordinates.map(coord => ({ ...coord })) : [],
            bounds: zone.bounds ? { ...zone.bounds } : null,
            centerPoint: zone.centerPoint ? { ...zone.centerPoint } : null,
            rawBoundaries: undefined,
            rawSpecialRules: undefined
        };

        setCurrentTemplate(zoneTemplate);
        setShowZoneDrawing(true);
    };

    const handleToggleZoneStatus = async (zone) => {
        if (!zone?.id) return;
        const nextStatus = zone.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';

        try {
            const response = await zonesAPI.updateZone(zone.id, {
                id: zone.id,
                status: nextStatus
            });

            if (response.zone) {
                setZones(prev => prev.map(z => z.id === zone.id ? response.zone : z));
                toast.success(`Zone marked as ${nextStatus === 'ACTIVE' ? 'active' : 'inactive'}`);
            }
        } catch (error) {
            console.error('Error toggling zone status:', error);
            toast.error('Failed to update zone status');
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
            await loadData({ showLoading: false }); // Refresh to get updated counts
        } catch (error) {
            console.error('Error creating pricing:', error);
            toast.error('Failed to create pricing rules');
        }
    };

    const handleViewZonePricing = (zone) => {
        // setSelectedZone(zone); // Not needed currently
        setActiveView('pricing');
    };

    const handleManageTariffs = (zone) => {
        setSelectedZoneForTariffs(zone);
        setShowTariffManager(true);
    };

    const handleTariffsUpdated = async () => {
        // Reload data to get updated tariff counts
        await loadData({ showLoading: false });
    };

    // ── Inline tariff management for the unified Manage view ──
    // Each handler is a thin wrapper around the existing zonesAPI /
    // tariffsAPI. We reload the zones list (silent) after every change
    // so attached-tariff counts and the inline list stay in sync.
    const handleUnlinkTariffFromZone = async (zoneId, tariffId) => {
        try {
            await zonesAPI.unlinkTariff(zoneId, tariffId);
            toast.success('Tariff detached from zone');
            await loadData({ showLoading: false });
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Failed to detach tariff');
        }
    };
    const handleAttachTariffsToZone = async (zoneId, tariffIds) => {
        try {
            await zonesAPI.linkTariffs(zoneId, tariffIds);
            toast.success(`Attached ${tariffIds.length} tariff${tariffIds.length === 1 ? '' : 's'}`);
            await loadData({ showLoading: false });
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Failed to attach tariff');
        }
    };
    const handleSetDefaultTariff = async (zoneId, tariffId) => {
        try {
            await zonesAPI.setDefaultTariff(zoneId, tariffId);
            toast.success('Default tariff set');
            await loadData({ showLoading: false });
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Failed to set default');
        }
    };
    const handleToggleTariffActive = async (tariff) => {
        try {
            await tariffsAPI.toggleTariff(tariff.id);
            toast.success(`Tariff ${tariff.isActive === false ? 'activated' : 'deactivated'}`);
            await loadData({ showLoading: false });
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Failed to toggle tariff');
        }
    };
    const handleEditTariffInline = (tariff) => {
        // Reuse the existing pricing wizard — it already supports edit
        // mode when a tariff is passed in the options bag.
        handleCreatePricing({ editTariff: tariff });
    };
    const handleCreateTariffForZone = (zone) => {
        // Open the wizard pre-filled to "create" mode and remember which
        // zone the new tariff should auto-link to. The wizard's
        // onComplete handler in handleZoneCreated/Edited reads the
        // selectedZoneForPricing context.
        setSelectedZoneForPricing(zone);
        handleCreatePricing({ zoneId: zone.id });
    };

    // const handleSelectZone = (zone) => {
    //     setSelectedZone(zone);
    //     // Could show zone details or highlight on map
    // };

    // View Navigation
    const navigationTabs = [
        {
            id: 'overview',
            name: 'Overview',
            icon: Squares2X2Icon,
            description: 'Zones & Pricing Dashboard'
        },
        {
            id: 'manage',
            name: 'Manage',
            icon: WrenchScrewdriverIcon,
            description: 'Zones + tariffs in one place'
        },
        {
            id: 'zones',
            name: 'Zone Management',
            icon: MapIcon,
            description: 'Create and manage service zones'
        },
        {
            id: 'pricing',
            name: 'Pricing Rules',
            icon: CurrencyDollarIcon,
            description: 'Set up tariffs and pricing strategies'
        },
        {
            id: 'matrix',
            name: 'Pricing Matrix',
            icon: WrenchScrewdriverIcon,
            description: 'View all pricing in grid format'
        }
    ];

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <LoadingSpinner size="lg" />
                <span className="ml-3 text-lg text-gray-600">Loading zones and pricing...</span>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header */}
            <div className="bg-white shadow-sm border-b border-gray-200">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="py-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <h1 className="text-3xl font-bold text-gray-900">Zone & Tariff Management</h1>
                                <p className="mt-2 text-gray-600">
                                    Create service zones, set pricing rules, and manage your coverage areas
                                </p>
                            </div>
                            <div className="flex space-x-3">
                                <Button
                                    onClick={handleQuickCreate}
                                    className="bg-blue-600 hover:bg-blue-700"
                                >
                                    <MapIcon className="w-5 h-5 mr-2" />
                                    Draw Zone
                                </Button>
                                <Button
                                    onClick={() => setShowZoneTemplates(true)}
                                    variant="outline"
                                    className="border-blue-600 text-blue-600 hover:bg-blue-50"
                                >
                                    <PlusIcon className="w-5 h-5 mr-2" />
                                    Use Template
                                </Button>
                                <Button
                                    onClick={() => handleCreatePricing()}
                                    className="bg-green-600 hover:bg-green-700"
                                >
                                    <CurrencyDollarIcon className="w-5 h-5 mr-2" />
                                    Add Pricing
                                </Button>
                            </div>
                        </div>

                        {/* Navigation Tabs */}
                        <div className="mt-6">
                            <nav className="-mb-px flex space-x-8">
                                {navigationTabs.map((tab) => {
                                    const Icon = tab.icon;
                                    const isActive = activeView === tab.id;
                                    return (
                                        <button
                                            key={tab.id}
                                            onClick={() => setActiveView(tab.id)}
                                            className={`
                                                group inline-flex items-center py-2 px-1 border-b-2 font-medium text-sm transition-colors
                                                ${isActive
                                                    ? 'border-blue-500 text-blue-600'
                                                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                                                }
                                            `}
                                        >
                                            <Icon className={`
                                                -ml-0.5 mr-2 h-5 w-5 transition-colors
                                                ${isActive ? 'text-blue-500' : 'text-gray-400 group-hover:text-gray-500'}
                                            `} />
                                            <span className="font-medium">{tab.name}</span>
                                        </button>
                                    );
                                })}
                            </nav>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Overview Dashboard */}
                {activeView === 'overview' && (
                    <div className="space-y-8">
                        {/* Stats Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                            <div className="bg-white rounded-lg shadow p-6">
                                <div className="flex items-center">
                                    <div className="flex-shrink-0">
                                        <MapIcon className="h-8 w-8 text-blue-600" />
                                    </div>
                                    <div className="ml-4">
                                        <p className="text-sm font-medium text-gray-500">Total Zones</p>
                                        <p className="text-2xl font-semibold text-gray-900">{zones.length}</p>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-white rounded-lg shadow p-6">
                                <div className="flex items-center">
                                    <div className="flex-shrink-0">
                                        <CurrencyDollarIcon className="h-8 w-8 text-green-600" />
                                    </div>
                                    <div className="ml-4">
                                        <p className="text-sm font-medium text-gray-500">Pricing Rules</p>
                                        <p className="text-2xl font-semibold text-gray-900">{tariffs.length}</p>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-white rounded-lg shadow p-6">
                                <div className="flex items-center">
                                    <div className="flex-shrink-0">
                                        <div className="h-8 w-8 bg-yellow-100 rounded-full flex items-center justify-center">
                                            <span className="text-yellow-600 font-bold">⚡</span>
                                        </div>
                                    </div>
                                    <div className="ml-4">
                                        <p className="text-sm font-medium text-gray-500">Active Zones</p>
                                        <p className="text-2xl font-semibold text-gray-900">
                                            {zones.filter(z => z.status === 'ACTIVE').length}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-white rounded-lg shadow p-6">
                                <div className="flex items-center">
                                    <div className="flex-shrink-0">
                                        <div className="h-8 w-8 bg-purple-100 rounded-full flex items-center justify-center">
                                            <span className="text-purple-600 font-bold">📊</span>
                                        </div>
                                    </div>
                                    <div className="ml-4">
                                        <p className="text-sm font-medium text-gray-500">Coverage</p>
                                        <p className="text-2xl font-semibold text-gray-900">
                                            {zones.length > 0 ? '100%' : '0%'}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Zone Coverage Overview Map */}
                        <ZoneOverviewMap zones={zones} mapCenter={mapCenter} />

                        {/* Quick Actions */}
                        <div className="bg-white rounded-lg shadow p-6">
                            <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                <button
                                    onClick={() => setShowZoneTemplates(true)}
                                    className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                                >
                                    <MapIcon className="h-8 w-8 text-blue-600 mr-3" />
                                    <div className="text-left">
                                        <p className="font-medium text-gray-900">Create New Zone</p>
                                        <p className="text-sm text-gray-500">Use templates or draw custom zones</p>
                                    </div>
                                </button>

                                <button
                                    onClick={() => setShowPricingWizard(true)}
                                    className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                                >
                                    <CurrencyDollarIcon className="h-8 w-8 text-green-600 mr-3" />
                                    <div className="text-left">
                                        <p className="font-medium text-gray-900">Setup Pricing</p>
                                        <p className="text-sm text-gray-500">Create tariffs with time-based rules</p>
                                    </div>
                                </button>

                                <button
                                    onClick={() => setActiveView('matrix')}
                                    className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                                >
                                    <Squares2X2Icon className="h-8 w-8 text-purple-600 mr-3" />
                                    <div className="text-left">
                                        <p className="font-medium text-gray-900">View Pricing Matrix</p>
                                        <p className="text-sm text-gray-500">See all pricing in grid format</p>
                                    </div>
                                </button>
                            </div>
                        </div>

                        {/* Recent Zones */}
                        {zones.length > 0 && (
                            <div>
                                <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Zones</h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {zones.slice(0, 6).map((zone) => (
                                        <ZoneCard
                                            key={zone.id}
                                            zone={zone}
                                            onEdit={handleEditZone}
                                            onDelete={handleZoneDeleted}
                                            onViewPricing={handleViewZonePricing}
                                            onManageTariffs={handleManageTariffs}
                                            onToggleStatus={handleToggleZoneStatus}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Unified Manage view — zones + their tariffs in one
                    expandable table. Built specifically so an owner can
                    edit pricing, attach/detach tariffs, toggle active
                    flags and delete zones from a single screen. */}
                {activeView === 'manage' && (
                    <ZoneTariffManageView
                        zones={zones}
                        tariffs={tariffs}
                        selectedZoneIds={selectedZoneIds}
                        onToggleZoneSelected={toggleZoneSelected}
                        onSelectAllZones={selectAllZones}
                        onClearZoneSelection={clearZoneSelection}
                        onBulkDeleteZones={handleBulkDeleteZones}
                        bulkDeleting={bulkDeleting}
                        onEditZone={handleEditZone}
                        onDeleteZone={handleZoneDeleted}
                        onToggleZoneStatus={handleToggleZoneStatus}
                        onCreateTariffForZone={handleCreateTariffForZone}
                        onEditTariff={handleEditTariffInline}
                        onUnlinkTariff={handleUnlinkTariffFromZone}
                        onToggleTariff={handleToggleTariffActive}
                        onSetDefaultTariff={handleSetDefaultTariff}
                        onAttachExistingTariffs={handleAttachTariffsToZone}
                        selectedTariffIds={selectedTariffIds}
                        onToggleTariffSelected={toggleTariffSelected}
                        onSelectAllTariffs={selectAllTariffs}
                        onClearTariffSelection={clearTariffSelection}
                        onBulkDeleteTariffs={handleBulkDeleteTariffs}
                        bulkDeletingTariffs={bulkDeletingTariffs}
                    />
                )}

                {/* Zone Management View */}
                {activeView === 'zones' && (
                    <div className="space-y-6">
                        <div className="flex justify-between items-center">
                            <h2 className="text-xl font-semibold text-gray-900">Zone Management</h2>
                            <div className="flex items-center gap-2">
                                {zones.length > 0 && (
                                    <Button
                                        variant="secondary"
                                        onClick={selectedZoneIds.size === zones.length ? clearZoneSelection : selectAllZones}
                                    >
                                        {selectedZoneIds.size === zones.length ? 'Clear selection' : 'Select all'}
                                    </Button>
                                )}
                                <Button
                                    onClick={() => setShowZoneTemplates(true)}
                                    className="bg-blue-600 hover:bg-blue-700"
                                >
                                    <PlusIcon className="w-5 h-5 mr-2" />
                                    Create New Zone
                                </Button>
                            </div>
                        </div>

                        {/* Bulk-delete action bar — visible only when at least
                            one zone is ticked. Sticky at top so it stays
                            visible while scrolling a long zones grid. */}
                        {selectedZoneIds.size > 0 && (
                            <div className="sticky top-0 z-10 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 flex items-center justify-between shadow-sm">
                                <div className="text-sm text-amber-900">
                                    <strong>{selectedZoneIds.size}</strong> zone{selectedZoneIds.size === 1 ? '' : 's'} selected
                                </div>
                                <div className="flex items-center gap-2">
                                    <Button variant="secondary" onClick={clearZoneSelection} disabled={bulkDeleting}>
                                        Cancel
                                    </Button>
                                    <Button
                                        onClick={handleBulkDeleteZones}
                                        disabled={bulkDeleting}
                                        className="bg-red-600 hover:bg-red-700 text-white"
                                    >
                                        {bulkDeleting ? 'Deleting…' : `Delete ${selectedZoneIds.size} zone${selectedZoneIds.size === 1 ? '' : 's'}`}
                                    </Button>
                                </div>
                            </div>
                        )}

                        {zones.length === 0 ? (
                            <div className="text-center py-12">
                                <MapIcon className="mx-auto h-12 w-12 text-gray-400" />
                                <h3 className="mt-2 text-sm font-medium text-gray-900">No zones yet</h3>
                                <p className="mt-1 text-sm text-gray-500">
                                    Get started by creating your first service zone.
                                </p>
                                <div className="mt-6">
                                    <Button
                                        onClick={() => setShowZoneTemplates(true)}
                                        className="bg-blue-600 hover:bg-blue-700"
                                    >
                                        <PlusIcon className="w-5 h-5 mr-2" />
                                        Create Zone
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {zones.map((zone) => {
                                    const isSelected = selectedZoneIds.has(zone.id);
                                    return (
                                        <div
                                            key={zone.id}
                                            className={`relative ${isSelected ? 'ring-2 ring-blue-500 rounded-lg' : ''}`}
                                        >
                                            {/* Bulk-select tick — sits in the top-left
                                                corner over the card. Clicking it doesn't
                                                trigger the card's own actions. */}
                                            <label
                                                className="absolute top-2 left-2 z-10 bg-white rounded shadow border border-gray-200 p-1.5 cursor-pointer hover:bg-blue-50"
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={isSelected}
                                                    onChange={() => toggleZoneSelected(zone.id)}
                                                    className="h-4 w-4 text-blue-600 rounded"
                                                />
                                            </label>
                                            <ZoneCard
                                                zone={zone}
                                                onEdit={handleEditZone}
                                                onDelete={handleZoneDeleted}
                                                onViewPricing={handleViewZonePricing}
                                                onManageTariffs={handleManageTariffs}
                                                onToggleStatus={handleToggleZoneStatus}
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}

                {/* Pricing Rules View */}
                {activeView === 'pricing' && (
                    <div className="space-y-6">
                        <div className="flex justify-between items-center">
                            <h2 className="text-xl font-semibold text-gray-900">Pricing Rules</h2>
                            <div className="flex space-x-3">
                                <Button
                                    onClick={() => setShowPricingTemplates(true)}
                                    variant="outline"
                                >
                                    Templates
                                </Button>
                                <Button
                                    onClick={() => handleCreatePricing()}
                                    className="bg-green-600 hover:bg-green-700"
                                >
                                    <PlusIcon className="w-5 h-5 mr-2" />
                                    Create Pricing
                                </Button>
                            </div>
                        </div>

                        <PricingMatrix
                            zones={zones}
                            tariffs={tariffs}
                            onEditTariff={handleEditTariff}
                            onCreateTariff={handleCreatePricing}
                        />
                    </div>
                )}

                {/* Pricing Matrix View */}
                {activeView === 'matrix' && (
                    <div className="space-y-6">
                        <div className="flex justify-between items-center">
                            <h2 className="text-xl font-semibold text-gray-900">Pricing Matrix</h2>
                            <Button
                                onClick={() => handleCreatePricing()}
                                className="bg-green-600 hover:bg-green-700"
                            >
                                <PlusIcon className="w-5 h-5 mr-2" />
                                Add Pricing
                            </Button>
                        </div>

                        <PricingMatrix
                            zones={zones}
                            tariffs={tariffs}
                            onEditTariff={handleEditTariff}
                            onCreateTariff={handleCreatePricing}
                        />
                    </div>
                )}
            </div>

            {/* Modals */}
            {showZoneTemplates && (
                <ZoneTemplates
                    onSelectTemplate={handleTemplateSelect}
                    onClose={() => setShowZoneTemplates(false)}
                />
            )}

            {showZoneDrawing && (
                <GoogleMapDrawing
                    isOpen={showZoneDrawing}
                    onClose={() => {
                        setShowZoneDrawing(false);
                        setCurrentTemplate(null);
                        // setQuickCreateMode(false); // Not needed
                    }}
                    template={currentTemplate}
                    zones={zones}
                    mapCenter={mapCenter}
                    onZoneCreated={handleZoneCreated}
                    onZoneEdited={handleZoneEdited}
                    onZoneDeleted={handleZoneDeleted}
                />
            )}

            {showPricingWizard && (
                <PricingWizard
                    isOpen={showPricingWizard}
                    onClose={() => {
                        setShowPricingWizard(false);
                        setSelectedZoneForPricing(null);
                    }}
                    zones={zones}
                    preSelectedZoneId={selectedZoneForPricing}
                    onSave={handlePricingCreated}
                />
            )}

            {showPricingTemplates && (
                <PricingTemplates
                    isOpen={showPricingTemplates}
                    onClose={() => setShowPricingTemplates(false)}
                    onSelectTemplate={(template) => {
                        // Could pre-populate pricing wizard with template
                        setShowPricingTemplates(false);
                        setShowPricingWizard(true);
                    }}
                />
            )}

            {/* Zone Tariff Manager */}
            {showTariffManager && selectedZoneForTariffs && (
                <ZoneTariffManager
                    zone={selectedZoneForTariffs}
                    isOpen={showTariffManager}
                    onClose={() => {
                        setShowTariffManager(false);
                        setSelectedZoneForTariffs(null);
                    }}
                    onTariffsUpdated={handleTariffsUpdated}
                />
            )}
        </div>
    );
};

export default Zones;
