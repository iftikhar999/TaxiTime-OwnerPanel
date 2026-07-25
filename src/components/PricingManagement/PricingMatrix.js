import { PencilIcon, PlusIcon } from '@heroicons/react/24/outline';
import { useState } from 'react';
import { Card } from '../ui';
import { formatAmount, useCurrency } from '../../utils/currency';

const VEHICLE_TYPES = ['SEDAN', 'SUV', 'VAN', 'LUXURY', 'ELECTRIC'];

const PricingMatrix = ({ zones = [], tariffs = [], onEditTariff, onCreateTariff }) => {
    useCurrency();
    const [hoveredCell, setHoveredCell] = useState(null);

    // Build a matrix of tariffs
    const getTariffForZoneAndVehicle = (zoneId, vehicleType) => {
        return tariffs.find(t =>
            t.zoneId === zoneId &&
            t.vehicleType === vehicleType &&
            t.isActive !== false
        );
    };

    const getCellStatus = (tariff) => {
        if (!tariff) return 'empty';

        const now = new Date();
        if (tariff.validFrom && new Date(tariff.validFrom) > now) {
            return 'scheduled';
        }
        if (tariff.validTo && new Date(tariff.validTo) < now) {
            return 'expired';
        }
        return 'active';
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'active':
                return 'bg-green-50 border-green-200 hover:bg-green-100';
            case 'scheduled':
                return 'bg-yellow-50 border-yellow-200 hover:bg-yellow-100';
            case 'expired':
                return 'bg-red-50 border-red-200 hover:bg-red-100';
            case 'empty':
            default:
                return 'bg-gray-50 border-gray-200 hover:bg-gray-100';
        }
    };

    const formatPrice = (tariff) => {
        if (!tariff) return '—';
        return `${formatAmount(tariff.baseFare)} + ${formatAmount(tariff.perKmRate)}/km`;
    };

    const getVehicleIcon = (vehicleType) => {
        const icons = {
            SEDAN: '🚗',
            SUV: '🚙',
            VAN: '🚐',
            LUXURY: '🏎️',
            ELECTRIC: '⚡'
        };
        return icons[vehicleType] || '🚗';
    };

    const handleCellClick = (zone, vehicleType, tariff) => {
        if (tariff) {
            onEditTariff && onEditTariff(tariff);
        } else {
            onCreateTariff && onCreateTariff({ zoneId: zone.id, vehicleType });
        }
    };

    if (zones.length === 0) {
        return (
            <Card>
                <div className="text-center py-8 text-gray-500">
                    <p>No zones available. Please create zones first to set up pricing.</p>
                </div>
            </Card>
        );
    }

    return (
        <Card>
            <div className="mb-4">
                <h3 className="text-lg font-semibold text-gray-900">📊 Pricing Matrix Overview</h3>
                <p className="text-sm text-gray-600">Click any cell to edit pricing</p>
            </div>

            <div className="overflow-x-auto">
                <table className="min-w-full border-collapse">
                    <thead>
                        <tr>
                            <th className="sticky left-0 z-10 bg-gray-100 border border-gray-300 px-4 py-3 text-left text-sm font-semibold text-gray-900">
                                Zone / Vehicle
                            </th>
                            {VEHICLE_TYPES.map(vehicleType => (
                                <th
                                    key={vehicleType}
                                    className="border border-gray-300 px-4 py-3 text-center text-sm font-semibold text-gray-900 min-w-[180px]"
                                >
                                    <div className="flex flex-col items-center">
                                        <span className="text-2xl mb-1">{getVehicleIcon(vehicleType)}</span>
                                        <span>{vehicleType}</span>
                                    </div>
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {zones.map((zone) => (
                            <tr key={zone.id}>
                                <td className="sticky left-0 z-10 bg-white border border-gray-300 px-4 py-3">
                                    <div className="flex items-center space-x-2">
                                        <span className="text-xl">{zone.icon || '📍'}</span>
                                        <div>
                                            <div className="font-medium text-gray-900">{zone.zoneName}</div>
                                            <div className="text-xs text-gray-500">{zone.zoneType}</div>
                                        </div>
                                    </div>
                                </td>
                                {VEHICLE_TYPES.map(vehicleType => {
                                    const tariff = getTariffForZoneAndVehicle(zone.id, vehicleType);
                                    const status = getCellStatus(tariff);
                                    const isHovered = hoveredCell === `${zone.id}-${vehicleType}`;

                                    return (
                                        <td
                                            key={`${zone.id}-${vehicleType}`}
                                            className={`border border-gray-300 transition-all cursor-pointer ${getStatusColor(status)}`}
                                            onMouseEnter={() => setHoveredCell(`${zone.id}-${vehicleType}`)}
                                            onMouseLeave={() => setHoveredCell(null)}
                                            onClick={() => handleCellClick(zone, vehicleType, tariff)}
                                        >
                                            <div className="px-4 py-3 relative">
                                                {tariff ? (
                                                    <div className="space-y-1">
                                                        <div className="font-semibold text-gray-900">
                                                            {formatPrice(tariff)}
                                                        </div>
                                                        <div className="text-xs text-gray-600">
                                                            Min: ${tariff.minimumFare?.toFixed(2)}
                                                        </div>
                                                        <div className="text-xs text-gray-600">
                                                            ⏱️ ${tariff.perMinuteRate?.toFixed(2)}/min
                                                        </div>
                                                        {(tariff.peakHourMultiplier || tariff.nightMultiplier || tariff.weekendMultiplier) && (
                                                            <div className="text-xs text-blue-600 font-medium">
                                                                🔥 Surge enabled
                                                            </div>
                                                        )}
                                                        {status === 'scheduled' && (
                                                            <div className="text-xs text-yellow-600 font-medium">
                                                                ⏰ Scheduled
                                                            </div>
                                                        )}
                                                        {status === 'expired' && (
                                                            <div className="text-xs text-red-600 font-medium">
                                                                ⏰ Expired
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <div className="text-center text-gray-400">
                                                        <div className="text-2xl mb-1">+</div>
                                                        <div className="text-xs">Add Pricing</div>
                                                    </div>
                                                )}

                                                {isHovered && (
                                                    <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-5">
                                                        {tariff ? (
                                                            <PencilIcon className="w-6 h-6 text-blue-600" />
                                                        ) : (
                                                            <PlusIcon className="w-6 h-6 text-blue-600" />
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                    );
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Legend */}
            <div className="mt-4 flex items-center justify-center space-x-4 text-xs text-gray-600">
                <div className="flex items-center space-x-1">
                    <div className="w-3 h-3 rounded bg-green-200"></div>
                    <span>Active</span>
                </div>
                <div className="flex items-center space-x-1">
                    <div className="w-3 h-3 rounded bg-yellow-200"></div>
                    <span>Scheduled</span>
                </div>
                <div className="flex items-center space-x-1">
                    <div className="w-3 h-3 rounded bg-red-200"></div>
                    <span>Expired</span>
                </div>
                <div className="flex items-center space-x-1">
                    <div className="w-3 h-3 rounded bg-gray-200"></div>
                    <span>No Pricing</span>
                </div>
            </div>

            {/* Stats */}
            <div className="mt-4 grid grid-cols-4 gap-4 text-center">
                <div className="bg-blue-50 rounded-lg p-3">
                    <div className="text-2xl font-bold text-blue-600">{zones.length}</div>
                    <div className="text-xs text-gray-600">Total Zones</div>
                </div>
                <div className="bg-green-50 rounded-lg p-3">
                    <div className="text-2xl font-bold text-green-600">
                        {tariffs.filter(t => getCellStatus(t) === 'active').length}
                    </div>
                    <div className="text-xs text-gray-600">Active Tariffs</div>
                </div>
                <div className="bg-yellow-50 rounded-lg p-3">
                    <div className="text-2xl font-bold text-yellow-600">
                        {tariffs.filter(t => getCellStatus(t) === 'scheduled').length}
                    </div>
                    <div className="text-xs text-gray-600">Scheduled</div>
                </div>
                <div className="bg-gray-50 rounded-lg p-3">
                    <div className="text-2xl font-bold text-gray-600">
                        {zones.length * VEHICLE_TYPES.length - tariffs.length}
                    </div>
                    <div className="text-xs text-gray-600">Missing</div>
                </div>
            </div>
        </Card>
    );
};

export default PricingMatrix;
