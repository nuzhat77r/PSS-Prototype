import React, { useState, useEffect } from 'react';
import { X, Ticket, Users, Calendar, Clock, Plane, User, Info, Hash } from 'lucide-react';
import { getPnrs } from '../services/api';

const BookingHistoryModal = ({ isOpen, onClose, customerId, customerName, onViewPNR }) => {
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (isOpen && customerId) {
            const fetchHistory = async () => {
                try {
                    setLoading(true);
                    const allPnrs = await getPnrs();
                    // Filter PNRs matching this customer ID within the customer object
                    const historicalData = allPnrs.filter(pnr => 
                        pnr.customer && (
                            (pnr.customer.customerId || '').toString() === customerId.toString() ||
                            (pnr.customer.id || '').toString() === customerId.toString()
                        )
                    );
                    setBookings(historicalData);
                } catch (err) {
                    console.error('Failed to fetch booking history:', err);
                } finally {
                    setLoading(false);
                }
            };
            fetchHistory();
        }
    }, [isOpen, customerId]);

    const handlePnrClick = (booking) => {
        if (onViewPNR) {
            onViewPNR(booking);
            onClose();
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-hidden">
            {/* Backdrop */}
            <div 
                className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity animate-in fade-in duration-300"
                onClick={onClose}
            ></div>

            {/* Modal Content */}
            <div className="relative bg-white w-full max-w-[1400px] rounded-[24px] shadow-2xl flex flex-col max-h-[90vh] animate-in zoom-in-95 slide-in-from-bottom-8 duration-300 overflow-hidden">
                {/* Header */}
                <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-white sticky top-0 z-10">
                    <div>
                        <div className="flex items-center gap-3 mb-1">
                            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                                <Ticket size={20} />
                            </div>
                            <h2 className="text-xl font-black text-slate-900 tracking-tight">Booking History</h2>
                        </div>
                        <p className="text-sm text-slate-500 font-medium">Viewing all flight records associated with <span className="text-blue-600 font-bold">#{customerId} ({customerName})</span></p>
                    </div>
                    <button 
                        onClick={onClose}
                        className="p-2 hover:bg-slate-100 rounded-full text-slate-400 transition-all hover:rotate-90"
                    >
                        <X size={24} />
                    </button>
                </div>

                {/* Table Area */}
                <div className="flex-1 overflow-x-auto p-8">
                    <table className="w-full text-left border-separate border-spacing-y-2">
                        <thead>
                            <tr className="text-[11px] font-black text-slate-400 uppercase tracking-widest px-4">
                                <th className="pb-3 px-4">PNR Code</th>
                                <th className="pb-3 px-4">Passengers</th>
                                <th className="pb-3 px-4 text-center">Customer Name</th>
                                <th className="pb-3 px-4 text-center">Status</th>
                                <th className="pb-3 px-4">Time Limit (LT)</th>
                                <th className="pb-3 px-4">Creation Date</th>
                                <th className="pb-3 px-4">Flight Details</th>
                                <th className="pb-3 px-4 text-center">RBD</th>
                                <th className="pb-3 px-4 text-right">Modifier</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={9} className="py-20 text-center">
                                        <div className="flex flex-col items-center gap-3">
                                            <div className="size-8 border-4 border-blue-100 border-t-blue-600 rounded-full animate-spin"></div>
                                            <span className="text-sm font-bold text-slate-400 tracking-tighter uppercase">Synchronizing Records...</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : bookings.length === 0 ? (
                                <tr>
                                    <td colSpan={9} className="py-20 text-center">
                                        <div className="flex flex-col items-center gap-4 opacity-30">
                                            <div className="p-4 bg-slate-100 rounded-full text-slate-600">
                                                <Info size={40} />
                                            </div>
                                            <p className="text-lg font-bold text-slate-500">No historical records found for this ID.</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : bookings.map((booking, idx) => (
                                <tr key={idx} className="group hover:scale-[1.005] transition-all duration-200">
                                    <td className="bg-slate-50 py-4 px-4 rounded-l-xl border-y border-l border-slate-100 group-hover:bg-blue-50 group-hover:border-blue-100">
                                        <button 
                                            onClick={() => handlePnrClick(booking)}
                                            className="flex items-center gap-2 hover:scale-110 transition-transform active:scale-95"
                                        >
                                            <Hash size={14} className="text-slate-300" />
                                            <span className="font-mono font-black text-blue-600 text-sm tracking-widest border-b-2 border-transparent hover:border-blue-600 pb-0.5">{booking.pnr || 'N/A'}</span>
                                        </button>
                                    </td>
                                    <td className="bg-slate-50 py-4 px-4 border-y border-slate-100 group-hover:bg-blue-50 group-hover:border-blue-100">
                                        <div className="flex flex-col gap-1">
                                            {(booking.passengers || []).length > 0 ? (
                                                booking.passengers.map((p, pidx) => (
                                                    <div key={pidx} className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                                                        <User size={10} className="text-slate-400" />
                                                        {p.title} {p.firstName} {p.lastName}
                                                    </div>
                                                ))
                                            ) : (
                                                <span className="text-xs text-slate-400 italic">No passengers</span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="bg-slate-50 py-4 px-4 border-y border-slate-100 group-hover:bg-blue-50 group-hover:border-blue-100 text-center">
                                        <span className="text-xs font-bold text-slate-600">{customerName}</span>
                                    </td>
                                    <td className="bg-slate-50 py-4 px-4 border-y border-slate-100 group-hover:bg-blue-50 group-hover:border-blue-100 text-center">
                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black border tracking-tighter ${
                                            booking.status === 'CONFIRMED' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
                                            booking.status === 'CANCELLED' ? 'bg-red-50 text-red-600 border-red-100' :
                                            booking.status === 'TICKETED' ? 'bg-blue-50 text-blue-700 border-blue-100' :
                                            'bg-amber-50 text-amber-700 border-amber-100'
                                        }`}>
                                            {booking.status || 'PENDING'}
                                        </span>
                                    </td>
                                    <td className="bg-slate-50 py-4 px-4 border-y border-slate-100 group-hover:bg-blue-50 group-hover:border-blue-100">
                                        <div className="flex flex-col">
                                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                                                <Calendar size={10} className="text-emerald-500" />
                                                24/10/2018
                                            </div>
                                            <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-bold mt-1">
                                                <Clock size={10} />
                                                08:30:00
                                            </div>
                                        </div>
                                    </td>
                                    <td className="bg-slate-50 py-4 px-4 border-y border-slate-100 group-hover:bg-blue-50 group-hover:border-blue-100">
                                        <span className="text-xs font-bold text-slate-500 italic">20/10/2018</span>
                                    </td>
                                    <td className="bg-slate-50 py-4 px-4 border-y border-slate-100 group-hover:bg-blue-50 group-hover:border-blue-100">
                                        <div className="flex items-start gap-2">
                                            <Plane size={14} className="text-blue-500 mt-0.5" />
                                            <div>
                                                <div className="text-xs font-black text-slate-800 tracking-tighter">BS 122</div>
                                                <div className="text-[10px] text-slate-400 font-bold">24/10/2018 08:40:00</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="bg-slate-50 py-4 px-4 border-y border-slate-100 group-hover:bg-blue-50 group-hover:border-blue-100 text-center">
                                        <span className="inline-block px-2 py-1 bg-white border border-slate-200 rounded text-[10px] font-black text-slate-600">Y</span>
                                    </td>
                                    <td className="bg-slate-50 py-4 px-4 rounded-r-xl border-y border-r border-slate-100 group-hover:bg-blue-50 group-hover:border-blue-100 text-right">
                                        <div className="flex flex-col items-end">
                                            <span className="text-xs font-bold text-blue-600">ADMIN / MAIN</span>
                                            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-tighter">Last Modifier</span>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Footer */}
                <div className="px-8 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                        <Info size={12} />
                        Values for limit, creation date, and RBD are hardcoded as per system simulation.
                    </div>
                    <button 
                        onClick={onClose}
                        className="bg-slate-900 text-white px-6 py-2 rounded-lg text-xs font-bold hover:bg-black transition-all active:scale-95 shadow-sm"
                    >
                        Close History
                    </button>
                </div>
            </div>
        </div>
    );
};

export default BookingHistoryModal;
