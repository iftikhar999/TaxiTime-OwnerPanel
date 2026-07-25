import React from 'react';
import { ExclamationTriangleIcon, CheckCircleIcon, XCircleIcon, InformationCircleIcon } from '@heroicons/react/24/outline';

// Loading Spinner Component
export const LoadingSpinner = ({ size = 'medium', className = '' }) => {
    const sizeClasses = {
        small: 'h-4 w-4',
        medium: 'h-8 w-8',
        large: 'h-12 w-12'
    };

    return (
        <div className={`animate-spin rounded-full border-4 border-primary-200 border-t-primary-600 ${sizeClasses[size]} ${className}`} />
    );
};

// Form Input Component
export const FormInput = ({
    label,
    error,
    required = false,
    className = '',
    inputClassName = '',
    ...props
}) => {
    return (
        <div className={`space-y-1 ${className}`}>
            {label && (
                <label className="block text-sm font-medium text-gray-700">
                    {label}
                    {required && <span className="text-danger-500 ml-1">*</span>}
                </label>
            )}
            <input
                className={`
          block w-full px-3 py-2 border rounded-lg shadow-sm
          focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500
          disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed
          ${error ? 'border-danger-300 text-danger-900 focus:ring-danger-500 focus:border-danger-500' : 'border-gray-300'}
          ${inputClassName}
        `}
                {...props}
            />
            {error && (
                <p className="text-sm text-danger-600 flex items-center gap-1">
                    <ExclamationTriangleIcon className="h-4 w-4" />
                    {error}
                </p>
            )}
        </div>
    );
};

// Form Select Component
export const FormSelect = ({
    label,
    error,
    required = false,
    className = '',
    selectClassName = '',
    children,
    ...props
}) => {
    return (
        <div className={`space-y-1 ${className}`}>
            {label && (
                <label className="block text-sm font-medium text-gray-700">
                    {label}
                    {required && <span className="text-danger-500 ml-1">*</span>}
                </label>
            )}
            <select
                className={`
          block w-full px-3 py-2 border rounded-lg shadow-sm
          focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500
          disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed
          ${error ? 'border-danger-300 text-danger-900 focus:ring-danger-500 focus:border-danger-500' : 'border-gray-300'}
          ${selectClassName}
        `}
                {...props}
            >
                {children}
            </select>
            {error && (
                <p className="text-sm text-danger-600 flex items-center gap-1">
                    <ExclamationTriangleIcon className="h-4 w-4" />
                    {error}
                </p>
            )}
        </div>
    );
};

// Form Textarea Component
export const FormTextarea = ({
    label,
    error,
    required = false,
    className = '',
    textareaClassName = '',
    ...props
}) => {
    return (
        <div className={`space-y-1 ${className}`}>
            {label && (
                <label className="block text-sm font-medium text-gray-700">
                    {label}
                    {required && <span className="text-danger-500 ml-1">*</span>}
                </label>
            )}
            <textarea
                className={`
          block w-full px-3 py-2 border rounded-lg shadow-sm
          focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500
          disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed
          resize-vertical
          ${error ? 'border-danger-300 text-danger-900 focus:ring-danger-500 focus:border-danger-500' : 'border-gray-300'}
          ${textareaClassName}
        `}
                {...props}
            />
            {error && (
                <p className="text-sm text-danger-600 flex items-center gap-1">
                    <ExclamationTriangleIcon className="h-4 w-4" />
                    {error}
                </p>
            )}
        </div>
    );
};

// Button Component
export const Button = ({
    children,
    variant = 'primary',
    size = 'medium',
    loading = false,
    disabled = false,
    className = '',
    ...props
}) => {
    const variants = {
        primary: 'bg-primary-600 hover:bg-primary-700 focus:ring-primary-500 text-white',
        secondary: 'bg-gray-200 hover:bg-gray-300 focus:ring-gray-500 text-gray-800',
        success: 'bg-success-600 hover:bg-success-700 focus:ring-success-500 text-white',
        warning: 'bg-warning-600 hover:bg-warning-700 focus:ring-warning-500 text-white',
        danger: 'bg-danger-600 hover:bg-danger-700 focus:ring-danger-500 text-white',
        outline: 'border-2 border-primary-600 hover:bg-primary-50 focus:ring-primary-500 text-primary-600'
    };

    const sizes = {
        small: 'px-3 py-1.5 text-sm',
        medium: 'px-4 py-2 text-sm',
        large: 'px-6 py-3 text-base'
    };

    return (
        <button
            className={`
        inline-flex items-center justify-center gap-2 font-medium rounded-lg
        focus:outline-none focus:ring-2 focus:ring-offset-2
        disabled:opacity-50 disabled:cursor-not-allowed
        transition-colors duration-200
        ${variants[variant]}
        ${sizes[size]}
        ${className}
      `}
            disabled={disabled || loading}
            {...props}
        >
            {loading && <LoadingSpinner size="small" />}
            {children}
        </button>
    );
};

// Card Component
export const Card = ({ children, className = '', ...props }) => {
    return (
        <div
            className={`bg-white rounded-lg shadow-sm border border-gray-200 p-6 ${className}`}
            {...props}
        >
            {children}
        </div>
    );
};

// Status Badge Component
export const StatusBadge = ({ status, className = '' }) => {
    const statusConfig = {
        active: {
            bg: 'bg-success-100',
            text: 'text-success-800',
            icon: CheckCircleIcon,
            label: 'Active'
        },
        inactive: {
            bg: 'bg-gray-100',
            text: 'text-gray-800',
            icon: XCircleIcon,
            label: 'Inactive'
        },
        assigned: {
            bg: 'bg-success-100',
            text: 'text-success-800',
            icon: CheckCircleIcon,
            label: 'Assigned'
        },
        unassigned: {
            bg: 'bg-gray-100',
            text: 'text-gray-700',
            icon: XCircleIcon,
            label: 'Unassigned'
        },
        pending: {
            bg: 'bg-warning-100',
            text: 'text-warning-800',
            icon: ExclamationTriangleIcon,
            label: 'Pending'
        },
        approved: {
            bg: 'bg-success-100',
            text: 'text-success-800',
            icon: CheckCircleIcon,
            label: 'Approved'
        },
        rejected: {
            bg: 'bg-danger-100',
            text: 'text-danger-800',
            icon: XCircleIcon,
            label: 'Rejected'
        },
        available: {
            bg: 'bg-success-100',
            text: 'text-success-800',
            icon: CheckCircleIcon,
            label: 'Available'
        },
        busy: {
            bg: 'bg-warning-100',
            text: 'text-warning-800',
            icon: ExclamationTriangleIcon,
            label: 'Busy'
        },
        maintenance: {
            bg: 'bg-danger-100',
            text: 'text-danger-800',
            icon: XCircleIcon,
            label: 'Maintenance'
        },
        online: {
            bg: 'bg-success-100',
            text: 'text-success-800',
            icon: CheckCircleIcon,
            label: 'Online'
        },
        offline: {
            bg: 'bg-gray-100',
            text: 'text-gray-800',
            icon: XCircleIcon,
            label: 'Offline'
        }
    };

    const config = statusConfig[status?.toLowerCase()] || statusConfig.inactive;
    const Icon = config.icon;

    return (
        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${config.bg} ${config.text} ${className}`}>
            <Icon className="h-3 w-3" />
            {config.label}
        </span>
    );
};

// Alert Component
export const Alert = ({ type = 'info', title, children, className = '' }) => {
    const alertConfig = {
        info: {
            bg: 'bg-blue-50',
            border: 'border-blue-200',
            text: 'text-blue-800',
            icon: InformationCircleIcon,
            iconColor: 'text-blue-600'
        },
        success: {
            bg: 'bg-success-50',
            border: 'border-success-200',
            text: 'text-success-800',
            icon: CheckCircleIcon,
            iconColor: 'text-success-600'
        },
        warning: {
            bg: 'bg-warning-50',
            border: 'border-warning-200',
            text: 'text-warning-800',
            icon: ExclamationTriangleIcon,
            iconColor: 'text-warning-600'
        },
        danger: {
            bg: 'bg-danger-50',
            border: 'border-danger-200',
            text: 'text-danger-800',
            icon: XCircleIcon,
            iconColor: 'text-danger-600'
        }
    };

    const config = alertConfig[type];
    const Icon = config.icon;

    return (
        <div className={`rounded-lg border p-4 ${config.bg} ${config.border} ${className}`}>
            <div className="flex">
                <div className="flex-shrink-0">
                    <Icon className={`h-5 w-5 ${config.iconColor}`} />
                </div>
                <div className="ml-3">
                    {title && (
                        <h3 className={`text-sm font-medium ${config.text}`}>
                            {title}
                        </h3>
                    )}
                    <div className={`${title ? 'mt-2' : ''} text-sm ${config.text}`}>
                        {children}
                    </div>
                </div>
            </div>
        </div>
    );
};

// Modal Component — gradient hero header + close button. Pass `subtitle`
// for a one-line caption, `tone` to switch the gradient (default blue).
export const Modal = ({ isOpen, onClose, title, subtitle, children, size = 'medium', tone = 'blue', className = '' }) => {
    const sizes = {
        small: 'max-w-md',
        medium: 'max-w-lg',
        large: 'max-w-2xl',
        xlarge: 'max-w-4xl'
    };
    const tones = {
        blue:    'from-blue-600 to-indigo-600',
        emerald: 'from-emerald-600 to-teal-600',
        amber:   'from-amber-500 to-orange-500',
        rose:    'from-rose-500 to-orange-500',
        slate:   'from-slate-600 to-slate-800',
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 overflow-y-auto">
            <div className="flex min-h-screen items-center justify-center p-4">
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
                <div className={`relative bg-white rounded-2xl shadow-2xl w-full ${sizes[size]} max-h-[92vh] overflow-hidden flex flex-col ${className}`}>
                    {title && (
                        <div className={`px-6 py-4 bg-gradient-to-r ${tones[tone] || tones.blue} text-white flex items-center gap-3 flex-shrink-0`}>
                            <div className="flex-1 min-w-0">
                                <h3 className="text-lg font-bold truncate">{title}</h3>
                                {subtitle && <p className="text-xs text-white/85 truncate">{subtitle}</p>}
                            </div>
                            <button type="button" onClick={onClose}
                                aria-label="Close"
                                className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center text-white text-xl leading-none">
                                ×
                            </button>
                        </div>
                    )}
                    <div className="p-6 overflow-y-auto">
                        {children}
                    </div>
                </div>
            </div>
        </div>
    );
};

// Table Component
export const Table = ({ children, className = '' }) => {
    return (
        <div className={`overflow-hidden shadow ring-1 ring-black ring-opacity-5 rounded-lg ${className}`}>
            <table className="min-w-full divide-y divide-gray-300">
                {children}
            </table>
        </div>
    );
};

export const TableHeader = ({ children }) => {
    return (
        <thead className="bg-gray-50">
            <tr>{children}</tr>
        </thead>
    );
};

export const TableBody = ({ children }) => {
    return (
        <tbody className="divide-y divide-gray-200 bg-white">
            {children}
        </tbody>
    );
};

export const TableRow = ({ children, className = '' }) => {
    return (
        <tr className={`hover:bg-gray-50 ${className}`}>
            {children}
        </tr>
    );
};

export const TableHead = ({ children, className = '' }) => {
    return (
        <th className={`px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider ${className}`}>
            {children}
        </th>
    );
};

export const TableCell = ({ children, className = '' }) => {
    return (
        <td className={`px-6 py-4 whitespace-nowrap text-sm text-gray-900 ${className}`}>
            {children}
        </td>
    );
};

// Pagination Component
export const Pagination = ({
    currentPage,
    totalPages,
    onPageChange,
    itemsPerPage,
    totalItems,
    className = ''
}) => {
    const startItem = (currentPage - 1) * itemsPerPage + 1;
    const endItem = Math.min(currentPage * itemsPerPage, totalItems);

    return (
        <div className={`flex items-center justify-between border-t border-gray-200 bg-white px-4 py-3 sm:px-6 ${className}`}>
            <div className="flex flex-1 justify-between sm:hidden">
                <Button
                    variant="outline"
                    onClick={() => onPageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                >
                    Previous
                </Button>
                <Button
                    variant="outline"
                    onClick={() => onPageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                >
                    Next
                </Button>
            </div>
            <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                <div>
                    <p className="text-sm text-gray-700">
                        Showing <span className="font-medium">{startItem}</span> to{' '}
                        <span className="font-medium">{endItem}</span> of{' '}
                        <span className="font-medium">{totalItems}</span> results
                    </p>
                </div>
                <div>
                    <nav className="isolate inline-flex -space-x-px rounded-md shadow-sm" aria-label="Pagination">
                        <button
                            onClick={() => onPageChange(currentPage - 1)}
                            disabled={currentPage === 1}
                            className="relative inline-flex items-center rounded-l-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Previous
                        </button>
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                            <button
                                key={page}
                                onClick={() => onPageChange(page)}
                                className={`relative inline-flex items-center px-4 py-2 text-sm font-semibold ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 ${page === currentPage
                                        ? 'z-10 bg-primary-600 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600'
                                        : 'text-gray-900'
                                    }`}
                            >
                                {page}
                            </button>
                        ))}
                        <button
                            onClick={() => onPageChange(currentPage + 1)}
                            disabled={currentPage === totalPages}
                            className="relative inline-flex items-center rounded-r-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Next
                        </button>
                    </nav>
                </div>
            </div>
        </div>
    );
};