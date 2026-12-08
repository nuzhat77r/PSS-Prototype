import React, { useState, useMemo, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import Header from '../components/Header';
import { 
    Building2, User, Phone, Mail, MapPin, Globe, Coins, Wallet,
    FileText, CheckCircle2, XCircle, Clock, Search, Eye, 
    ShieldCheck, AlertCircle, Check, X, MessageSquare, ArrowLeft,
    RefreshCw, Filter, BadgeCheck, ArrowUpRight, ChevronLeft, ChevronRight, ChevronDown
} from 'lucide-react';

const AgencyDocumentManagement = ({ onBookingClick, onSearchClick, onCashboxClick }) => {
    const params = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    
    // Fallback ID extraction if useParams doesn't capture it (due to state-based routing)
    const id = params.id || location.pathname.split('/').pop();
    
    // Mock Agency Data matching the "bigger picture"
    const agencyData = {
        'AGT-7842': {
            name: 'SkyLink Airlines',
            id: 'AGT-7842',
            phone: '+880 1711-223344',
            email: 'alex.johnson@skylink.com',
            address: 'House 12, Road 8, Block C, Banani, Dhaka 1213',
            language: 'English',
            baseCurrency: 'USD',
            privilegedCurrency: 'USD',
            owner: 'Alex Johnson',
            documents: [
                { title: 'National Identification Card', status: 'PENDING', description: 'Government issued ID card', details: [{ label: 'Required for', value: 'Identity Verification' }], remarks: '' },
                { title: 'Civil Aviation Certificate', status: 'PENDING', description: 'CAAB authorization license', details: [{ label: 'Required for', value: 'Aviation Compliance' }], remarks: '' },
                { title: 'IATA Certificate', status: 'PENDING', description: 'International Air Transport Association accreditation', details: [{ label: 'Required for', value: 'International Standards' }], remarks: '' },
                { title: 'Trade License', status: 'PENDING', description: 'Local municipality business license', details: [{ label: 'Required for', value: 'Business Operations' }], remarks: '' },
                { title: 'TIN Certificate', status: 'PENDING', description: 'Tax Identification Number', details: [{ label: 'Required for', value: 'Tax Compliance' }], remarks: '' },
                { title: 'BIN Certificate', status: 'PENDING', description: 'Business Identification Number for VAT', details: [{ label: 'Required for', value: 'VAT Registration' }], remarks: '' },
                { title: 'Agent Picture', status: 'PENDING', description: 'Recent passport size photograph', details: [{ label: 'Required for', value: 'Profile Identification' }], remarks: '' },
                { title: 'Agent Agreement', status: 'PENDING', description: 'Signed SLA and partnership agreement', details: [{ label: 'Required for', value: 'Partnership Terms' }], remarks: '' },
                { title: 'Passport Details', status: 'PENDING', description: 'International travel document', details: [{ label: 'Required for', value: 'International Travel Clearance' }], remarks: '' },
                { title: 'DBID', status: 'PENDING', description: 'Digital Business Identification', details: [{ label: 'Required for', value: 'Digital Verification' }], remarks: '' },
                { title: 'Office Space Agreement', status: 'PENDING', description: 'Rental or lease agreement for physical office', details: [{ label: 'Required for', value: 'Office Verification' }], remarks: '' },
                { title: 'Additional References', status: 'PENDING', description: 'Two professional business references', details: [{ label: 'Required for', value: 'Reference Check' }], remarks: '' }
            ]
        }
    };

    const currentAgency = agencyData[id] || {
        name: 'Generic Agency',
        id: id,
        phone: 'N/A',
        email: 'N/A',
        address: 'N/A',
        documents: []
    };

    const [kycDocuments, setKycDocuments] = useState(() => {
        const saved = localStorage.getItem(`kycDocuments_${id}`);
        if (saved) {
            return JSON.parse(saved);
        }
        return currentAgency.documents;
    });

    useEffect(() => {
        localStorage.setItem(`kycDocuments_${id}`, JSON.stringify(kycDocuments));
    }, [kycDocuments, id]);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeTab, setActiveTab] = useState('ALL');
    const [isRemarksModalOpen, setIsRemarksModalOpen] = useState(false);
    const [selectedDocIndex, setSelectedDocIndex] = useState(null);
    const [tempRemarks, setTempRemarks] = useState('');
    const [actionType, setActionType] = useState(null); // 'APPROVE' | 'REJECT' | 'REMARKS'
    const [viewingDoc, setViewingDoc] = useState(null);
    const [isProfileExpanded, setIsProfileExpanded] = useState(false);

    const profileInfo = [
        { label: 'Airline', value: currentAgency.name, icon: Building2 },
        { label: 'Agent ID', value: currentAgency.id, icon: User },
        { label: 'Phone', value: currentAgency.phone, icon: Phone },
        { label: 'Email', value: currentAgency.email, icon: Mail },
        { label: 'Agency Address', value: currentAgency.address, icon: MapPin },
        { label: 'Default Language', value: currentAgency.language || 'English', icon: Globe },
        { label: 'Base Currency', value: currentAgency.baseCurrency || 'USD', icon: Coins },
        { label: 'Privileged Currency', value: currentAgency.privilegedCurrency || 'USD', icon: Wallet },
    ];

    const progressStats = useMemo(() => {
        const total = kycDocuments.length;
        const completed = kycDocuments.filter(d => d.status === 'Verified').length;
        const percentage = Math.round((completed / total) * 100);
        return { total, completed, percentage };
    }, [kycDocuments]);

    const getStatusConfig = (status) => {
        switch (status) {
            case 'Verified':
                return { 
                    badgeBg: 'bg-emerald-50', badgeText: 'text-emerald-700', badgeBorder: 'border-emerald-200', icon: CheckCircle2,
                    iconBg: 'bg-emerald-100/50', iconColor: 'text-emerald-600', rowHover: 'hover:bg-emerald-50/30',
                    cardBorder: 'border-slate-200', cardHover: 'hover:border-emerald-400', leftAccent: 'bg-emerald-500',
                    btnStyle: 'border-emerald-200 text-emerald-700 bg-emerald-50/50 hover:bg-emerald-100/80 hover:border-emerald-300'
                };
            case 'IN PROGRESS':
                return { 
                    badgeBg: 'bg-amber-50', badgeText: 'text-amber-700', badgeBorder: 'border-amber-200', icon: RefreshCw,
                    iconBg: 'bg-amber-100/50', iconColor: 'text-amber-600', rowHover: 'hover:bg-amber-50/30',
                    cardBorder: 'border-slate-200', cardHover: 'hover:border-amber-400', leftAccent: 'bg-amber-500',
                    btnStyle: 'border-amber-200 text-amber-700 bg-amber-50/50 hover:bg-amber-100/80 hover:border-amber-300'
                };
            case 'Rejected':
                return { 
                    badgeBg: 'bg-red-50', badgeText: 'text-red-700', badgeBorder: 'border-red-200', icon: XCircle,
                    iconBg: 'bg-red-100/50', iconColor: 'text-red-600', rowHover: 'hover:bg-red-50/30',
                    cardBorder: 'border-slate-200', cardHover: 'hover:border-red-400', leftAccent: 'bg-red-500',
                    btnStyle: 'border-red-200 text-red-700 bg-red-50/50 hover:bg-red-100/80 hover:border-red-300'
                };
            case 'PENDING':
                return { 
                    badgeBg: 'bg-blue-50', badgeText: 'text-blue-700', badgeBorder: 'border-blue-200', icon: Clock,
                    iconBg: 'bg-blue-100/50', iconColor: 'text-blue-600', rowHover: 'hover:bg-blue-50/30',
                    cardBorder: 'border-slate-200', cardHover: 'hover:border-blue-400', leftAccent: 'bg-blue-500',
                    btnStyle: 'border-blue-200 text-blue-700 bg-blue-50/50 hover:bg-blue-100/80 hover:border-blue-300'
                };
            default:
                return { 
                    badgeBg: 'bg-slate-50', badgeText: 'text-slate-700', badgeBorder: 'border-slate-200', icon: AlertCircle,
                    iconBg: 'bg-slate-100', iconColor: 'text-slate-600', rowHover: 'hover:bg-slate-50',
                    cardBorder: 'border-slate-200', cardHover: 'hover:border-slate-400', leftAccent: 'bg-slate-400',
                    btnStyle: 'border-slate-200 text-slate-700 bg-slate-50 hover:bg-slate-100'
                };
        }
    };

    const filteredDocs = useMemo(() => {
        return kycDocuments.filter(doc => {
            const matchesTab = activeTab === 'ALL' || doc.status === activeTab;
            const matchesSearch = doc.title.toLowerCase().includes(searchQuery.toLowerCase());
            return matchesTab && matchesSearch;
        });
    }, [kycDocuments, activeTab, searchQuery]);

    const handleUpdateStatus = (index, newStatus, remarks) => {
        setKycDocuments(prev => {
            const newDocs = [...prev];
            newDocs[index] = { ...newDocs[index], status: newStatus, remarks: remarks || newDocs[index].remarks };
            return newDocs;
        });
    };

    const openRemarksModal = (index, type) => {
        setSelectedDocIndex(index);
        setActionType(type);
        setTempRemarks(kycDocuments[index].remarks || '');
        setIsRemarksModalOpen(true);
    };

    const handleModalSubmit = (e) => {
        e.preventDefault();
        if (actionType === 'APPROVE') {
            handleUpdateStatus(selectedDocIndex, 'Verified', tempRemarks);
        } else if (actionType === 'REJECT') {
            handleUpdateStatus(selectedDocIndex, 'Rejected', tempRemarks);
        } else {
            handleUpdateStatus(selectedDocIndex, kycDocuments[selectedDocIndex].status, tempRemarks);
        }
        setIsRemarksModalOpen(false);
    };

    return (
        <div className="min-h-screen bg-[#F8FAFC] font-sans text-slate-900 pb-12">
            <Header 
                activeTab="agencies"
                onBookingClick={onBookingClick}
                onSearchClick={onSearchClick}
                onCashboxClick={onCashboxClick}
            />

            <main className="container mx-auto px-4 py-8 max-w-[1400px]">
                {/* MODERN FOLDABLE HEADER CONTAINER */}
                <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-4 sm:p-5 mb-6 flex flex-col transition-all duration-500 overflow-hidden relative overflow-y-hidden">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 relative z-10 w-full">
                        <div className="flex items-center gap-4">
                            <button 
                                onClick={() => navigate('/agencies/list')}
                                className="flex items-center justify-center w-10 h-10 rounded-full bg-slate-50 hover:bg-blue-50 text-slate-500 hover:text-blue-600 transition-colors border border-slate-200 hover:border-blue-200 shadow-sm shrink-0"
                                title="Back to Agencies List"
                            >
                                <ArrowLeft size={18} />
                            </button>
                            <div className="flex flex-col gap-0.5">
                                <h1 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                                    <span className="truncate">{currentAgency.name}</span>
                                    <BadgeCheck className="text-blue-500 shrink-0" size={18} />
                                </h1>
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-medium text-slate-500">Document Verification</span>
                                    <div className="w-1 h-1 rounded-full bg-slate-300"></div>
                                    <span className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest">{currentAgency.id}</span>
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-6 shrink-0 w-full sm:w-auto mt-2 sm:mt-0 pt-3 sm:pt-0 border-t sm:border-0 border-slate-100">
                            <div className="flex flex-col items-start sm:items-end gap-1 flex-1 sm:flex-none">
                                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Compliance Stats</span>
                                <div className="flex items-center gap-2.5 w-full sm:w-auto">
                                    <div className="w-full sm:w-32 h-1.5 bg-slate-100 rounded-full overflow-hidden shadow-inner">
                                        <div className="h-full bg-blue-500 rounded-full transition-all duration-1000 ease-out" style={{ width: `${progressStats.percentage}%` }}></div>
                                    </div>
                                    <span className="text-xs font-black text-slate-900 shrink-0">{progressStats.percentage}%</span>
                                </div>
                            </div>

                            <button 
                                onClick={() => setIsProfileExpanded(!isProfileExpanded)}
                                className={`flex items-center gap-1.5 text-[11px] font-bold px-3 py-1.5 rounded-lg border transition-all shrink-0 ${isProfileExpanded ? 'bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-700' : 'bg-blue-50 border-blue-100 text-blue-600 hover:bg-blue-100'}`}
                            >
                                {isProfileExpanded ? 'Hide Details' : 'View Profile Details'}
                                <ChevronDown size={14} className={`transition-transform duration-300 ${isProfileExpanded ? 'rotate-180' : ''}`} />
                            </button>
                        </div>
                    </div>

                    {/* Expandable Context Details */}
                    <div className={`transition-all duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] ${isProfileExpanded ? 'mt-5 pt-5 border-t border-slate-100 opacity-100 max-h-[500px]' : 'opacity-0 max-h-0 pointer-events-none mt-0 pt-0 border-transparent'}`}>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                            <div>
                                <p className="text-[10px] uppercase text-slate-400 font-bold tracking-widest mb-3">Contact Information</p>
                                <p className="text-[13px] font-medium text-slate-700 flex items-center gap-2 mb-2"><Phone size={14} className="text-blue-500 shrink-0"/> <span className="truncate">{currentAgency.phone}</span></p>
                                <p className="text-[13px] font-medium text-slate-700 flex items-center gap-2 truncate"><Mail size={14} className="text-blue-500 shrink-0"/> <span className="truncate">{currentAgency.email}</span></p>
                            </div>
                            <div>
                                <p className="text-[10px] uppercase text-slate-400 font-bold tracking-widest mb-3">Registered Address</p>
                                <p className="text-[13px] font-medium text-slate-700 flex items-start gap-2 leading-snug">
                                    <MapPin size={14} className="text-blue-500 shrink-0 mt-0.5"/> 
                                    {currentAgency.address}
                                </p>
                            </div>
                            <div>
                                <p className="text-[10px] uppercase text-slate-400 font-bold tracking-widest mb-3">Operations & Settings</p>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <p className="text-[11px] text-slate-400 font-medium mb-1 flex items-center gap-1.5"><Globe size={12} /> Language</p>
                                        <p className="text-xs font-bold text-slate-800 truncate">{currentAgency.language || 'English'}</p>
                                    </div>
                                    <div>
                                        <p className="text-[11px] text-slate-400 font-medium mb-1 flex items-center gap-1.5"><Wallet size={12} /> Currency</p>
                                        <p className="text-xs font-bold text-slate-800 truncate">{currentAgency.baseCurrency || 'USD'} <span className="text-slate-400 font-normal">/</span> {currentAgency.privilegedCurrency || 'USD'} <span className="text-[10px] font-normal text-slate-400 uppercase">Priv</span></p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                        <div className="bg-white rounded-[24px] shadow-sm border border-slate-200 overflow-hidden flex flex-col">
                    <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-slate-50/50">
                        <div className="flex items-center gap-2">
                            <h3 className="text-lg font-bold text-slate-900">Submitted Documents</h3>
                            <span className="px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700 text-xs font-bold">
                                {filteredDocs.length}
                            </span>
                        </div>
                        
                        <div className="flex flex-col sm:flex-row items-center gap-3 w-full lg:w-auto">
                            <div className="flex p-1 bg-slate-200/60 rounded-xl w-full sm:w-auto overflow-x-auto no-scrollbar">
                                {['ALL', 'Verified', 'IN PROGRESS', 'PENDING', 'Rejected'].map((tab) => (
                                    <button
                                        key={tab}
                                        onClick={() => setActiveTab(tab)}
                                        className={`flex-1 sm:flex-none px-4 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                                            activeTab === tab 
                                            ? 'bg-white text-slate-900 shadow-sm' 
                                            : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200'
                                        }`}
                                    >
                                        {tab === 'ALL' ? 'All' : tab.charAt(0) + tab.slice(1).toLowerCase()}
                                    </button>
                                ))}
                            </div>

                            <div className="relative w-full sm:w-56">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                                <input 
                                    type="text" 
                                    placeholder="Search docs..." 
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full pl-9 pr-4 py-1.5 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all placeholder:font-normal"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="p-4 sm:p-5 bg-slate-50/50">
                        {filteredDocs.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                                {filteredDocs.map((doc, index) => {
                                    const statusConf = getStatusConfig(doc.status);
                                    const StatusIcon = statusConf.icon;

                                    return (
                                        <div key={index} className={`bg-white rounded-xl border ${statusConf.cardBorder} ${statusConf.cardHover} transition-all duration-300 hover:-translate-y-1 hover:shadow-lg flex flex-col relative pl-5 p-4 shadow-sm group cursor-pointer hover:z-50`}>
                                            <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${statusConf.leftAccent} group-hover:w-2 transition-all duration-300 rounded-l-xl`}></div>
                                            <div className="flex items-start gap-3 mb-4">
                                                <div className={`p-2.5 rounded-xl shrink-0 ${statusConf.iconBg} ${statusConf.iconColor} transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3`}>
                                                    <FileText size={18} strokeWidth={1.5} />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <h4 className="text-sm font-bold text-slate-900 truncate group-hover:text-blue-600 transition-colors">{doc.title}</h4>
                                                        {doc.remarks && (
                                                            <div className="relative group/tooltip inline-block shrink-0">
                                                                <MessageSquare size={14} className={`${statusConf.iconColor} cursor-help`} />
                                                                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 p-2.5 bg-slate-900 text-white text-xs rounded-lg opacity-0 invisible group-hover/tooltip:opacity-100 group-hover/tooltip:visible transition-all z-10 font-medium leading-relaxed pointer-events-none shadow-xl border border-slate-700">
                                                                    {doc.remarks}
                                                                    <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900"></div>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-slate-500 line-clamp-2 mt-0.5">{doc.description}</p>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-2 gap-3 mb-3 mt-auto">
                                                {doc.details.map((detail, dIndex) => (
                                                    <div key={dIndex} className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 group-hover:bg-white group-hover:border-slate-200 transition-colors">
                                                        <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider truncate">{detail.label}</p>
                                                        <p className="text-xs text-slate-800 font-bold truncate mt-0.5">{detail.value}</p>
                                                    </div>
                                                ))}
                                            </div>

                                            <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-2">
                                                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-bold border ${statusConf.badgeBg} ${statusConf.badgeText} ${statusConf.badgeBorder}`}>
                                                        <StatusIcon size={12} strokeWidth={2.5} />
                                                        {doc.status}
                                                    </span>
                                                </div>

                                                <div className="flex items-center gap-1.5">
                                                    {doc.fileUrl && (
                                                        <button 
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setViewingDoc(doc);
                                                            }}
                                                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 border rounded-lg text-xs font-bold transition-all shadow-sm ${statusConf.btnStyle}`}
                                                            title="View Document"
                                                        >
                                                            <Eye size={14} />
                                                            View
                                                        </button>
                                                    )}
                                                    
                                                    {doc.status !== 'Verified' && (
                                                        <button 
                                                            onClick={(e) => { e.stopPropagation(); openRemarksModal(index, 'APPROVE'); }}
                                                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-emerald-200 text-emerald-700 bg-emerald-50/50 hover:bg-emerald-100/80 rounded-lg text-xs font-bold transition-all shadow-sm`}
                                                            title="Approve"
                                                        >
                                                            <Check size={14} />
                                                        </button>
                                                    )}
                                                    
                                                    <button 
                                                        onClick={(e) => { e.stopPropagation(); openRemarksModal(index, 'REJECT'); }}
                                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-red-200 text-red-700 bg-red-50/50 hover:bg-red-100/80 rounded-lg text-xs font-bold transition-all shadow-sm`}
                                                        title="Reject"
                                                    >
                                                        <X size={14} />
                                                    </button>

                                                    <button 
                                                        onClick={(e) => { e.stopPropagation(); openRemarksModal(index, 'REMARKS'); }}
                                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-amber-200 text-amber-700 bg-amber-50/50 hover:bg-amber-100/80 rounded-lg text-xs font-bold transition-all shadow-sm`}
                                                        title="Add Remarks"
                                                    >
                                                        <MessageSquare size={14} />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="p-16 text-center">
                                <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-white border border-slate-100 shadow-sm mb-4">
                                    <Search className="text-slate-400" size={28} />
                                </div>
                                <h3 className="text-base font-bold text-slate-900 mb-1">No documents found</h3>
                                <p className="text-sm text-slate-500 max-w-sm mx-auto">Try adjusting your filters or search query.</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* REMARKS MODAL */}
                {isRemarksModalOpen && (
                    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                        <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden transform transition-all">
                            <div className="flex items-center justify-between p-5 border-b border-slate-100">
                                <h3 className="text-lg font-bold text-slate-900">
                                    {actionType === 'APPROVE' ? 'Approve' : actionType === 'REJECT' ? 'Reject' : 'Remarks'}: {kycDocuments[selectedDocIndex].title}
                                </h3>
                                <button onClick={() => setIsRemarksModalOpen(false)} className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors">
                                    <X size={20} />
                                </button>
                            </div>
                            <form onSubmit={handleModalSubmit}>
                                <div className="p-6 space-y-5">
                                    <div>
                                        <label className="block text-sm font-bold text-slate-700 mb-1.5">Internal Remarks</label>
                                        <textarea 
                                            required={actionType === 'REJECT'}
                                            value={tempRemarks}
                                            onChange={(e) => setTempRemarks(e.target.value)}
                                            placeholder={actionType === 'REJECT' ? "Please specify why this is rejected..." : "Add verification notes..."}
                                            className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-sm h-32 resize-none"
                                        />
                                    </div>
                                    <div className="flex items-center gap-2 p-3 bg-blue-50 rounded-xl">
                                        <AlertCircle size={18} className="text-blue-500 shrink-0" />
                                        <p className="text-[10px] text-blue-700 font-bold leading-relaxed">Agent will see these remarks in their profile dashboard once submitted.</p>
                                    </div>
                                </div>
                                <div className="p-5 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
                                    <button 
                                        type="button"
                                        onClick={() => setIsRemarksModalOpen(false)}
                                        className="px-5 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-200 bg-slate-100 rounded-xl transition-colors"
                                    >
                                        Cancel
                                    </button>
                                    <button 
                                        type="submit"
                                        className={`px-5 py-2.5 text-sm font-bold text-white rounded-xl transition-colors shadow-sm ${
                                            actionType === 'APPROVE' ? 'bg-emerald-600 hover:bg-emerald-700' : actionType === 'REJECT' ? 'bg-red-600 hover:bg-red-700' : 'bg-slate-900 hover:bg-slate-800'
                                        }`}
                                    >
                                        Confirm
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            </main>
            
            {/* FILE VIEWER MODAL */}
            {viewingDoc && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/90 backdrop-blur-sm" onClick={() => setViewingDoc(null)}>
                    <div className="relative max-w-5xl w-full h-[90vh] flex flex-col items-center justify-center bg-slate-950 rounded-2xl p-4 border border-slate-800 shadow-2xl" onClick={e => e.stopPropagation()}>
                        <div className="absolute top-4 right-4 flex gap-2 z-10">
                            <a href={viewingDoc.fileUrl} target="_blank" rel="noreferrer" className="p-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-colors border border-slate-700 shadow-sm" title="Open in new tab">
                                <ArrowUpRight size={20} />
                            </a>
                            <button onClick={() => setViewingDoc(null)} className="p-2 bg-slate-800 hover:bg-red-600 hover:text-white hover:border-red-600 text-slate-300 rounded-lg transition-colors border border-slate-700 shadow-sm" title="Close viewer">
                                <X size={20} />
                            </button>
                        </div>
                        
                        <div className="absolute top-4 left-6 z-10">
                            <h3 className="text-white font-bold text-lg bg-slate-900/50 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-700/50 shadow-lg">{viewingDoc.title}</h3>
                        </div>
                        
                        <div className="w-full h-full flex flex-col items-center justify-center rounded-xl overflow-hidden bg-slate-900/50 p-2 border border-slate-800/50 relative">
                            {!viewingDoc.fileUrl ? (
                                <div className="flex flex-col items-center text-slate-500">
                                    <AlertCircle size={48} className="mb-4 text-slate-600" />
                                    <p>No file content available</p>
                                </div>
                            ) : (viewingDoc.fileName && viewingDoc.fileName.toLowerCase().endsWith('.pdf')) ? (
                                <iframe src={viewingDoc.fileUrl} className="w-full h-full rounded-lg bg-white" title={viewingDoc.title} />
                            ) : (
                                <img src={viewingDoc.fileUrl} alt={viewingDoc.title} className="max-w-full max-h-full object-contain rounded-lg drop-shadow-2xl" />
                            )}
                        </div>
                    </div>
                </div>
            )}
            
            <style dangerouslySetInnerHTML={{__html: `
                @keyframes shimmer {
                    100% { transform: translateX(100%); }
                }
                .no-scrollbar::-webkit-scrollbar {
                    display: none;
                }
                .no-scrollbar {
                    -ms-overflow-style: none;
                    scrollbar-width: none;
                }
            `}} />
        </div>
    );
};

export default AgencyDocumentManagement;
