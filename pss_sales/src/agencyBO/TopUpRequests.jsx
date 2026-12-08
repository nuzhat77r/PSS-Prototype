import React, { useState, useMemo } from 'react';
import Header from '../components/Header';
import { useTopUp } from '../contexts/TopUpContext';
import { 
    Search, 
    Filter, 
    Download, 
    ChevronLeft, 
    ChevronRight, 
    MoreHorizontal,
    CheckCircle2,
    XCircle,
    Clock,
    Calendar,
    User,
    MapPin,
    CreditCard,
    Hash,
    Eye,
    Settings,
    ArrowUpDown,
    Plus,
    X,
    Building2,
    Wallet,
    Volume2,
    Check,
    Paperclip
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import TopUpLogTable from './TopUpLogTable';

const TopUpRequests = ({ onBookingClick, onSearchClick, onCashboxClick }) => {
    const navigate = useNavigate();
    const { topUpRequests: allRequests, handleUpdateTopUpStatus: onUpdateStatus } = useTopUp();
    
    // Debug Log
    console.log('Ledger received requests:', allRequests.length, 'First SL:', allRequests[0]?.sl);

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
    
    // Status Filter State
    const [statusFilter, setStatusFilter] = useState('Requested'); // 'All', 'Approved', 'Rejected', 'Requested'
    
    // Search Filter States
    const [searchFilters, setSearchFilters] = useState({
        agent: '',
        accountManager: '',
        zone: '',
        formOfRequest: '',
        ledgerTnx: '',
        depositRef: '',
        fromDate: '',
        toDate: ''
    });

    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    // Reset to page 1 and clear filters when data changes (e.g. new request added)
    React.useEffect(() => {
        setCurrentPage(1);
        setStatusFilter('Requested');
        setSearchFilters({
            agent: '',
            accountManager: '',
            zone: '',
            formOfRequest: '',
            ledgerTnx: '',
            depositRef: '',
            fromDate: '',
            toDate: ''
        });
    }, [allRequests.length]);

    // Filter Logic
    const filteredRequests = useMemo(() => {
        return allRequests.filter(req => {
            // Status Filter
            if (statusFilter !== 'All' && req.status !== statusFilter) return false;
            
            // Search Filters
            if (searchFilters.agent && req.agentName !== searchFilters.agent) return false;
            if (searchFilters.accountManager && req.manager !== searchFilters.accountManager) return false;
            if (searchFilters.zone && req.zone !== searchFilters.zone) return false;
            if (searchFilters.formOfRequest && req.depositType !== searchFilters.formOfRequest) return false;
            if (searchFilters.ledgerTnx && req.ledgerTnx !== searchFilters.ledgerTnx) return false;
            if (searchFilters.depositRef && !req.depositRef.includes(searchFilters.depositRef)) return false;
            
            // Date Filter
            if (searchFilters.fromDate && new Date(req.createdOn) < new Date(searchFilters.fromDate)) return false;
            if (searchFilters.toDate && new Date(req.createdOn) > new Date(searchFilters.toDate)) return false;

            return true;
        });
    }, [allRequests, statusFilter, searchFilters]);

    // Pagination Logic
    const totalPages = Math.ceil(filteredRequests.length / itemsPerPage);
    const paginatedRequests = filteredRequests.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

    const getStatusStyle = (status) => {
        switch (status) {
            case 'Approved': return 'bg-emerald-50 text-emerald-700 border-emerald-100';
            case 'Rejected': return 'bg-rose-50 text-rose-700 border-rose-100';
            case 'Requested': return 'bg-amber-50 text-amber-700 border-amber-100';
            default: return 'bg-slate-50 text-slate-700 border-slate-100';
        }
    };

    return (
        <div className="min-h-screen bg-[#F8FAFC] font-sans overflow-x-hidden">
            <Header 
                onSearchClick={onSearchClick} 
                onBookingClick={onBookingClick} 
                onCashboxClick={onCashboxClick} 
                activeTab="agencies" 
            />

            <main className="container mt-8 pb-20">
                {/* Header Section */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
                    <div>
                        <div className="flex items-center gap-2 text-blue-600 mb-2 cursor-pointer group w-fit" onClick={() => navigate('/agency-dashboard')}>
                            <ChevronLeft size={16} className="group-hover:-translate-x-1 transition-transform" />
                            <span className="text-xs font-semibold uppercase tracking-wider">Back to Dashboard</span>
                        </div>
                        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-3">
                            Top-Up Request Ledger
                            <span className="px-3 py-1 bg-blue-100 text-blue-600 text-xs rounded-full font-bold uppercase tracking-wider">Master View</span>
                        </h1>
                        <p className="text-slate-500 text-sm font-medium mt-1">Review, filter, and process all incoming financial top-up requests.</p>
                    </div>
                </div>

                {/* Advanced Search Filter Bar */}
                <div className="bg-white rounded-xl p-5 shadow-[0_15px_40px_rgba(0,0,0,0.03)] border border-slate-100 mb-6 overflow-visible relative">
                    <div className="flex items-center justify-between mb-5">
                        <div className="flex items-center gap-2.5">
                            <div className="p-1.5 bg-blue-50 rounded-lg text-blue-600">
                                <Filter size={16} />
                            </div>
                            <h2 className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">Searchable Multi-Filters</h2>
                        </div>
                        
                        <div className="flex items-center gap-4">
                            <button 
                                onClick={() => {
                                    setSearchFilters({ agent: '', accountManager: '', zone: '', formOfRequest: '', ledgerTnx: '', depositRef: '', fromDate: '', toDate: '' });
                                    setStatusFilter('Requested');
                                }}
                                className="text-[9px] font-bold text-slate-400 hover:text-rose-500 transition-colors uppercase tracking-widest px-1 group flex items-center gap-1.5"
                            >
                                <X size={12} className="text-slate-300 group-hover:text-rose-400" />
                                Clear All
                            </button>
                            <button className="flex items-center gap-2 px-5 py-2 bg-slate-900 text-white rounded-lg text-[9px] font-bold uppercase tracking-wider hover:bg-slate-800 transition-all active:scale-95 group shadow-sm">
                                <Download size={12} className="text-slate-400 group-hover:text-white" />
                                Export Ledger
                            </button>
                        </div>
                    </div>

                    {/* Quick Agent List for Dropdown */}
                    {(() => {
                        const agents = Array.from(new Set(allRequests.map(r => `${r.agentCode} - ${r.agentName}`)));
                        return null; 
                    })()}

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {/* Agent Filter Dropdown */}
                        <div className="space-y-1">
                            <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider ml-1">Agent</label>
                            <div className="relative group">
                                <Building2 className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-500 transition-colors" size={14} />
                                <select 
                                    className="w-full bg-slate-50 border border-transparent focus:border-blue-200 focus:bg-white rounded-lg pl-10 pr-3 py-2 text-[12px] font-bold text-slate-700 shadow-inner outline-none transition-all appearance-none"
                                    value={searchFilters.agent}
                                    onChange={(e) => setSearchFilters({...searchFilters, agent: e.target.value})}
                                >
                                    <option value="">All Agents</option>
                                    {Array.from(new Set(allRequests.map(r => JSON.stringify({code: r.agentCode, name: r.agentName}))))
                                        .map(str => JSON.parse(str))
                                        .map(agent => (
                                            <option key={agent.code} value={agent.name}>{agent.code} - {agent.name}</option>
                                        ))
                                    }
                                </select>
                            </div>
                        </div>

                        {/* Account Manager Dropdown */}
                        <div className="space-y-1">
                            <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider ml-1">Manager</label>
                            <div className="relative group">
                                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-500 transition-colors" size={14} />
                                <select 
                                    className="w-full bg-slate-50 border border-transparent focus:border-blue-200 focus:bg-white rounded-lg pl-10 pr-3 py-2 text-[12px] font-bold text-slate-700 shadow-inner outline-none transition-all appearance-none"
                                    value={searchFilters.accountManager}
                                    onChange={(e) => setSearchFilters({...searchFilters, accountManager: e.target.value})}
                                >
                                    <option value="">All Managers</option>
                                    <option value="Sabbir Ahmed">Sabbir Ahmed</option>
                                    <option value="Anisur Rahman">Anisur Rahman</option>
                                    <option value="Rahat Kabir">Rahat Kabir</option>
                                </select>
                            </div>
                        </div>

                        {/* Zone Dropdown */}
                        <div className="space-y-1">
                            <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider ml-1">Zone</label>
                            <div className="relative group">
                                <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-500 transition-colors" size={14} />
                                <select 
                                    className="w-full bg-slate-50 border border-transparent focus:border-blue-200 focus:bg-white rounded-lg pl-10 pr-3 py-2 text-[12px] font-bold text-slate-700 shadow-inner outline-none transition-all appearance-none"
                                    value={searchFilters.zone}
                                    onChange={(e) => setSearchFilters({...searchFilters, zone: e.target.value})}
                                >
                                    <option value="">All Zones</option>
                                    <option value="Dhaka">Dhaka</option>
                                    <option value="Chittagong">Chittagong</option>
                                    <option value="Sylhet">Sylhet</option>
                                    <option value="Rajshahi">Rajshahi</option>
                                    <option value="Khulna">Khulna</option>
                                </select>
                            </div>
                        </div>

                        {/* Form of Request */}
                        <div className="space-y-1">
                            <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider ml-1">Form</label>
                            <div className="relative group">
                                <CreditCard className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-500 transition-colors" size={14} />
                                <select 
                                    className="w-full bg-slate-50 border border-transparent focus:border-blue-200 focus:bg-white rounded-lg pl-10 pr-3 py-2 text-[12px] font-bold text-slate-700 shadow-inner outline-none transition-all appearance-none"
                                    value={searchFilters.formOfRequest}
                                    onChange={(e) => setSearchFilters({...searchFilters, formOfRequest: e.target.value})}
                                >
                                    <option value="">All Types</option>
                                    {Array.from(new Set(allRequests.map(r => r.depositType)))
                                        .map(type => (
                                            <option key={type} value={type}>{type}</option>
                                        ))
                                    }
                                </select>
                            </div>
                        </div>

                        {/* Ledger Tnx */}
                        <div className="space-y-1">
                            <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider ml-1">Ledger TNX</label>
                            <div className="relative group">
                                <Hash className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-500 transition-colors" size={14} />
                                <input 
                                    type="text" 
                                    placeholder="Enter TNX..."
                                    className="w-full bg-slate-50 border border-transparent focus:border-blue-200 focus:bg-white rounded-lg pl-10 pr-3 py-2 text-[12px] font-bold text-slate-700 shadow-inner outline-none transition-all"
                                    value={searchFilters.ledgerTnx}
                                    onChange={(e) => setSearchFilters({...searchFilters, ledgerTnx: e.target.value})}
                                />
                            </div>
                        </div>

                        {/* Deposit Ref */}
                        <div className="space-y-1">
                            <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider ml-1">Deposit Ref</label>
                            <div className="relative group">
                                <CheckCircle2 className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-500 transition-colors" size={14} />
                                <input 
                                    type="text" 
                                    placeholder="Reference..."
                                    className="w-full bg-slate-50 border border-transparent focus:border-blue-200 focus:bg-white rounded-lg pl-10 pr-3 py-2 text-[12px] font-bold text-slate-700 shadow-inner outline-none transition-all"
                                    value={searchFilters.depositRef}
                                    onChange={(e) => setSearchFilters({...searchFilters, depositRef: e.target.value})}
                                />
                            </div>
                        </div>

                        {/* Date Range Group */}
                        <div className="lg:col-span-1 grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                                <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider ml-1">From</label>
                                <div className="relative group">
                                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-500 transition-colors" size={12} />
                                    <input 
                                        type="date" 
                                        className="w-full bg-slate-50 border border-transparent focus:border-blue-200 focus:bg-white rounded-lg pl-8 pr-2 py-2 text-[11px] font-bold text-slate-700 shadow-inner outline-none transition-all cursor-pointer"
                                        value={searchFilters.fromDate}
                                        onChange={(e) => setSearchFilters({...searchFilters, fromDate: e.target.value})}
                                    />
                                </div>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wider ml-1">To</label>
                                <div className="relative group">
                                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-500 transition-colors" size={12} />
                                    <input 
                                        type="date" 
                                        className="w-full bg-slate-50 border border-transparent focus:border-blue-200 focus:bg-white rounded-lg pl-8 pr-2 py-2 text-[11px] font-bold text-slate-700 shadow-inner outline-none transition-all cursor-pointer"
                                        value={searchFilters.toDate}
                                        onChange={(e) => setSearchFilters({...searchFilters, toDate: e.target.value})}
                                    />
                                </div>
                        </div>
                    </div>
                </div>
            </div>



                {/* Status Segmented Control */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-6 mb-8 px-2">
                    <div className="flex items-center gap-1.5 p-1.5 bg-slate-100/80 rounded-xl w-full sm:w-auto overflow-x-auto no-scrollbar shadow-inner border border-slate-200/50">
                        {['All', 'Approved', 'Rejected', 'Requested'].map((status) => (
                            <button
                                key={status}
                                onClick={() => setStatusFilter(status)}
                                className={`px-6 py-2.5 rounded-xl text-xs font-bold transition-all min-w-fit flex items-center gap-2.5 ${
                                    statusFilter === status 
                                        ? 'bg-white text-blue-600 shadow-md scale-[1.02] ring-1 ring-blue-50' 
                                        : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'
                                }`}
                            >
                                <div className={`w-2 h-2 rounded-full ${status === 'Approved' ? 'bg-emerald-500' : status === 'Rejected' ? 'bg-rose-500' : status === 'Requested' ? 'bg-amber-500' : 'bg-slate-400'}`}></div>
                                {status}
                                <span className={`ml-1 text-[10px] font-black tracking-tighter ${statusFilter === status ? 'text-blue-300' : 'text-slate-300'}`}>
                                    {status === 'All' ? allRequests.length : allRequests.filter(r => r.status === status).length}
                                </span>
                            </button>
                        ))}
                    </div>

                    <div className="flex items-center gap-4 bg-white/50 p-1 rounded-xl border border-slate-100 shadow-sm sm:self-end">
                         <div className="px-4 py-2 border-r border-slate-100">
                             <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Auto-Refresh</span>
                         </div>
                         <div className="px-4 py-2 flex items-center gap-2">
                             <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                             <span className="text-[10px] font-bold text-slate-600 uppercase">Live</span>
                         </div>
                    </div>
                </div>
                
                <TopUpLogTable data={filteredRequests} variant="full" />

            </main>
        </div>
    );
};

export default TopUpRequests;
