import { CheckIcon, MapPinIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { Circle, GoogleMap, Polygon, Rectangle, useJsApiLoader } from '@react-google-maps/api';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fixCoordinateFormat } from '../../debug/zone-debug';
import { Button } from '../ui';

const libraries = ['drawing', 'places'];

const mapContainerStyle = {
    width: '100%',
    height: '600px'
};



const zoneTypeColors = {
    CITY_CENTER: '#FF6B6B',
    AIRPORT: '#4ECDC4',
    BUSINESS_DISTRICT: '#45B7D1',
    RESIDENTIAL: '#96CEB4',
    SUBURB: '#FFEAA7',
    COMMERCIAL: '#DFE6E9',
    INDUSTRIAL: '#A29BFE',
    CUSTOM: '#FD79A8'
};

const GoogleMapDrawing = ({
    isOpen,
    onClose,
    template,
    zones = [],
    mapCenter,
    onZoneCreated,
    onZoneEdited,
    onZoneDeleted
}) => {
    const { isLoaded, loadError } = useJsApiLoader({
        id: 'google-map-script',
        googleMapsApiKey: process.env.REACT_APP_GOOGLE_MAPS_API_KEY || 'AIzaSyBhcA7J8ZefAwlzhuYUNDIf_W3Yzy_16gA',
        libraries,
    });

    const [map, setMap] = useState(null);
    const [drawingManager, setDrawingManager] = useState(null);
    const [currentShape, setCurrentShape] = useState(null);
    const [center, setCenter] = useState(mapCenter || { lat: 40.7128, lng: -74.0060 });
    const [drawingOptions, setDrawingOptions] = useState(null);

    // Track if we've loaded the template shape to prevent re-loading
    const templateLoadedRef = useRef(null);

    // Zone form state
    const [zoneName, setZoneName] = useState(template?.zoneName || '');
    const [zoneType, setZoneType] = useState(template?.zoneType || 'CUSTOM');
    const [description, setDescription] = useState(template?.description || '');
    const [icon, setIcon] = useState(template?.icon || '📍');

    // Memoize drawing options to prevent infinite re-renders
    const memoizedDrawingOptions = useMemo(() => {
        if (!window.google || !window.google.maps || !window.google.maps.drawing) {
            return {};
        }

        return {
            drawingControl: true,
            drawingControlOptions: {
                position: window.google.maps.ControlPosition.TOP_CENTER,
                drawingModes: [
                    window.google.maps.drawing.OverlayType.CIRCLE,
                    window.google.maps.drawing.OverlayType.RECTANGLE,
                    window.google.maps.drawing.OverlayType.POLYGON,
                ],
            },
            circleOptions: {
                fillColor: '#4F46E5',
                fillOpacity: 0.2,
                strokeWeight: 2,
                strokeColor: '#4F46E5',
                clickable: true,
                editable: true,
                zIndex: 1,
            },
            rectangleOptions: {
                fillColor: '#4F46E5',
                fillOpacity: 0.2,
                strokeWeight: 2,
                strokeColor: '#4F46E5',
                clickable: true,
                editable: true,
                zIndex: 1,
            },
            polygonOptions: {
                fillColor: '#4F46E5',
                fillOpacity: 0.2,
                strokeWeight: 2,
                strokeColor: '#4F46E5',
                clickable: true,
                editable: true,
                zIndex: 1,
            },
        };
    }, [isLoaded]);

    // Initialize drawing options once Google Maps is loaded
    useEffect(() => {
        if (isLoaded && window.google && Object.keys(memoizedDrawingOptions).length > 0) {
            setDrawingOptions(memoizedDrawingOptions);
        }
    }, [isLoaded, memoizedDrawingOptions]);

    useEffect(() => {
        if (mapCenter) {
            setCenter(mapCenter);
        }
    }, [mapCenter]);

    useEffect(() => {
        if (template) {
            setZoneName(template.zoneName || '');
            setZoneType(template.zoneType || 'CUSTOM');
            setDescription(template.description || '');
            setIcon(template.icon || '📍');
        } else {
            // Reset template loaded ref when no template
            templateLoadedRef.current = null;
        }
    }, [template]);

    // Load existing zone shape for editing
    useEffect(() => {
        if (map && isLoaded && template && (template.coordinates || template.centerPoint || template.bounds) && window.google) {
            // Prevent re-loading the same template
            if (templateLoadedRef.current === template.id) {
                return;
            }
            templateLoadedRef.current = template.id;

            // Clear any existing shape
            if (currentShape) {
                currentShape.setMap(null);
            }

            let shape = null;
            const color = zoneTypeColors[template.zoneType] || '#4F46E5';

            if (template.geometryType === 'POLYGON' && template.coordinates) {
                // Create polygon from coordinates
                const paths = template.coordinates.map(coord =>
                    new window.google.maps.LatLng(coord.lat, coord.lng)
                );

                shape = new window.google.maps.Polygon({
                    paths: paths,
                    fillColor: color,
                    fillOpacity: 0.2,
                    strokeColor: color,
                    strokeWeight: 2,
                    editable: true,
                    draggable: true,
                    map: map
                });
            } else if (template.geometryType === 'CIRCLE' && template.centerPoint && template.radius) {
                // Create circle from center and radius
                shape = new window.google.maps.Circle({
                    center: new window.google.maps.LatLng(template.centerPoint.lat, template.centerPoint.lng),
                    radius: template.radius * 1000, // Convert km to meters
                    fillColor: color,
                    fillOpacity: 0.2,
                    strokeColor: color,
                    strokeWeight: 2,
                    editable: true,
                    draggable: true,
                    map: map
                });
            } else if (template.geometryType === 'RECTANGLE' && template.bounds) {
                // Create rectangle from bounds
                const bounds = new window.google.maps.LatLngBounds(
                    new window.google.maps.LatLng(template.bounds.south, template.bounds.west),
                    new window.google.maps.LatLng(template.bounds.north, template.bounds.east)
                );

                shape = new window.google.maps.Rectangle({
                    bounds: bounds,
                    fillColor: color,
                    fillOpacity: 0.2,
                    strokeColor: color,
                    strokeWeight: 2,
                    editable: true,
                    draggable: true,
                    map: map
                });
            }

            if (shape) {
                setCurrentShape(shape);

                // Center the map on the shape
                if (template.centerPoint) {
                    map.setCenter(template.centerPoint);
                    map.setZoom(13);
                } else if (template.coordinates && template.coordinates.length > 0) {
                    const bounds = new window.google.maps.LatLngBounds();
                    template.coordinates.forEach(coord => {
                        bounds.extend(new window.google.maps.LatLng(coord.lat, coord.lng));
                    });
                    map.fitBounds(bounds);
                }
            }
        }
    }, [map, isLoaded, template]);

    const onLoad = useCallback((map) => {
        setMap(map);

        // Initialize drawing manager directly after map loads
        if (window.google && window.google.maps && window.google.maps.drawing) {
            setTimeout(() => {
                const drawingManager = new window.google.maps.drawing.DrawingManager({
                    drawingMode: null,
                    drawingControl: true,
                    drawingControlOptions: {
                        position: window.google.maps.ControlPosition.TOP_CENTER,
                        drawingModes: [
                            window.google.maps.drawing.OverlayType.CIRCLE,
                            window.google.maps.drawing.OverlayType.POLYGON,
                            window.google.maps.drawing.OverlayType.RECTANGLE,
                        ],
                    },
                    circleOptions: {
                        fillColor: '#4F46E5',
                        fillOpacity: 0.2,
                        strokeWeight: 2,
                        strokeColor: '#4F46E5',
                        clickable: true,
                        editable: true,
                        zIndex: 1,
                    },
                    polygonOptions: {
                        fillColor: '#4F46E5',
                        fillOpacity: 0.2,
                        strokeWeight: 2,
                        strokeColor: '#4F46E5',
                        clickable: true,
                        editable: true,
                        zIndex: 1,
                    },
                    rectangleOptions: {
                        fillColor: '#4F46E5',
                        fillOpacity: 0.2,
                        strokeWeight: 2,
                        strokeColor: '#4F46E5',
                        clickable: true,
                        editable: true,
                        zIndex: 1,
                    },
                });

                drawingManager.setMap(map);
                setDrawingManager(drawingManager);

                // Add listeners for completed shapes
                window.google.maps.event.addListener(drawingManager, 'circlecomplete', (shape) => {
                    onShapeComplete(shape);
                });

                window.google.maps.event.addListener(drawingManager, 'polygoncomplete', (shape) => {
                    onShapeComplete(shape);
                });

                window.google.maps.event.addListener(drawingManager, 'rectanglecomplete', (shape) => {
                    onShapeComplete(shape);
                });

            }, 500); // Give some time for the map to fully initialize
        }
    }, []); // We'll define onShapeComplete before this callback

    const onUnmount = useCallback(() => {
        setMap(null);
    }, []);

    const onDrawingManagerLoad = useCallback((drawingManager) => {
        setDrawingManager(drawingManager);
    }, []);

    const onShapeComplete = useCallback((shape) => {
        // Use functional update to avoid dependency on currentShape
        setCurrentShape(prevShape => {
            // Remove previous shape if exists
            if (prevShape) {
                prevShape.setMap(null);
            }
            return shape;
        });

        // Apply zone color
        const color = zoneTypeColors[zoneType] || '#4F46E5';
        shape.setOptions({
            fillColor: color,
            strokeColor: color,
        });

        // Stop drawing mode after shape is complete
        if (drawingManager) {
            drawingManager.setDrawingMode(null);
        }
    }, [drawingManager, zoneType]);

    const handleSaveZone = () => {
        if (!currentShape) {
            alert('Please draw a zone on the map first');
            return;
        }

        if (!zoneName.trim()) {
            alert('Please enter a zone name');
            return;
        }

        let zoneData = {
            zoneName: zoneName.trim(),
            zoneType,
            description: description.trim(),
            icon,
            color: zoneTypeColors[zoneType] || '#4F46E5',
        };

        // Extract geometry based on shape type
        const shapeType = currentShape.type || currentShape.constructor.name;

        if (shapeType === 'circle' || shapeType === 'Circle' || currentShape.getRadius) {
            // Circle
            const centerLatLng = currentShape.getCenter();
            const radius = currentShape.getRadius() / 1000; // Convert to km

            zoneData.geometryType = 'CIRCLE';
            zoneData.centerPoint = {
                lat: centerLatLng.lat(),
                lng: centerLatLng.lng()
            };
            zoneData.radius = radius;
        } else if (shapeType === 'rectangle' || shapeType === 'Rectangle' || (currentShape.getBounds && !currentShape.getPath)) {
            // Rectangle
            const bounds = currentShape.getBounds();
            const ne = bounds.getNorthEast();
            const sw = bounds.getSouthWest();

            zoneData.geometryType = 'RECTANGLE';
            zoneData.bounds = {
                north: ne.lat(),
                south: sw.lat(),
                east: ne.lng(),
                west: sw.lng()
            };
            zoneData.centerPoint = {
                lat: bounds.getCenter().lat(),
                lng: bounds.getCenter().lng()
            };
        } else if (shapeType === 'polygon' || shapeType === 'Polygon' || currentShape.getPath) {
            // Polygon
            const path = currentShape.getPath();
            const coordinates = [];

            for (let i = 0; i < path.getLength(); i++) {
                const latLng = path.getAt(i);
                coordinates.push({
                    lat: latLng.lat(),
                    lng: latLng.lng()
                });
            }

            // Calculate center
            const bounds = new window.google.maps.LatLngBounds();
            coordinates.forEach(coord => {
                bounds.extend(new window.google.maps.LatLng(coord.lat, coord.lng));
            });

            zoneData.geometryType = 'POLYGON';
            zoneData.coordinates = coordinates;
            zoneData.centerPoint = {
                lat: bounds.getCenter().lat(),
                lng: bounds.getCenter().lng()
            };
        }

        // Call the appropriate callback based on whether we're editing or creating
        if (template && onZoneEdited) {
            // Include the zone ID for editing
            zoneData.id = template.id;
            onZoneEdited(zoneData);
        } else {
            onZoneCreated(zoneData);
        }
    };

    const handleClearShape = () => {
        if (currentShape) {
            currentShape.setMap(null);
            setCurrentShape(null);
        }
    };

    const handleUseCurrentLocation = () => {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const newCenter = {
                        lat: position.coords.latitude,
                        lng: position.coords.longitude
                    };
                    setCenter(newCenter);
                    if (map) {
                        map.panTo(newCenter);
                        map.setZoom(13);
                    }
                },
                (error) => {
                    console.error('Error getting location:', error);
                    alert('Unable to get your current location');
                }
            );
        } else {
            alert('Geolocation is not supported by your browser');
        }
    };

    if (!isOpen) return null;

    if (loadError) {
        return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
                <div className="bg-white rounded-lg p-6 max-w-md">
                    <h3 className="text-lg font-semibold text-red-600 mb-2">Map Loading Error</h3>
                    <p className="text-gray-600">Failed to load Google Maps. Please check your API key.</p>
                    <Button onClick={onClose} className="mt-4">Close</Button>
                </div>
            </div>
        );
    }

    return (
        <div className="fixed inset-0 z-50 overflow-y-auto">
            <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:p-0">
                {/* Background overlay */}
                <div className="fixed inset-0 transition-opacity bg-gray-500 bg-opacity-75" onClick={onClose}></div>

                {/* Modal panel */}
                <div className="relative inline-block w-full max-w-6xl overflow-hidden text-left align-middle transition-all transform bg-white shadow-xl rounded-2xl">
                    {/* Header */}
                    <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-indigo-50">
                        <div>
                            <h3 className="text-2xl font-bold text-gray-900">
                                {template ? `Edit ${template.zoneName}` : 'Create Service Zone'}
                            </h3>
                            <p className="mt-1 text-sm text-gray-600">
                                {template ? 'Modify your zone boundaries and details' : 'Draw your zone on the map and configure details'}
                            </p>
                        </div>
                        <button
                            onClick={onClose}
                            className="text-gray-400 hover:text-gray-600 transition-colors"
                        >
                            <XMarkIcon className="w-6 h-6" />
                        </button>
                    </div>

                    {/* Content */}
                    <div className="flex flex-col lg:flex-row">
                        {/* Left Panel - Form */}
                        <div className="w-full lg:w-80 p-6 border-r border-gray-200 bg-gray-50">
                            <div className="space-y-4">
                                {/* Zone Name */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Zone Name *
                                    </label>
                                    <input
                                        type="text"
                                        value={zoneName}
                                        onChange={(e) => setZoneName(e.target.value)}
                                        placeholder="e.g., Downtown Area"
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    />
                                </div>

                                {/* Zone Type */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Zone Type
                                    </label>
                                    <select
                                        value={zoneType}
                                        onChange={(e) => setZoneType(e.target.value)}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    >
                                        <option value="CITY_CENTER">City Center</option>
                                        <option value="AIRPORT">Airport</option>
                                        <option value="BUSINESS_DISTRICT">Business District</option>
                                        <option value="RESIDENTIAL">Residential</option>
                                        <option value="SUBURB">Suburb</option>
                                        <option value="COMMERCIAL">Commercial</option>
                                        <option value="INDUSTRIAL">Industrial</option>
                                        <option value="CUSTOM">Custom</option>
                                    </select>
                                    {/* Color indicator */}
                                    <div className="mt-2 flex items-center text-sm text-gray-600">
                                        <div
                                            className="w-4 h-4 rounded mr-2"
                                            style={{ backgroundColor: zoneTypeColors[zoneType] }}
                                        />
                                        Zone Color
                                    </div>
                                </div>

                                {/* Icon */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Icon (Emoji)
                                    </label>
                                    <input
                                        type="text"
                                        value={icon}
                                        onChange={(e) => setIcon(e.target.value)}
                                        placeholder="📍"
                                        maxLength={2}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-2xl"
                                    />
                                </div>

                                {/* Description */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Description
                                    </label>
                                    <textarea
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                        placeholder="Describe this zone..."
                                        rows={3}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                                    />
                                </div>

                                {/* Current Location Button */}
                                <Button
                                    onClick={handleUseCurrentLocation}
                                    variant="outline"
                                    className="w-full"
                                >
                                    <MapPinIcon className="w-4 h-4 mr-2" />
                                    Use My Location
                                </Button>

                                {/* Clear Shape */}
                                {currentShape && (
                                    <Button
                                        onClick={handleClearShape}
                                        variant="outline"
                                        className="w-full text-red-600 border-red-300 hover:bg-red-50"
                                    >
                                        Clear Drawing
                                    </Button>
                                )}

                                {/* Instructions */}
                                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                                    <p className="text-sm text-blue-800 font-medium mb-1">
                                        📝 How to Draw:
                                    </p>
                                    <ul className="text-xs text-blue-700 space-y-1 list-disc list-inside">
                                        <li>Click drawing tools above map</li>
                                        <li>Draw your zone area</li>
                                        <li>Edit by dragging points</li>
                                        <li>Save when ready</li>
                                    </ul>
                                </div>
                            </div>
                        </div>

                        {/* Right Panel - Map */}
                        <div className="flex-1">
                            {!isLoaded ? (
                                <div className="flex items-center justify-center h-96">
                                    <div className="text-center">
                                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                                        <p className="text-gray-600">Loading Google Maps...</p>
                                    </div>
                                </div>
                            ) : (
                                <GoogleMap
                                    mapContainerStyle={mapContainerStyle}
                                    center={center}
                                    zoom={13}
                                    onLoad={onLoad}
                                    onUnmount={onUnmount}
                                    options={{
                                        streetViewControl: false,
                                        mapTypeControl: true,
                                        fullscreenControl: false,
                                    }}
                                >
                                    {/* Drawing Manager is now created directly in onLoad callback */}

                                    {/* Existing zones (read-only overlay) */}
                                    {fixCoordinateFormat(zones).map((zone) => {
                                        const color = zone.color || '#94A3B8';

                                        if (zone.geometryType === 'CIRCLE' && zone.centerPoint && zone.radius) {
                                            return (
                                                <Circle
                                                    key={zone.id}
                                                    center={zone.centerPoint}
                                                    radius={zone.radius * 1000}
                                                    options={{
                                                        fillColor: color,
                                                        fillOpacity: 0.15,
                                                        strokeColor: color,
                                                        strokeWeight: 1,
                                                        clickable: false,
                                                    }}
                                                />
                                            );
                                        }

                                        if (zone.geometryType === 'RECTANGLE' && zone.bounds) {
                                            return (
                                                <Rectangle
                                                    key={zone.id}
                                                    bounds={{
                                                        north: zone.bounds.north,
                                                        south: zone.bounds.south,
                                                        east: zone.bounds.east,
                                                        west: zone.bounds.west,
                                                    }}
                                                    options={{
                                                        fillColor: color,
                                                        fillOpacity: 0.15,
                                                        strokeColor: color,
                                                        strokeWeight: 1,
                                                        clickable: false,
                                                    }}
                                                />
                                            );
                                        }

                                        if (zone.geometryType === 'POLYGON' && zone.coordinates && zone.coordinates.length > 0) {
                                            const paths = zone.coordinates.map(coord => ({
                                                lat: coord.lat,
                                                lng: coord.lng
                                            })).filter(coord => coord.lat !== undefined && coord.lng !== undefined);

                                            if (paths.length < 3) return null;

                                            return (
                                                <Polygon
                                                    key={zone.id}
                                                    paths={paths}
                                                    options={{
                                                        fillColor: color,
                                                        fillOpacity: 0.15,
                                                        strokeColor: color,
                                                        strokeWeight: 1,
                                                        clickable: false,
                                                    }}
                                                />
                                            );
                                        }

                                        return null;
                                    })}
                                </GoogleMap>
                            )}
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200 bg-gray-50">
                        <div className="text-sm text-gray-600">
                            {currentShape ? (
                                <span className="flex items-center text-green-600">
                                    <CheckIcon className="w-4 h-4 mr-1" />
                                    Zone drawn - Ready to save
                                </span>
                            ) : (
                                'Use the drawing tools to create your zone'
                            )}
                        </div>
                        <div className="flex space-x-3">
                            <Button
                                onClick={onClose}
                                variant="outline"
                            >
                                Cancel
                            </Button>
                            <Button
                                onClick={handleSaveZone}
                                disabled={!currentShape || !zoneName.trim()}
                                className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <CheckIcon className="w-5 h-5 mr-2" />
                                Save Zone
                            </Button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default GoogleMapDrawing;
