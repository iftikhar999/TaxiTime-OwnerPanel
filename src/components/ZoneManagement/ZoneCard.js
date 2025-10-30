import { CurrencyDollarIcon, LinkIcon, MapPinIcon, PencilIcon, TrashIcon } from '@heroicons/react/24/outline';
import { Card } from '../ui';

const ZoneCard = ({ zone, onEdit, onDelete, onViewPricing, onSelectZone, onManageTariffs, onToggleStatus }) => {
    const getGeometryInfo = () => {
        const geometryType = (zone.geometryType || '').toString().toLowerCase();

        switch (geometryType) {
            case 'circle':
                return {
                    icon: '⭕',
                    label: 'Circle',
                    detail: `${zone.radius !== null && zone.radius !== undefined
                        ? `${zone.radius.toFixed(2)} km radius`
                        : 'Radius unavailable'}`
                };
            case 'rectangle':
                return {
                    icon: '▭',
                    label: 'Rectangle',
                    detail: 'Bounded area'
                };
            case 'polygon':
                return {
                    icon: '⬡',
                    label: 'Polygon',
                    detail: `${zone.coordinates?.length || 0} points`
                };
            default:
                return {
                    icon: '📍',
                    label: 'Area',
                    detail: 'Custom'
                };
        }
    };

    const geometryInfo = getGeometryInfo();

    const getStatusColor = (status) => {
        if (status === 'ACTIVE') return 'text-emerald-700 bg-emerald-100 border border-emerald-200';
        if (status === 'INACTIVE') return 'text-slate-600 bg-slate-100 border border-slate-200';
        return 'text-amber-700 bg-amber-100 border border-amber-200';
    };

    const handleCardClick = () => {
        if (onSelectZone) {
            onSelectZone(zone);
        }
    };

    const getCenterDisplay = () => {
        if (zone.centerPoint) {
            try {
                const center = typeof zone.centerPoint === 'string'
                    ? JSON.parse(zone.centerPoint)
                    : zone.centerPoint;
                return `${center.lat?.toFixed(4)}, ${center.lng?.toFixed(4)}`;
            } catch {
                return 'N/A';
            }
        }
        return 'N/A';
    };

    const statusLabel = zone.status === 'ACTIVE' ? 'Active' : zone.status === 'INACTIVE' ? 'Inactive' : zone.status || 'Active';

    const tariffs = Array.isArray(zone.tariffs) ? zone.tariffs : [];

    return (
        <Card
            className="group relative overflow-hidden border border-slate-200 hover:border-blue-300 hover:shadow-lg transition-all duration-200 cursor-pointer"
            onClick={handleCardClick}
        >
            <div className="p-5 space-y-4">
                <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-4">
                        <div
                            className="flex h-12 w-12 items-center justify-center rounded-xl text-2xl shadow-inner"
                            style={{ background: zone.color ? `${zone.color}20` : '#eff6ff' }}
                        >
                            {zone.icon || geometryInfo.icon}
                        </div>
                        <div>
                            <div className="flex items-center space-x-2">
                                <h3 className="text-lg font-semibold text-slate-900">
                                    {zone.zoneName || zone.name}
                                </h3>
                                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
                                    {zone.zoneType}
                                </span>
                            </div>
                            {zone.description && (
                                <p className="mt-1 text-sm text-slate-600">{zone.description}</p>
                            )}
                            <div className="mt-2 flex items-center space-x-3 text-xs text-slate-500">
                                <div className="inline-flex items-center space-x-1 rounded-md bg-slate-100 px-2 py-1 font-medium text-slate-600">
                                    <span>{geometryInfo.icon}</span>
                                    <span>{geometryInfo.label}</span>
                                </div>
                                <div className="inline-flex items-center space-x-1">
                                    <MapPinIcon className="h-4 w-4 text-slate-400" />
                                    <span className="font-mono">{getCenterDisplay()}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            onToggleStatus && onToggleStatus(zone);
                        }}
                        className={`inline-flex items-center space-x-1 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${getStatusColor(zone.status)}`}
                    >
                        <span>{statusLabel}</span>
                    </button>
                </div>

                <div className="flex flex-wrap gap-2">
                    {tariffs.length > 0 ? (
                        tariffs.map((tariff) => (
                            <span
                                key={tariff.id}
                                className="inline-flex items-center space-x-1 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700"
                            >
                                <LinkIcon className="h-4 w-4 text-blue-500" />
                                <span>{tariff.name}</span>
                                {tariff.isActive === false && (
                                    <span className="text-[10px] uppercase tracking-wide text-slate-400">(inactive)</span>
                                )}
                            </span>
                        ))
                    ) : (
                        <span className="inline-flex items-center space-x-1 rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-500">
                            <LinkIcon className="h-4 w-4 text-slate-400" />
                            <span>No tariffs linked yet</span>
                        </span>
                    )}
                </div>

                <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-center">
                        <div className="text-xl font-semibold text-slate-900">{zone.tariffCount || tariffs.length || 0}</div>
                        <p className="text-xs uppercase tracking-wide text-slate-500">Tariffs</p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-center">
                        <div className="text-xl font-semibold text-slate-900">{zone.activeRides || 0}</div>
                        <p className="text-xs uppercase tracking-wide text-slate-500">Active rides</p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-center">
                        <div className="text-xl font-semibold text-slate-900">{zone.totalRides || 0}</div>
                        <p className="text-xs uppercase tracking-wide text-slate-500">Total rides</p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
                    <div className="flex items-center space-x-2 text-sm text-slate-500">
                        <LinkIcon className="h-4 w-4 text-slate-400" />
                        <span>
                            {tariffs.length} tariff{tariffs.length === 1 ? '' : 's'} linked
                        </span>
                    </div>
                    <div className="flex items-center space-x-2">
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onEdit && onEdit(zone);
                            }}
                            className="inline-flex items-center space-x-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:border-blue-300 hover:text-blue-600"
                        >
                            <PencilIcon className="h-4 w-4" />
                            <span>Edit</span>
                        </button>
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onManageTariffs && onManageTariffs(zone);
                            }}
                            className="inline-flex items-center space-x-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-100"
                        >
                            <LinkIcon className="h-4 w-4" />
                            <span>Tariffs</span>
                        </button>
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onDelete && onDelete(zone);
                            }}
                            className="inline-flex items-center space-x-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-sm font-medium text-rose-600 hover:bg-rose-100"
                        >
                            <TrashIcon className="h-4 w-4" />
                            <span>Delete</span>
                        </button>
                    </div>
                </div>
                {onManageTariffs && (
                    <div className="mt-3 pt-3 border-t border-gray-200">
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onManageTariffs(zone);
                            }}
                            className="w-full flex items-center justify-center space-x-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg hover:from-blue-700 hover:to-indigo-700 transition-all shadow-sm hover:shadow-md"
                        >
                            <LinkIcon className="w-4 h-4" />
                            <span className="font-medium">Manage Tariffs</span>
                            {zone.tariffCount > 0 && (
                                <span className="px-2 py-0.5 bg-white bg-opacity-20 rounded-full text-xs">
                                    {zone.tariffCount}
                                </span>
                            )}
                        </button>
                    </div>
                )}

                {/* Color Indicator */}
                {zone.color && (
                    <div className="mt-3 flex items-center justify-between">
                        <span className="text-xs text-gray-500">Zone Color:</span>
                        <div className="flex items-center space-x-2">
                            <div
                                className="w-6 h-6 rounded border border-gray-300"
                                style={{ backgroundColor: zone.color }}
                            ></div>
                            <span className="text-xs font-mono text-gray-600">{zone.color}</span>
                        </div>
                    </div>
                )}

                {/* Timestamps */}
                <div className="mt-3 pt-3 border-t border-gray-200 text-xs text-gray-400">
                    <div className="flex justify-between">
                        <span>Created: {new Date(zone.createdAt).toLocaleDateString()}</span>
                        {zone.updatedAt && zone.updatedAt !== zone.createdAt && (
                            <span>Updated: {new Date(zone.updatedAt).toLocaleDateString()}</span>
                        )}
                    </div>
                </div>
            </div>
        </Card>
    );
};

export default ZoneCard;
