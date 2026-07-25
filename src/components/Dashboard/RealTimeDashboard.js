import { useEffect, useState } from 'react';
import { useWebSocket } from '../../contexts/WebSocketContext';
import { formatAmount, useCurrency } from '../../utils/currency';
import './RealTimeDashboard.css';

/**
 * Real-Time Dashboard Component
 * 
 * Displays live statistics and events from all drivers
 * Shows meter updates, payments, and driver status in real-time
 */
const RealTimeDashboard = () => {
    useCurrency();
    const {
        connected,
        onlineDrivers,
        activeJobs,
        realtimeStats
    } = useWebSocket();

    const [recentEvents, setRecentEvents] = useState([]);
    const [activeMeterJobs, setActiveMeterJobs] = useState({});

    useEffect(() => {
        // Listen for meter started events
        const handleMeterStarted = (event) => {
            const data = event.detail;
            addEvent('Meter Started', `Job ${data.jobId} - Driver started trip`, 'meter-start');

            // Track active meter
            setActiveMeterJobs(prev => ({
                ...prev,
                [data.jobId]: {
                    jobId: data.jobId,
                    driverId: data.driverId,
                    startTime: data.timestamp,
                    currentFare: data.tariff.baseFare,
                    status: 'running'
                }
            }));
        };

        // Listen for meter updates
        const handleMeterUpdate = (event) => {
            const data = event.detail;

            // Update active meter
            setActiveMeterJobs(prev => ({
                ...prev,
                [data.jobId]: {
                    ...prev[data.jobId],
                    currentFare: data.currentFare,
                    distanceTraveled: data.distanceTraveled,
                    elapsedTime: data.elapsedTime,
                }
            }));
        };

        // Listen for meter stopped events
        const handleMeterStopped = (event) => {
            const data = event.detail;
            addEvent('Meter Stopped', `Job ${data.jobId} - Final fare: ${formatAmount(data.totalFare)}`, 'meter-stop');

            // Mark meter as stopped
            setActiveMeterJobs(prev => ({
                ...prev,
                [data.jobId]: {
                    ...prev[data.jobId],
                    currentFare: data.totalFare,
                    status: 'stopped'
                }
            }));
        };

        // Listen for payment collected events
        const handlePaymentCollected = (event) => {
            const data = event.detail;
            addEvent('Payment Collected', `${formatAmount(data.amount)} via ${data.paymentMethod}`, 'payment');

            // Remove from active meters
            setActiveMeterJobs(prev => {
                const updated = { ...prev };
                delete updated[data.jobId];
                return updated;
            });
        };

        // Listen for driver online events
        const handleDriverOnline = (event) => {
            const data = event.detail;
            addEvent('Driver Online', `${data.driverName || 'Driver'} is now online`, 'driver-online');
        };

        // Listen for driver offline events
        const handleDriverOffline = (event) => {
            const data = event.detail;
            addEvent('Driver Offline', `${data.driverName || 'Driver'} went offline`, 'driver-offline');
        };

        // Listen for job created events
        const handleJobCreated = (event) => {
            const data = event.detail;
            addEvent('New Job', `Job created - ${data.pickupAddress}`, 'job-created');
        };

        // Listen for job completed events
        const handleJobCompleted = (event) => {
            const data = event.detail;
            addEvent('Job Completed', `Job ${data.jobId} completed`, 'job-completed');
        };

        // Add event listeners
        window.addEventListener('meterStarted', handleMeterStarted);
        window.addEventListener('meterUpdate', handleMeterUpdate);
        window.addEventListener('meterStopped', handleMeterStopped);
        window.addEventListener('paymentCollected', handlePaymentCollected);
        window.addEventListener('driverOnline', handleDriverOnline);
        window.addEventListener('driverOffline', handleDriverOffline);
        window.addEventListener('jobCreated', handleJobCreated);
        window.addEventListener('jobCompleted', handleJobCompleted);

        // Cleanup
        return () => {
            window.removeEventListener('meterStarted', handleMeterStarted);
            window.removeEventListener('meterUpdate', handleMeterUpdate);
            window.removeEventListener('meterStopped', handleMeterStopped);
            window.removeEventListener('paymentCollected', handlePaymentCollected);
            window.removeEventListener('driverOnline', handleDriverOnline);
            window.removeEventListener('driverOffline', handleDriverOffline);
            window.removeEventListener('jobCreated', handleJobCreated);
            window.removeEventListener('jobCompleted', handleJobCompleted);
        };
    }, []);

    const addEvent = (type, message, category) => {
        const event = {
            id: Date.now() + Math.random(),
            type,
            message,
            category,
            timestamp: new Date().toISOString(),
        };

        setRecentEvents(prev => [event, ...prev].slice(0, 20)); // Keep last 20 events
    };

    const formatTime = (timestamp) => {
        const date = new Date(timestamp);
        return date.toLocaleTimeString();
    };

    const formatDuration = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}m ${secs}s`;
    };

    return (
        <div className="realtime-dashboard">
            {/* Connection Status */}
            <div className="connection-status">
                <div className={`status-indicator ${connected ? 'connected' : 'disconnected'}`}>
                    <span className="status-dot"></span>
                    {connected ? 'Connected' : 'Disconnected'}
                </div>
            </div>

            {/* Statistics Cards */}
            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-icon total-jobs">📊</div>
                    <div className="stat-content">
                        <div className="stat-value">{realtimeStats.totalJobs}</div>
                        <div className="stat-label">Total Jobs</div>
                    </div>
                </div>

                <div className="stat-card">
                    <div className="stat-icon active-jobs">🚗</div>
                    <div className="stat-content">
                        <div className="stat-value">{realtimeStats.activeJobs}</div>
                        <div className="stat-label">Active Jobs</div>
                    </div>
                </div>

                <div className="stat-card">
                    <div className="stat-icon completed-jobs">✅</div>
                    <div className="stat-content">
                        <div className="stat-value">{realtimeStats.completedToday}</div>
                        <div className="stat-label">Completed Today</div>
                    </div>
                </div>

                <div className="stat-card">
                    <div className="stat-icon online-drivers">👥</div>
                    <div className="stat-content">
                        <div className="stat-value">{realtimeStats.onlineDrivers}</div>
                        <div className="stat-label">Online Drivers</div>
                    </div>
                </div>

                <div className="stat-card earnings">
                    <div className="stat-icon total-earnings">💰</div>
                    <div className="stat-content">
                        <div className="stat-value">${realtimeStats.totalEarnings.toFixed(2)}</div>
                        <div className="stat-label">Total Earnings</div>
                    </div>
                </div>
            </div>

            {/* Active Meters */}
            {Object.keys(activeMeterJobs).length > 0 && (
                <div className="active-meters-section">
                    <h3>🔴 Active Trips (Live Meters)</h3>
                    <div className="active-meters-grid">
                        {Object.values(activeMeterJobs).map(meter => (
                            <div key={meter.jobId} className="meter-card">
                                <div className="meter-header">
                                    <span className="job-id">Job {meter.jobId.slice(0, 8)}</span>
                                    <span className={`meter-status ${meter.status}`}>
                                        {meter.status === 'running' ? '🔄 Running' : '⏸ Stopped'}
                                    </span>
                                </div>
                                <div className="meter-body">
                                    <div className="meter-fare">
                                        ${meter.currentFare?.toFixed(2) || '0.00'}
                                    </div>
                                    {meter.distanceTraveled && (
                                        <div className="meter-details">
                                            <span>Distance: {meter.distanceTraveled.toFixed(2)} km</span>
                                            <span>Time: {formatDuration(meter.elapsedTime || 0)}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Recent Events */}
            <div className="recent-events-section">
                <h3>📡 Live Events</h3>
                <div className="events-list">
                    {recentEvents.length === 0 ? (
                        <div className="no-events">
                            <p>Waiting for events...</p>
                            <p className="hint">Events will appear here as drivers perform actions</p>
                        </div>
                    ) : (
                        recentEvents.map(event => (
                            <div key={event.id} className={`event-item ${event.category}`}>
                                <div className="event-time">{formatTime(event.timestamp)}</div>
                                <div className="event-content">
                                    <div className="event-type">{event.type}</div>
                                    <div className="event-message">{event.message}</div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Online Drivers */}
            <div className="online-drivers-section">
                <h3>👥 Online Drivers ({onlineDrivers.length})</h3>
                <div className="drivers-grid">
                    {onlineDrivers.length === 0 ? (
                        <p className="no-drivers">No drivers online</p>
                    ) : (
                        onlineDrivers.map(driver => (
                            <div key={driver.id} className="driver-card">
                                <div className="driver-avatar">
                                    {driver.firstName?.[0]}{driver.lastName?.[0]}
                                </div>
                                <div className="driver-info">
                                    <div className="driver-name">
                                        {driver.firstName} {driver.lastName}
                                    </div>
                                    <div className={`driver-status ${driver.status?.toLowerCase()}`}>
                                        {driver.status || 'AVAILABLE'}
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
};

export default RealTimeDashboard;
