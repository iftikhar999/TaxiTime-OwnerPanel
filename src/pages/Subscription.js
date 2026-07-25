import React from 'react';
import toast from 'react-hot-toast';
import { CheckCircleIcon, ClockIcon, ExclamationTriangleIcon, SparklesIcon } from '@heroicons/react/24/outline';
import { subscriptionAPI } from '../services/api';

/**
 * Owner subscription / paywall page.
 *
 * Three responsibilities:
 *   1. Show current plan + days remaining (with status colour).
 *   2. List paid plans the owner can buy.
 *   3. On click → POST /owner/subscription/pay → redirect to Stripe Checkout.
 *      When Stripe redirects back with ?status=success&session_id=…
 *      we POST /confirm to extend the subscription.
 *
 * No Stripe SDK required client-side because we use Checkout's hosted
 * redirect flow.
 */
const STATUS_COPY = {
    NO_PLAN: { tone: 'red', label: 'No active plan', desc: 'Pick a plan below to activate your account.' },
    TRIAL_ACTIVE: { tone: 'blue', label: 'Free trial active', desc: 'You\'re on a free trial. Upgrade any time to keep your team going.' },
    TRIAL_EXPIRED: { tone: 'red', label: 'Trial expired', desc: 'Your free trial has ended. Pick a paid plan to restore access.' },
    ACTIVE: { tone: 'green', label: 'Subscription active', desc: 'Your subscription is in good standing.' },
    GRACE: { tone: 'amber', label: 'Renewal due soon', desc: 'Your subscription is about to expire. Renew now to avoid disruption.' },
    EXPIRED: { tone: 'red', label: 'Subscription expired', desc: 'Your team is locked out until you renew.' },
};

const TONE_BG = {
    red: 'bg-red-50 border-red-200 text-red-900',
    amber: 'bg-amber-50 border-amber-200 text-amber-900',
    blue: 'bg-blue-50 border-blue-200 text-blue-900',
    green: 'bg-green-50 border-green-200 text-green-900',
};

// Threshold (days) below which a renewal/change is allowed. Above
// this, the buy/renew buttons are disabled to prevent stacking
// purchases on top of an already-active subscription.
const RENEWAL_WINDOW_DAYS = 1;

const Subscription = () => {
    const [status, setStatus] = React.useState(null);
    const [plans, setPlans] = React.useState([]);
    const [invoices, setInvoices] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [paying, setPaying] = React.useState(null);

    const load = React.useCallback(async () => {
        try {
            setLoading(true);
            const [s, p, inv] = await Promise.all([
                subscriptionAPI.getStatus(),
                subscriptionAPI.getPlans().catch(() => []),
                subscriptionAPI.getInvoices().catch(() => []),
            ]);
            setStatus(s);
            setPlans(Array.isArray(p) ? p : []);
            setInvoices(Array.isArray(inv) ? inv : []);
        } catch (err) {
            toast.error('Failed to load subscription');
        } finally {
            setLoading(false);
        }
    }, []);

    React.useEffect(() => { load(); }, [load]);

    // Handle the redirect back from Stripe Checkout. The hosted page
    // sends ?status=success&session_id=... on success; we confirm with
    // the backend so it extends the subscription, then strip the
    // params from the URL to avoid double-confirming on refresh.
    React.useEffect(() => {
        const sp = new URLSearchParams(window.location.search);
        const checkoutStatus = sp.get('status');
        const sessionId = sp.get('session_id');
        if (checkoutStatus === 'cancelled') {
            toast('Payment cancelled', { icon: 'ℹ️' });
            const url = new URL(window.location.href);
            url.search = '';
            window.history.replaceState({}, '', url.toString());
            return;
        }
        if (checkoutStatus !== 'success' || !sessionId) return;

        (async () => {
            try {
                await subscriptionAPI.confirm(sessionId);
                toast.success('Payment confirmed — subscription extended');
                const url = new URL(window.location.href);
                url.search = '';
                window.history.replaceState({}, '', url.toString());
                load();
            } catch (err) {
                const msg = err?.response?.data?.message || err?.message || 'Failed to confirm payment';
                toast.error(msg);
            }
        })();
    }, [load]);

    const handleBuy = async (planId) => {
        try {
            setPaying(planId);
            const returnUrl = `${window.location.origin}/subscription`;
            const { checkoutUrl } = await subscriptionAPI.startCheckout(planId, returnUrl);
            if (!checkoutUrl) throw new Error('No checkout URL returned');
            window.location.href = checkoutUrl;
        } catch (err) {
            const msg = err?.response?.data?.message || err?.message || 'Failed to start checkout';
            toast.error(msg);
            setPaying(null);
        }
    };

    if (loading && !status) {
        return (
            <div className="flex justify-center items-center py-24">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-600"></div>
            </div>
        );
    }

    const copy = STATUS_COPY[status?.status] || STATUS_COPY.NO_PLAN;
    const formatAmount = (amount, ccy) => {
        const c = ccy || status?.currency || 'USD';
        return `${c} ${Number(amount || 0).toFixed(2)}`;
    };

    return (
        <div className="space-y-6 max-w-5xl mx-auto">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold text-gray-900">Subscription</h1>
                <p className="text-gray-600 text-sm">Manage your plan, see your renewal date, and upgrade.</p>
            </div>

            {/* Current status */}
            <div className={`border rounded-lg p-5 ${TONE_BG[copy.tone]}`}>
                <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="flex items-start gap-3">
                        {copy.tone === 'red' || copy.tone === 'amber'
                            ? <ExclamationTriangleIcon className="w-6 h-6 mt-0.5" />
                            : <CheckCircleIcon className="w-6 h-6 mt-0.5" />}
                        <div>
                            <p className="font-semibold">{copy.label}</p>
                            <p className="text-sm mt-1 opacity-90">{copy.desc}</p>
                            {status?.plan && (
                                <p className="text-sm mt-2">
                                    Current plan: <span className="font-medium">{status.plan.name}</span>
                                    {status.isTrial && (
                                        <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-100 text-blue-700">FREE TRIAL · ONE-TIME</span>
                                    )}
                                    {status.plan.price > 0 && (
                                        <> · {formatAmount(status.plan.price)}/{(status.plan.billingCycle || 'monthly').toLowerCase()}</>
                                    )}
                                </p>
                            )}
                        </div>
                    </div>
                    {status?.endDate && (
                        <div className="text-right text-sm">
                            <div className="flex items-center gap-1 justify-end">
                                <ClockIcon className="w-4 h-4" />
                                <span>{status.daysRemaining} day{status.daysRemaining === 1 ? '' : 's'} remaining</span>
                            </div>
                            <p className="opacity-75 text-xs">
                                {status.trialActive ? 'Trial ends' : 'Renews'} on {new Date(status.endDate).toLocaleDateString()}
                            </p>
                        </div>
                    )}
                </div>
            </div>

            {/* Plans grid */}
            <div>
                <h2 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <SparklesIcon className="w-5 h-5 text-primary-600" />
                    Available plans
                </h2>
                {/* Renewal-window rule. While a subscription is active
                    with more than RENEWAL_WINDOW_DAYS left, all buy
                    buttons stay disabled — owner can't stack a second
                    purchase on top of an already-paid period. The
                    window opens once they're inside the last day. */}
                {(() => {
                    const renewalOpen = !!status && (status.locked || (status.daysRemaining ?? Infinity) <= RENEWAL_WINDOW_DAYS);
                    return !renewalOpen ? (
                        <div className="mb-3 text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded px-3 py-2">
                            Renewals and plan changes open in the last {RENEWAL_WINDOW_DAYS} day before your current subscription expires
                            {status?.endDate ? ` — currently ${status.daysRemaining} day${status.daysRemaining === 1 ? '' : 's'} remaining (renews ${new Date(status.endDate).toLocaleDateString()}).` : '.'}
                        </div>
                    ) : null;
                })()}
                {plans.length === 0 ? (
                    <div className="bg-white border border-gray-200 rounded-lg p-8 text-center text-gray-500">
                        No paid plans available yet. Contact support to provision your account.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {plans.map((p) => {
                            const isCurrent = status?.plan?.id === p.id && !status?.trialActive;
                            const renewalOpen = !!status && (status.locked || (status.daysRemaining ?? Infinity) <= RENEWAL_WINDOW_DAYS);
                            const buttonDisabled = paying === p.id || isCurrent || !renewalOpen;
                            return (
                                <div key={p.id} className={`bg-white border border-gray-200 rounded-lg p-5 flex flex-col ${!renewalOpen && !isCurrent ? 'opacity-60' : ''}`}>
                                    <h3 className="font-semibold text-gray-900">{p.name}</h3>
                                    <p className="text-sm text-gray-600 mt-1">{p.description}</p>
                                    <div className="mt-3">
                                        <span className="text-2xl font-bold text-gray-900">{p.price > 0 ? formatAmount(p.price) : 'Free'}</span>
                                        <span className="text-sm text-gray-500">/{(p.billingCycle || 'monthly').toLowerCase().replace('weekly', 'week').replace('monthly', 'month').replace('quarterly', 'quarter').replace('annually', 'year')}</span>
                                    </div>
                                    <ul className="mt-3 space-y-1 text-sm text-gray-700 flex-1">
                                        <li>· {p.vehicleLimit > 0 ? `${p.vehicleLimit} vehicles` : 'Unlimited vehicles'}</li>
                                        <li>· {p.driverLimit > 0 ? `${p.driverLimit} drivers` : 'Unlimited drivers'}</li>
                                        <li>· {p.dispatcherLimit > 0 ? `${p.dispatcherLimit} dispatchers` : 'Unlimited dispatchers'}</li>
                                    </ul>
                                    <button
                                        disabled={buttonDisabled}
                                        onClick={() => handleBuy(p.id)}
                                        title={!renewalOpen && !isCurrent ? `Available in the last ${RENEWAL_WINDOW_DAYS} day before expiry` : ''}
                                        className={`mt-4 w-full px-4 py-2 rounded-md text-sm font-semibold ${isCurrent
                                            ? 'bg-green-100 text-green-700 cursor-default'
                                            : paying === p.id
                                                ? 'bg-gray-200 text-gray-500 cursor-wait'
                                                : !renewalOpen
                                                    ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                                    : 'bg-primary-600 text-white hover:bg-primary-700'
                                            }`}
                                    >
                                        {isCurrent
                                            ? 'Current plan'
                                            : paying === p.id
                                                ? 'Redirecting…'
                                                : !renewalOpen
                                                    ? 'Locked until renewal window'
                                                    : 'Buy / renew'}
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Invoices & Purchase History — every plan assignment and
                Stripe purchase, oldest at the bottom. The free trial is
                included as a $0 row so the timeline is complete. */}
            <div>
                <h2 className="font-semibold text-gray-900 mb-3">Invoices & Purchase History</h2>
                {invoices.length === 0 ? (
                    <div className="bg-white border border-gray-200 rounded-lg p-6 text-center text-sm text-gray-500">
                        No invoices yet. Your first one will appear here once a plan is assigned.
                    </div>
                ) : (
                    <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Date</th>
                                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Plan</th>
                                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Period</th>
                                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Amount</th>
                                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {invoices.map((inv) => (
                                    <tr key={inv.id} className="hover:bg-gray-50">
                                        <td className="px-4 py-2 text-sm text-gray-900">
                                            {inv.paidAt
                                                ? new Date(inv.paidAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
                                                : new Date(inv.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                                        </td>
                                        <td className="px-4 py-2 text-sm text-gray-900">
                                            {inv.plan}
                                            {inv.isTrial && (
                                                <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-100 text-blue-700">FREE TRIAL</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-2 text-xs text-gray-500">
                                            {new Date(inv.periodStart).toLocaleDateString()} → {new Date(inv.periodEnd).toLocaleDateString()}
                                        </td>
                                        <td className="px-4 py-2 text-sm font-semibold text-gray-900">
                                            {inv.isTrial ? 'Free' : `${inv.currency || 'USD'} ${inv.amount.toFixed(2)}`}
                                        </td>
                                        <td className="px-4 py-2">
                                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${inv.status === 'PAID' ? 'bg-green-100 text-green-800' :
                                                inv.status === 'TRIAL' ? 'bg-blue-100 text-blue-800' :
                                                    inv.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                                                        'bg-gray-100 text-gray-700'
                                                }`}>
                                                {inv.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Subscription;
