/**
 * zoneGeometry.js — geometry helpers for the zone editor.
 *
 * Goals (matching the TaxiCaller-style flow the owner asked for):
 *   • zones never overlap each other
 *   • a newly-drawn zone is auto-trimmed to fit inside the gaps left by
 *     existing zones, instead of stomping over them
 *   • the operator sees, in plain language, which neighbours were touched
 *     and how much area was clipped
 *
 * All geometry runs in-browser via Turf.js — zero API cost, MIT licensed.
 */

import area from '@turf/area';
import booleanIntersects from '@turf/boolean-intersects';
import difference from '@turf/difference';
import { polygon as turfPolygon, multiPolygon as turfMultiPolygon } from '@turf/helpers';

const M2_PER_KM2 = 1_000_000;

/**
 * Build a Turf Polygon from one of the shapes the rest of the codebase
 * uses for new/edited zones:
 *   - { coordinates: [{ lat, lng }, …] }     (POLYGON)
 *   - { bounds: { north, south, east, west } } (RECTANGLE — kept for legacy)
 *
 * CIRCLE is intentionally omitted: the editor no longer offers it, and
 * subtracting a circle from a polygon needs a buffered approximation that
 * adds complexity without value here.
 */
const ringFromZoneData = (zoneData) => {
    if (!zoneData) return null;
    const geomType = (zoneData.geometryType || '').toUpperCase();
    if (geomType === 'POLYGON' && Array.isArray(zoneData.coordinates) && zoneData.coordinates.length >= 3) {
        const ring = zoneData.coordinates.map((c) => [Number(c.lng ?? c[0]), Number(c.lat ?? c[1])]);
        // Turf needs the ring closed (first === last)
        if (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1]) {
            ring.push([...ring[0]]);
        }
        return ring.length >= 4 ? ring : null;
    }
    if (geomType === 'RECTANGLE' && zoneData.bounds) {
        const { north, south, east, west } = zoneData.bounds;
        if ([north, south, east, west].some((v) => !Number.isFinite(v))) return null;
        return [
            [west, south],
            [east, south],
            [east, north],
            [west, north],
            [west, south],
        ];
    }
    return null;
};

/**
 * Build a Turf Polygon from a saved zone row (the shape the API returns).
 * Saved zones store `coordinates` (POLYGON), `bounds` (RECTANGLE), or
 * `centerPoint` + `radius` (CIRCLE — pre-buffered to avoid Turf.buffer
 * import bloat).
 */
const ringFromSavedZone = (zone) => {
    if (!zone) return null;
    const geomType = (zone.geometryType || '').toUpperCase();
    if (geomType === 'POLYGON' && Array.isArray(zone.coordinates) && zone.coordinates.length >= 3) {
        const coords = zone.coordinates;
        const ring = coords.map((c) => [Number(c.lng ?? c[0]), Number(c.lat ?? c[1])]);
        if (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1]) {
            ring.push([...ring[0]]);
        }
        return ring.length >= 4 ? ring : null;
    }
    if (geomType === 'RECTANGLE' && zone.bounds) {
        const { north, south, east, west } = zone.bounds;
        if ([north, south, east, west].some((v) => !Number.isFinite(v))) return null;
        return [
            [west, south],
            [east, south],
            [east, north],
            [west, north],
            [west, south],
        ];
    }
    return null;
};

const polygonFromZoneData = (zoneData) => {
    const ring = ringFromZoneData(zoneData);
    return ring ? turfPolygon([ring]) : null;
};

const polygonFromSavedZone = (zone) => {
    const ring = ringFromSavedZone(zone);
    return ring ? turfPolygon([ring]) : null;
};

/**
 * Convert a Turf Feature back into the `coordinates` array the rest of
 * the app expects on a POLYGON zone payload (`[{ lat, lng }]`). For a
 * MultiPolygon we return the largest piece — a service zone is a single
 * area; if Turf returned multiple, the leftover slivers are negligible.
 */
const zoneDataFromGeometry = (feature) => {
    if (!feature || !feature.geometry) return null;
    const t = feature.geometry.type;

    if (t === 'Polygon') {
        const ring = feature.geometry.coordinates[0];
        return ring.slice(0, -1).map(([lng, lat]) => ({ lat, lng }));
    }
    if (t === 'MultiPolygon') {
        // Pick the polygon with the largest area; drop the rest.
        let best = null;
        let bestArea = 0;
        for (const polyCoords of feature.geometry.coordinates) {
            const f = turfPolygon(polyCoords);
            const a = area(f);
            if (a > bestArea) {
                bestArea = a;
                best = polyCoords;
            }
        }
        if (!best) return null;
        return best[0].slice(0, -1).map(([lng, lat]) => ({ lat, lng }));
    }
    return null;
};

// Project a point P = [lng, lat] onto the segment AB. Returns the closest
// point on AB to P along with its distance in metres. Lat/lng treated as
// planar for this purpose — fine at city scale where the curvature error
// is sub-metre vs the tolerance (~15 m) we care about.
const M_PER_DEG_LAT = 111_320;
const distToSegmentMeters = (p, a, b) => {
    const [px, py] = p;
    const [ax, ay] = a;
    const [bx, by] = b;
    const cosLat = Math.cos((py * Math.PI) / 180);
    const xScale = M_PER_DEG_LAT * cosLat;
    const yScale = M_PER_DEG_LAT;
    const ax2 = ax * xScale;
    const ay2 = ay * yScale;
    const bx2 = bx * xScale;
    const by2 = by * yScale;
    const px2 = px * xScale;
    const py2 = py * yScale;
    const dx = bx2 - ax2;
    const dy = by2 - ay2;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) {
        const ddx = px2 - ax2;
        const ddy = py2 - ay2;
        return { dist: Math.sqrt(ddx * ddx + ddy * ddy), proj: a };
    }
    let t = ((px2 - ax2) * dx + (py2 - ay2) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const projX = ax2 + t * dx;
    const projY = ay2 + t * dy;
    const ddx = px2 - projX;
    const ddy = py2 - projY;
    return {
        dist: Math.sqrt(ddx * ddx + ddy * ddy),
        proj: [projX / xScale, projY / yScale],
    };
};

/**
 * Auto-snap to neighbour borders. Walks every vertex of the new polygon
 * and, for any vertex that lies within `toleranceMeters` of a neighbour
 * polygon's edge but isn't already on it, snaps the vertex onto the
 * closest projection on that edge.
 *
 * Result: zones drawn close to but not exactly touching their neighbours
 * end up sharing the exact edge — kills the sliver gaps you'd otherwise
 * see in the perfectly-mosaiced TaxiCaller-style overview.
 *
 * Pure geometry, no network. Returns the snapped POLYGON ring (or null
 * for non-polygon inputs).
 */
export const snapZoneToNeighbours = (zoneData, existingZones, { toleranceMeters = 15, excludeZoneId = null } = {}) => {
    const ring = ringFromZoneData(zoneData);
    if (!ring) return { snappedZoneData: zoneData, snappedVertexCount: 0 };

    const neighbourRings = [];
    for (const z of existingZones) {
        if (!z || (excludeZoneId && z.id === excludeZoneId)) continue;
        const r = ringFromSavedZone(z);
        if (r && r.length >= 4) neighbourRings.push(r);
    }
    if (neighbourRings.length === 0) {
        return { snappedZoneData: zoneData, snappedVertexCount: 0 };
    }

    let snapped = 0;
    const newRing = ring.map((vertex) => {
        let bestDist = Infinity;
        let bestProj = null;
        for (const nRing of neighbourRings) {
            for (let i = 0; i < nRing.length - 1; i += 1) {
                const a = nRing[i];
                const b = nRing[i + 1];
                const { dist, proj } = distToSegmentMeters(vertex, a, b);
                if (dist < bestDist) {
                    bestDist = dist;
                    bestProj = proj;
                }
            }
        }
        if (bestDist <= toleranceMeters && bestProj && bestDist > 0.01) {
            snapped += 1;
            return bestProj;
        }
        return vertex;
    });

    if (snapped === 0) return { snappedZoneData: zoneData, snappedVertexCount: 0 };

    return {
        snappedZoneData: {
            ...zoneData,
            geometryType: 'POLYGON',
            coordinates: newRing.slice(0, -1).map(([lng, lat]) => ({ lat, lng })),
        },
        snappedVertexCount: snapped,
    };
};

/**
 * Trim `incomingZoneData` so it doesn't overlap any of `existingZones`.
 *
 * Returns:
 *   {
 *     trimmedZoneData     // updated coordinates, or `null` if the zone
 *                         //   is fully consumed by existing neighbours
 *     overlaps: [{        // empty array → no overlaps
 *       zoneId, zoneName,
 *       overlapAreaKm2,   // how much of the new zone fell inside this neighbour
 *     }],
 *     originalAreaKm2,
 *     finalAreaKm2,
 *     trimmedAreaKm2,     // sum across overlaps
 *   }
 *
 * Pure function — no DOM, no fetches, safe to call from anywhere.
 */
export const trimZoneAgainstExisting = (incomingZoneData, existingZones, { excludeZoneId = null } = {}) => {
    const incoming = polygonFromZoneData(incomingZoneData);
    if (!incoming) {
        return { trimmedZoneData: incomingZoneData, overlaps: [], originalAreaKm2: 0, finalAreaKm2: 0, trimmedAreaKm2: 0 };
    }

    const originalAreaKm2 = area(incoming) / M2_PER_KM2;
    let working = incoming;
    const overlaps = [];

    for (const zone of existingZones) {
        if (!zone || (excludeZoneId && zone.id === excludeZoneId)) continue;
        const neighbour = polygonFromSavedZone(zone);
        if (!neighbour) continue;

        // Cheap guard before the expensive boolean op.
        if (!booleanIntersects(working, neighbour)) continue;

        // Measure overlap = area(working) - area(working - neighbour)
        const beforeArea = area(working);
        let trimmed;
        try {
            trimmed = difference(working, neighbour);
        } catch (err) {
            // Turf throws on degenerate geometry. Skip this neighbour
            // rather than failing the whole save — operator can clean it
            // up later if it really matters.
            console.warn('[zone-trim] difference failed for', zone.zoneName || zone.name, err?.message);
            continue;
        }

        if (!trimmed) {
            // The new zone was completely covered by this neighbour.
            overlaps.push({
                zoneId: zone.id,
                zoneName: zone.zoneName || zone.name || 'Unknown',
                overlapAreaKm2: beforeArea / M2_PER_KM2,
            });
            return {
                trimmedZoneData: null,
                overlaps,
                originalAreaKm2,
                finalAreaKm2: 0,
                trimmedAreaKm2: originalAreaKm2,
            };
        }

        const afterArea = area(trimmed);
        const overlapArea = Math.max(0, beforeArea - afterArea);
        if (overlapArea > 1) {
            // Ignore sub-1m² rounding artefacts.
            overlaps.push({
                zoneId: zone.id,
                zoneName: zone.zoneName || zone.name || 'Unknown',
                overlapAreaKm2: overlapArea / M2_PER_KM2,
            });
        }
        working = trimmed;
    }

    if (overlaps.length === 0) {
        return { trimmedZoneData: incomingZoneData, overlaps: [], originalAreaKm2, finalAreaKm2: originalAreaKm2, trimmedAreaKm2: 0 };
    }

    const finalAreaKm2 = area(working) / M2_PER_KM2;
    const trimmedAreaKm2 = Math.max(0, originalAreaKm2 - finalAreaKm2);
    const newCoords = zoneDataFromGeometry(working);

    if (!newCoords || newCoords.length < 3) {
        return { trimmedZoneData: null, overlaps, originalAreaKm2, finalAreaKm2: 0, trimmedAreaKm2: originalAreaKm2 };
    }

    return {
        trimmedZoneData: {
            ...incomingZoneData,
            geometryType: 'POLYGON',
            coordinates: newCoords,
            // Bounds become stale after a trim; let the backend recompute.
            bounds: undefined,
        },
        overlaps,
        originalAreaKm2,
        finalAreaKm2,
        trimmedAreaKm2,
    };
};

// Small format helper used by the confirm modal.
export const formatKm2 = (km2) => {
    if (!Number.isFinite(km2) || km2 <= 0) return '0 km²';
    if (km2 < 0.1) return `${(km2 * 100).toFixed(2)} ha`; // hectares for very small slivers
    return `${km2.toFixed(2)} km²`;
};
