import React, { useRef, useEffect, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet-draw/dist/leaflet.draw.css';
import 'leaflet-draw';
import { 
    MapPinIcon, 
    Square2StackIcon, 
    CircleStackIcon,
    PencilIcon,
    TrashIcon,
    CheckIcon
} from '@heroicons/react/24/outline';

// Fix Leaflet default icon issue
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const EnhancedMapDrawing = ({ 
    initialCenter = [43.651070, -79.347015], // Toronto
    initialZoom = 12,
    onShapeComplete,
    initialShape = null,
    color = '#3B82F6',
    readOnly = false
}) => {
    const mapRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const drawnItemsRef = useRef(null);
    const drawControlRef = useRef(null);
    const currentShapeRef = useRef(null);
    
    const [activeDrawType, setActiveDrawType] = useState(null);
    const [shapeInfo, setShapeInfo] = useState(null);

    useEffect(() => {
        // Initialize map
        if (!mapInstanceRef.current) {
            const map = L.map(mapRef.current, {
                center: initialCenter,
                zoom: initialZoom,
                zoomControl: true
            });

            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
                maxZoom: 19
            }).addTo(map);

            mapInstanceRef.current = map;
            drawnItemsRef.current = new L.FeatureGroup();
            map.addLayer(drawnItemsRef.current);

            if (!readOnly) {
                setupDrawingControls(map);
            }

            // Load initial shape if provided
            if (initialShape) {
                loadInitialShape(initialShape);
            }
        }

        return () => {
            if (mapInstanceRef.current) {
                mapInstanceRef.current.remove();
                mapInstanceRef.current = null;
            }
        };
    }, []);

    const setupDrawingControls = (map) => {
        const options = {
            position: 'topright',
            draw: {
                polyline: false,
                marker: false,
                circlemarker: false,
                polygon: {
                    allowIntersection: false,
                    showArea: true,
                    shapeOptions: {
                        color: color,
                        fillOpacity: 0.3
                    }
                },
                rectangle: {
                    shapeOptions: {
                        color: color,
                        fillOpacity: 0.3
                    }
                },
                circle: {
                    shapeOptions: {
                        color: color,
                        fillOpacity: 0.3
                    }
                }
            },
            edit: {
                featureGroup: drawnItemsRef.current,
                remove: true
            }
        };

        const drawControl = new L.Control.Draw(options);
        map.addControl(drawControl);
        drawControlRef.current = drawControl;

        // Handle shape creation
        map.on(L.Draw.Event.CREATED, (e) => {
            const { layer, layerType } = e;
            
            // Remove existing shape
            if (currentShapeRef.current) {
                drawnItemsRef.current.removeLayer(currentShapeRef.current);
            }

            // Add new shape
            drawnItemsRef.current.addLayer(layer);
            currentShapeRef.current = layer;

            // Extract shape data
            const shapeData = extractShapeData(layer, layerType);
            setShapeInfo(shapeData);
            
            if (onShapeComplete) {
                onShapeComplete(shapeData);
            }

            setActiveDrawType(null);
        });

        // Handle shape edit
        map.on(L.Draw.Event.EDITED, (e) => {
            const layers = e.layers;
            layers.eachLayer((layer) => {
                const layerType = getLayerType(layer);
                const shapeData = extractShapeData(layer, layerType);
                setShapeInfo(shapeData);
                
                if (onShapeComplete) {
                    onShapeComplete(shapeData);
                }
            });
        });

        // Handle shape deletion
        map.on(L.Draw.Event.DELETED, (e) => {
            currentShapeRef.current = null;
            setShapeInfo(null);
            
            if (onShapeComplete) {
                onShapeComplete(null);
            }
        });
    };

    const getLayerType = (layer) => {
        if (layer instanceof L.Circle) return 'circle';
        if (layer instanceof L.Rectangle) return 'rectangle';
        if (layer instanceof L.Polygon) return 'polygon';
        return 'unknown';
    };

    const extractShapeData = (layer, layerType) => {
        let data = {
            geometryType: layerType.toUpperCase(),
            color: color
        };

        if (layerType === 'circle') {
            const center = layer.getLatLng();
            const radius = layer.getRadius(); // in meters
            
            data = {
                ...data,
                centerPoint: { lat: center.lat, lng: center.lng },
                radius: Math.round(radius),
                area: Math.round(Math.PI * radius * radius), // m²
                perimeter: Math.round(2 * Math.PI * radius) // m
            };

            // Generate polygon coordinates for database storage
            const points = [];
            const angleStep = (2 * Math.PI) / 64;
            for (let i = 0; i < 64; i++) {
                const angle = i * angleStep;
                const lat = center.lat + (radius / 111320) * Math.cos(angle);
                const lng = center.lng + (radius / (111320 * Math.cos(center.lat * Math.PI / 180))) * Math.sin(angle);
                points.push([lng, lat]);
            }
            points.push(points[0]); // Close the polygon
            data.coordinates = [points];

        } else if (layerType === 'rectangle') {
            const bounds = layer.getBounds();
            const sw = bounds.getSouthWest();
            const ne = bounds.getNorthEast();
            
            data = {
                ...data,
                bounds: {
                    southWest: { lat: sw.lat, lng: sw.lng },
                    northEast: { lat: ne.lat, lng: ne.lng }
                },
                area: calculateRectangleArea(bounds),
                perimeter: calculateRectanglePerimeter(bounds)
            };

            // Generate polygon coordinates for database
            const nw = bounds.getNorthWest();
            const se = bounds.getSouthEast();
            data.coordinates = [[
                [sw.lng, sw.lat],
                [se.lng, se.lat],
                [ne.lng, ne.lat],
                [nw.lng, nw.lat],
                [sw.lng, sw.lat]
            ]];

        } else if (layerType === 'polygon') {
            const latLngs = layer.getLatLngs()[0];
            const coordinates = latLngs.map(ll => [ll.lng, ll.lat]);
            coordinates.push(coordinates[0]); // Close the polygon
            
            data = {
                ...data,
                coordinates: [coordinates],
                area: calculatePolygonArea(latLngs),
                perimeter: calculatePolygonPerimeter(latLngs)
            };
        }

        return data;
    };

    const calculateRectangleArea = (bounds) => {
        const sw = bounds.getSouthWest();
        const ne = bounds.getNorthEast();
        const width = L.latLng(sw.lat, sw.lng).distanceTo(L.latLng(sw.lat, ne.lng));
        const height = L.latLng(sw.lat, sw.lng).distanceTo(L.latLng(ne.lat, sw.lng));
        return Math.round(width * height);
    };

    const calculateRectanglePerimeter = (bounds) => {
        const sw = bounds.getSouthWest();
        const ne = bounds.getNorthEast();
        const width = L.latLng(sw.lat, sw.lng).distanceTo(L.latLng(sw.lat, ne.lng));
        const height = L.latLng(sw.lat, sw.lng).distanceTo(L.latLng(ne.lat, sw.lng));
        return Math.round(2 * (width + height));
    };

    const calculatePolygonArea = (latLngs) => {
        // Using Leaflet's built-in geodesic area calculation
        const area = L.GeometryUtil.geodesicArea(latLngs);
        return Math.round(area);
    };

    const calculatePolygonPerimeter = (latLngs) => {
        let perimeter = 0;
        for (let i = 0; i < latLngs.length - 1; i++) {
            perimeter += latLngs[i].distanceTo(latLngs[i + 1]);
        }
        perimeter += latLngs[latLngs.length - 1].distanceTo(latLngs[0]);
        return Math.round(perimeter);
    };

    const loadInitialShape = (shape) => {
        if (!mapInstanceRef.current || !shape.coordinates) return;

        const map = mapInstanceRef.current;
        let layer;

        if (shape.geometryType === 'CIRCLE' && shape.centerPoint && shape.radius) {
            layer = L.circle([shape.centerPoint.lat, shape.centerPoint.lng], {
                radius: shape.radius,
                color: shape.color || color,
                fillOpacity: shape.fillOpacity || 0.3
            });
        } else if (shape.geometryType === 'RECTANGLE' && shape.bounds) {
            const { southWest, northEast } = shape.bounds;
            layer = L.rectangle(
                [[southWest.lat, southWest.lng], [northEast.lat, northEast.lng]],
                {
                    color: shape.color || color,
                    fillOpacity: shape.fillOpacity || 0.3
                }
            );
        } else if (shape.coordinates && shape.coordinates[0]) {
            const latLngs = shape.coordinates[0].map(coord => [coord[1], coord[0]]);
            layer = L.polygon(latLngs, {
                color: shape.color || color,
                fillOpacity: shape.fillOpacity || 0.3
            });
        }

        if (layer) {
            drawnItemsRef.current.addLayer(layer);
            currentShapeRef.current = layer;
            map.fitBounds(layer.getBounds());
            
            const shapeData = extractShapeData(layer, shape.geometryType.toLowerCase());
            setShapeInfo(shapeData);
        }
    };

    const formatArea = (area) => {
        if (area >= 1000000) {
            return `${(area / 1000000).toFixed(2)} km²`;
        }
        return `${(area / 1000).toFixed(2)} hectares`;
    };

    const formatDistance = (distance) => {
        if (distance >= 1000) {
            return `${(distance / 1000).toFixed(2)} km`;
        }
        return `${distance} m`;
    };

    return (
        <div className="relative w-full h-full">
            <div ref={mapRef} className="w-full h-full rounded-lg" style={{ minHeight: '500px' }} />
            
            {/* Shape info overlay */}
            {shapeInfo && (
                <div className="absolute top-4 left-4 bg-white p-4 rounded-lg shadow-lg max-w-xs z-[1000]">
                    <div className="flex items-center gap-2 mb-2">
                        {shapeInfo.geometryType === 'CIRCLE' && <CircleStackIcon className="w-5 h-5 text-blue-600" />}
                        {shapeInfo.geometryType === 'RECTANGLE' && <Square2StackIcon className="w-5 h-5 text-blue-600" />}
                        {shapeInfo.geometryType === 'POLYGON' && <MapPinIcon className="w-5 h-5 text-blue-600" />}
                        <span className="font-semibold text-gray-900 capitalize">
                            {shapeInfo.geometryType.toLowerCase()}
                        </span>
                    </div>
                    <div className="space-y-1 text-sm text-gray-600">
                        {shapeInfo.radius && (
                            <div className="flex justify-between">
                                <span>Radius:</span>
                                <span className="font-medium">{formatDistance(shapeInfo.radius)}</span>
                            </div>
                        )}
                        <div className="flex justify-between">
                            <span>Area:</span>
                            <span className="font-medium">{formatArea(shapeInfo.area)}</span>
                        </div>
                        <div className="flex justify-between">
                            <span>Perimeter:</span>
                            <span className="font-medium">{formatDistance(shapeInfo.perimeter)}</span>
                        </div>
                    </div>
                </div>
            )}

            {/* Drawing instructions */}
            {!readOnly && !shapeInfo && (
                <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-white px-4 py-2 rounded-lg shadow-lg z-[1000]">
                    <p className="text-sm text-gray-600 text-center">
                        Use the drawing tools on the right to create a zone
                    </p>
                </div>
            )}
        </div>
    );
};

export default EnhancedMapDrawing;
