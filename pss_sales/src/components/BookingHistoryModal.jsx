import React, { useState } from 'react';
import { X, Clock, User, Search, Filter } from 'lucide-react';

const BookingHistoryModal = ({ pnr, history, isOpen, onClose, currentUser }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState('all');

    if (!isOpen) return null;

    const getActionIcon = (type) => {
        const icons = {
            CREATE: '✨',
            PNR_CREATED: '✨',
            ANCILLARY_ADDED: '➕',
            ANCILLARY_REMOVED: '❌',
            REFUND: '💰',
            SPLIT: '🔀',
            EDIT: '✏️',
            STATUS_CHANGE: '🔄',
            TICKET_ISSUED: '🎫',
            PAYMENT_RECEIVED: '💳',
            REMARKS_ADDED: '📝',
            SSR_ADDED: '🎯',
            SSR_REMOVED: '🚫',
            DEFAULT: '📋'
        };
        return icons[type] || icons.DEFAULT;
    };

    const getActionColor = (type) => {
        const colors = {
            CREATE: 'bg-green-50 border-green-200',
            PNR_CREATED: 'bg-green-50 border-green-200',
            ANCILLARY_ADDED: 'bg-blue-50 border-blue-200',
            ANCILLARY_REMOVED: 'bg-red-50 border-red-200',
            REFUND: 'bg-yellow-50 border-yellow-200',
            SPLIT: 'bg-purple-50 border-purple-200',
            EDIT: 'bg-gray-50 border-gray-200',
            STATUS_CHANGE: 'bg-indigo-50 border-indigo-200',
            TICKET_ISSUED: 'bg-green-50 border-green-200',
            PAYMENT_RECEIVED: 'bg-emerald-50 border-emerald-200',
            REMARKS_ADDED: 'bg-blue-50 border-blue-200',
            SSR_ADDED: 'bg-teal-50 border-teal-200',
            SSR_REMOVED: 'bg-orange-50 border-orange-200',
            DEFAULT: 'bg-gray-50 border-gray-200'
        };
        return colors[type] || colors.DEFAULT;
    };

    const filteredHistory = (history || []).filter(item => {
        const matchesSearch = !searchTerm || 
            item.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
            item.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
            item.performedBy.toLowerCase().includes(searchTerm.toLowerCase());
        
        const matchesFilter = filterType === 'all' || item.type === filterType;
        
        return matchesSearch && matchesFilter;
    });

    const actionTypes = [...new Set((history || []).map(h => h.type))];

    const formatDate = (dateStr) => {
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    return (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center overflow-y-auto">
            <div className="bg-white rounded-lg shadow-2xl max-w-4xl w-full my-8 max-h-[90vh] overflow-hidden flex flex-col">
                {/* Header */}
                <div className="bg-gradient-to-r from-[#17a2b8] to-[#138496] p-6 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <Clock className="text-white" size={24} />
                        <div>
                            <h2 className="text-white text-xl font-bold">Booking History</h2>
                            <p className="text-white/80 text-sm">PNR: {pnr}</p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors"
                    >
                        <X size={24} />
                    </button>
                </div>

                {/* Search & Filter */}
                <div className="bg-gray-50 p-4 border-b border-gray-200 space-y-3">
                    <div className="flex gap-3">
                        <div className="flex-1 relative">
                            <Search className="absolute left-3 top-3 text-gray-400" size={18} />
                            <input
                                type="text"
                                placeholder="Search by action, description, or user..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#17a2b8]"
                            />
                        </div>
                        <div className="relative">
                            <Filter size={18} className="absolute left-3 top-3 text-gray-400" />
                            <select
                                value={filterType}
                                onChange={(e) => setFilterType(e.target.value)}
                                className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#17a2b8] bg-white"
                            >
                                <option value="all">All Actions</option>
                                {actionTypes.map(type => (
                                    <option key={type} value={type}>{type}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                    <p className="text-xs text-gray-600">
                        Showing {filteredHistory.length} of {(history || []).length} records
                    </p>
                </div>

                {/* History List */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {filteredHistory.length > 0 ? (
                        filteredHistory.map((item, index) => (
                            <div
                                key={index}
                                className={`p-4 rounded-lg border-l-4 border-l-[#17a2b8] ${getActionColor(item.type)} transition-all hover:shadow-md`}
                            >
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-2">
                                            <span className="text-2xl">{getActionIcon(item.type)}</span>
                                            <div>
                                                <h3 className="font-bold text-gray-800">{item.action}</h3>
                                                <p className="text-xs text-gray-600 mt-1">{item.description}</p>
                                            </div>
                                        </div>

                                        {item.details && (
                                            <div className="ml-8 mt-2 p-2 bg-white/50 rounded text-xs text-gray-700 space-y-1">
                                                {Object.entries(item.details).map(([key, value]) => (
                                                    <div key={key} className="flex justify-between">
                                                        <span className="font-medium capitalize">{key}:</span>
                                                        <span>{String(value)}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    <div className="text-right min-w-[200px]">
                                        <div className="flex items-center gap-1 text-xs text-gray-600 mb-1">
                                            <User size={14} />
                                            <span className="font-medium">{item.performedBy}</span>
                                        </div>
                                        <div className="text-xs text-gray-500">
                                            {formatDate(item.timestamp)}
                                        </div>
                                        {item.role && (
                                            <div className="mt-2 inline-block px-2 py-1 bg-gray-200 text-gray-700 text-[10px] rounded font-semibold">
                                                {item.role}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))
                    ) : (
                        <div className="flex flex-col items-center justify-center py-12 text-gray-500">
                            <Clock size={48} className="mb-3 opacity-50" />
                            <p className="text-sm font-medium">No history records found</p>
                            <p className="text-xs">Try adjusting your search filters</p>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="bg-gray-50 p-4 border-t border-gray-200 flex items-center justify-between">
                    <p className="text-xs text-gray-600">
                        Total events tracked: {(history || []).length}
                    </p>
                    <button
                        onClick={onClose}
                        className="px-6 py-2 bg-[#17a2b8] hover:bg-[#138496] text-white rounded-lg font-semibold text-sm transition-colors"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};

export default BookingHistoryModal;
