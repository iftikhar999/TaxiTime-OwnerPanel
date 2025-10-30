// Configuration Service - Frontend Utility
// This service provides a centralized way to fetch and manage dynamic configurations

class ConfigurationService {
    constructor(apiBaseUrl = '', authToken = null) {
        this.apiBaseUrl = apiBaseUrl.replace(/\/$/, ''); // Remove trailing slash
        this.authToken = authToken;
        this.cache = new Map();
        this.cacheExpiration = 5 * 60 * 1000; // 5 minutes
    }

    setAuthToken(token) {
        this.authToken = token;
    }

    // Create request headers with auth
    getHeaders() {
        const headers = {
            'Content-Type': 'application/json'
        };

        if (this.authToken) {
            headers.Authorization = `Bearer ${this.authToken}`;
        }

        return headers;
    }

    // Check if cached data is still valid
    isCacheValid(key) {
        const cached = this.cache.get(key);
        if (!cached) return false;

        return Date.now() - cached.timestamp < this.cacheExpiration;
    }

    // Generic fetch with error handling
    async fetchWithErrorHandling(url, options = {}) {
        try {
            const response = await fetch(url, {
                ...options,
                headers: {
                    ...this.getHeaders(),
                    ...options.headers
                }
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.message || `HTTP ${response.status}: ${response.statusText}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Configuration API Error:', error);
            throw error;
        }
    }

    // Get effective configuration for a company
    async getEffectiveConfig(companyId, keys = null, useCache = true) {
        const cacheKey = `effective_${companyId}_${keys ? keys.join(',') : 'all'}`;

        if (useCache && this.isCacheValid(cacheKey)) {
            return this.cache.get(cacheKey).data;
        }

        const url = `${this.apiBaseUrl}/api/configuration/effective/${companyId}`;
        const queryParams = keys ? `?keys=${keys.join(',')}` : '';

        const result = await this.fetchWithErrorHandling(`${url}${queryParams}`);

        // Cache the result
        this.cache.set(cacheKey, {
            data: result.data,
            timestamp: Date.now()
        });

        return result.data;
    }

    // Get specific configuration value
    async getConfigValue(companyId, key, defaultValue = null) {
        try {
            const config = await this.getEffectiveConfig(companyId, [key]);
            return config[key]?.value || defaultValue;
        } catch (error) {
            console.warn(`Failed to get config value for ${key}:`, error);
            return defaultValue;
        }
    }

    // Get multiple configuration values
    async getConfigValues(companyId, keys, defaults = {}) {
        try {
            const config = await this.getEffectiveConfig(companyId, keys);
            const result = {};

            keys.forEach(key => {
                result[key] = config[key]?.value || defaults[key] || null;
            });

            return result;
        } catch (error) {
            console.warn('Failed to get config values:', error);
            return defaults;
        }
    }

    // Get vehicle types for dropdowns/forms
    async getVehicleTypes(companyId) {
        const vehicleTypes = await this.getConfigValue(companyId, 'vehicleTypes', []);
        return Array.isArray(vehicleTypes) ? vehicleTypes : [];
    }

    // Get payment methods for dropdowns/forms
    async getPaymentMethods(companyId) {
        const paymentMethods = await this.getConfigValue(companyId, 'paymentMethods', []);
        return Array.isArray(paymentMethods) ? paymentMethods.filter(pm => pm.isEnabled) : [];
    }

    // Get ride statuses with colors and metadata
    async getRideStatuses(companyId) {
        const rideStatuses = await this.getConfigValue(companyId, 'rideStatuses', []);
        return Array.isArray(rideStatuses) ? rideStatuses : [];
    }

    // Get operational settings
    async getOperationalSettings(companyId) {
        return await this.getConfigValue(companyId, 'operationalSettings', {});
    }

    // Get pricing configuration
    async getPricingConfig(companyId) {
        return await this.getConfigValue(companyId, 'pricingConfig', {});
    }

    // Get app-specific settings
    async getDriverAppSettings(companyId) {
        return await this.getConfigValue(companyId, 'driverAppSettings', {});
    }

    async getPassengerAppSettings(companyId) {
        return await this.getConfigValue(companyId, 'passengerAppSettings', {});
    }

    async getAdminDashboardSettings(companyId) {
        return await this.getConfigValue(companyId, 'adminDashboardSettings', {});
    }

    // Get company configurations (for owners/admins to edit)
    async getCompanyConfigurations(companyId, category = null) {
        const cacheKey = `company_${companyId}_${category || 'all'}`;

        if (this.isCacheValid(cacheKey)) {
            return this.cache.get(cacheKey).data;
        }

        const url = `${this.apiBaseUrl}/api/configuration/company/${companyId}`;
        const queryParams = category ? `?category=${category}` : '';

        const result = await this.fetchWithErrorHandling(`${url}${queryParams}`);

        // Cache the result
        this.cache.set(cacheKey, {
            data: result.data,
            timestamp: Date.now()
        });

        return result.data;
    }

    // Update company configuration
    async updateCompanyConfiguration(companyId, configData) {
        const url = `${this.apiBaseUrl}/api/configuration/company/${companyId}`;

        const result = await this.fetchWithErrorHandling(url, {
            method: 'POST',
            body: JSON.stringify(configData)
        });

        // Clear related cache entries
        this.clearCacheForCompany(companyId);

        return result;
    }

    // Get global configurations (super admin only)
    async getGlobalConfigurations(category = null) {
        const cacheKey = `global_${category || 'all'}`;

        if (this.isCacheValid(cacheKey)) {
            return this.cache.get(cacheKey).data;
        }

        const url = `${this.apiBaseUrl}/api/configuration/global`;
        const queryParams = category ? `?category=${category}` : '';

        const result = await this.fetchWithErrorHandling(`${url}${queryParams}`);

        // Cache the result
        this.cache.set(cacheKey, {
            data: result.data,
            timestamp: Date.now()
        });

        return result.data;
    }

    // Update global configuration (super admin only)
    async updateGlobalConfiguration(configData) {
        const url = `${this.apiBaseUrl}/api/configuration/global`;

        const result = await this.fetchWithErrorHandling(url, {
            method: 'POST',
            body: JSON.stringify(configData)
        });

        // Clear all cache entries since global affects everything
        this.cache.clear();

        return result;
    }

    // Get available configuration categories
    async getCategories() {
        const cacheKey = 'categories';

        if (this.isCacheValid(cacheKey)) {
            return this.cache.get(cacheKey).data;
        }

        const url = `${this.apiBaseUrl}/api/configuration/categories`;
        const result = await this.fetchWithErrorHandling(url);

        // Cache the result
        this.cache.set(cacheKey, {
            data: result.data,
            timestamp: Date.now()
        });

        return result.data;
    }

    // Clear cache for specific company
    clearCacheForCompany(companyId) {
        const keysToDelete = [];
        for (const key of this.cache.keys()) {
            if (key.includes(`_${companyId}_`)) {
                keysToDelete.push(key);
            }
        }
        keysToDelete.forEach(key => this.cache.delete(key));
    }

    // Clear all cache
    clearCache() {
        this.cache.clear();
    }

    // Utility methods for common configuration patterns

    // Create options array for select dropdowns
    createSelectOptions(items, valueKey = 'id', labelKey = 'name') {
        if (!Array.isArray(items)) return [];

        return items.map(item => ({
            value: item[valueKey],
            label: item[labelKey],
            ...item
        }));
    }

    // Get vehicle type options for forms
    async getVehicleTypeOptions(companyId) {
        const vehicleTypes = await this.getVehicleTypes(companyId);
        return this.createSelectOptions(vehicleTypes);
    }

    // Get payment method options for forms
    async getPaymentMethodOptions(companyId) {
        const paymentMethods = await this.getPaymentMethods(companyId);
        return this.createSelectOptions(paymentMethods);
    }

    // Get ride status options for forms
    async getRideStatusOptions(companyId) {
        const rideStatuses = await this.getRideStatuses(companyId);
        return this.createSelectOptions(rideStatuses);
    }

    // Subscribe to configuration changes (if WebSocket is available)
    subscribeToChanges(companyId, callback) {
        // This would be implemented with WebSocket or Server-Sent Events
        // For now, we'll just return a function to clear cache
        return () => {
            this.clearCacheForCompany(companyId);
            if (callback) callback();
        };
    }
}

// Default export for ES modules
export default ConfigurationService;
