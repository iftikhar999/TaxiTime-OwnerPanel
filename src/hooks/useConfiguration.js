// React Hook for Configuration Management
import { useCallback, useEffect, useState } from 'react';
import ConfigurationService from '../services/configurationService';

// Configuration hook for React components
export const useConfiguration = (companyId, authToken) => {
    const [configService, setConfigService] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Initialize configuration service
    useEffect(() => {
        if (authToken) {
            const apiBaseUrl = process.env.REACT_APP_API_URL || 'http://localhost:3000';
            const service = new ConfigurationService(apiBaseUrl, authToken);
            setConfigService(service);
        }
    }, [authToken]);

    // Generic method to get configuration values
    const getConfig = useCallback(async (key, defaultValue = null) => {
        if (!configService || !companyId) {
            return defaultValue;
        }

        try {
            setLoading(true);
            setError(null);
            const value = await configService.getConfigValue(companyId, key, defaultValue);
            return value;
        } catch (err) {
            console.error(`Error fetching config ${key}:`, err);
            setError(err);
            return defaultValue;
        } finally {
            setLoading(false);
        }
    }, [configService, companyId]);

    // Method to get multiple configuration values
    const getConfigs = useCallback(async (keys, defaults = {}) => {
        if (!configService || !companyId) {
            return defaults;
        }

        try {
            setLoading(true);
            setError(null);
            const values = await configService.getConfigValues(companyId, keys, defaults);
            return values;
        } catch (err) {
            console.error('Error fetching configs:', err);
            setError(err);
            return defaults;
        } finally {
            setLoading(false);
        }
    }, [configService, companyId]);

    return {
        configService,
        getConfig,
        getConfigs,
        loading,
        error,
        clearCache: () => configService?.clearCacheForCompany(companyId)
    };
};

// Specific hooks for common configurations
export const useVehicleTypes = (companyId, authToken) => {
    const [vehicleTypes, setVehicleTypes] = useState([]);
    const [loading, setLoading] = useState(true);
    const { configService } = useConfiguration(companyId, authToken);

    useEffect(() => {
        const fetchVehicleTypes = async () => {
            if (!configService || !companyId) return;

            try {
                setLoading(true);
                const types = await configService.getVehicleTypes(companyId);
                setVehicleTypes(types);
            } catch (error) {
                console.error('Error fetching vehicle types:', error);
                // Fallback to default types
                setVehicleTypes([
                    { id: 'economy', name: 'Economy', capacity: 4 },
                    { id: 'standard', name: 'Standard', capacity: 4 },
                    { id: 'premium', name: 'Premium', capacity: 4 },
                    { id: 'suv', name: 'SUV', capacity: 6 }
                ]);
            } finally {
                setLoading(false);
            }
        };

        fetchVehicleTypes();
    }, [configService, companyId]);

    return { vehicleTypes, loading };
};

export const usePaymentMethods = (companyId, authToken) => {
    const [paymentMethods, setPaymentMethods] = useState([]);
    const [loading, setLoading] = useState(true);
    const { configService } = useConfiguration(companyId, authToken);

    useEffect(() => {
        const fetchPaymentMethods = async () => {
            if (!configService || !companyId) return;

            try {
                setLoading(true);
                const methods = await configService.getPaymentMethods(companyId);
                setPaymentMethods(methods);
            } catch (error) {
                console.error('Error fetching payment methods:', error);
                // Fallback to default methods
                setPaymentMethods([
                    { id: 'cash', name: 'Cash', isEnabled: true },
                    { id: 'credit_card', name: 'Credit Card', isEnabled: true }
                ]);
            } finally {
                setLoading(false);
            }
        };

        fetchPaymentMethods();
    }, [configService, companyId]);

    return { paymentMethods, loading };
};

export const useRideStatuses = (companyId, authToken) => {
    const [rideStatuses, setRideStatuses] = useState([]);
    const [loading, setLoading] = useState(true);
    const { configService } = useConfiguration(companyId, authToken);

    useEffect(() => {
        const fetchRideStatuses = async () => {
            if (!configService || !companyId) return;

            try {
                setLoading(true);
                const statuses = await configService.getRideStatuses(companyId);
                setRideStatuses(statuses);
            } catch (error) {
                console.error('Error fetching ride statuses:', error);
                // Fallback to default statuses
                setRideStatuses([
                    { id: 'requested', name: 'Requested', color: '#FFA500' },
                    { id: 'assigned', name: 'Assigned', color: '#1E90FF' },
                    { id: 'completed', name: 'Completed', color: '#008000' }
                ]);
            } finally {
                setLoading(false);
            }
        };

        fetchRideStatuses();
    }, [configService, companyId]);

    return { rideStatuses, loading };
};

export const useOperationalSettings = (companyId, authToken) => {
    const [operationalSettings, setOperationalSettings] = useState({});
    const [loading, setLoading] = useState(true);
    const { configService } = useConfiguration(companyId, authToken);

    useEffect(() => {
        const fetchOperationalSettings = async () => {
            if (!configService || !companyId) return;

            try {
                setLoading(true);
                const settings = await configService.getOperationalSettings(companyId);
                setOperationalSettings(settings);
            } catch (error) {
                console.error('Error fetching operational settings:', error);
                // Fallback to default settings
                setOperationalSettings({
                    maxWaitTime: 300,
                    driverSearchRadius: 10,
                    defaultCurrency: 'USD'
                });
            } finally {
                setLoading(false);
            }
        };

        fetchOperationalSettings();
    }, [configService, companyId]);

    return { operationalSettings, loading };
};