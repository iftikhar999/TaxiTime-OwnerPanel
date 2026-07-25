import { Card } from '../ui';
import { formatAmount, useCurrency } from '../../utils/currency';

const ZONE_TEMPLATES = [
    {
        id: 'city_center',
        name: 'City Center',
        icon: '🏙️',
        type: 'circle',
        radius: 5,
        color: '#3B82F6',
        description: 'Downtown area with high demand',
        suggestedPricing: {
            baseFare: 5.00,
            perKmRate: 1.50,
            perMinuteRate: 0.50,
            minimumFare: 8.00,
            priceMultiplier: 1.2
        }
    },
    {
        id: 'airport',
        name: 'Airport Zone',
        icon: '✈️',
        type: 'circle',
        radius: 3,
        color: '#F59E0B',
        description: 'Airport pickup and dropoff area',
        suggestedPricing: {
            baseFare: 10.00,
            perKmRate: 2.00,
            perMinuteRate: 0.60,
            minimumFare: 15.00,
            airportFee: 5.00
        }
    },
    {
        id: 'business_district',
        name: 'Business District',
        icon: '🏢',
        type: 'polygon',
        color: '#8B5CF6',
        description: 'Corporate offices and business centers',
        suggestedPricing: {
            baseFare: 6.00,
            perKmRate: 1.70,
            perMinuteRate: 0.55,
            minimumFare: 10.00,
            priceMultiplier: 1.3
        }
    },
    {
        id: 'suburbs',
        name: 'Suburban Area',
        icon: '🏘️',
        type: 'circle',
        radius: 15,
        color: '#10B981',
        description: 'Residential suburbs with lower density',
        suggestedPricing: {
            baseFare: 4.00,
            perKmRate: 1.20,
            perMinuteRate: 0.40,
            minimumFare: 6.00,
            priceMultiplier: 1.0
        }
    },
    {
        id: 'train_station',
        name: 'Train Station',
        icon: '🚂',
        type: 'circle',
        radius: 2,
        color: '#EC4899',
        description: 'Major train station pickup zone',
        suggestedPricing: {
            baseFare: 5.00,
            perKmRate: 1.50,
            perMinuteRate: 0.50,
            minimumFare: 8.00
        }
    },
    {
        id: 'shopping_mall',
        name: 'Shopping District',
        icon: '🛍️',
        type: 'polygon',
        color: '#EF4444',
        description: 'Shopping malls and retail areas',
        suggestedPricing: {
            baseFare: 5.00,
            perKmRate: 1.50,
            perMinuteRate: 0.50,
            minimumFare: 8.00
        }
    },
    {
        id: 'university',
        name: 'University Campus',
        icon: '🎓',
        type: 'circle',
        radius: 4,
        color: '#06B6D4',
        description: 'College campus and student areas',
        suggestedPricing: {
            baseFare: 3.50,
            perKmRate: 1.00,
            perMinuteRate: 0.35,
            minimumFare: 5.00,
            priceMultiplier: 0.9
        }
    },
    {
        id: 'custom',
        name: 'Custom Zone',
        icon: '⚙️',
        type: 'polygon',
        color: '#6B7280',
        description: 'Create your own custom zone',
        suggestedPricing: {
            baseFare: 5.00,
            perKmRate: 1.50,
            perMinuteRate: 0.50,
            minimumFare: 8.00
        }
    }
];

const ZoneTemplates = ({ onSelectTemplate, onClose }) => {
    useCurrency();
    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between mb-4">
                <div>
                    <h3 className="text-lg font-semibold text-gray-900">Quick Create Zone</h3>
                    <p className="text-sm text-gray-600">Choose a template to get started quickly</p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {ZONE_TEMPLATES.map((template) => (
                    <Card
                        key={template.id}
                        className="cursor-pointer hover:shadow-lg transition-shadow duration-200 border-2 border-transparent hover:border-blue-500"
                        onClick={() => onSelectTemplate(template)}
                    >
                        <div className="text-center space-y-3">
                            {/* Icon */}
                            <div className="flex justify-center">
                                <div
                                    className="w-16 h-16 rounded-full flex items-center justify-center text-3xl"
                                    style={{ backgroundColor: `${template.color}20` }}
                                >
                                    {template.icon}
                                </div>
                            </div>

                            {/* Name */}
                            <h4 className="font-semibold text-gray-900">{template.name}</h4>

                            {/* Description */}
                            <p className="text-xs text-gray-600 line-clamp-2">
                                {template.description}
                            </p>

                            {/* Specs */}
                            <div className="flex items-center justify-center space-x-2 text-xs text-gray-500">
                                <span
                                    className="w-3 h-3 rounded-full"
                                    style={{ backgroundColor: template.color }}
                                />
                                <span>
                                    {template.type === 'circle'
                                        ? `${template.radius}km radius`
                                        : 'Custom shape'}
                                </span>
                            </div>

                            {/* Pricing Preview */}
                            <div className="text-xs text-gray-600 bg-gray-50 rounded p-2">
                                <div className="font-semibold mb-1">Suggested Pricing:</div>
                                <div>{formatAmount(template.suggestedPricing.baseFare)} + {formatAmount(template.suggestedPricing.perKmRate)}/km</div>
                            </div>
                        </div>
                    </Card>
                ))}
            </div>
        </div>
    );
};

export { ZONE_TEMPLATES };
export default ZoneTemplates;
