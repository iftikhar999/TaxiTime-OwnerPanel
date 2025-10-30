import {
    CheckCircleIcon,
    ExclamationTriangleIcon,
    FunnelIcon,
    MagnifyingGlassIcon,
    MapIcon,
    PencilIcon,
    PlusIcon,
    TrashIcon,
    TruckIcon,
    XCircleIcon
} from '@heroicons/react/24/outline';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import VehicleZoneAssignment from '../components/Fleet/VehicleZoneAssignment';
import {
    Button,
    Card,
    FormInput,
    FormSelect,
    LoadingSpinner,
    Modal,
    StatusBadge
} from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { useVehicleTypes } from '../hooks/useConfiguration';
import { driversAPI, fleetAPI } from '../services/api';

const Fleet = () => {
    const { user, token } = useAuth();
    const [vehicles, setVehicles] = useState([]);
    const [drivers, setDrivers] = useState([]);
    // ✅ REMOVED: Moved to useVehicleTypes hook below
    // const [vehicleTypes, setVehicleTypes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [processing, setProcessing] = useState(false);
    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [selectedVehicle, setSelectedVehicle] = useState(null);
    const [showZoneAssignment, setShowZoneAssignment] = useState(false);
    const [vehicleForZoneAssignment, setVehicleForZoneAssignment] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage] = useState(10);
    const [vehicleForm, setVehicleForm] = useState({
        make: '',
        model: '',
        year: new Date().getFullYear(),
        licensePlate: '',
        color: '',
        vehicleType: 'SEDAN',
        capacity: 4,
        fuelType: 'gasoline',
        transmission: 'automatic',
        status: 'ACTIVE',
        driverId: null,
        inspectionExpiry: '',
        insuranceExpiry: '',
        registrationExpiry: '',
        registrationNumber: '',
        features: []
    });
    const [formErrors, setFormErrors] = useState({});

    // ✅ Get dynamic vehicle types from configuration hook (replaces useState above)
    const { vehicleTypes, loading: vehicleTypesLoading } = useVehicleTypes(user?.companyId, token);

    // Static constants that don't typically change per company
    const FUEL_TYPES = [
        { value: 'gasoline', label: 'Gasoline' },
        { value: 'diesel', label: 'Diesel' },
        { value: 'electric', label: 'Electric' },
        { value: 'hybrid', label: 'Hybrid' }
    ];

    const TRANSMISSION_TYPES = [
        { value: 'manual', label: 'Manual' },
        { value: 'automatic', label: 'Automatic' }
    ];

    const VEHICLE_STATUSES = [
        { value: 'ACTIVE', label: 'Active' },
        { value: 'INACTIVE', label: 'Inactive' },
        { value: 'MAINTENANCE', label: 'Maintenance' }
    ];

    // Vehicle type options from backend enum
    const VEHICLE_TYPE_OPTIONS = [
        { value: 'SEDAN', label: 'Sedan' },
        { value: 'SUV', label: 'SUV' },
        { value: 'HATCHBACK', label: 'Hatchback' },
        { value: 'VAN', label: 'Van' },
        { value: 'LUXURY', label: 'Luxury' },
        { value: 'ELECTRIC', label: 'Electric' }
    ];

    useEffect(() => {
        loadInitialData();
    }, []);

    const loadInitialData = async () => {
        try {
            setLoading(true);
            // ✅ Vehicle types now loaded via useVehicleTypes hook, no need to fetch here
            const [vehiclesData, driversData] = await Promise.all([
                fleetAPI.getVehicles().catch(() => ({ vehicles: [] })),
                driversAPI.getDrivers().catch(() => ({ drivers: [] }))
            ]);

            setVehicles(vehiclesData?.vehicles || []);
            setDrivers(driversData?.drivers || []);
            // ✅ REMOVED: setVehicleTypes - now comes from hook
        } catch (error) {
            toast.error('Failed to load fleet data');
            console.error('Load fleet data error:', error);
        } finally {
            setLoading(false);
        }
    };

    // Helper function to get vehicle type icon
    const getVehicleTypeIcon = (vehicleType) => {
        const type = vehicleTypes.find(vt => vt.code === vehicleType || vt.name === vehicleType);
        if (type?.icon) {
            return `${process.env.REACT_APP_API_URL?.replace('/api', '') || 'http://localhost:3000'}${type.icon}`;
        }
        return null;
    };

    const handleAddVehicle = async (e) => {
        e.preventDefault();
        setProcessing(true);
        setFormErrors({});

        try {
            await fleetAPI.createVehicle(vehicleForm);
            toast.success('Vehicle added successfully');
            setShowAddModal(false);
            resetForm();
            loadInitialData();
        } catch (error) {
            if (error.response?.data?.errors) {
                setFormErrors(error.response.data.errors);
            }
            toast.error(error.response?.data?.message || 'Failed to add vehicle');
        } finally {
            setProcessing(false);
        }
    };

    const handleEditVehicle = async (e) => {
        e.preventDefault();
        setProcessing(true);
        setFormErrors({});

        try {
            await fleetAPI.updateVehicle(selectedVehicle.id, vehicleForm);
            toast.success('Vehicle updated successfully');
            setShowEditModal(false);
            resetForm();
            loadInitialData();
        } catch (error) {
            if (error.response?.data?.errors) {
                setFormErrors(error.response.data.errors);
            }
            toast.error(error.response?.data?.message || 'Failed to update vehicle');
        } finally {
            setProcessing(false);
        }
    };

    const handleDeleteVehicle = async (vehicleId) => {
        if (!window.confirm('Are you sure you want to delete this vehicle?')) return;

        try {
            await fleetAPI.deleteVehicle(vehicleId);
            toast.success('Vehicle deleted successfully');
            loadInitialData();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to delete vehicle');
        }
    };

    const handleManageZones = (vehicle) => {
        setVehicleForZoneAssignment(vehicle);
        setShowZoneAssignment(true);
    };

    const handleZonesUpdated = async () => {
        // Reload vehicles to get updated zone counts
        await loadInitialData();
    };

    const resetForm = () => {
        setVehicleForm({
            make: '',
            model: '',
            year: new Date().getFullYear(),
            licensePlate: '',
            color: '',
            vehicleType: 'SEDAN',
            capacity: 4,
            fuelType: 'gasoline',
            transmission: 'automatic',
            status: 'ACTIVE',
            driverId: null,
            inspectionExpiry: '',
            insuranceExpiry: '',
            registrationExpiry: '',
            registrationNumber: '',
            features: []
        });
        setSelectedVehicle(null);
        setFormErrors({});
    };

    const openEditModal = (vehicle) => {
        setSelectedVehicle(vehicle);
        setVehicleForm({
            make: vehicle.make || '',
            model: vehicle.model || '',
            year: vehicle.year || new Date().getFullYear(),
            licensePlate: vehicle.licensePlate || '',
            color: vehicle.color || '',
            vehicleType: vehicle.vehicleType || 'SEDAN',
            capacity: vehicle.capacity || 4,
            fuelType: vehicle.fuelType || 'gasoline',
            transmission: vehicle.transmission || 'automatic',
            status: vehicle.status || 'ACTIVE',
            driverId: vehicle.driverId || null,
            inspectionExpiry: vehicle.inspectionExpiry ? vehicle.inspectionExpiry.split('T')[0] : '',
            insuranceExpiry: vehicle.insuranceExpiry ? vehicle.insuranceExpiry.split('T')[0] : '',
            registrationExpiry: vehicle.registrationExpiry ? vehicle.registrationExpiry.split('T')[0] : '',
            registrationNumber: vehicle.registrationNumber || '',
            features: vehicle.features || []
        });
        setShowEditModal(true);
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'ACTIVE': return 'success';
            case 'INACTIVE': return 'secondary';
            case 'MAINTENANCE': return 'danger';
            default: return 'secondary';
        }
    };

    const getStatusIcon = (status) => {
        switch (status) {
            case 'ACTIVE': return <CheckCircleIcon className="w-4 h-4" />;
            case 'INACTIVE': return <XCircleIcon className="w-4 h-4" />;
            case 'MAINTENANCE': return <ExclamationTriangleIcon className="w-4 h-4" />;
            default: return <XCircleIcon className="w-4 h-4" />;
        }
    };

    // Filter vehicles
    const filteredVehicles = vehicles.filter(vehicle => {
        const matchesSearch = !searchTerm ||
            vehicle.make?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            vehicle.model?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            vehicle.licensePlate?.toLowerCase().includes(searchTerm.toLowerCase());

        const matchesStatus = statusFilter === 'all' || vehicle.status === statusFilter;

        return matchesSearch && matchesStatus;
    });

    // Pagination
    const totalPages = Math.ceil(filteredVehicles.length / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const paginatedVehicles = filteredVehicles.slice(startIndex, endIndex);

    // Calculate statistics
    const stats = {
        total: vehicles.length,
        active: vehicles.filter(v => v.status === 'ACTIVE').length,
        inService: vehicles.filter(v => v.isAvailable).length,
        maintenance: vehicles.filter(v => v.status === 'MAINTENANCE').length
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Fleet Management</h1>
                    <p className="text-gray-600">Manage your company vehicles and fleet operations</p>
                </div>
                <Button
                    onClick={() => setShowAddModal(true)}
                    variant="primary"
                    icon={<PlusIcon className="w-5 h-5" />}
                >
                    Add Vehicle
                </Button>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <Card>
                    <div className="flex items-center">
                        <TruckIcon className="w-8 h-8 text-blue-600" />
                        <div className="ml-4">
                            <p className="text-sm font-medium text-gray-600">Total Vehicles</p>
                            <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
                        </div>
                    </div>
                </Card>
                <Card>
                    <div className="flex items-center">
                        <CheckCircleIcon className="w-8 h-8 text-green-600" />
                        <div className="ml-4">
                            <p className="text-sm font-medium text-gray-600">Active</p>
                            <p className="text-2xl font-bold text-gray-900">{stats.active}</p>
                        </div>
                    </div>
                </Card>
                <Card>
                    <div className="flex items-center">
                        <ExclamationTriangleIcon className="w-8 h-8 text-yellow-600" />
                        <div className="ml-4">
                            <p className="text-sm font-medium text-gray-600">Available</p>
                            <p className="text-2xl font-bold text-gray-900">{stats.inService}</p>
                        </div>
                    </div>
                </Card>
                <Card>
                    <div className="flex items-center">
                        <XCircleIcon className="w-8 h-8 text-red-600" />
                        <div className="ml-4">
                            <p className="text-sm font-medium text-gray-600">Maintenance</p>
                            <p className="text-2xl font-bold text-gray-900">{stats.maintenance}</p>
                        </div>
                    </div>
                </Card>
            </div>

            {/* Search and Filters */}
            <Card>
                <div className="flex flex-col sm:flex-row space-y-4 sm:space-y-0 sm:space-x-4">
                    <div className="flex-1">
                        <FormInput
                            placeholder="Search vehicles..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            icon={<MagnifyingGlassIcon className="w-5 h-5" />}
                        />
                    </div>
                    <div className="flex items-center space-x-2">
                        <FunnelIcon className="w-5 h-5 text-gray-400" />
                        <FormSelect
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                        >
                            <option value="all">All Status</option>
                            {VEHICLE_STATUSES.map(status => (
                                <option key={status.value} value={status.value}>{status.label}</option>
                            ))}
                        </FormSelect>
                    </div>
                </div>
            </Card>

            {/* Vehicles List */}
            <Card>
                {loading ? (
                    <div className="p-8 text-center">
                        <LoadingSpinner size="large" />
                        <p className="mt-4 text-gray-600">Loading vehicles...</p>
                    </div>
                ) : filteredVehicles.length === 0 ? (
                    <div className="p-8 text-center">
                        <TruckIcon className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                        <p className="text-gray-600">No vehicles found</p>
                        {searchTerm && (
                            <p className="text-sm text-gray-500 mt-2">
                                Try adjusting your search or filters
                            </p>
                        )}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Vehicle
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        License Plate
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Type
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Fuel/Trans
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Status
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Driver
                                    </th>
                                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {paginatedVehicles.map((vehicle) => {
                                                    const vehicleIcon = getVehicleTypeIcon(vehicle.vehicleType);
                                                    return (
                                    <tr key={vehicle.id} className="hover:bg-gray-50">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center">
                                                {vehicleIcon ? (
                                                    <div className="w-10 h-10 mr-4 flex items-center justify-center bg-gray-100 rounded-lg p-2">
                                                        <img 
                                                            src={vehicleIcon} 
                                                            alt={vehicle.vehicleType}
                                                            className="w-full h-full object-contain"
                                                            onError={(e) => {
                                                                e.target.style.display = 'none';
                                                                e.target.parentElement.innerHTML = '<svg class="w-full h-full text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>';
                                                            }}
                                                        />
                                                    </div>
                                                ) : (
                                                    <TruckIcon className="w-10 h-10 text-gray-400 mr-4" />
                                                )}
                                                <div>
                                                    <div className="text-sm font-medium text-gray-900">
                                                        {vehicle.make} {vehicle.model}
                                                    </div>
                                                    <div className="text-sm text-gray-500">
                                                        {vehicle.year} • {vehicle.color} • {vehicle.capacity} seats
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-sm text-gray-900">
                                            <div className="font-mono">{vehicle.licensePlate}</div>
                                            {vehicle.registrationNumber && (
                                                <div className="text-xs text-gray-500">Reg: {vehicle.registrationNumber}</div>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-sm text-gray-900 capitalize">
                                            {vehicle.vehicleType?.toLowerCase()}
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="text-sm text-gray-900 capitalize">
                                                {vehicle.fuelType || 'N/A'}
                                            </div>
                                            <div className="text-xs text-gray-500 capitalize">
                                                {vehicle.transmission || 'N/A'}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <StatusBadge
                                                variant={getStatusColor(vehicle.status)}
                                                icon={getStatusIcon(vehicle.status)}
                                            >
                                                {vehicle.status?.toLowerCase().replace('_', ' ')}
                                            </StatusBadge>
                                        </td>
                                        <td className="px-6 py-4 text-sm text-gray-900">
                                            {vehicle.driver ? vehicle.driver.name : 'Unassigned'}
                                        </td>
                                        <td className="px-6 py-4 text-right text-sm font-medium">
                                            <div className="flex justify-end space-x-3">
                                                <button
                                                    onClick={() => handleManageZones(vehicle)}
                                                    className="text-purple-600 hover:text-purple-900 transition-colors"
                                                    title="Manage Zones"
                                                >
                                                    <MapIcon className="w-5 h-5" />
                                                </button>
                                                <button
                                                    onClick={() => openEditModal(vehicle)}
                                                    className="text-blue-600 hover:text-blue-900 transition-colors"
                                                    title="Edit Vehicle"
                                                >
                                                    <PencilIcon className="w-5 h-5" />
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteVehicle(vehicle.id)}
                                                    className="text-red-600 hover:text-red-900 transition-colors"
                                                    title="Delete Vehicle"
                                                >
                                                    <TrashIcon className="w-5 h-5" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Pagination */}
                {filteredVehicles.length > itemsPerPage && (
                    <div className="flex items-center justify-between border-t border-gray-200 bg-white px-4 py-3 sm:px-6">
                        <div className="flex flex-1 justify-between sm:hidden">
                            <Button
                                onClick={() => setCurrentPage(page => Math.max(1, page - 1))}
                                disabled={currentPage === 1}
                                variant="secondary"
                            >
                                Previous
                            </Button>
                            <Button
                                onClick={() => setCurrentPage(page => Math.min(totalPages, page + 1))}
                                disabled={currentPage === totalPages}
                                variant="secondary"
                            >
                                Next
                            </Button>
                        </div>
                        <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                            <div>
                                <p className="text-sm text-gray-700">
                                    Showing <span className="font-medium">{startIndex + 1}</span> to{' '}
                                    <span className="font-medium">{Math.min(endIndex, filteredVehicles.length)}</span> of{' '}
                                    <span className="font-medium">{filteredVehicles.length}</span> results
                                </p>
                            </div>
                            <div>
                                <nav className="isolate inline-flex -space-x-px rounded-md shadow-sm" aria-label="Pagination">
                                    <button
                                        onClick={() => setCurrentPage(page => Math.max(1, page - 1))}
                                        disabled={currentPage === 1}
                                        className="relative inline-flex items-center rounded-l-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                                    >
                                        <span className="sr-only">Previous</span>
                                        <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                                            <path fillRule="evenodd" d="M12.79 5.23a.75.75 0 01-.02 1.06L8.832 10l3.938 3.71a.75.75 0 11-1.04 1.08l-4.5-4.25a.75.75 0 010-1.08l4.5-4.25a.75.75 0 011.06.02z" clipRule="evenodd" />
                                        </svg>
                                    </button>
                                    {[...Array(totalPages)].map((_, idx) => (
                                        <button
                                            key={idx + 1}
                                            onClick={() => setCurrentPage(idx + 1)}
                                            className={`relative inline-flex items-center px-4 py-2 text-sm font-semibold ${currentPage === idx + 1
                                                    ? 'z-10 bg-blue-600 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600'
                                                    : 'text-gray-900 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0'
                                                }`}
                                        >
                                            {idx + 1}
                                        </button>
                                    ))}
                                    <button
                                        onClick={() => setCurrentPage(page => Math.min(totalPages, page + 1))}
                                        disabled={currentPage === totalPages}
                                        className="relative inline-flex items-center rounded-r-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50"
                                    >
                                        <span className="sr-only">Next</span>
                                        <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                                            <path fillRule="evenodd" d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z" clipRule="evenodd" />
                                        </svg>
                                    </button>
                                </nav>
                            </div>
                        </div>
                    </div>
                )}
            </Card>

            {/* Add Vehicle Modal */}
            <Modal
                isOpen={showAddModal}
                onClose={() => {
                    setShowAddModal(false);
                    resetForm();
                }}
                title="Add New Vehicle"
                size="large"
            >
                <form onSubmit={handleAddVehicle} className="space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                        <FormInput
                            label="Make"
                            required
                            value={vehicleForm.make}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, make: e.target.value })}
                            error={formErrors.make}
                            placeholder="e.g., Toyota"
                        />
                        <FormInput
                            label="Model"
                            required
                            value={vehicleForm.model}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, model: e.target.value })}
                            error={formErrors.model}
                            placeholder="e.g., Camry"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <FormInput
                            label="Year"
                            type="number"
                            required
                            value={vehicleForm.year}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, year: parseInt(e.target.value) })}
                            error={formErrors.year}
                            min="2000"
                            max="2030"
                        />
                        <FormInput
                            label="Color"
                            required
                            value={vehicleForm.color}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, color: e.target.value })}
                            error={formErrors.color}
                            placeholder="e.g., Silver"
                        />
                    </div>

                    <FormInput
                        label="License Plate"
                        required
                        value={vehicleForm.licensePlate}
                        onChange={(e) => setVehicleForm({ ...vehicleForm, licensePlate: e.target.value.toUpperCase() })}
                        error={formErrors.licensePlate}
                        placeholder="e.g., ABC-123"
                    />

                    <div className="grid grid-cols-2 gap-4">
                        <FormSelect
                            label="Vehicle Type"
                            required
                            value={vehicleForm.vehicleType}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, vehicleType: e.target.value })}
                            error={formErrors.vehicleType}
                        >
                            {VEHICLE_TYPE_OPTIONS.map(type => (
                                <option key={type.value} value={type.value}>{type.label}</option>
                            ))}
                        </FormSelect>
                        <FormInput
                            label="Capacity"
                            type="number"
                            required
                            value={vehicleForm.capacity}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, capacity: parseInt(e.target.value) })}
                            error={formErrors.capacity}
                            min="2"
                            max="8"
                        />
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                        <FormSelect
                            label="Fuel Type"
                            value={vehicleForm.fuelType}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, fuelType: e.target.value })}
                            error={formErrors.fuelType}
                        >
                            {FUEL_TYPES.map(fuel => (
                                <option key={fuel.value} value={fuel.value}>{fuel.label}</option>
                            ))}
                        </FormSelect>
                        <FormSelect
                            label="Transmission"
                            value={vehicleForm.transmission}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, transmission: e.target.value })}
                            error={formErrors.transmission}
                        >
                            {TRANSMISSION_TYPES.map(trans => (
                                <option key={trans.value} value={trans.value}>{trans.label}</option>
                            ))}
                        </FormSelect>
                        <FormSelect
                            label="Status"
                            value={vehicleForm.status}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, status: e.target.value })}
                            error={formErrors.status}
                        >
                            {VEHICLE_STATUSES.map(status => (
                                <option key={status.value} value={status.value}>{status.label}</option>
                            ))}
                        </FormSelect>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                        <FormInput
                            label="Registration Number"
                            value={vehicleForm.registrationNumber}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, registrationNumber: e.target.value })}
                            error={formErrors.registrationNumber}
                            placeholder="REG123456"
                        />
                        <FormInput
                            label="Registration Expiry"
                            type="date"
                            value={vehicleForm.registrationExpiry}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, registrationExpiry: e.target.value })}
                            error={formErrors.registrationExpiry}
                        />
                        <FormInput
                            label="Insurance Expiry"
                            type="date"
                            value={vehicleForm.insuranceExpiry}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, insuranceExpiry: e.target.value })}
                            error={formErrors.insuranceExpiry}
                        />
                    </div>

                    <FormInput
                        label="Inspection Expiry"
                        type="date"
                        value={vehicleForm.inspectionExpiry}
                        onChange={(e) => setVehicleForm({ ...vehicleForm, inspectionExpiry: e.target.value })}
                        error={formErrors.inspectionExpiry}
                    />

                    <FormSelect
                        label="Assign Driver"
                        value={vehicleForm.driverId || ''}
                        onChange={(e) => setVehicleForm({ ...vehicleForm, driverId: e.target.value || null })}
                        error={formErrors.driverId}
                    >
                        <option value="">Unassigned</option>
                        {drivers.filter(driver => driver.isActive).map(driver => (
                            <option key={driver.userId} value={driver.userId}>
                                {driver.name}
                            </option>
                        ))}
                    </FormSelect>

                    <div className="flex justify-end space-x-3 pt-6 border-t">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => {
                                setShowAddModal(false);
                                resetForm();
                            }}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            variant="primary"
                            loading={processing}
                        >
                            Add Vehicle
                        </Button>
                    </div>
                </form>
            </Modal>

            {/* Edit Vehicle Modal */}
            <Modal
                isOpen={showEditModal}
                onClose={() => {
                    setShowEditModal(false);
                    resetForm();
                }}
                title="Edit Vehicle"
                size="large"
            >
                <form onSubmit={handleEditVehicle} className="space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                        <FormInput
                            label="Make"
                            required
                            value={vehicleForm.make}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, make: e.target.value })}
                            error={formErrors.make}
                            placeholder="e.g., Toyota"
                        />
                        <FormInput
                            label="Model"
                            required
                            value={vehicleForm.model}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, model: e.target.value })}
                            error={formErrors.model}
                            placeholder="e.g., Camry"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <FormInput
                            label="Year"
                            type="number"
                            required
                            value={vehicleForm.year}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, year: parseInt(e.target.value) })}
                            error={formErrors.year}
                            min="2000"
                            max="2030"
                        />
                        <FormInput
                            label="Color"
                            required
                            value={vehicleForm.color}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, color: e.target.value })}
                            error={formErrors.color}
                            placeholder="e.g., Silver"
                        />
                    </div>

                    <FormInput
                        label="License Plate"
                        required
                        value={vehicleForm.licensePlate}
                        onChange={(e) => setVehicleForm({ ...vehicleForm, licensePlate: e.target.value.toUpperCase() })}
                        error={formErrors.licensePlate}
                        placeholder="e.g., ABC-123"
                    />

                    <div className="grid grid-cols-2 gap-4">
                        <FormSelect
                            label="Vehicle Type"
                            required
                            value={vehicleForm.vehicleType}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, vehicleType: e.target.value })}
                            error={formErrors.vehicleType}
                        >
                            {VEHICLE_TYPE_OPTIONS.map(type => (
                                <option key={type.value} value={type.value}>{type.label}</option>
                            ))}
                        </FormSelect>
                        <FormInput
                            label="Capacity"
                            type="number"
                            required
                            value={vehicleForm.capacity}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, capacity: parseInt(e.target.value) })}
                            error={formErrors.capacity}
                            min="2"
                            max="8"
                        />
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                        <FormSelect
                            label="Fuel Type"
                            value={vehicleForm.fuelType}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, fuelType: e.target.value })}
                            error={formErrors.fuelType}
                        >
                            {FUEL_TYPES.map(fuel => (
                                <option key={fuel.value} value={fuel.value}>{fuel.label}</option>
                            ))}
                        </FormSelect>
                        <FormSelect
                            label="Transmission"
                            value={vehicleForm.transmission}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, transmission: e.target.value })}
                            error={formErrors.transmission}
                        >
                            {TRANSMISSION_TYPES.map(trans => (
                                <option key={trans.value} value={trans.value}>{trans.label}</option>
                            ))}
                        </FormSelect>
                        <FormSelect
                            label="Status"
                            value={vehicleForm.status}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, status: e.target.value })}
                            error={formErrors.status}
                        >
                            {VEHICLE_STATUSES.map(status => (
                                <option key={status.value} value={status.value}>{status.label}</option>
                            ))}
                        </FormSelect>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                        <FormInput
                            label="Registration Number"
                            value={vehicleForm.registrationNumber}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, registrationNumber: e.target.value })}
                            error={formErrors.registrationNumber}
                            placeholder="REG123456"
                        />
                        <FormInput
                            label="Registration Expiry"
                            type="date"
                            value={vehicleForm.registrationExpiry}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, registrationExpiry: e.target.value })}
                            error={formErrors.registrationExpiry}
                        />
                        <FormInput
                            label="Insurance Expiry"
                            type="date"
                            value={vehicleForm.insuranceExpiry}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, insuranceExpiry: e.target.value })}
                            error={formErrors.insuranceExpiry}
                        />
                    </div>

                    <FormInput
                        label="Inspection Expiry"
                        type="date"
                        value={vehicleForm.inspectionExpiry}
                        onChange={(e) => setVehicleForm({ ...vehicleForm, inspectionExpiry: e.target.value })}
                        error={formErrors.inspectionExpiry}
                    />

                    <FormSelect
                        label="Assign Driver"
                        value={vehicleForm.driverId || ''}
                        onChange={(e) => setVehicleForm({ ...vehicleForm, driverId: e.target.value || null })}
                        error={formErrors.driverId}
                    >
                        <option value="">Unassigned</option>
                        {drivers.filter(driver => driver.isActive).map(driver => (
                            <option key={driver.userId} value={driver.userId}>
                                {driver.name}
                            </option>
                        ))}
                    </FormSelect>

                    <div className="flex justify-end space-x-3 pt-6 border-t">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => {
                                setShowEditModal(false);
                                resetForm();
                            }}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            variant="primary"
                            loading={processing}
                        >
                            Update Vehicle
                        </Button>
                    </div>
                </form>
            </Modal>

            {/* Vehicle Zone Assignment Modal */}
            {showZoneAssignment && vehicleForZoneAssignment && (
                <VehicleZoneAssignment
                    vehicle={vehicleForZoneAssignment}
                    isOpen={showZoneAssignment}
                    onClose={() => {
                        setShowZoneAssignment(false);
                        setVehicleForZoneAssignment(null);
                    }}
                    onZonesUpdated={handleZonesUpdated}
                />
            )}
        </div>
    );
};

export default Fleet;
