import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ExclamationTriangleIcon, ClockIcon } from '@heroicons/react/24/outline';
import { subscriptionAPI } from '../services/api';

/**
 * Sticky banner above every owner-panel page. Polls subscription status
 * and renders one of three forms:
 *   - locked (TRIAL_EXPIRED / EXPIRED / NO_PLAN) → red, must-pay
 *   - GRACE (≤5 days left)                       → amber, "renew soon"
 *   - ACTIVE / TRIAL_ACTIVE > 5 days             → no banner
 *
 * The banner persists until the owner pays — the paywall page links here.
 */
const SubscriptionBanner = () => {
    const [sub, setSub] = React.useState(null);
    const location = useLocation();
    const navigate = useNavigate();

    React.useEffect(() => {
        let alive = true;
        const load = async () => {
            try {
                const data = await subscriptionAPI.getStatus();
                if (alive) setSub(data);
            } catch (_e) { /* silent — banner just hides */ }
        };
        load();
        // Refresh hourly so the days-remaining ticks down without a reload.
        const t = setInterval(load, 60 * 60 * 1000);
        return () => { alive = false; clearInterval(t); };
    }, []);

    // Hard-redirect to /subscription on every navigation when locked.
    // Backend already returns 403 for non-subscription routes, but the
    // client-side redirect avoids the user staring at empty-state pages
    // they can't fix until they pay.
    React.useEffect(() => {
        if (sub?.locked && !location.pathname.startsWith('/subscription')) {
            navigate('/subscription', { replace: true });
        }
    }, [sub, location.pathname, navigate]);

    if (!sub) return null;

    if (sub.locked) {
        const reason = sub.status === 'TRIAL_EXPIRED'
            ? 'Your free trial has ended.'
            : sub.status === 'EXPIRED'
                ? 'Your subscription has expired.'
                : 'Your company has no active subscription.';
        return (
            <div className="bg-red-600 text-white px-4 py-3 flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-3">
                    <ExclamationTriangleIcon className="h-5 w-5 flex-shrink-0" />
                    <div>
                        <p className="font-semibold text-sm">{reason}</p>
                        <p className="text-xs opacity-90">
                            Drivers and dispatchers in your company are blocked from logging in until you upgrade.
                        </p>
                    </div>
                </div>
                <Link
                    to="/subscription"
                    className="bg-white text-red-700 px-4 py-1.5 rounded text-sm font-semibold hover:bg-red-50"
                >
                    Upgrade now →
                </Link>
            </div>
        );
    }

    if (sub.status === 'GRACE') {
        return (
            <div className="bg-amber-500 text-white px-4 py-3 flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-3">
                    <ClockIcon className="h-5 w-5 flex-shrink-0" />
                    <div>
                        <p className="font-semibold text-sm">
                            {sub.daysRemaining} day{sub.daysRemaining === 1 ? '' : 's'} left on your subscription.
                        </p>
                        <p className="text-xs opacity-90">
                            Renew now to avoid disruption — your team will be locked out when it expires.
                        </p>
                    </div>
                </div>
                <Link
                    to="/subscription"
                    className="bg-white text-amber-700 px-4 py-1.5 rounded text-sm font-semibold hover:bg-amber-50"
                >
                    Renew →
                </Link>
            </div>
        );
    }

    // TRIAL_ACTIVE banner — gentler, just informational.
    if (sub.status === 'TRIAL_ACTIVE' && sub.daysRemaining <= 5) {
        return (
            <div className="bg-blue-600 text-white px-4 py-3 flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-3">
                    <ClockIcon className="h-5 w-5 flex-shrink-0" />
                    <div>
                        <p className="font-semibold text-sm">
                            {sub.daysRemaining} day{sub.daysRemaining === 1 ? '' : 's'} left on your free trial.
                        </p>
                        <p className="text-xs opacity-90">Pick a plan to continue without interruption.</p>
                    </div>
                </div>
                <Link
                    to="/subscription"
                    className="bg-white text-blue-700 px-4 py-1.5 rounded text-sm font-semibold hover:bg-blue-50"
                >
                    Upgrade →
                </Link>
            </div>
        );
    }

    return null;
};

export default SubscriptionBanner;
