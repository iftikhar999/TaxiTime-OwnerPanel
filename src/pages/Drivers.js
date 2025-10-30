import {
    CheckCircleIcon,
    ClockIcon,
    DocumentTextIcon,
    EnvelopeIcon,
    EyeIcon,
    FunnelIcon,
    MagnifyingGlassIcon,
    PencilIcon,
    PhoneIcon,
    PlusIcon,
    StarIcon,
    TrashIcon,
    UserIcon,
    XCircleIcon
} from '@heroicons/react/24/outline';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { driversAPI } from '../services/api';

const Drivers = () => {
    const [drivers, setDrivers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [showDetailsModal, setShowDetailsModal] = useState(false);
    const [selectedDriver, setSelectedDriver] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [driverForm, setDriverForm] = useState({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        licenseNumber: '',
        licenseExpiry: '',
        address: '',
        city: '',
        emergencyContact: '',
        emergencyPhone: '',
        password: '',
        status: 'ACTIVE',
        role: 'DRIVER' // Add role field with default value
    });

    useEffect(() => {
        loadDrivers();
    }, []);

    const loadDrivers = async () => {
        try {
            setLoading(true);
            const response = await driversAPI.getDrivers();
            // Backend returns { drivers, pagination }
            setDrivers(response.drivers || []);
        } catch (error) {
            toast.error('Failed to load drivers');
            console.error('Load drivers error:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleAddDriver = async (e) => {
        e.preventDefault();
        try {
            // Transform and prepare data for backend
            let submitData = { ...driverForm };

            // Handle name splitting if using single name field
            if (driverForm.name && !driverForm.firstName) {
                const nameParts = driverForm.name.trim().split(' ');
                submitData.firstName = nameParts[0];
                submitData.lastName = nameParts.slice(1).join(' ') || nameParts[0];
                delete submitData.name;
            }

            // Ensure status is uppercase for backend
            if (submitData.status) {
                submitData.status = submitData.status.toUpperCase();
            }

            // If no password provided, let backend use default
            if (!submitData.password || submitData.password.trim() === '') {
                delete submitData.password;
            }

            await driversAPI.createDriver(submitData);
            toast.success('Driver added successfully');
            setShowAddModal(false);
            resetForm();
            loadDrivers();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to add driver');
        }
    };

    const handleEditDriver = async (e) => {
        e.preventDefault();
        try {
            // Transform and prepare data for backend
            let submitData = { ...driverForm };

            // Handle name splitting if using single name field
            if (driverForm.name && !driverForm.firstName) {
                const nameParts = driverForm.name.trim().split(' ');
                submitData.firstName = nameParts[0];
                submitData.lastName = nameParts.slice(1).join(' ') || nameParts[0];
                delete submitData.name;
            }

            // Ensure status is uppercase for backend
            if (submitData.status) {
                submitData.status = submitData.status.toUpperCase();
            }

            // Remove password if empty (don't update password)
            if (!submitData.password || submitData.password.trim() === '') {
                delete submitData.password;
            }

            await driversAPI.updateDriver(selectedDriver.id, submitData);
            toast.success('Driver updated successfully');
            setShowEditModal(false);
            resetForm();
            loadDrivers();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update driver');
        }
    };

    const handleDeleteDriver = async (driverId) => {
        if (!window.confirm('Are you sure you want to deactivate this driver? They will no longer be able to access the system.')) return;

        try {
            await driversAPI.deleteDriver(driverId);
            toast.success('Driver deactivated successfully');
            loadDrivers();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to deactivate driver');
        }
    };

    const handleStatusChange = async (driverId, newStatus) => {
        try {
            await driversAPI.updateDriverStatus(driverId, newStatus);
            toast.success('Driver status updated');
            loadDrivers();
        } catch (error) {
            toast.error('Failed to update driver status');
        }
    };

    const resetForm = () => {
        setDriverForm({
            firstName: '',
            lastName: '',
            email: '',
            phone: '',
            licenseNumber: '',
            licenseExpiry: '',
            address: '',
            city: '',
            emergencyContact: '',
            emergencyPhone: '',
            password: '',
            status: 'ACTIVE'
        });
        setSelectedDriver(null);
    };

    const openEditModal = (driver) => {
        setSelectedDriver(driver);

        // Properly extract data from backend response structure
        // Backend sends: { firstName, lastName, email, phone, address, city, status, ... }
        const firstName = driver.firstName || '';
        const lastName = driver.lastName || '';

        setDriverForm({
            firstName: firstName,
            lastName: lastName,
            email: driver.email || '',
            phone: driver.phone || '',
            licenseNumber: driver.licenseNumber || '',
            licenseExpiry: driver.licenseExpiry ? driver.licenseExpiry.split('T')[0] : '',
            address: driver.address || '',
            city: driver.city || '',
            emergencyContact: driver.emergencyContact || '',
            emergencyPhone: driver.emergencyPhone || '',
            password: '', // Never populate password on edit
            status: (driver.status || 'active').toUpperCase(),
            role: driver.role || 'DRIVER' // Add role field
        });
        setShowEditModal(true);
    };

    const openDetailsModal = (driver) => {
        setSelectedDriver(driver);
        setShowDetailsModal(true);
    };

    const getStatusColor = (status) => {
        const statusLower = (status || '').toLowerCase();
        switch (statusLower) {
            case 'active': return 'text-green-600 bg-green-100';
            case 'inactive': return 'text-gray-600 bg-gray-100';
            case 'suspended': return 'text-red-600 bg-red-100';
            case 'pending': return 'text-yellow-600 bg-yellow-100';
            case 'terminated': return 'text-red-800 bg-red-200';
            default: return 'text-gray-600 bg-gray-100';
        }
    };

    const getStatusIcon = (status) => {
        const statusLower = (status || '').toLowerCase();
        switch (statusLower) {
            case 'active': return <CheckCircleIcon className="w-4 h-4" />;
            case 'inactive': return <XCircleIcon className="w-4 h-4" />;
            case 'suspended': return <XCircleIcon className="w-4 h-4" />;
            case 'pending': return <ClockIcon className="w-4 h-4" />;
            case 'terminated': return <XCircleIcon className="w-4 h-4" />;
            default: return <ClockIcon className="w-4 h-4" />;
        }
    };

    const filteredDrivers = drivers.filter(driver => {
        const matchesSearch = driver.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            driver.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
            driver.phone.includes(searchTerm);
        const matchesStatus = statusFilter === 'all' || (driver.status || '').toLowerCase() === statusFilter.toLowerCase();
        return matchesSearch && matchesStatus;
    });

    const stats = {
        total: drivers.length,
        active: drivers.filter(d => (d.status || '').toLowerCase() === 'active').length,
        pending: drivers.filter(d => (d.status || '').toLowerCase() === 'pending').length,
        suspended: drivers.filter(d => (d.status || '').toLowerCase() === 'suspended').length
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Driver Management</h1>
                    <p className="text-gray-600">Manage your company drivers and their profiles</p>
                </div>
                <button
                    onClick={() => setShowAddModal(true)}
                    className="btn-primary flex items-center space-x-2"
                >
                    <PlusIcon className="w-5 h-5" />
                    <span>Add Driver</span>
                </button>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="card p-6">
                    <div className="flex items-center">
                        <UserIcon className="w-8 h-8 text-blue-600" />
                        <div className="ml-4">
                            <p className="text-sm font-medium text-gray-600">Total Drivers</p>
                            <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
                        </div>
                    </div>
                </div>
                <div className="card p-6">
                    <div className="flex items-center">
                        <CheckCircleIcon className="w-8 h-8 text-green-600" />
                        <div className="ml-4">
                            <p className="text-sm font-medium text-gray-600">Active</p>
                            <p className="text-2xl font-bold text-gray-900">{stats.active}</p>
                        </div>
                    </div>
                </div>
                <div className="card p-6">
                    <div className="flex items-center">
                        <ClockIcon className="w-8 h-8 text-yellow-600" />
                        <div className="ml-4">
                            <p className="text-sm font-medium text-gray-600">Pending</p>
                            <p className="text-2xl font-bold text-gray-900">{stats.pending}</p>
                        </div>
                    </div>
                </div>
                <div className="card p-6">
                    <div className="flex items-center">
                        <XCircleIcon className="w-8 h-8 text-red-600" />
                        <div className="ml-4">
                            <p className="text-sm font-medium text-gray-600">Suspended</p>
                            <p className="text-2xl font-bold text-gray-900">{stats.suspended}</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Filters and Search */}
            <div className="card p-6">
                <div className="flex flex-col sm:flex-row space-y-4 sm:space-y-0 sm:space-x-4">
                    <div className="flex-1">
                        <div className="relative">
                            <MagnifyingGlassIcon className="w-5 h-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Search drivers..."
                                className="input pl-10"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                    </div>
                    <div className="flex items-center space-x-2">
                        <FunnelIcon className="w-5 h-5 text-gray-400" />
                        <select
                            className="input"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                        >
                            <option value="all">All Status</option>
                            <option value="active">Active</option>
                            <option value="pending">Pending</option>
                            <option value="inactive">Inactive</option>
                            <option value="suspended">Suspended</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Drivers List */}
            <div className="card">
                {loading ? (
                    <div className="p-8 text-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                        <p className="mt-4 text-gray-600">Loading drivers...</p>
                    </div>
                ) : filteredDrivers.length === 0 ? (
                    <div className="p-8 text-center">
                        <UserIcon className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                        <p className="text-gray-600">No drivers found</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Driver
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Contact
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        License
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Role
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Status
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Rating
                                    </th>
                                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {filteredDrivers.map((driver) => (
                                    <tr key={driver.id} className="hover:bg-gray-50">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center">
                                                <div className="h-10 w-10 flex-shrink-0">
                                                    <div className="h-10 w-10 rounded-full bg-gray-300 flex items-center justify-center">
                                                        <UserIcon className="h-6 w-6 text-gray-600" />
                                                    </div>
                                                </div>
                                                <div className="ml-4">
                                                    <div className="text-sm font-medium text-gray-900">
                                                        {driver.name}
                                                    </div>
                                                    <div className="text-sm text-gray-500">
                                                        {driver.city}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="text-sm text-gray-900 flex items-center">
                                                <EnvelopeIcon className="w-4 h-4 mr-1" />
                                                {driver.email}
                                            </div>
                                            <div className="text-sm text-gray-500 flex items-center">
                                                <PhoneIcon className="w-4 h-4 mr-1" />
                                                {driver.phone}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="text-sm text-gray-900">{driver.licenseNumber}</div>
                                            <div className="text-sm text-gray-500">
                                                Exp: {driver.licenseExpiry ? new Date(driver.licenseExpiry).toLocaleDateString() : 'N/A'}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${driver.role === 'DISPATCHER'
                                                ? 'bg-blue-100 text-blue-800'
                                                : 'bg-green-100 text-green-800'
                                                }`}>
                                                {driver.role === 'DISPATCHER' ? '📡 Dispatcher' : '🚗 Driver'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(driver.status)}`}>
                                                {getStatusIcon(driver.status)}
                                                <span className="ml-1 capitalize">{driver.status}</span>
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center">
                                                <StarIcon className="w-4 h-4 text-yellow-400 fill-current" />
                                                <span className="ml-1 text-sm text-gray-900">
                                                    {driver.rating ? driver.rating.toFixed(1) : 'N/A'}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-right text-sm font-medium">
                                            <div className="flex justify-end space-x-2">
                                                <button
                                                    onClick={() => openDetailsModal(driver)}
                                                    className="text-blue-600 hover:text-blue-900"
                                                >
                                                    <EyeIcon className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => openEditModal(driver)}
                                                    className="text-green-600 hover:text-green-900"
                                                >
                                                    <PencilIcon className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteDriver(driver.id)}
                                                    className="text-red-600 hover:text-red-900"
                                                >
                                                    <TrashIcon className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Add Driver Modal */}
            {showAddModal && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-screen overflow-y-auto">
                        <h2 className="text-lg font-semibold text-gray-900 mb-4">Add New Driver</h2>
                        <form onSubmit={handleAddDriver} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">First Name *</label>
                                    <input
                                        type="text"
                                        className="input"
                                        value={driverForm.firstName}
                                        onChange={(e) => setDriverForm({ ...driverForm, firstName: e.target.value })}
                                        placeholder="John"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Last Name *</label>
                                    <input
                                        type="text"
                                        className="input"
                                        value={driverForm.lastName}
                                        onChange={(e) => setDriverForm({ ...driverForm, lastName: e.target.value })}
                                        placeholder="Doe"
                                        required
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
                                    <input
                                        type="email"
                                        className="input"
                                        value={driverForm.email}
                                        onChange={(e) => setDriverForm({ ...driverForm, email: e.target.value })}
                                        placeholder="driver@example.com"
                                        required
                                    />
                                    <p className="text-xs text-gray-500 mt-1">
                                        Used to login to the driver mobile app
                                    </p>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Phone *</label>
                                    <input
                                        type="tel"
                                        className="input"
                                        value={driverForm.phone}
                                        onChange={(e) => setDriverForm({ ...driverForm, phone: e.target.value })}
                                        placeholder="+1234567890"
                                        required
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Password *</label>
                                <input
                                    type="password"
                                    className="input"
                                    value={driverForm.password}
                                    onChange={(e) => setDriverForm({ ...driverForm, password: e.target.value })}
                                    placeholder="Minimum 6 characters"
                                    required
                                    minLength="6"
                                />
                                <p className="text-xs text-gray-500 mt-1">
                                    Login password for driver mobile app
                                </p>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
                                <textarea
                                    className="input"
                                    rows="2"
                                    value={driverForm.address}
                                    onChange={(e) => setDriverForm({ ...driverForm, address: e.target.value })}
                                    placeholder="123 Main Street"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">City</label>
                                    <input
                                        type="text"
                                        className="input"
                                        value={driverForm.city}
                                        onChange={(e) => setDriverForm({ ...driverForm, city: e.target.value })}
                                        placeholder="Los Angeles"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">License Number *</label>
                                    <input
                                        type="text"
                                        className="input"
                                        value={driverForm.licenseNumber}
                                        onChange={(e) => setDriverForm({ ...driverForm, licenseNumber: e.target.value })}
                                        placeholder="DL123456789"
                                        required
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">License Expiry *</label>
                                    <input
                                        type="date"
                                        className="input"
                                        value={driverForm.licenseExpiry}
                                        onChange={(e) => setDriverForm({ ...driverForm, licenseExpiry: e.target.value })}
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">User Type *</label>
                                    <select
                                        className="input"
                                        value={driverForm.role}
                                        onChange={(e) => setDriverForm({ ...driverForm, role: e.target.value })}
                                        required
                                    >
                                        <option value="DRIVER">Driver</option>
                                        <option value="DISPATCHER">Dispatcher</option>
                                    </select>
                                    <p className="text-xs text-gray-500 mt-1">
                                        Driver: Mobile app access | Dispatcher: Dispatch portal access
                                    </p>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                                    <select
                                        className="input"
                                        value={driverForm.status}
                                        onChange={(e) => setDriverForm({ ...driverForm, status: e.target.value })}
                                    >
                                        <option value="PENDING">Pending</option>
                                        <option value="ACTIVE">Active</option>
                                        <option value="INACTIVE">Inactive</option>
                                        <option value="SUSPENDED">Suspended</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Emergency Contact</label>
                                    <input
                                        type="text"
                                        className="input"
                                        value={driverForm.emergencyContact}
                                        onChange={(e) => setDriverForm({ ...driverForm, emergencyContact: e.target.value })}
                                        placeholder="Jane Doe"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Emergency Phone</label>
                                    <input
                                        type="tel"
                                        className="input"
                                        value={driverForm.emergencyPhone}
                                        onChange={(e) => setDriverForm({ ...driverForm, emergencyPhone: e.target.value })}
                                        placeholder="+1234567890"
                                    />
                                </div>
                            </div>
                            <div className="flex justify-end space-x-3 pt-4">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowAddModal(false);
                                        resetForm();
                                    }}
                                    className="btn-secondary"
                                >
                                    Cancel
                                </button>
                                <button type="submit" className="btn-primary">
                                    Add Driver
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Driver Modal */}
            {showEditModal && selectedDriver && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-screen overflow-y-auto">
                        <h2 className="text-lg font-semibold text-gray-900 mb-4">Edit Driver</h2>
                        <form onSubmit={handleEditDriver} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">First Name</label>
                                    <input
                                        type="text"
                                        className="input"
                                        value={driverForm.firstName}
                                        onChange={(e) => setDriverForm({ ...driverForm, firstName: e.target.value })}
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Last Name</label>
                                    <input
                                        type="text"
                                        className="input"
                                        value={driverForm.lastName}
                                        onChange={(e) => setDriverForm({ ...driverForm, lastName: e.target.value })}
                                        required
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                                    <input
                                        type="email"
                                        className="input"
                                        value={driverForm.email}
                                        onChange={(e) => setDriverForm({ ...driverForm, email: e.target.value })}
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
                                    <input
                                        type="tel"
                                        className="input"
                                        value={driverForm.phone}
                                        onChange={(e) => setDriverForm({ ...driverForm, phone: e.target.value })}
                                        required
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">New Password (Optional)</label>
                                <input
                                    type="password"
                                    className="input"
                                    value={driverForm.password}
                                    onChange={(e) => setDriverForm({ ...driverForm, password: e.target.value })}
                                    placeholder="Leave blank to keep current"
                                    minLength="6"
                                />
                                <p className="text-xs text-gray-500 mt-1">
                                    Change login password for driver mobile app
                                </p>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
                                <textarea
                                    className="input"
                                    rows="2"
                                    value={driverForm.address}
                                    onChange={(e) => setDriverForm({ ...driverForm, address: e.target.value })}
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">City</label>
                                    <input
                                        type="text"
                                        className="input"
                                        value={driverForm.city}
                                        onChange={(e) => setDriverForm({ ...driverForm, city: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">License Number</label>
                                    <input
                                        type="text"
                                        className="input"
                                        value={driverForm.licenseNumber}
                                        onChange={(e) => setDriverForm({ ...driverForm, licenseNumber: e.target.value })}
                                        required
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">License Expiry</label>
                                    <input
                                        type="date"
                                        className="input"
                                        value={driverForm.licenseExpiry}
                                        onChange={(e) => setDriverForm({ ...driverForm, licenseExpiry: e.target.value })}
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">User Type *</label>
                                    <select
                                        className="input"
                                        value={driverForm.role}
                                        onChange={(e) => setDriverForm({ ...driverForm, role: e.target.value })}
                                        required
                                    >
                                        <option value="DRIVER">Driver</option>
                                        <option value="DISPATCHER">Dispatcher</option>
                                    </select>
                                    <p className="text-xs text-gray-500 mt-1">
                                        Driver: Mobile app | Dispatcher: Dispatch portal
                                    </p>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                                    <select
                                        className="input"
                                        value={driverForm.status}
                                        onChange={(e) => setDriverForm({ ...driverForm, status: e.target.value })}
                                    >
                                        <option value="PENDING">Pending</option>
                                        <option value="ACTIVE">Active</option>
                                        <option value="INACTIVE">Inactive</option>
                                        <option value="SUSPENDED">Suspended</option>
                                    </select>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Emergency Contact</label>
                                    <input
                                        type="text"
                                        className="input"
                                        value={driverForm.emergencyContact}
                                        onChange={(e) => setDriverForm({ ...driverForm, emergencyContact: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Emergency Phone</label>
                                    <input
                                        type="tel"
                                        className="input"
                                        value={driverForm.emergencyPhone}
                                        onChange={(e) => setDriverForm({ ...driverForm, emergencyPhone: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="flex justify-end space-x-3 pt-4">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowEditModal(false);
                                        resetForm();
                                    }}
                                    className="btn-secondary"
                                >
                                    Cancel
                                </button>
                                <button type="submit" className="btn-primary">
                                    Update Driver
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Driver Details Modal */}
            {showDetailsModal && selectedDriver && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-screen overflow-y-auto">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-lg font-semibold text-gray-900">Driver Details</h2>
                            <button
                                onClick={() => setShowDetailsModal(false)}
                                className="text-gray-400 hover:text-gray-600"
                            >
                                <XCircleIcon className="w-6 h-6" />
                            </button>
                        </div>
                        <div className="space-y-6">
                            <div className="flex items-center space-x-4">
                                <div className="h-16 w-16 rounded-full bg-gray-300 flex items-center justify-center">
                                    <UserIcon className="h-10 w-10 text-gray-600" />
                                </div>
                                <div>
                                    <h3 className="text-xl font-semibold text-gray-900">{selectedDriver.name}</h3>
                                    <div className="flex items-center space-x-2 mt-1">
                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(selectedDriver.status)}`}>
                                            {getStatusIcon(selectedDriver.status)}
                                            <span className="ml-1 capitalize">{selectedDriver.status}</span>
                                        </span>
                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${selectedDriver.role === 'DISPATCHER'
                                                ? 'bg-blue-100 text-blue-800'
                                                : 'bg-green-100 text-green-800'
                                            }`}>
                                            {selectedDriver.role === 'DISPATCHER' ? '📡 Dispatcher' : '🚗 Driver'}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-6">
                                <div>
                                    <h4 className="text-sm font-medium text-gray-500 mb-2">Contact Information</h4>
                                    <div className="space-y-2">
                                        <div className="flex items-center text-sm">
                                            <EnvelopeIcon className="w-4 h-4 text-gray-400 mr-2" />
                                            {selectedDriver.email}
                                        </div>
                                        <div className="flex items-center text-sm">
                                            <PhoneIcon className="w-4 h-4 text-gray-400 mr-2" />
                                            {selectedDriver.phone}
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <h4 className="text-sm font-medium text-gray-500 mb-2">License Information</h4>
                                    <div className="space-y-2">
                                        <div className="flex items-center text-sm">
                                            <DocumentTextIcon className="w-4 h-4 text-gray-400 mr-2" />
                                            {selectedDriver.licenseNumber}
                                        </div>
                                        <div className="text-sm text-gray-600">
                                            Expires: {selectedDriver.licenseExpiry ? new Date(selectedDriver.licenseExpiry).toLocaleDateString() : 'N/A'}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div>
                                <h4 className="text-sm font-medium text-gray-500 mb-2">Address</h4>
                                <p className="text-sm text-gray-900">{selectedDriver.address}</p>
                                <p className="text-sm text-gray-600">{selectedDriver.city}</p>
                            </div>

                            {(selectedDriver.emergencyContact || selectedDriver.emergencyPhone) && (
                                <div>
                                    <h4 className="text-sm font-medium text-gray-500 mb-2">Emergency Contact</h4>
                                    <div className="space-y-1">
                                        {selectedDriver.emergencyContact && (
                                            <p className="text-sm text-gray-900">{selectedDriver.emergencyContact}</p>
                                        )}
                                        {selectedDriver.emergencyPhone && (
                                            <p className="text-sm text-gray-600">{selectedDriver.emergencyPhone}</p>
                                        )}
                                    </div>
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-6">
                                <div>
                                    <h4 className="text-sm font-medium text-gray-500 mb-2">Rating</h4>
                                    <div className="flex items-center">
                                        <StarIcon className="w-5 h-5 text-yellow-400 fill-current" />
                                        <span className="ml-1 text-lg font-semibold">
                                            {selectedDriver.rating ? selectedDriver.rating.toFixed(1) : 'N/A'}
                                        </span>
                                    </div>
                                </div>

                                <div>
                                    <h4 className="text-sm font-medium text-gray-500 mb-2">Join Date</h4>
                                    <p className="text-sm text-gray-900">
                                        {selectedDriver.createdAt ? new Date(selectedDriver.createdAt).toLocaleDateString() : 'N/A'}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Drivers;