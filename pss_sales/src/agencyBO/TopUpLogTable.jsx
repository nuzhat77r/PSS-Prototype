import React, { useState } from 'react';
import { useTopUp } from '../contexts/TopUpContext';
import { 
    ChevronLeft, 
    ChevronRight, 
    MoreHorizontal,
    Eye,
    Settings,
    ArrowUpDown,
    X,
    Wallet,
    Volume2,
    Check,
    Paperclip,
    XCircle,
    Hash,
    Search,
    Filter
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const TopUpLogTable = ({ data, variant = 'full', customTitle, customSubtitle }) => {
    const navigate = useNavigate();
    const { handleUpdateTopUpStatus } = useTopUp();
    
    // Modal State
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedRequest, setSelectedRequest] = useState(null);

    const handleOpenModal = (req) => {
        setSelectedRequest(req);
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setSelectedRequest(null);
    };

    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    const totalPages = Math.ceil(data.length / itemsPerPage);
    
    // Dashboard variant shows everything provided (usually limited upstream), full variant paginates
    const displayData = variant === 'dashboard' ? data : data.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

    // Reset page if data changes dramatically
    React.useEffect(() => {
        setCurrentPage(1);
    }, [data.length]);

    const getStatusStyle = (status) => {
        switch (status) {
            case 'Approved': return 'bg-emerald-50 text-emerald-700 border-emerald-100';
            case 'Rejected': return 'bg-rose-50 text-rose-700 border-rose-100';
            case 'Requested': return 'bg-amber-50 text-amber-700 border-amber-100';
            default: return 'bg-slate-50 text-slate-700 border-slate-100';
        }
    };

    return (
        <div className="bg-white rounded-xl shadow-[0_40px_100px_rgba(0,0,0,0.03)] border border-slate-100 overflow-hidden relative">
            
            {/* Header Section */}
            {variant === 'full' ? (
                <div className="p-8 pb-4 border-b border-slate-50 flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div>
                        <h2 className="text-xl font-bold text-slate-800 flex items-center gap-3">
                            {customTitle || 'Detailed Top Up Log'}
                            <span className="px-3 py-1 bg-slate-100 text-slate-400 text-[10px] rounded-full font-bold uppercase tracking-widest">{data.length} Entries Found</span>
                        </h2>
                    </div>
                    <div className="flex items-center gap-2">
                        <button className="w-10 h-10 flex items-center justify-center bg-slate-50 text-slate-400 rounded-lg hover:bg-blue-50 hover:text-blue-600 transition-all cursor-pointer">
                            <ArrowUpDown size={18} />
                        </button>
                        <button className="w-10 h-10 flex items-center justify-center bg-slate-50 text-slate-400 rounded-lg hover:bg-blue-50 hover:text-blue-600 transition-all cursor-pointer">
                            <MoreHorizontal size={18} />
                        </button>
                    </div>
                </div>
            ) : (
                <div className="p-6 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-lg font-semibold text-gray-900">{customTitle || 'Recent Top-up Requests'}</h2>
                        <p className="text-xs text-gray-400 mt-0.5">{customSubtitle || 'Manage incoming deposit requests from agencies'}</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                            <input 
                                type="text" 
                                placeholder="Search..." 
                                className="pl-9 pr-4 py-2 text-sm bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-blue-500 w-full sm:w-48 transition-all outline-none"
                            />
                        </div>
                        <button className="p-2 bg-gray-50 text-gray-500 hover:bg-gray-100 rounded-xl transition-colors">
                            <Filter size={18} />
                        </button>
                    </div>
                </div>
            )}

            <div className="overflow-x-auto scrollbar-hide">
                <table className="w-full text-left border-collapse min-w-[1200px]">
                    <thead className="bg-[#FBFCFE] text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100">
                        <tr>
                            <th className="px-3 py-4 w-10 text-center font-semibold text-gray-500 uppercase tracking-wider text-[9px]">Sl</th>
                            <th className="px-3 py-4 w-[15%] text-left font-semibold text-gray-500 uppercase tracking-wider text-[9px]">Agent</th>
                            <th className="px-3 py-4 w-[13%] text-left font-semibold text-gray-500 uppercase tracking-wider text-[9px]">TNX Details</th>
                            <th className="px-3 py-4 w-[21%] text-left font-semibold text-gray-500 uppercase tracking-wider text-[9px]">Deposit Ref</th>
                            <th className="px-3 py-4 w-[9%] text-center font-semibold text-gray-500 uppercase tracking-wider text-[9px]">Status</th>
                            <th className="px-3 py-4 w-[8%] text-right font-semibold text-gray-500 uppercase tracking-wider text-[9px]">Req. Amt</th>
                            <th className="px-3 py-4 w-[7%] text-right font-semibold text-gray-500 uppercase tracking-wider text-[9px]">Charge</th>
                            <th className="px-3 py-4 w-[10%] text-right font-semibold text-gray-500 uppercase tracking-wider text-[9px]">Net Top-up</th>
                            <th className="px-3 py-4 w-[8%] text-left font-semibold text-gray-500 uppercase tracking-wider text-[9px]">Method</th>
                            <th className="px-3 py-4 w-[10%] text-left font-semibold text-gray-500 uppercase tracking-wider text-[9px]">Requester / Date</th>
                            <th className="px-3 py-4 w-[100px] text-center font-semibold text-gray-500 uppercase tracking-wider text-[9px]">Action</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50/60">
                        {displayData.map((req) => (
                            <tr key={req.sl} className="hover:bg-gray-50/100 transition-colors group">
                                <td className="px-3 py-6 text-xs font-semibold text-gray-400 text-center">#{req.sl}</td>
                                <td className="px-3 py-6">
                                    <div className="flex items-center gap-2 mb-0.5">
                                        <div className="text-[10px] font-semibold text-blue-600 tracking-tight uppercase">{req.agentCode}</div>
                                        {req.createdOn.startsWith(new Date().toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }).replace(/\//g, '-')) && (
                                            <span className="px-1.5 py-0.5 bg-rose-500 text-white text-[7px] font-black rounded flex items-center gap-1 animate-pulse">
                                                <div className="w-1 h-1 bg-white rounded-full"></div>
                                                NEW
                                            </span>
                                        )}
                                    </div>
                                    <div className="text-sm font-bold text-gray-900 leading-tight line-clamp-2">{req.agentName}</div>
                                </td>
                                <td className="px-3 py-6">
                                    <div className="flex items-center gap-1.5">
                                        <div className="flex-1 bg-white border border-blue-100 px-2 py-1.5 rounded-md shadow-sm hover:border-blue-500 transition-all group/tnx">
                                            <span className="block text-[7px] font-black uppercase tracking-tighter text-blue-500 mb-0.5 group-hover/tnx:text-blue-600">Tnx</span>
                                            <div className="flex items-center gap-1">
                                                <div className={`w-1 h-1 rounded-full ${req.agentTnx === 'N/A' || !req.agentTnx ? 'bg-slate-200' : 'bg-blue-500 pulse-blue'}`}></div>
                                                <span className={`text-[10px] font-mono font-black truncate max-w-[45px] ${req.agentTnx === 'N/A' || !req.agentTnx ? 'text-slate-300' : 'text-slate-700'}`}>{req.agentTnx || 'N/A'}</span>
                                            </div>
                                        </div>
                                        <div className="flex-1 bg-white border border-amber-100 px-2 py-1.5 rounded-lg shadow-sm hover:border-amber-500 transition-all group/ledger">
                                            <span className="block text-[7px] font-black uppercase tracking-tighter text-amber-500 mb-0.5 group-hover/ledger:text-amber-600">Lgr</span>
                                            <div className="flex items-center gap-1">
                                                <div className={`w-1 h-1 rounded-full ${req.ledgerTnx === 'N/A' || !req.ledgerTnx ? 'bg-slate-200' : 'bg-amber-500'}`}></div>
                                                <span className={`text-[10px] font-mono font-black truncate max-w-[45px] ${req.ledgerTnx === 'N/A' || !req.ledgerTnx ? 'text-slate-300' : 'text-slate-700'}`}>{req.ledgerTnx || 'N/A'}</span>
                                            </div>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-3 py-6">
                                    <div className="bg-blue-50/40 border border-blue-100 px-2.5 py-1.5 rounded-xl shadow-sm hover:border-blue-400 hover:bg-white transition-all w-fit group/ref flex items-center gap-1.5">
                                        <Hash size={10} className="text-blue-400 group-hover/ref:text-blue-600 transition-colors" />
                                        <span className="text-[11px] font-mono font-black text-slate-900 tracking-tighter uppercase tabular-nums">
                                            {req.depositRef}
                                        </span>
                                    </div>
                                </td>
                                <td className="px-3 py-6 text-center">
                                    <span className={`inline-flex items-center justify-center px-2 py-0.5 rounded ${getStatusStyle(req.status)} text-[9px] font-bold uppercase shadow-sm tracking-tighter`}>
                                        {req.status}
                                    </span>
                                </td>
                                <td className="px-3 py-6 text-right text-xs font-bold text-gray-900">{req.reqAmount}</td>
                                <td className="px-3 py-6 text-right text-xs font-medium text-gray-500">{req.charge}</td>
                                <td className="px-3 py-6 text-right">
                                    <span className="text-sm font-bold text-blue-700 bg-blue-50 px-2 py-1.5 rounded-lg border border-blue-100 shadow-sm block text-center min-w-[70px] uppercase">{req.topUpAmount}</span>
                                </td>
                                <td className="px-3 py-6">
                                    <div className="text-[10px] font-bold text-gray-900 leading-tight">{req.depositName}</div>
                                    <div className="text-[9px] text-emerald-600 font-bold uppercase tracking-wider mt-0.5">{req.depositType}</div>
                                </td>
                                <td className="px-3 py-6">
                                   <div className="flex flex-col gap-1.5 focus-within:z-10">
                                       <p className="text-[10px] text-gray-900 font-bold break-words whitespace-normal leading-tight" title={req.requestedBy}>
                                           {req.requestedBy}
                                       </p>
                                       <div className="flex items-start gap-2 mt-1 px-2 py-1.5 bg-gray-50 rounded-lg border border-gray-100 w-fit shadow-sm">
                                           <div className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1"></div>
                                           <div className="flex flex-col">
                                               <span className="text-[10px] font-mono font-bold text-gray-600 uppercase tracking-tight">
                                                   {req.createdOn.split(' ')[0]}
                                               </span>
                                               <span className="text-[9px] font-mono font-semibold text-gray-400 uppercase tracking-tight -mt-0.5">
                                                   {req.createdOn.split(' ').slice(1).join(' ')}
                                               </span>
                                           </div>
                                       </div>
                                   </div>
                                </td>
                                <td className="px-3 py-6">
                                    <div className="flex items-center justify-center gap-2">
                                        <button className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg transition-all" title="View Details">
                                            <Eye size={18} />
                                        </button>
                                        <button 
                                            onClick={() => handleOpenModal(req)}
                                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-all" 
                                            title="Handle Request"
                                        >
                                            <Settings size={18} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                    <tfoot className="bg-gray-50 font-bold text-xs border-t-2 border-gray-200">
                        <tr className="bg-white font-sans text-slate-900 font-bold">
                            <th colSpan="5" className="px-4 py-8 text-right text-gray-400 uppercase tracking-[0.2em] text-[10px] font-bold">Total Page Summary:</th>
                            <td className="px-3 py-8 text-right">
                                <div className="text-[9px] text-slate-300 uppercase mb-1 font-bold">Req Sum</div>
                                <div className="text-sm font-bold text-slate-900 tabular-nums">
                                    ৳ {displayData.reduce((sum, req) => sum + parseFloat(req.reqAmount.replace(/,/g, '')), 0).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                                </div>
                            </td>
                            <td className="px-3 py-8 text-right border-r border-gray-50">
                                <div className="text-[9px] text-slate-300 uppercase mb-1 font-bold">Fee Sum</div>
                                <div className="text-sm font-bold text-slate-400 tabular-nums">
                                    ৳ {displayData.reduce((sum, req) => sum + parseFloat(req.charge.replace(/,/g, '')), 0).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                                </div>
                            </td>
                            <td className="px-3 py-8 text-right bg-blue-50/30">
                                <div className="text-[9px] text-blue-500 uppercase mb-1 font-bold">Net Total</div>
                                <div className="text-lg font-bold text-blue-700 tabular-nums">
                                    ৳ {displayData.reduce((sum, req) => sum + parseFloat(req.topUpAmount.replace(/,/g, '')), 0).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                                </div>
                            </td>
                            <td colSpan="3"></td>
                        </tr>
                    </tfoot>
                </table>
            </div>

            {/* Footer Section */}
            {variant === 'full' ? (
                <div className="p-8 border-t border-slate-50 bg-[#FBFCFE]/50 flex flex-col sm:flex-row items-center justify-between gap-6">
                    <div className="text-xs font-bold text-slate-400">
                        Showing <span className="text-slate-900">{Math.min((currentPage-1)*itemsPerPage + 1, data.length)}</span> to <span className="text-slate-900">{Math.min(currentPage*itemsPerPage, data.length)}</span> of <span className="text-slate-900">{data.length}</span> Master Entries
                    </div>
                    
                    <div className="flex items-center gap-2">
                        <button 
                            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                            disabled={currentPage === 1}
                            className="w-10 h-10 flex items-center justify-center bg-white border border-slate-200 text-slate-500 rounded-xl hover:bg-slate-50 disabled:opacity-30 disabled:hover:bg-white transition-all shadow-sm"
                        >
                            <ChevronLeft size={18} />
                        </button>
                        
                        <div className="flex items-center gap-2 px-2">
                            {[...Array(totalPages)].map((_, i) => (
                                <button
                                    key={i}
                                    onClick={() => setCurrentPage(i + 1)}
                                    className={`w-10 h-10 flex items-center justify-center rounded-xl text-xs font-bold transition-all duration-300 ${
                                        currentPage === i + 1 
                                            ? 'bg-blue-600 text-white shadow-lg shadow-blue-200 scale-110' 
                                            : 'bg-white border border-slate-200 text-slate-400 hover:border-blue-200 hover:text-blue-500'
                                    }`}
                                >
                                    {i + 1}
                                </button>
                            ))}
                        </div>

                        <button 
                            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                            disabled={currentPage === totalPages}
                            className="w-10 h-10 flex items-center justify-center bg-white border border-slate-200 text-slate-500 rounded-xl hover:bg-slate-50 disabled:opacity-30 disabled:hover:bg-white transition-all shadow-sm"
                        >
                            <ChevronRight size={18} />
                        </button>
                    </div>

                    <div className="flex items-center gap-4 bg-white border border-slate-200 rounded-2xl p-1.5 shadow-sm">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-3 pr-2">Jump to</span>
                        <div className="relative group">
                            <input 
                                type="number" 
                                defaultValue="1"
                                className="w-16 bg-slate-50 border-none rounded-xl px-2 py-2 text-xs font-bold text-center text-slate-700 outline-none"
                            />
                        </div>
                        <button className="p-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors shadow-lg shadow-blue-100">
                            <ArrowUpDown size={14} />
                        </button>
                    </div>
                </div>
            ) : (
                <div className="p-4 border-t border-gray-50 bg-gray-50/30 flex justify-center">
                    <button 
                        onClick={() => navigate('/agencies/top-up')}
                        className="text-sm font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1.5 group py-1"
                    >
                        View all requests 
                        <ChevronRight size={16} className="group-hover:translate-x-1 transition-transform" />
                    </button>
                </div>
            )}

            {/* Embedded Modal */}
            <TopUpHandleModal 
                isOpen={isModalOpen} 
                onClose={handleCloseModal} 
                request={selectedRequest} 
                onUpdateStatus={handleUpdateTopUpStatus}
            />
        </div>
    );
};

// --- Modal Component (Full Field Set, Compact Layout) ---
const TopUpHandleModal = ({ isOpen, onClose, request, onUpdateStatus }) => {
    const [previewImage, setPreviewImage] = useState(null);

    if (!isOpen || !request) return null;

    const handleStatusChange = (newStatus) => {
        const confirmMsg = `Are you sure you want to mark this request as ${newStatus}?`;
        if (window.confirm(confirmMsg)) {
            onUpdateStatus(request.sl, newStatus);
            onClose();
        }
    };

    return (
        <>
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-300">
                <div className="bg-white rounded-2xl shadow-[0_20px_70px_-10px_rgba(0,0,0,0.15)] w-full max-w-5xl overflow-hidden border border-slate-200/60 animate-in zoom-in-95 duration-300 flex flex-col">
                    {/* Header */}
                    <div className="px-6 py-4 flex justify-between items-center border-b border-slate-100 bg-white">
                        <div className="flex items-center gap-4">
                            <div className="w-10 h-10 bg-slate-50 border border-slate-100 rounded-xl flex items-center justify-center text-slate-700 shadow-sm">
                                <Wallet size={20} className="opacity-80" />
                            </div>
                            <div>
                                <h2 className="text-lg font-bold text-slate-800 tracking-tight">Top-Up Processing</h2>
                                <div className="flex items-center gap-2 mt-0.5">
                                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Requested By:</span>
                                    <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                                    <span className="text-xs font-bold text-blue-600">{request.agentName}</span>
                                    <span className="text-xs font-medium text-slate-500 bg-slate-50 px-2 py-0.5 rounded-md border border-slate-100">{request.agentCode}</span>
                                </div>
                            </div>
                        </div>
                        <button onClick={onClose} className="w-8 h-8 flex items-center justify-center bg-slate-50 hover:bg-slate-100 text-slate-400 hover:text-slate-700 rounded-full transition-all border border-transparent hover:border-slate-200">
                            <X size={18} />
                        </button>
                    </div>

                    <div className="p-6 bg-slate-50/50">
                        <div className="flex flex-col lg:flex-row gap-6">
                            
                            {/* Left Column: Details & Forms */}
                            <div className="w-full lg:w-[60%] flex flex-col gap-4">
                                
                                {/* Top Summaries */}
                                <div className="grid grid-cols-3 gap-4">
                                    <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Req. Amount</p>
                                        <p className="text-base font-bold text-slate-800">৳ {request.reqAmount}</p>
                                    </div>
                                    <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Bank Fee</p>
                                        <p className="text-base font-bold text-slate-500">৳ {request.charge}</p>
                                    </div>
                                    <div className="bg-blue-50/50 p-3 rounded-xl border border-blue-100 shadow-sm relative overflow-hidden flex flex-col justify-center">
                                        <div className="absolute -right-4 -top-4 w-12 h-12 bg-blue-100/50 rounded-full blur-xl"></div>
                                        <p className="text-[9px] font-bold text-blue-500 uppercase tracking-widest mb-0.5">Net Top-up Amount</p>
                                        <p className="text-lg font-black text-blue-700 tracking-tight">৳ {request.topUpAmount}</p>
                                    </div>
                                </div>

                                {/* Context Panels */}
                                <div className="space-y-3">
                                    {request.depositType === 'Bank Deposit' && (
                                        <div className="bg-emerald-50/50 p-3 rounded-lg border border-emerald-100">
                                            <h4 className="text-[9px] font-bold text-emerald-900 uppercase tracking-widest border-b border-emerald-200/50 pb-1.5 mb-2">Deposit Bank Account Information</h4>
                                            <div className="space-y-1.5">
                                                <div className="text-[11px] flex gap-2 items-start">
                                                    <span className="font-bold text-emerald-900 min-w-[100px]">Bank:</span>
                                                    <span className="text-emerald-700 font-medium">{request.depositName}</span>
                                                </div>
                                                <div className="text-[11px] flex gap-2 items-start">
                                                    <span className="font-bold text-emerald-900 min-w-[100px]">Account Number:</span>
                                                    <span className="text-emerald-700 font-mono font-medium">{request.depositName?.includes('City') ? '125370541700122' : '1501202345091'}</span>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    <div className="bg-indigo-50/30 p-3 rounded-lg border border-indigo-50">
                                        <h4 className="text-[9px] font-bold text-indigo-900 uppercase tracking-widest border-b border-indigo-100 pb-1.5 mb-2">Basic Information</h4>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-1.5">
                                                <div className="text-[11px] flex gap-2 items-start flex-col">
                                                    <span className="font-bold text-indigo-900">TNX Number:</span>
                                                    <span className="text-indigo-700 font-mono font-medium select-all">{request.depositRef}</span>
                                                </div>
                                                <div className="text-[11px] flex gap-2 items-start flex-col">
                                                    <span className="font-bold text-indigo-900">Agent Remarks:</span>
                                                    <span className="text-indigo-700 font-medium">{request.reference || request.agentTnx || 'N/A'}</span>
                                                </div>
                                            </div>
                                            <div className="space-y-1.5 pl-4 border-l border-indigo-100/50">
                                                <div className="text-[11px] flex gap-2 items-start flex-col">
                                                    <span className="font-bold text-indigo-900">Method / Type:</span>
                                                    <div className="flex items-center gap-1.5 mt-0.5">
                                                        <span className="w-4 h-4 bg-indigo-100 text-indigo-700 flex items-center justify-center rounded text-[8px] font-bold">{request.depositType.charAt(0)}</span>
                                                        <span className="text-indigo-700 font-medium">{request.depositType}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Form Inputs */}
                                <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-4 space-y-4">
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-bold uppercase text-slate-500 tracking-widest">Admin Reference <span className="text-rose-500">*</span></label>
                                        <input type="text" placeholder="Generate ID or leave custom reference..." className="w-full px-3 py-2 bg-slate-50 border border-slate-200 focus:border-blue-400 focus:bg-white rounded-lg text-xs font-semibold shadow-inner outline-none transition-all placeholder:text-slate-300" />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-bold uppercase text-slate-500 tracking-widest">Internal Note / Remarks</label>
                                        <textarea 
                                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 focus:border-blue-400 focus:bg-white rounded-lg text-xs font-medium text-slate-800 shadow-inner h-16 outline-none transition-all placeholder:text-slate-300 resize-none"
                                            placeholder="Add processing notes..."
                                        ></textarea>
                                    </div>
                                </div>
                            </div>

                            {/* Right Column: Evidence */}
                            <div className="w-full lg:w-[40%] flex flex-col">
                                <div className="flex-1 bg-white rounded-xl border border-slate-100 shadow-sm flex flex-col overflow-hidden">
                                    <div className="px-4 py-2.5 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between">
                                        <div className="flex items-center gap-1.5">
                                            <Paperclip size={12} className="text-slate-400" />
                                            <h3 className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">Deposit Attachment</h3>
                                        </div>
                                        <span className={`text-[8px] font-bold uppercase px-2 py-0.5 rounded ${request.attachment ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                                            {request.attachment ? 'Available' : 'Restricted'}
                                        </span>
                                    </div>
                                    
                                    <div className="flex-1 bg-slate-100/50 p-3 relative inner-shadow-sm min-h-[300px] lg:min-h-0">
                                        {request.attachment ? (
                                            <div className="absolute inset-x-3 inset-y-3 group/img cursor-zoom-in rounded-lg overflow-hidden border border-slate-200 shadow-sm flex items-center justify-center bg-white" onClick={() => setPreviewImage(request.attachment)}>
                                                <img 
                                                    src={request.attachment} 
                                                    alt="Deposit Proof" 
                                                    className="w-full h-full object-contain transition-transform duration-700 group-hover/img:scale-105"
                                                />
                                                <div className="absolute inset-0 bg-slate-900/10 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                                                    <button className="px-4 py-2 bg-white text-slate-900 rounded-lg text-[10px] font-bold uppercase tracking-widest shadow-xl flex items-center gap-2 transform translate-y-2 group-hover/img:translate-y-0 transition-transform">
                                                        <Eye size={14} /> Full Preview
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                                                <div className="w-12 h-12 bg-slate-200 rounded-full flex items-center justify-center mx-auto mb-2">
                                                    <XCircle size={20} className="text-slate-400" />
                                                </div>
                                                <h5 className="text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-1">Access Denied</h5>
                                                <p className="text-[9px] text-slate-400 font-medium max-w-[150px] mx-auto">Coordinates restricted by agent portal settings.</p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                        </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="bg-white px-6 py-4 flex items-center justify-between border-t border-slate-100 shadow-[0_-10px_40px_rgba(0,0,0,0.02)]">
                        <label className="flex items-center gap-2.5 cursor-pointer group">
                            <div className="relative">
                                <input type="checkbox" defaultChecked className="peer sr-only" />
                                <div className="w-4 h-4 border border-slate-300 rounded bg-slate-50 peer-checked:bg-blue-600 peer-checked:border-blue-600 transition-all flex items-center justify-center">
                                    <Check className="text-white scale-0 peer-checked:scale-100 transition-all font-black" size={10} />
                                </div>
                            </div>
                            <div className="flex flex-col">
                                <span className="text-xs font-bold text-slate-700 tracking-tight">Automate Cashback</span>
                                <span className="text-[8px] text-slate-400 font-bold uppercase tracking-widest leading-none">Instant Dist. Enabled</span>
                            </div>
                        </label>

                        <div className="flex gap-2">
                            <button onClick={() => handleStatusChange('Rejected')} className="px-5 py-2 bg-white border border-slate-200 text-slate-700 rounded-lg font-bold text-[10px] uppercase tracking-widest hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 transition-all active:scale-95 shadow-sm">Reject</button>
                            <button onClick={() => handleStatusChange('Requested')} className="px-5 py-2 bg-white border border-slate-200 text-slate-700 rounded-lg font-bold text-[10px] uppercase tracking-widest hover:border-amber-200 hover:bg-amber-50 hover:text-amber-600 transition-all active:scale-95 shadow-sm">Pending</button>
                            <button onClick={() => handleStatusChange('Approved')} className="px-6 py-2 bg-blue-600 text-white rounded-lg font-bold text-[10px] uppercase tracking-widest hover:bg-blue-700 transition-all active:scale-95 shadow-md border border-blue-600">Approve Top-up</button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Image Preview Modal Overlay */}
            {previewImage && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-8 bg-slate-950/90 backdrop-blur-xl animate-in fade-in duration-300" onClick={() => setPreviewImage(null)}>
                    <div className="relative max-w-7xl max-h-full group" onClick={e => e.stopPropagation()}>
                        <img 
                            src={previewImage} 
                            alt="Large Preview" 
                            className="w-full h-full object-contain rounded-2xl shadow-2xl border border-white/10 animate-in zoom-in-95 duration-500 shadow-white/5"
                        />
                        <button 
                            onClick={() => setPreviewImage(null)}
                            className="absolute -top-12 right-0 flex items-center gap-2 text-white/50 hover:text-white transition-colors group/btn"
                        >
                            <span className="text-[10px] font-black uppercase tracking-[0.2em] group-hover/btn:mr-2 transition-all">Close Preview</span>
                            <div className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center backdrop-blur-md">
                                <X size={20} />
                            </div>
                        </button>
                    </div>
                </div>
            )}
        </>
    );
};

export default TopUpLogTable;
