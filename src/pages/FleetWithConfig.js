import {
    CheckCircleIcon,
    ExclamationTriangleIcon,
    MagnifyingGlassIcon,
    PencilIcon,
    PlusIcon,
    TrashIcon,
    TruckIcon,
    XCircleIcon
} from '@heroicons/react/24/outline';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
    Button,
    Card,
    FormInput,
    FormSelect,
    FormTextarea,
    LoadingSpinner,
    Modal,
    StatusBadge
} from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { useVehicleTypes } from '../hooks/useConfiguration';
import { driversAPI, fleetAPI } from '../services/api';

const FleetWithConfig = () => {
    const { user, token } = useAuth();
    const [vehicles, setVehicles] = useState([]);
    const [drivers, setDrivers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [processing, setProcessing] = useState(false);
    const [showAddModal, setShowAddModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [selectedVehicle, setSelectedVehicle] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [vehicleForm, setVehicleForm] = useState({
        make: '',
        model: '',
        year: new Date().getFullYear(),
        licensePlate: '',
        color: '',
        vehicleType: 'economy',
        vehicleClass: 'ECONOMY',
        capacity: 4,
        fuelType: 'gasoline',
        transmissionType: 'automatic',
        status: 'AVAILABLE',
        driverId: null,
        inspectionDate: '',
        insuranceExpiryDate: '',
        registrationExpiryDate: '',
        mileage: 0,
        notes: ''
    });
    const [formErrors, setFormErrors] = useState({});

    // Get dynamic vehicle types from configuration
    const { vehicleTypes, loading: vehicleTypesLoading } = useVehicleTypes(user?.companyId, token);

    // Static constants that don't typically change per company (yet)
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
        { value: 'AVAILABLE', label: 'Available' },
        { value: 'BUSY', label: 'Busy' },
        { value: 'MAINTENANCE', label: 'Maintenance' },
        { value: 'OFFLINE', label: 'Offline' }
    ];

    // Convert dynamic vehicle types to form options
    const VEHICLE_TYPE_OPTIONS = vehicleTypes.map(vt => ({
        value: vt.id,
        label: vt.name
    }));

    const VEHICLE_CLASS_OPTIONS = vehicleTypes.map(vt => ({
        value: vt.id,
        label: vt.name,
        capacity: vt.capacity
    }));

    useEffect(() => {
        loadInitialData();
    }, []);

    const loadInitialData = async () => {
        try {
            setLoading(true);
            const [vehiclesData, driversData] = await Promise.all([
                fleetAPI.getVehicles(),
                driversAPI.getDrivers()
            ]);

            if (vehiclesData.success) {
                setVehicles(vehiclesData.data || []);
            }

            if (driversData.success) {
                setDrivers(driversData.data || []);
            }
        } catch (error) {
            console.error('Error loading initial data:', error);
            toast.error('Failed to load data. Please refresh the page.');
        } finally {
            setLoading(false);
        }
    };

    const resetForm = () => {
        setVehicleForm({
            make: '',
            model: '',
            year: new Date().getFullYear(),
            licensePlate: '',
            color: '',
            vehicleType: vehicleTypes.length > 0 ? vehicleTypes[0].id : 'economy',
            vehicleClass: 'ECONOMY',
            capacity: 4,
            fuelType: 'gasoline',
            transmissionType: 'automatic',
            status: 'AVAILABLE',
            driverId: null,
            inspectionDate: '',
            insuranceExpiryDate: '',
            registrationExpiryDate: '',
            mileage: 0,
            notes: ''
        });
        setFormErrors({});
    };

    const validateForm = () => {
        const errors = {};

        if (!vehicleForm.make.trim()) errors.make = 'Make is required';
        if (!vehicleForm.model.trim()) errors.model = 'Model is required';
        if (!vehicleForm.year || vehicleForm.year < 1900 || vehicleForm.year > new Date().getFullYear() + 1)
            errors.year = 'Valid year is required';
        if (!vehicleForm.licensePlate.trim()) errors.licensePlate = 'License plate is required';
        if (!vehicleForm.color.trim()) errors.color = 'Color is required';
        if (!vehicleForm.vehicleType) errors.vehicleType = 'Vehicle type is required';
        if (vehicleForm.capacity < 2 || vehicleForm.capacity > 8)
            errors.capacity = 'Capacity must be between 2 and 8';

        setFormErrors(errors);
        return Object.keys(errors).length === 0;
    };

    const handleAddVehicle = async () => {
        if (!validateForm()) return;

        try {
            setProcessing(true);
            const response = await fleetAPI.createVehicle(vehicleForm);

            if (response.success) {
                toast.success('Vehicle added successfully');
                setShowAddModal(false);
                resetForm();
                loadInitialData();
            } else {
                toast.error(response.message || 'Failed to add vehicle');
            }
        } catch (error) {
            console.error('Error adding vehicle:', error);
            toast.error('Failed to add vehicle. Please try again.');
        } finally {
            setProcessing(false);
        }
    };

    const handleEditVehicle = async () => {
        if (!validateForm() || !selectedVehicle) return;

        try {
            setProcessing(true);
            const response = await fleetAPI.updateVehicle(selectedVehicle.id, vehicleForm);

            if (response.success) {
                toast.success('Vehicle updated successfully');
                setShowEditModal(false);
                setSelectedVehicle(null);
                resetForm();
                loadInitialData();
            } else {
                toast.error(response.message || 'Failed to update vehicle');
            }
        } catch (error) {
            console.error('Error updating vehicle:', error);
            toast.error('Failed to update vehicle. Please try again.');
        } finally {
            setProcessing(false);
        }
    };

    const handleDeleteVehicle = async (vehicleId) => {
        if (!confirm('Are you sure you want to delete this vehicle?')) return;

        try {
            setProcessing(true);
            const response = await fleetAPI.deleteVehicle(vehicleId);

            if (response.success) {
                toast.success('Vehicle deleted successfully');
                loadInitialData();
            } else {
                toast.error(response.message || 'Failed to delete vehicle');
            }
        } catch (error) {
            console.error('Error deleting vehicle:', error);
            toast.error('Failed to delete vehicle. Please try again.');
        } finally {
            setProcessing(false);
        }
    };

    const openEditModal = (vehicle) => {
        setSelectedVehicle(vehicle);
        setVehicleForm({
            make: vehicle.make || '',
            model: vehicle.model || '',
            year: vehicle.year || new Date().getFullYear(),
            licensePlate: vehicle.licensePlate || '',
            color: vehicle.color || '',
            vehicleType: vehicle.vehicleType || (vehicleTypes.length > 0 ? vehicleTypes[0].id : 'economy'),
            vehicleClass: vehicle.vehicleClass || 'ECONOMY',
            capacity: vehicle.capacity || 4,
            fuelType: vehicle.fuelType || 'gasoline',
            transmissionType: vehicle.transmissionType || 'automatic',
            status: vehicle.status || 'AVAILABLE',
            driverId: vehicle.driverId || null,
            inspectionDate: vehicle.inspectionDate ? vehicle.inspectionDate.split('T')[0] : '',
            insuranceExpiryDate: vehicle.insuranceExpiryDate ? vehicle.insuranceExpiryDate.split('T')[0] : '',
            registrationExpiryDate: vehicle.registrationExpiryDate ? vehicle.registrationExpiryDate.split('T')[0] : '',
            mileage: vehicle.mileage || 0,
            notes: vehicle.notes || ''
        });
        setFormErrors({});
        setShowEditModal(true);
    };

    const getStatusIcon = (status) => {
        switch (status?.toLowerCase()) {
            case 'available':
                return <CheckCircleIcon className="h-5 w-5 text-green-500" />;
            case 'busy':
                return <ExclamationTriangleIcon className="h-5 w-5 text-yellow-500" />;
            case 'maintenance':
                return <XCircleIcon className="h-5 w-5 text-red-500" />;
            case 'offline':
                return <XCircleIcon className="h-5 w-5 text-gray-500" />;
            default:
                return <TruckIcon className="h-5 w-5 text-gray-400" />;
        }
    };

    const getStatusColor = (status) => {
        switch (status?.toLowerCase()) {
            case 'available':
                return 'green';
            case 'busy':
                return 'yellow';
            case 'maintenance':
                return 'red';
            case 'offline':
                return 'gray';
            default:
                return 'gray';
        }
    };

    const getVehicleTypeName = (typeId) => {
        const vehicleType = vehicleTypes.find(vt => vt.id === typeId);
        return vehicleType ? vehicleType.name : typeId;
    };

    // Filter vehicles based on search and status
    const filteredVehicles = vehicles.filter(vehicle => {
        const matchesSearch = !searchTerm ||
            vehicle.make?.toLowerCase().include(searchTerm.toLowerCase()) ||
            vehicle.model?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            vehicle.licensePlate?.toLowerCase().includes(searchTerm.toLowerCase());

        const matchesStatus = statusFilter === 'all' || vehicle.status?.toLowerCase() === statusFilter;

        return matchesSearch && matchesStatus;
    });

    if (loading || vehicleTypesLoading) {
        return (
            <div className="flex items-center justify-center h-64">
                <LoadingSpinner size="large" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-semibold text-gray-900">Fleet Management</h1>
                    <p className="text-gray-600">Manage your vehicles and assignments</p>
                </div>
                <Button
                    onClick={() => {
                        resetForm();
                        setShowAddModal(true);
                    }}
                    className="flex items-center space-x-2"
                    disabled={processing}
                >
                    <PlusIcon className="h-5 w-5" />
                    <span>Add Vehicle</span>
                </Button>
            </div>

            {/* Filters */}
            <Card>
                <div className="flex flex-col sm:flex-row gap-4">
                    <div className="flex-1">
                        <div className="relative">
                            <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Search vehicles..."
                                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                    </div>
                    <div className="sm:w-48">
                        <select
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                        >
                            <option value="all">All Status</option>
                            <option value="available">Available</option>
                            <option value="busy">Busy</option>
                            <option value="maintenance">Maintenance</option>
                            <option value="offline">Offline</option>
                        </select>
                    </div>
                </div>
            </Card>

            {/* Fleet Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <Card>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-gray-600">Total Vehicles</p>
                            <p className="text-2xl font-semibold text-gray-900">{vehicles.length}</p>
                        </div>
                        <TruckIcon className="h-8 w-8 text-blue-500" />
                    </div>
                </Card>
                <Card>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-gray-600">Available</p>
                            <p className="text-2xl font-semibold text-green-600">
                                {vehicles.filter(v => v.status?.toLowerCase() === 'available').length}
                            </p>
                        </div>
                        <CheckCircleIcon className="h-8 w-8 text-green-500" />
                    </div>
                </Card>
                <Card>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-gray-600">Busy</p>
                            <p className="text-2xl font-semibold text-yellow-600">
                                {vehicles.filter(v => v.status?.toLowerCase() === 'busy').length}
                            </p>
                        </div>
                        <ExclamationTriangleIcon className="h-8 w-8 text-yellow-500" />
                    </div>
                </Card>
                <Card>
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm font-medium text-gray-600">Maintenance</p>
                            <p className="text-2xl font-semibold text-red-600">
                                {vehicles.filter(v => v.status?.toLowerCase() === 'maintenance').length}
                            </p>
                        </div>
                        <XCircleIcon className="h-8 w-8 text-red-500" />
                    </div>
                </Card>
            </div>

            {/* Vehicles Table */}
            <Card>
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Vehicle
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Type
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Driver
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Status
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {filteredVehicles.length > 0 ? (
                                filteredVehicles.map((vehicle) => (
                                    <tr key={vehicle.id} className="hover:bg-gray-50">
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center">
                                                {getStatusIcon(vehicle.status)}
                                                <div className="ml-4">
                                                    <div className="text-sm font-medium text-gray-900">
                                                        {vehicle.make} {vehicle.model} ({vehicle.year})
                                                    </div>
                                                    <div className="text-sm text-gray-500">
                                                        {vehicle.licensePlate} • {vehicle.color}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="text-sm text-gray-900">
                                                {getVehicleTypeName(vehicle.vehicleType)}
                                            </div>
                                            <div className="text-sm text-gray-500">
                                                Capacity: {vehicle.capacity} passengers
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            {vehicle.driverId ? (
                                                <div className="text-sm text-gray-900">
                                                    {drivers.find(d => d.id === vehicle.driverId)?.name || 'Unknown Driver'}
                                                </div>
                                            ) : (
                                                <span className="text-sm text-gray-500">Unassigned</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <StatusBadge color={getStatusColor(vehicle.status)}>
                                                {vehicle.status}
                                            </StatusBadge>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                            <div className="flex space-x-2">
                                                <button
                                                    onClick={() => openEditModal(vehicle)}
                                                    className="text-blue-600 hover:text-blue-900 p-1 rounded hover:bg-blue-50"
                                                    disabled={processing}
                                                >
                                                    <PencilIcon className="h-4 w-4" />
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteVehicle(vehicle.id)}
                                                    className="text-red-600 hover:text-red-900 p-1 rounded hover:bg-red-50"
                                                    disabled={processing}
                                                >
                                                    <TrashIcon className="h-4 w-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="5" className="px-6 py-12 text-center">
                                        <div className="text-gray-500">
                                            <TruckIcon className="mx-auto h-12 w-12 text-gray-400" />
                                            <h3 className="mt-2 text-sm font-medium text-gray-900">No vehicles found</h3>
                                            <p className="mt-1 text-sm text-gray-500">
                                                {searchTerm || statusFilter !== 'all'
                                                    ? 'Try adjusting your search or filters.'
                                                    : 'Get started by adding your first vehicle.'}
                                            </p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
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
                <div className="space-y-6">
                    <div className="grid grid-cols-3 gap-4">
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
                        <FormInput
                            label="Year"
                            type="number"
                            required
                            value={vehicleForm.year}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, year: parseInt(e.target.value) })}
                            error={formErrors.year}
                            min="1900"
                            max={new Date().getFullYear() + 1}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <FormInput
                            label="License Plate"
                            required
                            value={vehicleForm.licensePlate}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, licensePlate: e.target.value.toUpperCase() })}
                            error={formErrors.licensePlate}
                            placeholder="e.g., ABC-123"
                        />
                        <FormInput
                            label="Color"
                            required
                            value={vehicleForm.color}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, color: e.target.value })}
                            error={formErrors.color}
                            placeholder="e.g., White"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <FormSelect
                            label="Vehicle Type"
                            required
                            value={vehicleForm.vehicleType}
                            onChange={(e) => {
                                const selectedType = vehicleTypes.find(vt => vt.id === e.target.value);
                                setVehicleForm({
                                    ...vehicleForm,
                                    vehicleType: e.target.value,
                                    capacity: selectedType?.capacity || 4
                                });
                            }}
                            error={formErrors.vehicleType}
                            disabled={vehicleTypesLoading}
                        >
                            {vehicleTypesLoading ? (
                                <option>Loading vehicle types...</option>
                            ) : (
                                VEHICLE_TYPE_OPTIONS.map(type => (
                                    <option key={type.value} value={type.value}>{type.label}</option>
                                ))
                            )}
                        </FormSelect>
                        <FormSelect
                            label="Vehicle Class"
                            required
                            value={vehicleForm.vehicleClass}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, vehicleClass: e.target.value })}
                            error={formErrors.vehicleClass}
                            disabled={vehicleTypesLoading}
                        >
                            {vehicleTypesLoading ? (
                                <option>Loading vehicle classes...</option>
                            ) : (
                                VEHICLE_CLASS_OPTIONS.map(cls => (
                                    <option key={cls.value} value={cls.value}>{cls.label}</option>
                                ))
                            )}
                        </FormSelect>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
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
                            value={vehicleForm.transmissionType}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, transmissionType: e.target.value })}
                            error={formErrors.transmissionType}
                        >
                            {TRANSMISSION_TYPES.map(trans => (
                                <option key={trans.value} value={trans.value}>{trans.label}</option>
                            ))}
                        </FormSelect>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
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
                        <FormSelect
                            label="Assign Driver"
                            value={vehicleForm.driverId || ''}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, driverId: e.target.value || null })}
                            error={formErrors.driverId}
                        >
                            <option value="">Unassigned</option>
                            {drivers.filter(driver => driver.isActive).map(driver => (
                                <option key={driver.id} value={driver.id}>
                                    {driver.name} ({driver.licenseNumber})
                                </option>
                            ))}
                        </FormSelect>
                    </div>

                    <FormTextarea
                        label="Notes"
                        value={vehicleForm.notes}
                        onChange={(e) => setVehicleForm({ ...vehicleForm, notes: e.target.value })}
                        error={formErrors.notes}
                        placeholder="Additional notes about this vehicle..."
                        rows={3}
                    />

                    <div className="flex justify-end space-x-3 pt-6 border-t">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => {
                                setShowAddModal(false);
                                resetForm();
                            }}
                            disabled={processing}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            onClick={handleAddVehicle}
                            disabled={processing}
                            loading={processing}
                        >
                            Add Vehicle
                        </Button>
                    </div>
                </div>
            </Modal>

            {/* Edit Vehicle Modal */}
            <Modal
                isOpen={showEditModal}
                onClose={() => {
                    setShowEditModal(false);
                    setSelectedVehicle(null);
                    resetForm();
                }}
                title="Edit Vehicle"
                size="large"
            >
                <div className="space-y-6">
                    <div className="grid grid-cols-3 gap-4">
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
                        <FormInput
                            label="Year"
                            type="number"
                            required
                            value={vehicleForm.year}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, year: parseInt(e.target.value) })}
                            error={formErrors.year}
                            min="1900"
                            max={new Date().getFullYear() + 1}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <FormInput
                            label="License Plate"
                            required
                            value={vehicleForm.licensePlate}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, licensePlate: e.target.value.toUpperCase() })}
                            error={formErrors.licensePlate}
                            placeholder="e.g., ABC-123"
                        />
                        <FormInput
                            label="Color"
                            required
                            value={vehicleForm.color}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, color: e.target.value })}
                            error={formErrors.color}
                            placeholder="e.g., White"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <FormSelect
                            label="Vehicle Type"
                            required
                            value={vehicleForm.vehicleType}
                            onChange={(e) => {
                                const selectedType = vehicleTypes.find(vt => vt.id === e.target.value);
                                setVehicleForm({
                                    ...vehicleForm,
                                    vehicleType: e.target.value,
                                    capacity: selectedType?.capacity || vehicleForm.capacity
                                });
                            }}
                            error={formErrors.vehicleType}
                            disabled={vehicleTypesLoading}
                        >
                            {vehicleTypesLoading ? (
                                <option>Loading vehicle types...</option>
                            ) : (
                                VEHICLE_TYPE_OPTIONS.map(type => (
                                    <option key={type.value} value={type.value}>{type.label}</option>
                                ))
                            )}
                        </FormSelect>
                        <FormSelect
                            label="Vehicle Class"
                            required
                            value={vehicleForm.vehicleClass}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, vehicleClass: e.target.value })}
                            error={formErrors.vehicleClass}
                            disabled={vehicleTypesLoading}
                        >
                            {vehicleTypesLoading ? (
                                <option>Loading vehicle classes...</option>
                            ) : (
                                VEHICLE_CLASS_OPTIONS.map(cls => (
                                    <option key={cls.value} value={cls.value}>{cls.label}</option>
                                ))
                            )}
                        </FormSelect>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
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
                            value={vehicleForm.transmissionType}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, transmissionType: e.target.value })}
                            error={formErrors.transmissionType}
                        >
                            {TRANSMISSION_TYPES.map(trans => (
                                <option key={trans.value} value={trans.value}>{trans.label}</option>
                            ))}
                        </FormSelect>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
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
                        <FormSelect
                            label="Assign Driver"
                            value={vehicleForm.driverId || ''}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, driverId: e.target.value || null })}
                            error={formErrors.driverId}
                        >
                            <option value="">Unassigned</option>
                            {drivers.filter(driver => driver.isActive).map(driver => (
                                <option key={driver.id} value={driver.id}>
                                    {driver.name} ({driver.licenseNumber})
                                </option>
                            ))}
                        </FormSelect>
                    </div>

                    <FormTextarea
                        label="Notes"
                        value={vehicleForm.notes}
                        onChange={(e) => setVehicleForm({ ...vehicleForm, notes: e.target.value })}
                        error={formErrors.notes}
                        placeholder="Additional notes about this vehicle..."
                        rows={3}
                    />

                    <div className="flex justify-end space-x-3 pt-6 border-t">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => {
                                setShowEditModal(false);
                                setSelectedVehicle(null);
                                resetForm();
                            }}
                            disabled={processing}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            onClick={handleEditVehicle}
                            disabled={processing}
                            loading={processing}
                        >
                            Update Vehicle
                        </Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default FleetWithConfig;