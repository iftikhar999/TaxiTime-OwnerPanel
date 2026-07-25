import {
    ArrowDownIcon,
    ArrowUpIcon,
    ChartBarIcon,
    CheckCircleIcon,
    ClockIcon,
    CurrencyDollarIcon,
    InformationCircleIcon,
    TruckIcon,
    UsersIcon
} from '@heroicons/react/24/outline';
import React from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuth } from '../contexts/AuthContext';
import { driversAPI, fleetAPI, ownerAPI } from '../services/api';
import { formatAmount, useCurrency } from '../utils/currency';

const Dashboard = () => {
    // Hooks
    const navigate = useNavigate();
    const { user } = useAuth();
    // Force re-render when the global currency code changes — KPIs and
    // revenue charts both call formatAmount() so they need to refresh
    // when the company's billing currency resolves.
    useCurrency();

    // State Management
    const [dashboardData, setDashboardData] = React.useState(null);
    const [companyData, setCompanyData] = React.useState(null);
    const [fleetData, setFleetData] = React.useState(null);
    const [driversData, setDriversData] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const [refreshing, setRefreshing] = React.useState(false);
    const [period, setPeriod] = React.useState('7d');
    const [error, setError] = React.useState(null);

    // Load all dashboard data
    React.useEffect(() => {
        loadAllData();

        // Set up auto-refresh every 30 seconds
        const interval = setInterval(() => {
            refreshData();
        }, 30000);

        return () => clearInterval(interval);
    }, [period]);

    const loadAllData = async () => {
        try {
            setLoading(true);
            setError(null);

            // Load all data in parallel
            const [dashboard, company, fleet, drivers] = await Promise.all([
                ownerAPI.getDashboard(period).catch(err => {
                    console.error('Dashboard API error:', err);
                    return { kpis: {}, trends: {} };
                }),
                ownerAPI.getCompany().catch(err => {
                    console.error('Company API error:', err);
                    return {};
                }),
                fleetAPI.getVehicles().catch(err => {
                    console.error('Fleet API error:', err);
                    return { vehicles: [], pagination: {} };
                }),
                driversAPI.getDrivers().catch(err => {
                    console.error('Drivers API error:', err);
                    return { drivers: [], pagination: {} };
                })
            ]);

            setDashboardData(dashboard);
            setCompanyData(company);
            setFleetData(fleet);
            setDriversData(drivers);

        } catch (error) {
            setError(error.message);
            toast.error('Failed to load dashboard data');
            console.error('Dashboard error:', error);
        } finally {
            setLoading(false);
        }
    };

    const refreshData = async () => {
        try {
            setRefreshing(true);
            await loadAllData();
            setRefreshing(false);
        } catch (error) {
            setRefreshing(false);
        }
    };

    // Process dynamic data from APIs
    const processedData = React.useMemo(() => {
        if (!dashboardData || !fleetData || !driversData) {
            return {
                kpis: {
                    totalRides: 0,
                    completedRides: 0,
                    cancelledRides: 0,
                    revenue: 0,
                    activeDrivers: 0,
                    activeVehicles: 0,
                    acceptanceRate: 0,
                    onTimePercentage: 0,
                    averageWaitTime: 0,
                    driverUtilization: 0
                },
                trends: {
                    ridesData: [],
                    revenueData: [],
                    hourlyData: []
                }
            };
        }

        // Extract KPIs from dashboard response (backend returns { kpis, trends })
        const kpis = dashboardData.kpis || {};

        // Get vehicles and drivers arrays from response
        const vehicles = fleetData.vehicles || [];
        const drivers = driversData.drivers || [];

        // Process KPIs from real data
        const processedKpis = {
            totalRides: kpis.totalRides || 0,
            completedRides: kpis.completedRides || 0,
            cancelledRides: kpis.cancelledRides || 0,
            revenue: kpis.totalRevenue || kpis.revenue || 0,
            activeDrivers: drivers.filter(driver => driver.isActive && driver.status === 'ONLINE').length || 0,
            activeVehicles: vehicles.filter(vehicle => vehicle.isActive && vehicle.status === 'AVAILABLE').length || 0,
            acceptanceRate: kpis.acceptanceRate || 0,
            onTimePercentage: kpis.onTimePercentage || 0,
            averageWaitTime: kpis.averageWaitTime || 0,
            driverUtilization: kpis.driverUtilization || 0
        };

        // Process trend data from dashboard.trends
        const trends = dashboardData.trends || {};
        const processedTrends = {
            ridesData: trends.ridesTimeSeries || trends.ridesData || [],
            revenueData: trends.revenueTimeSeries || trends.revenueData || [],
            hourlyData: trends.hourlyDistribution || trends.hourlyData || []
        };

        return { kpis: processedKpis, trends: processedTrends };
    }, [dashboardData, fleetData, driversData]);

    // Helper function for status colors (must be defined before useMemo hooks that use it)
    const getStatusColor = (status) => {
        const colors = {
            AVAILABLE: '#10B981',
            ONLINE: '#10B981',
            BUSY: '#F59E0B',
            IN_RIDE: '#3B82F6',
            MAINTENANCE: '#EF4444',
            OFFLINE: '#6B7280',
            INACTIVE: '#9CA3AF'
        };
        return colors[status] || '#6B7280';
    };

    // Fleet Status Distribution
    const fleetStatusData = React.useMemo(() => {
        if (!fleetData?.vehicles) return [];

        const vehicles = fleetData.vehicles || [];
        const statusCounts = vehicles.reduce((acc, vehicle) => {
            const status = vehicle.status || 'UNKNOWN';
            acc[status] = (acc[status] || 0) + 1;
            return acc;
        }, {});

        return Object.entries(statusCounts).map(([status, count]) => ({
            name: status,
            value: count,
            color: getStatusColor(status)
        }));
    }, [fleetData]);

    // Driver Status Distribution  
    const driverStatusData = React.useMemo(() => {
        if (!driversData?.drivers) return [];

        const drivers = driversData.drivers || [];
        const statusCounts = drivers.reduce((acc, driver) => {
            const status = driver.status || 'OFFLINE';
            acc[status] = (acc[status] || 0) + 1;
            return acc;
        }, {});

        return Object.entries(statusCounts).map(([status, count]) => ({
            name: status,
            value: count,
            color: getStatusColor(status)
        }));
    }, [driversData]);

    const StatCard = ({ title, value, icon: Icon, trend, trendValue, color = 'primary', format = 'number', isLoading = false }) => {
        const colorClasses = {
            primary: 'bg-blue-50 text-blue-600',
            success: 'bg-green-50 text-green-600',
            warning: 'bg-yellow-50 text-yellow-600',
            danger: 'bg-red-50 text-red-600'
        };

        const formatValue = (val) => {
            if (isLoading || val === null || val === undefined) return '---';

            switch (format) {
                case 'currency':
                    return formatAmount(val);
                case 'percentage':
                    return `${val.toFixed(1)}%`;
                case 'time':
                    return `${val.toFixed(1)} min`;
                case 'decimal':
                    return val.toFixed(1);
                default:
                    return new Intl.NumberFormat('en-US').format(val);
            }
        };

        return (
            <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow">
                <div className="flex items-center">
                    <div className={`p-3 rounded-lg ${isLoading ? 'bg-gray-200' : colorClasses[color]} transition-colors`}>
                        <Icon className={`w-6 h-6 ${isLoading ? 'text-gray-400' : ''} transition-colors`} />
                    </div>
                    <div className="ml-4 flex-1">
                        <p className="text-sm font-medium text-gray-600">{title}</p>
                        {isLoading ? (
                            <div className="h-8 bg-gray-200 rounded animate-pulse mt-1 w-20"></div>
                        ) : (
                            <p className="text-2xl font-semibold text-gray-900 mt-1">
                                {formatValue(value)}
                            </p>
                        )}
                        {trend && !isLoading && (
                            <div className="flex items-center mt-1">
                                {trend === 'up' ? (
                                    <ArrowUpIcon className="w-4 h-4 text-green-500 mr-1" />
                                ) : trend === 'down' ? (
                                    <ArrowDownIcon className="w-4 h-4 text-red-500 mr-1" />
                                ) : null}
                                <span className={`text-sm ${trend === 'up' ? 'text-green-600' :
                                    trend === 'down' ? 'text-red-600' : 'text-gray-600'
                                    }`}>
                                    {trendValue}
                                </span>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="text-center">
                    <div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-600">Loading dashboard...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
                    <p className="text-gray-600">Overview of your taxi company operations</p>
                </div>
                <div className="flex space-x-2">
                    {['7d', '30d', '90d'].map((p) => (
                        <button
                            key={p}
                            onClick={() => setPeriod(p)}
                            className={`px-3 py-2 text-sm font-medium rounded-md transition-colors duration-200 ${period === p
                                ? 'bg-primary-600 text-white'
                                : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-300'
                                }`}
                        >
                            {p === '7d' ? 'Last 7 Days' : p === '30d' ? 'Last 30 Days' : 'Last 90 Days'}
                        </button>
                    ))}
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard
                    title="Total Revenue"
                    value={processedData.kpis.revenue}
                    icon={CurrencyDollarIcon}
                    trend={dashboardData?.revenueTrend || null}
                    trendValue={dashboardData?.revenueTrendValue || null}
                    color="success"
                    format="currency"
                    isLoading={loading}
                />
                <StatCard
                    title="Completed Rides"
                    value={processedData.kpis.completedRides}
                    icon={CheckCircleIcon}
                    trend={dashboardData?.ridesTrend || null}
                    trendValue={dashboardData?.ridesTrendValue || null}
                    color="primary"
                    format="number"
                    isLoading={loading}
                />
                <StatCard
                    title="Active Drivers"
                    value={processedData.kpis.activeDrivers}
                    icon={UsersIcon}
                    trend={dashboardData?.driversTrend || null}
                    trendValue={dashboardData?.driversTrendValue || null}
                    color="primary"
                    format="number"
                    isLoading={loading}
                />
                <StatCard
                    title="Active Vehicles"
                    value={processedData.kpis.activeVehicles}
                    icon={TruckIcon}
                    trend={dashboardData?.vehiclesTrend || null}
                    trendValue={dashboardData?.vehiclesTrendValue || null}
                    color="primary"
                    format="number"
                    isLoading={loading}
                />
            </div>

            {/* Performance Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard
                    title="Acceptance Rate"
                    value={processedData.kpis.acceptanceRate}
                    icon={CheckCircleIcon}
                    color="success"
                    format="percentage"
                    isLoading={loading}
                />
                <StatCard
                    title="On-Time %"
                    value={processedData.kpis.onTimePercentage}
                    icon={ClockIcon}
                    color="primary"
                    format="percentage"
                    isLoading={loading}
                />
                <StatCard
                    title="Avg Wait Time"
                    value={processedData.kpis.averageWaitTime}
                    icon={ClockIcon}
                    color="warning"
                    format="time"
                    isLoading={loading}
                />
                <StatCard
                    title="Driver Utilization"
                    value={processedData.kpis.driverUtilization}
                    icon={ChartBarIcon}
                    color="primary"
                    format="percentage"
                    isLoading={loading}
                />
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                {/* Revenue Trend */}
                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Revenue Trend</h3>
                    {loading ? (
                        <div className="h-64 bg-gray-100 rounded animate-pulse flex items-center justify-center">
                            <div className="text-gray-400">Loading chart...</div>
                        </div>
                    ) : (
                        <ResponsiveContainer width="100%" height={250}>
                            <LineChart data={processedData.trends.revenueData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                                <XAxis
                                    dataKey="date"
                                    tickFormatter={(value) => new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                />
                                <YAxis tickFormatter={(value) => formatAmount(value)} />
                                <Tooltip
                                    formatter={(value) => [formatAmount(value), 'Revenue']}
                                    labelFormatter={(value) => new Date(value).toLocaleDateString()}
                                />
                                <Line
                                    type="monotone"
                                    dataKey="revenue"
                                    stroke="#3b82f6"
                                    strokeWidth={2}
                                    dot={{ fill: '#3b82f6', strokeWidth: 2, r: 4 }}
                                />
                            </LineChart>
                        </ResponsiveContainer>
                    )}
                </div>

                {/* Rides Overview */}
                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Rides Overview</h3>
                    {loading ? (
                        <div className="h-64 bg-gray-100 rounded animate-pulse flex items-center justify-center">
                            <div className="text-gray-400">Loading chart...</div>
                        </div>
                    ) : (
                        <ResponsiveContainer width="100%" height={250}>
                            <BarChart data={processedData.trends.ridesData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                                <XAxis
                                    dataKey="date"
                                    tickFormatter={(value) => new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                />
                                <YAxis />
                                <Tooltip
                                    labelFormatter={(value) => new Date(value).toLocaleDateString()}
                                />
                                <Bar dataKey="completed" fill="#22c55e" name="Completed" />
                                <Bar dataKey="cancelled" fill="#ef4444" name="Cancelled" />
                            </BarChart>
                        </ResponsiveContainer>
                    )}
                </div>

                {/* Fleet Status Distribution */}
                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Fleet Status</h3>
                    {loading ? (
                        <div className="h-64 bg-gray-100 rounded animate-pulse flex items-center justify-center">
                            <div className="text-gray-400">Loading chart...</div>
                        </div>
                    ) : (
                        <ResponsiveContainer width="100%" height={250}>
                            <PieChart>
                                <Pie
                                    data={fleetStatusData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={60}
                                    outerRadius={80}
                                    paddingAngle={5}
                                    dataKey="value"
                                >
                                    {fleetStatusData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.color} />
                                    ))}
                                </Pie>
                                <Tooltip />
                                <Legend />
                            </PieChart>
                        </ResponsiveContainer>
                    )}
                </div>
            </div>

            {/* Additional Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Hourly Distribution */}
                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Hourly Ride Distribution</h3>
                    {loading ? (
                        <div className="h-64 bg-gray-100 rounded animate-pulse flex items-center justify-center">
                            <div className="text-gray-400">Loading chart...</div>
                        </div>
                    ) : (
                        <ResponsiveContainer width="100%" height={250}>
                            <BarChart data={processedData.trends.hourlyData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                                <XAxis dataKey="hour" />
                                <YAxis />
                                <Tooltip />
                                <Bar dataKey="rides" fill="#3b82f6" radius={[2, 2, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    )}
                </div>

                {/* Driver Status Distribution */}
                <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Driver Status</h3>
                    {loading ? (
                        <div className="h-64 bg-gray-100 rounded animate-pulse flex items-center justify-center">
                            <div className="text-gray-400">Loading chart...</div>
                        </div>
                    ) : (
                        <ResponsiveContainer width="100%" height={250}>
                            <PieChart>
                                <Pie
                                    data={driverStatusData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={60}
                                    outerRadius={80}
                                    paddingAngle={5}
                                    dataKey="value"
                                >
                                    {driverStatusData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.color} />
                                    ))}
                                </Pie>
                                <Tooltip />
                                <Legend />
                            </PieChart>
                        </ResponsiveContainer>
                    )}
                </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-gray-900">Quick Actions</h3>
                    <button
                        onClick={refreshData}
                        disabled={loading}
                        className="text-sm text-blue-600 hover:text-blue-800 disabled:text-gray-400 disabled:cursor-not-allowed"
                    >
                        {loading ? 'Refreshing...' : 'Refresh Data'}
                    </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <button
                        onClick={() => navigate('/fleet')}
                        className="flex items-center justify-center space-x-2 px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                    >
                        <TruckIcon className="w-5 h-5" />
                        <span>Manage Fleet</span>
                    </button>
                    <button
                        onClick={() => navigate('/drivers')}
                        className="flex items-center justify-center space-x-2 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                    >
                        <UsersIcon className="w-5 h-5" />
                        <span>Manage Drivers</span>
                    </button>
                    <button
                        onClick={() => navigate('/reports')}
                        className="flex items-center justify-center space-x-2 px-4 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                    >
                        <ChartBarIcon className="w-5 h-5" />
                        <span>View Reports</span>
                    </button>
                    <button
                        onClick={() => navigate('/company')}
                        className="flex items-center justify-center space-x-2 px-4 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                    >
                        <InformationCircleIcon className="w-5 h-5" />
                        <span>Company Profile</span>
                    </button>
                </div>
            </div>

            {/* Real-time Status */}
            <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">System Status</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="flex items-center space-x-3">
                        <div className={`h-3 w-3 rounded-full ${companyData?.isActive ? 'bg-green-500' : 'bg-red-500'
                            }`}></div>
                        <span className="text-sm text-gray-600">
                            Company Status: {companyData?.isActive ? 'Active' : 'Inactive'}
                        </span>
                    </div>
                    <div className="flex items-center space-x-3">
                        <div className="h-3 w-3 rounded-full bg-blue-500"></div>
                        <span className="text-sm text-gray-600">
                            Last Updated: {new Date().toLocaleTimeString()}
                        </span>
                    </div>
                    <div className="flex items-center space-x-3">
                        <div className={`h-3 w-3 rounded-full ${processedData.kpis.activeDrivers > 0 ? 'bg-green-500' : 'bg-yellow-500'
                            }`}></div>
                        <span className="text-sm text-gray-600">
                            Service: {processedData.kpis.activeDrivers > 0 ? 'Online' : 'Limited'}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;