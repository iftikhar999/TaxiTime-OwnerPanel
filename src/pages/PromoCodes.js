import { PencilIcon, PlusIcon, TagIcon, TrashIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { promoCodesAPI } from '../services/api';
import { formatAmount, getCurrencyCode, useCurrency } from '../utils/currency';

/**
 * Owner-side coupon management.
 *
 * Backend stores coupons on companies.promo_codes (existing table). Owner
 * actions are scoped to their own company server-side via req.user.companyId
 * — we don't include companyId in the create body. Listing returns
 * company-owned codes plus any platform-wide (companyId=NULL) codes.
 *
 * Fields exposed (matches the live promo_codes columns):
 *   code, description
 *   discountType: PERCENTAGE | FIXED
 *   discountValue
 *   maxDiscount       (only meaningful for PERCENTAGE)
 *   minOrderAmount    (gate trips below this fare)
 *   currency          (only meaningful for FIXED — defaults to NZD)
 *   maxUses           (total redemptions across all customers)
 *   maxUsesPerUser    (per-customer cap, default 1)
 *   validFrom / validUntil
 *   serviceType       (TAXI | DELIVERY | COURIER | null = any)
 *   isActive
 */

// Match the platform's three first-class services everywhere.
const SERVICE_TYPES = [
    { value: 'TAXI',     label: 'Taxi' },
    { value: 'DELIVERY', label: 'Food' },
    { value: 'COURIER',  label: 'Courier' },
    { value: '',         label: 'Any service' },
];

// Currency stays empty here — getCurrencyCode() resolves it at the
// time we open the create modal so a fresh promo always inherits the
// company's billing currency (was previously hardcoded NZD).
const DEFAULT_DRAFT = {
    code: '',
    description: '',
    discountType: 'PERCENTAGE',
    discountValue: '10',
    maxDiscount: '',
    minOrderAmount: '',
    currency: '',
    maxUses: '',
    maxUsesPerUser: '1',
    validFrom: '',
    validUntil: '',
    serviceType: 'TAXI',
    isActive: true,
};

const formatDate = (iso) => {
    if (!iso) return '—';
    try {
        return new Date(iso).toLocaleDateString();
    } catch {
        return iso;
    }
};

// Always render discount amounts via the global currency formatter
// (utils/currency.js). The promo row's `p.currency` field used to leak
// straight to the UI which meant a NZD-seeded code shown to a QAR
// company looked off — now we always show whatever billing currency
// the panel is set to.
const formatDiscount = (p) => {
    if (p.discountType === 'PERCENTAGE') {
        const cap = p.maxDiscount ? ` (max ${formatAmount(p.maxDiscount)})` : '';
        return `${Number(p.discountValue).toFixed(0)}%${cap}`;
    }
    return `${formatAmount(p.discountValue)} off`;
};

const PromoCodes = () => {
    // Subscribe so the discount + min-order columns reformat the moment
    // the company's billing currency lands.
    useCurrency();
    const [promos, setPromos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');

    const [modalOpen, setModalOpen] = useState(false);
    const [draft, setDraft] = useState(DEFAULT_DRAFT);
    const [editingId, setEditingId] = useState(null);
    const [saving, setSaving] = useState(false);

    const load = async () => {
        try {
            setLoading(true);
            const resp = await promoCodesAPI.list();
            setPromos(Array.isArray(resp.data) ? resp.data : []);
        } catch (err) {
            console.error(err);
            toast.error('Failed to load promo codes');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, []);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return promos.filter(p => {
            if (statusFilter === 'active' && !p.isActive) return false;
            if (statusFilter === 'inactive' && p.isActive) return false;
            if (statusFilter === 'expired') {
                const expired = p.validUntil && new Date(p.validUntil) < new Date();
                if (!expired) return false;
            }
            if (!q) return true;
            return (
                (p.code || '').toLowerCase().includes(q) ||
                (p.description || '').toLowerCase().includes(q)
            );
        });
    }, [promos, search, statusFilter]);

    const openCreate = () => {
        // Inherit the company's currency right when the modal opens so
        // the dropdown / display picks up the live value.
        setDraft({ ...DEFAULT_DRAFT, currency: getCurrencyCode() });
        setEditingId(null);
        setModalOpen(true);
    };

    const openEdit = (p) => {
        setDraft({
            code: p.code || '',
            description: p.description || '',
            discountType: p.discountType || 'PERCENTAGE',
            discountValue: p.discountValue != null ? String(p.discountValue) : '',
            maxDiscount: p.maxDiscount != null ? String(p.maxDiscount) : '',
            minOrderAmount: p.minOrderAmount != null ? String(p.minOrderAmount) : '',
            currency: p.currency || getCurrencyCode(),
            maxUses: p.maxUses != null ? String(p.maxUses) : '',
            maxUsesPerUser: p.maxUsesPerUser != null ? String(p.maxUsesPerUser) : '1',
            validFrom: p.validFrom ? p.validFrom.slice(0, 10) : '',
            validUntil: p.validUntil ? p.validUntil.slice(0, 10) : '',
            serviceType: p.serviceType || 'TAXI',
            isActive: p.isActive !== false,
        });
        setEditingId(p.id);
        setModalOpen(true);
    };

    const handleSubmit = async (e) => {
        e?.preventDefault();
        if (!draft.code.trim() || !draft.discountValue) {
            toast.error('Code and discount value are required');
            return;
        }
        try {
            setSaving(true);
            const payload = {
                code: draft.code.trim().toUpperCase(),
                description: draft.description || null,
                discountType: draft.discountType,
                discountValue: Number(draft.discountValue),
                maxDiscount: draft.maxDiscount ? Number(draft.maxDiscount) : null,
                minOrderAmount: draft.minOrderAmount ? Number(draft.minOrderAmount) : null,
                currency: draft.currency || getCurrencyCode(),
                maxUses: draft.maxUses ? Number(draft.maxUses) : null,
                maxUsesPerUser: draft.maxUsesPerUser ? Number(draft.maxUsesPerUser) : 1,
                validFrom: draft.validFrom || null,
                validUntil: draft.validUntil || null,
                serviceType: draft.serviceType || null,
                isActive: !!draft.isActive,
            };
            if (editingId) {
                await promoCodesAPI.update(editingId, payload);
                toast.success('Promo code updated');
            } else {
                await promoCodesAPI.create(payload);
                toast.success('Promo code created');
            }
            setModalOpen(false);
            await load();
        } catch (err) {
            console.error(err);
            toast.error(err.response?.data?.message || 'Save failed');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (p) => {
        if (!window.confirm(`Delete promo code "${p.code}"? This cannot be undone.`)) return;
        try {
            await promoCodesAPI.remove(p.id);
            toast.success('Promo code deleted');
            await load();
        } catch (err) {
            console.error(err);
            toast.error('Delete failed');
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                        <TagIcon className="h-7 w-7 text-indigo-600" />
                        Promo Codes
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Create discount codes for your company. Customers see active codes when they pick your company at checkout.
                    </p>
                </div>
                <button
                    onClick={openCreate}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition">
                    <PlusIcon className="h-5 w-5" />
                    New code
                </button>
            </div>

            {/* Filters */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 flex gap-3 items-center">
                <input
                    type="text"
                    placeholder="Search by code or description"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
                <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-lg">
                    <option value="all">All</option>
                    <option value="active">Active only</option>
                    <option value="inactive">Inactive only</option>
                    <option value="expired">Expired</option>
                </select>
            </div>

            {/* Table */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                {loading ? (
                    <div className="p-12 text-center text-gray-500">Loading…</div>
                ) : filtered.length === 0 ? (
                    <div className="p-12 text-center">
                        <TagIcon className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                        <p className="text-gray-500">
                            {search || statusFilter !== 'all'
                                ? 'No codes match your filter.'
                                : 'No promo codes yet. Create your first one.'}
                        </p>
                    </div>
                ) : (
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Code</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Discount</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Service</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Used / Limit</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Valid until</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {filtered.map(p => {
                                const expired = p.validUntil && new Date(p.validUntil) < new Date();
                                const exhausted = p.maxUses && Number(p.currentUses || 0) >= Number(p.maxUses);
                                const status = !p.isActive
                                    ? { label: 'Inactive', color: 'bg-gray-200 text-gray-700' }
                                    : expired
                                        ? { label: 'Expired', color: 'bg-amber-100 text-amber-800' }
                                        : exhausted
                                            ? { label: 'Used up', color: 'bg-amber-100 text-amber-800' }
                                            : { label: 'Active', color: 'bg-green-100 text-green-800' };
                                return (
                                    <tr key={p.id} className="hover:bg-gray-50">
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="font-mono text-sm font-bold text-gray-900">{p.code}</div>
                                            {p.description ? <div className="text-xs text-gray-500 mt-0.5">{p.description}</div> : null}
                                            {p.companyId === null ? (
                                                <span className="inline-block mt-1 text-[10px] uppercase tracking-wide bg-purple-100 text-purple-700 px-2 py-0.5 rounded">Platform-wide</span>
                                            ) : null}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                                            {formatDiscount(p)}
                                            {p.minOrderAmount ? <div className="text-xs text-gray-500">min {formatAmount(p.minOrderAmount)}</div> : null}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{p.serviceType || 'Any'}</td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                                            {Number(p.currentUses || 0)} / {p.maxUses || '∞'}
                                            <div className="text-xs text-gray-500">{p.maxUsesPerUser || 1}/user</div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{formatDate(p.validUntil)}</td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${status.color}`}>{status.label}</span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                                            <button
                                                onClick={() => openEdit(p)}
                                                disabled={p.companyId === null}
                                                title={p.companyId === null ? 'Platform-wide code — only super-admin can edit' : 'Edit'}
                                                className="text-indigo-600 hover:text-indigo-900 disabled:text-gray-300 disabled:cursor-not-allowed">
                                                <PencilIcon className="h-5 w-5 inline" />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(p)}
                                                disabled={p.companyId === null}
                                                title={p.companyId === null ? 'Platform-wide code — only super-admin can delete' : 'Delete'}
                                                className="text-red-600 hover:text-red-900 disabled:text-gray-300 disabled:cursor-not-allowed">
                                                <TrashIcon className="h-5 w-5 inline" />
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Create / Edit modal */}
            {modalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-4 rounded-t-lg flex justify-between items-center">
                            <h2 className="text-xl font-bold text-white">
                                {editingId ? 'Edit promo code' : 'New promo code'}
                            </h2>
                            <button onClick={() => setModalOpen(false)} className="text-white hover:text-indigo-100">
                                <XMarkIcon className="h-6 w-6" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 space-y-5">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Code <span className="text-red-500">*</span></label>
                                    <input
                                        type="text"
                                        value={draft.code}
                                        onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase() })}
                                        placeholder="SUMMER25"
                                        disabled={!!editingId}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg uppercase font-mono disabled:bg-gray-100"
                                        required
                                    />
                                    <p className="text-xs text-gray-500 mt-1">Customer types this in. Auto-uppercased.</p>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Service type</label>
                                    <select
                                        value={draft.serviceType}
                                        onChange={(e) => setDraft({ ...draft, serviceType: e.target.value })}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg">
                                        {SERVICE_TYPES.map(s => (
                                            <option key={s.value} value={s.value}>{s.label}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                                <input
                                    type="text"
                                    value={draft.description}
                                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                                    placeholder="Summer sale — 25% off all rides"
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                                />
                            </div>

                            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-3">
                                <div className="text-sm font-medium text-gray-700">Discount</div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs text-gray-600 mb-1">Type</label>
                                        <select
                                            value={draft.discountType}
                                            onChange={(e) => setDraft({ ...draft, discountType: e.target.value })}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg">
                                            <option value="PERCENTAGE">Percentage off</option>
                                            <option value="FIXED">Fixed amount off</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs text-gray-600 mb-1">
                                            {draft.discountType === 'PERCENTAGE' ? 'Percent (%)' : `Amount (${draft.currency})`}
                                            <span className="text-red-500"> *</span>
                                        </label>
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={draft.discountValue}
                                            onChange={(e) => setDraft({ ...draft, discountValue: e.target.value })}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                                            required
                                        />
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    {draft.discountType === 'PERCENTAGE' && (
                                        <div>
                                            <label className="block text-xs text-gray-600 mb-1">Max discount cap ({draft.currency})</label>
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                value={draft.maxDiscount}
                                                onChange={(e) => setDraft({ ...draft, maxDiscount: e.target.value })}
                                                placeholder="optional — caps a % code"
                                                className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                                            />
                                        </div>
                                    )}
                                    <div>
                                        <label className="block text-xs text-gray-600 mb-1">Minimum order ({draft.currency})</label>
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={draft.minOrderAmount}
                                            onChange={(e) => setDraft({ ...draft, minOrderAmount: e.target.value })}
                                            placeholder="optional"
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                                        />
                                    </div>
                                </div>
                                {draft.discountType === 'FIXED' && (
                                    <div>
                                        <label className="block text-xs text-gray-600 mb-1">Currency</label>
                                        <select
                                            value={draft.currency}
                                            onChange={(e) => setDraft({ ...draft, currency: e.target.value })}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg">
                                            <option value="NZD">NZD</option>
                                            <option value="USD">USD</option>
                                            <option value="QAR">QAR</option>
                                            <option value="EUR">EUR</option>
                                            <option value="GBP">GBP</option>
                                            <option value="AUD">AUD</option>
                                        </select>
                                    </div>
                                )}
                            </div>

                            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-3">
                                <div className="text-sm font-medium text-gray-700">Usage limits</div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs text-gray-600 mb-1">Total redemptions</label>
                                        <input
                                            type="number"
                                            min="1"
                                            value={draft.maxUses}
                                            onChange={(e) => setDraft({ ...draft, maxUses: e.target.value })}
                                            placeholder="∞ if blank"
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs text-gray-600 mb-1">Per customer</label>
                                        <input
                                            type="number"
                                            min="1"
                                            value={draft.maxUsesPerUser}
                                            onChange={(e) => setDraft({ ...draft, maxUsesPerUser: e.target.value })}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-3">
                                <div className="text-sm font-medium text-gray-700">Validity</div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs text-gray-600 mb-1">Starts</label>
                                        <input
                                            type="date"
                                            value={draft.validFrom}
                                            onChange={(e) => setDraft({ ...draft, validFrom: e.target.value })}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs text-gray-600 mb-1">Expires</label>
                                        <input
                                            type="date"
                                            value={draft.validUntil}
                                            onChange={(e) => setDraft({ ...draft, validUntil: e.target.value })}
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                                        />
                                    </div>
                                </div>
                            </div>

                            <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={draft.isActive}
                                    onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })}
                                    className="h-4 w-4 text-indigo-600 rounded"
                                />
                                <span className="text-sm text-gray-700">Active — customers can use this code</span>
                            </label>

                            <div className="flex justify-end gap-3 pt-2 border-t">
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    disabled={saving}
                                    className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-100 disabled:opacity-50">
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50">
                                    {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create code'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PromoCodes;
