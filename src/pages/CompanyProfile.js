import React from 'react';
import toast from 'react-hot-toast';
import { ownerAPI } from '../services/api';
import {
    BuildingOfficeIcon,
    PhoneIcon,
    EnvelopeIcon,
    MapPinIcon,
    GlobeAltIcon,
    CogIcon
} from '@heroicons/react/24/outline';

const CompanyProfile = () => {
    const [company, setCompany] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const [saving, setSaving] = React.useState(false);
    const [activeTab, setActiveTab] = React.useState('identity');

    const [formData, setFormData] = React.useState({
        // Identity fields
        legalName: '',
        brandName: '',
        companyType: 'TAXI_OPERATOR',
        businessModel: 'B2C',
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
        dataRetentionDays: 2555
    });

    React.useEffect(() => {
        loadCompanyData();
    }, []);

    const loadCompanyData = async () => {
        try {
            setLoading(true);
            const data = await ownerAPI.getCompany();
            setCompany(data);

            // Populate form with existing data
            setFormData({
                legalName: data.legalName || '',
                brandName: data.brandName || '',
                companyType: data.companyType || 'TAXI_OPERATOR',
                businessModel: data.businessModel || 'B2C',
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
                dataRetentionDays: data.dataRetentionDays || 2555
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

    const tabs = [
        { id: 'identity', name: 'Company Identity', icon: BuildingOfficeIcon },
        { id: 'contacts', name: 'Contacts & Address', icon: PhoneIcon },
        { id: 'operations', name: 'Operations Profile', icon: CogIcon },
        { id: 'billing', name: 'Billing Settings', icon: EnvelopeIcon },
        { id: 'integrations', name: 'Integrations', icon: GlobeAltIcon }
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
                    <div className="card">
                        <h3 className="text-lg font-semibold text-gray-900 mb-4">Company Identity</h3>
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
                                <label className="form-label">Company Type</label>
                                <select
                                    className="form-input"
                                    value={formData.companyType}
                                    onChange={(e) => handleInputChange('companyType', e.target.value)}
                                >
                                    <option value="TAXI_OPERATOR">Taxi Operator</option>
                                    <option value="DELIVERY_SERVICE">Delivery Service</option>
                                    <option value="COURIER">Courier Service</option>
                                    <option value="HYBRID">Hybrid Service</option>
                                </select>
                            </div>
                            <div>
                                <label className="form-label">Business Model</label>
                                <select
                                    className="form-input"
                                    value={formData.businessModel}
                                    onChange={(e) => handleInputChange('businessModel', e.target.value)}
                                >
                                    <option value="B2C">Business to Consumer (B2C)</option>
                                    <option value="B2B">Business to Business (B2B)</option>
                                    <option value="MARKETPLACE">Marketplace</option>
                                </select>
                            </div>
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
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    <div>
                                        <label className="form-label">City</label>
                                        <input
                                            type="text"
                                            className="form-input"
                                            value={formData.hqCity}
                                            onChange={(e) => handleInputChange('hqCity', e.target.value)}
                                            placeholder="New York"
                                        />
                                    </div>
                                    <div>
                                        <label className="form-label">State/Province</label>
                                        <input
                                            type="text"
                                            className="form-input"
                                            value={formData.hqState}
                                            onChange={(e) => handleInputChange('hqState', e.target.value)}
                                            placeholder="NY"
                                        />
                                    </div>
                                    <div>
                                        <label className="form-label">Postal Code</label>
                                        <input
                                            type="text"
                                            className="form-input"
                                            value={formData.hqPostcode}
                                            onChange={(e) => handleInputChange('hqPostcode', e.target.value)}
                                            placeholder="10001"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="form-label">Country</label>
                                    <input
                                        type="text"
                                        className="form-input"
                                        value={formData.hqCountry}
                                        onChange={(e) => handleInputChange('hqCountry', e.target.value)}
                                        placeholder="United States"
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