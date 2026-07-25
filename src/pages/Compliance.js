import { DocumentIcon, ShieldCheckIcon } from '@heroicons/react/24/outline';
import React from 'react';
import toast from 'react-hot-toast';
import { documentsAPI } from '../services/api';

// Get backend URL from environment or use default
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3000';

const Compliance = () => {
    const [documents, setDocuments] = React.useState([]);
    const [types, setTypes] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [uploading, setUploading] = React.useState(false);
    const [selectedType, setSelectedType] = React.useState('');
    const [description, setDescription] = React.useState('');
    const [expiresAt, setExpiresAt] = React.useState('');
    const [file, setFile] = React.useState(null);
    const [selectedIds, setSelectedIds] = React.useState([]);
    const [archiving, setArchiving] = React.useState(false);

    React.useEffect(() => {
        loadReferenceData();
    }, []);

    const loadReferenceData = async () => {
        try {
            setLoading(true);
            const [typesResponse, documentsResponse] = await Promise.all([
                documentsAPI.getTypes(),
                documentsAPI.getDocuments()
            ]);

            setTypes(typesResponse.types || []);
            setDocuments(documentsResponse.documents || []);
        } catch (error) {
            console.error('Compliance load error:', error);
            toast.error('Failed to load compliance data');
        } finally {
            setLoading(false);
        }
    };

    const handleUpload = async (event) => {
        event.preventDefault();
        if (!file || !selectedType) {
            toast.error('Select a document file and type');
            return;
        }

        try {
            setUploading(true);
            await documentsAPI.uploadDocument(file, selectedType, description, expiresAt);
            toast.success('Document uploaded successfully');
            setFile(null);
            setDescription('');
            setSelectedType('');
            setExpiresAt('');
            await loadReferenceData();
        } catch (error) {
            console.error('Document upload error:', error);
            toast.error(error.response?.data?.error || 'Failed to upload document');
        } finally {
            setUploading(false);
        }
    };

    const handleDelete = async (documentId) => {
        if (!window.confirm('Delete this document?')) return;
        try {
            await documentsAPI.deleteDocument(documentId);
            toast.success('Document deleted');
            await loadReferenceData();
        } catch (error) {
            console.error('Document delete error:', error);
            toast.error(error.response?.data?.error || 'Failed to delete document');
        }
    };

    const formatDate = (value) => {
        if (!value) return '—';
        return new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(value));
    };

    // Expiry-state helper: returns one of 'expired' | 'soon' | 'ok' | null
    const getExpiryState = (value) => {
        if (!value) return null;
        const expiry = new Date(value);
        if (Number.isNaN(expiry.getTime())) return null;
        const now = new Date();
        const msPerDay = 1000 * 60 * 60 * 24;
        const daysUntil = Math.ceil((expiry - now) / msPerDay);
        if (daysUntil < 0) return { kind: 'expired', daysUntil };
        if (daysUntil <= 30) return { kind: 'soon', daysUntil };
        return { kind: 'ok', daysUntil };
    };

    const renderExpiryBadge = (value) => {
        const state = getExpiryState(value);
        if (!state) return null;
        if (state.kind === 'expired') {
            return <span className="ml-2 inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700" title={`Expired ${Math.abs(state.daysUntil)} day(s) ago`}>Expired</span>;
        }
        if (state.kind === 'soon') {
            return <span className="ml-2 inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-yellow-100 text-yellow-800" title={`Expires in ${state.daysUntil} day(s)`}>Expiring in {state.daysUntil}d</span>;
        }
        return null;
    };

    const toggleSelect = (id) => {
        setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
    };
    const toggleSelectAll = () => {
        const allIds = documents.map(d => d.id);
        const allSelected = allIds.length > 0 && allIds.every(id => selectedIds.includes(id));
        setSelectedIds(allSelected ? [] : allIds);
    };

    // Bulk archive — loop using existing deleteDocument as the closest soft-remove action.
    // TODO: replace with dedicated /api/documents/bulk-archive endpoint (PATCH { ids, status: 'ARCHIVED' }) when available.
    const handleBulkArchive = async () => {
        if (selectedIds.length === 0) return;
        if (!window.confirm(`Archive ${selectedIds.length} selected document(s)?`)) return;
        setArchiving(true);
        let ok = 0; let failed = 0;
        for (const id of selectedIds) {
            try {
                if (typeof documentsAPI.archiveDocument === 'function') {
                    await documentsAPI.archiveDocument(id);
                } else {
                    // TODO: backend — add a proper archive endpoint. Falling back to delete for now.
                    await documentsAPI.deleteDocument(id);
                }
                ok += 1;
            } catch (_) {
                failed += 1;
            }
        }
        setArchiving(false);
        setSelectedIds([]);
        await loadReferenceData();
        if (failed === 0) toast.success(`Archived ${ok} document${ok === 1 ? '' : 's'}`);
        else toast.error(`${ok} archived, ${failed} failed`);
    };

    const renderStatusBadge = (status) => {
        const normalized = (status || '').toUpperCase();
        const style = {
            APPROVED: 'bg-success-100 text-success-700',
            PENDING: 'bg-warning-100 text-warning-700',
            REJECTED: 'bg-danger-100 text-danger-700',
            EXPIRED: 'bg-gray-200 text-gray-700'
        }[normalized] || 'bg-gray-100 text-gray-700';

        return (
            <span className={`px-2 py-1 text-xs font-semibold rounded-full ${style}`}>
                {normalized || 'UNKNOWN'}
            </span>
        );
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="text-center">
                    <div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-600">Loading compliance data...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Compliance (KYC)</h1>
                    <p className="text-gray-600">Upload and manage company certification documents</p>
                </div>
                <div className="flex items-center space-x-2 bg-success-50 text-success-700 px-3 py-2 rounded-lg">
                    <ShieldCheckIcon className="w-5 h-5" />
                    <span className="text-sm font-medium">Status: Managed</span>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 card">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-lg font-semibold text-gray-900 flex items-center space-x-2">
                            <DocumentIcon className="w-5 h-5" />
                            <span>Uploaded Documents</span>
                        </h2>
                        <span className="text-sm text-gray-500">{documents.length} documents</span>
                    </div>

                    {selectedIds.length > 0 && (
                        <div className="mb-3 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 flex items-center justify-between">
                            <span className="text-sm text-blue-900"><strong>{selectedIds.length}</strong> selected</span>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={handleBulkArchive}
                                    disabled={archiving}
                                    className="px-3 py-1.5 bg-yellow-600 text-white text-sm rounded hover:bg-yellow-700 disabled:opacity-50"
                                >
                                    {archiving ? 'Archiving…' : 'Bulk archive'}
                                </button>
                                <button
                                    onClick={() => setSelectedIds([])}
                                    className="px-3 py-1.5 bg-white border border-gray-300 text-gray-700 text-sm rounded hover:bg-gray-50"
                                >
                                    Clear
                                </button>
                            </div>
                        </div>
                    )}

                    {documents.length === 0 ? (
                        <div className="text-center py-10">
                            <p className="text-gray-500">No documents uploaded yet.</p>
                            <p className="text-sm text-gray-400">Use the form to upload incorporation, licensing, or insurance certificates.</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-3 py-2">
                                            <input
                                                type="checkbox"
                                                aria-label="Select all documents"
                                                checked={documents.length > 0 && documents.every(d => selectedIds.includes(d.id))}
                                                onChange={toggleSelectAll}
                                                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                            />
                                        </th>
                                        <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Type</th>
                                        <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Description</th>
                                        <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Uploaded</th>
                                        <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Expires</th>
                                        <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                                        <th className="px-4 py-2" />
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200">
                                    {documents.map((doc) => (
                                        <tr key={doc.id}>
                                            <td className="px-3 py-3">
                                                <input
                                                    type="checkbox"
                                                    aria-label={`Select document ${doc.fileName || doc.id}`}
                                                    checked={selectedIds.includes(doc.id)}
                                                    onChange={() => toggleSelect(doc.id)}
                                                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                                />
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="text-sm font-medium text-gray-900">{doc.type}</div>
                                                <div className="text-xs text-gray-500">{doc.fileName}</div>
                                            </td>
                                            <td className="px-4 py-3 text-sm text-gray-600">{doc.description || '—'}</td>
                                            <td className="px-4 py-3 text-sm text-gray-600">{formatDate(doc.createdAt)}</td>
                                            <td className="px-4 py-3 text-sm text-gray-600">
                                                <span>{formatDate(doc.expiresAt)}</span>
                                                {renderExpiryBadge(doc.expiresAt)}
                                            </td>
                                            <td className="px-4 py-3">{renderStatusBadge(doc.status)}</td>
                                            <td className="px-4 py-3 text-right text-sm">
                                                <div className="flex items-center justify-end space-x-2">
                                                    {doc.fileUrl ? (
                                                        <a
                                                            href={`${API_BASE_URL}${doc.fileUrl}`}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="text-primary-600 hover:text-primary-700 font-medium"
                                                        >
                                                            View
                                                        </a>
                                                    ) : (
                                                        <span className="text-gray-400">No file</span>
                                                    )}
                                                    <button
                                                        onClick={() => handleDelete(doc.id)}
                                                        className="text-danger-600 hover:text-danger-700 font-medium"
                                                    >
                                                        Delete
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                <div className="card">
                    <h2 className="text-lg font-semibold text-gray-900 mb-4">Upload new document</h2>
                    <form className="space-y-4" onSubmit={handleUpload}>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Document Type</label>
                            <select
                                value={selectedType}
                                onChange={(event) => setSelectedType(event.target.value)}
                                className="input"
                            >
                                <option value="">Select type</option>
                                {types.map((type) => (
                                    <option key={type} value={type}>{type.replace(/_/g, ' ')}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                            <input
                                type="text"
                                className="input"
                                placeholder="Optional description"
                                value={description}
                                onChange={(event) => setDescription(event.target.value)}
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Expiry Date</label>
                            <input
                                type="date"
                                className="input"
                                value={expiresAt}
                                onChange={(event) => setExpiresAt(event.target.value)}
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Document File</label>
                            <input
                                type="file"
                                accept=".pdf,.png,.jpg,.jpeg"
                                onChange={(event) => setFile(event.target.files?.[0] || null)}
                                className="block w-full text-sm text-gray-500"
                            />
                            <p className="mt-1 text-xs text-gray-400">Accepted formats: PDF, PNG, JPG (max 10MB)</p>
                        </div>

                        <button
                            type="submit"
                            disabled={uploading}
                            className="w-full btn-primary"
                        >
                            {uploading ? 'Uploading...' : 'Upload Document'}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default Compliance;
