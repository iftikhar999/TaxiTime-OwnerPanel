import { BoltIcon, LinkIcon, MapIcon, PencilIcon, PlusIcon, SparklesIcon, TrashIcon } from '@heroicons/react/24/outline';
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import api, { zonesAPI } from '../../services/api';
import { Button, LoadingSpinner } from '../ui';
import { formatAmount, useCurrency } from '../../utils/currency';
import GoogleMapDrawing from './GoogleMapDrawing';
import ZoneOverviewMap from './ZoneOverviewMap';
import { formatKm2, snapZoneToNeighbours, trimZoneAgainstExisting } from './zoneGeometry';

const SimplifiedZoneManager = ({
    zones,
    tariffs,
    onZonesUpdated,
    onTariffsUpdated,
    companyCenter,
    companyCountryCode,
    companyCities = [],
}) => {
    useCurrency();
    const [loading, setLoading] = useState(false);
    const [showMapDrawing, setShowMapDrawing] = useState(false);
    const [editingZone, setEditingZone] = useState(null);
    const [showTariffLinking, setShowTariffLinking] = useState(false);
    const [selectedZone, setSelectedZone] = useState(null);
    const [zoneTariffs, setZoneTariffs] = useState({});
    const [showAutoGenerator, setShowAutoGenerator] = useState(false);

    const normalizeStructuredField = (value, fallback = null) => {
        if (value === null || value === undefined) return fallback;
        if (typeof value === 'string') {
            try {
                return JSON.parse(value);
            } catch (error) {
                console.warn('Failed to parse stored field', error);
                return fallback ?? value;
            }
        }
        return value;
    };

    // Derive zone-tariff relationships whenever zones change
    useEffect(() => {
        if (!Array.isArray(zones)) {
            setZoneTariffs({});
            return;
        }

        const relationships = {};
        zones.forEach(zone => {
            const linked = zone?.zoneTariffs?.map(zt => zt.tariff)?.filter(Boolean)
                || zone?.tariffs
                || [];
            relationships[zone.id] = linked;
        });
        setZoneTariffs(relationships);
    }, [zones]);

    const getZoneCenter = (zone) => {
        const centerPoint = normalizeStructuredField(zone?.centerPoint, null);
        if (centerPoint?.lat && centerPoint?.lng) {
            return {
                lat: Number(centerPoint.lat),
                lng: Number(centerPoint.lng)
            };
        }

        const coordinates = normalizeStructuredField(zone?.coordinates, []);
        if (Array.isArray(coordinates) && coordinates.length > 0) {
            const sum = coordinates.reduce((acc, coord) => {
                return {
                    lat: acc.lat + Number(coord.lat),
                    lng: acc.lng + Number(coord.lng)
                };
            }, { lat: 0, lng: 0 });
            return {
                lat: sum.lat / coordinates.length,
                lng: sum.lng / coordinates.length
            };
        }

        const bounds = normalizeStructuredField(zone?.bounds, null);
        if (bounds && bounds.north !== undefined && bounds.south !== undefined) {
            return {
                lat: (Number(bounds.north) + Number(bounds.south)) / 2,
                lng: (Number(bounds.east) + Number(bounds.west)) / 2
            };
        }

        return null;
    };

    const handleCreateZone = () => {
        setEditingZone(null);
        setShowMapDrawing(true);
    };

    const handleEditZone = (zone) => {
        setEditingZone(zone);
        setShowMapDrawing(true);
    };

    const handleZoneCreated = async (zoneData) => {
        try {
            // Pull out the inline tariff selection (if the drawing modal
            // collected it) so it doesn't leak into the createZone payload.
            const { coordinates, geometryType, tariffIds, ...otherData } = zoneData;
            const tariffsToLink = Array.isArray(tariffIds) ? tariffIds : [];

            // Convert different geometry types based on backend expectation
            let processedData = {
                ...otherData,
                geometryType: geometryType?.toUpperCase() || 'POLYGON'
            };

            const geomType = geometryType?.toUpperCase();

            if (geomType === 'POLYGON' && coordinates) {
                processedData.coordinates = coordinates;
            } else if (geomType === 'CIRCLE') {
                if (zoneData.centerPoint && zoneData.radius) {
                    processedData.centerPoint = zoneData.centerPoint;
                    processedData.radius = zoneData.radius;
                }
            } else if (geomType === 'RECTANGLE') {
                if (zoneData.bounds) {
                    processedData.bounds = zoneData.bounds;
                }
            }

            // Auto-snap close-but-not-touching vertices to neighbour edges
            // first (kills sliver gaps), THEN auto-trim any overlap.
            if (processedData.geometryType === 'POLYGON' && processedData.coordinates) {
                const snap = snapZoneToNeighbours(processedData, zones);
                if (snap.snappedVertexCount > 0) {
                    processedData = { ...processedData, coordinates: snap.snappedZoneData.coordinates };
                }
                const trim = trimZoneAgainstExisting(processedData, zones);
                if (trim.overlaps.length > 0) {
                    if (!trim.trimmedZoneData) {
                        toast.error(
                            `Zone is fully inside existing zones (${trim.overlaps.map(o => o.zoneName).join(', ')}). Adjust the shape and try again.`
                        );
                        return;
                    }
                    const summary = trim.overlaps
                        .map((o) => `• ${o.zoneName} — ${formatKm2(o.overlapAreaKm2)}`)
                        .join('\n');
                    const ok = window.confirm(
                        `Your zone overlaps ${trim.overlaps.length} existing zone${trim.overlaps.length === 1 ? '' : 's'}. ` +
                        `It will be trimmed to fit:\n\n${summary}\n\n` +
                        `Original: ${formatKm2(trim.originalAreaKm2)} · ` +
                        `After trim: ${formatKm2(trim.finalAreaKm2)}\n\n` +
                        `Save the trimmed shape?`
                    );
                    if (!ok) return;
                    processedData.coordinates = trim.trimmedZoneData.coordinates;
                    processedData.bounds = undefined;
                }
            }

            const response = await zonesAPI.createZone(processedData);

            if (response.zone) {
                // If the owner picked tariffs inline, link them in one call
                // before reloading the list. Keeps the create → link flow
                // atomic from the UI's perspective.
                if (tariffsToLink.length > 0) {
                    try {
                        await zonesAPI.linkTariffs(response.zone.id, tariffsToLink, true);
                    } catch (linkErr) {
                        console.error('Zone created but tariff linking failed:', linkErr);
                        toast.error('Zone created, but tariff linking failed. Use Tariffs → Manage to retry.');
                    }
                }
                toast.success('Zone created successfully!');
                setShowMapDrawing(false);
                setEditingZone(null);
                onZonesUpdated();
            } else {
                toast.error(response.message || 'Failed to create zone');
            }
        } catch (error) {
            console.error('Error creating zone:', error);
            toast.error('Error creating zone: ' + error.message);
        }
    };

    const handleZoneUpdated = async (zoneData) => {
        try {
            setLoading(true);

            // Prepare data based on geometry type for backend
            const { coordinates, geometryType, tariffIds, ...otherData } = zoneData;
            const desiredTariffIds = Array.isArray(tariffIds) ? tariffIds : null;

            const geomType = (geometryType || '').toUpperCase();

            const updateData = {
                ...otherData,
                geometryType: geomType || 'POLYGON'
            };

            if (geomType === 'POLYGON' && coordinates) {
                updateData.coordinates = coordinates;
            } else if (geomType === 'CIRCLE') {
                if (zoneData.centerPoint) {
                    updateData.centerPoint = zoneData.centerPoint;
                } else if (coordinates?.lat && coordinates?.lng) {
                    updateData.centerPoint = { lat: coordinates.lat, lng: coordinates.lng };
                }
                if (zoneData.radius !== undefined) {
                    updateData.radius = zoneData.radius;
                } else if (coordinates?.radius !== undefined) {
                    updateData.radius = coordinates.radius;
                }
            } else if (geomType === 'RECTANGLE') {
                if (zoneData.bounds) {
                    updateData.bounds = zoneData.bounds;
                } else if (coordinates) {
                    updateData.bounds = coordinates;
                }
            }

            // Snap-then-trim against neighbours, excluding the zone being
            // edited so we don't snap to or subtract its own old shape.
            if (updateData.geometryType === 'POLYGON' && updateData.coordinates) {
                const snap = snapZoneToNeighbours(updateData, zones, { excludeZoneId: editingZone.id });
                if (snap.snappedVertexCount > 0) {
                    updateData.coordinates = snap.snappedZoneData.coordinates;
                }
                const trim = trimZoneAgainstExisting(updateData, zones, { excludeZoneId: editingZone.id });
                if (trim.overlaps.length > 0) {
                    if (!trim.trimmedZoneData) {
                        toast.error(
                            `Edited shape is fully inside ${trim.overlaps.map(o => o.zoneName).join(', ')}. Adjust and try again.`,
                        );
                        setLoading(false);
                        return;
                    }
                    const summary = trim.overlaps
                        .map((o) => `• ${o.zoneName} — ${formatKm2(o.overlapAreaKm2)}`)
                        .join('\n');
                    const ok = window.confirm(
                        `Edited shape overlaps ${trim.overlaps.length} other zone${trim.overlaps.length === 1 ? '' : 's'}. ` +
                        `It will be trimmed:\n\n${summary}\n\n` +
                        `Original: ${formatKm2(trim.originalAreaKm2)} · ` +
                        `After trim: ${formatKm2(trim.finalAreaKm2)}\n\n` +
                        `Save the trimmed shape?`,
                    );
                    if (!ok) {
                        setLoading(false);
                        return;
                    }
                    updateData.coordinates = trim.trimmedZoneData.coordinates;
                    updateData.bounds = undefined;
                }
            }

            const response = await zonesAPI.updateZone(editingZone.id, updateData);

            if (response.zone) {
                // Reconcile tariff links if the edit modal provided an
                // explicit set — add missing, remove the ones unchecked.
                if (desiredTariffIds) {
                    try {
                        const currentIds = (zoneTariffs[editingZone.id] || []).map(t => t.id);
                        const toAdd = desiredTariffIds.filter(id => !currentIds.includes(id));
                        const toRemove = currentIds.filter(id => !desiredTariffIds.includes(id));
                        if (toAdd.length > 0) {
                            await zonesAPI.linkTariffs(editingZone.id, toAdd);
                        }
                        for (const id of toRemove) {
                            await zonesAPI.unlinkTariff(editingZone.id, id);
                        }
                    } catch (linkErr) {
                        console.error('Zone updated but tariff sync failed:', linkErr);
                        toast.error('Zone updated, but tariff changes failed. Use Tariffs → Manage to retry.');
                    }
                }
                toast.success('Zone updated successfully!');
                setShowMapDrawing(false);
                setEditingZone(null);
                onZonesUpdated();
            } else {
                toast.error(response.message || 'Failed to update zone');
            }
        } catch (error) {
            console.error('Error updating zone:', error);
            toast.error('Failed to update zone');
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteZone = async (zoneId) => {
        if (!window.confirm('Are you sure you want to delete this zone? All linked tariffs will be unlinked.')) return;

        try {
            setLoading(true);
            await zonesAPI.deleteZone(zoneId);
            toast.success('Zone deleted successfully!');
            onZonesUpdated();
        } catch (error) {
            console.error('Error deleting zone:', error);
            toast.error('Failed to delete zone');
        } finally {
            setLoading(false);
        }
    };

    // Bulk-select state for multi-zone delete. The user explicitly asked
    // for "select all + delete all" instead of clicking trash on every
    // card individually. Sequential delete loop reports progress per id.
    const [selectedZoneIds, setSelectedZoneIds] = useState(() => new Set());
    const [bulkDeleting, setBulkDeleting] = useState(false);
    const toggleZoneSelected = (zoneId) => {
        setSelectedZoneIds((prev) => {
            const next = new Set(prev);
            if (next.has(zoneId)) next.delete(zoneId);
            else next.add(zoneId);
            return next;
        });
    };
    const selectAllZones = () => setSelectedZoneIds(new Set(zones.map((z) => z.id)));
    const clearZoneSelection = () => setSelectedZoneIds(new Set());
    const handleBulkDeleteZones = async () => {
        const ids = Array.from(selectedZoneIds);
        if (ids.length === 0) return;
        if (!window.confirm(`Delete ${ids.length} zone${ids.length === 1 ? '' : 's'}? Their pricing rules will be unlinked too.`)) return;
        setBulkDeleting(true);
        const failed = [];
        for (const id of ids) {
            try { await zonesAPI.deleteZone(id); }
            catch (err) { console.error('Bulk delete zone failed:', id, err); failed.push(id); }
        }
        setBulkDeleting(false);
        clearZoneSelection();
        onZonesUpdated();
        if (failed.length === 0) toast.success(`Deleted ${ids.length} zone${ids.length === 1 ? '' : 's'}`);
        else toast.error(`Deleted ${ids.length - failed.length} of ${ids.length}; ${failed.length} failed`);
    };

    const handleManageTariffs = (zone) => {
        setSelectedZone(zone);
        setShowTariffLinking(true);
    };

    // Same palette as the drawing modal uses — keeps the zone colour the
    // owner sees while editing identical to what the auto-generator picks.
    const AUTO_ZONE_COLORS = {
        AIRPORT: '#FF6B6B',
        DOWNTOWN: '#4ECDC4',
        RESIDENTIAL: '#96CEB4',
        SUBURB: '#B91C1C',
        COMMERCIAL: '#DFE6E9',
        INDUSTRIAL: '#A29BFE',
        CUSTOM: '#FD79A8',
    };

    // Bulk-generate POLYGON zones from real suburb boundaries fetched from
    // OpenStreetMap (via /api/world/suburbs). Each suburb arrives with its
    // outer ring of {lat, lng} points so the resulting zone follows roads
    // and not an arbitrary circle. Per-suburb failures are isolated.
    const handleAutoGenerate = async ({ suburbs, tariffIds, zoneType, cityName }) => {
        const attempts = [];
        // Build a working set of zones we trim against. Starts as the
        // already-saved zones and grows as we create suburbs in this batch
        // — that way two adjacent suburbs imported together tessellate
        // against each other, not just against pre-existing rows.
        let knownZones = [...zones];

        for (const sub of suburbs) {
            if (!sub || !Array.isArray(sub.ring) || sub.ring.length < 3) continue;
            // Auto-trim silently here — no per-zone confirm dialog. The
            // operator already opted in to this batch by clicking Import.
            const incoming = {
                geometryType: 'POLYGON',
                coordinates: sub.ring,
            };
            // Snap incoming vertices to any close neighbour edge before
            // trimming overlaps. For batch suburb imports the snap is what
            // keeps the mosaic gap-free.
            const snap = snapZoneToNeighbours(incoming, knownZones);
            const snappedIncoming = snap.snappedVertexCount > 0
                ? { ...incoming, coordinates: snap.snappedZoneData.coordinates }
                : incoming;
            const trim = trimZoneAgainstExisting(snappedIncoming, knownZones);
            const finalCoords = trim.trimmedZoneData?.coordinates ?? null;
            if (!finalCoords || finalCoords.length < 3) {
                attempts.push({ name: sub.name, ok: false, error: 'fully overlaps existing zone(s)' });
                continue;
            }
            try {
                const res = await zonesAPI.createZone({
                    zoneName: sub.name,
                    zoneType: zoneType || 'SUBURB',
                    description: cityName
                        ? `Auto-imported suburb of ${cityName} (OSM ${sub.osmId})`
                        : `Auto-imported suburb (OSM ${sub.osmId})`,
                    icon: '📍',
                    color: AUTO_ZONE_COLORS[zoneType || 'SUBURB'] || '#FFEAA7',
                    geometryType: 'POLYGON',
                    coordinates: finalCoords,
                    centerPoint: sub.center,
                });
                if (res?.zone) {
                    // Append the freshly-saved zone to the working set so
                    // the next iteration sees it as a neighbour.
                    knownZones = [...knownZones, res.zone];
                }
                if (res?.zone?.id && Array.isArray(tariffIds) && tariffIds.length > 0) {
                    try {
                        await zonesAPI.linkTariffs(res.zone.id, tariffIds, true);
                    } catch (linkErr) {
                        console.warn(`Zone ${sub.name} created but tariff linking failed:`, linkErr?.message);
                    }
                }
                attempts.push({ name: sub.name, ok: true });
            } catch (err) {
                console.error(`Auto-zone create failed for ${sub.name}:`, err);
                attempts.push({ name: sub.name, ok: false, error: err?.response?.data?.error || err?.message });
            }
        }

        const ok = attempts.filter((a) => a.ok).length;
        const failed = attempts.length - ok;
        if (ok > 0) toast.success(`${ok} suburb zone(s) created`);
        if (failed > 0) toast.error(`${failed} zone(s) failed — check console for details`);
        setShowAutoGenerator(false);
        onZonesUpdated({ silent: true });
    };

    const handleToggleZoneStatus = async (zone) => {
        if (!zone?.id) return;
        const nextStatus = zone.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
        try {
            const response = await zonesAPI.updateZone(zone.id, { status: nextStatus });
            if (response.zone) {
                toast.success(`Zone marked as ${nextStatus === 'ACTIVE' ? 'active' : 'inactive'}`);
                onZonesUpdated();
            }
        } catch (error) {
            console.error('Error toggling zone status:', error);
            toast.error('Failed to update zone status');
        }
    };

    const handleTariffLink = async (tariffId, isLinked) => {
        try {
            if (isLinked) {
                await zonesAPI.linkTariffs(selectedZone.id, [tariffId]);
                toast.success('Tariff linked to zone!');
            } else {
                await zonesAPI.unlinkTariff(selectedZone.id, tariffId);
                toast.success('Tariff unlinked from zone!');
            }
            setZoneTariffs(prev => {
                const current = prev[selectedZone.id] || [];
                let updated;
                if (isLinked) {
                    const tariffToAdd = tariffs.find(t => t.id === tariffId) || current.find(t => t.id === tariffId);
                    updated = tariffToAdd && !current.some(t => t.id === tariffId)
                        ? [...current, tariffToAdd]
                        : current;
                } else {
                    updated = current.filter(t => t.id !== tariffId);
                }
                return {
                    ...prev,
                    [selectedZone.id]: updated
                };
            });
            // Silent refresh — parent re-renders without flashing its loading
            // spinner, so the open "Manage Tariffs" modal survives the round
            // trip. Without { silent: true } the parent unmounts us and the
            // modal closes, forcing the owner to reopen it after every click.
            onZonesUpdated({ silent: true });
        } catch (error) {
            console.error('Error managing tariff link:', error?.response?.data || error.message, error);
            toast.error(`Failed to ${isLinked ? 'link' : 'unlink'} tariff: ${error?.response?.data?.error || error.message}`);
        }
    };

    // Bulk variant — fires one API call, updates optimistically, then one
    // silent reload. Used by the "Link Selected" / "Link All" buttons.
    const handleBulkTariffLink = async (tariffIds) => {
        if (!selectedZone || !tariffIds || tariffIds.length === 0) return;
        try {
            await zonesAPI.linkTariffs(selectedZone.id, tariffIds);
            toast.success(`${tariffIds.length} tariff(s) linked to zone!`);
            setZoneTariffs(prev => {
                const current = prev[selectedZone.id] || [];
                const existing = new Set(current.map(t => t.id));
                const additions = tariffIds
                    .filter(id => !existing.has(id))
                    .map(id => tariffs.find(t => t.id === id))
                    .filter(Boolean);
                return { ...prev, [selectedZone.id]: [...current, ...additions] };
            });
            onZonesUpdated({ silent: true });
        } catch (error) {
            console.error('Bulk link failed:', error?.response?.data || error.message, error);
            toast.error(`Failed to link tariffs: ${error?.response?.data?.error || error.message}`);
        }
    };

    const editingTemplate = editingZone ? {
        id: editingZone.id,
        zoneName: editingZone.zoneName || editingZone.name,
        description: editingZone.description,
        zoneType: editingZone.zoneType || 'CUSTOM',
        coordinates: normalizeStructuredField(editingZone.coordinates, []),
        centerPoint: normalizeStructuredField(editingZone.centerPoint, null),
        radius: editingZone.radius ?? normalizeStructuredField(editingZone.radius, null),
        bounds: normalizeStructuredField(editingZone.bounds, null),
        geometryType: editingZone.geometryType || editingZone.rawBoundaries?.geometryType || 'POLYGON',
        icon: editingZone.icon || '📍'
    } : null;

    // Prefer, in order: the zone being edited → the owner's company country →
    // a neutral fallback. Dropping NYC as the global default stops owners in
    // e.g. Qatar having to pan across the Atlantic on every Create Zone.
    const fallbackCenter = companyCenter || { lat: 40.7128, lng: -74.0060 };
    const drawingMapCenter = editingTemplate?.centerPoint || getZoneCenter(editingZone) || fallbackCenter;

    const overviewCenter = (() => {
        if (!Array.isArray(zones) || zones.length === 0) return fallbackCenter;
        const zoneWithCenter = zones.find(z => getZoneCenter(z));
        return getZoneCenter(zoneWithCenter) || fallbackCenter;
    })();

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">Zone Management</h2>
                    <p className="text-gray-600">Draw zones and link tariffs - simple and flexible</p>
                </div>
                <div className="flex items-center gap-2">
                    {companyCities.length > 0 && (
                        <Button
                            onClick={() => setShowAutoGenerator(true)}
                            disabled={loading}
                            className="bg-purple-600 hover:bg-purple-700"
                        >
                            <SparklesIcon className="h-4 w-4 mr-2" />
                            Auto-Generate Zones
                        </Button>
                    )}
                    <Button onClick={handleCreateZone} disabled={loading}>
                        <PlusIcon className="h-4 w-4 mr-2" />
                        Create Zone
                    </Button>
                </div>
            </div>

            {/* Zones Grid */}
            {loading && <LoadingSpinner />}

            {zones.length === 0 ? (
                <div className="text-center py-12">
                    <MapIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No Zones Created</h3>
                    <p className="text-gray-600 mb-4">Create your first service zone to get started</p>
                    <Button onClick={handleCreateZone}>
                        <PlusIcon className="h-4 w-4 mr-2" />
                        Create First Zone
                    </Button>
                </div>
            ) : (
                <div className="grid gap-6 lg:grid-cols-[1.45fr,1fr]">
                    <div className="space-y-3">
                        {/* Bulk-select toolbar */}
                        <div className="flex items-center justify-between text-sm">
                            <div className="text-gray-500">
                                {selectedZoneIds.size > 0
                                    ? `${selectedZoneIds.size} of ${zones.length} selected`
                                    : `${zones.length} zone${zones.length === 1 ? '' : 's'}`}
                            </div>
                            <button
                                type="button"
                                onClick={selectedZoneIds.size === zones.length ? clearZoneSelection : selectAllZones}
                                className="text-blue-600 hover:text-blue-800 font-medium"
                            >
                                {selectedZoneIds.size === zones.length ? 'Clear selection' : 'Select all'}
                            </button>
                        </div>

                        {selectedZoneIds.size > 0 && (
                            <div className="sticky top-0 z-10 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2 flex items-center justify-between shadow-sm">
                                <div className="text-sm text-amber-900">
                                    <strong>{selectedZoneIds.size}</strong> zone{selectedZoneIds.size === 1 ? '' : 's'} selected
                                </div>
                                <div className="flex items-center gap-2">
                                    <Button variant="secondary" onClick={clearZoneSelection} disabled={bulkDeleting}>Cancel</Button>
                                    <Button
                                        onClick={handleBulkDeleteZones}
                                        disabled={bulkDeleting}
                                        className="bg-red-600 hover:bg-red-700 text-white"
                                    >
                                        {bulkDeleting ? 'Deleting…' : `Delete ${selectedZoneIds.size} zone${selectedZoneIds.size === 1 ? '' : 's'}`}
                                    </Button>
                                </div>
                            </div>
                        )}

                        {/* Compact table view — one row per zone, easier to scan
                            and bulk-act on than a card grid for large lists. */}
                        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-3 py-2 w-8">
                                            <input
                                                type="checkbox"
                                                checked={selectedZoneIds.size === zones.length && zones.length > 0}
                                                onChange={selectedZoneIds.size === zones.length ? clearZoneSelection : selectAllZones}
                                                className="h-4 w-4 text-blue-600 rounded"
                                            />
                                        </th>
                                        <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">Zone</th>
                                        <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">Type</th>
                                        <th className="px-3 py-2 text-right text-xs font-semibold text-gray-600 uppercase tracking-wide">Tariffs</th>
                                        <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">Status</th>
                                        <th className="px-3 py-2 text-right text-xs font-semibold text-gray-600 uppercase tracking-wide">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {zones.map((zone) => {
                                        const isSelected = selectedZoneIds.has(zone.id);
                                        const linkedTariffs = zoneTariffs[zone.id] || [];
                                        const isActive = (zone.status || 'ACTIVE') === 'ACTIVE';
                                        return (
                                            <tr key={zone.id} className={isSelected ? 'bg-blue-50' : 'hover:bg-gray-50'}>
                                                <td className="px-3 py-2">
                                                    <input
                                                        type="checkbox"
                                                        checked={isSelected}
                                                        onChange={() => toggleZoneSelected(zone.id)}
                                                        className="h-4 w-4 text-blue-600 rounded"
                                                    />
                                                </td>
                                                <td className="px-3 py-2">
                                                    <div className="font-medium text-gray-900">
                                                        <span className="mr-1">{zone.icon || '📍'}</span>
                                                        {zone.zoneName || zone.name}
                                                    </div>
                                                    {zone.description && (
                                                        <div className="text-xs text-gray-500 truncate max-w-xs">{zone.description}</div>
                                                    )}
                                                </td>
                                                <td className="px-3 py-2">
                                                    <span className="px-2 py-0.5 rounded text-xs bg-gray-100 text-gray-700">
                                                        {zone.zoneType || zone.type || 'CUSTOM'}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-2 text-right text-sm text-gray-700">
                                                    {linkedTariffs.length}
                                                </td>
                                                <td className="px-3 py-2">
                                                    <button
                                                        onClick={() => handleToggleZoneStatus(zone)}
                                                        className={`text-xs px-2 py-0.5 rounded font-medium ${isActive ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-600'}`}
                                                    >
                                                        {isActive ? 'Active' : 'Inactive'}
                                                    </button>
                                                </td>
                                                <td className="px-3 py-2 text-right whitespace-nowrap">
                                                    <button
                                                        onClick={() => handleEditZone(zone)}
                                                        className="text-blue-600 hover:text-blue-800 text-xs font-medium mr-3"
                                                    >
                                                        Edit
                                                    </button>
                                                    <button
                                                        onClick={() => handleManageTariffs(zone)}
                                                        className="text-blue-600 hover:text-blue-800 text-xs font-medium mr-3"
                                                    >
                                                        Tariffs
                                                    </button>
                                                    <button
                                                        onClick={() => handleDeleteZone(zone.id)}
                                                        className="text-red-600 hover:text-red-800 text-xs font-medium"
                                                    >
                                                        Delete
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                    <div className="lg:sticky lg:top-24 h-full">
                        <ZoneOverviewMap zones={zones} mapCenter={overviewCenter} />
                    </div>
                </div>
            )}

            {/* Zone Creation/Edit Modal */}
            <GoogleMapDrawing
                isOpen={showMapDrawing}
                onClose={() => {
                    setShowMapDrawing(false);
                    setEditingZone(null);
                }}
                onZoneCreated={handleZoneCreated}
                onZoneEdited={handleZoneUpdated}
                template={editingTemplate}
                zones={zones.filter(z => !editingZone || z.id !== editingZone.id)}
                mapCenter={drawingMapCenter}
                allTariffs={tariffs || []}
                initialTariffIds={
                    editingZone
                        ? (zoneTariffs[editingZone.id] || []).map(t => t.id)
                        : []
                }
            />

            {/* Tariff Linking Modal */}
            {showTariffLinking && selectedZone && (
                <TariffLinkingModal
                    zone={selectedZone}
                    allTariffs={tariffs}
                    linkedTariffs={zoneTariffs[selectedZone.id] || []}
                    onClose={() => {
                        setShowTariffLinking(false);
                        setSelectedZone(null);
                    }}
                    onTariffToggle={handleTariffLink}
                    onBulkLink={handleBulkTariffLink}
                />
            )}

            {/* Auto-Generate Zones Modal — pick one of the company's saved
                cities, fetch its real suburbs (with polygon boundaries)
                from OpenStreetMap, multi-select the ones to import, and
                drop a POLYGON zone per suburb in one click. */}
            {showAutoGenerator && (
                <AutoZoneGeneratorModal
                    cities={companyCities}
                    countryCode={companyCountryCode}
                    tariffs={tariffs}
                    existingZones={zones}
                    onClose={() => setShowAutoGenerator(false)}
                    onGenerate={handleAutoGenerate}
                />
            )}
        </div>
    );
};

// Simple Zone Card Component
const statusStyles = {
    ACTIVE: 'bg-emerald-100 text-emerald-700 border border-emerald-200',
    INACTIVE: 'bg-slate-100 text-slate-600 border border-slate-200',
    MAINTENANCE: 'bg-amber-100 text-amber-700 border border-amber-200'
};

const ZoneCard = ({ zone, tariffs, onEdit, onDelete, onManageTariffs, onToggleStatus }) => {
    const status = zone.status || (zone.isActive ? 'ACTIVE' : 'INACTIVE');
    const tariffTags = Array.isArray(tariffs) ? tariffs : [];

    return (
        <div className="relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all hover:shadow-lg">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-500 via-sky-500 to-blue-300 opacity-60" />
            <div className="p-6 space-y-4">
                <div className="flex items-start justify-between">
                    <div>
                        <div className="flex items-center space-x-2">
                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-xl">
                                {zone.icon || '📍'}
                            </div>
                            <div>
                                <h3 className="text-lg font-semibold text-slate-900">{zone.zoneName || zone.name}</h3>
                                <p className="text-xs uppercase tracking-wide text-slate-400">
                                    {zone.zoneType || 'Service Area'}
                                </p>
                            </div>
                        </div>
                        {zone.description && (
                            <p className="mt-3 text-sm text-slate-600">{zone.description}</p>
                        )}
                    </div>
                    <div className="flex flex-col items-end space-y-2">
                        <button
                            onClick={(event) => {
                                event.stopPropagation();
                                onToggleStatus && onToggleStatus();
                            }}
                            className={`inline-flex items-center space-x-1 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${statusStyles[status] || statusStyles.ACTIVE}`}
                        >
                            <span>{status === 'ACTIVE' ? 'Active' : status === 'INACTIVE' ? 'Inactive' : status}</span>
                        </button>
                        <span className="text-xs text-slate-400">
                            Priority {zone.priority ?? 0}
                        </span>
                    </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>Geometry</span>
                        <span>{zone.geometryType || 'POLYGON'}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                        <span>Center</span>
                        <span>
                            {zone.centerPoint?.lat
                                ? `${zone.centerPoint.lat.toFixed(4)}, ${zone.centerPoint.lng.toFixed(4)}`
                                : 'N/A'}
                        </span>
                    </div>
                </div>

                <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm text-slate-600">
                        <div className="flex items-center space-x-2">
                            <LinkIcon className="h-4 w-4 text-slate-400" />
                            <span>
                                {tariffTags.length} tariff{tariffTags.length === 1 ? '' : 's'} linked
                            </span>
                        </div>
                        <button
                            onClick={(event) => {
                                event.stopPropagation();
                                onManageTariffs && onManageTariffs();
                            }}
                            className="text-xs font-medium text-blue-600 hover:text-blue-800"
                        >
                            Manage
                        </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {tariffTags.length === 0 ? (
                            <span className="rounded-full border border-dashed border-slate-300 px-3 py-1 text-xs text-slate-400">
                                No tariffs linked
                            </span>
                        ) : (
                            tariffTags.slice(0, 6).map(tariff => (
                                <span
                                    key={tariff.id}
                                    className="inline-flex items-center space-x-1 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700"
                                >
                                    <BoltIcon className="h-3.5 w-3.5 text-blue-500" />
                                    <span>{tariff.name}</span>
                                </span>
                            ))
                        )}
                        {tariffTags.length > 6 && (
                            <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-500">
                                +{tariffTags.length - 6} more
                            </span>
                        )}
                    </div>
                </div>
            </div>

            <div className="border-t border-slate-200 bg-slate-50 px-6 py-4">
                <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={onEdit} className="flex-1">
                        <PencilIcon className="h-4 w-4 mr-1" />
                        Edit
                    </Button>
                    <Button size="sm" variant="secondary" onClick={onManageTariffs} className="flex-1">
                        <LinkIcon className="h-4 w-4 mr-1" />
                        Tariffs
                    </Button>
                    <Button size="sm" variant="danger" onClick={onDelete}>
                        <TrashIcon className="h-4 w-4" />
                    </Button>
                </div>
            </div>
        </div>
    );
};

// Tariff Linking Modal
const TariffLinkingModal = ({ zone, allTariffs, linkedTariffs, onClose, onTariffToggle, onBulkLink }) => {
    const linkedTariffIds = linkedTariffs.map(t => t.id);
    const unlinkedTariffs = allTariffs.filter(t => !linkedTariffIds.includes(t.id));

    // Multi-select state for the "Link Selected / Link All" bulk actions.
    const [selectedIds, setSelectedIds] = useState(new Set());

    const toggleSelected = (id) => {
        setSelectedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id); else next.add(id);
            return next;
        });
    };

    const selectAll = () => setSelectedIds(new Set(unlinkedTariffs.map(t => t.id)));
    const clearSelection = () => setSelectedIds(new Set());

    const handleLinkSelected = async () => {
        const ids = Array.from(selectedIds);
        if (ids.length === 0) return;
        await onBulkLink?.(ids);
        clearSelection();
    };

    const handleLinkAll = async () => {
        if (unlinkedTariffs.length === 0) return;
        await onBulkLink?.(unlinkedTariffs.map(t => t.id));
        clearSelection();
    };

    // When the parent silently refreshes and a tariff leaves the unlinked
    // pool (because it just got linked), drop it from our selection so the
    // counter stays honest.
    useEffect(() => {
        setSelectedIds(prev => {
            const stillAvailable = new Set(unlinkedTariffs.map(t => t.id));
            const next = new Set();
            prev.forEach(id => { if (stillAvailable.has(id)) next.add(id); });
            return next;
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [unlinkedTariffs.length]);

    const selectionCount = selectedIds.size;
    const allAvailableSelected = unlinkedTariffs.length > 0 && selectionCount === unlinkedTariffs.length;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-lg w-full max-h-[85vh] flex flex-col overflow-hidden">
                <div className="p-6 border-b">
                    <h3 className="text-lg font-medium text-gray-900">
                        Manage Tariffs for {zone.zoneName || zone.name}
                    </h3>
                    <p className="text-sm text-gray-600 mt-1">
                        Tick multiple rows and use <strong>Link Selected</strong>,
                        or hit <strong>Link All</strong> to attach every unlinked tariff.
                    </p>
                </div>

                {/* Bulk action bar — only shown when there are unlinked tariffs */}
                {unlinkedTariffs.length > 0 && (
                    <div className="px-6 py-3 border-b bg-slate-50 flex items-center gap-3 text-sm">
                        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={allAvailableSelected}
                                onChange={(e) =>
                                    e.target.checked ? selectAll() : clearSelection()
                                }
                                className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                            />
                            <span className="text-gray-700 font-medium">
                                {allAvailableSelected ? 'Deselect all' : 'Select all'}
                            </span>
                        </label>
                        <span className="text-gray-500">·</span>
                        <span className="text-gray-600">
                            {selectionCount} of {unlinkedTariffs.length} selected
                        </span>
                        <div className="ml-auto flex items-center gap-2">
                            <button
                                type="button"
                                onClick={handleLinkSelected}
                                disabled={selectionCount === 0}
                                className="px-3 py-1.5 rounded-md bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                Link Selected{selectionCount > 0 ? ` (${selectionCount})` : ''}
                            </button>
                            <button
                                type="button"
                                onClick={handleLinkAll}
                                className="px-3 py-1.5 rounded-md bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                            >
                                Link All
                            </button>
                        </div>
                    </div>
                )}

                <div className="p-6 overflow-y-auto flex-1">
                    {allTariffs.length === 0 ? (
                        <div className="text-center py-8 text-gray-500">
                            No tariffs available. Create tariffs first.
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {allTariffs.map((tariff) => {
                                const isLinked = linkedTariffIds.includes(tariff.id);
                                const isSelected = selectedIds.has(tariff.id);
                                const rowClasses = [
                                    'flex items-center gap-3 p-3 border rounded-lg transition-colors',
                                    isLinked
                                        ? 'border-emerald-200 bg-emerald-50/60'
                                        : isSelected
                                            ? 'border-blue-500 bg-blue-50'
                                            : 'border-gray-200 hover:bg-gray-50',
                                ].join(' ');

                                return (
                                    <div key={tariff.id} className={rowClasses}>
                                        {/* Per-row checkbox, only for unlinked tariffs */}
                                        {!isLinked && (
                                            <input
                                                type="checkbox"
                                                checked={isSelected}
                                                onChange={() => toggleSelected(tariff.id)}
                                                className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                            />
                                        )}
                                        {isLinked && (
                                            <div className="h-4 w-4 flex items-center justify-center">
                                                <LinkIcon className="h-4 w-4 text-emerald-600" />
                                            </div>
                                        )}
                                        <div className="flex-1 min-w-0">
                                            <div className="font-medium text-gray-900 truncate">{tariff.name}</div>
                                            <div className="text-sm text-gray-600">
                                                Base: {formatAmount(tariff.baseFare)} • Per km: {formatAmount(tariff.perKmRate)}
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => onTariffToggle(tariff.id, !isLinked)}
                                            className={`px-3 py-1 text-sm rounded-full whitespace-nowrap ${
                                                isLinked
                                                    ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                                    : 'bg-gray-100 text-gray-800 hover:bg-gray-200'
                                            }`}
                                        >
                                            {isLinked ? 'Unlink' : 'Link'}
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                <div className="p-6 border-t">
                    <Button onClick={onClose} className="w-full">
                        Done
                    </Button>
                </div>
            </div>
        </div>
    );
};

// Auto-zone generator. The company has a list of *cities* it operates in;
// each city contains many real *suburbs* (Auckland → Ponsonby, Mt Eden,
// etc.) with proper road-bounded polygons. The owner picks a city, the
// modal pulls that city's suburbs from OpenStreetMap (server-side via
// /api/world/suburbs), the owner ticks which suburbs to import, and we
// create one POLYGON zone per selected suburb using the actual boundary
// returned by OSM. No more circles.
const AutoZoneGeneratorModal = ({ cities, countryCode, tariffs, existingZones = [], onClose, onGenerate }) => {
    const [activeCity, setActiveCity] = useState(cities[0]?.name || '');
    const [suburbs, setSuburbs] = useState([]);          // [{ osmId, name, ring, center, ... }]
    const [suburbsLoading, setSuburbsLoading] = useState(false);
    const [suburbsError, setSuburbsError] = useState(null);
    const [selectedSuburbIds, setSelectedSuburbIds] = useState(new Set()); // osmId set
    const [selectedTariffIds, setSelectedTariffIds] = useState(new Set());
    const [zoneType, setZoneType] = useState('SUBURB');
    const [submitting, setSubmitting] = useState(false);
    const [search, setSearch] = useState('');

    const existingNames = useMemo(
        () => new Set(existingZones.map((z) => (z.zoneName || z.name || '').toLowerCase())),
        [existingZones],
    );

    // Fetch suburbs whenever the chosen city changes.
    useEffect(() => {
        let cancelled = false;
        if (!activeCity || !countryCode) {
            setSuburbs([]);
            return undefined;
        }
        setSuburbs([]);
        setSelectedSuburbIds(new Set());
        setSuburbsError(null);
        setSuburbsLoading(true);
        api.get('/world/suburbs', { params: { cityName: activeCity, countryCode } })
            .then((res) => {
                if (cancelled) return;
                const list = res?.data?.data || [];
                setSuburbs(list);
                if (list.length === 0) {
                    setSuburbsError(`No suburb polygons found for ${activeCity}. The city name may not match a known admin area in our reference data.`);
                }
            })
            .catch((err) => {
                if (cancelled) return;
                setSuburbsError(
                    err?.response?.data?.message ||
                    err?.message ||
                    'Could not load suburbs right now.',
                );
            })
            .finally(() => {
                if (!cancelled) setSuburbsLoading(false);
            });
        return () => { cancelled = true; };
    }, [activeCity, countryCode]);

    const q = search.trim().toLowerCase();
    const visibleSuburbs = q
        ? suburbs.filter((s) => s.name.toLowerCase().includes(q))
        : suburbs;

    const toggleSuburb = (osmId) => {
        setSelectedSuburbIds((prev) => {
            const next = new Set(prev);
            if (next.has(osmId)) next.delete(osmId);
            else next.add(osmId);
            return next;
        });
    };
    const toggleTariff = (id) => {
        setSelectedTariffIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const selectedCount = selectedSuburbIds.size;
    const submit = async () => {
        if (selectedCount === 0) return;
        setSubmitting(true);
        try {
            const chosen = suburbs.filter((s) => selectedSuburbIds.has(s.osmId));
            await onGenerate({
                suburbs: chosen,
                tariffIds: Array.from(selectedTariffIds),
                zoneType,
                cityName: activeCity,
            });
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
                <div className="p-5 border-b">
                    <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                        <SparklesIcon className="h-5 w-5 text-purple-600" />
                        Import Suburbs as Service Zones
                    </h3>
                    <p className="text-sm text-gray-600 mt-1">
                        Pick one of your cities, then tick the suburbs you operate in.
                        Each becomes a POLYGON zone using its real administrative
                        boundary — no circles, no rectangles.
                    </p>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-5">
                    {cities.length === 0 ? (
                        <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">
                            No cities are linked to your company yet. Ask the super admin to add cities to your company in the Super Admin → Companies page.
                        </div>
                    ) : (
                        <>
                            {/* City picker — usually a small set */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">City</label>
                                <select
                                    value={activeCity}
                                    onChange={(e) => setActiveCity(e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-purple-500 focus:border-purple-500"
                                >
                                    {cities.map((c) => (
                                        <option key={c.id} value={c.name}>
                                            {c.name}{c.state ? ` · ${c.state}` : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Suburb list */}
                            <div>
                                <div className="flex items-center justify-between mb-2">
                                    <label className="text-sm font-medium text-gray-700">
                                        Suburbs in {activeCity || '—'}{' '}
                                        {suburbsLoading
                                            ? '(loading…)'
                                            : suburbs.length > 0
                                                ? `(${selectedCount}/${suburbs.length} selected)`
                                                : ''}
                                    </label>
                                    {suburbs.length > 0 && (
                                        <div className="flex items-center gap-3 text-xs">
                                            <button
                                                type="button"
                                                className="text-purple-600 hover:text-purple-800 font-medium"
                                                onClick={() =>
                                                    setSelectedSuburbIds(new Set(visibleSuburbs.map((s) => s.osmId)))
                                                }
                                            >
                                                Select {q ? 'matches' : 'all'}
                                            </button>
                                            <button
                                                type="button"
                                                className="text-gray-500 hover:text-gray-700"
                                                onClick={() => setSelectedSuburbIds(new Set())}
                                            >
                                                Clear
                                            </button>
                                        </div>
                                    )}
                                </div>
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder={suburbs.length > 0 ? 'Filter suburbs…' : 'Pick a city first'}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-purple-500 focus:border-purple-500 mb-2 disabled:bg-gray-50"
                                    disabled={suburbs.length === 0}
                                />
                                {suburbsLoading ? (
                                    <div className="rounded-md border border-gray-200 px-3 py-6 text-center text-sm text-gray-500">
                                        Fetching suburbs from OpenStreetMap…
                                    </div>
                                ) : suburbsError ? (
                                    <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-3 text-sm text-amber-800">
                                        {suburbsError}
                                    </div>
                                ) : suburbs.length === 0 ? (
                                    <div className="rounded-md border border-dashed border-gray-300 px-3 py-6 text-center text-xs text-gray-500">
                                        Pick a city above.
                                    </div>
                                ) : (
                                    <div className="max-h-72 overflow-y-auto border border-gray-200 rounded-md divide-y divide-gray-100">
                                        {visibleSuburbs.map((sub) => {
                                            const already = existingNames.has(sub.name.toLowerCase());
                                            const checked = selectedSuburbIds.has(sub.osmId);
                                            return (
                                                <label
                                                    key={sub.osmId}
                                                    className={`flex items-center gap-3 px-3 py-2 text-sm cursor-pointer transition-colors ${
                                                        checked ? 'bg-purple-50' : 'hover:bg-gray-50'
                                                    }`}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={checked}
                                                        onChange={() => toggleSuburb(sub.osmId)}
                                                        className="h-4 w-4 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                                                    />
                                                    <span className="flex-1 text-gray-900">
                                                        {sub.name}
                                                        <span className="text-[10px] text-gray-400 ml-2 uppercase tracking-wide">
                                                            {sub.place || (sub.admin_level && `admin ${sub.admin_level}`)} · {sub.pointCount} pts
                                                            {sub.source === 'voronoi' ? ' · approx' : ''}
                                                        </span>
                                                    </span>
                                                    {already && (
                                                        <span className="text-[10px] uppercase tracking-wide text-amber-700 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5">
                                                            Exists
                                                        </span>
                                                    )}
                                                </label>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {/* Zone type + tariff picker side-by-side */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Zone Type</label>
                                    <select
                                        value={zoneType}
                                        onChange={(e) => setZoneType(e.target.value)}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-purple-500 focus:border-purple-500"
                                    >
                                        <option value="SUBURB">Suburb</option>
                                        <option value="RESIDENTIAL">Residential</option>
                                        <option value="DOWNTOWN">Downtown</option>
                                        <option value="COMMERCIAL">Commercial</option>
                                        <option value="INDUSTRIAL">Industrial</option>
                                        <option value="AIRPORT">Airport</option>
                                        <option value="CUSTOM">Custom</option>
                                    </select>
                                </div>
                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <label className="text-sm font-medium text-gray-700">
                                            Attach Tariffs ({selectedTariffIds.size}/{tariffs.length})
                                        </label>
                                        <div className="flex items-center gap-3 text-xs">
                                            <button
                                                type="button"
                                                className="text-purple-600 hover:text-purple-800 font-medium"
                                                onClick={() => setSelectedTariffIds(new Set(tariffs.map((t) => t.id)))}
                                            >
                                                All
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
                                    {tariffs.length === 0 ? (
                                        <p className="text-xs text-gray-500 border border-dashed border-gray-300 rounded-md px-3 py-2">
                                            No tariffs yet — link them later from each zone.
                                        </p>
                                    ) : (
                                        <div className="max-h-32 overflow-y-auto border border-gray-200 rounded-md divide-y divide-gray-100">
                                            {tariffs.map((t) => {
                                                const checked = selectedTariffIds.has(t.id);
                                                return (
                                                    <label
                                                        key={t.id}
                                                        className={`flex items-center gap-2 px-3 py-1.5 text-sm cursor-pointer transition-colors ${
                                                            checked ? 'bg-purple-50' : 'hover:bg-gray-50'
                                                        }`}
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={() => toggleTariff(t.id)}
                                                            className="h-4 w-4 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                                                        />
                                                        <span className="flex-1 text-gray-900">{t.name}</span>
                                                        <span className="text-[11px] text-gray-500">
                                                            {formatAmount(t.baseFare)} / {formatAmount(t.perKmRate)} km
                                                        </span>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </>
                    )}
                </div>

                <div className="p-5 border-t bg-gray-50 flex items-center justify-between">
                    <span className="text-xs text-gray-500">
                        {selectedCount > 0
                            ? `Will create ${selectedCount} polygon zone${selectedCount === 1 ? '' : 's'}`
                            : 'Pick at least one suburb'}
                        {selectedTariffIds.size > 0
                            ? ` · each with ${selectedTariffIds.size} tariff${selectedTariffIds.size === 1 ? '' : 's'} attached`
                            : ''}
                    </span>
                    <div className="flex gap-3">
                        <Button onClick={onClose} variant="outline" disabled={submitting}>
                            Cancel
                        </Button>
                        <Button
                            onClick={submit}
                            disabled={selectedCount === 0 || submitting}
                            className="bg-purple-600 hover:bg-purple-700"
                        >
                            {submitting ? (
                                <>
                                    <LoadingSpinner size="sm" className="mr-2" />
                                    Creating zones…
                                </>
                            ) : (
                                <>
                                    <SparklesIcon className="h-4 w-4 mr-2" />
                                    Import {selectedCount > 0 ? `(${selectedCount})` : ''}
                                </>
                            )}
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
};
export default SimplifiedZoneManager;
