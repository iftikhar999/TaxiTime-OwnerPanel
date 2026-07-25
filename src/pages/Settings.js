import React, { useState, useEffect } from 'react';
import {
    UserIcon,
    KeyIcon,
    CogIcon,
    BellIcon,
    ShieldCheckIcon
} from '@heroicons/react/24/outline';
import { Card, Button, LoadingSpinner, FormInput } from '../components/ui';
import { authAPI, settingsAPI } from '../services/api';
import toast from 'react-hot-toast';

const Settings = () => {
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('profile');
    
    // Profile Settings — personal-account only. The `company` sub-object
    // used to live here too but it duplicated every field already in the
    // Company Profile page; removed to keep one source of truth.
    const [profileForm, setProfileForm] = useState({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        avatar: '',
    });
    
    // Password Settings
    const [passwordForm, setPasswordForm] = useState({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
    });
    
    // Dispatch Settings
    const [dispatchSettings, setDispatchSettings] = useState({
        autoAcceptRadius: 5,
        maxWaitTime: 10,
        priceMultiplier: 1.0,
        enableSurgePrice: false,
        enableAutoDispatch: true,
        autoDispatchRadiusKm: 5.0,
        maxDispatchRadiusKm: 10.0,
        // Seconds a driver has to accept an offer before it's auto-unassigned
        // and requeued. Backed by `companies.autoAssignTimeoutSeconds`.
        autoAssignTimeoutSeconds: 30,
        requireDriverPhoto: true,
        enableCashPayments: true
    });
    
    // Notification Settings
    const [notificationSettings, setNotificationSettings] = useState({
        emailNotifications: true,
        smsNotifications: true,
        pushNotifications: true,
        rideUpdates: true,
        paymentAlerts: true,
        systemAlerts: true
    });
    
    const [savingProfile, setSavingProfile] = useState(false);
    const [savingPassword, setSavingPassword] = useState(false);
    const [savingDispatch, setSavingDispatch] = useState(false);
    const [savingNotifications, setSavingNotifications] = useState(false);

    useEffect(() => {
        loadSettings();
    }, []);

    const loadSettings = async () => {
        try {
            setLoading(true);
            
            // Load profile
            const profileResponse = await authAPI.getProfile().catch(() => ({ user: {} }));
            const user = profileResponse.user || {};
            
            setProfileForm({
                firstName: user.firstName || '',
                lastName: user.lastName || '',
                email: user.email || '',
                phone: user.phone || '',
                avatar: user.avatar || '',
            });
            
            // Load dispatch settings
            const operationalResponse = await settingsAPI.getOperationalSettings().catch(() => ({}));
            const operationalSettings = operationalResponse?.settings || operationalResponse || {};
            
            // Load auto-dispatch settings
            const autoDispatchResponse = await settingsAPI.getAutoDispatchSettings().catch(() => ({}));
            const autoDispatchSettings = autoDispatchResponse?.data || {};
            
            setDispatchSettings(prevSettings => ({
                ...prevSettings,
                ...operationalSettings,
                autoDispatchRadiusKm: autoDispatchSettings.radiusKm || 5.0,
                maxDispatchRadiusKm: autoDispatchSettings.maxRadiusKm || 10.0,
                enableAutoDispatch: autoDispatchSettings.enabled !== false, // Default to true
                // Prefer the operational column; the API returns it under the same name.
                autoAssignTimeoutSeconds:
                    operationalSettings.autoAssignTimeoutSeconds ??
                    prevSettings.autoAssignTimeoutSeconds,
            }));

            // Load notification settings
            const notificationResponse = await settingsAPI.getNotificationSettings().catch(() => ({}));
            const notificationData = notificationResponse?.settings || notificationResponse || {};
            setNotificationSettings(prevSettings => ({
                ...prevSettings,
                ...notificationData
            }));
            
        } catch (error) {
            console.error('Settings load error:', error);
            toast.error('Failed to load settings');
        } finally {
            setLoading(false);
        }
    };

    const handleProfileSubmit = async (event) => {
        event.preventDefault();
        try {
            setSavingProfile(true);
            await authAPI.updateProfile(profileForm);
            toast.success('Profile updated successfully');
        } catch (error) {
            console.error('Profile update error:', error);
            toast.error(error.response?.data?.message || 'Failed to update profile');
        } finally {
            setSavingProfile(false);
        }
    };

    const handlePasswordSubmit = async (event) => {
        event.preventDefault();
        if (!passwordForm.newPassword || passwordForm.newPassword !== passwordForm.confirmPassword) {
            toast.error('New passwords do not match');
            return;
        }

        try {
            setSavingPassword(true);
            await authAPI.changePassword(passwordForm.currentPassword, passwordForm.newPassword);
            toast.success('Password updated successfully');
            setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
        } catch (error) {
            console.error('Password change error:', error);
            toast.error(error.response?.data?.message || 'Failed to change password');
        } finally {
            setSavingPassword(false);
        }
    };

    const handleDispatchSubmit = async (event) => {
        event.preventDefault();
        try {
            setSavingDispatch(true);
            
            // Save operational settings
            await settingsAPI.updateOperationalSettings(dispatchSettings);
            
            // Save auto-dispatch settings separately
            await settingsAPI.updateAutoDispatchSettings({
                enabled: dispatchSettings.enableAutoDispatch,
                radiusKm: dispatchSettings.autoDispatchRadiusKm,
                maxRadiusKm: dispatchSettings.maxDispatchRadiusKm
            });
            
            toast.success('Dispatch settings updated successfully');
        } catch (error) {
            console.error('Dispatch settings error:', error);
            toast.error(error.response?.data?.error || 'Failed to update dispatch settings');
        } finally {
            setSavingDispatch(false);
        }
    };

    const handleNotificationSubmit = async (event) => {
        event.preventDefault();
        try {
            setSavingNotifications(true);
            await settingsAPI.updateNotificationSettings(notificationSettings);
            toast.success('Notification settings updated successfully');
        } catch (error) {
            console.error('Notification settings error:', error);
            toast.error('Failed to update notification settings');
        } finally {
            setSavingNotifications(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <LoadingSpinner size="large" />
                <p className="ml-4 text-gray-600">Loading settings...</p>
            </div>
        );
    }

    const tabs = [
        // Tab renamed: this is now the user's personal account, not the
        // company. Company-wide settings live in the Company Profile
        // page (see the pointer card on the profile tab).
        { id: 'profile', name: 'My Profile', icon: UserIcon },
        { id: 'security', name: 'Security', icon: ShieldCheckIcon },
        { id: 'dispatch', name: 'Dispatch Settings', icon: CogIcon },
        { id: 'notifications', name: 'Notifications', icon: BellIcon }
    ];

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
                <p className="text-gray-600">Manage your account and business preferences</p>
            </div>

            {/* Tab Navigation */}
            <div className="border-b border-gray-200">
                <nav className="-mb-px flex space-x-8">
                    {tabs.map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`py-2 px-1 border-b-2 font-medium text-sm flex items-center space-x-2 ${
                                activeTab === tab.id
                                    ? 'border-blue-500 text-blue-600'
                                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                            }`}
                        >
                            <tab.icon className="w-5 h-5" />
                            <span>{tab.name}</span>
                        </button>
                    ))}
                </nav>
            </div>

            {/* Profile & Company Tab */}
            {activeTab === 'profile' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Personal Information */}
                    <Card>
                        <div className="flex items-center space-x-2 mb-4">
                            <UserIcon className="w-5 h-5 text-blue-600" />
                            <h2 className="text-lg font-semibold text-gray-900">Personal Information</h2>
                        </div>
                        <form onSubmit={handleProfileSubmit} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <FormInput
                                    label="First Name"
                                    value={profileForm.firstName}
                                    onChange={(e) => setProfileForm(prev => ({ ...prev, firstName: e.target.value }))}
                                    required
                                />
                                <FormInput
                                    label="Last Name"
                                    value={profileForm.lastName}
                                    onChange={(e) => setProfileForm(prev => ({ ...prev, lastName: e.target.value }))}
                                    required
                                />
                            </div>
                            <FormInput
                                label="Email"
                                type="email"
                                value={profileForm.email}
                                onChange={(e) => setProfileForm(prev => ({ ...prev, email: e.target.value }))}
                                required
                            />
                            <FormInput
                                label="Phone"
                                type="tel"
                                value={profileForm.phone}
                                onChange={(e) => setProfileForm(prev => ({ ...prev, phone: e.target.value }))}
                                required
                            />
                            <Button
                                type="submit"
                                variant="primary"
                                loading={savingProfile}
                                className="w-full"
                            >
                                Update Profile
                            </Button>
                        </form>
                    </Card>

                </div>
            )}

            {/* Security Tab */}
            {activeTab === 'security' && (
                <Card>
                    <div className="flex items-center space-x-2 mb-4">
                        <KeyIcon className="w-5 h-5 text-blue-600" />
                        <h2 className="text-lg font-semibold text-gray-900">Change Password</h2>
                    </div>
                    <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-md">
                        <FormInput
                            label="Current Password"
                            type="password"
                            value={passwordForm.currentPassword}
                            onChange={(e) => setPasswordForm(prev => ({ ...prev, currentPassword: e.target.value }))}
                            required
                        />
                        <FormInput
                            label="New Password"
                            type="password"
                            value={passwordForm.newPassword}
                            onChange={(e) => setPasswordForm(prev => ({ ...prev, newPassword: e.target.value }))}
                            required
                        />
                        <FormInput
                            label="Confirm New Password"
                            type="password"
                            value={passwordForm.confirmPassword}
                            onChange={(e) => setPasswordForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
                            required
                        />
                        <Button
                            type="submit"
                            variant="primary"
                            loading={savingPassword}
                            className="w-full"
                        >
                            Update Password
                        </Button>
                    </form>
                </Card>
            )}

            {/* Dispatch Settings Tab */}
            {activeTab === 'dispatch' && (
                <Card>
                    <div className="flex items-center space-x-2 mb-4">
                        <CogIcon className="w-5 h-5 text-blue-600" />
                        <h2 className="text-lg font-semibold text-gray-900">Dispatch Configuration</h2>
                    </div>
                    <form onSubmit={handleDispatchSubmit} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <FormInput
                                label="Auto Accept Radius (km)"
                                type="number"
                                value={dispatchSettings.autoAcceptRadius}
                                onChange={(e) => setDispatchSettings(prev => ({ 
                                    ...prev, 
                                    autoAcceptRadius: parseFloat(e.target.value) 
                                }))}
                                min="1"
                                max="50"
                            />
                            <FormInput
                                label="Max Wait Time (minutes)"
                                type="number"
                                value={dispatchSettings.maxWaitTime}
                                onChange={(e) => setDispatchSettings(prev => ({ 
                                    ...prev, 
                                    maxWaitTime: parseInt(e.target.value) 
                                }))}
                                min="1"
                                max="60"
                            />
                        </div>
                        
                        {/* Auto-Dispatch Radius Configuration */}
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                            <h3 className="text-sm font-semibold text-blue-900 mb-3">Auto-Dispatch Settings</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <FormInput
                                        label="Auto-Dispatch Radius (km)"
                                        type="number"
                                        step="0.5"
                                        value={dispatchSettings.autoDispatchRadiusKm || 5}
                                        onChange={(e) => setDispatchSettings(prev => ({ 
                                            ...prev, 
                                            autoDispatchRadiusKm: parseFloat(e.target.value) 
                                        }))}
                                        min="0.5"
                                        max="50"
                                        helpText="Radius to search for drivers when auto-dispatch is enabled"
                                    />
                                </div>
                                <div>
                                    <FormInput
                                        label="Max Dispatch Radius (km)"
                                        type="number"
                                        step="1"
                                        value={dispatchSettings.maxDispatchRadiusKm || 10}
                                        onChange={(e) => setDispatchSettings(prev => ({ 
                                            ...prev, 
                                            maxDispatchRadiusKm: parseFloat(e.target.value) 
                                        }))}
                                        min="1"
                                        max="100"
                                        helpText="Maximum radius for driver search (fallback)"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                                <div>
                                    <FormInput
                                        label="Job Offer Timeout (seconds)"
                                        type="number"
                                        step="1"
                                        value={dispatchSettings.autoAssignTimeoutSeconds || 30}
                                        onChange={(e) => setDispatchSettings(prev => ({
                                            ...prev,
                                            autoAssignTimeoutSeconds: parseInt(e.target.value, 10)
                                        }))}
                                        min="5"
                                        max="300"
                                        helpText="How long a driver has to accept a job offer before it's auto-unassigned and requeued (typical: 15–30)"
                                    />
                                </div>
                            </div>
                            <p className="text-xs text-blue-700 mt-2">
                                ℹ️ Auto-dispatch will first try drivers in the same zone (queue-based), then search within this radius for the nearest available driver.
                            </p>
                        </div>
                        
                        <div className="space-y-4">
                            <div className="flex items-center">
                                <input
                                    type="checkbox"
                                    id="enableAutoDispatch"
                                    checked={dispatchSettings.enableAutoDispatch}
                                    onChange={(e) => setDispatchSettings(prev => ({ 
                                        ...prev, 
                                        enableAutoDispatch: e.target.checked 
                                    }))}
                                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                />
                                <label htmlFor="enableAutoDispatch" className="ml-2 text-sm text-gray-700">
                                    Enable Auto Dispatch
                                </label>
                            </div>
                            
                            <div className="flex items-center">
                                <input
                                    type="checkbox"
                                    id="enableSurgePrice"
                                    checked={dispatchSettings.enableSurgePrice}
                                    onChange={(e) => setDispatchSettings(prev => ({ 
                                        ...prev, 
                                        enableSurgePrice: e.target.checked 
                                    }))}
                                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                />
                                <label htmlFor="enableSurgePrice" className="ml-2 text-sm text-gray-700">
                                    Enable Surge Pricing
                                </label>
                            </div>
                            
                            <div className="flex items-center">
                                <input
                                    type="checkbox"
                                    id="requireDriverPhoto"
                                    checked={dispatchSettings.requireDriverPhoto}
                                    onChange={(e) => setDispatchSettings(prev => ({ 
                                        ...prev, 
                                        requireDriverPhoto: e.target.checked 
                                    }))}
                                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                />
                                <label htmlFor="requireDriverPhoto" className="ml-2 text-sm text-gray-700">
                                    Require Driver Photo Verification
                                </label>
                            </div>
                            
                            <div className="flex items-center">
                                <input
                                    type="checkbox"
                                    id="enableCashPayments"
                                    checked={dispatchSettings.enableCashPayments}
                                    onChange={(e) => setDispatchSettings(prev => ({ 
                                        ...prev, 
                                        enableCashPayments: e.target.checked 
                                    }))}
                                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                />
                                <label htmlFor="enableCashPayments" className="ml-2 text-sm text-gray-700">
                                    Accept Cash Payments
                                </label>
                            </div>
                        </div>
                        
                        <Button
                            type="submit"
                            variant="primary"
                            loading={savingDispatch}
                            className="w-full md:w-auto"
                        >
                            Save Dispatch Settings
                        </Button>
                    </form>
                </Card>
            )}

            {/* Notifications Tab */}
            {activeTab === 'notifications' && (
                <Card>
                    <div className="flex items-center space-x-2 mb-4">
                        <BellIcon className="w-5 h-5 text-blue-600" />
                        <h2 className="text-lg font-semibold text-gray-900">Notification Preferences</h2>
                    </div>
                    <form onSubmit={handleNotificationSubmit} className="space-y-6">
                        <div className="space-y-4">
                            <h3 className="text-md font-medium text-gray-900">Communication Channels</h3>
                            
                            <div className="flex items-center">
                                <input
                                    type="checkbox"
                                    id="emailNotifications"
                                    checked={notificationSettings.emailNotifications}
                                    onChange={(e) => setNotificationSettings(prev => ({ 
                                        ...prev, 
                                        emailNotifications: e.target.checked 
                                    }))}
                                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                />
                                <label htmlFor="emailNotifications" className="ml-2 text-sm text-gray-700">
                                    Email Notifications
                                </label>
                            </div>
                            
                            <div className="flex items-center">
                                <input
                                    type="checkbox"
                                    id="smsNotifications"
                                    checked={notificationSettings.smsNotifications}
                                    onChange={(e) => setNotificationSettings(prev => ({ 
                                        ...prev, 
                                        smsNotifications: e.target.checked 
                                    }))}
                                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                />
                                <label htmlFor="smsNotifications" className="ml-2 text-sm text-gray-700">
                                    SMS Notifications
                                </label>
                            </div>
                            
                            <div className="flex items-center">
                                <input
                                    type="checkbox"
                                    id="pushNotifications"
                                    checked={notificationSettings.pushNotifications}
                                    onChange={(e) => setNotificationSettings(prev => ({ 
                                        ...prev, 
                                        pushNotifications: e.target.checked 
                                    }))}
                                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                />
                                <label htmlFor="pushNotifications" className="ml-2 text-sm text-gray-700">
                                    Push Notifications
                                </label>
                            </div>
                        </div>
                        
                        <div className="space-y-4">
                            <h3 className="text-md font-medium text-gray-900">Alert Types</h3>
                            
                            <div className="flex items-center">
                                <input
                                    type="checkbox"
                                    id="rideUpdates"
                                    checked={notificationSettings.rideUpdates}
                                    onChange={(e) => setNotificationSettings(prev => ({ 
                                        ...prev, 
                                        rideUpdates: e.target.checked 
                                    }))}
                                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                />
                                <label htmlFor="rideUpdates" className="ml-2 text-sm text-gray-700">
                                    Ride Updates
                                </label>
                            </div>
                            
                            <div className="flex items-center">
                                <input
                                    type="checkbox"
                                    id="paymentAlerts"
                                    checked={notificationSettings.paymentAlerts}
                                    onChange={(e) => setNotificationSettings(prev => ({ 
                                        ...prev, 
                                        paymentAlerts: e.target.checked 
                                    }))}
                                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                />
                                <label htmlFor="paymentAlerts" className="ml-2 text-sm text-gray-700">
                                    Payment Alerts
                                </label>
                            </div>
                            
                            <div className="flex items-center">
                                <input
                                    type="checkbox"
                                    id="systemAlerts"
                                    checked={notificationSettings.systemAlerts}
                                    onChange={(e) => setNotificationSettings(prev => ({ 
                                        ...prev, 
                                        systemAlerts: e.target.checked 
                                    }))}
                                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                />
                                <label htmlFor="systemAlerts" className="ml-2 text-sm text-gray-700">
                                    System Alerts
                                </label>
                            </div>
                        </div>
                        
                        <Button
                            type="submit"
                            variant="primary"
                            loading={savingNotifications}
                            className="w-full md:w-auto"
                        >
                            Save Notification Settings
                        </Button>
                    </form>
                </Card>
            )}
        </div>
    );
};

export default Settings;