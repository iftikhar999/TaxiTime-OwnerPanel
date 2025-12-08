import React from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const Login = () => {
    const navigate = useNavigate();
    const { login } = useAuth();
    const [credentials, setCredentials] = React.useState({
        email: '',
        password: ''
    });
    const [loading, setLoading] = React.useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            await login(credentials.email, credentials.password);
            toast.success('Login successful!');
            // Don't navigate here - let the App.js redirect handle it
        } catch (error) {
            const message = error?.response?.data?.message || 'Login failed. Please check your credentials.';
            toast.error(message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-primary-900 to-primary-700 flex items-center justify-center px-4">
            <div className="max-w-md w-full bg-white rounded-lg shadow-xl p-8">
                <div className="text-center mb-8">
                    <div className="w-16 h-16 bg-primary-600 rounded-full flex items-center justify-center mx-auto mb-4">
                        <span className="text-white font-bold text-xl">AB</span>
                    </div>
                    <h2 className="text-2xl font-bold text-gray-900">Owner Panel</h2>
                    <p className="text-gray-600 mt-2">Sign in to manage your taxi company</p>
                    <div className="mt-4 bg-primary-50 border border-primary-100 text-primary-700 rounded-md px-4 py-3 text-sm">
                        <div className="flex items-center justify-between mb-2">
                            <p className="font-semibold">Test Account</p>
                            <span className="text-xs bg-primary-100 px-2 py-1 rounded">Working Credentials</span>
                        </div>
                        <div className="space-y-2">
                            <div className="cursor-pointer hover:bg-primary-100 p-2 rounded transition-colors"
                                onClick={() => setCredentials({ email: 'mike@quickride.com', password: 'password123' })}>
                                <p className="font-mono text-xs font-semibold">mike@quickride.com</p>
                                <p className="text-xs text-primary-600 mt-1">🏢 Test CRUD Company</p>
                                <p className="text-xs text-primary-500 mt-0.5">🔑 Password: password123</p>
                            </div>
                        </div>
                        <p className="text-xs mt-3 text-primary-600">💡 Click the account to auto-fill credentials</p>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div>
                        <label className="form-label">
                            Email Address
                        </label>
                        <input
                            type="email"
                            required
                            className="form-input"
                            value={credentials.email}
                            onChange={(e) => setCredentials({ ...credentials, email: e.target.value })}
                            placeholder="owner@company.com"
                            disabled={loading}
                        />
                    </div>

                    <div>
                        <label className="form-label">
                            Password
                        </label>
                        <input
                            type="password"
                            required
                            className="form-input"
                            value={credentials.password}
                            onChange={(e) => setCredentials({ ...credentials, password: e.target.value })}
                            placeholder="Enter your password"
                            disabled={loading}
                        />
                    </div>

                    <div className="flex items-center justify-between">
                        <div className="flex items-center">
                            <input
                                id="remember-me"
                                name="remember-me"
                                type="checkbox"
                                className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                            />
                            <label htmlFor="remember-me" className="ml-2 block text-sm text-gray-900">
                                Remember me
                            </label>
                        </div>

                        <div className="text-sm">
                            <a href="#" className="font-medium text-primary-600 hover:text-primary-500">
                                Forgot your password?
                            </a>
                        </div>
                    </div>

                    <div>
                        <button
                            type="submit"
                            disabled={loading}
                            className={`
                w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white
                ${loading
                                    ? 'bg-gray-400 cursor-not-allowed'
                                    : 'bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500'
                                }
                transition-colors duration-200
              `}
                        >
                            {loading ? (
                                <div className="flex items-center">
                                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                                    Signing in...
                                </div>
                            ) : (
                                'Sign in'
                            )}
                        </button>
                    </div>
                </form>

                <div className="mt-6">
                    <div className="relative">
                        <div className="absolute inset-0 flex items-center">
                            <div className="w-full border-t border-gray-300" />
                        </div>
                        <div className="relative flex justify-center text-sm">
                            <span className="px-2 bg-white text-gray-500">Need an account?</span>
                        </div>
                    </div>

                    <div className="mt-6 text-center">
                        <p className="text-sm text-gray-600">
                            Contact support to register your taxi company
                        </p>
                        <a
                            href="mailto:support@abtaxi.com"
                            className="font-medium text-primary-600 hover:text-primary-500"
                        >
                            support@abtaxi.com
                        </a>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Login;
