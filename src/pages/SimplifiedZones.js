import { CurrencyDollarIcon, MapIcon } from '@heroicons/react/24/outline';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import SimplifiedTariffManager from '../components/TariffManagement/SimplifiedTariffManager';
import { LoadingSpinner } from '../components/ui';
import SimplifiedZoneManager from '../components/ZoneManagement/SimplifiedZoneManager';
import { tariffsAPI, zonesAPI } from '../services/api';

const SimplifiedZones = () => {
    const [loading, setLoading] = useState(true);
    const [zones, setZones] = useState([]);
    const [tariffs, setTariffs] = useState([]);
    const [activeTab, setActiveTab] = useState('zones'); // 'zones' or 'tariffs'

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            setLoading(true);

            // Load zones and tariffs in parallel
            const [zonesResponse, tariffsResponse] = await Promise.all([
                zonesAPI.getZones().catch(() => ({ zones: [] })),
                tariffsAPI.getTariffs().catch(() => ({ data: [] }))
            ]);

            setZones(zonesResponse.zones || []);
            setTariffs(tariffsResponse.data || []);

        } catch (error) {
            console.error('Data load error:', error);
            toast.error('Failed to load zones and tariffs');
        } finally {
            setLoading(false);
        }
    };

    const handleZonesUpdated = () => {
        loadData(); // Reload all data
    };

    const handleTariffsUpdated = async (action) => {
        try {
            switch (action.type) {
                case 'create':
                    const createResponse = await tariffsAPI.createTariff(action.data);
                    if (createResponse.tariff || createResponse.data) {
                        setTariffs(prev => [createResponse.tariff || createResponse.data, ...prev]);
                        toast.success('Tariff created successfully!');
                    }
                    break;

                case 'update':
                    const updateResponse = await tariffsAPI.updateTariff(action.tariffId, action.data);
                    if (updateResponse.tariff || updateResponse.data) {
                        setTariffs(prev => prev.map(t =>
                            t.id === action.tariffId ? (updateResponse.tariff || updateResponse.data) : t
                        ));
                        toast.success('Tariff updated successfully!');
                    }
                    break;

                case 'delete':
                    await tariffsAPI.deleteTariff(action.tariffId);
                    setTariffs(prev => prev.filter(t => t.id !== action.tariffId));
                    toast.success('Tariff deleted successfully!');
                    break;

                case 'toggle':
                    const toggleResponse = await tariffsAPI.toggleTariff(action.tariffId);
                    if (toggleResponse.tariff || toggleResponse.data) {
                        setTariffs(prev => prev.map(t =>
                            t.id === action.tariffId ? (toggleResponse.tariff || toggleResponse.data) : t
                        ));
                        toast.success('Tariff status updated!');
                    }
                    break;

                default:
                    console.warn('Unknown tariff action:', action.type);
            }
        } catch (error) {
            console.error('Error updating tariffs:', error);
            toast.error('Failed to update tariff');
        }
    };

    if (loading) {
        return (
            <div className="p-6">
                <LoadingSpinner />
            </div>
        );
    }

    return (
        <div className="p-6">
            {/* Header with Tab Navigation */}
            <div className="mb-8">
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">Zones & Tariffs</h1>
                        <p className="text-gray-600 mt-2">
                            Simplified zone management - draw zones, create tariffs, and link them together
                        </p>
                    </div>
                </div>

                {/* Tab Navigation */}
                <div className="border-b border-gray-200">
                    <nav className="-mb-px flex space-x-8">
                        <button
                            onClick={() => setActiveTab('zones')}
                            className={`py-2 px-1 border-b-2 font-medium text-sm ${activeTab === 'zones'
                                    ? 'border-blue-500 text-blue-600'
                                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                                }`}
                        >
                            <MapIcon className="h-5 w-5 inline mr-2" />
                            Zones ({zones.length})
                        </button>
                        <button
                            onClick={() => setActiveTab('tariffs')}
                            className={`py-2 px-1 border-b-2 font-medium text-sm ${activeTab === 'tariffs'
                                    ? 'border-blue-500 text-blue-600'
                                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                                }`}
                        >
                            <CurrencyDollarIcon className="h-5 w-5 inline mr-2" />
                            Tariffs ({tariffs.length})
                        </button>
                    </nav>
                </div>
            </div>

            {/* Tab Content */}
            <div className="mt-6">
                {activeTab === 'zones' && (
                    <SimplifiedZoneManager
                        zones={zones}
                        tariffs={tariffs}
                        onZonesUpdated={handleZonesUpdated}
                        onTariffsUpdated={handleTariffsUpdated}
                    />
                )}

                {activeTab === 'tariffs' && (
                    <SimplifiedTariffManager
                        tariffs={tariffs}
                        zones={zones}
                        onTariffsUpdated={handleTariffsUpdated}
                        loading={loading}
                    />
                )}
            </div>

            {/* Info Panel */}
            <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-6">
                <h3 className="text-lg font-medium text-blue-900 mb-2">How It Works</h3>
                <div className="text-blue-800 space-y-2">
                    <p>• <strong>Create Zones:</strong> Draw service areas on the map with custom boundaries</p>
                    <p>• <strong>Create Tariffs:</strong> Set up pricing structures with base fare, per-km, and per-minute rates</p>
                    <p>• <strong>Link Them:</strong> Connect tariffs to zones - drivers can choose which tariff to use in each zone</p>
                    <p>• <strong>Flexible:</strong> All vehicles can operate in all zones, no restrictions</p>
                </div>
            </div>
        </div>
    );
};

export default SimplifiedZones;