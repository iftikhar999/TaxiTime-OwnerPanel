import { CurrencyDollarIcon, MapIcon } from '@heroicons/react/24/outline';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import SimplifiedTariffManager from '../components/TariffManagement/SimplifiedTariffManager';
import { LoadingSpinner } from '../components/ui';
import SimplifiedZoneManager from '../components/ZoneManagement/SimplifiedZoneManager';
import api, { customerTariffsAPI, ownerAPI, tariffsAPI, zonesAPI } from '../services/api';

const SimplifiedZones = () => {
    const [loading, setLoading] = useState(true);
    const [zones, setZones] = useState([]);
    const [tariffs, setTariffs] = useState([]);
    // Customer-bound tariffs (`company_tariffs` table) + the company's
    // accepted payment methods. Loaded alongside zones/tariffs so the
    // Tariffs tab can host both data sources side by side without a
    // second top-level page (the old /customer-tariffs route was a
    // duplicate of this surface and has been folded back in here).
    const [customerTariffs, setCustomerTariffs] = useState([]);
    const [paymentMethods, setPaymentMethods] = useState({ cashEnabled: true, cardEnabled: true, walletEnabled: false });
    const [activeTab, setActiveTab] = useState('zones'); // 'zones' or 'tariffs'
    // Company country center — used as the default map view when drawing a
    // new zone. Without it the map opens on the hard-coded NYC fallback,
    // forcing owners to pan halfway across the globe before they can start.
    const [companyCenter, setCompanyCenter] = useState(null);
    // Hydrated from the owner's company profile: hqCountry + the parsed
    // city list saved when the super-admin created the company. Feeds the
    // "Auto-Generate Zones" flow below so the owner can drop circular
    // service zones around their saved suburbs in one action.
    const [companyCountryCode, setCompanyCountryCode] = useState(null);
    const [companyCities, setCompanyCities] = useState([]); // [{ id, name, state, latitude, longitude }]
    // Default currency for new tariffs — pulled from the company's
    // configured currency. Falls back to USD if absent. Hardcoding
    // 'QAR' would force every tenant onto QAR; this keeps it dynamic.
    const [companyCurrency, setCompanyCurrency] = useState('USD');

    useEffect(() => {
        loadData();
        loadCompanyContext();
    }, []);

    // Pull the owner's company once, then resolve the country centroid AND
    // the specific cities the company was set up with (`hqCity` is a comma
    // -joined string of names). Silent failures fall back gracefully.
    const loadCompanyContext = async () => {
        try {
            const res = await ownerAPI.getCompany();
            const company = res?.company || res?.data || res;
            // Currency drives the default for new customer tariffs +
            // any UI rendering of fares. Prefer an explicit currency
            // field if the company has one; otherwise derive it from
            // hqCountry (e.g. QA → QAR, NZ → NZD).
            const COUNTRY_TO_CURRENCY = {
                QA: 'QAR', AE: 'AED', SA: 'SAR', KW: 'KWD', BH: 'BHD', OM: 'OMR',
                NZ: 'NZD', AU: 'AUD', US: 'USD', GB: 'GBP', PK: 'PKR', IN: 'INR',
            };
            if (company?.currency) setCompanyCurrency(company.currency);
            else if (company?.hqCountry && COUNTRY_TO_CURRENCY[company.hqCountry]) {
                setCompanyCurrency(COUNTRY_TO_CURRENCY[company.hqCountry]);
            }
            const code = company?.hqCountry;
            if (!code) return;
            setCompanyCountryCode(code);

            // Country centroid for the Create Zone map
            api.get('/world/country-bounds', { params: { code } })
                .then((bounds) => {
                    const payload = bounds?.data?.data || bounds?.data;
                    if (payload?.center && Number.isFinite(payload.center.lat)) {
                        setCompanyCenter(payload.center);
                    }
                })
                .catch(() => {});

            // Resolve the company's saved city names against the real city
            // list so we get coordinates. Matching is case-insensitive; any
            // that don't resolve (typos, renamed) silently drop.
            const savedNames = String(company.hqCity || '')
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
            if (savedNames.length > 0) {
                try {
                    const cityRes = await api.get('/world/cities', {
                        params: { countryId: code, limit: 10000 },
                    });
                    const all = cityRes?.data?.data || [];
                    const lowerSaved = new Set(savedNames.map((n) => n.toLowerCase()));
                    const matched = all.filter((c) => lowerSaved.has(c.name.toLowerCase()));
                    setCompanyCities(matched);
                } catch (cityErr) {
                    console.warn('[Zones] Could not resolve company cities:', cityErr?.message);
                }
            }
        } catch (err) {
            console.warn('[Zones] Could not resolve company context:', err?.message);
        }
    };

    // `silent` suppresses the full-screen spinner — critical when we refresh
    // after an in-modal action (e.g. linking a tariff from the Manage Tariffs
    // dialog). Without it, `setLoading(true)` unmounts SimplifiedZoneManager
    // and closes the open modal, forcing the owner to reopen it after every
    // single link.
    const loadData = async ({ silent = false } = {}) => {
        try {
            if (!silent) setLoading(true);

            // Pull all four data sources in parallel. Each .catch keeps a
            // single endpoint outage from blocking the rest of the page —
            // the customer-tariffs + payment-methods endpoints are newer
            // and might 404 on companies that haven't run the migration.
            const [zonesResponse, tariffsResponse, customerTariffsResponse, paymentMethodsResponse] = await Promise.all([
                zonesAPI.getZones().catch(() => ({ zones: [] })),
                tariffsAPI.getTariffs().catch(() => ({ data: [] })),
                customerTariffsAPI.list().catch(() => ({ data: [] })),
                customerTariffsAPI.getPaymentMethods().catch(() => ({ data: null }))
            ]);

            setZones(zonesResponse.zones || []);
            setTariffs(tariffsResponse.data || []);
            setCustomerTariffs(customerTariffsResponse.data || []);
            if (paymentMethodsResponse.data) {
                setPaymentMethods(paymentMethodsResponse.data);
            }

        } catch (error) {
            console.error('Data load error:', error);
            toast.error('Failed to load zones and tariffs');
        } finally {
            if (!silent) setLoading(false);
        }
    };

    /**
     * Customer-tariff CRUD. Mirrors the legacy tariff handler shape so the
     * SimplifiedTariffManager can dispatch one of `create | update | delete
     * | toggle` regardless of which sub-tab the owner is on.
     */
    const handleCustomerTariffsUpdated = async (action) => {
        try {
            switch (action.type) {
                case 'create':
                    await customerTariffsAPI.create(action.data);
                    toast.success('Customer tariff created');
                    break;
                case 'update':
                    await customerTariffsAPI.update(action.tariffId, action.data);
                    toast.success('Customer tariff updated');
                    break;
                case 'delete':
                    await customerTariffsAPI.remove(action.tariffId);
                    toast.success('Customer tariff disabled');
                    break;
                case 'toggle':
                    await customerTariffsAPI.toggle(action.tariffId);
                    toast.success('Customer tariff status updated');
                    break;
                default:
                    console.warn('Unknown customer tariff action:', action.type);
                    return;
            }
            // Refresh customer-tariff list silently so the modal/edit state
            // in the manager isn't unmounted.
            const fresh = await customerTariffsAPI.list().catch(() => ({ data: customerTariffs }));
            setCustomerTariffs(fresh.data || []);
        } catch (error) {
            console.error('Customer tariff action failed:', error);
            toast.error(error.response?.data?.message || 'Failed to update customer tariff');
        }
    };

    /**
     * Cash / Card / Wallet acceptance toggles. Backend enforces "at least
     * one method must remain on" — we mirror that guard client-side so
     * the owner gets immediate feedback instead of a round-trip 400.
     */
    const handlePaymentMethodsChange = async (next) => {
        if (!next.cashEnabled && !next.cardEnabled && !next.walletEnabled) {
            toast.error('At least one payment method must remain enabled.');
            return;
        }
        // Optimistic update — flip the UI immediately so the toggle
        // feels responsive even when the backend is slow. Revert on
        // failure. Without this, a 500ms RTT made the buttons look
        // dead until the server replied.
        const prev = paymentMethods;
        setPaymentMethods(next);
        try {
            const res = await customerTariffsAPI.setPaymentMethods(next);
            // Server is the source of truth — settle on its response.
            setPaymentMethods(res.data || next);
        } catch (error) {
            setPaymentMethods(prev);
            toast.error(error.response?.data?.message || 'Failed to update payment methods');
        }
    };

    const handleZonesUpdated = (opts = {}) => {
        loadData({ silent: !!opts.silent });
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
                        companyCenter={companyCenter}
                        companyCountryCode={companyCountryCode}
                        companyCities={companyCities}
                    />
                )}

                {activeTab === 'tariffs' && (
                    <SimplifiedTariffManager
                        tariffs={tariffs}
                        zones={zones}
                        onTariffsUpdated={handleTariffsUpdated}
                        loading={loading}
                        // Customer-pricing sub-tab inputs. Passing them in
                        // here keeps SimplifiedTariffManager presentational
                        // (no fetching of its own) and keeps the parent
                        // owning all data sources in one place.
                        customerTariffs={customerTariffs}
                        onCustomerTariffsUpdated={handleCustomerTariffsUpdated}
                        paymentMethods={paymentMethods}
                        onPaymentMethodsChange={handlePaymentMethodsChange}
                        companyCurrency={companyCurrency}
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