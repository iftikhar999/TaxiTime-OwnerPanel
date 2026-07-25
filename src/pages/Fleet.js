import {
    CheckCircleIcon,
    ExclamationTriangleIcon,
    FunnelIcon,
    MagnifyingGlassIcon,
    PencilIcon,
    PlusIcon,
    TrashIcon,
    TruckIcon,
    XCircleIcon
} from '@heroicons/react/24/outline';
import { Fragment, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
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
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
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
        // driverId is the legacy single primary; driverIds is the full
        // shift-share roster. We keep both in lockstep — driverId is
        // always driverIds[0] and the backend treats it as the primary.
        driverId: null,
        driverIds: [],
        inspectionExpiry: '',
        insuranceExpiry: '',
        registrationExpiry: '',
        registrationNumber: '',
        features: [],
        // Service-type flags drive customer-side filtering.
        // /api/public/dispatch/available-vehicles?serviceType=TAXI only
        // returns vehicles with supportsTaxi=true; same for the other
        // two. Default to TAXI-only — owners explicitly opt-in to
        // delivery / courier so a vanilla sedan doesn't accidentally
        // get offered for a parcel run.
        supportsTaxi: true,
        supportsDelivery: false,
        supportsCourier: false,
    });
    const [formErrors, setFormErrors] = useState({});

    // ✅ Get dynamic vehicle types from configuration hook (replaces useState above)
    const { vehicleTypes, loading: vehicleTypesLoading } = useVehicleTypes(user?.companyId, token);

    // Master vehicle types — pulled directly from the super-admin
    // /admin/master-data/vehicleTypes endpoint so we get the canonical
    // `code` + `capacity` for each type. The owner panel's dropdown
    // and the capacity field both read from here, so a sedan saved
    // with capacity=4 in master data lands as a read-only "4" here —
    // owners can't smuggle a sedan with 12 seats into the fleet.
    const [masterVehicleTypes, setMasterVehicleTypes] = useState([]);
    useEffect(() => {
        let cancelled = false;
        fleetAPI.getVehicleTypes()
            .then(res => {
                if (cancelled) return;
                const list = Array.isArray(res?.data) ? res.data : [];
                setMasterVehicleTypes(list.filter(v => v.isActive !== false));
            })
            .catch(() => { /* falls back to empty — dropdown disables */ });
        return () => { cancelled = true; };
    }, []);
    const lookupVehicleType = (code) => {
        const norm = String(code || '').trim().toUpperCase();
        if (!norm) return null;
        return masterVehicleTypes.find(v =>
            String(v.code || '').toUpperCase() === norm ||
            String(v.name || '').toUpperCase() === norm
        ) || null;
    };
    // Capacity is locked to whatever the super-admin set on the
    // matching master vehicle type — owners cannot increase it.
    // This effect keeps `vehicleForm.capacity` in sync whenever the
    // type changes (or master data finishes loading). Force-applies
    // even when the existing value happens to match — the previous
    // "skip if equal" guard was hiding stale data on edits where the
    // form pre-populated from the saved row before master data loaded.
    useEffect(() => {
        if (!vehicleForm.vehicleType) return;
        if (masterVehicleTypes.length === 0) return; // wait for fetch
        const vt = lookupVehicleType(vehicleForm.vehicleType);
        if (!vt) return;
        const cap = parseInt(vt.capacity, 10);
        if (!Number.isFinite(cap) || cap <= 0) return;
        // Sync capacity AND the extended attributes from master data
        // (bag/box/tow/wheelchair). Owners can't override these — they
        // come from the super-admin's vehicle-type definition. Service
        // flags get clamped: if the master type doesn't support a
        // service, the form flag is forced to false so owners can never
        // tick a service the chosen vehicle type can't fulfil.
        setVehicleForm(prev => {
            const next = {
                ...prev,
                capacity: cap,
                bagCapacity: Number.isFinite(Number(vt.bagCapacity)) ? Number(vt.bagCapacity) : (prev.bagCapacity ?? 0),
                boxCapacity: Number.isFinite(Number(vt.boxCapacity)) ? Number(vt.boxCapacity) : (prev.boxCapacity ?? 0),
                hasTow: vt.hasTow === true,
                wheelchairAccessible: vt.wheelchairAccessible === true,
                supportsTaxi:     vt.supportsTaxi    === false ? false : prev.supportsTaxi,
                supportsDelivery: vt.supportsFood    === false ? false : prev.supportsDelivery,
                supportsCourier:  vt.supportsCourier === false ? false : prev.supportsCourier,
            };
            // Skip the state set if nothing actually changed.
            const same =
                prev.capacity === next.capacity &&
                prev.bagCapacity === next.bagCapacity &&
                prev.boxCapacity === next.boxCapacity &&
                prev.hasTow === next.hasTow &&
                prev.wheelchairAccessible === next.wheelchairAccessible &&
                prev.supportsTaxi === next.supportsTaxi &&
                prev.supportsDelivery === next.supportsDelivery &&
                prev.supportsCourier === next.supportsCourier;
            return same ? prev : next;
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [vehicleForm.vehicleType, masterVehicleTypes]);

    // Master vehicle type currently selected in the form — used to
    // disable service-capability checkboxes the chosen type can't
    // fulfil, and to surface its capacity/bag/box attributes in the
    // form.
    const selectedMasterType = lookupVehicleType(vehicleForm.vehicleType);

    // Service-aware driver picker: only surface drivers who are
    // qualified for at least one of the services this vehicle will
    // run. Driver service permissions live in `allowedServiceTypes`
    // on the user's preferences (set on the Drivers page). When the
    // form has no service ticked yet, the constraint is empty so we
    // show every active driver.
    const vehicleServiceSet = (() => {
        const s = new Set();
        if (vehicleForm.supportsTaxi)     s.add('TAXI');
        if (vehicleForm.supportsDelivery) s.add('DELIVERY');
        if (vehicleForm.supportsCourier)  s.add('COURIER');
        return s;
    })();
    const eligibleDrivers = drivers.filter(d => {
        if (!d.isActive) return false;
        if (vehicleServiceSet.size === 0) return true;
        const allowed = Array.isArray(d.allowedServiceTypes) && d.allowedServiceTypes.length > 0
            ? d.allowedServiceTypes
            : ['TAXI'];
        return allowed.some(s => vehicleServiceSet.has(s));
    });
    const eligibleDriverHint = vehicleServiceSet.size === 0
        ? 'Tick a service above to filter drivers by qualification.'
        : `Showing only drivers qualified for ${[...vehicleServiceSet].join(' / ')}.`;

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

    // Vehicles are now binary: ASSIGNED (linked to a driver) or UNASSIGNED.
    // No more "Maintenance" / "Inactive" — those derived states made
    // vehicles silently flip out of service every time a driver ended a
    // shift. The legacy status keys are still understood by the backend
    // for any old saved filter, but new UI only offers the binary set.
    const VEHICLE_STATUSES = [
        { value: 'ASSIGNED', label: 'Assigned' },
        { value: 'UNASSIGNED', label: 'Unassigned' }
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

    // Prefer the customer-facing photo (master_vehicle_types.imageUrl) for
    // the fleet list — it's the same render the passenger app shows. Falls
    // through to the SVG icon when the type has no photo set. Returns a
    // path relative to the API base when the URL is relative, so the
    // browser fetches it on the same origin (avoids cert/protocol issues).
    const getVehicleTypePhoto = (vehicleType) => {
        const norm = String(vehicleType || '').toUpperCase();
        const type = masterVehicleTypes.find(vt =>
            String(vt.code || '').toUpperCase() === norm ||
            String(vt.name || '').toUpperCase() === norm
        );
        if (!type?.imageUrl) return null;
        if (type.imageUrl.startsWith('http')) return type.imageUrl;
        // In production the page and the backend share the host (nginx
        // proxies /shared/ to Express on :3000), so a relative URL works
        // and stays on the same protocol the page was loaded with. In
        // local dev we need the absolute URL to the local backend.
        const apiBase = process.env.REACT_APP_API_URL?.replace('/api', '') || '';
        const onSameHost = !apiBase || (typeof window !== 'undefined' && apiBase.includes(window.location.host));
        return onSameHost ? type.imageUrl : `${apiBase}${type.imageUrl}`;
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

    // Multi-driver toggle helper. Tapping a driver in the picker adds or
    // removes them from the form's driverIds list, and keeps driverId
    // (the legacy primary) in sync with the first entry. Backend treats
    // driverIds[0] as primary.
    const toggleDriverAssignment = (driverId) => {
        setVehicleForm((prev) => {
            const current = Array.isArray(prev.driverIds) ? prev.driverIds : [];
            const next = current.includes(driverId)
                ? current.filter((id) => id !== driverId)
                : [...current, driverId];
            return { ...prev, driverIds: next, driverId: next[0] || null };
        });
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
            driverIds: [],
            inspectionExpiry: '',
            insuranceExpiry: '',
            registrationExpiry: '',
            registrationNumber: '',
            features: [],
            supportsTaxi: true,
            supportsDelivery: false,
            supportsCourier: false,
        });
        setSelectedVehicle(null);
        setFormErrors({});
    };

    const openEditModal = (vehicle) => {
        setSelectedVehicle(vehicle);
        // Pre-populate driverIds from the multi-driver list returned by
        // the backend; fall back to the single legacy driverId so
        // pre-multi-driver records still load.
        const driverIds = Array.isArray(vehicle.driverIds) && vehicle.driverIds.length > 0
            ? [...vehicle.driverIds]
            : (vehicle.driverId ? [vehicle.driverId] : []);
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
            driverId: vehicle.driverId || driverIds[0] || null,
            driverIds,
            inspectionExpiry: vehicle.inspectionExpiry ? vehicle.inspectionExpiry.split('T')[0] : '',
            insuranceExpiry: vehicle.insuranceExpiry ? vehicle.insuranceExpiry.split('T')[0] : '',
            registrationExpiry: vehicle.registrationExpiry ? vehicle.registrationExpiry.split('T')[0] : '',
            registrationNumber: vehicle.registrationNumber || '',
            features: vehicle.features || [],
            // Coalesce missing flags conservatively: assume taxi (legacy
            // default) is on and the others are off when the field is
            // absent on the server payload.
            supportsTaxi: vehicle.supportsTaxi !== false,
            supportsDelivery: vehicle.supportsDelivery === true,
            supportsCourier: vehicle.supportsCourier === true,
        });
        setShowEditModal(true);
    };

    const getStatusColor = (status) => {
        // Legacy keys kept so old data still displays cleanly
        switch (status) {
            case 'ASSIGNED':
            case 'ACTIVE':
                return 'success';
            case 'UNASSIGNED':
            case 'INACTIVE':
                return 'secondary';
            // MAINTENANCE used to mean "in use" via the broken derived
            // path; treat as ASSIGNED instead of red.
            case 'MAINTENANCE':
                return 'success';
            default:
                return 'secondary';
        }
    };

    const getStatusIcon = (status) => {
        switch (status) {
            case 'ASSIGNED':
            case 'ACTIVE':
            case 'MAINTENANCE':
                return <CheckCircleIcon className="w-4 h-4" />;
            case 'UNASSIGNED':
            case 'INACTIVE':
                return <XCircleIcon className="w-4 h-4" />;
            default:
                return <XCircleIcon className="w-4 h-4" />;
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

    // Stats — derived from driver assignment now, not from the deprecated
    // isActive/isAvailable flags. Keeps the keys stable so any consumer
    // that read `inService` or `maintenance` doesn't error; both now mean
    // "assigned".
    const stats = {
        total: vehicles.length,
        active: vehicles.filter(v => v.status === 'ASSIGNED' || v.driverId).length,
        inService: vehicles.filter(v => v.status === 'ASSIGNED' || v.driverId).length,
        maintenance: 0,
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
                                {(() => {
                                    // Render each vehicle once per service it supports — owners
                                    // who run multi-purpose vehicles see them under every service
                                    // group they fulfil. The renderRow closure captures the row
                                    // shape so we don't duplicate the JSX three times.
                                    const renderRow = (vehicle, groupKey) => {
                                        const vehiclePhoto = getVehicleTypePhoto(vehicle.vehicleType);
                                        const vehicleIcon = getVehicleTypeIcon(vehicle.vehicleType);
                                        const vehicleImage = vehiclePhoto || vehicleIcon;
                                        return (
                                            <tr key={`${groupKey}-${vehicle.id}`} className="hover:bg-gray-50">
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center">
                                                        {vehicleImage ? (
                                                            <div className="w-12 h-12 mr-4 flex items-center justify-center bg-gray-100 rounded-lg overflow-hidden">
                                                                <img
                                                                    src={vehicleImage}
                                                                    alt={vehicle.vehicleType}
                                                                    className="w-full h-full object-cover"
                                                                    onError={(e) => {
                                                                        e.target.style.display = 'none';
                                                                        e.target.parentElement.innerHTML = '<svg class="w-full h-full text-gray-400 p-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>';
                                                                    }}
                                                                />
                                                            </div>
                                                        ) : (
                                                            <TruckIcon className="w-12 h-12 text-gray-400 mr-4" />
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
                                                    <StatusBadge status={vehicle.status} />
                                                </td>
                                                <td className="px-6 py-4 text-sm text-gray-900">
                                                    {vehicle.driver ? vehicle.driver.name : 'Unassigned'}
                                                </td>
                                                <td className="px-6 py-4 text-right text-sm font-medium">
                                                    <div className="flex justify-end space-x-3">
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
                                    };
                                    const SERVICE_GROUPS = [
                                        { key: 'TAXI',    label: 'Taxi',    icon: '🚕', flag: 'supportsTaxi',     accent: 'bg-blue-50 text-blue-800 border-blue-200' },
                                        { key: 'FOOD',    label: 'Food',    icon: '🍔', flag: 'supportsDelivery', accent: 'bg-amber-50 text-amber-800 border-amber-200' },
                                        { key: 'COURIER', label: 'Courier', icon: '📦', flag: 'supportsCourier',  accent: 'bg-cyan-50 text-cyan-800 border-cyan-200' },
                                    ];
                                    const ungrouped = paginatedVehicles.filter(v => !v.supportsTaxi && !v.supportsDelivery && !v.supportsCourier);
                                    return (
                                        <>
                                            {SERVICE_GROUPS.map(g => {
                                                const rows = paginatedVehicles.filter(v => v[g.flag]);
                                                if (rows.length === 0) return null;
                                                return (
                                                    <Fragment key={g.key}>
                                                        <tr>
                                                            <td colSpan={7} className={`px-6 py-2 text-xs font-bold uppercase tracking-wider border-l-4 ${g.accent}`}>
                                                                <span className="mr-2">{g.icon}</span>
                                                                {g.label}
                                                                <span className="ml-2 text-gray-500 normal-case font-medium">({rows.length} vehicle{rows.length === 1 ? '' : 's'})</span>
                                                            </td>
                                                        </tr>
                                                        {rows.map(v => renderRow(v, g.key))}
                                                    </Fragment>
                                                );
                                            })}
                                            {ungrouped.length > 0 && (
                                                <Fragment>
                                                    <tr>
                                                        <td colSpan={7} className="px-6 py-2 text-xs font-bold uppercase tracking-wider border-l-4 bg-gray-50 text-gray-600 border-gray-200">
                                                            No service assigned
                                                            <span className="ml-2 text-gray-500 normal-case font-medium">({ungrouped.length})</span>
                                                        </td>
                                                    </tr>
                                                    {ungrouped.map(v => renderRow(v, 'NONE'))}
                                                </Fragment>
                                            )}
                                        </>
                                    );
                                })()}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Pagination */}
                {filteredVehicles.length > 0 && (
                    <div className="flex items-center justify-between border-t border-gray-200 bg-white px-4 py-3 sm:px-6 gap-3 flex-wrap">
                        <div className="flex items-center gap-2 text-sm text-gray-700">
                            <label>Rows per page:</label>
                            <select
                                className="border border-gray-300 rounded px-2 py-1 text-sm"
                                value={itemsPerPage}
                                onChange={(e) => { setItemsPerPage(Number(e.target.value)); setCurrentPage(1); }}
                            >
                                {[10, 25, 50].map(n => <option key={n} value={n}>{n}</option>)}
                            </select>
                        </div>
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
                                    Showing <span className="font-medium">{filteredVehicles.length === 0 ? 0 : startIndex + 1}</span> to{' '}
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
                title="Add new vehicle"
                subtitle="Register a vehicle so you can assign it to a driver."
                tone="emerald"
                size="xlarge"
            >
                <form onSubmit={handleAddVehicle} className="space-y-6">
                    {/* Make / Model / Year / Color in a single 4-col
                        row keeps the modal compact. They wrap to 2 cols
                        on narrower viewports so it stays readable. */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <FormInput
                            label="Make"
                            required
                            value={vehicleForm.make}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, make: e.target.value })}
                            error={formErrors.make}
                            placeholder="Toyota"
                        />
                        <FormInput
                            label="Model"
                            required
                            value={vehicleForm.model}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, model: e.target.value })}
                            error={formErrors.model}
                            placeholder="Camry"
                        />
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
                            placeholder="Silver"
                        />
                    </div>

                    {/* Identity row: plate + type + capacity in 3 cols. */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <FormInput
                            label="License Plate"
                            required
                            value={vehicleForm.licensePlate}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, licensePlate: e.target.value.toUpperCase() })}
                            error={formErrors.licensePlate}
                            placeholder="ABC-123"
                        />
                        {/* Vehicle type — plain <select> dropdown listing
                            every active master vehicle type. Picking one
                            also pulls bag/box/tow/wheelchair attributes
                            into the form (read-only — set by super-admin)
                            and constrains the service-capability
                            checkboxes below to what the type can fulfil. */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1.5">
                                Vehicle Type <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={vehicleForm.vehicleType || ''}
                                onChange={(e) => setVehicleForm(prev => ({ ...prev, vehicleType: e.target.value }))}
                                className={`block w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 bg-white ${formErrors.vehicleType ? 'border-red-300 focus:ring-red-500' : 'border-gray-300 focus:ring-blue-500'}`}
                            >
                                <option value="">Select vehicle type…</option>
                                {masterVehicleTypes.map((vt) => (
                                    <option key={vt.id} value={vt.code || vt.name?.toUpperCase()}>
                                        {vt.name}{vt.capacity ? ` · ${vt.capacity}p` : ''}{vt.hasTow ? ' · tow' : ''}{vt.wheelchairAccessible ? ' · ♿' : ''}
                                    </option>
                                ))}
                            </select>
                            {formErrors.vehicleType && <p className="mt-1 text-xs text-red-600">{formErrors.vehicleType}</p>}
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1.5">
                                Capacity
                                <span className="ml-2 text-xs font-normal text-gray-500">— set by super-admin</span>
                            </label>
                            <input
                                type="number"
                                value={vehicleForm.capacity}
                                readOnly
                                disabled
                                className="block w-full rounded-md border border-gray-300 bg-gray-100 px-3 py-2 text-sm text-gray-600 cursor-not-allowed"
                                title="Locked to the master vehicle-type capacity"
                            />
                            <p className="mt-1 text-xs text-gray-500">
                                {selectedMasterType
                                    ? `${vehicleForm.capacity} passengers · ${vehicleForm.bagCapacity || 0} bags${vehicleForm.boxCapacity ? ` · ${vehicleForm.boxCapacity} boxes` : ''}${vehicleForm.hasTow ? ' · tow' : ''}${vehicleForm.wheelchairAccessible ? ' · wheelchair' : ''}`
                                    : 'Pick a type to load capacity'}
                            </p>
                        </div>
                    </div>

                    {/* Service-type capability checkboxes — what this
                        vehicle is licensed + equipped to fulfil. Drives
                        the passenger app's `?serviceType=` filter on
                        /available-vehicles. */}
                    <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-4">
                        <div className="flex items-start gap-2 mb-3">
                            <div className="w-7 h-7 rounded-md bg-blue-100 text-blue-600 flex items-center justify-center text-sm font-bold">⚙︎</div>
                            <div className="flex-1">
                                <p className="text-sm font-semibold text-gray-900">Service capabilities</p>
                                <p className="text-xs text-gray-600 mt-0.5">Which job types this vehicle can fulfil. Each tick surfaces it in the matching passenger picker.</p>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            {[
                                // `masterField` is the matching flag on the
                                // master vehicle-type row — when it's false
                                // the checkbox is disabled (the chosen type
                                // can't fulfil that service so owners can't
                                // tick it). Note: the form field for Food
                                // is `supportsDelivery` but the master row
                                // exposes it as `supportsFood`.
                                { key: 'supportsTaxi',     masterField: 'supportsTaxi',    label: 'Taxi',    icon: '🚕', desc: 'Passenger ride bookings' },
                                { key: 'supportsDelivery', masterField: 'supportsFood',    label: 'Food',    icon: '🍔', desc: 'Restaurant & grocery orders' },
                                { key: 'supportsCourier',  masterField: 'supportsCourier', label: 'Courier', icon: '📦', desc: 'Parcel & multi-stop deliveries' },
                            ].map(({ key, masterField, label, icon, desc }) => {
                                const on = !!vehicleForm[key];
                                const allowed = !selectedMasterType || selectedMasterType[masterField] !== false;
                                const disabled = !allowed;
                                return (
                                    <label key={key}
                                        className={`flex items-start gap-2 p-2.5 rounded-md border transition-colors ${
                                            disabled ? 'bg-gray-50 border-gray-200 opacity-60 cursor-not-allowed' :
                                            on ? 'bg-blue-100 border-blue-400 cursor-pointer' : 'bg-white border-gray-200 hover:bg-gray-50 cursor-pointer'
                                        }`}>
                                        <input
                                            type="checkbox"
                                            checked={on && allowed}
                                            disabled={disabled}
                                            onChange={e => setVehicleForm({ ...vehicleForm, [key]: e.target.checked })}
                                            className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 disabled:cursor-not-allowed"
                                        />
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-1.5">
                                                <span>{icon}</span>
                                                <span className="text-sm font-semibold text-gray-900">{label}</span>
                                            </div>
                                            <p className="text-[11px] text-gray-500 mt-0.5">{disabled ? 'Not supported by this vehicle type' : desc}</p>
                                        </div>
                                    </label>
                                );
                            })}
                        </div>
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

                    {/* Compliance row — registration + the three expiry
                        dates in a single 4-col grid. Was previously 3+1
                        which left the inspection date stranded on its
                        own line. */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <FormInput
                            label="Registration #"
                            value={vehicleForm.registrationNumber}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, registrationNumber: e.target.value })}
                            error={formErrors.registrationNumber}
                            placeholder="REG123456"
                        />
                        <FormInput
                            label="Registration expiry"
                            type="date"
                            value={vehicleForm.registrationExpiry}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, registrationExpiry: e.target.value })}
                            error={formErrors.registrationExpiry}
                        />
                        <FormInput
                            label="Insurance expiry"
                            type="date"
                            value={vehicleForm.insuranceExpiry}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, insuranceExpiry: e.target.value })}
                            error={formErrors.insuranceExpiry}
                        />
                        <FormInput
                            label="Inspection expiry"
                            type="date"
                            value={vehicleForm.inspectionExpiry}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, inspectionExpiry: e.target.value })}
                            error={formErrors.inspectionExpiry}
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Assign Drivers
                            <span className="ml-2 text-xs text-gray-500 font-normal">
                                Tick every driver who can take a shift in this vehicle. The first one becomes the primary.
                            </span>
                        </label>
                        <p className="text-xs text-gray-500 mb-1">{eligibleDriverHint}</p>
                        <div className="max-h-56 overflow-y-auto rounded-lg border border-gray-200 bg-white divide-y divide-gray-100">
                            {eligibleDrivers.length === 0 ? (
                                <div className="p-3 text-sm text-gray-500">
                                    {vehicleServiceSet.size === 0
                                        ? 'No active drivers in this company.'
                                        : `No active drivers are qualified for ${[...vehicleServiceSet].join(' / ')}. Update a driver's allowed services on the Drivers page.`}
                                </div>
                            ) : (
                                eligibleDrivers.map((driver) => {
                                    const checked = (vehicleForm.driverIds || []).includes(driver.userId);
                                    const isPrimary = checked && vehicleForm.driverIds[0] === driver.userId;
                                    const allowed = Array.isArray(driver.allowedServiceTypes) && driver.allowedServiceTypes.length > 0
                                        ? driver.allowedServiceTypes
                                        : ['TAXI'];
                                    return (
                                        <label
                                            key={driver.userId}
                                            className={`flex items-center gap-3 p-3 cursor-pointer hover:bg-gray-50 ${checked ? 'bg-blue-50' : ''}`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={() => toggleDriverAssignment(driver.userId)}
                                                className="h-4 w-4 text-blue-600 rounded"
                                            />
                                            <span className="flex-1 text-sm text-gray-900">{driver.name}</span>
                                            <span className="text-[10px] uppercase tracking-wide text-gray-500">
                                                {allowed.join(' · ')}
                                            </span>
                                            {isPrimary && (
                                                <span className="text-xs uppercase font-semibold text-blue-700 bg-blue-100 px-2 py-0.5 rounded">
                                                    Primary
                                                </span>
                                            )}
                                        </label>
                                    );
                                })
                            )}
                        </div>
                        {(vehicleForm.driverIds || []).length === 0 && (
                            <p className="mt-1 text-xs text-gray-500">No drivers selected — vehicle will be unassigned.</p>
                        )}
                    </div>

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
                title="Edit vehicle"
                subtitle="Update plate, fuel, capacity, or pricing settings."
                tone="amber"
                size="xlarge"
            >
                <form onSubmit={handleEditVehicle} className="space-y-6">
                    {/* Make / Model / Year / Color in a single 4-col
                        row keeps the modal compact. They wrap to 2 cols
                        on narrower viewports so it stays readable. */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <FormInput
                            label="Make"
                            required
                            value={vehicleForm.make}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, make: e.target.value })}
                            error={formErrors.make}
                            placeholder="Toyota"
                        />
                        <FormInput
                            label="Model"
                            required
                            value={vehicleForm.model}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, model: e.target.value })}
                            error={formErrors.model}
                            placeholder="Camry"
                        />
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
                            placeholder="Silver"
                        />
                    </div>

                    {/* Identity row: plate + type + capacity in 3 cols. */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <FormInput
                            label="License Plate"
                            required
                            value={vehicleForm.licensePlate}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, licensePlate: e.target.value.toUpperCase() })}
                            error={formErrors.licensePlate}
                            placeholder="ABC-123"
                        />
                        {/* Vehicle type — plain <select> dropdown listing
                            every active master vehicle type. Picking one
                            also pulls bag/box/tow/wheelchair attributes
                            into the form (read-only — set by super-admin)
                            and constrains the service-capability
                            checkboxes below to what the type can fulfil. */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1.5">
                                Vehicle Type <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={vehicleForm.vehicleType || ''}
                                onChange={(e) => setVehicleForm(prev => ({ ...prev, vehicleType: e.target.value }))}
                                className={`block w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 bg-white ${formErrors.vehicleType ? 'border-red-300 focus:ring-red-500' : 'border-gray-300 focus:ring-blue-500'}`}
                            >
                                <option value="">Select vehicle type…</option>
                                {masterVehicleTypes.map((vt) => (
                                    <option key={vt.id} value={vt.code || vt.name?.toUpperCase()}>
                                        {vt.name}{vt.capacity ? ` · ${vt.capacity}p` : ''}{vt.hasTow ? ' · tow' : ''}{vt.wheelchairAccessible ? ' · ♿' : ''}
                                    </option>
                                ))}
                            </select>
                            {formErrors.vehicleType && <p className="mt-1 text-xs text-red-600">{formErrors.vehicleType}</p>}
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1.5">
                                Capacity
                                <span className="ml-2 text-xs font-normal text-gray-500">— set by super-admin</span>
                            </label>
                            <input
                                type="number"
                                value={vehicleForm.capacity}
                                readOnly
                                disabled
                                className="block w-full rounded-md border border-gray-300 bg-gray-100 px-3 py-2 text-sm text-gray-600 cursor-not-allowed"
                                title="Locked to the master vehicle-type capacity"
                            />
                            <p className="mt-1 text-xs text-gray-500">
                                {selectedMasterType
                                    ? `${vehicleForm.capacity} passengers · ${vehicleForm.bagCapacity || 0} bags${vehicleForm.boxCapacity ? ` · ${vehicleForm.boxCapacity} boxes` : ''}${vehicleForm.hasTow ? ' · tow' : ''}${vehicleForm.wheelchairAccessible ? ' · wheelchair' : ''}`
                                    : 'Pick a type to load capacity'}
                            </p>
                        </div>
                    </div>

                    {/* Service-type capability checkboxes — what this
                        vehicle is licensed + equipped to fulfil. Drives
                        the passenger app's `?serviceType=` filter on
                        /available-vehicles. */}
                    <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-4">
                        <div className="flex items-start gap-2 mb-3">
                            <div className="w-7 h-7 rounded-md bg-blue-100 text-blue-600 flex items-center justify-center text-sm font-bold">⚙︎</div>
                            <div className="flex-1">
                                <p className="text-sm font-semibold text-gray-900">Service capabilities</p>
                                <p className="text-xs text-gray-600 mt-0.5">Which job types this vehicle can fulfil. Each tick surfaces it in the matching passenger picker.</p>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            {[
                                // `masterField` is the matching flag on the
                                // master vehicle-type row — when it's false
                                // the checkbox is disabled (the chosen type
                                // can't fulfil that service so owners can't
                                // tick it). Note: the form field for Food
                                // is `supportsDelivery` but the master row
                                // exposes it as `supportsFood`.
                                { key: 'supportsTaxi',     masterField: 'supportsTaxi',    label: 'Taxi',    icon: '🚕', desc: 'Passenger ride bookings' },
                                { key: 'supportsDelivery', masterField: 'supportsFood',    label: 'Food',    icon: '🍔', desc: 'Restaurant & grocery orders' },
                                { key: 'supportsCourier',  masterField: 'supportsCourier', label: 'Courier', icon: '📦', desc: 'Parcel & multi-stop deliveries' },
                            ].map(({ key, masterField, label, icon, desc }) => {
                                const on = !!vehicleForm[key];
                                const allowed = !selectedMasterType || selectedMasterType[masterField] !== false;
                                const disabled = !allowed;
                                return (
                                    <label key={key}
                                        className={`flex items-start gap-2 p-2.5 rounded-md border transition-colors ${
                                            disabled ? 'bg-gray-50 border-gray-200 opacity-60 cursor-not-allowed' :
                                            on ? 'bg-blue-100 border-blue-400 cursor-pointer' : 'bg-white border-gray-200 hover:bg-gray-50 cursor-pointer'
                                        }`}>
                                        <input
                                            type="checkbox"
                                            checked={on && allowed}
                                            disabled={disabled}
                                            onChange={e => setVehicleForm({ ...vehicleForm, [key]: e.target.checked })}
                                            className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 disabled:cursor-not-allowed"
                                        />
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-1.5">
                                                <span>{icon}</span>
                                                <span className="text-sm font-semibold text-gray-900">{label}</span>
                                            </div>
                                            <p className="text-[11px] text-gray-500 mt-0.5">{disabled ? 'Not supported by this vehicle type' : desc}</p>
                                        </div>
                                    </label>
                                );
                            })}
                        </div>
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

                    {/* Compliance row — registration + the three expiry
                        dates in a single 4-col grid. Was previously 3+1
                        which left the inspection date stranded on its
                        own line. */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <FormInput
                            label="Registration #"
                            value={vehicleForm.registrationNumber}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, registrationNumber: e.target.value })}
                            error={formErrors.registrationNumber}
                            placeholder="REG123456"
                        />
                        <FormInput
                            label="Registration expiry"
                            type="date"
                            value={vehicleForm.registrationExpiry}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, registrationExpiry: e.target.value })}
                            error={formErrors.registrationExpiry}
                        />
                        <FormInput
                            label="Insurance expiry"
                            type="date"
                            value={vehicleForm.insuranceExpiry}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, insuranceExpiry: e.target.value })}
                            error={formErrors.insuranceExpiry}
                        />
                        <FormInput
                            label="Inspection expiry"
                            type="date"
                            value={vehicleForm.inspectionExpiry}
                            onChange={(e) => setVehicleForm({ ...vehicleForm, inspectionExpiry: e.target.value })}
                            error={formErrors.inspectionExpiry}
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Assign Drivers
                            <span className="ml-2 text-xs text-gray-500 font-normal">
                                Tick every driver who shares this vehicle (morning/evening/night shift). First one is primary.
                            </span>
                        </label>
                        <p className="text-xs text-gray-500 mb-1">{eligibleDriverHint}</p>
                        <div className="max-h-56 overflow-y-auto rounded-lg border border-gray-200 bg-white divide-y divide-gray-100">
                            {eligibleDrivers.length === 0 ? (
                                <div className="p-3 text-sm text-gray-500">
                                    {vehicleServiceSet.size === 0
                                        ? 'No active drivers in this company.'
                                        : `No active drivers are qualified for ${[...vehicleServiceSet].join(' / ')}. Update a driver's allowed services on the Drivers page.`}
                                </div>
                            ) : (
                                eligibleDrivers.map((driver) => {
                                    const checked = (vehicleForm.driverIds || []).includes(driver.userId);
                                    const isPrimary = checked && vehicleForm.driverIds[0] === driver.userId;
                                    const allowed = Array.isArray(driver.allowedServiceTypes) && driver.allowedServiceTypes.length > 0
                                        ? driver.allowedServiceTypes
                                        : ['TAXI'];
                                    return (
                                        <label
                                            key={driver.userId}
                                            className={`flex items-center gap-3 p-3 cursor-pointer hover:bg-gray-50 ${checked ? 'bg-blue-50' : ''}`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={() => toggleDriverAssignment(driver.userId)}
                                                className="h-4 w-4 text-blue-600 rounded"
                                            />
                                            <span className="flex-1 text-sm text-gray-900">{driver.name}</span>
                                            <span className="text-[10px] uppercase tracking-wide text-gray-500">
                                                {allowed.join(' · ')}
                                            </span>
                                            {isPrimary && (
                                                <span className="text-xs uppercase font-semibold text-blue-700 bg-blue-100 px-2 py-0.5 rounded">
                                                    Primary
                                                </span>
                                            )}
                                        </label>
                                    );
                                })
                            )}
                        </div>
                        {(vehicleForm.driverIds || []).length === 0 && (
                            <p className="mt-1 text-xs text-gray-500">No drivers selected — vehicle will be unassigned.</p>
                        )}
                    </div>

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
        </div>
    );
};

export default Fleet;
