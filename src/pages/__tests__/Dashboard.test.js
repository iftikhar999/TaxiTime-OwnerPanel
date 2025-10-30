import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import '@testing-library/jest-dom';
import Dashboard from '../Dashboard';
import * as api from '../../services/api';

// Mock react-router-dom
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
    ...jest.requireActual('react-router-dom'),
    useNavigate: () => mockNavigate
}));

// Mock Recharts
jest.mock('recharts', () => ({
    LineChart: ({ children }) => <div data-testid="line-chart">{children}</div>,
    Line: () => <div data-testid="line" />,
    BarChart: ({ children }) => <div data-testid="bar-chart">{children}</div>,
    Bar: () => <div data-testid="bar" />,
    PieChart: ({ children }) => <div data-testid="pie-chart">{children}</div>,
    Pie: () => <div data-testid="pie" />,
    Cell: () => <div data-testid="cell" />,
    XAxis: () => <div data-testid="x-axis" />,
    YAxis: () => <div data-testid="y-axis" />,
    CartesianGrid: () => <div data-testid="cartesian-grid" />,
    Tooltip: () => <div data-testid="tooltip" />,
    Legend: () => <div data-testid="legend" />,
    ResponsiveContainer: ({ children }) => <div data-testid="responsive-container">{children}</div>
}));

// Mock toast
jest.mock('react-hot-toast');

// Mock API calls
jest.mock('../../services/api', () => ({
    ownerAPI: {
        getDashboardData: jest.fn(),
        getCompany: jest.fn()
    },
    fleetAPI: {
        getVehicles: jest.fn()
    },
    driversAPI: {
        getDrivers: jest.fn()
    }
}));

const mockDashboardData = {
    totalRides: 1250,
    completedRides: 1100,
    cancelledRides: 150,
    totalRevenue: 25000,
    acceptanceRate: 88.5,
    onTimePercentage: 92.3,
    averageWaitTime: 4.2,
    driverUtilization: 78.5,
    revenueTrend: 'up',
    revenueTrendValue: '12.5%',
    ridesTrend: 'up',
    ridesTrendValue: '8.2%',
    ridesTimeSeries: [
        { date: '2024-01-01', completed: 145, cancelled: 18 },
        { date: '2024-01-02', completed: 167, cancelled: 22 }
    ],
    revenueTimeSeries: [
        { date: '2024-01-01', revenue: 3245 },
        { date: '2024-01-02', revenue: 3867 }
    ],
    hourlyDistribution: [
        { hour: '06:00', rides: 12 },
        { hour: '07:00', rides: 28 }
    ]
};

const mockCompanyData = {
    id: 1,
    name: 'Test Taxi Company',
    isActive: true
};

const mockFleetData = {
    data: [
        { id: 1, licensePlate: 'ABC123', status: 'AVAILABLE', isActive: true },
        { id: 2, licensePlate: 'DEF456', status: 'BUSY', isActive: true },
        { id: 3, licensePlate: 'GHI789', status: 'MAINTENANCE', isActive: false }
    ],
    total: 3
};

const mockDriversData = {
    data: [
        { id: 1, name: 'John Doe', status: 'ONLINE', isActive: true },
        { id: 2, name: 'Jane Smith', status: 'BUSY', isActive: true },
        { id: 3, name: 'Bob Wilson', status: 'OFFLINE', isActive: true }
    ],
    total: 3
};

const DashboardWrapper = ({ children }) => (
    <BrowserRouter>
        {children}
    </BrowserRouter>
);

describe('Dashboard Component', () => {
    beforeEach(() => {
        jest.clearAllMocks();

        // Mock successful API responses
        api.ownerAPI.getDashboardData.mockResolvedValue({ data: mockDashboardData });
        api.ownerAPI.getCompany.mockResolvedValue({ data: mockCompanyData });
        api.fleetAPI.getVehicles.mockResolvedValue(mockFleetData);
        api.driversAPI.getDrivers.mockResolvedValue(mockDriversData);
    });

    test('renders dashboard header correctly', async () => {
        render(
            <DashboardWrapper>
                <Dashboard />
            </DashboardWrapper>
        );

        expect(screen.getByText('Dashboard')).toBeInTheDocument();
        expect(screen.getByText('Overview of your taxi company operations')).toBeInTheDocument();
    });

    test('shows loading state initially', () => {
        render(
            <DashboardWrapper>
                <Dashboard />
            </DashboardWrapper>
        );

        expect(screen.getByText('Loading dashboard...')).toBeInTheDocument();
    });

    test('renders KPI cards with correct data after loading', async () => {
        render(
            <DashboardWrapper>
                <Dashboard />
            </DashboardWrapper>
        );

        await waitFor(() => {
            expect(screen.getByText('$25,000')).toBeInTheDocument();
            expect(screen.getByText('1,100')).toBeInTheDocument();
            expect(screen.getByText('2')).toBeInTheDocument(); // Active drivers
            expect(screen.getByText('2')).toBeInTheDocument(); // Active vehicles
        });

        expect(screen.getByText('Total Revenue')).toBeInTheDocument();
        expect(screen.getByText('Completed Rides')).toBeInTheDocument();
        expect(screen.getByText('Active Drivers')).toBeInTheDocument();
        expect(screen.getByText('Active Vehicles')).toBeInTheDocument();
    });

    test('renders performance metrics correctly', async () => {
        render(
            <DashboardWrapper>
                <Dashboard />
            </DashboardWrapper>
        );

        await waitFor(() => {
            expect(screen.getByText('88.5%')).toBeInTheDocument();
            expect(screen.getByText('92.3%')).toBeInTheDocument();
            expect(screen.getByText('4.2 min')).toBeInTheDocument();
            expect(screen.getByText('78.5%')).toBeInTheDocument();
        });

        expect(screen.getByText('Acceptance Rate')).toBeInTheDocument();
        expect(screen.getByText('On-Time %')).toBeInTheDocument();
        expect(screen.getByText('Avg Wait Time')).toBeInTheDocument();
        expect(screen.getByText('Driver Utilization')).toBeInTheDocument();
    });

    test('renders charts correctly', async () => {
        render(
            <DashboardWrapper>
                <Dashboard />
            </DashboardWrapper>
        );

        await waitFor(() => {
            expect(screen.getByText('Revenue Trend')).toBeInTheDocument();
            expect(screen.getByText('Rides Overview')).toBeInTheDocument();
            expect(screen.getByText('Fleet Status')).toBeInTheDocument();
            expect(screen.getByText('Hourly Ride Distribution')).toBeInTheDocument();
            expect(screen.getByText('Driver Status')).toBeInTheDocument();
        });

        // Check if charts are rendered
        expect(screen.getAllByTestId('line-chart')).toHaveLength(1);
        expect(screen.getAllByTestId('bar-chart')).toHaveLength(2);
        expect(screen.getAllByTestId('pie-chart')).toHaveLength(2);
    });

    test('handles period selection correctly', async () => {
        render(
            <DashboardWrapper>
                <Dashboard />
            </DashboardWrapper>
        );

        const sevenDaysButton = screen.getByText('Last 7 Days');
        const thirtyDaysButton = screen.getByText('Last 30 Days');
        const ninetyDaysButton = screen.getByText('Last 90 Days');

        expect(sevenDaysButton).toHaveClass('bg-primary-600', 'text-white');
        expect(thirtyDaysButton).toHaveClass('bg-white', 'text-gray-700');

        fireEvent.click(thirtyDaysButton);

        await waitFor(() => {
            expect(api.ownerAPI.getDashboardData).toHaveBeenCalledWith('30d');
        });
    });

    test('handles refresh data functionality', async () => {
        render(
            <DashboardWrapper>
                <Dashboard />
            </DashboardWrapper>
        );

        await waitFor(() => {
            expect(screen.getByText('Refresh Data')).toBeInTheDocument();
        });

        const refreshButton = screen.getByText('Refresh Data');
        fireEvent.click(refreshButton);

        await waitFor(() => {
            expect(api.ownerAPI.getDashboardData).toHaveBeenCalledTimes(2);
            expect(api.ownerAPI.getCompany).toHaveBeenCalledTimes(2);
            expect(api.fleetAPI.getVehicles).toHaveBeenCalledTimes(2);
            expect(api.driversAPI.getDrivers).toHaveBeenCalledTimes(2);
        });
    });

    test('handles quick action navigation', async () => {
        render(
            <DashboardWrapper>
                <Dashboard />
            </DashboardWrapper>
        );

        await waitFor(() => {
            expect(screen.getByText('Add Vehicle')).toBeInTheDocument();
        });

        fireEvent.click(screen.getByText('Add Vehicle'));
        expect(mockNavigate).toHaveBeenCalledWith('/fleet/add');

        fireEvent.click(screen.getByText('Add Driver'));
        expect(mockNavigate).toHaveBeenCalledWith('/drivers/add');

        fireEvent.click(screen.getByText('View Reports'));
        expect(mockNavigate).toHaveBeenCalledWith('/reports');

        fireEvent.click(screen.getByText('Settings'));
        expect(mockNavigate).toHaveBeenCalledWith('/company-profile');
    });

    test('handles API errors gracefully', async () => {
        api.ownerAPI.getDashboardData.mockRejectedValue(new Error('API Error'));

        render(
            <DashboardWrapper>
                <Dashboard />
            </DashboardWrapper>
        );

        // Should still render the component structure even with API errors
        expect(screen.getByText('Dashboard')).toBeInTheDocument();
    });

    test('displays system status correctly', async () => {
        render(
            <DashboardWrapper>
                <Dashboard />
            </DashboardWrapper>
        );

        await waitFor(() => {
            expect(screen.getByText('System Status')).toBeInTheDocument();
            expect(screen.getByText('Company Status: Active')).toBeInTheDocument();
            expect(screen.getByText(/Last Updated:/)).toBeInTheDocument();
            expect(screen.getByText('Service: Online')).toBeInTheDocument();
        });
    });

    test('shows loading placeholders for stat cards', () => {
        api.ownerAPI.getDashboardData.mockReturnValue(new Promise(() => { })); // Never resolves

        render(
            <DashboardWrapper>
                <Dashboard />
            </DashboardWrapper>
        );

        // Check for loading placeholders
        const loadingElements = screen.getAllByText('---');
        expect(loadingElements.length).toBeGreaterThan(0);
    });

    test('formats currency values correctly', async () => {
        render(
            <DashboardWrapper>
                <Dashboard />
            </DashboardWrapper>
        );

        await waitFor(() => {
            expect(screen.getByText('$25,000')).toBeInTheDocument();
        });
    });

    test('formats percentage values correctly', async () => {
        render(
            <DashboardWrapper>
                <Dashboard />
            </DashboardWrapper>
        );

        await waitFor(() => {
            expect(screen.getByText('88.5%')).toBeInTheDocument();
            expect(screen.getByText('92.3%')).toBeInTheDocument();
            expect(screen.getByText('78.5%')).toBeInTheDocument();
        });
    });

    test('formats time values correctly', async () => {
        render(
            <DashboardWrapper>
                <Dashboard />
            </DashboardWrapper>
        );

        await waitFor(() => {
            expect(screen.getByText('4.2 min')).toBeInTheDocument();
        });
    });

    test('handles empty data gracefully', async () => {
        api.ownerAPI.getDashboardData.mockResolvedValue({ data: null });
        api.fleetAPI.getVehicles.mockResolvedValue({ data: [] });
        api.driversAPI.getDrivers.mockResolvedValue({ data: [] });

        render(
            <DashboardWrapper>
                <Dashboard />
            </DashboardWrapper>
        );

        await waitFor(() => {
            expect(screen.getByText('0')).toBeInTheDocument();
        });
    });

    test('auto-refreshes data every 30 seconds', async () => {
        jest.useFakeTimers();

        render(
            <DashboardWrapper>
                <Dashboard />
            </DashboardWrapper>
        );

        await waitFor(() => {
            expect(api.ownerAPI.getDashboardData).toHaveBeenCalledTimes(1);
        });

        // Fast-forward 30 seconds
        jest.advanceTimersByTime(30000);

        await waitFor(() => {
            expect(api.ownerAPI.getDashboardData).toHaveBeenCalledTimes(2);
        });

        jest.useRealTimers();
    });
});