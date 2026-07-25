import { useEffect } from 'react';
import { Toaster } from 'react-hot-toast';
import { Navigate, Route, BrowserRouter as Router, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import OnboardingTour from './components/onboarding/OnboardingTour';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { WebSocketProvider } from './contexts/WebSocketContext';
import Billing from './pages/Billing';
import CompanyProfile from './pages/CompanyProfile';
import Compliance from './pages/Compliance';
import Dashboard from './pages/Dashboard';
import Drivers from './pages/Drivers';
import DriverEarnings from './pages/DriverEarnings';
import Fleet from './pages/Fleet';
import Login from './pages/Login';
// MapSettings (Payments & Regional) page is no longer routable from the
// owner panel — Stripe credentials and regional defaults moved to the
// Super Admin console. The component file is kept for reference / future
// re-enable but isn't imported anywhere now.
import PromoCodes from './pages/PromoCodes';
import Reports from './pages/Reports';
import Rides from './pages/Rides';
import Settings from './pages/Settings';
import SimplifiedZones from './pages/SimplifiedZones';
import Subscription from './pages/Subscription';
import Tariffs from './pages/Tariffs';
import Zones from './pages/Zones';

function AppContent() {
    const { isAuthenticated, loading, logout, user } = useAuth();

    // Resolve the company's billing currency once after login and seed
    // the global formatter (utils/currency.js). Every page that uses
    // formatAmount/formatSigned then renders the right code (QAR/NZD/
    // USD/etc.) without each page hitting /owner/settings on its own.
    useEffect(() => {
        if (!isAuthenticated) return;
        let cancelled = false;
        (async () => {
            try {
                const { settingsAPI } = await import('./services/api');
                const { setCurrencyFromCompany } = await import('./utils/currency');
                const res = await settingsAPI.getCompanySettings();
                if (!cancelled) setCurrencyFromCompany(res);
            } catch (_e) { /* keep USD default */ }
        })();
        return () => { cancelled = true; };
    }, [isAuthenticated]);

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <div className="text-center">
                    <div className="w-16 h-16 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-600">Loading...</p>
                </div>
            </div>
        );
    }

    return (
        <Routes>
            {/* Public Routes */}
            <Route
                path="login"
                element={
                    !isAuthenticated ? (
                        <Login />
                    ) : (
                        <Navigate to="/dashboard" replace />
                    )
                }
            />

            {/* Protected Routes */}
            <Route
                path="*"
                element={
                    isAuthenticated ? (
                        <Layout onLogout={logout}>
                            <Routes>
                                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                                <Route path="dashboard" element={<Dashboard />} />
                                <Route path="company" element={<CompanyProfile />} />
                                <Route path="compliance" element={<Compliance />} />
                                <Route path="fleet" element={<Fleet />} />
                                <Route path="drivers" element={<Drivers />} />
                                <Route path="driver-earnings" element={<DriverEarnings />} />
                                <Route path="rides" element={<Rides />} />
                                <Route path="zones" element={<SimplifiedZones />} />
                                <Route path="zones-old" element={<Zones />} />
                                <Route path="tariffs" element={<Tariffs />} />
                                {/* /customer-tariffs route removed — that page was a duplicate
                                    of the Tariffs tab inside /zones. The customer-pricing UI
                                    now lives there as a sub-tab so there's one canonical
                                    place to manage all pricing. */}
                                {/* /map-settings deliberately not registered. Direct
                                    visits fall through to the catch-all and route
                                    back to /dashboard. */}
                                <Route path="map-settings" element={<Navigate to="/dashboard" replace />} />
                                <Route path="billing" element={<Billing />} />
                                <Route path="subscription" element={<Subscription />} />
                                <Route path="promo-codes" element={<PromoCodes />} />
                                {/* /restaurants route deliberately removed —
                                    delivery-company owners do NOT manage
                                    restaurants. Restaurants are super-admin
                                    territory; a dedicated restaurant-portal
                                    will land later for restaurant staff. */}
                                <Route path="reports" element={<Reports />} />
                                <Route path="settings" element={<Settings />} />
                            </Routes>
                            {/* First-login guided tour for OWNER/COMPANY_ADMIN —
                                self-stores completion in localStorage. No-op for
                                users who already finished or skipped. */}
                            <OnboardingTour user={user} />
                        </Layout>
                    ) : (
                        <Navigate to="/login" replace />
                    )
                }
            />
        </Routes>
    );
}

function App() {
    // Redirect to /owner/login if accessing root or /login directly
    useEffect(() => {
        const path = window.location.pathname;
        if (path === '/login' || path === '/') {
            window.location.replace('/owner/login');
        }
    }, []);

    return (
        <AuthProvider>
            <WebSocketProvider>
                <Router
                    basename="/owner"
                    future={{
                        v7_startTransition: true,
                        v7_relativeSplatPath: true
                    }}
                >
                    <div className="App">
                        <Toaster position="top-right" />
                        <AppContent />
                    </div>
                </Router>
            </WebSocketProvider>
        </AuthProvider>
    );
}

export default App;
