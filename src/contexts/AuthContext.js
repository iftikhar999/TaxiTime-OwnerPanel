import { createContext, useContext, useEffect, useState } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext(null);

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isAuthenticated, setIsAuthenticated] = useState(false);

    // Load user profile on mount if token exists
    useEffect(() => {
        const loadUser = async () => {
            const savedToken = localStorage.getItem('ownerToken');
            if (savedToken) {
                setToken(savedToken);
                try {
                    const profile = await authAPI.getProfile();
                    setUser(profile.user || profile);
                    setIsAuthenticated(true);
                } catch (error) {
                    console.error('Failed to load user profile:', error);
                    // Token is invalid, clear it
                    localStorage.removeItem('ownerToken');
                    setToken(null);
                    setIsAuthenticated(false);
                }
            }
            setLoading(false);
        };

        loadUser();
    }, []);

    const login = async (email, password) => {
        const response = await authAPI.login(email, password);
        if (response?.token) {
            localStorage.setItem('ownerToken', response.token);
            setToken(response.token);
            setUser(response.user);
            setIsAuthenticated(true);
            return response;
        }
        throw new Error('Invalid login response');
    };

    const logout = async () => {
        try {
            await authAPI.logout();
        } catch (error) {
            console.error('Logout error:', error);
        } finally {
            localStorage.removeItem('ownerToken');
            setToken(null);
            setUser(null);
            setIsAuthenticated(false);
        }
    };

    const updateUser = (userData) => {
        setUser(prevUser => ({ ...prevUser, ...userData }));
    };

    const value = {
        user,
        token,
        loading,
        isAuthenticated,
        login,
        logout,
        updateUser
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};

export default AuthContext;
