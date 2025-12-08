import { useEffect } from 'react';
import { Toaster } from 'react-hot-toast';
import { Navigate, Route, BrowserRouter as Router, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { WebSocketProvider } from './contexts/WebSocketContext';
import Billing from './pages/Billing';
import CompanyProfile from './pages/CompanyProfile';
import Compliance from './pages/Compliance';
import Dashboard from './pages/Dashboard';
import Drivers from './pages/Drivers';
import Fleet from './pages/Fleet';
import Login from './pages/Login';
import MapSettings from './pages/MapSettings';
import Reports from './pages/Reports';
import Rides from './pages/Rides';
import Settings from './pages/Settings';
import SimplifiedZones from './pages/SimplifiedZones';
import Tariffs from './pages/Tariffs';
import Zones from './pages/Zones';

function AppContent() {
    const { isAuthenticated, loading, logout } = useAuth();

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
                                <Route path="rides" element={<Rides />} />
                                <Route path="zones" element={<SimplifiedZones />} />
                                <Route path="zones-old" element={<Zones />} />
                                <Route path="tariffs" element={<Tariffs />} />
                                <Route path="map-settings" element={<MapSettings />} />
                                <Route path="billing" element={<Billing />} />
                                <Route path="reports" element={<Reports />} />
                                <Route path="settings" element={<Settings />} />
                            </Routes>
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
