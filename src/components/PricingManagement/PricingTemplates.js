import { formatAmount, useCurrency } from '../../utils/currency';

const PRICING_TEMPLATES = [
    {
        id: 'standard_city',
        name: 'Standard City Pricing',
        icon: '🏙️',
        category: 'STANDARD',
        description: 'Basic city pricing for regular hours',
        vehicleTypes: ['SEDAN', 'SUV', 'VAN'],
        pricing: {
            SEDAN: {
                baseFare: 5.00,
                perKmRate: 1.50,
                perMinuteRate: 0.50,
                minimumFare: 8.00,
                waitingFeePerMinute: 0.50,
                cancellationFee: 5.00
            },
            SUV: {
                baseFare: 7.00,
                perKmRate: 2.00,
                perMinuteRate: 0.60,
                minimumFare: 10.00,
                waitingFeePerMinute: 0.60,
                cancellationFee: 7.00
            },
            VAN: {
                baseFare: 10.00,
                perKmRate: 2.50,
                perMinuteRate: 0.70,
                minimumFare: 12.00,
                waitingFeePerMinute: 0.70,
                cancellationFee: 10.00
            }
        }
    },
    {
        id: 'airport_premium',
        name: 'Airport Premium',
        icon: '✈️',
        category: 'AIRPORT',
        description: 'Premium pricing for airport transfers',
        vehicleTypes: ['SEDAN', 'SUV', 'LUXURY'],
        pricing: {
            SEDAN: {
                baseFare: 10.00,
                perKmRate: 2.00,
                perMinuteRate: 0.60,
                minimumFare: 15.00,
                waitingFeePerMinute: 0.75,
                cancellationFee: 10.00,
                airportFee: 5.00
            },
            SUV: {
                baseFare: 15.00,
                perKmRate: 2.50,
                perMinuteRate: 0.75,
                minimumFare: 20.00,
                waitingFeePerMinute: 1.00,
                cancellationFee: 15.00,
                airportFee: 7.00
            },
            LUXURY: {
                baseFare: 25.00,
                perKmRate: 4.00,
                perMinuteRate: 1.00,
                minimumFare: 35.00,
                waitingFeePerMinute: 1.50,
                cancellationFee: 25.00,
                airportFee: 10.00
            }
        }
    },
    {
        id: 'peak_hour',
        name: 'Peak Hour Surge',
        icon: '⏰',
        category: 'PEAK_HOUR',
        description: 'Rush hour pricing (7-9am, 5-7pm)',
        multiplier: 1.5,
        peakHours: [
            { start: '07:00', end: '09:00' },
            { start: '17:00', end: '19:00' }
        ],
        vehicleTypes: ['SEDAN', 'SUV'],
        pricing: {
            SEDAN: {
                baseFare: 7.50,
                perKmRate: 2.25,
                perMinuteRate: 0.75,
                minimumFare: 12.00,
                waitingFeePerMinute: 0.75,
                cancellationFee: 7.50
            },
            SUV: {
                baseFare: 10.50,
                perKmRate: 3.00,
                perMinuteRate: 0.90,
                minimumFare: 15.00,
                waitingFeePerMinute: 0.90,
                cancellationFee: 10.50
            }
        }
    },
    {
        id: 'night_shift',
        name: 'Night Shift',
        icon: '🌙',
        category: 'NIGHT',
        description: 'Late night pricing (10pm-6am)',
        multiplier: 1.3,
        nightHours: { start: '22:00', end: '06:00' },
        vehicleTypes: ['SEDAN', 'SUV'],
        pricing: {
            SEDAN: {
                baseFare: 6.50,
                perKmRate: 1.95,
                perMinuteRate: 0.65,
                minimumFare: 10.00,
                waitingFeePerMinute: 0.65,
                cancellationFee: 6.50
            },
            SUV: {
                baseFare: 9.10,
                perKmRate: 2.60,
                perMinuteRate: 0.78,
                minimumFare: 13.00,
                waitingFeePerMinute: 0.78,
                cancellationFee: 9.10
            }
        }
    },
    {
        id: 'weekend_special',
        name: 'Weekend Special',
        icon: '🎉',
        category: 'WEEKEND',
        description: 'Weekend pricing (Saturday & Sunday)',
        multiplier: 1.2,
        vehicleTypes: ['SEDAN', 'SUV', 'VAN'],
        pricing: {
            SEDAN: {
                baseFare: 6.00,
                perKmRate: 1.80,
                perMinuteRate: 0.60,
                minimumFare: 9.50,
                waitingFeePerMinute: 0.60,
                cancellationFee: 6.00
            },
            SUV: {
                baseFare: 8.40,
                perKmRate: 2.40,
                perMinuteRate: 0.72,
                minimumFare: 12.00,
                waitingFeePerMinute: 0.72,
                cancellationFee: 8.40
            },
            VAN: {
                baseFare: 12.00,
                perKmRate: 3.00,
                perMinuteRate: 0.84,
                minimumFare: 14.50,
                waitingFeePerMinute: 0.84,
                cancellationFee: 12.00
            }
        }
    },
    {
        id: 'economy',
        name: 'Economy Pricing',
        icon: '💰',
        category: 'STANDARD',
        description: 'Budget-friendly rates for price-sensitive areas',
        vehicleTypes: ['SEDAN'],
        pricing: {
            SEDAN: {
                baseFare: 3.50,
                perKmRate: 1.00,
                perMinuteRate: 0.35,
                minimumFare: 5.00,
                waitingFeePerMinute: 0.35,
                cancellationFee: 3.00
            }
        }
    }
];

const PricingTemplates = ({ onSelectTemplate }) => {
    useCurrency();
    return (
        <div className="space-y-4">
            <div className="mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Pricing Templates</h3>
                <p className="text-sm text-gray-600">Choose a pricing strategy to get started</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {PRICING_TEMPLATES.map((template) => (
                    <div
                        key={template.id}
                        className="border rounded-lg p-4 hover:shadow-lg transition-shadow cursor-pointer hover:border-blue-500"
                        onClick={() => onSelectTemplate(template)}
                    >
                        <div className="space-y-3">
                            {/* Header */}
                            <div className="flex items-start justify-between">
                                <div className="flex items-center space-x-2">
                                    <span className="text-2xl">{template.icon}</span>
                                    <div>
                                        <h4 className="font-semibold text-gray-900">{template.name}</h4>
                                        <span className="text-xs px-2 py-0.5 bg-blue-100 text-blue-800 rounded">
                                            {template.category}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Description */}
                            <p className="text-sm text-gray-600">{template.description}</p>

                            {/* Vehicle Types */}
                            <div className="flex flex-wrap gap-1">
                                {template.vehicleTypes.map((type) => (
                                    <span
                                        key={type}
                                        className="text-xs px-2 py-1 bg-gray-100 text-gray-700 rounded"
                                    >
                                        {type}
                                    </span>
                                ))}
                            </div>

                            {/* Sample Pricing */}
                            <div className="bg-gray-50 rounded p-2 text-sm">
                                <div className="font-medium text-gray-700 mb-1">Example (Sedan):</div>
                                <div className="text-gray-600 space-y-0.5">
                                    <div className="flex justify-between">
                                        <span>Base:</span>
                                        <span className="font-medium">
                                            {formatAmount(template.pricing.SEDAN?.baseFare)}
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>Per km:</span>
                                        <span className="font-medium">
                                            {formatAmount(template.pricing.SEDAN?.perKmRate)}
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>Per min:</span>
                                        <span className="font-medium">
                                            {formatAmount(template.pricing.SEDAN?.perMinuteRate)}
                                        </span>
                                    </div>
                                    {template.multiplier && (
                                        <div className="flex justify-between text-blue-600">
                                            <span>Multiplier:</span>
                                            <span className="font-medium">{template.multiplier}x</span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Action */}
                            <button
                                className="w-full px-3 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors text-sm font-medium"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onSelectTemplate(template);
                                }}
                            >
                                Use This Template
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export { PRICING_TEMPLATES };
export default PricingTemplates;
