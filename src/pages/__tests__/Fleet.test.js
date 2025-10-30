import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import Fleet from '../Fleet';
import * as api from '../../services/api';

// Mock react-hot-toast
jest.mock('react-hot-toast', () => ({
    success: jest.fn(),
    error: jest.fn()
}));

// Mock API calls
jest.mock('../../services/api');

const mockVehicles = [
    {
        id: 1,
        make: 'Toyota',
        model: 'Corolla',
        year: 2022,
        licensePlate: 'ABC123',
        color: 'White',
        vehicleType: 'STANDARD',
        capacity: 4,
        status: 'AVAILABLE',
        driverId: 1,
        driver: {
            id: 1,
            name: 'John Doe',
            licenseNumber: 'DL123456'
        },
        inspectionDate: '2024-01-15',
        insuranceExpiryDate: '2024-12-31',
        registrationExpiryDate: '2024-12-31',
        notes: 'Regular maintenance required',
        isActive: true,
        createdAt: '2024-01-01T00:00:00Z'
    },
    {
        id: 2,
        make: 'Honda',
        model: 'Civic',
        year: 2021,
        licensePlate: 'DEF456',
        color: 'Blue',
        vehicleType: 'STANDARD',
        capacity: 4,
        status: 'BUSY',
        driverId: 2,
        driver: {
            id: 2,
            name: 'Jane Smith',
            licenseNumber: 'DL789012'
        },
        inspectionDate: '2024-02-01',
        insuranceExpiryDate: '2024-11-30',
        registrationExpiryDate: '2024-11-30',
        notes: '',
        isActive: true,
        createdAt: '2024-01-02T00:00:00Z'
    },
    {
        id: 3,
        make: 'Ford',
        model: 'Transit',
        year: 2020,
        licensePlate: 'GHI789',
        color: 'Yellow',
        vehicleType: 'VAN',
        capacity: 8,
        status: 'MAINTENANCE',
        driverId: null,
        driver: null,
        inspectionDate: '2023-12-01',
        insuranceExpiryDate: '2024-10-31',
        registrationExpiryDate: '2024-10-31',
        notes: 'In maintenance for engine repair',
        isActive: false,
        createdAt: '2024-01-03T00:00:00Z'
    }
];

const mockDrivers = [
    {
        id: 1,
        name: 'John Doe',
        licenseNumber: 'DL123456',
        phone: '+1-555-0123',
        email: 'john@example.com',
        status: 'ONLINE',
        isActive: true
    },
    {
        id: 2,
        name: 'Jane Smith',
        licenseNumber: 'DL789012',
        phone: '+1-555-0124',
        email: 'jane@example.com',
        status: 'BUSY',
        isActive: true
    },
    {
        id: 3,
        name: 'Bob Johnson',
        licenseNumber: 'DL345678',
        phone: '+1-555-0125',
        email: 'bob@example.com',
        status: 'OFFLINE',
        isActive: true
    }
];

describe('Fleet Component', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        api.fleetAPI.getVehicles.mockResolvedValue({ data: mockVehicles });
        api.driversAPI.getDrivers.mockResolvedValue({ data: mockDrivers });
        api.fleetAPI.createVehicle.mockResolvedValue({ data: mockVehicles[0] });
        api.fleetAPI.updateVehicle.mockResolvedValue({ data: mockVehicles[0] });
        api.fleetAPI.deleteVehicle.mockResolvedValue({});
    });

    test('renders fleet page with loading state initially', () => {
        api.fleetAPI.getVehicles.mockReturnValue(new Promise(() => { })); // Never resolves

        render(<Fleet />);

        expect(screen.getByText(/loading/i)).toBeInTheDocument();
    });

    test('loads and displays vehicles correctly', async () => {
        render(<Fleet />);

        await waitFor(() => {
            expect(screen.getByText('ABC123')).toBeInTheDocument();
            expect(screen.getByText('DEF456')).toBeInTheDocument();
            expect(screen.getByText('GHI789')).toBeInTheDocument();
        });

        expect(screen.getByText('Toyota Corolla')).toBeInTheDocument();
        expect(screen.getByText('Honda Civic')).toBeInTheDocument();
        expect(screen.getByText('Ford Transit')).toBeInTheDocument();

        expect(api.fleetAPI.getVehicles).toHaveBeenCalledTimes(1);
        expect(api.driversAPI.getDrivers).toHaveBeenCalledTimes(1);
    });

    test('handles search functionality correctly', async () => {
        render(<Fleet />);

        await waitFor(() => {
            expect(screen.getByText('ABC123')).toBeInTheDocument();
        });

        const searchInput = screen.getByPlaceholderText(/search vehicles/i);
        fireEvent.change(searchInput, { target: { value: 'Toyota' } });

        expect(screen.getByText('Toyota Corolla')).toBeInTheDocument();
        expect(screen.queryByText('Honda Civic')).not.toBeInTheDocument();
    });

    test('handles status filter correctly', async () => {
        render(<Fleet />);

        await waitFor(() => {
            expect(screen.getByText('ABC123')).toBeInTheDocument();
        });

        const statusFilter = screen.getByDisplayValue('all');
        fireEvent.change(statusFilter, { target: { value: 'AVAILABLE' } });

        expect(screen.getByText('Toyota Corolla')).toBeInTheDocument();
        expect(screen.queryByText('Honda Civic')).not.toBeInTheDocument();
    });

    test('opens add vehicle modal correctly', async () => {
        render(<Fleet />);

        await waitFor(() => {
            expect(screen.getByText('ABC123')).toBeInTheDocument();
        });

        const addButton = screen.getByText(/add vehicle/i);
        fireEvent.click(addButton);

        expect(screen.getByText(/add new vehicle/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/make/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/model/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/license plate/i)).toBeInTheDocument();
    });

    test('successfully adds a new vehicle', async () => {
        render(<Fleet />);

        await waitFor(() => {
            expect(screen.getByText('ABC123')).toBeInTheDocument();
        });

        const addButton = screen.getByText(/add vehicle/i);
        fireEvent.click(addButton);

        // Fill out form
        fireEvent.change(screen.getByLabelText(/make/i), { target: { value: 'Nissan' } });
        fireEvent.change(screen.getByLabelText(/model/i), { target: { value: 'Altima' } });
        fireEvent.change(screen.getByLabelText(/license plate/i), { target: { value: 'JKL012' } });
        fireEvent.change(screen.getByLabelText(/color/i), { target: { value: 'Silver' } });

        const saveButton = screen.getByText(/save vehicle/i);
        fireEvent.click(saveButton);

        await waitFor(() => {
            expect(api.fleetAPI.createVehicle).toHaveBeenCalledWith({
                make: 'Nissan',
                model: 'Altima',
                year: new Date().getFullYear(),
                licensePlate: 'JKL012',
                color: 'Silver',
                vehicleType: 'STANDARD',
                capacity: 4,
                status: 'AVAILABLE',
                driverId: null,
                inspectionDate: '',
                insuranceExpiryDate: '',
                registrationExpiryDate: '',
                notes: ''
            });
        });
    });

    test('opens edit vehicle modal correctly', async () => {
        render(<Fleet />);

        await waitFor(() => {
            expect(screen.getByText('ABC123')).toBeInTheDocument();
        });

        const editButtons = screen.getAllByText(/edit/i);
        fireEvent.click(editButtons[0]);

        expect(screen.getByText(/edit vehicle/i)).toBeInTheDocument();
        expect(screen.getByDisplayValue('Toyota')).toBeInTheDocument();
        expect(screen.getByDisplayValue('Corolla')).toBeInTheDocument();
        expect(screen.getByDisplayValue('ABC123')).toBeInTheDocument();
    });

    test('successfully updates a vehicle', async () => {
        render(<Fleet />);

        await waitFor(() => {
            expect(screen.getByText('ABC123')).toBeInTheDocument();
        });

        const editButtons = screen.getAllByText(/edit/i);
        fireEvent.click(editButtons[0]);

        // Update color
        const colorInput = screen.getByDisplayValue('White');
        fireEvent.change(colorInput, { target: { value: 'Red' } });

        const saveButton = screen.getByText(/save changes/i);
        fireEvent.click(saveButton);

        await waitFor(() => {
            expect(api.fleetAPI.updateVehicle).toHaveBeenCalledWith(1, expect.objectContaining({
                color: 'Red'
            }));
        });
    });

    test('handles delete vehicle confirmation', async () => {
        render(<Fleet />);

        await waitFor(() => {
            expect(screen.getByText('ABC123')).toBeInTheDocument();
        });

        const deleteButtons = screen.getAllByText(/delete/i);
        fireEvent.click(deleteButtons[0]);

        expect(screen.getByText(/confirm deletion/i)).toBeInTheDocument();
        expect(screen.getByText(/are you sure you want to delete/i)).toBeInTheDocument();

        const confirmButton = screen.getByText(/delete vehicle/i);
        fireEvent.click(confirmButton);

        await waitFor(() => {
            expect(api.fleetAPI.deleteVehicle).toHaveBeenCalledWith(1);
        });
    });

    test('validates required fields in add form', async () => {
        render(<Fleet />);

        await waitFor(() => {
            expect(screen.getByText('ABC123')).toBeInTheDocument();
        });

        const addButton = screen.getByText(/add vehicle/i);
        fireEvent.click(addButton);

        const saveButton = screen.getByText(/save vehicle/i);
        fireEvent.click(saveButton);

        await waitFor(() => {
            expect(screen.getByText(/make is required/i)).toBeInTheDocument();
            expect(screen.getByText(/model is required/i)).toBeInTheDocument();
            expect(screen.getByText(/license plate is required/i)).toBeInTheDocument();
        });
    });

    test('validates unique license plate', async () => {
        api.fleetAPI.createVehicle.mockRejectedValue({
            response: { data: { message: 'License plate already exists' } }
        });

        render(<Fleet />);

        await waitFor(() => {
            expect(screen.getByText('ABC123')).toBeInTheDocument();
        });

        const addButton = screen.getByText(/add vehicle/i);
        fireEvent.click(addButton);

        // Fill out form with existing license plate
        fireEvent.change(screen.getByLabelText(/make/i), { target: { value: 'Toyota' } });
        fireEvent.change(screen.getByLabelText(/model/i), { target: { value: 'Camry' } });
        fireEvent.change(screen.getByLabelText(/license plate/i), { target: { value: 'ABC123' } });

        const saveButton = screen.getByText(/save vehicle/i);
        fireEvent.click(saveButton);

        await waitFor(() => {
            expect(screen.getByText(/license plate already exists/i)).toBeInTheDocument();
        });
    });

    test('displays vehicle status badges correctly', async () => {
        render(<Fleet />);

        await waitFor(() => {
            expect(screen.getByText('Available')).toBeInTheDocument();
            expect(screen.getByText('Busy')).toBeInTheDocument();
            expect(screen.getByText('Maintenance')).toBeInTheDocument();
        });
    });

    test('displays driver information correctly', async () => {
        render(<Fleet />);

        await waitFor(() => {
            expect(screen.getByText('John Doe')).toBeInTheDocument();
            expect(screen.getByText('Jane Smith')).toBeInTheDocument();
            expect(screen.getByText('Unassigned')).toBeInTheDocument();
        });
    });

    test('handles vehicle type filter correctly', async () => {
        render(<Fleet />);

        await waitFor(() => {
            expect(screen.getByText('ABC123')).toBeInTheDocument();
        });

        const typeFilter = screen.getByDisplayValue('all');
        fireEvent.change(typeFilter, { target: { value: 'VAN' } });

        expect(screen.getByText('Ford Transit')).toBeInTheDocument();
        expect(screen.queryByText('Toyota Corolla')).not.toBeInTheDocument();
    });

    test('handles sorting correctly', async () => {
        render(<Fleet />);

        await waitFor(() => {
            expect(screen.getByText('ABC123')).toBeInTheDocument();
        });

        const sortSelect = screen.getByDisplayValue(/created date/i);
        fireEvent.change(sortSelect, { target: { value: 'licensePlate' } });

        // Verify sorting by license plate
        const rows = screen.getAllByRole('row');
        expect(rows[1]).toHaveTextContent('ABC123');
    });

    test('handles pagination correctly', async () => {
        // Mock more vehicles to test pagination
        const manyVehicles = Array.from({ length: 25 }, (_, i) => ({
            ...mockVehicles[0],
            id: i + 1,
            licensePlate: `TEST${String(i + 1).padStart(3, '0')}`
        }));

        api.fleetAPI.getVehicles.mockResolvedValue({ data: manyVehicles });

        render(<Fleet />);

        await waitFor(() => {
            expect(screen.getByText('TEST001')).toBeInTheDocument();
        });

        // Should show pagination controls
        expect(screen.getByText(/page 1 of/i)).toBeInTheDocument();
        expect(screen.getByText(/next/i)).toBeInTheDocument();
    });

    test('handles API errors gracefully', async () => {
        api.fleetAPI.getVehicles.mockRejectedValue(new Error('API Error'));

        render(<Fleet />);

        await waitFor(() => {
            expect(screen.getByText(/failed to load fleet data/i)).toBeInTheDocument();
        });
    });

    test('auto-refreshes data every 30 seconds', async () => {
        jest.useFakeTimers();

        render(<Fleet />);

        await waitFor(() => {
            expect(api.fleetAPI.getVehicles).toHaveBeenCalledTimes(1);
        });

        // Fast-forward 30 seconds
        jest.advanceTimersByTime(30000);

        await waitFor(() => {
            expect(api.fleetAPI.getVehicles).toHaveBeenCalledTimes(2);
        });

        jest.useRealTimers();
    });

    test('displays vehicle statistics correctly', async () => {
        render(<Fleet />);

        await waitFor(() => {
            expect(screen.getByText('Total: 3')).toBeInTheDocument();
            expect(screen.getByText('Available: 1')).toBeInTheDocument();
            expect(screen.getByText('Busy: 1')).toBeInTheDocument();
            expect(screen.getByText('Maintenance: 1')).toBeInTheDocument();
        });
    });

    test('handles driver assignment correctly', async () => {
        render(<Fleet />);

        await waitFor(() => {
            expect(screen.getByText('ABC123')).toBeInTheDocument();
        });

        const editButtons = screen.getAllByText(/edit/i);
        fireEvent.click(editButtons[0]);

        const driverSelect = screen.getByLabelText(/assign driver/i);
        fireEvent.change(driverSelect, { target: { value: '3' } });

        const saveButton = screen.getByText(/save changes/i);
        fireEvent.click(saveButton);

        await waitFor(() => {
            expect(api.fleetAPI.updateVehicle).toHaveBeenCalledWith(1, expect.objectContaining({
                driverId: '3'
            }));
        });
    });
});