import { Circle, GoogleMap, Polygon, Rectangle, useJsApiLoader } from '@react-google-maps/api';
import { useCallback, useEffect, useState } from 'react';
import { debugZoneData, fixCoordinateFormat } from '../../debug/zone-debug';

const libraries = ['drawing', 'places'];

const mapContainerStyle = {
    width: '100%',
    // Bumped from 400 to 600 so an owner with 50+ zones in one city
    // sees the polygons clearly without squinting; the side panel
    // already has room for it on lg+ screens.
    height: '600px',
    borderRadius: '8px'
};

const zoneTypeColors = {
    AIRPORT: '#f59e0b',
    DOWNTOWN: '#3b82f6',
    // Dark red — matches the Suburb swatch in Zone Templates / Create
    // Zone modal so the polygon colour the owner sees while drawing is
    // the same one rendered on the overview map.
    SUBURB: '#B91C1C',
    HIGHWAY: '#ef4444',
    CUSTOM: '#8b5cf6',
    CITY_CENTER: '#FF6B6B',
    BUSINESS_DISTRICT: '#45B7D1',
    RESIDENTIAL: '#96CEB4',
    COMMERCIAL: '#DFE6E9',
    INDUSTRIAL: '#A29BFE',
    SERVICE_AREA: '#4F46E5'
};

const ZoneOverviewMap = ({ zones = [], mapCenter = { lat: 40.7128, lng: -74.0060 } }) => {
    // Debug zones data when it changes
    useEffect(() => {
        if (zones.length > 0) {
            console.log('🗺️ ZoneOverviewMap received zones:', zones.length);
            debugZoneData(zones);
        } else {
            console.log('🗺️ ZoneOverviewMap: No zones received');
        }
    }, [zones]);

    // Fix coordinate formats
    const processedZones = fixCoordinateFormat(zones);
    const { isLoaded, loadError } = useJsApiLoader({
        id: 'google-map-script',
        googleMapsApiKey: process.env.REACT_APP_GOOGLE_MAPS_API_KEY || 'AIzaSyBhcA7J8ZefAwlzhuYUNDIf_W3Yzy_16gA',
        libraries,
    });

    const [map, setMap] = useState(null);

    const onLoad = useCallback((map) => {
        setMap(map);

        // Auto-fit bounds to show all zones
        if (processedZones.length > 0) {
            const bounds = new window.google.maps.LatLngBounds();
            let hasBounds = false;

            processedZones.forEach(zone => {
                if (zone.coordinates && zone.coordinates.length > 0) {
                    zone.coordinates.forEach(coord => {
                        if (coord && coord.lat !== undefined && coord.lng !== undefined) {
                            bounds.extend(new window.google.maps.LatLng(coord.lat, coord.lng));
                            hasBounds = true;
                        }
                    });
                } else if (zone.centerPoint && zone.centerPoint.lat !== undefined && zone.centerPoint.lng !== undefined) {
                    bounds.extend(new window.google.maps.LatLng(zone.centerPoint.lat, zone.centerPoint.lng));
                    hasBounds = true;
                }
            });

            if (hasBounds) {
                map.fitBounds(bounds);
            }
        }
    }, [processedZones]);

    const onUnmount = useCallback(() => {
        setMap(null);
    }, []);

    if (loadError) {
        return (
            <div className="bg-white rounded-lg shadow p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Zone Coverage Map</h3>
                <div className="h-96 flex items-center justify-center bg-gray-100 rounded-lg">
                    <p className="text-red-600">Error loading map</p>
                </div>
            </div>
        );
    }

    if (!isLoaded) {
        return (
            <div className="bg-white rounded-lg shadow p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Zone Coverage Map</h3>
                <div className="h-96 flex items-center justify-center bg-gray-100 rounded-lg">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Zone Coverage Map</h3>
                <div className="text-sm text-gray-500">
                    {processedZones.length} zone{processedZones.length !== 1 ? 's' : ''} configured
                </div>
            </div>

            <GoogleMap
                mapContainerStyle={mapContainerStyle}
                center={mapCenter}
                zoom={10}
                onLoad={onLoad}
                onUnmount={onUnmount}
                options={{
                    disableDefaultUI: false,
                    zoomControl: true,
                    streetViewControl: false,
                    mapTypeControl: false,
                    fullscreenControl: false,
                }}
            >
                {/* Render all zones on the map */}
                {processedZones.map((zone) => {
                    console.log('🗺️ Rendering zone:', zone.zoneName || zone.name, {
                        geometryType: zone.geometryType,
                        hasCoordinates: !!(zone.coordinates && zone.coordinates.length > 0),
                        hasCenterPoint: !!(zone.centerPoint),
                        hasBounds: !!(zone.bounds)
                    });

                    if (!zone.coordinates && !zone.centerPoint && !zone.bounds) {
                        console.log('❌ Zone skipped - no geometry data');
                        return null;
                    }

                    // Saved colour wins, then per-type palette, then a neutral
                    // indigo. The per-zone colour stored on creation can be a
                    // pale stale value (#FFEAA7 from older builds), so when
                    // the type is SUBURB and the saved colour is the legacy
                    // pale yellow, force the dark-red instead.
                    let color = zone.color || zoneTypeColors[zone.zoneType] || '#4F46E5';
                    if (zone.zoneType === 'SUBURB' && (color === '#FFEAA7' || color === '#10b981')) {
                        color = '#B91C1C';
                    }
                    // Bumped from 0.3 → 0.5 so polygons are obvious against
                    // the basemap; inactive stays subtle.
                    const opacity = zone.status === 'ACTIVE' ? (zone.fillOpacity || 0.5) : 0.15;

                    // Render based on geometry type. Some legacy zones don't
                    // carry geometryType — fall back to POLYGON if we have
                    // a coordinate ring of 3+ points.
                    const effectiveGeometry = zone.geometryType
                        || (Array.isArray(zone.coordinates) && zone.coordinates.length >= 3 ? 'POLYGON' : null);
                    if (effectiveGeometry === 'POLYGON' && zone.coordinates && zone.coordinates.length > 0) {
                        const paths = zone.coordinates.map(coord => ({
                            lat: coord.lat,
                            lng: coord.lng
                        })).filter(coord => coord.lat !== undefined && coord.lng !== undefined);

                        console.log('🔷 Rendering POLYGON with paths:', paths.length, 'coordinates');

                        if (paths.length < 3) {
                            console.log('❌ Polygon needs at least 3 coordinates, got:', paths.length);
                            return null;
                        }

                        return (
                            <Polygon
                                key={zone.id}
                                paths={paths}
                                options={{
                                    fillColor: color,
                                    fillOpacity: opacity,
                                    strokeColor: color,
                                    strokeWeight: zone.strokeWeight || 2,
                                    strokeOpacity: 0.8,
                                }}
                            />
                        );
                    } else if (effectiveGeometry === 'CIRCLE' && zone.centerPoint && zone.radius) {
                        console.log('🔵 Rendering CIRCLE:', {
                            center: zone.centerPoint,
                            radius: zone.radius
                        });

                        return (
                            <Circle
                                key={zone.id}
                                center={zone.centerPoint}
                                radius={zone.radius * 1000} // Convert km to meters
                                options={{
                                    fillColor: color,
                                    fillOpacity: opacity,
                                    strokeColor: color,
                                    strokeWeight: zone.strokeWeight || 2,
                                    strokeOpacity: 0.8,
                                }}
                            />
                        );
                    } else if (effectiveGeometry === 'RECTANGLE' && zone.bounds) {
                        console.log('🔲 Rendering RECTANGLE:', zone.bounds);

                        const bounds = {
                            north: zone.bounds.north,
                            south: zone.bounds.south,
                            east: zone.bounds.east,
                            west: zone.bounds.west,
                        };

                        return (
                            <Rectangle
                                key={zone.id}
                                bounds={bounds}
                                options={{
                                    fillColor: color,
                                    fillOpacity: opacity,
                                    strokeColor: color,
                                    strokeWeight: zone.strokeWeight || 2,
                                    strokeOpacity: 0.8,
                                }}
                            />
                        );
                    } else {
                        console.log('❌ Zone cannot be rendered - unknown geometry or missing data:', {
                            geometryType: zone.geometryType,
                            hasCoordinates: !!(zone.coordinates && zone.coordinates.length > 0),
                            hasCenterPoint: !!(zone.centerPoint),
                            hasBounds: !!(zone.bounds),
                            radius: zone.radius
                        });
                    }

                    return null;
                })}
            </GoogleMap>

            {/* Zone legend */}
            {processedZones.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                    {Array.from(new Set(processedZones.map(z => z.zoneType))).map(type => (
                        <div key={type} className="flex items-center space-x-2">
                            <div
                                className="w-4 h-4 rounded-sm border"
                                style={{
                                    backgroundColor: zoneTypeColors[type] || '#4F46E5',
                                    opacity: 0.3,
                                    borderColor: zoneTypeColors[type] || '#4F46E5'
                                }}
                            ></div>
                            <span className="text-sm text-gray-600 capitalize">{type.toLowerCase()}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default ZoneOverviewMap;