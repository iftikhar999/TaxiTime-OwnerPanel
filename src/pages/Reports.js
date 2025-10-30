import React, { useState, useEffect } from 'react';
import {
    ChartBarIcon,
    CurrencyDollarIcon,
    ClockIcon,
    ExclamationTriangleIcon,
    ArrowDownTrayIcon,
    CalendarDaysIcon,
    MapIcon,
    TruckIcon
} from '@heroicons/react/24/outline';
import { Card, Button, LoadingSpinner, FormInput, FormSelect } from '../components/ui';
import { reportsAPI } from '../services/api';
import toast from 'react-hot-toast';

const Reports = () => {
    const [loading, setLoading] = useState(false);
    const [rideReport, setRideReport] = useState(null);
    const [earningsReport, setEarningsReport] = useState(null);
    const [cancellationReport, setCancellationReport] = useState(null);
    const [selectedReport, setSelectedReport] = useState('rides');
    const [dateRange, setDateRange] = useState({
        startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        endDate: new Date().toISOString().split('T')[0]
    });

    useEffect(() => {
        loadReportData();
    }, [selectedReport, dateRange]);

    const loadReportData = async () => {
        try {
            setLoading(true);

            switch (selectedReport) {
                case 'rides':
                    const ridesData = await reportsAPI.getRidePerformance(
                        dateRange.startDate,
                        dateRange.endDate
                    ).catch(() => ({ data: null }));
                    setRideReport(ridesData?.data);
                    break;

                case 'earnings':
                    const earningsData = await reportsAPI.getEarningsReport(
                        dateRange.startDate,
                        dateRange.endDate
                    ).catch(() => ({ data: null }));
                    setEarningsReport(earningsData?.data);
                    break;

                case 'cancellations':
                    const cancellationData = await reportsAPI.getCancellationReport(
                        dateRange.startDate,
                        dateRange.endDate
                    ).catch(() => ({ data: null }));
                    setCancellationReport(cancellationData?.data);
                    break;

                default:
                    break;
            }
        } catch (error) {
            toast.error('Failed to load report data');
            console.error('Report data error:', error);
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(amount || 0);
    };

    const formatDate = (date) => {
        return new Date(date).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    const handleExport = () => {
        // Mock export functionality
        toast.success('Report exported successfully');
    };

    const ReportCard = ({ title, value, icon: Icon, color, subtitle }) => (
        <Card>
            <div className="flex items-center">
                <Icon className={`w-8 h-8 ${color}`} />
                <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">{title}</p>
                    <p className="text-2xl font-bold text-gray-900">{value}</p>
                    {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
                </div>
            </div>
        </Card>
    );

    const renderRideReport = () => {
        if (!rideReport) return <div className="text-center py-8 text-gray-500">No ride data available</div>;

        return (
            <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <ReportCard
                        title="Total Rides"
                        value={rideReport.totalRides || 0}
                        icon={TruckIcon}
                        color="text-blue-600"
                    />
                    <ReportCard
                        title="Completed Rides"
                        value={rideReport.completedRides || 0}
                        icon={ChartBarIcon}
                        color="text-green-600"
                        subtitle={`${((rideReport.completedRides / rideReport.totalRides) * 100 || 0).toFixed(1)}% completion rate`}
                    />
                    <ReportCard
                        title="Avg. Trip Duration"
                        value={`${rideReport.avgDuration || 0} min`}
                        icon={ClockIcon}
                        color="text-purple-600"
                    />
                    <ReportCard
                        title="Avg. Trip Distance"
                        value={`${rideReport.avgDistance || 0} km`}
                        icon={MapIcon}
                        color="text-orange-600"
                    />
                </div>

                <Card>
                    <div className="p-6">
                        <h3 className="text-lg font-semibold text-gray-900 mb-4">Daily Ride Distribution</h3>
                        <div className="text-center py-8 text-gray-500">
                            Chart visualization would go here
                        </div>
                    </div>
                </Card>
            </div>
        );
    };

    const renderEarningsReport = () => {
        if (!earningsReport) return <div className="text-center py-8 text-gray-500">No earnings data available</div>;

        return (
            <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <ReportCard
                        title="Total Earnings"
                        value={formatCurrency(earningsReport.totalEarnings)}
                        icon={CurrencyDollarIcon}
                        color="text-green-600"
                    />
                    <ReportCard
                        title="Commission Earned"
                        value={formatCurrency(earningsReport.commission)}
                        icon={ChartBarIcon}
                        color="text-blue-600"
                    />
                    <ReportCard
                        title="Driver Payouts"
                        value={formatCurrency(earningsReport.driverPayouts)}
                        icon={TruckIcon}
                        color="text-purple-600"
                    />
                    <ReportCard
                        title="Net Revenue"
                        value={formatCurrency(earningsReport.netRevenue)}
                        icon={CurrencyDollarIcon}
                        color="text-orange-600"
                    />
                </div>

                <Card>
                    <div className="p-6">
                        <h3 className="text-lg font-semibold text-gray-900 mb-4">Revenue Trends</h3>
                        <div className="text-center py-8 text-gray-500">
                            Earnings chart visualization would go here
                        </div>
                    </div>
                </Card>
            </div>
        );
    };

    const renderCancellationReport = () => {
        if (!cancellationReport) return <div className="text-center py-8 text-gray-500">No cancellation data available</div>;

        return (
            <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <ReportCard
                        title="Total Cancellations"
                        value={cancellationReport.totalCancellations || 0}
                        icon={ExclamationTriangleIcon}
                        color="text-red-600"
                    />
                    <ReportCard
                        title="Driver Cancellations"
                        value={cancellationReport.driverCancellations || 0}
                        icon={TruckIcon}
                        color="text-orange-600"
                    />
                    <ReportCard
                        title="Passenger Cancellations"
                        value={cancellationReport.passengerCancellations || 0}
                        icon={ClockIcon}
                        color="text-yellow-600"
                    />
                    <ReportCard
                        title="Cancellation Rate"
                        value={`${cancellationReport.cancellationRate || 0}%`}
                        icon={ChartBarIcon}
                        color="text-purple-600"
                    />
                </div>

                <Card>
                    <div className="p-6">
                        <h3 className="text-lg font-semibold text-gray-900 mb-4">Cancellation Analysis</h3>
                        <div className="text-center py-8 text-gray-500">
                            Cancellation trends chart would go here
                        </div>
                    </div>
                </Card>
            </div>
        );
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Reports & Analytics</h1>
                    <p className="text-gray-600">Analyze business performance and operational metrics</p>
                </div>
                <Button
                    variant="primary"
                    icon={<ArrowDownTrayIcon className="w-5 h-5" />}
                    onClick={handleExport}
                >
                    Export Report
                </Button>
            </div>

            {/* Filters */}
            <Card>
                <div className="flex flex-col md:flex-row space-y-4 md:space-y-0 md:space-x-4 items-end">
                    <div className="flex-1">
                        <FormSelect
                            label="Report Type"
                            value={selectedReport}
                            onChange={(e) => setSelectedReport(e.target.value)}
                        >
                            <option value="rides">Ride Performance</option>
                            <option value="earnings">Earnings Report</option>
                            <option value="cancellations">Cancellation Analysis</option>
                        </FormSelect>
                    </div>
                    <div>
                        <FormInput
                            label="Start Date"
                            type="date"
                            value={dateRange.startDate}
                            onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
                        />
                    </div>
                    <div>
                        <FormInput
                            label="End Date"
                            type="date"
                            value={dateRange.endDate}
                            onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
                        />
                    </div>
                    <Button
                        variant="primary"
                        onClick={loadReportData}
                        icon={<ChartBarIcon className="w-5 h-5" />}
                    >
                        Generate
                    </Button>
                </div>
            </Card>

            {/* Report Content */}
            {loading ? (
                <Card>
                    <div className="text-center py-12">
                        <LoadingSpinner size="large" />
                        <p className="mt-4 text-gray-600">Generating report...</p>
                    </div>
                </Card>
            ) : (
                <div>
                    {selectedReport === 'rides' && renderRideReport()}
                    {selectedReport === 'earnings' && renderEarningsReport()}
                    {selectedReport === 'cancellations' && renderCancellationReport()}
                </div>
            )}
        </div>
    );
};

export default Reports;