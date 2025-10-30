import { createContext, useContext, useEffect, useRef, useState } from 'react';
import io from 'socket.io-client';
import { useAuth } from './AuthContext';

export const WebSocketContext = createContext();

export const WebSocketProvider = ({ children }) => {
    const [socket, setSocket] = useState(null);
    const [connectionStatus, setConnectionStatus] = useState('disconnected');
    const [onlineDrivers, setOnlineDrivers] = useState([]);
    const [activeJobs, setActiveJobs] = useState([]);
    const [realtimeStats, setRealtimeStats] = useState({
        totalJobs: 0,
        activeJobs: 0,
        completedToday: 0,
        onlineDrivers: 0,
        totalEarnings: 0,
    });

    const socketRef = useRef(null);
    const { user } = useAuth();

    useEffect(() => {
        if (user && user.id && user.companyId) {
            connectWebSocket();
        }

        return () => {
            disconnectWebSocket();
        };
    }, [user]);

    const connectWebSocket = () => {
        const token = localStorage.getItem('token');

        if (!token || !user?.id) {
            console.warn('[Owner WebSocket] Missing auth data');
            return;
        }

        console.log('[Owner WebSocket] Connecting...');
        setConnectionStatus('connecting');

        // Connect to dispatch namespace (owners have dispatch-like access)
        const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:3000';
        const newSocket = io(API_URL + '/dispatch', {
            auth: { token },
            query: {
                userId: user.id,
                userType: 'OWNER',
                companyId: user.companyId,
            },
            transports: ['websocket', 'polling'],
            reconnection: true,
            reconnectionAttempts: 5,
            reconnectionDelay: 2000,
        });

        newSocket.on('connect', () => {
            console.log('✅ Owner Panel WebSocket connected');
            setConnectionStatus('connected');

            // Authenticate
            newSocket.emit('authenticate', {
                userId: user.id,
                companyId: user.companyId,
                userType: 'OWNER',
            });

            // Join company room to receive all company events
            newSocket.emit('joinCompany', user.companyId);

            // Request initial data
            newSocket.emit('request:online:drivers');
        });

        newSocket.on('disconnect', (reason) => {
            console.log('❌ Owner Panel WebSocket disconnected:', reason);
            setConnectionStatus('disconnected');
        });

        newSocket.on('connect_error', (error) => {
            console.error('[Owner WebSocket] Connection error:', error);
            setConnectionStatus('error');
        });

        // ============================================
        // JOB LIFECYCLE EVENTS
        // ============================================

        newSocket.on('job_created', (data) => {
            console.log('📋 New job created:', data);
            setActiveJobs((prev) => [data, ...prev]);
            setRealtimeStats((prev) => ({
                ...prev,
                totalJobs: prev.totalJobs + 1,
                activeJobs: prev.activeJobs + 1,
            }));
            // Dispatch custom event for dashboard components
            window.dispatchEvent(new CustomEvent('job:created', { detail: data }));
        });

        newSocket.on('job_assigned', (data) => {
            console.log('✅ Job assigned:', data);
            setActiveJobs((prev) =>
                prev.map((job) => (job.id === data.id ? { ...job, ...data } : job))
            );
            window.dispatchEvent(new CustomEvent('job:assigned', { detail: data }));
        });

        newSocket.on('job_updated', (data) => {
            console.log('🔄 Job updated:', data);
            setActiveJobs((prev) =>
                prev.map((job) => (job.id === data.id ? { ...job, ...data } : job))
            );
            window.dispatchEvent(new CustomEvent('job:updated', { detail: data }));
        });

        newSocket.on('job_completed', (data) => {
            console.log('🎉 Job completed:', data);
            setActiveJobs((prev) => prev.filter((job) => job.id !== data.id));
            setRealtimeStats((prev) => ({
                ...prev,
                activeJobs: Math.max(0, prev.activeJobs - 1),
                completedToday: prev.completedToday + 1,
                totalEarnings: prev.totalEarnings + (data.finalAmount || 0),
            }));
            window.dispatchEvent(new CustomEvent('job:completed', { detail: data }));
        });

        newSocket.on('job_cancelled', (data) => {
            console.log('❌ Job cancelled:', data);
            setActiveJobs((prev) => prev.filter((job) => job.id !== data.jobId));
            setRealtimeStats((prev) => ({
                ...prev,
                activeJobs: Math.max(0, prev.activeJobs - 1),
            }));
            window.dispatchEvent(new CustomEvent('job:cancelled', { detail: data }));
        });

        // ============================================
        // DRIVER STATUS EVENTS
        // ============================================

        newSocket.on('driver_online', (data) => {
            console.log('👤 Driver online:', data);
            setOnlineDrivers((prev) => [...prev, data]);
            setRealtimeStats((prev) => ({
                ...prev,
                onlineDrivers: prev.onlineDrivers + 1,
            }));
            window.dispatchEvent(new CustomEvent('driver:online', { detail: data }));
        });

        newSocket.on('driver_offline', (data) => {
            console.log('👤 Driver offline:', data);
            setOnlineDrivers((prev) => prev.filter((d) => d.driverId !== data.driverId));
            setRealtimeStats((prev) => ({
                ...prev,
                onlineDrivers: Math.max(0, prev.onlineDrivers - 1),
            }));
            window.dispatchEvent(new CustomEvent('driver:offline', { detail: data }));
        });

        newSocket.on('driver:status:update', (data) => {
            console.log('🔄 Driver status update:', data);
            setOnlineDrivers((prev) =>
                prev.map((driver) =>
                    driver.driverId === data.driverId
                        ? { ...driver, status: data.status }
                        : driver
                )
            );
            window.dispatchEvent(new CustomEvent('driver:status:changed', { detail: data }));
        });

        newSocket.on('online:drivers:list', (drivers) => {
            console.log('📋 Online drivers list:', drivers);
            setOnlineDrivers(drivers);
            setRealtimeStats((prev) => ({
                ...prev,
                onlineDrivers: drivers.length,
            }));
        });

        // ============================================
        // LOCATION TRACKING EVENTS
        // ============================================

        newSocket.on('driverLocationUpdate', (data) => {
            setOnlineDrivers((prev) =>
                prev.map((driver) =>
                    driver.driverId === data.driverId
                        ? { ...driver, currentLocation: data.location }
                        : driver
                )
            );
            window.dispatchEvent(new CustomEvent('driver:location:update', { detail: data }));
        });

        // ============================================
        // METER & PAYMENT EVENTS
        // ============================================

        newSocket.on('meter:started', (data) => {
            console.log('📊 Meter started:', data);
            window.dispatchEvent(new CustomEvent('meter:started', { detail: data }));
        });

        newSocket.on('meter:update', (data) => {
            // Real-time meter updates (throttled on backend)
            window.dispatchEvent(new CustomEvent('meter:update', { detail: data }));
        });

        newSocket.on('meter:stopped', (data) => {
            console.log('🛑 Meter stopped:', data);
            window.dispatchEvent(new CustomEvent('meter:stopped', { detail: data }));
        });

        newSocket.on('payment:collected', (data) => {
            console.log('💰 Payment collected:', data);
            setRealtimeStats((prev) => ({
                ...prev,
                totalEarnings: prev.totalEarnings + (data.amount || 0),
            }));
            window.dispatchEvent(new CustomEvent('payment:collected', { detail: data }));
        });

        // ============================================
        // EMERGENCY EVENTS
        // ============================================

        newSocket.on('emergency:trigger', (data) => {
            console.warn('🚨 EMERGENCY TRIGGERED:', data);
            window.dispatchEvent(new CustomEvent('emergency:triggered', { detail: data }));
            // Show emergency notification
            if (window.Notification && Notification.permission === 'granted') {
                new Notification('🚨 Driver Emergency!', {
                    body: `Driver ${data.driverName} has triggered an emergency: ${data.type}`,
                    requireInteraction: true,
                });
            }
        });

        // ============================================
        // SYSTEM EVENTS
        // ============================================

        newSocket.on('system_message', (data) => {
            console.log('📢 System message:', data);
            window.dispatchEvent(new CustomEvent('system:message', { detail: data }));
        });

        newSocket.on('error', (error) => {
            console.error('[Owner WebSocket] Error:', error);
        });

        socketRef.current = newSocket;
        setSocket(newSocket);
    };

    const disconnectWebSocket = () => {
        if (socketRef.current) {
            console.log('[Owner WebSocket] Disconnecting...');
            socketRef.current.disconnect();
            socketRef.current = null;
            setSocket(null);
            setConnectionStatus('disconnected');
        }
    };

    const sendMessage = (event, data) => {
        if (socketRef.current?.connected) {
            socketRef.current.emit(event, data);
            return true;
        } else {
            console.warn('[Owner WebSocket] Cannot send message - not connected');
            return false;
        }
    };

    const requestDriverStatus = (driverId) => {
        sendMessage('request:driver:status', { driverId, requestId: Date.now() });
    };

    const requestOnlineDrivers = () => {
        sendMessage('request:online:drivers');
    };

    const value = {
        socket,
        connectionStatus,
        isConnected: connectionStatus === 'connected',
        sendMessage,
        requestDriverStatus,
        requestOnlineDrivers,
        // Real-time data
        onlineDrivers,
        activeJobs,
        realtimeStats,
    };

    return <WebSocketContext.Provider value={value}>{children}</WebSocketContext.Provider>;
};

export const useWebSocket = () => {
    const context = useContext(WebSocketContext);
    if (!context) {
        throw new Error('useWebSocket must be used within WebSocketProvider');
    }
    return context;
};
