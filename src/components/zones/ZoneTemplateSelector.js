import React from 'react';
import { MapPinIcon, CheckCircleIcon } from '@heroicons/react/24/outline';
import { getAllTemplates } from '../../constants/zoneTemplates';

const ZoneTemplateSelector = ({ onSelectTemplate, onCustom }) => {
    const templates = getAllTemplates();

    return (
        <div className="space-y-4">
            <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Quick Zone Creation</h3>
                <p className="text-sm text-gray-600">
                    Choose a template to quickly create a zone, or draw a custom zone on the map
                </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {templates.map((template) => (
                    <button
                        key={template.id}
                        onClick={() => onSelectTemplate(template)}
                        className="relative p-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-all text-left group"
                    >
                        {/* Icon */}
                        <div className="flex items-start justify-between mb-3">
                            <div className="text-4xl">{template.icon}</div>
                            <div
                                className="w-6 h-6 rounded-full"
                                style={{ backgroundColor: template.color }}
                            />
                        </div>

                        {/* Name */}
                        <h4 className="font-semibold text-gray-900 mb-1 group-hover:text-blue-600">
                            {template.name}
                        </h4>

                        {/* Description */}
                        <p className="text-xs text-gray-600 mb-3">
                            {template.description}
                        </p>

                        {/* Details */}
                        <div className="flex items-center gap-2 text-xs text-gray-500">
                            <MapPinIcon className="w-4 h-4" />
                            <span className="capitalize">{template.geometryType.toLowerCase()}</span>
                            {template.radius && (
                                <>
                                    <span>•</span>
                                    <span>{template.radius} km radius</span>
                                </>
                            )}
                        </div>

                        {/* Suggested pricing badge */}
                        {template.suggestedPricing && (
                            <div className="mt-2 inline-block px-2 py-1 bg-green-100 text-green-800 text-xs rounded">
                                💰 Pricing included
                            </div>
                        )}

                        {/* Hover effect */}
                        <div className="absolute inset-0 border-2 border-transparent group-hover:border-blue-500 rounded-lg pointer-events-none transition-colors" />
                    </button>
                ))}

                {/* Custom zone button */}
                <button
                    onClick={onCustom}
                    className="relative p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-blue-500 hover:bg-gray-50 transition-all text-left group"
                >
                    <div className="flex items-center justify-center h-full">
                        <div className="text-center">
                            <div className="text-4xl mb-2">✏️</div>
                            <h4 className="font-semibold text-gray-900 mb-1 group-hover:text-blue-600">
                                Custom Zone
                            </h4>
                            <p className="text-xs text-gray-600">
                                Draw your own zone on the map
                            </p>
                        </div>
                    </div>
                </button>
            </div>

            {/* Info box */}
            <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-start gap-3">
                    <CheckCircleIcon className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-blue-900">
                        <p className="font-medium mb-1">Templates are fully customizable</p>
                        <p className="text-blue-700">
                            After selecting a template, you can adjust the zone size, position, name, and all other properties before saving.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ZoneTemplateSelector;
