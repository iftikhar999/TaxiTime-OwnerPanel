// Zone Debug Helper
// Add this to the ZoneOverviewMap component to debug zone rendering issues

export const debugZoneData = (zones) => {
    console.log('🔍 Debugging Zone Data:');
    console.log('Total zones:', zones.length);

    zones.forEach((zone, index) => {
        console.log(`\n📍 Zone ${index + 1}:`, zone.zoneName || zone.name);
        console.log('  - ID:', zone.id);
        console.log('  - Geometry Type:', zone.geometryType);
        console.log('  - Zone Type:', zone.zoneType);
        console.log('  - Status:', zone.status);
        console.log('  - Coordinates:', zone.coordinates);
        console.log('  - Coordinates length:', zone.coordinates?.length);
        console.log('  - Center Point:', zone.centerPoint);
        console.log('  - Bounds:', zone.bounds);
        console.log('  - Radius:', zone.radius);

        // Check coordinate format
        if (zone.coordinates && zone.coordinates.length > 0) {
            console.log('  - First coordinate:', zone.coordinates[0]);
            console.log('  - Coordinate format check:', {
                hasLat: zone.coordinates[0]?.hasOwnProperty('lat'),
                hasLng: zone.coordinates[0]?.hasOwnProperty('lng'),
                hasLatitude: zone.coordinates[0]?.hasOwnProperty('latitude'),
                hasLongitude: zone.coordinates[0]?.hasOwnProperty('longitude'),
            });
        }

        // Check if zone will render
        const willRender = !!(
            (zone.geometryType === 'POLYGON' && zone.coordinates && zone.coordinates.length > 0) ||
            (zone.geometryType === 'CIRCLE' && zone.centerPoint && zone.radius) ||
            (zone.geometryType === 'RECTANGLE' && zone.bounds)
        );
        console.log('  - Will render:', willRender);
    });
};

export const fixCoordinateFormat = (zones) => {
    return zones.map(zone => {
        if (zone.coordinates && zone.coordinates.length > 0) {
            const fixedCoordinates = zone.coordinates.map(coord => {
                // Handle different coordinate formats
                if (coord.latitude !== undefined && coord.longitude !== undefined) {
                    return { lat: coord.latitude, lng: coord.longitude };
                }
                if (coord.lat !== undefined && coord.lng !== undefined) {
                    return { lat: coord.lat, lng: coord.lng };
                }
                // Handle array format [lng, lat] (GeoJSON style)
                if (Array.isArray(coord) && coord.length >= 2) {
                    return { lat: coord[1], lng: coord[0] };
                }
                return coord;
            });

            return {
                ...zone,
                coordinates: fixedCoordinates
            };
        }
        return zone;
    });
};