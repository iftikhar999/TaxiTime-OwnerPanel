import L from 'leaflet';
import 'leaflet-draw/dist/leaflet.draw.css';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import { Circle, FeatureGroup, MapContainer, Polygon, Rectangle, TileLayer, useMap } from 'react-leaflet';
import { EditControl } from 'react-leaflet-draw';

// Fix Leaflet default marker icon issue
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Component to handle map center updates
const MapController = ({ center, zoom }) => {
    const map = useMap();

    useEffect(() => {
        if (center) {
            map.setView(center, zoom || map.getZoom());
        }
    }, [center, zoom, map]);

    return null;
};

const EnhancedMapDrawing = ({
    center = [40.7128, -74.0060],
    zoom = 12,
    zones = [],
    selectedZoneId = null,
    onZoneCreated,
    onZoneEdited,
    onZoneDeleted,
    onZoneSelected,
    drawMode = 'all', // 'all', 'circle', 'polygon', 'rectangle'
    height = '500px'
}) => {
    const mapRef = useRef(null);
    const [mapCenter, setMapCenter] = useState(center);
    const [mapZoom, setMapZoom] = useState(zoom);

    // Update map center when prop changes
    useEffect(() => {
        setMapCenter(center);
    }, [center]);

    // Handle zone creation
    const handleCreated = (e) => {
        const { layer, layerType } = e;

        let zoneData = {
            type: layerType,
            color: '#3B82F6',
            fillOpacity: 0.3
        };

        if (layerType === 'circle') {
            const center = layer.getLatLng();
            const radius = layer.getRadius() / 1000; // Convert to km
            zoneData = {
                ...zoneData,
                geometryType: 'CIRCLE',
                centerPoint: { lat: center.lat, lng: center.lng },
                radius: radius,
                area: Math.PI * Math.pow(radius, 2) // km²
            };
        } else if (layerType === 'rectangle') {
            const bounds = layer.getBounds();
            zoneData = {
                ...zoneData,
                geometryType: 'RECTANGLE',
                bounds: {
                    north: bounds.getNorth(),
                    south: bounds.getSouth(),
                    east: bounds.getEast(),
                    west: bounds.getWest()
                },
                coordinates: [
                    [bounds.getNorth(), bounds.getWest()],
                    [bounds.getNorth(), bounds.getEast()],
                    [bounds.getSouth(), bounds.getEast()],
                    [bounds.getSouth(), bounds.getWest()]
                ]
            };
        } else if (layerType === 'polygon') {
            const coordinates = layer.getLatLngs()[0].map(latlng => [latlng.lat, latlng.lng]);

            // Calculate area using Leaflet's built-in method
            const area = L.GeometryUtil ?
                L.GeometryUtil.geodesicArea(layer.getLatLngs()[0]) / 1000000 : // Convert to km²
                0;

            zoneData = {
                ...zoneData,
                geometryType: 'POLYGON',
                coordinates: coordinates,
                area: area
            };
        }

        if (onZoneCreated) {
            onZoneCreated(zoneData);
        }
    };

    // Handle zone editing
    const handleEdited = (e) => {
        const { layers } = e;
        const editedZones = [];

        layers.eachLayer((layer) => {
            // Find which zone this layer belongs to
            const zoneId = layer.options.zoneId;
            if (!zoneId) return;

            let updatedData = {};

            if (layer instanceof L.Circle) {
                const center = layer.getLatLng();
                const radius = layer.getRadius() / 1000;
                updatedData = {
                    centerPoint: { lat: center.lat, lng: center.lng },
                    radius: radius,
                    area: Math.PI * Math.pow(radius, 2)
                };
            } else if (layer instanceof L.Rectangle) {
                const bounds = layer.getBounds();
                updatedData = {
                    bounds: {
                        north: bounds.getNorth(),
                        south: bounds.getSouth(),
                        east: bounds.getEast(),
                        west: bounds.getWest()
                    },
                    coordinates: [
                        [bounds.getNorth(), bounds.getWest()],
                        [bounds.getNorth(), bounds.getEast()],
                        [bounds.getSouth(), bounds.getEast()],
                        [bounds.getSouth(), bounds.getWest()]
                    ]
                };
            } else if (layer instanceof L.Polygon) {
                const coordinates = layer.getLatLngs()[0].map(latlng => [latlng.lat, latlng.lng]);
                const area = L.GeometryUtil ?
                    L.GeometryUtil.geodesicArea(layer.getLatLngs()[0]) / 1000000 :
                    0;
                updatedData = {
                    coordinates: coordinates,
                    area: area
                };
            }

            editedZones.push({
                id: zoneId,
                ...updatedData
            });
        });

        if (onZoneEdited && editedZones.length > 0) {
            onZoneEdited(editedZones);
        }
    };

    // Handle zone deletion
    const handleDeleted = (e) => {
        const { layers } = e;
        const deletedZoneIds = [];

        layers.eachLayer((layer) => {
            const zoneId = layer.options.zoneId;
            if (zoneId) {
                deletedZoneIds.push(zoneId);
            }
        });

        if (onZoneDeleted && deletedZoneIds.length > 0) {
            onZoneDeleted(deletedZoneIds);
        }
    };

    // Render zone based on geometry type
    const renderZone = (zone) => {
        const isSelected = selectedZoneId === zone.id;
        const color = zone.color || '#3B82F6';
        const fillOpacity = zone.fillOpacity || 0.3;

        const commonProps = {
            key: zone.id,
            pathOptions: {
                color: color,
                fillColor: color,
                fillOpacity: isSelected ? fillOpacity * 1.5 : fillOpacity,
                weight: isSelected ? 3 : 2,
                zoneId: zone.id
            },
            eventHandlers: {
                click: () => onZoneSelected && onZoneSelected(zone.id)
            }
        };

        if (zone.geometryType === 'CIRCLE' && zone.centerPoint && zone.radius) {
            return (
                <Circle
                    {...commonProps}
                    center={[zone.centerPoint.lat, zone.centerPoint.lng]}
                    radius={zone.radius * 1000} // Convert km to meters
                />
            );
        }

        if (zone.geometryType === 'RECTANGLE' && zone.bounds) {
            return (
                <Rectangle
                    {...commonProps}
                    bounds={[
                        [zone.bounds.south, zone.bounds.west],
                        [zone.bounds.north, zone.bounds.east]
                    ]}
                />
            );
        }

        if (zone.geometryType === 'POLYGON' && zone.coordinates && zone.coordinates.length > 0) {
            return (
                <Polygon
                    {...commonProps}
                    positions={zone.coordinates}
                />
            );
        }

        // Fallback for old polygon format
        if (zone.polygonGeojson && Array.isArray(zone.polygonGeojson)) {
            return (
                <Polygon
                    {...commonProps}
                    positions={zone.polygonGeojson}
                />
            );
        }

        return null;
    };

    // Configure draw controls based on mode
    const getDrawConfig = () => {
        const baseConfig = {
            rectangle: false,
            circle: false,
            circlemarker: false,
            marker: false,
            polyline: false,
            polygon: false
        };

        switch (drawMode) {
            case 'circle':
                return {
                    ...baseConfig,
                    circle: {
                        shapeOptions: {
                            color: '#3B82F6',
                            fillOpacity: 0.3
                        },
                        showRadius: true,
                        metric: true
                    }
                };
            case 'rectangle':
                return {
                    ...baseConfig,
                    rectangle: {
                        shapeOptions: {
                            color: '#3B82F6',
                            fillOpacity: 0.3
                        },
                        showArea: true,
                        metric: true
                    }
                };
            case 'polygon':
                return {
                    ...baseConfig,
                    polygon: {
                        allowIntersection: false,
                        showArea: true,
                        metric: true,
                        shapeOptions: {
                            color: '#3B82F6',
                            fillOpacity: 0.3
                        }
                    }
                };
            case 'all':
            default:
                return {
                    rectangle: {
                        shapeOptions: {
                            color: '#3B82F6',
                            fillOpacity: 0.3
                        },
                        showArea: true,
                        metric: true
                    },
                    circle: {
                        shapeOptions: {
                            color: '#3B82F6',
                            fillOpacity: 0.3
                        },
                        showRadius: true,
                        metric: true
                    },
                    circlemarker: false,
                    marker: false,
                    polyline: false,
                    polygon: {
                        allowIntersection: false,
                        showArea: true,
                        metric: true,
                        shapeOptions: {
                            color: '#3B82F6',
                            fillOpacity: 0.3
                        }
                    }
                };
        }
    };

    return (
        <div style={{ height, width: '100%' }} className="relative rounded-lg overflow-hidden border border-gray-200">
            <MapContainer
                center={mapCenter}
                zoom={mapZoom}
                style={{ height: '100%', width: '100%' }}
                ref={mapRef}
            >
                <MapController center={mapCenter} zoom={mapZoom} />

                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                <FeatureGroup>
                    <EditControl
                        position="topright"
                        onCreated={handleCreated}
                        onEdited={handleEdited}
                        onDeleted={handleDeleted}
                        draw={getDrawConfig()}
                        edit={{
                            edit: true,
                            remove: true
                        }}
                    />
                </FeatureGroup>

                {/* Render existing zones */}
                {zones.map(zone => renderZone(zone))}
            </MapContainer>

            {/* Instructions Overlay */}
            <div className="absolute bottom-4 left-4 bg-white rounded-lg shadow-lg p-3 text-xs max-w-xs z-[1000]">
                <div className="font-semibold mb-1">🗺️ Drawing Instructions:</div>
                <ul className="space-y-1 text-gray-600">
                    <li>• <strong>Circle:</strong> Click circle tool, click center, drag to set radius</li>
                    <li>• <strong>Rectangle:</strong> Click rectangle tool, click corner, drag</li>
                    <li>• <strong>Polygon:</strong> Click polygon tool, click points, double-click to finish</li>
                    <li>• <strong>Edit:</strong> Click edit tool, drag vertices or shapes</li>
                    <li>• <strong>Delete:</strong> Click delete tool, select shapes to remove</li>
                </ul>
            </div>
        </div>
    );
};

export default EnhancedMapDrawing;
