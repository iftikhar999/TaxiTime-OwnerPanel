/**
 * ZoneTariffManageView — single-screen master/detail of zones + tariffs.
 *
 * Each zone is one row in a compact table; expanding it reveals the
 * tariffs attached to that zone, each with inline actions
 * (edit / unlink / toggle active / set default). Owner picks any
 * combination of zones via checkboxes for bulk delete; from inside an
 * expanded row they can also attach an existing tariff or jump to the
 * tariff editor.
 *
 * The point of this view is "see and change everything in one place" —
 * the previous setup made owners click into two separate pages and a
 * modal to update a single price.
 */
import { useMemo, useState } from 'react';
import {
  ChevronDownIcon,
  ChevronRightIcon,
  CurrencyDollarIcon,
  LinkIcon,
  MapPinIcon,
  PencilIcon,
  PlusIcon,
  StarIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { Button } from '../ui';
import { formatAmount, useCurrency } from '../../utils/currency';

// Defers to the global currency util — renders the company's billing
// currency (QAR / NZD / USD …) so this matches every other tariff
// surface in the panel.
const fmt = (n) => (Number.isFinite(Number(n)) ? formatAmount(n) : '—');

const ZoneTariffManageView = ({
  zones,
  tariffs,
  selectedZoneIds,
  onToggleZoneSelected,
  onSelectAllZones,
  onClearZoneSelection,
  onBulkDeleteZones,
  bulkDeleting,
  onEditZone,
  onDeleteZone,
  onToggleZoneStatus,
  onCreateTariffForZone,
  onEditTariff,
  onUnlinkTariff,
  onToggleTariff,
  onSetDefaultTariff,
  onAttachExistingTariffs,
  // Tariff-level bulk operations — owners want to wipe a batch of
  // tariffs at once without clicking into each card. Same pattern as
  // the zone bulk-delete above.
  selectedTariffIds,
  onToggleTariffSelected,
  onSelectAllTariffs,
  onClearTariffSelection,
  onBulkDeleteTariffs,
  bulkDeletingTariffs,
}) => {
  // Re-render the table when the global currency code resolves so
  // every fmt() callsite shows the company's billing currency.
  useCurrency();
  const [expandedZoneId, setExpandedZoneId] = useState(null);
  const [section, setSection] = useState('zones'); // 'zones' | 'tariffs'
  // Per-zone "attach existing tariff" picker state. Keyed by zoneId
  // → Set<tariffId> so the user's selection is remembered while they
  // tick checkboxes, but reset when they collapse the picker.
  const [attachOpenForZone, setAttachOpenForZone] = useState(null);
  const [attachSelection, setAttachSelection] = useState(new Set());

  const tariffsById = useMemo(() => {
    const m = new Map();
    for (const t of tariffs || []) m.set(t.id, t);
    return m;
  }, [tariffs]);

  const toggleAttachTariff = (tariffId) => {
    setAttachSelection((prev) => {
      const next = new Set(prev);
      if (next.has(tariffId)) next.delete(tariffId);
      else next.add(tariffId);
      return next;
    });
  };

  const submitAttach = async (zoneId) => {
    if (attachSelection.size === 0) return;
    await onAttachExistingTariffs(zoneId, [...attachSelection]);
    setAttachOpenForZone(null);
    setAttachSelection(new Set());
  };

  const allSelected = zones.length > 0 && selectedZoneIds.size === zones.length;

  const tariffsSelectedAll = tariffs.length > 0 && (selectedTariffIds?.size || 0) === tariffs.length;

  return (
    <div className="space-y-3">
      {/* Section switcher — Zones list vs Tariffs list, each with its
          own bulk-delete bar. Owners explicitly asked for tariff
          multi-delete in the same tab as zones, so the toggle keeps
          both inside this single Manage view. */}
      <div className="flex items-center gap-2 border-b border-gray-200">
        <button
          onClick={() => setSection('zones')}
          className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px ${
            section === 'zones' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Zones ({zones.length})
        </button>
        <button
          onClick={() => setSection('tariffs')}
          className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px ${
            section === 'tariffs' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Tariffs ({tariffs.length})
        </button>
      </div>

      {section === 'tariffs' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-500">
              {(selectedTariffIds?.size || 0) > 0
                ? `${selectedTariffIds.size} selected`
                : 'Tick rows to bulk-delete tariffs across the whole company.'}
            </div>
            {tariffs.length > 0 && (
              <Button
                variant="secondary"
                onClick={tariffsSelectedAll ? onClearTariffSelection : onSelectAllTariffs}
              >
                {tariffsSelectedAll ? 'Clear selection' : 'Select all'}
              </Button>
            )}
          </div>

          {/* Tariff bulk-action bar */}
          {(selectedTariffIds?.size || 0) > 0 && (
            <div className="sticky top-0 z-10 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 flex items-center justify-between shadow-sm">
              <div className="text-sm text-amber-900">
                <strong>{selectedTariffIds.size}</strong> tariff{selectedTariffIds.size === 1 ? '' : 's'} selected
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" onClick={onClearTariffSelection} disabled={bulkDeletingTariffs}>Cancel</Button>
                <Button
                  onClick={onBulkDeleteTariffs}
                  disabled={bulkDeletingTariffs}
                  className="bg-red-600 hover:bg-red-700 text-white"
                >
                  {bulkDeletingTariffs ? 'Deleting…' : `Delete ${selectedTariffIds.size} tariff${selectedTariffIds.size === 1 ? '' : 's'}`}
                </Button>
              </div>
            </div>
          )}

          {tariffs.length === 0 ? (
            <div className="bg-white rounded-lg border border-gray-200 p-10 text-center text-gray-500">
              No tariffs yet. Create one from the Pricing tab or the "+ New tariff" button on a zone in the Zones list.
            </div>
          ) : (
            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-3 py-2 w-10"></th>
                    <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 uppercase">Tariff</th>
                    <th className="px-3 py-2 text-right text-xs font-semibold text-gray-600 uppercase">Base</th>
                    <th className="px-3 py-2 text-right text-xs font-semibold text-gray-600 uppercase">Per km</th>
                    <th className="px-3 py-2 text-right text-xs font-semibold text-gray-600 uppercase">Per min</th>
                    <th className="px-3 py-2 text-right text-xs font-semibold text-gray-600 uppercase">Min fare</th>
                    <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 uppercase">Status</th>
                    <th className="px-3 py-2 text-right text-xs font-semibold text-gray-600 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {tariffs.map((t) => {
                    const checked = selectedTariffIds?.has(t.id) || false;
                    return (
                      <tr key={t.id} className={checked ? 'bg-blue-50' : 'hover:bg-gray-50'}>
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => onToggleTariffSelected(t.id)}
                            className="h-4 w-4 text-blue-600 rounded"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-medium text-gray-900">{t.name}</div>
                          {t.description && <div className="text-xs text-gray-500 truncate max-w-xs">{t.description}</div>}
                        </td>
                        <td className="px-3 py-2 text-right text-sm text-gray-700">{fmt(t.baseFare)}</td>
                        <td className="px-3 py-2 text-right text-sm text-gray-700">{fmt(t.perKmRate)}</td>
                        <td className="px-3 py-2 text-right text-sm text-gray-700">{fmt(t.perMinuteRate)}</td>
                        <td className="px-3 py-2 text-right text-sm text-gray-700">{fmt(t.minimumFare)}</td>
                        <td className="px-3 py-2">
                          <span className={`text-xs px-2 py-0.5 rounded font-medium ${
                            t.isActive === false ? 'bg-gray-200 text-gray-600' : 'bg-green-100 text-green-800'
                          }`}>
                            {t.isActive === false ? 'Inactive' : 'Active'}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => onToggleTariff(t)}
                              className="text-xs px-2 py-1 rounded border border-gray-300 hover:bg-gray-50"
                            >
                              {t.isActive === false ? 'Activate' : 'Deactivate'}
                            </button>
                            <button
                              onClick={() => onEditTariff(t)}
                              className="p-1.5 rounded hover:bg-gray-100 text-gray-600"
                              title="Edit tariff"
                            >
                              <PencilIcon className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {section === 'zones' && (
        <>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm text-gray-500">
          {zones.length} zone{zones.length === 1 ? '' : 's'} · {tariffs.length} tariff{tariffs.length === 1 ? '' : 's'} total
        </div>
        <div className="flex items-center gap-2">
          {zones.length > 0 && (
            <Button
              variant="secondary"
              onClick={allSelected ? onClearZoneSelection : onSelectAllZones}
            >
              {allSelected ? 'Clear selection' : 'Select all'}
            </Button>
          )}
        </div>
      </div>

      {/* Bulk-action bar — appears whenever any zone is ticked. */}
      {selectedZoneIds.size > 0 && (
        <div className="sticky top-0 z-10 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 flex items-center justify-between shadow-sm">
          <div className="text-sm text-amber-900">
            <strong>{selectedZoneIds.size}</strong> zone{selectedZoneIds.size === 1 ? '' : 's'} selected
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={onClearZoneSelection} disabled={bulkDeleting}>Cancel</Button>
            <Button
              onClick={onBulkDeleteZones}
              disabled={bulkDeleting}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {bulkDeleting ? 'Deleting…' : `Delete ${selectedZoneIds.size} zone${selectedZoneIds.size === 1 ? '' : 's'}`}
            </Button>
          </div>
        </div>
      )}

      {zones.length === 0 ? (
        <div className="bg-white rounded-lg border border-gray-200 p-10 text-center text-gray-500">
          No zones yet. Create one from the toolbar above.
        </div>
      ) : (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-3 py-2 w-10"></th>
                <th className="px-3 py-2 w-8"></th>
                <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 uppercase">Zone</th>
                <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 uppercase">Type</th>
                <th className="px-3 py-2 text-right text-xs font-semibold text-gray-600 uppercase">Tariffs</th>
                <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600 uppercase">Status</th>
                <th className="px-3 py-2 text-right text-xs font-semibold text-gray-600 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {zones.map((zone) => {
                const isSelected = selectedZoneIds.has(zone.id);
                const isExpanded = expandedZoneId === zone.id;
                const zoneTariffs = Array.isArray(zone.tariffs)
                  ? zone.tariffs
                  : (Array.isArray(zone.zone_tariffs) ? zone.zone_tariffs.map((zt) => ({ ...(zt.tariffs || zt), isDefault: zt.isDefault, zoneTariffId: zt.id })) : []);
                const status = (zone.status || zone.isActive === false ? (zone.status || 'INACTIVE') : 'ACTIVE');
                const isActive = status === 'ACTIVE';
                const attachableTariffs = (tariffs || []).filter(
                  (t) => !zoneTariffs.some((zt) => zt.id === t.id),
                );
                return (
                  <>
                    <tr key={zone.id} className={isSelected ? 'bg-blue-50' : 'hover:bg-gray-50'}>
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => onToggleZoneSelected(zone.id)}
                          className="h-4 w-4 text-blue-600 rounded"
                        />
                      </td>
                      <td className="px-3 py-3">
                        <button
                          onClick={() => setExpandedZoneId(isExpanded ? null : zone.id)}
                          className="text-gray-500 hover:text-gray-800"
                        >
                          {isExpanded
                            ? <ChevronDownIcon className="h-4 w-4" />
                            : <ChevronRightIcon className="h-4 w-4" />}
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <MapPinIcon className="h-4 w-4 text-blue-600" />
                          <div>
                            <div className="font-medium text-gray-900">{zone.zoneName || zone.name}</div>
                            {zone.description && (
                              <div className="text-xs text-gray-500 truncate max-w-xs">{zone.description}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-sm text-gray-700">
                        <span className="px-2 py-0.5 rounded text-xs bg-gray-100 text-gray-700">
                          {(zone.type || zone.zoneType || 'POLYGON')}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right text-sm text-gray-700">
                        {zoneTariffs.length}
                      </td>
                      <td className="px-3 py-3">
                        <button
                          onClick={() => onToggleZoneStatus(zone)}
                          className={`text-xs px-2 py-0.5 rounded font-medium ${
                            isActive ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-600'
                          }`}
                        >
                          {isActive ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => onEditZone(zone)}
                            className="p-1.5 rounded hover:bg-gray-100 text-gray-600"
                            title="Edit zone"
                          >
                            <PencilIcon className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => onDeleteZone(zone)}
                            className="p-1.5 rounded hover:bg-red-50 text-red-600"
                            title="Delete zone"
                          >
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-blue-50/40">
                        <td colSpan={7} className="px-6 py-4">
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <h4 className="font-semibold text-gray-800 flex items-center gap-2">
                                <CurrencyDollarIcon className="h-4 w-4 text-green-600" />
                                Tariffs in {zone.zoneName || zone.name}
                              </h4>
                              <div className="flex items-center gap-2">
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => {
                                    setAttachOpenForZone(attachOpenForZone === zone.id ? null : zone.id);
                                    setAttachSelection(new Set());
                                  }}
                                  disabled={attachableTariffs.length === 0}
                                >
                                  <LinkIcon className="h-4 w-4 mr-1" />
                                  Attach existing
                                </Button>
                                <Button
                                  size="sm"
                                  onClick={() => onCreateTariffForZone(zone)}
                                  className="bg-green-600 hover:bg-green-700 text-white"
                                >
                                  <PlusIcon className="h-4 w-4 mr-1" />
                                  New tariff
                                </Button>
                              </div>
                            </div>

                            {/* Inline attach picker */}
                            {attachOpenForZone === zone.id && (
                              <div className="border border-blue-200 rounded-md bg-white p-3">
                                {attachableTariffs.length === 0 ? (
                                  <div className="text-sm text-gray-500">All your tariffs are already attached to this zone.</div>
                                ) : (
                                  <>
                                    <div className="text-xs text-gray-600 mb-2">
                                      Tick the tariffs to link to this zone.
                                    </div>
                                    <div className="max-h-48 overflow-y-auto divide-y divide-gray-100">
                                      {attachableTariffs.map((t) => (
                                        <label key={t.id} className="flex items-center gap-2 py-2 cursor-pointer">
                                          <input
                                            type="checkbox"
                                            checked={attachSelection.has(t.id)}
                                            onChange={() => toggleAttachTariff(t.id)}
                                            className="h-4 w-4 text-blue-600 rounded"
                                          />
                                          <div className="flex-1">
                                            <div className="text-sm font-medium">{t.name}</div>
                                            <div className="text-xs text-gray-500">
                                              base {fmt(t.baseFare)} · {fmt(t.perKmRate)}/km · {fmt(t.perMinuteRate)}/min
                                            </div>
                                          </div>
                                        </label>
                                      ))}
                                    </div>
                                    <div className="mt-3 flex justify-end gap-2">
                                      <Button variant="secondary" size="sm" onClick={() => setAttachOpenForZone(null)}>
                                        Cancel
                                      </Button>
                                      <Button
                                        size="sm"
                                        onClick={() => submitAttach(zone.id)}
                                        disabled={attachSelection.size === 0}
                                      >
                                        Attach {attachSelection.size > 0 ? attachSelection.size : ''}
                                      </Button>
                                    </div>
                                  </>
                                )}
                              </div>
                            )}

                            {/* Attached tariffs list */}
                            {zoneTariffs.length === 0 ? (
                              <div className="rounded-md border border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-500">
                                No tariffs attached. Drivers in this zone won't get a price.
                              </div>
                            ) : (
                              <div className="rounded-md border border-gray-200 bg-white divide-y divide-gray-100">
                                {zoneTariffs.map((t) => {
                                  const fullTariff = tariffsById.get(t.id) || t;
                                  return (
                                    <div key={t.id} className="px-3 py-2 flex items-center gap-3">
                                      <button
                                        onClick={() => onSetDefaultTariff(zone.id, t.id)}
                                        title={t.isDefault ? 'Default tariff' : 'Set as default'}
                                        className={`p-1 rounded ${t.isDefault ? 'text-amber-500' : 'text-gray-300 hover:text-amber-400'}`}
                                      >
                                        <StarIcon className={`h-4 w-4 ${t.isDefault ? 'fill-current' : ''}`} />
                                      </button>
                                      <div className="flex-1">
                                        <div className="font-medium text-sm">
                                          {fullTariff.name}
                                          {t.isDefault && <span className="ml-2 text-xs uppercase font-bold text-amber-600">Default</span>}
                                          {fullTariff.isActive === false && <span className="ml-2 text-xs uppercase font-bold text-red-500">Inactive</span>}
                                        </div>
                                        <div className="text-xs text-gray-500">
                                          base {fmt(fullTariff.baseFare)} · {fmt(fullTariff.perKmRate)}/km · {fmt(fullTariff.perMinuteRate)}/min · min {fmt(fullTariff.minimumFare)}
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-1">
                                        <button
                                          onClick={() => onToggleTariff(fullTariff)}
                                          className="text-xs px-2 py-1 rounded border border-gray-300 hover:bg-gray-50"
                                        >
                                          {fullTariff.isActive === false ? 'Activate' : 'Deactivate'}
                                        </button>
                                        <button
                                          onClick={() => onEditTariff(fullTariff)}
                                          className="p-1.5 rounded hover:bg-gray-100 text-gray-600"
                                          title="Edit tariff"
                                        >
                                          <PencilIcon className="h-4 w-4" />
                                        </button>
                                        <button
                                          onClick={() => onUnlinkTariff(zone.id, t.id)}
                                          className="p-1.5 rounded hover:bg-red-50 text-red-600"
                                          title="Detach from zone"
                                        >
                                          <TrashIcon className="h-4 w-4" />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
        </>
      )}
    </div>
  );
};

export default ZoneTariffManageView;
