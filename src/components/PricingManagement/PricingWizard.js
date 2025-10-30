import { CheckCircleIcon } from '@heroicons/react/24/outline';
import { useEffect, useState } from 'react';
import { Button, FormInput, Modal } from '../ui';
import PricingTemplates from './PricingTemplates';

const VEHICLE_TYPES = [
    { value: 'SEDAN', label: '🚗 Sedan', icon: '🚗' },
    { value: 'SUV', label: '🚙 SUV', icon: '🚙' },
    { value: 'VAN', label: '🚐 Van', icon: '🚐' },
    { value: 'LUXURY', label: '🏎️ Luxury', icon: '🏎️' },
    { value: 'ELECTRIC', label: '⚡ Electric', icon: '⚡' }
];

const PricingWizard = ({
    isOpen,
    onClose,
    zones = [],
    selectedZoneIds = [],
    onSave
}) => {
    const [currentStep, setCurrentStep] = useState(1);
    const [selectedZones, setSelectedZones] = useState([]);
    const [selectedVehicleTypes, setSelectedVehicleTypes] = useState([]);
    const [pricingData, setPricingData] = useState({});
    const [showTemplates, setShowTemplates] = useState(false);
    const [timeBasedRules, setTimeBasedRules] = useState({
        peakHour: false,
        night: false,
        weekend: false
    });

    useEffect(() => {
        if (selectedZoneIds.length > 0) {
            setSelectedZones(selectedZoneIds);
        }
    }, [selectedZoneIds]);

    const handleTemplateSelect = (template) => {
        // Apply template to all selected vehicle types
        const newPricingData = {};
        selectedVehicleTypes.forEach(vehicleType => {
            if (template.pricing[vehicleType]) {
                newPricingData[vehicleType] = { ...template.pricing[vehicleType] };
            } else {
                // Use sedan as fallback
                newPricingData[vehicleType] = { ...template.pricing.SEDAN };
            }
        });
        setPricingData(newPricingData);
        setShowTemplates(false);

        // If template has time-based rules, apply them
        if (template.multiplier) {
            if (template.category === 'PEAK_HOUR') {
                setTimeBasedRules(prev => ({ ...prev, peakHour: true }));
            } else if (template.category === 'NIGHT') {
                setTimeBasedRules(prev => ({ ...prev, night: true }));
            } else if (template.category === 'WEEKEND') {
                setTimeBasedRules(prev => ({ ...prev, weekend: true }));
            }
        }
    };

    const handleZoneToggle = (zoneId) => {
        setSelectedZones(prev =>
            prev.includes(zoneId)
                ? prev.filter(id => id !== zoneId)
                : [...prev, zoneId]
        );
    };

    const handleVehicleTypeToggle = (type) => {
        setSelectedVehicleTypes(prev => {
            const newTypes = prev.includes(type)
                ? prev.filter(t => t !== type)
                : [...prev, type];

            // Initialize pricing data for new vehicle type
            if (!prev.includes(type) && !pricingData[type]) {
                setPricingData(prevData => ({
                    ...prevData,
                    [type]: {
                        baseFare: 5.00,
                        perKmRate: 1.50,
                        perMinuteRate: 0.50,
                        minimumFare: 8.00,
                        waitingFeePerMinute: 0.50,
                        cancellationFee: 5.00
                    }
                }));
            }

            return newTypes;
        });
    };

    const updatePricingField = (vehicleType, field, value) => {
        setPricingData(prev => ({
            ...prev,
            [vehicleType]: {
                ...prev[vehicleType],
                [field]: parseFloat(value) || 0
            }
        }));
    };

    const handleNext = () => {
        if (currentStep === 1 && selectedZones.length === 0) {
            alert('Please select at least one zone');
            return;
        }
        if (currentStep === 2 && selectedVehicleTypes.length === 0) {
            alert('Please select at least one vehicle type');
            return;
        }
        setCurrentStep(prev => Math.min(prev + 1, 4));
    };

    const handleBack = () => {
        setCurrentStep(prev => Math.max(prev - 1, 1));
    };

    const handleSave = () => {
        // Create tariffs for each zone and vehicle type combination
        const tariffs = [];
        selectedZones.forEach(zoneId => {
            selectedVehicleTypes.forEach(vehicleType => {
                const pricing = pricingData[vehicleType];
                tariffs.push({
                    zoneId,
                    vehicleType,
                    serviceMode: 'TAXI',
                    ...pricing,
                    peakHourMultiplier: timeBasedRules.peakHour ? 1.5 : null,
                    nightMultiplier: timeBasedRules.night ? 1.3 : null,
                    weekendMultiplier: timeBasedRules.weekend ? 1.2 : null,
                    peakHourStart: timeBasedRules.peakHour ? '07:00' : null,
                    peakHourEnd: timeBasedRules.peakHour ? '09:00' : null,
                    nightStart: timeBasedRules.night ? '22:00' : null,
                    nightEnd: timeBasedRules.night ? '06:00' : null
                });
            });
        });

        onSave(tariffs);
        handleReset();
    };

    const handleReset = () => {
        setCurrentStep(1);
        setSelectedZones([]);
        setSelectedVehicleTypes([]);
        setPricingData({});
        setTimeBasedRules({ peakHour: false, night: false, weekend: false });
        setShowTemplates(false);
        onClose();
    };

    const calculatePreview = () => {
        const distance = 10; // km
        const duration = 20; // minutes
        const vehicleType = selectedVehicleTypes[0];

        if (!vehicleType || !pricingData[vehicleType]) return null;

        const pricing = pricingData[vehicleType];
        let price = pricing.baseFare + (distance * pricing.perKmRate) + (duration * pricing.perMinuteRate);
        price = Math.max(price, pricing.minimumFare);

        const peakPrice = timeBasedRules.peakHour ? price * 1.5 : price;
        const nightPrice = timeBasedRules.night ? price * 1.3 : price;
        const weekendPrice = timeBasedRules.weekend ? price * 1.2 : price;

        return { price, peakPrice, nightPrice, weekendPrice };
    };

    const preview = calculatePreview();

    return (
        <Modal
            isOpen={isOpen}
            onClose={handleReset}
            title="💰 Pricing Strategy Builder"
            size="xl"
        >
            {/* Progress Steps */}
            <div className="mb-6">
                <div className="flex items-center justify-between">
                    {[1, 2, 3, 4].map((step) => (
                        <div key={step} className="flex items-center flex-1">
                            <div className={`flex items-center justify-center w-8 h-8 rounded-full ${currentStep >= step
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-gray-200 text-gray-600'
                                }`}>
                                {currentStep > step ? <CheckCircleIcon className="w-5 h-5" /> : step}
                            </div>
                            {step < 4 && (
                                <div className={`flex-1 h-1 mx-2 ${currentStep > step ? 'bg-blue-600' : 'bg-gray-200'
                                    }`} />
                            )}
                        </div>
                    ))}
                </div>
                <div className="flex justify-between mt-2 text-xs text-gray-600">
                    <span>Select Zones</span>
                    <span>Vehicle Types</span>
                    <span>Set Rates</span>
                    <span>Review</span>
                </div>
            </div>

            {/* Step Content */}
            <div className="min-h-[400px]">
                {/* Step 1: Select Zones */}
                {currentStep === 1 && (
                    <div className="space-y-4">
                        <h3 className="text-lg font-semibold">Select Zones for Pricing</h3>
                        <p className="text-sm text-gray-600">
                            Choose one or more zones where this pricing will apply
                        </p>

                        <div className="grid grid-cols-2 gap-3 max-h-96 overflow-y-auto">
                            {zones.map((zone) => (
                                <div
                                    key={zone.id}
                                    className={`border rounded-lg p-4 cursor-pointer transition-all ${selectedZones.includes(zone.id)
                                            ? 'border-blue-500 bg-blue-50'
                                            : 'border-gray-200 hover:border-gray-300'
                                        }`}
                                    onClick={() => handleZoneToggle(zone.id)}
                                >
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center space-x-2">
                                            <span className="text-2xl">{zone.icon || '📍'}</span>
                                            <div>
                                                <div className="font-medium">{zone.zoneName}</div>
                                                <div className="text-xs text-gray-500">{zone.zoneType}</div>
                                            </div>
                                        </div>
                                        {selectedZones.includes(zone.id) && (
                                            <CheckCircleIcon className="w-6 h-6 text-blue-600" />
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>

                        {zones.length === 0 && (
                            <div className="text-center py-8 text-gray-500">
                                <p>No zones available. Please create zones first.</p>
                            </div>
                        )}
                    </div>
                )}

                {/* Step 2: Select Vehicle Types */}
                {currentStep === 2 && (
                    <div className="space-y-4">
                        <h3 className="text-lg font-semibold">Choose Vehicle Types</h3>
                        <p className="text-sm text-gray-600">
                            Select the vehicle types for this pricing strategy
                        </p>

                        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                            {VEHICLE_TYPES.map((type) => (
                                <div
                                    key={type.value}
                                    className={`border rounded-lg p-4 cursor-pointer transition-all ${selectedVehicleTypes.includes(type.value)
                                            ? 'border-blue-500 bg-blue-50'
                                            : 'border-gray-200 hover:border-gray-300'
                                        }`}
                                    onClick={() => handleVehicleTypeToggle(type.value)}
                                >
                                    <div className="text-center space-y-2">
                                        <div className="text-4xl">{type.icon}</div>
                                        <div className="font-medium">{type.label}</div>
                                        {selectedVehicleTypes.includes(type.value) && (
                                            <CheckCircleIcon className="w-6 h-6 text-blue-600 mx-auto" />
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Step 3: Set Pricing */}
                {currentStep === 3 && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-lg font-semibold">Set Pricing Rates</h3>
                                <p className="text-sm text-gray-600">
                                    Configure rates for each vehicle type
                                </p>
                            </div>
                            <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setShowTemplates(!showTemplates)}
                            >
                                📋 {showTemplates ? 'Hide' : 'Use'} Templates
                            </Button>
                        </div>

                        {showTemplates && (
                            <div className="mb-4">
                                <PricingTemplates onSelectTemplate={handleTemplateSelect} />
                            </div>
                        )}

                        {selectedVehicleTypes.map((vehicleType) => (
                            <div key={vehicleType} className="border rounded-lg p-4">
                                <h4 className="font-medium mb-3">
                                    {VEHICLE_TYPES.find(t => t.value === vehicleType)?.icon} {vehicleType}
                                </h4>
                                <div className="grid grid-cols-2 gap-3">
                                    <FormInput
                                        label="Base Fare ($)"
                                        type="number"
                                        step="0.01"
                                        value={pricingData[vehicleType]?.baseFare || ''}
                                        onChange={(e) => updatePricingField(vehicleType, 'baseFare', e.target.value)}
                                    />
                                    <FormInput
                                        label="Per Km Rate ($)"
                                        type="number"
                                        step="0.01"
                                        value={pricingData[vehicleType]?.perKmRate || ''}
                                        onChange={(e) => updatePricingField(vehicleType, 'perKmRate', e.target.value)}
                                    />
                                    <FormInput
                                        label="Per Minute ($)"
                                        type="number"
                                        step="0.01"
                                        value={pricingData[vehicleType]?.perMinuteRate || ''}
                                        onChange={(e) => updatePricingField(vehicleType, 'perMinuteRate', e.target.value)}
                                    />
                                    <FormInput
                                        label="Minimum Fare ($)"
                                        type="number"
                                        step="0.01"
                                        value={pricingData[vehicleType]?.minimumFare || ''}
                                        onChange={(e) => updatePricingField(vehicleType, 'minimumFare', e.target.value)}
                                    />
                                    <FormInput
                                        label="Waiting Fee/Min ($)"
                                        type="number"
                                        step="0.01"
                                        value={pricingData[vehicleType]?.waitingFeePerMinute || ''}
                                        onChange={(e) => updatePricingField(vehicleType, 'waitingFeePerMinute', e.target.value)}
                                    />
                                    <FormInput
                                        label="Cancellation Fee ($)"
                                        type="number"
                                        step="0.01"
                                        value={pricingData[vehicleType]?.cancellationFee || ''}
                                        onChange={(e) => updatePricingField(vehicleType, 'cancellationFee', e.target.value)}
                                    />
                                </div>
                            </div>
                        ))}

                        {/* Time-Based Rules */}
                        <div className="border rounded-lg p-4">
                            <h4 className="font-medium mb-3">Special Conditions (Optional)</h4>
                            <div className="space-y-2">
                                <label className="flex items-center space-x-2">
                                    <input
                                        type="checkbox"
                                        checked={timeBasedRules.peakHour}
                                        onChange={(e) => setTimeBasedRules(prev => ({ ...prev, peakHour: e.target.checked }))}
                                        className="rounded"
                                    />
                                    <span>Peak Hour Surge (1.5x) - 7-9am, 5-7pm</span>
                                </label>
                                <label className="flex items-center space-x-2">
                                    <input
                                        type="checkbox"
                                        checked={timeBasedRules.night}
                                        onChange={(e) => setTimeBasedRules(prev => ({ ...prev, night: e.target.checked }))}
                                        className="rounded"
                                    />
                                    <span>Night Surcharge (1.3x) - 10pm-6am</span>
                                </label>
                                <label className="flex items-center space-x-2">
                                    <input
                                        type="checkbox"
                                        checked={timeBasedRules.weekend}
                                        onChange={(e) => setTimeBasedRules(prev => ({ ...prev, weekend: e.target.checked }))}
                                        className="rounded"
                                    />
                                    <span>Weekend Pricing (1.2x) - Saturday & Sunday</span>
                                </label>
                            </div>
                        </div>
                    </div>
                )}

                {/* Step 4: Review */}
                {currentStep === 4 && (
                    <div className="space-y-4">
                        <h3 className="text-lg font-semibold">Review Your Pricing Strategy</h3>

                        {/* Summary */}
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                            <div className="space-y-2">
                                <div className="flex justify-between">
                                    <span className="font-medium">Zones:</span>
                                    <span>{selectedZones.length} selected</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="font-medium">Vehicle Types:</span>
                                    <span>{selectedVehicleTypes.length} selected</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="font-medium">Total Tariffs:</span>
                                    <span className="font-bold text-blue-600">
                                        {selectedZones.length * selectedVehicleTypes.length}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Price Preview */}
                        {preview && (
                            <div className="border rounded-lg p-4">
                                <h4 className="font-medium mb-3">📊 Price Preview (10km, 20min ride)</h4>
                                <div className="space-y-2">
                                    <div className="flex justify-between">
                                        <span>Regular Price:</span>
                                        <span className="font-medium">${preview.price.toFixed(2)}</span>
                                    </div>
                                    {timeBasedRules.peakHour && (
                                        <div className="flex justify-between text-orange-600">
                                            <span>Peak Hour:</span>
                                            <span className="font-medium">${preview.peakPrice.toFixed(2)}</span>
                                        </div>
                                    )}
                                    {timeBasedRules.night && (
                                        <div className="flex justify-between text-purple-600">
                                            <span>Night Time:</span>
                                            <span className="font-medium">${preview.nightPrice.toFixed(2)}</span>
                                        </div>
                                    )}
                                    {timeBasedRules.weekend && (
                                        <div className="flex justify-between text-green-600">
                                            <span>Weekend:</span>
                                            <span className="font-medium">${preview.weekendPrice.toFixed(2)}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Selected Zones */}
                        <div>
                            <h4 className="font-medium mb-2">Selected Zones:</h4>
                            <div className="flex flex-wrap gap-2">
                                {selectedZones.map(zoneId => {
                                    const zone = zones.find(z => z.id === zoneId);
                                    return zone ? (
                                        <span key={zoneId} className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm">
                                            {zone.icon || '📍'} {zone.zoneName}
                                        </span>
                                    ) : null;
                                })}
                            </div>
                        </div>

                        {/* Selected Vehicle Types */}
                        <div>
                            <h4 className="font-medium mb-2">Selected Vehicle Types:</h4>
                            <div className="flex flex-wrap gap-2">
                                {selectedVehicleTypes.map(type => {
                                    const vehicleType = VEHICLE_TYPES.find(v => v.value === type);
                                    return vehicleType ? (
                                        <span key={type} className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm">
                                            {vehicleType.icon} {type}
                                        </span>
                                    ) : null;
                                })}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Navigation */}
            <div className="flex justify-between mt-6 pt-4 border-t">
                <Button
                    variant="secondary"
                    onClick={handleBack}
                    disabled={currentStep === 1}
                >
                    Back
                </Button>
                <div className="flex space-x-2">
                    <Button
                        variant="secondary"
                        onClick={handleReset}
                    >
                        Cancel
                    </Button>
                    {currentStep < 4 ? (
                        <Button
                            variant="primary"
                            onClick={handleNext}
                        >
                            Next
                        </Button>
                    ) : (
                        <Button
                            variant="primary"
                            onClick={handleSave}
                        >
                            💾 Save Pricing Strategy
                        </Button>
                    )}
                </div>
            </div>
        </Modal>
    );
};

export default PricingWizard;
