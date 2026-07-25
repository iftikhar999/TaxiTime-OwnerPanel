import axios from 'axios';

// Always use the full backend URL (localhost:3000 in development)
// This ensures owner panel on port 3004 connects to backend on port 3000
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3000/api';

console.log('🔧 API Base URL:', API_BASE_URL);

// Create axios instance
const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Add auth token to requests
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('ownerToken');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Handle auth errors
api.interceptors.response.use(
    (response) => response,
    (error) => {
        // Only redirect on 401 if we're not on the login page already
        // and if it's not the initial profile check
        if (error.response?.status === 401) {
            const isLoginPage = window.location.pathname.includes('/login');
            const isProfileCheck = error.config?.url?.includes('/auth/profile');

            // Don't auto-redirect if checking profile on app load
            // Let AuthContext handle it gracefully
            if (!isLoginPage && !isProfileCheck) {
                localStorage.removeItem('ownerToken');
                window.location.href = '/owner/login';
            }
        }
        return Promise.reject(error);
    }
);

// Owner Authentication API
export const authAPI = {
    // Owner login (uses standard /auth/login endpoint)
    login: async (email, password) => {
        const response = await api.post('/auth/login', { email, password });
        return response.data;
    },

    // Get current user profile
    getProfile: async () => {
        const response = await api.get('/auth/profile');
        return response.data;
    },

    // Update profile
    updateProfile: async (data) => {
        const response = await api.put('/auth/profile', data);
        return response.data;
    },

    // Change password
    changePassword: async (currentPassword, newPassword) => {
        const response = await api.put('/auth/change-password', {
            currentPassword,
            newPassword
        });
        return response.data;
    },

    // Logout
    logout: async () => {
        const response = await api.post('/auth/logout');
        return response.data;
    }
};

// Owner Company Management API
export const ownerAPI = {
    // Get company profile
    getCompany: async () => {
        const response = await api.get('/owner/company');
        return response.data;
    },

    // Update company profile
    updateCompany: async (data) => {
        const response = await api.put('/owner/company', data);
        return response.data;
    },

    // Analytics & KPIs
    getAnalytics: async (period = '30d') => {
        const response = await api.get(`/owner/analytics/kpis?period=${period}`);
        return response.data;
    },

    // Get dashboard data
    getDashboard: async (period = '7d') => {
        const response = await api.get(`/owner/analytics/dashboard?period=${period}`);
        return response.data;
    }
};

// Company Documents API
export const documentsAPI = {
    // Get document types
    getTypes: async () => {
        const response = await api.get('/owner/company/documents/types');
        return response.data;
    },

    // Get all documents
    getDocuments: async () => {
        const response = await api.get('/owner/company/documents');
        return response.data;
    },

    // Upload document
    uploadDocument: async (file, type, description = '', expiresAt = '') => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('type', type);
        formData.append('description', description);
        if (expiresAt) {
            formData.append('expiresAt', expiresAt);
        }

        const response = await api.post('/owner/company/documents', formData, {
            headers: {
                'Content-Type': 'multipart/form-data'
            }
        });
        return response.data;
    },

    // Delete document
    deleteDocument: async (documentId) => {
        const response = await api.delete(`/owner/company/documents/${documentId}`);
        return response.data;
    }
};

// Fleet Management API
export const fleetAPI = {
    // Get all vehicles
    getVehicles: async (params = {}) => {
        const queryString = new URLSearchParams(params).toString();
        const response = await api.get(`/owner/vehicles?${queryString}`);
        return response.data;
    },

    // Get vehicle details
    getVehicle: async (vehicleId) => {
        const response = await api.get(`/owner/vehicles/${vehicleId}`);
        return response.data;
    },

    // Add new vehicle
    createVehicle: async (vehicleData) => {
        const response = await api.post('/owner/vehicles', vehicleData);
        return response.data;
    },

    // Update vehicle
    updateVehicle: async (vehicleId, vehicleData) => {
        const response = await api.put(`/owner/vehicles/${vehicleId}`, vehicleData);
        return response.data;
    },

    // Update vehicle status
    updateVehicleStatus: async (vehicleId, status) => {
        const response = await api.patch(`/owner/vehicles/${vehicleId}/status`, { status });
        return response.data;
    },

    // Delete vehicle
    deleteVehicle: async (vehicleId) => {
        const response = await api.delete(`/owner/vehicles/${vehicleId}`);
        return response.data;
    },

    // Get vehicle types with icons
    getVehicleTypes: async () => {
        const response = await api.get('/admin/master-data/vehicleTypes?limit=100');
        return response.data;
    }
};

// Driver Management API
export const driversAPI = {
    // Get all drivers
    getDrivers: async (params = {}) => {
        const queryString = new URLSearchParams(params).toString();
        const response = await api.get(`/owner/drivers?${queryString}`);
        return response.data;
    },

    // Get driver details
    getDriver: async (driverId) => {
        const response = await api.get(`/owner/drivers/${driverId}`);
        return response.data;
    },

    // Add new driver
    createDriver: async (driverData) => {
        const response = await api.post('/owner/drivers', driverData);
        return response.data;
    },

    // Update driver
    updateDriver: async (driverId, driverData) => {
        const response = await api.put(`/owner/drivers/${driverId}`, driverData);
        return response.data;
    },

    // Update driver status
    updateDriverStatus: async (driverId, status) => {
        const response = await api.patch(`/owner/drivers/${driverId}/status`, { status });
        return response.data;
    },

    // Delete driver
    deleteDriver: async (driverId) => {
        const response = await api.delete(`/owner/drivers/${driverId}`);
        return response.data;
    },

    // Get driver statistics
    getDriverStats: async (driverId, period = '30d') => {
        const response = await api.get(`/owner/drivers/${driverId}/stats?period=${period}`);
        return response.data;
    }
};

// Ride Management API
export const ridesAPI = {
    getRides: async (params = {}) => {
        const response = await api.get('/owner/rides', { params });
        return response.data;
    },

    getRide: async (rideId) => {
        const response = await api.get(`/owner/rides/${rideId}`);
        return response.data;
    }
};

// Zones & Tariffs API (V3 - Simplified System)
export const zonesAPI = {
    // Get all zones
    getZones: async () => {
        const response = await api.get('/owner/zones');
        return response.data;
    },

    // Get single zone
    getZone: async (zoneId) => {
        const response = await api.get(`/owner/zones/${zoneId}`);
        return response.data;
    },

    // Create zone (simplified)
    createZone: async (zoneData) => {
        const response = await api.post('/owner/zones', zoneData);
        return response.data;
    },

    // Update zone
    updateZone: async (zoneId, zoneData) => {
        const response = await api.put(`/owner/zones/${zoneId}`, zoneData);
        return response.data;
    },

    // Delete zone
    deleteZone: async (zoneId) => {
        const response = await api.delete(`/owner/zones/${zoneId}`);
        return response.data;
    },

    // Get tariffs for zone (simplified)
    getZoneTariffs: async (zoneId) => {
        const response = await api.get(`/owner/zones/${zoneId}/tariffs`);
        return response.data;
    },

    // Link tariffs to zone (simplified)
    linkTariffs: async (zoneId, tariffIds, setAsDefault = false) => {
        const response = await api.post(`/owner/zones/${zoneId}/tariffs`, {
            tariffIds,
            setAsDefault
        });
        return response.data;
    },

    // Unlink tariff from zone
    unlinkTariff: async (zoneId, tariffId) => {
        const response = await api.delete(`/owner/zones/${zoneId}/tariffs/${tariffId}`);
        return response.data;
    },

    // Set default tariff for zone
    setDefaultTariff: async (zoneId, tariffId) => {
        const response = await api.put(`/owner/zones/${zoneId}/tariffs/${tariffId}/default`);
        return response.data;
    }
};

export const tariffsAPI = {
    // Get all tariffs (V3 - simplified independent tariffs)
    getTariffs: async () => {
        const response = await api.get('/owner/tariffs-v2');
        return response.data;
    },

    // Get single tariff
    getTariff: async (tariffId) => {
        const response = await api.get(`/owner/tariffs-v2/${tariffId}`);
        return response.data;
    },

    // Create tariff (simplified)
    createTariff: async (tariffData) => {
        const response = await api.post('/owner/tariffs-v2', tariffData);
        return response.data;
    },

    // Update tariff
    updateTariff: async (tariffId, tariffData) => {
        const response = await api.put(`/owner/tariffs-v2/${tariffId}`, tariffData);
        return response.data;
    },

    // Delete tariff
    deleteTariff: async (tariffId) => {
        const response = await api.delete(`/owner/tariffs-v2/${tariffId}`);
        return response.data;
    },

    // Toggle tariff active status
    toggleTariff: async (tariffId) => {
        const response = await api.post(`/owner/tariffs-v2/${tariffId}/toggle`);
        return response.data;
    },

    // Read-only mirror of the super-admin Food + Courier rates. Owners
    // can't change these (super-admin sets them platform-wide); we
    // surface them so fleet operators can see what their food/courier
    // jobs will be priced at.
    getPlatformServiceTariffs: async () => {
        const response = await api.get('/owner/platform-service-tariffs');
        return response.data;
    }
};

// Customer-bound tariffs (company_tariffs table). These drive the
// passenger app's pricing — distinct from `tariffsAPI` above which
// edits the legacy `tariffs` table used by dispatch + driver app.
// Each row carries (serviceMode, vehicleType, activeTime window,
// tariffKind) so multiple time-windowed rows can coexist for the
// same (vehicleType, serviceMode) pair.
export const customerTariffsAPI = {
    list: async () => {
        const response = await api.get('/owner/customer-tariffs');
        return response.data;
    },
    create: async (payload) => {
        const response = await api.post('/owner/customer-tariffs', payload);
        return response.data;
    },
    update: async (id, payload) => {
        const response = await api.put(`/owner/customer-tariffs/${id}`, payload);
        return response.data;
    },
    remove: async (id, hard = false) => {
        const response = await api.delete(`/owner/customer-tariffs/${id}${hard ? '?hard=true' : ''}`);
        return response.data;
    },
    toggle: async (id) => {
        const response = await api.post(`/owner/customer-tariffs/${id}/toggle`);
        return response.data;
    },
    getPaymentMethods: async () => {
        const response = await api.get('/owner/customer-tariffs/payment-methods');
        return response.data;
    },
    setPaymentMethods: async (payload) => {
        const response = await api.put('/owner/customer-tariffs/payment-methods', payload);
        return response.data;
    },
};

// Billing API
export const billingAPI = {
    // Get invoices
    getInvoices: async (period = 'current') => {
        const response = await api.get(`/owner/billing/invoices?period=${period}`);
        return response.data;
    },

    // Get payouts
    getPayouts: async (period = 'current') => {
        const response = await api.get(`/owner/billing/payouts?period=${period}`);
        return response.data;
    },

    // Get billing statistics
    getStats: async (period = 'current') => {
        const response = await api.get(`/owner/billing/stats?period=${period}`);
        return response.data;
    },

    // Create invoice
    createInvoice: async (invoiceData) => {
        const response = await api.post('/owner/billing/invoices', invoiceData);
        return response.data;
    },

    // Update invoice status
    updateInvoiceStatus: async (invoiceId, status) => {
        const response = await api.patch(`/owner/billing/invoices/${invoiceId}/status`, { status });
        return response.data;
    },

    // Get subscription details
    getSubscription: async () => {
        const response = await api.get('/owner/billing/subscription');
        return response.data;
    },

    // Update subscription
    updateSubscription: async (subscriptionData) => {
        const response = await api.put('/owner/billing/subscription', subscriptionData);
        return response.data;
    },

    // Generate report
    generateReport: async (reportData) => {
        const response = await api.post('/owner/billing/reports', reportData);
        return response.data;
    }
};

// Reports API
// All report endpoints accept an optional ?serviceType=TAXI|DELIVERY|COURIER
// (or "TAXI,DELIVERY" for multi-select, or "ALL"/empty for everything).
// The backend filter lives in backend/routes/owner-reports.js::parseServiceTypeFilter.
const buildServiceQs = (serviceType) =>
    serviceType && serviceType !== 'ALL' ? `&serviceType=${encodeURIComponent(serviceType)}` : '';

export const reportsAPI = {
    // Get ride performance report
    getRidePerformance: async (startDate, endDate, serviceType) => {
        const response = await api.get(`/owner/reports/ride-performance?startDate=${startDate}&endDate=${endDate}${buildServiceQs(serviceType)}`);
        return response.data;
    },

    // Get earnings report
    getEarningsReport: async (startDate, endDate, serviceType) => {
        const response = await api.get(`/owner/reports/earnings?startDate=${startDate}&endDate=${endDate}${buildServiceQs(serviceType)}`);
        return response.data;
    },

    // Get cancellation report
    getCancellationReport: async (startDate, endDate, serviceType) => {
        const response = await api.get(`/owner/reports/cancellations?startDate=${startDate}&endDate=${endDate}${buildServiceQs(serviceType)}`);
        return response.data;
    },

    // Get driver performance report
    getDriverPerformance: async (startDate, endDate, serviceType) => {
        const response = await api.get(`/owner/reports/driver-performance?startDate=${startDate}&endDate=${endDate}${buildServiceQs(serviceType)}`);
        return response.data;
    },

    // Get fleet utilization report
    getFleetUtilization: async (startDate, endDate, serviceType) => {
        const response = await api.get(`/owner/reports/fleet-utilization?startDate=${startDate}&endDate=${endDate}${buildServiceQs(serviceType)}`);
        return response.data;
    },

    // Get financial summary
    getFinancialSummary: async (period = 'current_month', serviceType) => {
        const response = await api.get(`/owner/reports/financial-summary?period=${period}${buildServiceQs(serviceType)}`);
        return response.data;
    },

    // Get heatmap data (legacy support)
    getHeatmapData: async (date) => {
        const response = await api.get(`/owner/reports/heatmap?date=${date}`);
        return response.data;
    }
};

// Dispatch Policies API
export const dispatchAPI = {
    // Get dispatch policy
    getDispatchPolicy: async () => {
        const response = await api.get('/owner/company/dispatch-policy');
        return response.data;
    },

    // Update dispatch policy
    updateDispatchPolicy: async (policyData) => {
        const response = await api.patch('/owner/company/dispatch-policy', policyData);
        return response.data;
    }
};

// Settings API
export const settingsAPI = {
    // Get company settings
    getCompanySettings: async () => {
        const response = await api.get('/owner/settings');
        return response.data;
    },

    // Update company settings
    updateCompanySettings: async (settingsData) => {
        const response = await api.put('/owner/settings', settingsData);
        return response.data;
    },

    // Upload company logo
    uploadLogo: async (logoFile) => {
        const formData = new FormData();
        formData.append('logo', logoFile);
        const response = await api.post('/owner/settings/logo', formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
        return response.data;
    },

    // Remove company logo
    removeLogo: async () => {
        const response = await api.delete('/owner/settings/logo');
        return response.data;
    },

    // Get operational settings
    getOperationalSettings: async () => {
        const response = await api.get('/owner/settings/operational');
        return response.data;
    },

    // Update operational settings
    updateOperationalSettings: async (operationalData) => {
        const response = await api.put('/owner/settings/operational', operationalData);
        return response.data;
    },

    // Get notification preferences
    getNotificationSettings: async () => {
        const response = await api.get('/owner/settings/notifications');
        return response.data;
    },

    // Update notification preferences
    updateNotificationSettings: async (notificationData) => {
        const response = await api.put('/owner/settings/notifications', notificationData);
        return response.data;
    },

    // Get auto-dispatch configuration
    getAutoDispatchSettings: async () => {
        const response = await api.get('/owner/settings/auto-dispatch');
        return response.data;
    },

    // Update auto-dispatch configuration
    updateAutoDispatchSettings: async (autoDispatchData) => {
        const response = await api.put('/owner/settings/auto-dispatch', autoDispatchData);
        return response.data;
    }
};

// Vehicle-Zone Linking API
export const vehicleZonesAPI = {
    // Get zones for vehicle
    getVehicleZones: async (vehicleId) => {
        const response = await api.get(`/owner/vehicles/${vehicleId}/zones`);
        return response.data;
    },

    // Link zones to vehicle
    linkZones: async (vehicleId, zoneIds, isApproved = true, canOperate = true) => {
        const response = await api.post(`/owner/vehicles/${vehicleId}/zones`, {
            zoneIds,
            isApproved,
            canOperate
        });
        return response.data;
    },

    // Unlink zone from vehicle
    unlinkZone: async (vehicleId, zoneId) => {
        const response = await api.delete(`/owner/vehicles/${vehicleId}/zones/${zoneId}`);
        return response.data;
    },

    // Update zone permissions
    updatePermissions: async (vehicleId, zoneId, permissions) => {
        const response = await api.put(`/owner/vehicles/${vehicleId}/zones/${zoneId}/permissions`, permissions);
        return response.data;
    },

    // Bulk assign zones
    bulkAssignZones: async (vehicleId, zoneIds, replaceExisting = false) => {
        const response = await api.post(`/owner/vehicles/${vehicleId}/zones/bulk`, {
            zoneIds,
            replaceExisting,
            isApproved: true,
            canOperate: true
        });
        return response.data;
    },

    // Get available zones
    getAvailableZones: async (vehicleId) => {
        const response = await api.get(`/owner/vehicles/${vehicleId}/zones/available`);
        return response.data;
    }
};

// Map Settings API
export const mapSettingsAPI = {
    // Get map settings
    getSettings: async () => {
        const response = await api.get('/owner/map-settings');
        return response.data;
    },

    // Update map settings
    updateSettings: async (settingsData) => {
        const response = await api.put('/owner/map-settings', settingsData);
        return response.data;
    },

    // Quick toggle provider
    toggleProvider: async (provider) => {
        const response = await api.put('/owner/map-settings/provider', { provider });
        return response.data;
    },

    // Test API key
    testApiKey: async (apiKey) => {
        const response = await api.post('/owner/map-settings/test-api-key', { apiKey });
        return response.data;
    },

    // Get API key (decrypted)
    getApiKey: async () => {
        const response = await api.get('/owner/map-settings/api-key');
        return response.data;
    },

    // Remove API key
    removeApiKey: async () => {
        const response = await api.delete('/owner/map-settings/api-key');
        return response.data;
    }
};

// Payment Settings API
export const paymentSettingsAPI = {
    getStripeSettings: async () => {
        const response = await api.get('/owner/payments/stripe');
        return response?.data ?? response;
    },
    updateStripeSettings: async (payload) => {
        const response = await api.put('/owner/payments/stripe', payload);
        return response?.data ?? response;
    },
    removeStripeSettings: async () => {
        const response = await api.delete('/owner/payments/stripe');
        return response?.data ?? response;
    },
};

// Settlement / Wallet API
export const settlementsAPI = {
    // Get all driver balances
    getAllBalances: async () => {
        const response = await api.get('/owner/settlements');
        return response.data;
    },
    // Get single driver balance
    getDriverBalance: async (driverId) => {
        const response = await api.get(`/owner/settlements/${driverId}`);
        return response.data;
    },
    // Get driver settlement history
    getDriverHistory: async (driverId, params = {}) => {
        const response = await api.get(`/owner/settlements/${driverId}/history`, { params });
        return response.data;
    },
    // Generate settlement for a driver
    generateSettlement: async (driverId, periodStart, periodEnd) => {
        const response = await api.post(`/owner/settlements/${driverId}/generate`, { periodStart, periodEnd });
        return response.data;
    },
    // Update settlement status (APPROVED / PAID / DISPUTED)
    updateStatus: async (settlementId, status, notes) => {
        const response = await api.patch(`/owner/settlements/${settlementId}/status`, { status, notes });
        return response.data;
    },
    // Update driver pay configuration
    updateDriverConfig: async (driverId, config) => {
        const response = await api.put(`/owner/settlements/${driverId}/config`, config);
        return response.data;
    },
    // Release settlement funds (CASH | STRIPE | BANK_TRANSFER).
    // Backend: POST /api/owner/settlements/:settlementId/release.
    // On STRIPE, the backend calls stripeService.createPayout; on
    // CASH / BANK_TRANSFER it audits via the `payouts` table + marks PAID.
    releasePayout: async (settlementId, method = 'CASH', extras = {}) => {
        const response = await api.post(
            `/owner/settlements/${settlementId}/release`,
            { method, ...extras }
        );
        return response.data;
    },
};

// ══════════════════════════════════════════════════════════
// Report Pages API (Shift Reports, Closed Jobs, Driver Jobs, Driver Summary)
// ══════════════════════════════════════════════════════════
export const reportPagesAPI = {
    getShiftReports: async (params = {}) => {
        const response = await api.get('/owner/report-pages/shift-reports', { params });
        return response.data;
    },
    getClosedJobs: async (params = {}) => {
        const response = await api.get('/owner/report-pages/closed-jobs', { params });
        return response.data;
    },
    getDriverJobs: async (params = {}) => {
        const response = await api.get('/owner/report-pages/driver-jobs', { params });
        return response.data;
    },
    getDriverSummary: async (params = {}) => {
        const response = await api.get('/owner/report-pages/driver-summary', { params });
        return response.data;
    },
};

// Promo Codes API — owner manages their company's coupons.
// Endpoints exist at /api/promo-codes (CRUD), authorized for OWNER role.
export const promoCodesAPI = {
    list: async () => {
        const response = await api.get('/promo-codes');
        return response.data;
    },
    create: async (payload) => {
        const response = await api.post('/promo-codes', payload);
        return response.data;
    },
    update: async (id, payload) => {
        const response = await api.put(`/promo-codes/${id}`, payload);
        return response.data;
    },
    remove: async (id) => {
        const response = await api.delete(`/promo-codes/${id}`);
        return response.data;
    },
};

/**
 * Merchant / restaurant management. Backed by /api/merchant/* on the
 * server. Owner-side calls use ?merchantId= to target a specific
 * merchant (resolveMerchant on the backend allows OWNER + COMPANY_ADMIN
 * with a merchantId from their own company).
 */
export const merchantsAPI = {
    list: async () => {
        const r = await api.get('/merchant/admin/list');
        return r.data;
    },
    create: async (payload) => {
        const r = await api.post('/merchant/admin/create', payload);
        return r.data;
    },
    linkUser: async (merchantId, body) => {
        const r = await api.post(`/merchant/admin/${merchantId}/link-user`, body);
        return r.data;
    },
    getProfile: async (merchantId) => {
        const r = await api.get('/merchant/profile', { params: { merchantId } });
        return r.data;
    },
    updateProfile: async (merchantId, body) => {
        const r = await api.put('/merchant/profile', body, { params: { merchantId } });
        return r.data;
    },
    toggleOpen: async (merchantId) => {
        const r = await api.post('/merchant/toggle-open', {}, { params: { merchantId } });
        return r.data;
    },
    getMenu: async (merchantId) => {
        const r = await api.get('/merchant/menu', { params: { merchantId } });
        return r.data;
    },
    createCategory: async (merchantId, body) => {
        const r = await api.post('/merchant/menu/categories', body, { params: { merchantId } });
        return r.data;
    },
    updateCategory: async (merchantId, categoryId, body) => {
        const r = await api.put(`/merchant/menu/categories/${categoryId}`, body, { params: { merchantId } });
        return r.data;
    },
    deleteCategory: async (merchantId, categoryId) => {
        const r = await api.delete(`/merchant/menu/categories/${categoryId}`, { params: { merchantId } });
        return r.data;
    },
    createItem: async (merchantId, body) => {
        const r = await api.post('/merchant/menu/items', body, { params: { merchantId } });
        return r.data;
    },
    updateItem: async (merchantId, itemId, body) => {
        const r = await api.put(`/merchant/menu/items/${itemId}`, body, { params: { merchantId } });
        return r.data;
    },
    deleteItem: async (merchantId, itemId) => {
        const r = await api.delete(`/merchant/menu/items/${itemId}`, { params: { merchantId } });
        return r.data;
    },
    listOrders: async (merchantId, params = {}) => {
        const r = await api.get('/merchant/orders', { params: { merchantId, ...params } });
        return r.data;
    },
    getOrder: async (merchantId, orderId) => {
        const r = await api.get(`/merchant/orders/${orderId}`, { params: { merchantId } });
        return r.data;
    },
    getStats: async (merchantId) => {
        const r = await api.get('/merchant/stats', { params: { merchantId } });
        return r.data;
    },
};

// Subscription / paywall — backed by /api/owner/subscription/*. Used by
// the layout banner (status), the paywall page (plans + pay redirect),
// and the post-Checkout return handler (confirm).
export const subscriptionAPI = {
    getStatus: async () => {
        const r = await api.get('/owner/subscription/status');
        return r.data;
    },
    getPlans: async () => {
        const r = await api.get('/owner/subscription/plans');
        return r.data;
    },
    startCheckout: async (planId, returnUrl) => {
        const r = await api.post('/owner/subscription/pay', { planId, returnUrl });
        return r.data;
    },
    confirm: async (sessionId) => {
        const r = await api.post('/owner/subscription/confirm', { sessionId });
        return r.data;
    },
    getInvoices: async () => {
        const r = await api.get('/owner/subscription/invoices');
        return r.data;
    },
};

export default api;
