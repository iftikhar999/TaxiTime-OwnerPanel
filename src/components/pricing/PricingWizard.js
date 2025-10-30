import React, { useState } from 'react';
import { 
    CheckCircleIcon, 
    XMarkIcon,
    ChevronLeftIcon,
    ChevronRightIcon 
} from '@heroicons/react/24/outline';
import { FormInput, FormSelect, Button } from '../ui';
import { getAllTemplates } from '../../constants/pricingTemplates';
import { calculateEstimatedPrice, isPeakHour, isNightTime, isWeekend } from '../../constants/pricingTemplates';

const VEHICLE_TYPES = [
    { value: 'SEDAN', label: 'Sedan 🚗' },
    { value: 'SUV', label: 'SUV 🚙' },
    { value: 'VAN', label: 'Van 🚐' },
    { value: 'LUXURY', label: 'Luxury 🏎️' }
];

const PricingWizard = ({ zones = [], onComplete, onCancel, initialData = {} }) => {
    const [step, setStep] = useState(1);
    const [formData, setFormData] = useState({
        selectedZones: initialData.selectedZones || [],
        vehicleTypes: initialData.vehicleTypes || [],
        template: initialData.template || null,
        name: initialData.name || '',
        baseFare: initialData.baseFare || '',
        perKmRate: initialData.perKmRate || '',
        perMinuteRate: initialData.perMinuteRate || '',
        minimumFare: initialData.minimumFare || '',
        waitingFeePerMinute: initialData.waitingFeePerMinute || '0',
        cancellationFee: initialData.cancellationFee || '0',
        bookingFee: initialData.bookingFee || '0',
        airportFee: initialData.airportFee || '0',
        // Time-based
        peakHourMultiplier: initialData.peakHourMultiplier || '',
        peakHourStart: initialData.peakHourStart || '',
        peakHourEnd: initialData.peakHourEnd || '',
        peakHour2Start: initialData.peakHour2Start || '',
        peakHour2End: initialData.peakHour2End || '',
        weekendMultiplier: initialData.weekendMultiplier || '',
        nightMultiplier: initialData.nightMultiplier || '',
        nightStart: initialData.nightStart || '',
        nightEnd: initialData.nightEnd || ''
    });

    const templates = getAllTemplates();
    const totalSteps = 4;

    const handleZoneToggle = (zoneId) => {
        setFormData(prev => ({
            ...prev,
            selectedZones: prev.selectedZones.includes(zoneId)
                ? prev.selectedZones.filter(id => id !== zoneId)
                : [...prev.selectedZones, zoneId]
        }));
    };

    const handleVehicleTypeToggle = (type) => {
        setFormData(prev => ({
            ...prev,
            vehicleTypes: prev.vehicleTypes.includes(type)
                ? prev.vehicleTypes.filter(t => t !== type)
                : [...prev.vehicleTypes, type]
        }));
    };

    const handleTemplateSelect = (template) => {
        setFormData(prev => ({
            ...prev,
            template: template.id,
            ...template.templateData
        }));
    };

    const handleNext = () => {
        if (step < totalSteps) {
            setStep(step + 1);
        }
    };

    const handleBack = () => {
        if (step > 1) {
            setStep(step - 1);
        }
    };

    const handleSubmit = () => {
        onComplete(formData);
    };

    const canProceedToNext = () => {
        switch (step) {
            case 1:
                return formData.selectedZones.length > 0;
            case 2:
                return formData.vehicleTypes.length > 0;
            case 3:
                return formData.baseFare && formData.perKmRate && formData.perMinuteRate && formData.minimumFare;
            default:
                return true;
        }
    };

    const estimatedPrice = formData.baseFare && formData.perKmRate && formData.perMinuteRate
        ? calculateEstimatedPrice(formData, 10, 15, {
            isPeakHour: isPeakHour(formData),
            isNightTime: isNightTime(formData),
            isWeekend: isWeekend()
        })
        : null;

    return (
        <div className="space-y-6">
            {/* Progress bar */}
            <div>
                <div className="flex items-center justify-between mb-2">
                    <h3 className="text-lg font-semibold text-gray-900">Create Pricing Strategy</h3>
                    <span className="text-sm text-gray-600">Step {step} of {totalSteps}</span>
                </div>
                <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div 
                        className="h-full bg-blue-600 transition-all duration-300"
                        style={{ width: `${(step / totalSteps) * 100}%` }}
                    />
                </div>
            </div>

            {/* Step 1: Select Zones */}
            {step === 1 && (
                <div className="space-y-4">
                    <div>
                        <h4 className="font-medium text-gray-900 mb-2">Select Zone(s)</h4>
                        <p className="text-sm text-gray-600">Choose which zones this pricing will apply to</p>
                    </div>

                    {zones.length === 0 ? (
                        <div className="p-8 text-center border-2 border-dashed border-gray-300 rounded-lg">
                            <p className="text-gray-600">No zones available. Please create a zone first.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {zones.map(zone => (
                                <button
                                    key={zone.id}
                                    onClick={() => handleZoneToggle(zone.id)}
                                    className={`p-4 border-2 rounded-lg text-left transition-all ${
                                        formData.selectedZones.includes(zone.id)
                                            ? 'border-blue-500 bg-blue-50'
                                            : 'border-gray-200 hover:border-gray-300'
                                    }`}
                                >
                                    <div className="flex items-start justify-between">
                                        <div className="flex-1">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="text-xl">{zone.icon || '📍'}</span>
                                                <span className="font-medium text-gray-900">{zone.zoneName || zone.name}</span>
                                            </div>
                                            <div className="flex items-center gap-2 text-xs text-gray-500">
                                                <div
                                                    className="w-3 h-3 rounded-full"
                                                    style={{ backgroundColor: zone.color || '#3B82F6' }}
                                                />
                                                <span className="capitalize">{zone.zoneType?.toLowerCase().replace('_', ' ')}</span>
                                            </div>
                                        </div>
                                        {formData.selectedZones.includes(zone.id) && (
                                            <CheckCircleIcon className="w-6 h-6 text-blue-600" />
                                        )}
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Step 2: Select Vehicle Types */}
            {step === 2 && (
                <div className="space-y-4">
                    <div>
                        <h4 className="font-medium text-gray-900 mb-2">Choose Vehicle Types</h4>
                        <p className="text-sm text-gray-600">Select which vehicle types this pricing applies to</p>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        {VEHICLE_TYPES.map(type => (
                            <button
                                key={type.value}
                                onClick={() => handleVehicleTypeToggle(type.value)}
                                className={`p-4 border-2 rounded-lg text-center transition-all ${
                                    formData.vehicleTypes.includes(type.value)
                                        ? 'border-blue-500 bg-blue-50'
                                        : 'border-gray-200 hover:border-gray-300'
                                }`}
                            >
                                <div className="text-3xl mb-2">{type.label.split(' ')[1]}</div>
                                <div className="font-medium text-gray-900">{type.label.split(' ')[0]}</div>
                                {formData.vehicleTypes.includes(type.value) && (
                                    <CheckCircleIcon className="w-5 h-5 text-blue-600 mx-auto mt-2" />
                                )}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* Step 3: Set Base Pricing */}
            {step === 3 && (
                <div className="space-y-4">
                    <div>
                        <h4 className="font-medium text-gray-900 mb-2">Set Base Pricing</h4>
                        <p className="text-sm text-gray-600">Choose a template or set custom rates</p>
                    </div>

                    {/* Template selector */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Pricing Template (Optional)
                        </label>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
                            {templates.map(template => (
                                <button
                                    key={template.id}
                                    onClick={() => handleTemplateSelect(template)}
                                    className={`p-3 border rounded-lg text-left text-xs transition-all ${
                                        formData.template === template.id
                                            ? 'border-blue-500 bg-blue-50'
                                            : 'border-gray-200 hover:border-gray-300'
                                    }`}
                                >
                                    <div className="text-lg mb-1">{template.icon}</div>
                                    <div className="font-medium text-gray-900 truncate">{template.name}</div>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Pricing inputs */}
                    <div className="grid grid-cols-2 gap-4">
                        <FormInput
                            label="Base Fare ($)"
                            type="number"
                            step="0.01"
                            value={formData.baseFare}
                            onChange={(e) => setFormData({ ...formData, baseFare: e.target.value })}
                            required
                            icon={<span className="text-gray-500">💵</span>}
                        />
                        <FormInput
                            label="Per Km Rate ($)"
                            type="number"
                            step="0.01"
                            value={formData.perKmRate}
                            onChange={(e) => setFormData({ ...formData, perKmRate: e.target.value })}
                            required
                            icon={<span className="text-gray-500">📏</span>}
                        />
                        <FormInput
                            label="Per Minute Rate ($)"
                            type="number"
                            step="0.01"
                            value={formData.perMinuteRate}
                            onChange={(e) => setFormData({ ...formData, perMinuteRate: e.target.value })}
                            required
                            icon={<span className="text-gray-500">⏱️</span>}
                        />
                        <FormInput
                            label="Minimum Fare ($)"
                            type="number"
                            step="0.01"
                            value={formData.minimumFare}
                            onChange={(e) => setFormData({ ...formData, minimumFare: e.target.value })}
                            required
                            icon={<span className="text-gray-500">💰</span>}
                        />
                    </div>

                    {/* Additional fees */}
                    <div className="grid grid-cols-2 gap-4">
                        <FormInput
                            label="Waiting Fee ($/min)"
                            type="number"
                            step="0.01"
                            value={formData.waitingFeePerMinute}
                            onChange={(e) => setFormData({ ...formData, waitingFeePerMinute: e.target.value })}
                        />
                        <FormInput
                            label="Cancellation Fee ($)"
                            type="number"
                            step="0.01"
                            value={formData.cancellationFee}
                            onChange={(e) => setFormData({ ...formData, cancellationFee: e.target.value })}
                        />
                        <FormInput
                            label="Booking Fee ($)"
                            type="number"
                            step="0.01"
                            value={formData.bookingFee}
                            onChange={(e) => setFormData({ ...formData, bookingFee: e.target.value })}
                        />
                        <FormInput
                            label="Airport Fee ($)"
                            type="number"
                            step="0.01"
                            value={formData.airportFee}
                            onChange={(e) => setFormData({ ...formData, airportFee: e.target.value })}
                        />
                    </div>

                    {/* Price preview */}
                    {estimatedPrice && (
                        <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
                            <div className="text-sm font-medium text-green-900 mb-1">
                                📊 Price Preview (10km, 15min ride)
                            </div>
                            <div className="text-2xl font-bold text-green-700">
                                ${estimatedPrice.toFixed(2)}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Step 4: Time-Based Rules (Optional) */}
            {step === 4 && (
                <div className="space-y-4">
                    <div>
                        <h4 className="font-medium text-gray-900 mb-2">Special Conditions (Optional)</h4>
                        <p className="text-sm text-gray-600">Add time-based pricing rules to maximize revenue</p>
                    </div>

                    {/* Peak Hour */}
                    <div className="p-4 border border-gray-200 rounded-lg space-y-3">
                        <label className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={!!formData.peakHourMultiplier}
                                onChange={(e) => setFormData({ 
                                    ...formData, 
                                    peakHourMultiplier: e.target.checked ? '1.5' : ''
                                })}
                                className="rounded text-blue-600"
                            />
                            <span className="font-medium text-gray-900">📈 Peak Hour Surge</span>
                        </label>
                        {formData.peakHourMultiplier && (
                            <div className="grid grid-cols-3 gap-3 ml-6">
                                <FormInput
                                    label="Multiplier"
                                    type="number"
                                    step="0.1"
                                    value={formData.peakHourMultiplier}
                                    onChange={(e) => setFormData({ ...formData, peakHourMultiplier: e.target.value })}
                                    placeholder="1.5"
                                />
                                <FormInput
                                    label="Start Time"
                                    type="time"
                                    value={formData.peakHourStart}
                                    onChange={(e) => setFormData({ ...formData, peakHourStart: e.target.value })}
                                />
                                <FormInput
                                    label="End Time"
                                    type="time"
                                    value={formData.peakHourEnd}
                                    onChange={(e) => setFormData({ ...formData, peakHourEnd: e.target.value })}
                                />
                            </div>
                        )}
                    </div>

                    {/* Night Surcharge */}
                    <div className="p-4 border border-gray-200 rounded-lg space-y-3">
                        <label className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={!!formData.nightMultiplier}
                                onChange={(e) => setFormData({ 
                                    ...formData, 
                                    nightMultiplier: e.target.checked ? '1.3' : ''
                                })}
                                className="rounded text-blue-600"
                            />
                            <span className="font-medium text-gray-900">🌙 Night Surcharge</span>
                        </label>
                        {formData.nightMultiplier && (
                            <div className="grid grid-cols-3 gap-3 ml-6">
                                <FormInput
                                    label="Multiplier"
                                    type="number"
                                    step="0.1"
                                    value={formData.nightMultiplier}
                                    onChange={(e) => setFormData({ ...formData, nightMultiplier: e.target.value })}
                                    placeholder="1.3"
                                />
                                <FormInput
                                    label="Start Time"
                                    type="time"
                                    value={formData.nightStart}
                                    onChange={(e) => setFormData({ ...formData, nightStart: e.target.value })}
                                    placeholder="22:00"
                                />
                                <FormInput
                                    label="End Time"
                                    type="time"
                                    value={formData.nightEnd}
                                    onChange={(e) => setFormData({ ...formData, nightEnd: e.target.value })}
                                    placeholder="06:00"
                                />
                            </div>
                        )}
                    </div>

                    {/* Weekend Pricing */}
                    <div className="p-4 border border-gray-200 rounded-lg space-y-3">
                        <label className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={!!formData.weekendMultiplier}
                                onChange={(e) => setFormData({ 
                                    ...formData, 
                                    weekendMultiplier: e.target.checked ? '1.2' : ''
                                })}
                                className="rounded text-blue-600"
                            />
                            <span className="font-medium text-gray-900">🎉 Weekend Pricing</span>
                        </label>
                        {formData.weekendMultiplier && (
                            <div className="ml-6">
                                <FormInput
                                    label="Multiplier"
                                    type="number"
                                    step="0.1"
                                    value={formData.weekendMultiplier}
                                    onChange={(e) => setFormData({ ...formData, weekendMultiplier: e.target.value })}
                                    placeholder="1.2"
                                />
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Navigation buttons */}
            <div className="flex justify-between pt-4 border-t border-gray-200">
                <div>
                    {step > 1 && (
                        <Button
                            variant="secondary"
                            onClick={handleBack}
                            icon={<ChevronLeftIcon className="w-5 h-5" />}
                        >
                            Back
                        </Button>
                    )}
                </div>
                <div className="flex gap-3">
                    <Button
                        variant="ghost"
                        onClick={onCancel}
                        icon={<XMarkIcon className="w-5 h-5" />}
                    >
                        Cancel
                    </Button>
                    {step < totalSteps ? (
                        <Button
                            variant="primary"
                            onClick={handleNext}
                            disabled={!canProceedToNext()}
                            icon={<ChevronRightIcon className="w-5 h-5" />}
                            iconPosition="right"
                        >
                            Next
                        </Button>
                    ) : (
                        <Button
                            variant="primary"
                            onClick={handleSubmit}
                            disabled={!canProceedToNext()}
                            icon={<CheckCircleIcon className="w-5 h-5" />}
                        >
                            Create Pricing
                        </Button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default PricingWizard;
