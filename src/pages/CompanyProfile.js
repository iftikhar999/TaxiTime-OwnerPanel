import React from 'react';
import toast from 'react-hot-toast';
import api, { ownerAPI } from '../services/api';
import {
    BuildingOfficeIcon,
    PhoneIcon,
    EnvelopeIcon,
    BanknotesIcon,
    CogIcon
} from '@heroicons/react/24/outline';

const CompanyProfile = () => {
    const [company, setCompany] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const [saving, setSaving] = React.useState(false);
    const [activeTab, setActiveTab] = React.useState('identity');

    // Master data for the country / city dropdowns. Loaded once on mount.
    const [countries, setCountries] = React.useState([]);
    const [cities, setCities] = React.useState([]);
    const [citiesLoading, setCitiesLoading] = React.useState(false);

    const [formData, setFormData] = React.useState({
        // Identity fields
        legalName: '',
        brandName: '',
        // Multi-service activities. The schema column `serviceModes` is
        // a Json with these four boolean keys; it powers driver app
        // filtering (only show TAXI jobs to TAXI drivers, etc.) and
        // dispatch routing.
        serviceModes: { taxi: true, delivery: false, foodDelivery: false, courier: false },
        businessModel: 'B2C',
        registrationNumber: '',
        taxId: '',
        // Contact fields
        primaryContactName: '',
        primaryContactRole: '',
        primaryContactEmail: '',
        primaryContactPhone: '',
        supportEmail: '',
        supportPhone: '',
        billingEmail: '',
        // Address fields
        hqAddressLine1: '',
        hqAddressLine2: '',
        hqCity: '',
        hqState: '',
        hqPostcode: '',
        hqCountry: '',
        hqLatitude: '',
        hqLongitude: '',
        // Operational fields
        dispatchMode: 'AUTO',
        autoAssignRadiusKm: 5.0,
        maxParallelOffers: 3,
        operatingHoursJson: null,
        holidayCalendarJson: null,
        // Billing fields
        commissionModel: 'PERCENTAGE',
        commissionRate: 15.0,
        driverPayoutFrequency: 'WEEKLY',
        billingCurrency: 'USD',
        // Integration fields
        voipProvider: '',
        cctvProvider: '',
        telematicsProvider: '',
        webhookEndpointUrl: '',
        alertRecipientEmails: [],
        dataRetentionDays: 2555,
        // Payout destination: where the super admin sends settled
        // earnings. Free-form Json server-side; the form below only
        // exposes the most common fields, but anything stored here
        // round-trips intact.
        payoutDetails: {
            method: 'BANK',           // BANK | PAYPAL | WISE | OTHER
            accountName: '',
            accountNumber: '',
            bankName: '',
            bsbOrSortCode: '',
            iban: '',
            swift: '',
            paypalEmail: '',
            wiseEmail: '',
            otherInstructions: '',
            taxRegistered: false,
            taxNumber: '',
        },
    });

    React.useEffect(() => {
        loadCompanyData();
        // Master data for country dropdown. Cities are lazy-fetched once
        // a country is picked so we don't pull the global 150k row set.
        api.get('/world/countries')
            .then((res) => {
                const list = res?.data?.data || [];
                if (Array.isArray(list)) setCountries(list);
            })
            .catch(() => {});
    }, []);

    // Lazy fetch cities for the chosen country. Cached in `cities` state
    // so re-selecting the same country is free.
    const loadCitiesForCountry = React.useCallback(async (countryCode) => {
        if (!countryCode) return;
        const already = cities.some(
            (c) => c.countryIso2 === countryCode || c.countryCode === countryCode,
        );
        if (already) return;
        try {
            setCitiesLoading(true);
            const res = await api.get('/world/cities', {
                params: { countryId: countryCode, limit: 10000 },
            });
            const next = res?.data?.data || [];
            setCities((prev) => {
                const seen = new Set(prev.map((c) => c.id));
                return [...prev, ...next.filter((c) => !seen.has(c.id))];
            });
        } catch (err) {
            console.warn('[CompanyProfile] city load failed', err?.message);
        } finally {
            setCitiesLoading(false);
        }
    }, [cities]);

    const loadCompanyData = async () => {
        try {
            setLoading(true);
            const data = await ownerAPI.getCompany();
            setCompany(data);

            // Hydrate cities for the saved country so the dropdown shows
            // the right list immediately.
            if (data.hqCountry) {
                loadCitiesForCountry(data.hqCountry);
            }

            // Populate form with existing data
            setFormData({
                legalName: data.legalName || '',
                brandName: data.brandName || '',
                serviceModes: {
                    taxi: data.serviceModes?.taxi ?? true,
                    delivery: data.serviceModes?.delivery ?? false,
                    foodDelivery: data.serviceModes?.foodDelivery ?? false,
                    courier: data.serviceModes?.courier ?? false,
                },
                businessModel: data.businessModel || 'B2C',
                registrationNumber: data.registrationNumber || '',
                taxId: data.taxId || '',
                primaryContactName: data.primaryContactName || '',
                primaryContactRole: data.primaryContactRole || '',
                primaryContactEmail: data.primaryContactEmail || '',
                primaryContactPhone: data.primaryContactPhone || '',
                supportEmail: data.supportEmail || '',
                supportPhone: data.supportPhone || '',
                billingEmail: data.billingEmail || '',
                hqAddressLine1: data.hqAddressLine1 || '',
                hqAddressLine2: data.hqAddressLine2 || '',
                hqCity: data.hqCity || '',
                hqState: data.hqState || '',
                hqPostcode: data.hqPostcode || '',
                hqCountry: data.hqCountry || '',
                hqLatitude: data.hqLatitude || '',
                hqLongitude: data.hqLongitude || '',
                dispatchMode: data.dispatchMode || 'AUTO',
                autoAssignRadiusKm: data.autoAssignRadiusKm || 5.0,
                maxParallelOffers: data.maxParallelOffers || 3,
                operatingHoursJson: data.operatingHoursJson,
                holidayCalendarJson: data.holidayCalendarJson,
                commissionModel: data.commissionModel || 'PERCENTAGE',
                commissionRate: data.commissionRate || 15.0,
                driverPayoutFrequency: data.driverPayoutFrequency || 'WEEKLY',
                billingCurrency: data.billingCurrency || 'USD',
                voipProvider: data.voipProvider || '',
                cctvProvider: data.cctvProvider || '',
                telematicsProvider: data.telematicsProvider || '',
                webhookEndpointUrl: data.webhookEndpointUrl || '',
                alertRecipientEmails: data.alertRecipientEmails || [],
                dataRetentionDays: data.dataRetentionDays || 2555,
                payoutDetails: {
                    method: data.payoutDetails?.method || 'BANK',
                    accountName: data.payoutDetails?.accountName || '',
                    accountNumber: data.payoutDetails?.accountNumber || '',
                    bankName: data.payoutDetails?.bankName || '',
                    bsbOrSortCode: data.payoutDetails?.bsbOrSortCode || '',
                    iban: data.payoutDetails?.iban || '',
                    swift: data.payoutDetails?.swift || '',
                    paypalEmail: data.payoutDetails?.paypalEmail || '',
                    wiseEmail: data.payoutDetails?.wiseEmail || '',
                    otherInstructions: data.payoutDetails?.otherInstructions || '',
                    taxRegistered: data.payoutDetails?.taxRegistered || false,
                    taxNumber: data.payoutDetails?.taxNumber || '',
                },
            });
        } catch (error) {
            toast.error('Failed to load company data');
            console.error('Company loading error:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleInputChange = (field, value) => {
        setFormData(prev => ({
            ...prev,
            [field]: value
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);

        try {
            const result = await ownerAPI.updateCompany(formData);
            setCompany(result.company);
            toast.success('Company profile updated successfully');
        } catch (error) {
            toast.error('Failed to update company profile');
            console.error('Company update error:', error);
        } finally {
            setSaving(false);
        }
    };

    // Tabs trimmed to the three the owner actually uses: company identity
    // & services, contacts & address, and billing/payout settings. Old
    // operations + integrations tabs were placeholders with no content
    // and confused users — re-add them when there's a real form to put
    // inside.
    const tabs = [
        { id: 'identity', name: 'Company Identity', icon: BuildingOfficeIcon },
        { id: 'contacts', name: 'Contacts & Address', icon: PhoneIcon },
        { id: 'billing', name: 'Billing Settings', icon: BanknotesIcon },
    ];

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="text-center">
                    <div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-600">Loading company profile...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Company Profile</h1>
                    <p className="text-gray-600">Manage your company information and settings</p>
                </div>
                <div className="flex items-center space-x-2">
                    <span className={`px-3 py-1 text-xs font-semibold rounded-full ${company?.status === 'ACTIVE' ? 'status-active' :
                            company?.status === 'PENDING' ? 'status-pending' : 'status-inactive'
                        }`}>
                        {company?.status || 'Unknown'}
                    </span>
                </div>
            </div>

            {/* Tabs */}
            <div className="border-b border-gray-200">
                <nav className="-mb-px flex space-x-8">
                    {tabs.map((tab) => {
                        const Icon = tab.icon;
                        return (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`py-2 px-1 border-b-2 font-medium text-sm flex items-center space-x-2 transition-colors duration-200 ${activeTab === tab.id
                                        ? 'border-primary-500 text-primary-600'
                                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                                    }`}
                            >
                                <Icon className="w-4 h-4" />
                                <span>{tab.name}</span>
                            </button>
                        );
                    })}
                </nav>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-6">
                {/* Company Identity Tab */}
                {activeTab === 'identity' && (
                    <div className="space-y-6">
                        <div className="card">
                            <h3 className="text-lg font-semibold text-gray-900 mb-4">Legal Identity</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="form-label">Legal Company Name *</label>
                                    <input
                                        type="text"
                                        required
                                        className="form-input"
                                        value={formData.legalName}
                                        onChange={(e) => handleInputChange('legalName', e.target.value)}
                                        placeholder="ABC Taxi Company Ltd."
                                    />
                                </div>
                                <div>
                                    <label className="form-label">Brand Name</label>
                                    <input
                                        type="text"
                                        className="form-input"
                                        value={formData.brandName}
                                        onChange={(e) => handleInputChange('brandName', e.target.value)}
                                        placeholder="ABC Taxi"
                                    />
                                </div>
                                <div>
                                    <label className="form-label">Company Registration #</label>
                                    <input
                                        type="text"
                                        className="form-input"
                                        value={formData.registrationNumber}
                                        onChange={(e) => handleInputChange('registrationNumber', e.target.value)}
                                        placeholder="e.g. NZBN 9429012345678"
                                    />
                                </div>
                                <div>
                                    <label className="form-label">Tax / GST Number</label>
                                    <input
                                        type="text"
                                        className="form-input"
                                        value={formData.taxId}
                                        onChange={(e) => handleInputChange('taxId', e.target.value)}
                                        placeholder="e.g. GST 123-456-789"
                                    />
                                </div>
                                <div>
                                    <label className="form-label">Business Model</label>
                                    <select
                                        className="form-input"
                                        value={formData.businessModel}
                                        onChange={(e) => handleInputChange('businessModel', e.target.value)}
                                    >
                                        <option value="B2C">Consumer rides (B2C)</option>
                                        <option value="B2B">Corporate accounts (B2B)</option>
                                        <option value="MARKETPLACE">Both — operate as a marketplace</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        {/* Multi-service section. Replaces the old single
                            "company type" dropdown — a real-world taxi
                            operator commonly also runs deliveries (food
                            and parcel) under the same brand. Each tick
                            unlocks the matching service in the dispatcher
                            and on driver / passenger apps. */}
                        <div className="card">
                            <h3 className="text-lg font-semibold text-gray-900 mb-1">Services Offered</h3>
                            <p className="text-sm text-gray-600 mb-4">
                                Tick everything this company does. Drivers can be tied to one or more services; jobs
                                are routed only to drivers whose service set matches the job type.
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                {[
                                    // Three first-class platform services — labels
                                    // unified across Platform Services, Fleet,
                                    // dispatch and passenger app: Taxi / Food /
                                    // Courier. DB still uses the legacy keys.
                                    {
                                        key: 'taxi',
                                        keys: ['taxi'],
                                        title: 'Taxi',
                                        sub: 'Passenger ride bookings — dispatch + meter, app and phone.',
                                    },
                                    {
                                        key: 'foodDelivery',
                                        keys: ['foodDelivery'],
                                        title: 'Food',
                                        sub: 'Restaurant & grocery orders. Order ID, prep time, hot bag.',
                                    },
                                    {
                                        // Merged "parcel + courier" — they're functionally the same offering
                                        // (point-to-point, optional multi-stop, proof of delivery). One
                                        // toggle drives both DB flags so existing data isn't lost.
                                        key: 'courier',
                                        keys: ['courier', 'delivery'],
                                        title: 'Courier',
                                        sub: 'Parcel & multi-stop deliveries with signed proof of delivery.',
                                    },
                                ].map((svc) => {
                                    const checked = svc.keys.some(k => !!formData.serviceModes?.[k]);
                                    return (
                                        <label
                                            key={svc.key}
                                            className={`flex items-start gap-3 p-4 border rounded-lg cursor-pointer transition-colors ${
                                                checked
                                                    ? 'border-primary-500 bg-primary-50'
                                                    : 'border-gray-200 hover:bg-gray-50'
                                            }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={(e) => {
                                                    const next = { ...formData.serviceModes };
                                                    for (const k of svc.keys) next[k] = e.target.checked;
                                                    handleInputChange('serviceModes', next);
                                                }}
                                                className="mt-0.5 h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                                            />
                                            <div>
                                                <div className="font-medium text-gray-900">{svc.title}</div>
                                                <div className="text-xs text-gray-500 mt-0.5">{svc.sub}</div>
                                            </div>
                                        </label>
                                    );
                                })}
                            </div>
                            {!Object.values(formData.serviceModes || {}).some(Boolean) && (
                                <p className="mt-3 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
                                    No services selected — your company won't accept any jobs until at least one is enabled.
                                </p>
                            )}
                        </div>
                    </div>
                )}

                {/* Contacts & Address Tab */}
                {activeTab === 'contacts' && (
                    <div className="space-y-6">
                        <div className="card">
                            <h3 className="text-lg font-semibold text-gray-900 mb-4">Primary Contact</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="form-label">Contact Name</label>
                                    <input
                                        type="text"
                                        className="form-input"
                                        value={formData.primaryContactName}
                                        onChange={(e) => handleInputChange('primaryContactName', e.target.value)}
                                        placeholder="John Smith"
                                    />
                                </div>
                                <div>
                                    <label className="form-label">Contact Role</label>
                                    <input
                                        type="text"
                                        className="form-input"
                                        value={formData.primaryContactRole}
                                        onChange={(e) => handleInputChange('primaryContactRole', e.target.value)}
                                        placeholder="General Manager"
                                    />
                                </div>
                                <div>
                                    <label className="form-label">Contact Email</label>
                                    <input
                                        type="email"
                                        className="form-input"
                                        value={formData.primaryContactEmail}
                                        onChange={(e) => handleInputChange('primaryContactEmail', e.target.value)}
                                        placeholder="john@company.com"
                                    />
                                </div>
                                <div>
                                    <label className="form-label">Contact Phone</label>
                                    <input
                                        type="tel"
                                        className="form-input"
                                        value={formData.primaryContactPhone}
                                        onChange={(e) => handleInputChange('primaryContactPhone', e.target.value)}
                                        placeholder="+1-555-0123"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="card">
                            <h3 className="text-lg font-semibold text-gray-900 mb-4">Support & Billing</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="form-label">Support Email</label>
                                    <input
                                        type="email"
                                        className="form-input"
                                        value={formData.supportEmail}
                                        onChange={(e) => handleInputChange('supportEmail', e.target.value)}
                                        placeholder="support@company.com"
                                    />
                                </div>
                                <div>
                                    <label className="form-label">Support Phone</label>
                                    <input
                                        type="tel"
                                        className="form-input"
                                        value={formData.supportPhone}
                                        onChange={(e) => handleInputChange('supportPhone', e.target.value)}
                                        placeholder="+1-555-0124"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="form-label">Billing Email</label>
                                    <input
                                        type="email"
                                        className="form-input"
                                        value={formData.billingEmail}
                                        onChange={(e) => handleInputChange('billingEmail', e.target.value)}
                                        placeholder="billing@company.com"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="card">
                            <h3 className="text-lg font-semibold text-gray-900 mb-4">Headquarters Address</h3>
                            <div className="grid grid-cols-1 gap-6">
                                <div>
                                    <label className="form-label">Address Line 1</label>
                                    <input
                                        type="text"
                                        className="form-input"
                                        value={formData.hqAddressLine1}
                                        onChange={(e) => handleInputChange('hqAddressLine1', e.target.value)}
                                        placeholder="123 Main Street"
                                    />
                                </div>
                                <div>
                                    <label className="form-label">Address Line 2</label>
                                    <input
                                        type="text"
                                        className="form-input"
                                        value={formData.hqAddressLine2}
                                        onChange={(e) => handleInputChange('hqAddressLine2', e.target.value)}
                                        placeholder="Suite 100"
                                    />
                                </div>
                                {/* Country first — picking it filters the
                                    city dropdown to that country's cities,
                                    same way the super-admin's company
                                    creation form works. */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="form-label">Country *</label>
                                        <select
                                            className="form-input"
                                            value={formData.hqCountry}
                                            onChange={(e) => {
                                                const code = e.target.value;
                                                handleInputChange('hqCountry', code);
                                                handleInputChange('hqCity', '');
                                                if (code) loadCitiesForCountry(code);
                                            }}
                                        >
                                            <option value="">Select country…</option>
                                            {countries.map((c) => (
                                                <option key={c.id} value={c.code}>
                                                    {c.flag ? `${c.flag} ` : ''}{c.name} ({c.code})
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="form-label">
                                            City {citiesLoading ? '(loading…)' : ''}
                                        </label>
                                        {(() => {
                                            const country = countries.find(
                                                (c) => c.code === formData.hqCountry || c.id === formData.hqCountry,
                                            );
                                            const list = country
                                                ? cities.filter((c) => c.countryId === country.id)
                                                : [];
                                            return (
                                                <select
                                                    className="form-input"
                                                    value={formData.hqCity}
                                                    disabled={!country || list.length === 0}
                                                    onChange={(e) => handleInputChange('hqCity', e.target.value)}
                                                >
                                                    <option value="">
                                                        {!country
                                                            ? 'Pick a country first'
                                                            : list.length === 0 && citiesLoading
                                                                ? 'Loading…'
                                                                : list.length === 0
                                                                    ? 'No cities'
                                                                    : 'Select a city…'}
                                                    </option>
                                                    {list.map((c) => (
                                                        <option key={c.id} value={c.name}>
                                                            {c.name}{c.state ? ` · ${c.state}` : ''}
                                                        </option>
                                                    ))}
                                                </select>
                                            );
                                        })()}
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="form-label">State / Province</label>
                                        <input
                                            type="text"
                                            className="form-input"
                                            value={formData.hqState}
                                            onChange={(e) => handleInputChange('hqState', e.target.value)}
                                            placeholder="e.g. Southland"
                                        />
                                    </div>
                                    <div>
                                        <label className="form-label">Postal Code</label>
                                        <input
                                            type="text"
                                            className="form-input"
                                            value={formData.hqPostcode}
                                            onChange={(e) => handleInputChange('hqPostcode', e.target.value)}
                                            placeholder="9810"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Billing Settings Tab — owner sets the destination the
                    super admin will pay settled earnings to. Stored as
                    Json (companies.payoutDetails) so we can hold any of
                    bank, PayPal, Wise, or other free-form instructions. */}
                {activeTab === 'billing' && (
                    <div className="space-y-6">
                        <div className="card">
                            <h3 className="text-lg font-semibold text-gray-900 mb-1">Payout Method</h3>
                            <p className="text-sm text-gray-600 mb-4">
                                The super admin sends your earnings here. Changes apply to the next payout cycle.
                                Your details are stored encrypted; only the platform finance team can see them.
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
                                {[
                                    { v: 'BANK', label: '🏦 Bank transfer' },
                                    { v: 'PAYPAL', label: '🅿️ PayPal' },
                                    { v: 'WISE', label: '💸 Wise' },
                                ].map((m) => {
                                    const active = formData.payoutDetails?.method === m.v;
                                    return (
                                        <button
                                            key={m.v}
                                            type="button"
                                            onClick={() =>
                                                handleInputChange('payoutDetails', {
                                                    ...formData.payoutDetails,
                                                    method: m.v,
                                                })
                                            }
                                            className={`p-4 rounded-lg border text-left transition-colors ${
                                                active
                                                    ? 'border-primary-500 bg-primary-50'
                                                    : 'border-gray-200 hover:bg-gray-50'
                                            }`}
                                        >
                                            <div className="font-semibold text-gray-900">{m.label}</div>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Bank fields */}
                            {formData.payoutDetails?.method === 'BANK' && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="form-label">Account Holder Name *</label>
                                        <input
                                            type="text"
                                            className="form-input"
                                            value={formData.payoutDetails.accountName}
                                            onChange={(e) =>
                                                handleInputChange('payoutDetails', {
                                                    ...formData.payoutDetails,
                                                    accountName: e.target.value,
                                                })
                                            }
                                            placeholder="ABC Taxi Company Ltd."
                                        />
                                    </div>
                                    <div>
                                        <label className="form-label">Bank Name</label>
                                        <input
                                            type="text"
                                            className="form-input"
                                            value={formData.payoutDetails.bankName}
                                            onChange={(e) =>
                                                handleInputChange('payoutDetails', {
                                                    ...formData.payoutDetails,
                                                    bankName: e.target.value,
                                                })
                                            }
                                            placeholder="ANZ / BNZ / Westpac …"
                                        />
                                    </div>
                                    <div>
                                        <label className="form-label">Account Number *</label>
                                        <input
                                            type="text"
                                            className="form-input font-mono"
                                            value={formData.payoutDetails.accountNumber}
                                            onChange={(e) =>
                                                handleInputChange('payoutDetails', {
                                                    ...formData.payoutDetails,
                                                    accountNumber: e.target.value,
                                                })
                                            }
                                            placeholder="01-2345-6789012-00"
                                        />
                                    </div>
                                    <div>
                                        <label className="form-label">BSB / Sort Code / Routing #</label>
                                        <input
                                            type="text"
                                            className="form-input font-mono"
                                            value={formData.payoutDetails.bsbOrSortCode}
                                            onChange={(e) =>
                                                handleInputChange('payoutDetails', {
                                                    ...formData.payoutDetails,
                                                    bsbOrSortCode: e.target.value,
                                                })
                                            }
                                            placeholder="012345"
                                        />
                                    </div>
                                    <div>
                                        <label className="form-label">IBAN (international only)</label>
                                        <input
                                            type="text"
                                            className="form-input font-mono"
                                            value={formData.payoutDetails.iban}
                                            onChange={(e) =>
                                                handleInputChange('payoutDetails', {
                                                    ...formData.payoutDetails,
                                                    iban: e.target.value,
                                                })
                                            }
                                            placeholder="NZ12 3456 7890 1234 5678 9012"
                                        />
                                    </div>
                                    <div>
                                        <label className="form-label">SWIFT / BIC (international only)</label>
                                        <input
                                            type="text"
                                            className="form-input font-mono"
                                            value={formData.payoutDetails.swift}
                                            onChange={(e) =>
                                                handleInputChange('payoutDetails', {
                                                    ...formData.payoutDetails,
                                                    swift: e.target.value,
                                                })
                                            }
                                            placeholder="ANZBNZ22"
                                        />
                                    </div>
                                </div>
                            )}

                            {formData.payoutDetails?.method === 'PAYPAL' && (
                                <div>
                                    <label className="form-label">PayPal email *</label>
                                    <input
                                        type="email"
                                        className="form-input"
                                        value={formData.payoutDetails.paypalEmail}
                                        onChange={(e) =>
                                            handleInputChange('payoutDetails', {
                                                ...formData.payoutDetails,
                                                paypalEmail: e.target.value,
                                            })
                                        }
                                        placeholder="finance@company.com"
                                    />
                                </div>
                            )}

                            {formData.payoutDetails?.method === 'WISE' && (
                                <div>
                                    <label className="form-label">Wise email *</label>
                                    <input
                                        type="email"
                                        className="form-input"
                                        value={formData.payoutDetails.wiseEmail}
                                        onChange={(e) =>
                                            handleInputChange('payoutDetails', {
                                                ...formData.payoutDetails,
                                                wiseEmail: e.target.value,
                                            })
                                        }
                                        placeholder="finance@company.com"
                                    />
                                </div>
                            )}

                            <div className="mt-4">
                                <label className="form-label">Notes for the finance team (optional)</label>
                                <textarea
                                    className="form-input"
                                    rows={2}
                                    value={formData.payoutDetails.otherInstructions}
                                    onChange={(e) =>
                                        handleInputChange('payoutDetails', {
                                            ...formData.payoutDetails,
                                            otherInstructions: e.target.value,
                                        })
                                    }
                                    placeholder="e.g. reference invoice number on remittance, contact email …"
                                />
                            </div>
                        </div>

                        <div className="card">
                            <h3 className="text-lg font-semibold text-gray-900 mb-1">Tax Information</h3>
                            <p className="text-sm text-gray-600 mb-4">
                                Required if you're GST/VAT registered — appears on invoices and remittance advice.
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <label className="flex items-center gap-3 p-4 border border-gray-200 rounded-lg cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={formData.payoutDetails.taxRegistered}
                                        onChange={(e) =>
                                            handleInputChange('payoutDetails', {
                                                ...formData.payoutDetails,
                                                taxRegistered: e.target.checked,
                                            })
                                        }
                                        className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                                    />
                                    <span className="text-sm text-gray-900">My company is GST / VAT registered</span>
                                </label>
                                <div>
                                    <label className="form-label">GST / VAT Number</label>
                                    <input
                                        type="text"
                                        className="form-input"
                                        value={formData.payoutDetails.taxNumber}
                                        onChange={(e) =>
                                            handleInputChange('payoutDetails', {
                                                ...formData.payoutDetails,
                                                taxNumber: e.target.value,
                                            })
                                        }
                                        disabled={!formData.payoutDetails.taxRegistered}
                                        placeholder="123-456-789"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Save Button */}
                <div className="flex justify-end space-x-4">
                    <button
                        type="button"
                        onClick={() => loadCompanyData()}
                        className="btn-secondary"
                        disabled={saving}
                    >
                        Reset
                    </button>
                    <button
                        type="submit"
                        className="btn-primary"
                        disabled={saving}
                    >
                        {saving ? (
                            <div className="flex items-center">
                                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                                Saving...
                            </div>
                        ) : (
                            'Save Changes'
                        )}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default CompanyProfile;