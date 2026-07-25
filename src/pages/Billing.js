import React, { useState, useEffect } from 'react';
import {
    CreditCardIcon,
    BanknotesIcon,
    DocumentTextIcon,
    CalendarDaysIcon,
    ChartBarIcon,
    ArrowDownTrayIcon,
    EyeIcon
} from '@heroicons/react/24/outline';
import { Card, Button, LoadingSpinner, StatusBadge, FormSelect, Modal } from '../components/ui';
import { billingAPI } from '../services/api';
import { formatAmount, useCurrency } from '../utils/currency';
import toast from 'react-hot-toast';

const Billing = () => {
    // Subscribe so a currency change (in Settings) reformats this page's
    // numbers without needing a full reload.
    useCurrency();
    const [invoices, setInvoices] = useState([]);
    const [payouts, setPayouts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedPeriod, setSelectedPeriod] = useState('current');
    const [showInvoiceModal, setShowInvoiceModal] = useState(false);
    const [selectedInvoice, setSelectedInvoice] = useState(null);
    const [stats, setStats] = useState({
        totalEarnings: 0,
        pendingPayouts: 0,
        completedPayouts: 0,
        totalInvoices: 0
    });

    useEffect(() => {
        loadBillingData();
    }, [selectedPeriod]);

    const loadBillingData = async () => {
        try {
            setLoading(true);
            const [invoicesData, payoutsData, statsData] = await Promise.all([
                billingAPI.getInvoices(selectedPeriod).catch(() => ({ data: [] })),
                billingAPI.getPayouts(selectedPeriod).catch(() => ({ data: [] })),
                billingAPI.getStats(selectedPeriod).catch(() => null)
            ]);

            setInvoices(invoicesData?.data || []);
            setPayouts(payoutsData?.data || []);

            if (statsData) {
                setStats({
                    totalEarnings: statsData.totalEarnings || 0,
                    pendingPayouts: statsData.pendingPayouts || 0,
                    completedPayouts: statsData.completedPayouts || 0,
                    totalInvoices: statsData.totalInvoices || 0,
                    totalCommission: statsData.totalCommission || 0,
                    rideCount: statsData.rideCount || 0,
                    commissionRate: statsData.commissionRate || 0,
                });
            } else {
                // Fallback calculation from payouts data
                const totalEarnings = payoutsData?.data?.reduce((sum, payout) => sum + (payout.totalRideValue || payout.amount || 0), 0) || 0;
                const pendingPayouts = payoutsData?.data?.filter(p => p.status === 'PENDING' || p.status === 'LIVE')?.length || 0;
                const completedPayouts = payoutsData?.data?.filter(p => p.status === 'PAID' || p.status === 'COMPLETED')?.length || 0;

                setStats({
                    totalEarnings,
                    pendingPayouts,
                    completedPayouts,
                    totalInvoices: invoicesData?.data?.length || 0
                });
            }
        } catch (error) {
            toast.error('Failed to load billing data');
            console.error('Billing data error:', error);
        } finally {
            setLoading(false);
        }
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'PAID': case 'COMPLETED': return 'success';
            case 'PENDING': return 'warning';
            case 'OVERDUE': case 'FAILED': return 'danger';
            default: return 'secondary';
        }
    };

    // Use the app-wide currency util so this page renders the company's
    // billing currency code (QAR / NZD / USD) instead of the hardcoded
    // NZD that was here originally. Subscribed via useCurrency() at the
    // top of the component so updates re-render the table.
    const formatCurrency = (amount) => formatAmount(amount);

    const formatDate = (date) => {
        return new Date(date).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    const openInvoiceModal = (invoice) => {
        setSelectedInvoice(invoice);
        setShowInvoiceModal(true);
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Billing & Payouts</h1>
                    <p className="text-gray-600">Manage your financial transactions and payouts</p>
                </div>
                <div className="flex items-center space-x-4">
                    <FormSelect
                        value={selectedPeriod}
                        onChange={(e) => setSelectedPeriod(e.target.value)}
                    >
                        <option value="current">Current Month</option>
                        <option value="last30">Last 30 Days</option>
                        <option value="last90">Last 90 Days</option>
                        <option value="year">This Year</option>
                    </FormSelect>
                    <Button variant="primary" icon={<ArrowDownTrayIcon className="w-5 h-5" />}>
                        Export
                    </Button>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <Card>
                    <div className="flex items-center">
                        <BanknotesIcon className="w-8 h-8 text-green-600" />
                        <div className="ml-4">
                            <p className="text-sm font-medium text-gray-600">Total Earnings</p>
                            <p className="text-2xl font-bold text-gray-900">{formatCurrency(stats.totalEarnings)}</p>
                        </div>
                    </div>
                </Card>
                <Card>
                    <div className="flex items-center">
                        <CreditCardIcon className="w-8 h-8 text-blue-600" />
                        <div className="ml-4">
                            <p className="text-sm font-medium text-gray-600">Pending Payouts</p>
                            <p className="text-2xl font-bold text-gray-900">{stats.pendingPayouts}</p>
                        </div>
                    </div>
                </Card>
                <Card>
                    <div className="flex items-center">
                        <ChartBarIcon className="w-8 h-8 text-purple-600" />
                        <div className="ml-4">
                            <p className="text-sm font-medium text-gray-600">Completed Payouts</p>
                            <p className="text-2xl font-bold text-gray-900">{stats.completedPayouts}</p>
                        </div>
                    </div>
                </Card>
                <Card>
                    <div className="flex items-center">
                        <DocumentTextIcon className="w-8 h-8 text-orange-600" />
                        <div className="ml-4">
                            <p className="text-sm font-medium text-gray-600">Total Invoices</p>
                            <p className="text-2xl font-bold text-gray-900">{stats.totalInvoices}</p>
                        </div>
                    </div>
                </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Invoices Section */}
                <Card>
                    <div className="p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-semibold text-gray-900">Recent Invoices</h2>
                            <DocumentTextIcon className="w-5 h-5 text-gray-400" />
                        </div>

                        {loading ? (
                            <div className="text-center py-8">
                                <LoadingSpinner size="large" />
                                <p className="mt-4 text-gray-600">Loading invoices...</p>
                            </div>
                        ) : invoices.length === 0 ? (
                            <div className="text-center py-8">
                                <DocumentTextIcon className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                                <p className="text-gray-600">No invoices found</p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {invoices.slice(0, 5).map((invoice) => (
                                    <div key={invoice.id} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                                        <div className="flex items-center space-x-3">
                                            <DocumentTextIcon className="w-8 h-8 text-gray-400" />
                                            <div>
                                                <p className="font-medium text-gray-900">{invoice.invoiceNumber || invoice.number || invoice.id}</p>
                                                <p className="text-sm text-gray-500">{formatDate(invoice.createdAt)}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center space-x-3">
                                            <div className="text-right">
                                                <p className="font-medium text-gray-900">{formatCurrency(invoice.amount)}</p>
                                                <StatusBadge variant={getStatusColor(invoice.status)}>
                                                    {invoice.status}
                                                </StatusBadge>
                                            </div>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => openInvoiceModal(invoice)}
                                                icon={<EyeIcon className="w-4 h-4" />}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </Card>

                {/* Payouts Section */}
                <Card>
                    <div className="p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-semibold text-gray-900">Recent Payouts</h2>
                            <BanknotesIcon className="w-5 h-5 text-gray-400" />
                        </div>

                        {loading ? (
                            <div className="text-center py-8">
                                <LoadingSpinner size="large" />
                                <p className="mt-4 text-gray-600">Loading payouts...</p>
                            </div>
                        ) : payouts.length === 0 ? (
                            <div className="text-center py-8">
                                <BanknotesIcon className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                                <p className="text-gray-600">No payouts found</p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {payouts.slice(0, 5).map((payout) => (
                                    <div key={payout.id} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                                        <div className="flex items-center space-x-3">
                                            <BanknotesIcon className="w-8 h-8 text-green-600" />
                                            <div>
                                                <p className="font-medium text-gray-900">{payout.driverName || `Driver ${payout.driverId?.slice(0,8) || ''}`}</p>
                                                <p className="text-sm text-gray-500">{payout.rides || 0} rides · {formatDate(payout.createdAt)}</p>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <p className="font-medium text-gray-900">{formatCurrency(payout.amount)}</p>
                                            <StatusBadge variant={getStatusColor(payout.status)}>
                                                {payout.status}
                                            </StatusBadge>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </Card>
            </div>

            {/* Invoice Details Modal */}
            <Modal
                isOpen={showInvoiceModal}
                onClose={() => setShowInvoiceModal(false)}
                title={`Invoice ${selectedInvoice?.invoiceNumber || selectedInvoice?.number || selectedInvoice?.id || ''}`}
                size="large"
            >
                {selectedInvoice && (
                    <div className="space-y-6">
                        <div className="grid grid-cols-2 gap-6">
                            <div>
                                <h3 className="text-sm font-medium text-gray-900 mb-2">Invoice Details</h3>
                                <div className="space-y-2 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-gray-600">Date:</span>
                                        <span className="text-gray-900">{formatDate(selectedInvoice.createdAt)}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-600">Due Date:</span>
                                        <span className="text-gray-900">{formatDate(selectedInvoice.dueDate)}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-600">Status:</span>
                                        <StatusBadge variant={getStatusColor(selectedInvoice.status)}>
                                            {selectedInvoice.status}
                                        </StatusBadge>
                                    </div>
                                </div>
                            </div>
                            <div>
                                <h3 className="text-sm font-medium text-gray-900 mb-2">Amount Details</h3>
                                <div className="space-y-2 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-gray-600">Subtotal:</span>
                                        <span className="text-gray-900">{formatCurrency(selectedInvoice.subtotal)}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-600">Tax:</span>
                                        <span className="text-gray-900">{formatCurrency(selectedInvoice.tax)}</span>
                                    </div>
                                    <div className="flex justify-between font-medium">
                                        <span className="text-gray-900">Total:</span>
                                        <span className="text-gray-900">{formatCurrency(selectedInvoice.amount)}</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end space-x-3 pt-6 border-t">
                            <Button variant="secondary" onClick={() => setShowInvoiceModal(false)}>
                                Close
                            </Button>
                            <Button variant="primary" icon={<ArrowDownTrayIcon className="w-4 h-4" />}>
                                Download PDF
                            </Button>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
};

export default Billing;