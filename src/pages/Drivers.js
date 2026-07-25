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
import { exportRowsToCsv } from '../utils/csv';
import PaginationBar from '../components/ui/PaginationBar';

const Drivers = () => {
    const [drivers, setDrivers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [showDetailsModal, setShowDetailsModal] = useState(false);
    const [selectedDriver, setSelectedDriver] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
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
        role: 'DRIVER',
        driverType: 'CONTRACTOR',
        commissionPct: 20,
        fixedPayPerRide: '',
        weeklyRent: 0,
        payoutFrequency: 'WEEKLY',
        ownsVehicle: true,
        allowedServiceTypes: ['TAXI'], // 🎯 what service(s) this driver can run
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
            status: 'ACTIVE',
            driverType: 'CONTRACTOR',
            commissionPct: 20,
            fixedPayPerRide: '',
            weeklyRent: 0,
            payoutFrequency: 'WEEKLY',
            ownsVehicle: true,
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
            role: driver.role || 'DRIVER',
            driverType: driver.driverType || 'CONTRACTOR',
            commissionPct: driver.commissionPct ?? 20,
            fixedPayPerRide: driver.fixedPayPerRide ?? '',
            weeklyRent: driver.weeklyRent ?? 0,
            payoutFrequency: driver.payoutFrequency || 'WEEKLY',
            ownsVehicle: driver.ownsVehicle ?? true,
            allowedServiceTypes: Array.isArray(driver.allowedServiceTypes) && driver.allowedServiceTypes.length > 0
              ? driver.allowedServiceTypes
              : ['TAXI'],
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

    const getDriverFullName = (d) => `${d?.firstName || ''} ${d?.lastName || ''}`.trim();

    const filteredDrivers = drivers.filter(driver => {
        const term = (searchTerm || '').toLowerCase();
        const fullName = getDriverFullName(driver).toLowerCase();
        const matchesSearch = fullName.includes(term) ||
            (driver.email || '').toLowerCase().includes(term) ||
            (driver.phone || '').includes(searchTerm || '');
        const matchesStatus = statusFilter === 'all' || (driver.status || '').toLowerCase() === statusFilter.toLowerCase();
        return matchesSearch && matchesStatus;
    });

    // Reset to page 1 when filters change
    useEffect(() => { setPage(1); }, [searchTerm, statusFilter, pageSize]);

    // Client-side pagination slice
    const totalFiltered = filteredDrivers.length;
    const pagedDrivers = filteredDrivers.slice((page - 1) * pageSize, page * pageSize);

    const handleExportCsv = () => {
        if (filteredDrivers.length === 0) { toast.error('No drivers to export'); return; }
        exportRowsToCsv(
            `drivers-${new Date().toISOString().slice(0, 10)}.csv`,
            filteredDrivers,
            [
                { key: 'id', label: 'ID' },
                { key: 'firstName', label: 'First Name' },
                { key: 'lastName', label: 'Last Name' },
                { key: 'email', label: 'Email' },
                { key: 'phone', label: 'Phone' },
                { key: 'licenseNumber', label: 'License #' },
                { label: 'License Expiry', get: (d) => d.licenseExpiry ? new Date(d.licenseExpiry).toISOString().slice(0, 10) : '' },
                { key: 'role', label: 'Role' },
                { key: 'status', label: 'Status' },
                { key: 'city', label: 'City' },
                { key: 'rating', label: 'Rating' },
                { key: 'driverType', label: 'Driver Type' },
                { key: 'commissionPct', label: 'Commission %' },
            ]
        );
    };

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
                <div className="flex items-center gap-2">
                    <button
                        onClick={handleExportCsv}
                        className="px-4 py-2 border border-gray-300 rounded-lg bg-white text-gray-700 hover:bg-gray-50 text-sm"
                    >
                        Export CSV
                    </button>
                    <button
                        onClick={() => setShowAddModal(true)}
                        className="btn-primary flex items-center space-x-2"
                    >
                        <PlusIcon className="w-5 h-5" />
                        <span>Add Driver</span>
                    </button>
                </div>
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
                                {pagedDrivers.map((driver) => (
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
                                                        {getDriverFullName(driver) || '—'}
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
                        <PaginationBar
                            page={page}
                            pageSize={pageSize}
                            totalCount={totalFiltered}
                            onPageChange={setPage}
                            onPageSizeChange={setPageSize}
                        />
                    </div>
                )}
            </div>

            {/* Add Driver Modal */}
            {showAddModal && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto">
                        <div className="sticky top-0 z-10 px-6 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center text-xl">🪪</div>
                            <div className="flex-1">
                                <h2 className="text-lg font-bold">Add new driver</h2>
                                <p className="text-xs text-white/85">Login credentials are emailed once they're saved.</p>
                            </div>
                            <button type="button" onClick={() => setShowAddModal(false)}
                                aria-label="Close"
                                className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center text-white text-xl leading-none">×</button>
                        </div>
                        <form onSubmit={handleAddDriver} className="space-y-5 px-6 py-6">
                            {/* ── 👤 Personal information ── */}
                            <section className="rounded-xl border border-gray-200 bg-gray-50/60 p-5">
                                <header className="flex items-center gap-2 mb-4">
                                    <span className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center text-base">👤</span>
                                    <div>
                                        <h3 className="text-sm font-semibold text-gray-900">Personal information</h3>
                                        <p className="text-xs text-gray-500">Name, contact, and home address.</p>
                                    </div>
                                </header>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">First name *</label>
                                        <input type="text" className="input" value={driverForm.firstName} onChange={(e) => setDriverForm({ ...driverForm, firstName: e.target.value })} placeholder="John" required />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Last name *</label>
                                        <input type="text" className="input" value={driverForm.lastName} onChange={(e) => setDriverForm({ ...driverForm, lastName: e.target.value })} placeholder="Doe" required />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Email *</label>
                                        <input type="email" className="input" value={driverForm.email} onChange={(e) => setDriverForm({ ...driverForm, email: e.target.value })} placeholder="driver@example.com" required />
                                        <p className="text-[11px] text-gray-500 mt-1">Used to log into the driver app.</p>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Phone *</label>
                                        <input type="tel" className="input" value={driverForm.phone} onChange={(e) => setDriverForm({ ...driverForm, phone: e.target.value })} placeholder="+1234567890" required />
                                    </div>
                                    <div className="md:col-span-2 lg:col-span-3">
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Address</label>
                                        <input type="text" className="input" value={driverForm.address} onChange={(e) => setDriverForm({ ...driverForm, address: e.target.value })} placeholder="123 Main Street" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">City</label>
                                        <input type="text" className="input" value={driverForm.city} onChange={(e) => setDriverForm({ ...driverForm, city: e.target.value })} placeholder="Los Angeles" />
                                    </div>
                                </div>
                            </section>

                            {/* ── 🔐 Account & access ── */}
                            <section className="rounded-xl border border-gray-200 bg-gray-50/60 p-5">
                                <header className="flex items-center gap-2 mb-4">
                                    <span className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center text-base">🔐</span>
                                    <div>
                                        <h3 className="text-sm font-semibold text-gray-900">Account &amp; access</h3>
                                        <p className="text-xs text-gray-500">App login + role + onboarding status.</p>
                                    </div>
                                </header>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Password *</label>
                                        <input type="password" className="input" value={driverForm.password} onChange={(e) => setDriverForm({ ...driverForm, password: e.target.value })} placeholder="Minimum 6 characters" required minLength="6" />
                                        <p className="text-[11px] text-gray-500 mt-1">Min 6 chars · driver app login.</p>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">User type *</label>
                                        <select className="input" value={driverForm.role} onChange={(e) => setDriverForm({ ...driverForm, role: e.target.value })} required>
                                            <option value="DRIVER">Driver — mobile app</option>
                                            <option value="DISPATCHER">Dispatcher — web console</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
                                        <select className="input" value={driverForm.status} onChange={(e) => setDriverForm({ ...driverForm, status: e.target.value })}>
                                            <option value="PENDING">Pending</option>
                                            <option value="ACTIVE">Active</option>
                                            <option value="INACTIVE">Inactive</option>
                                            <option value="SUSPENDED">Suspended</option>
                                        </select>
                                    </div>
                                </div>
                            </section>

                            {/* ── 🪪 License & emergency ── */}
                            <section className="rounded-xl border border-gray-200 bg-gray-50/60 p-5">
                                <header className="flex items-center gap-2 mb-4">
                                    <span className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center text-base">🪪</span>
                                    <div>
                                        <h3 className="text-sm font-semibold text-gray-900">License &amp; emergency</h3>
                                        <p className="text-xs text-gray-500">Driving licence and next-of-kin contact.</p>
                                    </div>
                                </header>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">License number *</label>
                                        <input type="text" className="input" value={driverForm.licenseNumber} onChange={(e) => setDriverForm({ ...driverForm, licenseNumber: e.target.value })} placeholder="DL123456789" required />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">License expiry *</label>
                                        <input type="date" className="input" value={driverForm.licenseExpiry} onChange={(e) => setDriverForm({ ...driverForm, licenseExpiry: e.target.value })} required />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Emergency contact</label>
                                        <input type="text" className="input" value={driverForm.emergencyContact} onChange={(e) => setDriverForm({ ...driverForm, emergencyContact: e.target.value })} placeholder="Jane Doe" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Emergency phone</label>
                                        <input type="tel" className="input" value={driverForm.emergencyPhone} onChange={(e) => setDriverForm({ ...driverForm, emergencyPhone: e.target.value })} placeholder="+1234567890" />
                                    </div>
                                </div>
                            </section>

                            {/* ── 🚗 Services this driver is qualified for ── */}
                            <section className="rounded-xl border border-gray-200 bg-gray-50/60 p-5">
                                <header className="flex items-center gap-2 mb-4">
                                    <span className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center text-base">🚗</span>
                                    <div>
                                        <h3 className="text-sm font-semibold text-gray-900">Services this driver runs</h3>
                                        <p className="text-xs text-gray-500">Drives which jobs they receive AND which vehicles they can be assigned to.</p>
                                    </div>
                                </header>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    {[
                                        { key: 'TAXI',     icon: '🚕', label: 'Taxi',     desc: 'Passenger ride bookings' },
                                        { key: 'DELIVERY', icon: '🍔', label: 'Food',     desc: 'Restaurant & grocery orders' },
                                        { key: 'COURIER',  icon: '📦', label: 'Courier',  desc: 'Parcel & multi-stop deliveries' },
                                    ].map(({ key, icon, label, desc }) => {
                                        const checked = (driverForm.allowedServiceTypes || ['TAXI']).includes(key);
                                        return (
                                            <label key={key} className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${checked ? 'bg-indigo-50 border-indigo-400' : 'bg-white border-gray-200 hover:bg-gray-50'}`}>
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={(e) => {
                                                        const current = new Set(driverForm.allowedServiceTypes || ['TAXI']);
                                                        if (e.target.checked) current.add(key); else current.delete(key);
                                                        const next = Array.from(current);
                                                        setDriverForm({ ...driverForm, allowedServiceTypes: next.length > 0 ? next : ['TAXI'] });
                                                    }}
                                                    className="mt-0.5 h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                                                />
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-1.5">
                                                        <span>{icon}</span>
                                                        <span className="text-sm font-semibold text-gray-900">{label}</span>
                                                    </div>
                                                    <p className="text-[11px] text-gray-500 mt-0.5">{desc}</p>
                                                </div>
                                            </label>
                                        );
                                    })}
                                </div>
                            </section>

                            {/* ── 💰 Pay configuration ── */}
                            <section className="rounded-xl border border-gray-200 bg-gray-50/60 p-5">
                                <header className="flex items-center gap-2 mb-4">
                                    <span className="w-8 h-8 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center text-base">💰</span>
                                    <div>
                                        <h3 className="text-sm font-semibold text-gray-900">Pay configuration</h3>
                                        <p className="text-xs text-gray-500">How this driver gets paid by the company.</p>
                                    </div>
                                </header>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Driver type</label>
                                        <select className="input" value={driverForm.driverType} onChange={(e) => setDriverForm({ ...driverForm, driverType: e.target.value, ownsVehicle: e.target.value === 'CONTRACTOR' })}>
                                            <option value="CONTRACTOR">Contractor (own car)</option>
                                            <option value="EMPLOYEE">Employee (company car)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Payout frequency</label>
                                        <select className="input" value={driverForm.payoutFrequency} onChange={(e) => setDriverForm({ ...driverForm, payoutFrequency: e.target.value })}>
                                            <option value="DAILY">Daily</option>
                                            <option value="WEEKLY">Weekly</option>
                                            <option value="BIWEEKLY">Bi-weekly</option>
                                            <option value="MONTHLY">Monthly</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Commission %</label>
                                        <input type="number" className="input" value={driverForm.commissionPct} onChange={(e) => setDriverForm({ ...driverForm, commissionPct: parseFloat(e.target.value) || 0 })} min="0" max="100" step="0.5" />
                                        <p className="text-[11px] text-gray-500 mt-1">% of fare the company keeps.</p>
                                    </div>
                                    {driverForm.driverType === 'EMPLOYEE' && (
                                        <>
                                            <div>
                                                <label className="block text-xs font-medium text-gray-700 mb-1">Fixed pay / ride</label>
                                                <input type="number" className="input" value={driverForm.fixedPayPerRide} onChange={(e) => setDriverForm({ ...driverForm, fixedPayPerRide: e.target.value })} min="0" step="0.50" placeholder="e.g. 5.00" />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-medium text-gray-700 mb-1">Weekly rent</label>
                                                <input type="number" className="input" value={driverForm.weeklyRent} onChange={(e) => setDriverForm({ ...driverForm, weeklyRent: parseFloat(e.target.value) || 0 })} min="0" step="5" placeholder="e.g. 200" />
                                            </div>
                                        </>
                                    )}
                                    <label className="flex items-center gap-2 mt-2 md:col-span-3">
                                        <input
                                            type="checkbox"
                                            id="ownsVehicle"
                                            checked={driverForm.ownsVehicle}
                                            onChange={(e) => setDriverForm({ ...driverForm, ownsVehicle: e.target.checked })}
                                            className="h-4 w-4 text-blue-600 border-gray-300 rounded"
                                        />
                                        <span className="text-sm text-gray-700">Driver owns their vehicle</span>
                                    </label>
                                </div>
                            </section>

                            <div className="flex justify-end space-x-3 pt-2 border-t">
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
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto">
                        <div className="sticky top-0 z-10 px-6 py-4 bg-gradient-to-r from-amber-500 to-orange-500 text-white flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center text-xl">✏️</div>
                            <div className="flex-1">
                                <h2 className="text-lg font-bold">Edit driver</h2>
                                <p className="text-xs text-white/85">{selectedDriver.firstName} {selectedDriver.lastName}</p>
                            </div>
                            <button type="button" onClick={() => setShowEditModal(false)}
                                aria-label="Close"
                                className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center text-white text-xl leading-none">×</button>
                        </div>
                        <form onSubmit={handleEditDriver} className="space-y-5 px-6 py-6">
                            {/* ── 👤 Personal information ── */}
                            <section className="rounded-xl border border-gray-200 bg-gray-50/60 p-5">
                                <header className="flex items-center gap-2 mb-4">
                                    <span className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center text-base">👤</span>
                                    <div>
                                        <h3 className="text-sm font-semibold text-gray-900">Personal information</h3>
                                        <p className="text-xs text-gray-500">Name, contact, and home address.</p>
                                    </div>
                                </header>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">First name *</label>
                                        <input type="text" className="input" value={driverForm.firstName} onChange={(e) => setDriverForm({ ...driverForm, firstName: e.target.value })} required />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Last name *</label>
                                        <input type="text" className="input" value={driverForm.lastName} onChange={(e) => setDriverForm({ ...driverForm, lastName: e.target.value })} required />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Email *</label>
                                        <input type="email" className="input" value={driverForm.email} onChange={(e) => setDriverForm({ ...driverForm, email: e.target.value })} required />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Phone *</label>
                                        <input type="tel" className="input" value={driverForm.phone} onChange={(e) => setDriverForm({ ...driverForm, phone: e.target.value })} required />
                                    </div>
                                    <div className="md:col-span-2 lg:col-span-3">
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Address</label>
                                        <input type="text" className="input" value={driverForm.address} onChange={(e) => setDriverForm({ ...driverForm, address: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">City</label>
                                        <input type="text" className="input" value={driverForm.city} onChange={(e) => setDriverForm({ ...driverForm, city: e.target.value })} />
                                    </div>
                                </div>
                            </section>

                            {/* ── 🔐 Account & access ── */}
                            <section className="rounded-xl border border-gray-200 bg-gray-50/60 p-5">
                                <header className="flex items-center gap-2 mb-4">
                                    <span className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center text-base">🔐</span>
                                    <div>
                                        <h3 className="text-sm font-semibold text-gray-900">Account &amp; access</h3>
                                        <p className="text-xs text-gray-500">Login + role + onboarding status.</p>
                                    </div>
                                </header>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">New password</label>
                                        <input type="password" className="input" value={driverForm.password} onChange={(e) => setDriverForm({ ...driverForm, password: e.target.value })} placeholder="Leave blank to keep current" minLength="6" />
                                        <p className="text-[11px] text-gray-500 mt-1">Optional — only set to rotate the login.</p>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">User type *</label>
                                        <select className="input" value={driverForm.role} onChange={(e) => setDriverForm({ ...driverForm, role: e.target.value })} required>
                                            <option value="DRIVER">Driver — mobile app</option>
                                            <option value="DISPATCHER">Dispatcher — web console</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
                                        <select className="input" value={driverForm.status} onChange={(e) => setDriverForm({ ...driverForm, status: e.target.value })}>
                                            <option value="PENDING">Pending</option>
                                            <option value="ACTIVE">Active</option>
                                            <option value="INACTIVE">Inactive</option>
                                            <option value="SUSPENDED">Suspended</option>
                                        </select>
                                    </div>
                                </div>
                            </section>

                            {/* ── 🪪 License & emergency ── */}
                            <section className="rounded-xl border border-gray-200 bg-gray-50/60 p-5">
                                <header className="flex items-center gap-2 mb-4">
                                    <span className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center text-base">🪪</span>
                                    <div>
                                        <h3 className="text-sm font-semibold text-gray-900">License &amp; emergency</h3>
                                        <p className="text-xs text-gray-500">Driving licence and next-of-kin contact.</p>
                                    </div>
                                </header>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">License number *</label>
                                        <input type="text" className="input" value={driverForm.licenseNumber} onChange={(e) => setDriverForm({ ...driverForm, licenseNumber: e.target.value })} required />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">License expiry *</label>
                                        <input type="date" className="input" value={driverForm.licenseExpiry} onChange={(e) => setDriverForm({ ...driverForm, licenseExpiry: e.target.value })} required />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Emergency contact</label>
                                        <input type="text" className="input" value={driverForm.emergencyContact} onChange={(e) => setDriverForm({ ...driverForm, emergencyContact: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Emergency phone</label>
                                        <input type="tel" className="input" value={driverForm.emergencyPhone} onChange={(e) => setDriverForm({ ...driverForm, emergencyPhone: e.target.value })} />
                                    </div>
                                </div>
                            </section>

                            {/* ── 🚗 Services this driver is qualified for ── */}
                            <section className="rounded-xl border border-gray-200 bg-gray-50/60 p-5">
                                <header className="flex items-center gap-2 mb-4">
                                    <span className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center text-base">🚗</span>
                                    <div>
                                        <h3 className="text-sm font-semibold text-gray-900">Services this driver runs</h3>
                                        <p className="text-xs text-gray-500">Drives which jobs they receive AND which vehicles they can be assigned to.</p>
                                    </div>
                                </header>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    {[
                                        { key: 'TAXI',     icon: '🚕', label: 'Taxi',     desc: 'Passenger ride bookings' },
                                        { key: 'DELIVERY', icon: '🍔', label: 'Food',     desc: 'Restaurant & grocery orders' },
                                        { key: 'COURIER',  icon: '📦', label: 'Courier',  desc: 'Parcel & multi-stop deliveries' },
                                    ].map(({ key, icon, label, desc }) => {
                                        const checked = (driverForm.allowedServiceTypes || ['TAXI']).includes(key);
                                        return (
                                            <label key={key} className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${checked ? 'bg-indigo-50 border-indigo-400' : 'bg-white border-gray-200 hover:bg-gray-50'}`}>
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={(e) => {
                                                        const current = new Set(driverForm.allowedServiceTypes || ['TAXI']);
                                                        if (e.target.checked) current.add(key); else current.delete(key);
                                                        const next = Array.from(current);
                                                        setDriverForm({ ...driverForm, allowedServiceTypes: next.length > 0 ? next : ['TAXI'] });
                                                    }}
                                                    className="mt-0.5 h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                                                />
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-1.5">
                                                        <span>{icon}</span>
                                                        <span className="text-sm font-semibold text-gray-900">{label}</span>
                                                    </div>
                                                    <p className="text-[11px] text-gray-500 mt-0.5">{desc}</p>
                                                </div>
                                            </label>
                                        );
                                    })}
                                </div>
                            </section>

                            {/* ── 💰 Pay configuration ── */}
                            <section className="rounded-xl border border-gray-200 bg-gray-50/60 p-5">
                                <header className="flex items-center gap-2 mb-4">
                                    <span className="w-8 h-8 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center text-base">💰</span>
                                    <div>
                                        <h3 className="text-sm font-semibold text-gray-900">Pay configuration</h3>
                                        <p className="text-xs text-gray-500">How this driver gets paid by the company.</p>
                                    </div>
                                </header>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Driver type</label>
                                        <select className="input" value={driverForm.driverType} onChange={(e) => setDriverForm({ ...driverForm, driverType: e.target.value, ownsVehicle: e.target.value === 'CONTRACTOR' })}>
                                            <option value="CONTRACTOR">Contractor (own car)</option>
                                            <option value="EMPLOYEE">Employee (company car)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Payout frequency</label>
                                        <select className="input" value={driverForm.payoutFrequency} onChange={(e) => setDriverForm({ ...driverForm, payoutFrequency: e.target.value })}>
                                            <option value="DAILY">Daily</option>
                                            <option value="WEEKLY">Weekly</option>
                                            <option value="BIWEEKLY">Bi-weekly</option>
                                            <option value="MONTHLY">Monthly</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 mb-1">Commission %</label>
                                        <input type="number" className="input" value={driverForm.commissionPct} onChange={(e) => setDriverForm({ ...driverForm, commissionPct: parseFloat(e.target.value) || 0 })} min="0" max="100" step="0.5" />
                                        <p className="text-[11px] text-gray-500 mt-1">% of fare the company keeps.</p>
                                    </div>
                                    {driverForm.driverType === 'EMPLOYEE' && (
                                        <>
                                            <div>
                                                <label className="block text-xs font-medium text-gray-700 mb-1">Fixed pay / ride</label>
                                                <input type="number" className="input" value={driverForm.fixedPayPerRide} onChange={(e) => setDriverForm({ ...driverForm, fixedPayPerRide: e.target.value })} min="0" step="0.50" placeholder="e.g. 5.00" />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-medium text-gray-700 mb-1">Weekly rent</label>
                                                <input type="number" className="input" value={driverForm.weeklyRent} onChange={(e) => setDriverForm({ ...driverForm, weeklyRent: parseFloat(e.target.value) || 0 })} min="0" step="5" placeholder="e.g. 200" />
                                            </div>
                                        </>
                                    )}
                                    <label className="flex items-center gap-2 mt-2 md:col-span-3">
                                        <input
                                            type="checkbox"
                                            id="editOwnsVehicle"
                                            checked={driverForm.ownsVehicle}
                                            onChange={(e) => setDriverForm({ ...driverForm, ownsVehicle: e.target.checked })}
                                            className="h-4 w-4 text-blue-600 border-gray-300 rounded"
                                        />
                                        <span className="text-sm text-gray-700">Driver owns their vehicle</span>
                                    </label>
                                </div>
                            </section>

                            <div className="flex justify-end space-x-3 pt-2 border-t">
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
                                    <h3 className="text-xl font-semibold text-gray-900">{getDriverFullName(selectedDriver) || '—'}</h3>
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