import {
    ArrowRightOnRectangleIcon,
    BanknotesIcon,
    Bars3Icon,
    BellIcon,
    BoltIcon,
    BuildingOfficeIcon,
    ChartBarIcon,
    Cog6ToothIcon,
    CreditCardIcon,
    DocumentCheckIcon,
    SparklesIcon,
    GlobeAltIcon,
    HomeIcon,
    MapIcon,
    TagIcon,
    TruckIcon,
    UsersIcon,
    XMarkIcon
} from '@heroicons/react/24/outline';
import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { authAPI } from '../services/api';
import SubscriptionBanner from './SubscriptionBanner';

const Layout = ({ children, onLogout }) => {
    const location = useLocation();
    const navigate = useNavigate();
    const { user, updateUser, isAuthenticated } = useAuth();
    const [sidebarOpen, setSidebarOpen] = React.useState(false);
    const [profileLoading, setProfileLoading] = React.useState(!user);

    // Normalize whatever the auth context holds into the shape the sidebar expects.
    const userProfile = React.useMemo(() => {
        if (!user) return null;
        const first = user.firstName || '';
        const last = user.lastName || '';
        const name = user.name || `${first} ${last}`.trim() || user.email || 'User';
        return {
            name,
            email: user.email || '',
            company: user.company?.name || user.company?.brandName || user.companyName || '',
            avatar: user.avatar || user.avatarUrl || null,
        };
    }, [user]);

    React.useEffect(() => {
        // AuthContext already fetches /auth/profile on mount; only re-fetch if missing
        // (e.g. context was cleared but caller still rendered the layout).
        let cancelled = false;
        if (user) {
            setProfileLoading(false);
            return () => { cancelled = true; };
        }
        const loadProfile = async () => {
            try {
                setProfileLoading(true);
                const profile = await authAPI.getProfile();
                if (cancelled) return;
                const fresh = profile?.user || profile;
                if (fresh) updateUser(fresh);
            } catch (error) {
                if (cancelled) return;
                // Graceful fallback: 401 -> redirect to login.
                const status = error?.response?.status;
                if (status === 401 || status === 403) {
                    localStorage.removeItem('ownerToken');
                    navigate('/login', { replace: true });
                    return;
                }
                console.error('Failed to load profile:', error);
            } finally {
                if (!cancelled) setProfileLoading(false);
            }
        };
        if (isAuthenticated) loadProfile();
        else setProfileLoading(false);
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const navigation = [
        // `tour` key is used by OnboardingTour — matches data-tour attribute
        // on the rendered link, which the tour overlay uses to anchor its
        // tooltip. Keep it stable; missing tour key simply means the step
        // won't target this item.
        // Grouped for clarity — sections render with a small heading
        // above each block in the sidebar. Order within a group is the
        // workflow order an operator typically moves through.
        { section: 'Overview', items: [
            { name: 'Dashboard', href: '/dashboard', icon: HomeIcon, tour: 'dashboard' },
        ]},
        { section: 'Company', items: [
            { name: 'Company Profile', href: '/company', icon: BuildingOfficeIcon, tour: 'company' },
            { name: 'Compliance (KYC)', href: '/compliance', icon: DocumentCheckIcon, tour: 'compliance' },
            { name: 'Subscription', href: '/subscription', icon: SparklesIcon, tour: 'subscription' },
        ]},
        { section: 'Operations', items: [
            { name: 'Drivers', href: '/drivers', icon: UsersIcon, tour: 'drivers' },
            { name: 'Fleet', href: '/fleet', icon: TruckIcon, tour: 'fleet' },
            { name: 'Ride Activity', href: '/rides', icon: BoltIcon, tour: 'rides' },
        ]},
        // "Zones & Tariffs" hosts BOTH zone-bound (legacy, dispatch/driver)
        // tariffs AND customer-bound pricing under one page via sub-tabs.
        { section: 'Pricing & Zones', items: [
            { name: 'Zones & Tariffs', href: '/zones', icon: MapIcon, tour: 'zones' },
            { name: 'Promo Codes', href: '/promo-codes', icon: TagIcon, tour: 'promo-codes' },
        ]},
        { section: 'Finance', items: [
            { name: 'Driver Earnings', href: '/driver-earnings', icon: BanknotesIcon, tour: 'driver-earnings' },
            { name: 'Billing & Payouts', href: '/billing', icon: CreditCardIcon, tour: 'billing' },
            { name: 'Reports', href: '/reports', icon: ChartBarIcon, tour: 'reports' },
        ]},
        { section: 'System', items: [
            { name: 'Settings', href: '/settings', icon: Cog6ToothIcon, tour: 'settings' },
        ]},
        // Payments & Regional sidebar entry removed earlier — Stripe
        // credentials are now managed per-company in Super Admin → Companies.
    ];

    const isActive = (href) => location.pathname === href;

    return (
        <div className="h-screen flex overflow-hidden bg-gray-100">
            {/* Mobile sidebar backdrop */}
            {sidebarOpen && (
                <div
                    className="fixed inset-0 flex z-40 md:hidden"
                    onClick={() => setSidebarOpen(false)}
                >
                    <div className="fixed inset-0 bg-gray-600 bg-opacity-75" />
                </div>
            )}

            {/* Sidebar */}
            <div className={`
        fixed inset-y-0 left-0 flex flex-col z-50 w-64 bg-white shadow-lg transform transition-transform duration-300 ease-in-out
        md:translate-x-0 md:static md:inset-0
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
                {/* Sidebar header */}
                <div className="flex items-center justify-between flex-shrink-0 px-6 py-4 border-b border-gray-200">
                    <div className="flex items-center">
                        <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
                            <span className="text-white font-bold text-sm">AB</span>
                        </div>
                        <span className="ml-3 text-lg font-semibold text-gray-900">Owner Panel</span>
                    </div>
                    <button
                        className="md:hidden text-gray-500 hover:text-gray-700"
                        onClick={() => setSidebarOpen(false)}
                    >
                        <XMarkIcon className="w-6 h-6" />
                    </button>
                </div>

                {/* Navigation — grouped sections */}
                <nav className="flex-1 px-4 py-4 overflow-y-auto">
                    {navigation.map((group) => (
                        <div key={group.section} className="mb-4 last:mb-0">
                            <h3 className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                                {group.section}
                            </h3>
                            <div className="space-y-1">
                                {group.items.map((item) => {
                                    const Icon = item.icon;
                                    return (
                                        <Link
                                            key={item.name}
                                            to={item.href}
                                            data-tour={item.tour || undefined}
                                            className={`
                  group flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors duration-200
                  ${isActive(item.href)
                                                    ? 'bg-primary-100 text-primary-700 border-r-2 border-primary-700'
                                                    : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
                                                }
                `}
                                            onClick={() => setSidebarOpen(false)}
                                        >
                                            <Icon className={`
                  mr-3 h-5 w-5 flex-shrink-0
                  ${isActive(item.href) ? 'text-primary-700' : 'text-gray-400 group-hover:text-gray-500'}
                `} />
                                            {item.name}
                                        </Link>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </nav>

                {/* User profile section */}
                <div className="flex-shrink-0 p-4 border-t border-gray-200">
                    {profileLoading && !userProfile ? (
                        <div className="flex items-center animate-pulse" aria-busy="true">
                            <div className="w-10 h-10 bg-gray-200 rounded-full" />
                            <div className="ml-3 flex-1 min-w-0 space-y-2">
                                <div className="h-3 w-24 bg-gray-200 rounded" />
                                <div className="h-2 w-16 bg-gray-200 rounded" />
                            </div>
                        </div>
                    ) : (
                        <div className="flex items-center">
                            <div className="w-10 h-10 bg-gray-300 rounded-full flex items-center justify-center">
                                {userProfile?.avatar ? (
                                    <img src={userProfile.avatar} alt="" className="w-10 h-10 rounded-full" />
                                ) : (
                                    <span className="text-sm font-medium text-gray-700">
                                        {userProfile?.name?.charAt(0)?.toUpperCase() || 'U'}
                                    </span>
                                )}
                            </div>
                            <div className="ml-3 flex-1 min-w-0">
                                <p className="text-sm font-medium text-gray-900 truncate">
                                    {userProfile?.name || 'Owner'}
                                </p>
                                <p className="text-xs text-gray-500 truncate">
                                    {userProfile?.company || userProfile?.email || ''}
                                </p>
                            </div>
                            <button
                                onClick={onLogout}
                                className="ml-2 p-2 text-gray-400 hover:text-gray-600 transition-colors duration-200"
                                title="Logout"
                            >
                                <ArrowRightOnRectangleIcon className="w-5 h-5" />
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Main content */}
            <div className="flex flex-col w-0 flex-1 overflow-hidden">
                {/* Top bar */}
                <div className="relative z-10 flex-shrink-0 flex h-16 bg-white shadow border-b border-gray-200">
                    <button
                        className="px-4 border-r border-gray-200 text-gray-500 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-primary-500 md:hidden"
                        onClick={() => setSidebarOpen(true)}
                    >
                        <Bars3Icon className="h-6 w-6" />
                    </button>

                    <div className="flex-1 px-4 flex justify-between items-center">
                        <div className="flex-1 flex">
                            <h1 className="text-xl font-semibold text-gray-900">
                                {navigation.find(item => isActive(item.href))?.name || 'Dashboard'}
                            </h1>
                        </div>

                        <div className="ml-4 flex items-center md:ml-6">
                            <button className="p-2 text-gray-400 hover:text-gray-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500">
                                <BellIcon className="h-6 w-6" />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Page content */}
                <main className="flex-1 relative overflow-y-auto focus:outline-none">
                    {/* Subscription banner — sticks to the top of the
                        scroll area, only renders when locked / GRACE /
                        trial-ending. The banner self-hides for active
                        subscriptions. */}
                    <SubscriptionBanner />
                    <div className="py-6">
                        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8">
                            {children}
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
};

export default Layout;
