import { CheckCircleIcon, GlobeAltIcon, KeyIcon, MapIcon, XCircleIcon } from '@heroicons/react/24/outline';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Button, Card, FormInput, LoadingSpinner } from '../components/ui';
import { mapSettingsAPI, paymentSettingsAPI } from '../services/api';

const MapSettings = () => {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [testing, setTesting] = useState(false);
    const [settings, setSettings] = useState({
        mapProvider: 'GOOGLE_MAPS',
        googleMapsApiKey: '',
        placeApiProvider: 'GOOGLE',
        defaultLanguage: 'en',
        defaultCurrency: 'USD',
        defaultTimezone: 'America/New_York'
    });
    const [originalSettings, setOriginalSettings] = useState(null);
    const [apiKeyVisible, setApiKeyVisible] = useState(false);
    const [testResult, setTestResult] = useState(null);
    const [stripeSettings, setStripeSettings] = useState({
        enabled: false,
        publicKey: '',
        secretKey: '',
        hasSecretKey: false
    });
    const [savingStripe, setSavingStripe] = useState(false);
    const [removingStripe, setRemovingStripe] = useState(false);

    const MAP_PROVIDERS = [
        { value: 'GOOGLE_MAPS', label: 'Google Maps', icon: '🗺️' },
        { value: 'OPEN_STREET_MAP', label: 'OpenStreetMap', icon: '🌍' }
    ];

    const PLACE_API_PROVIDERS = [
        { value: 'GOOGLE', label: 'Google Places API' },
        { value: 'MAPBOX', label: 'Mapbox Geocoding' }
    ];

    const COMMON_LANGUAGES = [
        { value: 'en', label: 'English' },
        { value: 'es', label: 'Spanish' },
        { value: 'fr', label: 'French' },
        { value: 'de', label: 'German' },
        { value: 'it', label: 'Italian' },
        { value: 'pt', label: 'Portuguese' },
        { value: 'ar', label: 'Arabic' },
        { value: 'zh', label: 'Chinese' },
        { value: 'ja', label: 'Japanese' },
        { value: 'ko', label: 'Korean' }
    ];

    const COMMON_CURRENCIES = [
        { value: 'USD', label: 'USD ($)' },
        { value: 'EUR', label: 'EUR (€)' },
        { value: 'GBP', label: 'GBP (£)' },
        { value: 'JPY', label: 'JPY (¥)' },
        { value: 'CAD', label: 'CAD ($)' },
        { value: 'AUD', label: 'AUD ($)' },
        { value: 'INR', label: 'INR (₹)' },
        { value: 'CNY', label: 'CNY (¥)' }
    ];

    const COMMON_TIMEZONES = [
        { value: 'America/New_York', label: 'Eastern Time (US)' },
        { value: 'America/Chicago', label: 'Central Time (US)' },
        { value: 'America/Denver', label: 'Mountain Time (US)' },
        { value: 'America/Los_Angeles', label: 'Pacific Time (US)' },
        { value: 'Europe/London', label: 'London (GMT)' },
        { value: 'Europe/Paris', label: 'Paris (CET)' },
        { value: 'Asia/Tokyo', label: 'Tokyo (JST)' },
        { value: 'Asia/Dubai', label: 'Dubai (GST)' },
        { value: 'Australia/Sydney', label: 'Sydney (AEDT)' }
    ];

    useEffect(() => {
        loadSettings();
    }, []);

    const loadSettings = async () => {
        try {
            setLoading(true);
            const response = await mapSettingsAPI.getSettings();
            const loadedSettings = response.settings || {};

            const settingsData = {
                mapProvider: loadedSettings.mapProvider || 'GOOGLE_MAPS',
                googleMapsApiKey: '', // Don't load API key for security
                placeApiProvider: loadedSettings.placeApiProvider || 'GOOGLE',
                defaultLanguage: loadedSettings.defaultLanguage || 'en',
                defaultCurrency: loadedSettings.defaultCurrency || 'USD',
                defaultTimezone: loadedSettings.defaultTimezone || 'America/New_York'
            };

            setSettings(settingsData);
            setOriginalSettings(settingsData);

            try {
                const stripeResponse = await paymentSettingsAPI.getStripeSettings();
                const stripeData = stripeResponse?.data || stripeResponse;
                setStripeSettings((prev) => ({
                    ...prev,
                    enabled: Boolean(stripeData?.enabled),
                    publicKey: stripeData?.publicKey || '',
                    hasSecretKey: Boolean(stripeData?.hasSecretKey),
                    secretKey: '',
                }));
            } catch (stripeError) {
                console.error('Failed to load Stripe settings:', stripeError);
                setStripeSettings((prev) => ({
                    ...prev,
                    enabled: false,
                    publicKey: '',
                    hasSecretKey: false,
                    secretKey: '',
                }));
            }
        } catch (error) {
            console.error('Error loading settings:', error);
            toast.error('Failed to load map settings');
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        try {
            setSaving(true);

            // Prepare data to send
            const dataToSend = {
                mapProvider: settings.mapProvider,
                placeApiProvider: settings.placeApiProvider,
                defaultLanguage: settings.defaultLanguage,
                defaultCurrency: settings.defaultCurrency,
                defaultTimezone: settings.defaultTimezone
            };

            // Only include API key if it was changed
            if (settings.googleMapsApiKey && settings.googleMapsApiKey.trim() !== '') {
                dataToSend.googleMapsApiKey = settings.googleMapsApiKey;
            }

            await mapSettingsAPI.updateSettings(dataToSend);
            toast.success('Map settings saved successfully');
            setOriginalSettings({ ...settings, googleMapsApiKey: '' }); // Clear API key after save
            setSettings(prev => ({ ...prev, googleMapsApiKey: '' }));
            setApiKeyVisible(false);
        } catch (error) {
            console.error('Error saving settings:', error);
            toast.error(error.response?.data?.message || 'Failed to save settings');
        } finally {
            setSaving(false);
        }
    };

    const handleSaveStripeKeys = async () => {
        const publishableKey = stripeSettings.publicKey.trim();
        const secretKey = stripeSettings.secretKey.trim();

        if (!publishableKey || !secretKey) {
            toast.error('Both publishable and secret keys are required');
            return;
        }

        try {
            setSavingStripe(true);
            await paymentSettingsAPI.updateStripeSettings({
                publicKey: publishableKey,
                secretKey,
            });
            toast.success('Stripe keys saved successfully');
            setStripeSettings((prev) => ({
                ...prev,
                enabled: true,
                publicKey: publishableKey,
                hasSecretKey: true,
                secretKey: '',
            }));
        } catch (error) {
            console.error('Error saving Stripe keys:', error);
            toast.error('Failed to save Stripe keys');
        } finally {
            setSavingStripe(false);
        }
    };

    const handleRemoveStripeKeys = async () => {
        try {
            setRemovingStripe(true);
            await paymentSettingsAPI.removeStripeSettings();
            toast.success('Stripe keys removed');
            setStripeSettings({
                enabled: false,
                publicKey: '',
                secretKey: '',
                hasSecretKey: false,
            });
        } catch (error) {
            console.error('Error removing Stripe keys:', error);
            toast.error('Failed to remove Stripe keys');
        } finally {
            setRemovingStripe(false);
        }
    };

    const handleTestApiKey = async () => {
        if (!settings.googleMapsApiKey || settings.googleMapsApiKey.trim() === '') {
            toast.error('Please enter an API key to test');
            return;
        }

        try {
            setTesting(true);
            setTestResult(null);

            const response = await mapSettingsAPI.testApiKey(settings.googleMapsApiKey);

            if (response.valid) {
                setTestResult({ success: true, message: 'API key is valid!' });
                toast.success('API key is valid');
            } else {
                setTestResult({ success: false, message: response.error || 'API key is invalid' });
                toast.error('API key is invalid');
            }
        } catch (error) {
            console.error('Error testing API key:', error);
            const errorMessage = error.response?.data?.message || 'Failed to test API key';
            setTestResult({ success: false, message: errorMessage });
            toast.error(errorMessage);
        } finally {
            setTesting(false);
        }
    };

    const handleToggleProvider = async (provider) => {
        if (provider === settings.mapProvider) return;

        if (provider === 'GOOGLE_MAPS' && !settings.googleMapsApiKey) {
            toast.error('Please add Google Maps API key first');
            return;
        }

        try {
            await mapSettingsAPI.toggleProvider(provider);
            setSettings(prev => ({ ...prev, mapProvider: provider }));
            toast.success(`Switched to ${provider === 'GOOGLE_MAPS' ? 'Google Maps' : 'OpenStreetMap'}`);
        } catch (error) {
            console.error('Error toggling provider:', error);
            toast.error('Failed to switch map provider');
        }
    };

    const hasChanges = () => {
        if (!originalSettings) return false;
        return (
            settings.mapProvider !== originalSettings.mapProvider ||
            settings.placeApiProvider !== originalSettings.placeApiProvider ||
            settings.defaultLanguage !== originalSettings.defaultLanguage ||
            settings.defaultCurrency !== originalSettings.defaultCurrency ||
            settings.defaultTimezone !== originalSettings.defaultTimezone ||
            (settings.googleMapsApiKey && settings.googleMapsApiKey.trim() !== '')
        );
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <LoadingSpinner size="lg" />
                <span className="ml-3 text-lg text-gray-600">Loading map settings...</span>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header */}
            <div className="bg-white shadow-sm border-b border-gray-200">
                <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="py-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <h1 className="text-3xl font-bold text-gray-900">Map Settings</h1>
                                <p className="mt-2 text-gray-600">
                                    Configure map provider, API keys, and regional defaults
                                </p>
                            </div>
                            <MapIcon className="w-12 h-12 text-blue-600" />
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="space-y-6">
                    {/* Map Provider Selection */}
                    <Card>
                        <div className="p-6">
                            <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center">
                                <GlobeAltIcon className="w-6 h-6 mr-2 text-blue-600" />
                                Map Provider
                            </h2>
                            <p className="text-sm text-gray-600 mb-4">
                                Choose which map service to use for displaying zones and routes
                            </p>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {MAP_PROVIDERS.map((provider) => (
                                    <button
                                        key={provider.value}
                                        onClick={() => handleToggleProvider(provider.value)}
                                        className={`p-6 border-2 rounded-lg transition-all ${settings.mapProvider === provider.value
                                                ? 'border-blue-500 bg-blue-50'
                                                : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                                            }`}
                                    >
                                        <div className="flex items-center space-x-3">
                                            <span className="text-4xl">{provider.icon}</span>
                                            <div className="text-left flex-1">
                                                <div className="font-semibold text-gray-900">{provider.label}</div>
                                                <div className="text-sm text-gray-500">
                                                    {provider.value === 'GOOGLE_MAPS'
                                                        ? 'Requires API key'
                                                        : 'Free, no API key needed'}
                                                </div>
                                            </div>
                                            {settings.mapProvider === provider.value && (
                                                <CheckCircleIcon className="w-8 h-8 text-blue-600" />
                                            )}
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </Card>

                    {/* Google Maps API Key */}
                    {settings.mapProvider === 'GOOGLE_MAPS' && (
                        <Card>
                            <div className="p-6">
                                <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center">
                                    <KeyIcon className="w-6 h-6 mr-2 text-blue-600" />
                                    Google Maps API Key
                                </h2>
                                <p className="text-sm text-gray-600 mb-4">
                                    Enter your Google Maps API key. This is required for Google Maps to work.
                                    <a
                                        href="https://developers.google.com/maps/documentation/javascript/get-api-key"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="ml-1 text-blue-600 hover:text-blue-800 underline"
                                    >
                                        Get an API key
                                    </a>
                                </p>

                                <div className="space-y-4">
                                    <div className="flex space-x-3">
                                        <div className="flex-1">
                                            <FormInput
                                                type={apiKeyVisible ? 'text' : 'password'}
                                                value={settings.googleMapsApiKey}
                                                onChange={(e) => setSettings(prev => ({
                                                    ...prev,
                                                    googleMapsApiKey: e.target.value
                                                }))}
                                                placeholder="Enter your Google Maps API key"
                                                className="font-mono"
                                            />
                                        </div>
                                        <Button
                                            onClick={() => setApiKeyVisible(!apiKeyVisible)}
                                            variant="outline"
                                        >
                                            {apiKeyVisible ? 'Hide' : 'Show'}
                                        </Button>
                                        <Button
                                            onClick={handleTestApiKey}
                                            disabled={!settings.googleMapsApiKey || testing}
                                            className="bg-green-600 hover:bg-green-700"
                                        >
                                            {testing ? (
                                                <>
                                                    <LoadingSpinner size="sm" className="mr-2" />
                                                    Testing...
                                                </>
                                            ) : (
                                                'Test Key'
                                            )}
                                        </Button>
                                    </div>

                                    {testResult && (
                                        <div className={`flex items-center p-4 rounded-lg ${testResult.success
                                                ? 'bg-green-50 border border-green-200'
                                                : 'bg-red-50 border border-red-200'
                                            }`}>
                                            {testResult.success ? (
                                                <CheckCircleIcon className="w-5 h-5 text-green-600 mr-2" />
                                            ) : (
                                                <XCircleIcon className="w-5 h-5 text-red-600 mr-2" />
                                            )}
                                            <span className={testResult.success ? 'text-green-800' : 'text-red-800'}>
                                                {testResult.message}
                                            </span>
                                        </div>
                                    )}

                                    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                                        <p className="text-sm text-yellow-800">
                                            <strong>Security Note:</strong> Your API key is encrypted and stored securely.
                                            For production use, make sure to restrict your API key in the Google Cloud Console.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </Card>
                    )}

                    {/* Place API Provider */}
                    <Card>
                        <div className="p-6">
                            <h2 className="text-xl font-bold text-gray-900 mb-4">Place API Provider</h2>
                            <p className="text-sm text-gray-600 mb-4">
                                Select the service for geocoding and place searches
                            </p>

                            <select
                                value={settings.placeApiProvider}
                                onChange={(e) => setSettings(prev => ({
                                    ...prev,
                                    placeApiProvider: e.target.value
                                }))}
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            >
                                {PLACE_API_PROVIDERS.map((provider) => (
                                    <option key={provider.value} value={provider.value}>
                                        {provider.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </Card>

                    {/* Stripe Payments */}
                    <Card>
                        <div className="p-6 space-y-4">
                            <div className="flex items-start justify-between">
                                <div>
                                    <h2 className="text-xl font-bold text-gray-900 mb-2">Stripe Payments</h2>
                                    <p className="text-sm text-gray-600">
                                        Manage the Stripe API keys used for dispatcher card payments. Keys are stored encrypted and required for credit card processing in the Dispatch console.
                                    </p>
                                </div>
                                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${stripeSettings.enabled
                                        ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                                        : 'bg-slate-100 text-slate-600 border border-slate-200'
                                    }`}>
                                    {stripeSettings.enabled ? 'ENABLED' : 'DISABLED'}
                                </span>
                            </div>

                            <div className="grid gap-4 md:grid-cols-2">
                                <FormInput
                                    label="Publishable Key"
                                    value={stripeSettings.publicKey}
                                    placeholder="pk_live_..."
                                    onChange={(e) => setStripeSettings((prev) => ({
                                        ...prev,
                                        publicKey: e.target.value,
                                    }))}
                                />
                                <FormInput
                                    label={stripeSettings.hasSecretKey ? 'Secret Key (enter to rotate)' : 'Secret Key'}
                                    type="password"
                                    value={stripeSettings.secretKey}
                                    placeholder="sk_live_..."
                                    onChange={(e) => setStripeSettings((prev) => ({
                                        ...prev,
                                        secretKey: e.target.value,
                                    }))}
                                />
                            </div>

                            {stripeSettings.hasSecretKey && (
                                <p className="text-xs text-amber-600">
                                    A secret key is already stored. Enter both keys to rotate your credentials.
                                </p>
                            )}

                            <div className="flex flex-wrap items-center gap-3">
                                <Button
                                    onClick={handleSaveStripeKeys}
                                    disabled={savingStripe}
                                    className="bg-blue-600 hover:bg-blue-700"
                                >
                                    {savingStripe ? (
                                        <>
                                            <LoadingSpinner size="sm" className="mr-2" />
                                            Saving...
                                        </>
                                    ) : (
                                        'Save Stripe Keys'
                                    )}
                                </Button>
                                {stripeSettings.enabled && (
                                    <Button
                                        onClick={handleRemoveStripeKeys}
                                        disabled={removingStripe}
                                        className="bg-rose-600 hover:bg-rose-700"
                                    >
                                        {removingStripe ? (
                                            <>
                                                <LoadingSpinner size="sm" className="mr-2" />
                                                Removing...
                                            </>
                                        ) : (
                                            'Remove Keys'
                                        )}
                                    </Button>
                                )}
                            </div>

                            <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-xs text-blue-700">
                                Publishable keys can be shared with client applications. Keep your secret key private—rotating the key will immediately update the Dispatch panel configuration.
                            </div>
                        </div>
                    </Card>

                    {/* Regional Settings */}
                    <Card>
                        <div className="p-6">
                            <h2 className="text-xl font-bold text-gray-900 mb-4">Regional Settings</h2>
                            <p className="text-sm text-gray-600 mb-4">
                                Configure default language, currency, and timezone for your operations
                            </p>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Default Language
                                    </label>
                                    <select
                                        value={settings.defaultLanguage}
                                        onChange={(e) => setSettings(prev => ({
                                            ...prev,
                                            defaultLanguage: e.target.value
                                        }))}
                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                    >
                                        {COMMON_LANGUAGES.map((lang) => (
                                            <option key={lang.value} value={lang.value}>
                                                {lang.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Default Currency
                                    </label>
                                    <select
                                        value={settings.defaultCurrency}
                                        onChange={(e) => setSettings(prev => ({
                                            ...prev,
                                            defaultCurrency: e.target.value
                                        }))}
                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                    >
                                        {COMMON_CURRENCIES.map((currency) => (
                                            <option key={currency.value} value={currency.value}>
                                                {currency.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Default Timezone
                                    </label>
                                    <select
                                        value={settings.defaultTimezone}
                                        onChange={(e) => setSettings(prev => ({
                                            ...prev,
                                            defaultTimezone: e.target.value
                                        }))}
                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                    >
                                        {COMMON_TIMEZONES.map((tz) => (
                                            <option key={tz.value} value={tz.value}>
                                                {tz.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </div>
                    </Card>

                    {/* Save Button */}
                    <div className="flex justify-end space-x-3">
                        <Button
                            onClick={loadSettings}
                            variant="outline"
                            disabled={saving || !hasChanges()}
                        >
                            Reset
                        </Button>
                        <Button
                            onClick={handleSave}
                            disabled={saving || !hasChanges()}
                            className="bg-blue-600 hover:bg-blue-700"
                        >
                            {saving ? (
                                <>
                                    <LoadingSpinner size="sm" className="mr-2" />
                                    Saving...
                                </>
                            ) : (
                                'Save Settings'
                            )}
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default MapSettings;
