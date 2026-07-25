import { CheckIcon, MapPinIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { Circle, GoogleMap, Polygon, Rectangle, useJsApiLoader } from '@react-google-maps/api';
import { useCallback, useEffect, useRef, useState } from 'react';
import { fixCoordinateFormat } from '../../debug/zone-debug';
import { Button } from '../ui';
import { formatAmount, useCurrency } from '../../utils/currency';

const libraries = ['drawing', 'places'];

// Map fills its container — the modal panel is fixed-height so the map
// resizes naturally with the viewport rather than being a hard 600 px box.
const mapContainerStyle = {
    width: '100%',
    height: '100%',
};



const zoneTypeColors = {
    CITY_CENTER: '#FF6B6B',
    AIRPORT: '#4ECDC4',
    BUSINESS_DISTRICT: '#45B7D1',
    RESIDENTIAL: '#96CEB4',
    SUBURB: '#B91C1C',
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
    onZoneDeleted,
    // Inline tariff picker — the owner can link tariffs while creating or
    // editing a zone instead of saving and reopening the Manage Tariffs
    // modal. `allTariffs` is the full library; `initialTariffIds` is the
    // set already linked on this zone when editing.
    allTariffs = [],
    initialTariffIds = [],
}) => {
    useCurrency();
    const { isLoaded, loadError } = useJsApiLoader({
        id: 'google-map-script',
        googleMapsApiKey: process.env.REACT_APP_GOOGLE_MAPS_API_KEY || 'AIzaSyBhcA7J8ZefAwlzhuYUNDIf_W3Yzy_16gA',
        libraries,
    });

    const [map, setMap] = useState(null);
    const [currentShape, setCurrentShape] = useState(null);
    const [center, setCenter] = useState(mapCenter || { lat: 40.7128, lng: -74.0060 });
    // Manual polygon drawing. Replaces google.maps.drawing.DrawingManager,
    // which was removed in Maps JS API v3.65 and throws on instantiation
    // (that was the "Uncaught Error … DrawingManager … no longer available"
    // crash surfaced by the CRA overlay). While `drawing` is true, each map
    // click appends a vertex to `drawPoints`; "Finish" converts them into an
    // editable google.maps.Polygon assigned to `currentShape`, so the save
    // path below is unchanged.
    const [drawing, setDrawing] = useState(false);
    const [drawPoints, setDrawPoints] = useState([]);

    // Track if we've loaded the template shape to prevent re-loading
    const templateLoadedRef = useRef(null);

    // Zone form state
    const [zoneName, setZoneName] = useState(template?.zoneName || '');
    const [zoneType, setZoneType] = useState(template?.zoneType || 'CUSTOM');
    const [description, setDescription] = useState(template?.description || '');
    const [icon, setIcon] = useState(template?.icon || '📍');
    // Inline tariff selection — seeded from the already-linked set when
    // editing so the owner sees the existing links pre-checked.
    const [selectedTariffIds, setSelectedTariffIds] = useState(() => new Set(initialTariffIds));

    // `<GoogleMap center=…>` is only honoured on the very first render —
    // @react-google-maps/api treats the map as uncontrolled after mount.
    // So when the company-country centre arrives later (async: the owner
    // panel fetches /owner/company → /world/country-bounds before passing
    // it down) we not only update local `center` state but also call
    // `map.setCenter` + a sensible `setZoom`. Skip when editing a template,
    // since its centering is handled by a dedicated effect above.
    useEffect(() => {
        if (!mapCenter) return;
        setCenter(mapCenter);
        if (map && !template) {
            try {
                map.setCenter(mapCenter);
                // Country-level centre with no drawn shape yet → country
                // overview zoom. Users can scroll in; they could not scroll
                // in from the NYC default before, which is why this felt
                // broken.
                map.setZoom(6);
            } catch (err) {
                console.warn('[GoogleMapDrawing] Could not recenter map:', err?.message);
            }
        }
    }, [mapCenter, map, template]);

    useEffect(() => {
        if (template) {
            setZoneName(template.zoneName || '');
            setZoneType(template.zoneType || 'CUSTOM');
            setDescription(template.description || '');
            setIcon(template.icon || '📍');
            // Re-seed tariff selection from the freshly-opened template so
            // the edit form reflects what's currently linked on the server.
            setSelectedTariffIds(new Set(initialTariffIds));
        } else {
            // Reset template loaded ref when no template
            templateLoadedRef.current = null;
        }
    }, [template]);

    // Reset drawing/shape state whenever the modal closes. The parent keeps
    // this component mounted and just toggles `isOpen`, so without this a
    // shape drawn (or loaded for edit) in one session leaks into the next —
    // e.g. opening "Create Zone" right after editing would show the previous
    // zone's polygon and the Redraw/Clear controls instead of "Draw Zone".
    useEffect(() => {
        if (!isOpen) {
            setCurrentShape(prev => {
                if (prev) { try { prev.setMap(null); } catch {} }
                return null;
            });
            setDrawing(false);
            setDrawPoints([]);
            // Allow the same template's shape to reload next time it's opened.
            templateLoadedRef.current = null;
        }
    }, [isOpen]);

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
    }, []);

    const onUnmount = useCallback(() => {
        setMap(null);
    }, []);

    // Manual drawing controls ---------------------------------------------
    // Each map click while `drawing` is true appends a vertex. We keep the
    // in-progress path in `drawPoints` and render it as a live preview
    // <Polygon>; committing turns it into an editable native polygon.
    const startDrawing = useCallback(() => {
        // Clear any shape already on the map so we start fresh.
        setCurrentShape(prev => {
            if (prev) { try { prev.setMap(null); } catch {} }
            return null;
        });
        setDrawPoints([]);
        setDrawing(true);
    }, []);

    const cancelDrawing = useCallback(() => {
        setDrawing(false);
        setDrawPoints([]);
    }, []);

    const undoPoint = useCallback(() => {
        setDrawPoints(prev => prev.slice(0, -1));
    }, []);

    const handleMapClick = useCallback((e) => {
        if (!drawing || !e || !e.latLng) return;
        const pt = { lat: e.latLng.lat(), lng: e.latLng.lng() };
        setDrawPoints(prev => [...prev, pt]);
    }, [drawing]);

    const finishDrawing = useCallback(() => {
        if (drawPoints.length < 3 || !map || !window.google) return;
        const color = zoneTypeColors[zoneType] || '#4F46E5';
        const shape = new window.google.maps.Polygon({
            paths: drawPoints.map(p => new window.google.maps.LatLng(p.lat, p.lng)),
            fillColor: color,
            fillOpacity: 0.2,
            strokeColor: color,
            strokeWeight: 2,
            editable: true,
            draggable: true,
            map,
        });
        setCurrentShape(prev => {
            if (prev) { try { prev.setMap(null); } catch {} }
            return shape;
        });
        setDrawing(false);
        setDrawPoints([]);
    }, [drawPoints, map, zoneType]);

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

        // Forward the inline tariff selection. The parent splits this out
        // of the createZone payload and calls linkTariffs on our behalf.
        zoneData.tariffIds = Array.from(selectedTariffIds);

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
        setDrawing(false);
        setDrawPoints([]);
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

                {/* Modal panel — wider, fixed-height layout. The map fills
                    the viewport; the form panel scrolls; the action bar
                    stays pinned to the bottom so Save is always reachable. */}
                <div className="relative inline-block w-full max-w-7xl h-[92vh] text-left align-middle transition-all transform bg-white shadow-xl rounded-2xl flex flex-col overflow-hidden">
                    {/* Header */}
                    <div className="flex items-center justify-between px-6 py-3 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-indigo-50">
                        <div>
                            <h3 className="text-xl font-bold text-gray-900">
                                {template ? `Edit ${template.zoneName}` : 'Create Service Zone'}
                            </h3>
                            <p className="mt-0.5 text-xs text-gray-600">
                                {template ? 'Update boundaries, details, and tariff links.' : 'Draw a polygon on the map, fill in the details on the left, and save.'}
                            </p>
                        </div>
                        <button
                            onClick={onClose}
                            className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-md hover:bg-white/60"
                        >
                            <XMarkIcon className="w-5 h-5" />
                        </button>
                    </div>

                    {/* Content */}
                    <div className="flex flex-col lg:flex-row flex-1 min-h-0">
                        {/* Left Panel - Form — scrolls independently of the
                            map so a long tariff list never pushes Save off
                            screen. */}
                        <div className="w-full lg:w-96 p-5 border-r border-gray-200 bg-gray-50 overflow-y-auto">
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

                                {/* Inline Tariff Selection — lets the owner
                                    link tariffs during create/edit instead of
                                    reopening the Manage Tariffs modal after
                                    save. Only rendered when there's at least
                                    one tariff in the library. */}
                                {allTariffs && allTariffs.length > 0 && (
                                    <div>
                                        <div className="flex items-center justify-between mb-2">
                                            <label className="block text-sm font-medium text-gray-700">
                                                Link Tariffs ({selectedTariffIds.size}/{allTariffs.length})
                                            </label>
                                            <div className="flex items-center gap-3 text-xs">
                                                <button
                                                    type="button"
                                                    className="text-blue-600 hover:text-blue-800 font-medium"
                                                    onClick={() =>
                                                        setSelectedTariffIds(new Set(allTariffs.map(t => t.id)))
                                                    }
                                                >
                                                    Select all
                                                </button>
                                                <button
                                                    type="button"
                                                    className="text-gray-500 hover:text-gray-700"
                                                    onClick={() => setSelectedTariffIds(new Set())}
                                                >
                                                    Clear
                                                </button>
                                            </div>
                                        </div>
                                        <div className="max-h-44 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100">
                                            {allTariffs.map((tariff) => {
                                                const checked = selectedTariffIds.has(tariff.id);
                                                return (
                                                    <label
                                                        key={tariff.id}
                                                        className={`flex items-start gap-2 px-3 py-2 cursor-pointer transition-colors ${
                                                            checked ? 'bg-blue-50' : 'hover:bg-gray-50'
                                                        }`}
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => {
                                                                setSelectedTariffIds(prev => {
                                                                    const next = new Set(prev);
                                                                    if (next.has(tariff.id)) next.delete(tariff.id);
                                                                    else next.add(tariff.id);
                                                                    return next;
                                                                });
                                                            }}
                                                            className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                                        />
                                                        <div className="flex-1 min-w-0">
                                                            <div className="text-sm font-medium text-gray-900 truncate">
                                                                {tariff.name}
                                                            </div>
                                                            <div className="text-xs text-gray-500">
                                                                Base: {formatAmount(tariff.baseFare)} • Per km: {formatAmount(tariff.perKmRate)}
                                                            </div>
                                                        </div>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                        <p className="mt-1 text-xs text-gray-500">
                                            Tariffs linked here take effect as soon as the zone is saved.
                                        </p>
                                    </div>
                                )}

                                {/* Drawing controls — replaces the removed
                                    Google DrawingManager toolbar. Three states:
                                    idle → Draw Zone; drawing → Finish/Undo/Cancel;
                                    shape present → Redraw/Clear. */}
                                {!drawing && !currentShape && (
                                    <Button
                                        onClick={startDrawing}
                                        className="w-full bg-blue-600 hover:bg-blue-700"
                                    >
                                        ✏️ Draw Zone
                                    </Button>
                                )}

                                {drawing && (
                                    <div className="space-y-2">
                                        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                                            <span className="font-semibold">Drawing:</span> click each corner of your zone on the map. {drawPoints.length} point{drawPoints.length === 1 ? '' : 's'} added{drawPoints.length < 3 ? ` — need at least ${3 - drawPoints.length} more` : ''}.
                                        </div>
                                        <Button
                                            onClick={finishDrawing}
                                            disabled={drawPoints.length < 3}
                                            className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            ✓ Finish ({drawPoints.length})
                                        </Button>
                                        <div className="flex gap-2">
                                            <Button
                                                onClick={undoPoint}
                                                variant="outline"
                                                disabled={drawPoints.length === 0}
                                                className="flex-1"
                                            >
                                                Undo point
                                            </Button>
                                            <Button
                                                onClick={cancelDrawing}
                                                variant="outline"
                                                className="flex-1 text-red-600 border-red-300 hover:bg-red-50"
                                            >
                                                Cancel
                                            </Button>
                                        </div>
                                    </div>
                                )}

                                {!drawing && currentShape && (
                                    <div className="flex gap-2">
                                        <Button
                                            onClick={startDrawing}
                                            variant="outline"
                                            className="flex-1"
                                        >
                                            Redraw
                                        </Button>
                                        <Button
                                            onClick={handleClearShape}
                                            variant="outline"
                                            className="flex-1 text-red-600 border-red-300 hover:bg-red-50"
                                        >
                                            Clear
                                        </Button>
                                    </div>
                                )}

                                {/* Tip card — reflects the click-to-draw flow. */}
                                <div className="rounded-lg border border-blue-200 bg-blue-50/60 px-3 py-2 text-xs text-blue-800">
                                    <span className="font-semibold">Tip:</span> hit <span className="font-medium">Draw Zone</span>, then click each corner on the map. After Finish you can drag the points to fine-tune. Overlaps with other zones are auto-trimmed when you save.
                                </div>
                            </div>
                        </div>

                        {/* Right Panel - Map */}
                        <div className="flex-1 relative min-h-[420px]">
                            {!isLoaded ? (
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <div className="text-center">
                                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                                        <p className="text-gray-600">Loading Google Maps…</p>
                                    </div>
                                </div>
                            ) : (
                                <GoogleMap
                                    mapContainerStyle={mapContainerStyle}
                                    center={center}
                                    zoom={13}
                                    onLoad={onLoad}
                                    onUnmount={onUnmount}
                                    onClick={handleMapClick}
                                    options={{
                                        streetViewControl: false,
                                        mapTypeControl: true,
                                        fullscreenControl: false,
                                        draggableCursor: drawing ? 'crosshair' : undefined,
                                    }}
                                >
                                    {/* Live preview of the polygon being drawn
                                        (click-to-add-vertex). Committed shapes
                                        become an editable native polygon in
                                        finishDrawing. */}
                                    {drawing && drawPoints.length > 0 && (
                                        <Polygon
                                            paths={drawPoints}
                                            options={{
                                                fillColor: zoneTypeColors[zoneType] || '#4F46E5',
                                                fillOpacity: 0.2,
                                                strokeColor: zoneTypeColors[zoneType] || '#4F46E5',
                                                strokeWeight: 2,
                                                clickable: false,
                                                zIndex: 5,
                                            }}
                                        />
                                    )}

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
                            ) : drawing ? (
                                `Click corners on the map — ${drawPoints.length} point${drawPoints.length === 1 ? '' : 's'} so far`
                            ) : (
                                'Click "Draw Zone" to start outlining your zone'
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
