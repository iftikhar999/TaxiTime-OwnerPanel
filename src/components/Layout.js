import {
    ArrowRightOnRectangleIcon,
    Bars3Icon,
    BellIcon,
    BoltIcon,
    BuildingOfficeIcon,
    ChartBarIcon,
    Cog6ToothIcon,
    CreditCardIcon,
    DocumentCheckIcon,
    GlobeAltIcon,
    HomeIcon,
    MapIcon,
    TruckIcon,
    UsersIcon,
    XMarkIcon
} from '@heroicons/react/24/outline';
import React from 'react';
import { Link, useLocation } from 'react-router-dom';

const Layout = ({ children, onLogout }) => {
    const location = useLocation();
    const [sidebarOpen, setSidebarOpen] = React.useState(false);
    const [userProfile, setUserProfile] = React.useState(null);

    React.useEffect(() => {
        // Load user profile
        const loadProfile = async () => {
            try {
                // This would fetch user profile from API
                setUserProfile({
                    name: 'John Smith',
                    email: 'john@cityride.com',
                    company: 'City Ride Taxi',
                    avatar: null
                });
            } catch (error) {
                console.error('Failed to load profile:', error);
            }
        };
        loadProfile();
    }, []);

    const navigation = [
        { name: 'Dashboard', href: '/dashboard', icon: HomeIcon },
        { name: 'Company Profile', href: '/company', icon: BuildingOfficeIcon },
        { name: 'Compliance (KYC)', href: '/compliance', icon: DocumentCheckIcon },
        { name: 'Fleet Management', href: '/fleet', icon: TruckIcon },
        { name: 'Drivers', href: '/drivers', icon: UsersIcon },
        { name: 'Ride Activity', href: '/rides', icon: BoltIcon },
        { name: 'Zones & Tariffs', href: '/zones', icon: MapIcon },
        { name: 'Map Settings', href: '/map-settings', icon: GlobeAltIcon },
        { name: 'Billing & Payouts', href: '/billing', icon: CreditCardIcon },
        { name: 'Reports', href: '/reports', icon: ChartBarIcon },
        { name: 'Settings', href: '/settings', icon: Cog6ToothIcon },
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

                {/* Navigation */}
                <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
                    {navigation.map((item) => {
                        const Icon = item.icon;
                        return (
                            <Link
                                key={item.name}
                                to={item.href}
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
                </nav>

                {/* User profile section */}
                <div className="flex-shrink-0 p-4 border-t border-gray-200">
                    <div className="flex items-center">
                        <div className="w-10 h-10 bg-gray-300 rounded-full flex items-center justify-center">
                            {userProfile?.avatar ? (
                                <img src={userProfile.avatar} alt="" className="w-10 h-10 rounded-full" />
                            ) : (
                                <span className="text-sm font-medium text-gray-700">
                                    {userProfile?.name?.charAt(0) || 'U'}
                                </span>
                            )}
                        </div>
                        <div className="ml-3 flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-900 truncate">
                                {userProfile?.name || 'Loading...'}
                            </p>
                            <p className="text-xs text-gray-500 truncate">
                                {userProfile?.company || ''}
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
