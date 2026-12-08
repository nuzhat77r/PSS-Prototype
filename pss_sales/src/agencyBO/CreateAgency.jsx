import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Header from '../components/Header';
import { 
    FileText, 
    User, 
    MapPin, 
    CreditCard, 
    Settings, 
    PlusCircle,
    ChevronDown,
    Globe,
    Mail,
    ArrowRight,
    Check,
    ChevronLeft,
    X,
    ShieldCheck,
    FileCheck,
    File,
    Search,
    CheckCircle2,
    XCircle,
    Clock,
    Eye,
    RefreshCw,
    ArrowUpRight,
    MessageSquare,
    AlertCircle
} from 'lucide-react';

/* ─────────────────────────────────────────────
   Reusable field wrapper
───────────────────────────────────────────── */
const Field = ({ label, required, children, hint }) => (
    <div className="group">
        <div className="flex items-center justify-between mb-2 ml-0.5">
            <label className="text-[11px] font-semibold text-gray-400 uppercase tracking-widest">{label}</label>
            {required && (
                <span className="text-[9px] font-bold text-rose-500 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-100 uppercase tracking-wider">Required</span>
            )}
        </div>
        {children}
        {hint && <p className="text-[11px] text-gray-400 mt-1.5 ml-0.5">{hint}</p>}
    </div>
);

const inputCls = "w-full px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-900 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-500/8 transition-all placeholder:text-gray-300";
const selectCls = `${inputCls} appearance-none pr-10`;

const SelectWrap = ({ children, icon: Icon }) => (
    <div className="relative">
        {children}
        <div className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5 text-gray-400">
            {Icon && <Icon size={14} />}
            <ChevronDown size={14} />
        </div>
    </div>
);

/* ─────────────────────────────────────────────
   Document Selector  (completely new UI)
───────────────────────────────────────────── */
const docCategories = [
    {
        group: 'Identity',
        docs: [
            { id: 'nic', title: 'National ID Card', description: 'Government issued ID', icon: '🪪' },
            { id: 'passport', title: 'Passport', description: 'International travel doc', icon: '📘' },
            { id: 'agent-pic', title: 'Agent Photo', description: 'Passport size photo', icon: '🖼' },
        ]
    },
    {
        group: 'Business',
        docs: [
            { id: 'trade', title: 'Trade License', description: 'Municipality business license', icon: '🏢' },
            { id: 'tin', title: 'TIN Certificate', description: 'Tax Identification Number', icon: '📄' },
            { id: 'bin', title: 'BIN Certificate', description: 'VAT Business ID Number', icon: '📋' },
            { id: 'dbid', title: 'DBID', description: 'Digital Business ID', icon: '💼' },
        ]
    },
    {
        group: 'Aviation',
        docs: [
            { id: 'cac', title: 'Civil Aviation Cert.', description: 'CAAB authorization license', icon: '✈️' },
            { id: 'iata', title: 'IATA Certificate', description: 'IATA accreditation', icon: '🌐' },
        ]
    },
    {
        group: 'Agreement',
        docs: [
            { id: 'agreement', title: 'Agent Agreement', description: 'Signed SLA & partnership', icon: '📝' },
            { id: 'office', title: 'Office Lease', description: 'Rental / lease agreement', icon: '🏠' },
            { id: 'refs', title: 'References', description: 'Two business references', icon: '👥' },
        ]
    },
];

const allDocs = docCategories.flatMap(c => c.docs);

const DocumentSelector = ({ selected, onChange }) => {
    const [open, setOpen] = useState(false);

    const toggle = (id) => {
        if (selected.includes(id)) onChange(selected.filter(s => s !== id));
        else onChange([...selected, id]);
    };

    const selDocs = allDocs.filter(d => selected.includes(d.id));

    return (
        <div className="space-y-2">
            {/* Pills row */}
            <div className="flex flex-wrap gap-1.5 min-h-[36px] items-center px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl">
                {selDocs.length === 0
                    ? <span className="text-xs text-gray-300 italic">No documents selected</span>
                    : selDocs.map(d => (
                        <span key={d.id} className="inline-flex items-center gap-1 pl-2.5 pr-1 py-0.5 bg-blue-600 text-white rounded-lg text-[10px] font-bold">
                            {d.title}
                            <button onClick={() => toggle(d.id)} className="p-0.5 hover:bg-white/20 rounded transition-colors">
                                <X size={9} strokeWidth={3} />
                            </button>
                        </span>
                    ))
                }
            </div>

            {/* Expand toggle */}
            <button
                type="button"
                onClick={() => setOpen(o => !o)}
                className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-600 hover:text-blue-700 transition-colors"
            >
                <PlusCircle size={13} className={`transition-transform duration-200 ${open ? 'rotate-45' : ''}`} />
                {open ? 'Close' : `Add / remove documents`}
                <span className="text-[10px] font-bold text-gray-400 ml-1">{selected.length} selected</span>
            </button>

            {/* Expandable grid */}
            {open && (
                <div className="border border-gray-200 rounded-xl overflow-hidden bg-white animate-in fade-in slide-in-from-top-1 duration-200">
                    <div className="grid grid-cols-3 divide-x divide-y divide-gray-100">
                        {allDocs.map(doc => {
                            const isSel = selected.includes(doc.id);
                            return (
                                <button
                                    key={doc.id}
                                    type="button"
                                    onClick={() => toggle(doc.id)}
                                    className={`flex items-center justify-between px-3 py-2.5 text-left transition-colors ${isSel ? 'bg-blue-50' : 'hover:bg-gray-50'}`}
                                >
                                    <span className={`text-[11px] font-semibold truncate pr-2 ${isSel ? 'text-blue-700' : 'text-gray-600'}`}>
                                        {doc.title}
                                    </span>
                                    <span className={`shrink-0 w-3.5 h-3.5 rounded-full border flex items-center justify-center transition-all ${isSel ? 'bg-blue-600 border-blue-600' : 'border-gray-300'}`}>
                                        {isSel && <Check size={8} strokeWidth={3} className="text-white" />}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                    <div className="flex items-center justify-between px-3 py-2 bg-gray-50 border-t border-gray-100">
                        <span className="text-[10px] text-gray-400">{selected.length} of {allDocs.length} selected</span>
                        <button
                            type="button"
                            onClick={() => onChange(selected.length === allDocs.length ? [] : allDocs.map(d => d.id))}
                            className="text-[10px] font-bold text-blue-600 hover:underline"
                        >
                            {selected.length === allDocs.length ? 'Clear all' : 'Select all'}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

/* ─────────────────────────────────────────────
   Currency Selector
───────────────────────────────────────────── */
const allCurrencies = ['EUR','GBP','USD','XOF','AED','BDT','CNY','HKD','INR','KWD','LKR','MVR','MYR','NPR','OMR','PKR','QAR','SAR','SGD','THB','UYU','AUD','CAD','JPY','NZD','ZAR'];

const CurrencySelector = ({ selected, onChange }) => {
    const [search, setSearch] = useState('');
    const filtered = allCurrencies.filter(c => c.includes(search.toUpperCase()));

    const toggle = (c) => onChange(selected.includes(c) ? selected.filter(x => x !== c) : [...selected, c]);

    return (
        <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
            {/* Selected */}
            <div className="flex flex-wrap gap-1.5 p-3 min-h-[52px] bg-gray-50/60 border-b border-gray-100">
                {selected.length === 0 && <span className="text-xs text-gray-400 italic self-center">No currencies selected…</span>}
                {selected.map(c => (
                    <span key={c} className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 bg-blue-600 text-white rounded-lg text-[10px] font-bold">
                        {c}
                        <button onClick={() => toggle(c)} className="p-0.5 hover:bg-white/20 rounded transition-colors"><X size={10} strokeWidth={3} /></button>
                    </span>
                ))}
            </div>

            {/* Search */}
            <div className="flex items-center gap-2 px-3 py-2.5 border-b border-gray-100">
                <Search size={14} className="text-gray-400 shrink-0" />
                <input value={search} onChange={e => setSearch(e.target.value)} className="flex-1 text-xs font-medium text-gray-800 outline-none placeholder:text-gray-300" placeholder="Search currency…" />
            </div>

            {/* Grid */}
            <div className="p-3 grid grid-cols-5 gap-1.5 max-h-[200px] overflow-y-auto no-scrollbar">
                {filtered.map(c => {
                    const isSel = selected.includes(c);
                    return (
                        <button
                            key={c}
                            onClick={() => toggle(c)}
                            className={`py-2 rounded-xl text-[11px] font-bold transition-all border ${isSel ? 'bg-blue-600 text-white border-transparent' : 'bg-gray-50 border-transparent text-gray-500 hover:bg-blue-50 hover:text-blue-600'}`}
                        >
                            {c}
                        </button>
                    );
                })}
            </div>

            <div className="flex items-center justify-between px-3 py-2 bg-gray-50 border-t border-gray-100">
                <span className="text-[10px] text-gray-400 font-medium">{selected.length} / {allCurrencies.length} selected</span>
                <button onClick={() => onChange(selected.length === allCurrencies.length ? [] : [...allCurrencies])} className="text-[10px] font-bold text-blue-600 hover:underline">
                    {selected.length === allCurrencies.length ? 'Clear all' : 'Select all'}
                </button>
            </div>
        </div>
    );
};

/* ─────────────────────────────────────────────
   Toggle switch
───────────────────────────────────────────── */
const Toggle = ({ defaultChecked }) => (
    <label className="relative inline-flex items-center cursor-pointer">
        <input type="checkbox" className="sr-only peer" defaultChecked={defaultChecked} />
        <div className="w-11 h-6 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[3px] after:start-[3px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-[18px] after:w-[18px] after:transition-all peer-checked:bg-blue-600"></div>
    </label>
);

/* ─────────────────────────────────────────────
   Section header
───────────────────────────────────────────── */
const SectionHeader = ({ icon: Icon, title, description, color = 'blue' }) => {
    const palette = {
        blue: 'bg-blue-50 text-blue-600',
        emerald: 'bg-emerald-50 text-emerald-600',
        violet: 'bg-violet-50 text-violet-600',
    };
    return (
        <div className="flex items-center gap-4 mb-8 pb-6 border-b border-gray-100">
            <div className={`p-3 rounded-2xl ${palette[color]}`}>
                <Icon size={22} />
            </div>
            <div>
                <h3 className="text-base font-bold text-gray-900 tracking-tight">{title}</h3>
                <p className="text-xs text-gray-400 font-medium mt-0.5">{description}</p>
            </div>
        </div>
    );
};

/* ─────────────────────────────────────────────
   Toggle card (for settings toggles)
───────────────────────────────────────────── */
const ToggleCard = ({ title, subtitle, defaultChecked, accent = 'blue' }) => {
    const bg = accent === 'emerald' ? 'bg-emerald-50/40 border-emerald-100/60' : 'bg-blue-50/40 border-blue-100/60';
    const titleColor = accent === 'emerald' ? 'text-emerald-900' : 'text-gray-900';
    const subtitleColor = accent === 'emerald' ? 'text-emerald-600/70' : 'text-gray-400';
    return (
        <div className={`flex items-center justify-between p-5 rounded-xl border ${bg}`}>
            <div>
                <p className={`text-sm font-semibold ${titleColor}`}>{title}</p>
                <p className={`text-xs mt-0.5 ${subtitleColor}`}>{subtitle}</p>
            </div>
            <Toggle defaultChecked={defaultChecked} />
        </div>
    );
};

/* ─────────────────────────────────────────────
   Main Component
───────────────────────────────────────────── */
const CreateAgency = ({ onBookingClick, onSearchClick, onCashboxClick }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const editData = location.state?.editData || null;
    const agencyCode = editData?.code;

    const [isConfigMode] = useState(location.state?.configMode || false);
    const [activeTab, setActiveTab] = useState(location.state?.configMode ? 'documents' : 'main');

    // Document Management specific state
    const [submittedDocs, setSubmittedDocs] = useState(() => {
        if (!editData?.id) return [];
        const saved = localStorage.getItem(`kycDocuments_${editData.id}`);
        if (saved) return JSON.parse(saved);
        return editData.submittedDocuments || [];
    });

    React.useEffect(() => {
        if (editData?.id) {
            localStorage.setItem(`kycDocuments_${editData.id}`, JSON.stringify(submittedDocs));
        }
    }, [submittedDocs, editData?.id]);

    const [docSearchQuery, setDocSearchQuery] = useState('');
    const [docActiveTab, setDocActiveTab] = useState('ALL');
    const [isRemarksModalOpen, setIsRemarksModalOpen] = useState(false);
    const [selectedDocIndex, setSelectedDocIndex] = useState(null);
    const [tempRemarks, setTempRemarks] = useState('');
    const [actionType, setActionType] = useState(null); // 'APPROVE' | 'REJECT' | 'REMARKS'
    const [viewingDoc, setViewingDoc] = useState(null);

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
                    btnStyle: 'border-blue-200 text-blue-700 bg-blue-50/50 hover:bg-emerald-100/80 hover:border-blue-300'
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

    const handleUpdateDocStatus = (index, newStatus, remarks) => {
        setSubmittedDocs(prev => {
            const newDocs = [...prev];
            if (newDocs[index]) {
                newDocs[index] = { ...newDocs[index], status: newStatus, remarks: remarks || newDocs[index].remarks };
            }
            return newDocs;
        });
    };

    const openRemarksModal = (index, type) => {
        setSelectedDocIndex(index);
        setActionType(type);
        setTempRemarks(submittedDocs[index].remarks || '');
        setIsRemarksModalOpen(true);
    };

    const handleModalSubmit = (e) => {
        e.preventDefault();
        if (actionType === 'APPROVE') {
            handleUpdateDocStatus(selectedDocIndex, 'Verified', tempRemarks);
        } else if (actionType === 'REJECT') {
            handleUpdateDocStatus(selectedDocIndex, 'Rejected', tempRemarks);
        } else {
            handleUpdateDocStatus(selectedDocIndex, submittedDocs[selectedDocIndex].status, tempRemarks);
        }
        setIsRemarksModalOpen(false);
    };

    const filteredDocs = React.useMemo(() => {
        return submittedDocs.filter(doc => {
            const matchesTab = docActiveTab === 'ALL' || doc.status === docActiveTab;
            const matchesSearch = doc.title.toLowerCase().includes(docSearchQuery.toLowerCase());
            return matchesTab && matchesSearch;
        });
    }, [submittedDocs, docActiveTab, docSearchQuery]);

    // Form data state to preserve values across tab switches
    const [formData, setFormData] = useState({
        name: editData?.name || '',
        owner: editData?.owner || '',
        email: editData?.email || '',
        phone: editData?.phone?.replace('+880 ', '') || '',
        mobilePhone: editData?.mobilePhone?.replace('+880 ', '') || '',
        iataNumber: editData?.iataNumber || '',
        registrationNumber: editData?.registrationNumber || '',
        fiscal1: editData?.fiscal1 || '',
        fiscal2: editData?.fiscal2 || '',
        nationalReg1: '',
        nationalReg2: '',
        fiscalId: editData?.owner || '',
        accountNumber: editData?.accountNumber || '',
        contactEmail: editData?.contactEmail || '',
        contactUsername: editData?.contactUsername || '',
        contactPassword: editData?.contactPassword || '',
        contactConfirmPassword: editData?.contactConfirmPassword || '',
        addressType: editData?.addressType || 'Billing',
        address: editData?.address || '',
        district: editData?.district || '',
        country: editData?.country || 'Bangladesh',
        zipCode: editData?.zipCode || '',
        region: editData?.region || 'Select…',
        otherState: '',
        city: editData?.city || 'Select…',
        otherCity: '',
        accountingCode: editData?.accountingCode || '',
        paymentMode: editData?.paymentMode || 'On account',
        billingChannel: editData?.billingChannel || 'Select Channel…',
        insuranceCompany: editData?.insuranceCompany || '',
        insuranceAmount: editData?.insuranceAmount || '',
        reportingFrequency: 'Daily',
        reportingCurrency: 'Taka (BDT)',
        financialRemarks: '',
        airport: editData?.airport || 'DAC - Dhaka',
        defaultLeg: editData?.defaultLeg || 'International',
        publicClassStart: editData?.publicClassStart || 0,
        publicClassEnd: editData?.publicClassEnd || 85,
        itClassLevel: editData?.itClassLevel || '',
        currency: editData?.currency || 'BDT - Bangladeshi Taka',
        createdDate: editData?.createdDate || '',
        alarmSalesman: editData?.owner || '',
        comments: editData?.comments || '',
    });

    const [selectedDocIds, setSelectedDocIds] = useState(['nic','trade','tin','agreement']);
    const [selectedCurrencies, setSelectedCurrencies] = useState(editData?.authorizedCurrencies || ['USD','EUR','BDT','GBP','AED','SAR']);

    const handleInputChange = (field, value) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const allTabs = [
        { id: 'main',       label: 'Main Information',     icon: FileText },
        { id: 'contact',    label: 'Account',               icon: User },
        { id: 'documents',  label: 'Submitted Docs',        icon: FileCheck },
        { id: 'address',    label: 'Address',               icon: MapPin },
        { id: 'financial',  label: 'Financial',             icon: CreditCard },
        { id: 'management', label: 'Management',            icon: Settings },
        { id: 'additional', label: 'Additional',            icon: PlusCircle },
    ];

    const tabs = isConfigMode
        ? allTabs.filter(t => ['documents','address','financial','management','additional'].includes(t.id))
        : allTabs.filter(t => ['main','contact'].includes(t.id));

    const activeTabIndex = tabs.findIndex(t => t.id === activeTab);

    const handleNext = () => {
        if (activeTabIndex < tabs.length - 1) {
            setActiveTab(tabs[activeTabIndex + 1].id);
        } else {
            // Validate required agent credentials
            if (!isConfigMode && (!formData.contactUsername || !formData.contactPassword)) {
                alert('Please provide agent login credentials (Username & Password)');
                setActiveTab('contact');
                return;
            }

            // Persist to localStorage for demo functionality
            const existingAgencies = JSON.parse(localStorage.getItem('pss_agencies') || '[]');
            const existingUsers = JSON.parse(localStorage.getItem('pss_users') || '[]');
            
            const agencyId = editData?.id || `AGN-${Math.floor(1000 + Math.random() * 9000)}`;
            const newAgency = {
                ...formData,
                id: agencyId,
                code: editData?.code || (formData.name ? formData.name.substring(0, 3).toUpperCase() + Math.floor(10 + Math.random() * 90) : 'NEW-AG'),
                balance: editData?.balance || '৳ 0',
                status: editData?.status || 'KYC Pending',
                createdDate: editData?.createdDate || new Date().toISOString().split('T')[0],
                type: formData.type || 'Retail',
                city: formData.city !== 'Select…' ? formData.city : 'Not Specified',
                region: formData.region !== 'Select…' ? formData.region : 'Not Specified',
                // Add agent account credentials
                agentUsername: formData.contactUsername,
                agentPassword: formData.contactPassword,
                agentEmail: formData.contactEmail,
                // Track setup completion status
                setupStatus: editData?.setupStatus || {
                    documents_submitted: false,
                    profile_completed: false,
                    address_added: false,
                    financial_configured: false,
                    management_info: false,
                    additional_info: false,
                    all_completed: false
                },
                requiredDocuments: selectedDocIds,
                submittedDocuments: editData?.submittedDocuments || [],
            };

            console.log('📝 AGENCY BEING SAVED TO LOCALSTORAGE:');
            console.log('  ID:', newAgency.id);
            console.log('  Name:', newAgency.name);
            console.log('  agentUsername:', newAgency.agentUsername, '(length:', newAgency.agentUsername?.length, ')');
            console.log('  agentPassword:', newAgency.agentPassword, '(length:', newAgency.agentPassword?.length, ')');
            console.log('  agentEmail:', newAgency.agentEmail);
            console.log('📝 Full agency object:', newAgency);

            // Create agent user account only on initial creation
            if (!editData && formData.contactUsername && formData.contactPassword) {
                const newAgentUser = {
                    id: `user_agent_${Date.now()}`,
                    username: formData.contactUsername,
                    password: formData.contactPassword,
                    name: formData.contactEmail?.split('@')[0] || formData.owner,
                    email: formData.contactEmail,
                    role: 'AGENCY',
                    agencyId: agencyId,
                    createdAt: new Date().toISOString(),
                    isAgent: true
                };
                existingUsers.push(newAgentUser);
                localStorage.setItem('pss_users', JSON.stringify(existingUsers));
                console.log('✓ Agent User Created:', newAgentUser);
            }

            if (editData) {
                // Update existing
                const index = existingAgencies.findIndex(a => a.id === editData.id);
                if (index !== -1) existingAgencies[index] = newAgency;
                else existingAgencies.push(newAgency);
            } else {
                // Add new agency
                existingAgencies.unshift(newAgency);
            }

            localStorage.setItem('pss_agencies', JSON.stringify(existingAgencies));
            console.log('✓ Agency Saved to localStorage:', newAgency);
            console.log('✓ Total agencies in localStorage:', existingAgencies.length);
            console.log('✓ Full localStorage snapshot:', JSON.parse(localStorage.getItem('pss_agencies')));
            alert(`✓ Agency created successfully!\n\nAgent Login Credentials:\nUsername: ${formData.contactUsername}\nPassword: ${formData.contactPassword}\n\nAgent can now login and complete their portal setup.`);
            navigate('/agencies/list');
        }
    };
    const handleBack = () => {
        if (activeTabIndex > 0) setActiveTab(tabs[activeTabIndex - 1].id);
    };

    const handleApproveAgency = () => {
        const existingAgencies = JSON.parse(localStorage.getItem('pss_agencies') || '[]');
        const index = existingAgencies.findIndex(a => a.id === editData.id);
        if (index !== -1) {
            existingAgencies[index].status = 'Active';
            localStorage.setItem('pss_agencies', JSON.stringify(existingAgencies));
            alert('Agency successfully verified and activated!');
            navigate('/agencies/list');
        }
    };

    const isLast = activeTabIndex === tabs.length - 1;

    return (
        <>
        <div className="min-h-screen bg-gray-50/60 pb-24">
            <Header onSearchClick={onSearchClick} onBookingClick={onBookingClick} onCashboxClick={onCashboxClick} activeTab="agencies" />

            {/* ── Sticky top bar ── */}
            <div className="bg-white border-b border-gray-100 sticky top-0 z-30 shadow-sm shadow-gray-100/60">
                <div className="container py-3.5">
                    <div className="flex items-center justify-between">
                        {/* Left */}
                        <div className="flex items-center gap-5">
                            <button onClick={() => navigate(-1)} className="p-2.5 bg-gray-50 hover:bg-gray-100 rounded-xl text-gray-500 border border-gray-100 transition-all group">
                                <ChevronLeft size={20} className="group-hover:-translate-x-0.5 transition-transform" />
                            </button>
                            <div>
                                <div className="flex items-center gap-2.5 mb-0.5">
                                    <h1 className="text-lg font-bold text-gray-900">
                                        {isConfigMode ? 'Configure Agency' : editData ? 'Edit Agency' : 'Register New Agency'}
                                    </h1>
                                    <span className="px-2.5 py-0.5 bg-blue-50 text-blue-600 rounded-full text-[9px] font-black uppercase tracking-widest border border-blue-100">
                                        {editData ? agencyCode : 'Partner Program'}
                                    </span>
                                </div>
                                <p className="text-[11px] text-gray-400 font-medium">
                                    Step {activeTabIndex + 1} of {tabs.length} — {tabs[activeTabIndex]?.label}
                                </p>
                            </div>
                        </div>

                        {/* Right */}
                        <div className="flex items-center gap-3">
                            {editData?.status === 'Under Review' && isConfigMode && (
                                <button
                                    onClick={handleApproveAgency}
                                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-widest text-emerald-700 bg-emerald-100 hover:bg-emerald-200 transition-all active:scale-95 group"
                                >
                                    <ShieldCheck size={15} />
                                    Verify Agency
                                </button>
                            )}
                            {activeTabIndex > 0 && (
                                <button onClick={handleBack} className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-gray-500 uppercase tracking-widest hover:text-gray-900 transition-colors group">
                                    <ChevronLeft size={16} className="group-hover:-translate-x-0.5 transition-transform" />
                                    Back
                                </button>
                            )}
                            <button onClick={() => navigate('/agencies/list')} className="px-4 py-2 text-xs font-bold text-gray-400 uppercase tracking-widest hover:text-gray-700 transition-colors">
                                Cancel
                            </button>
                            <button
                                onClick={handleNext}
                                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-widest text-white transition-all active:scale-95 group ${isLast ? 'bg-blue-600 hover:bg-blue-700' : 'bg-gray-800 hover:bg-gray-900'}`}
                            >
                                {isLast ? (isConfigMode ? 'Save Config' : 'Complete') : 'Next Step'}
                                <ArrowRight size={15} className="group-hover:translate-x-0.5 transition-transform" />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Tab bar */}
                <div className="container">
                    <div className="flex items-center gap-8 overflow-x-auto no-scrollbar">
                        {tabs.map((tab, index) => {
                            const Icon = tab.icon;
                            const isActive = activeTab === tab.id;
                            const isPast = activeTabIndex > index;
                            return (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`relative py-3.5 flex items-center gap-2.5 min-w-max transition-all ${isActive ? 'text-blue-600' : 'text-gray-400 hover:text-gray-600'}`}
                                >
                                    <div className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all ${isActive ? 'bg-blue-600 text-white' : isPast ? 'bg-emerald-100 text-emerald-600' : 'bg-gray-100 text-gray-400'}`}>
                                        {isPast ? <Check size={12} strokeWidth={3} /> : <Icon size={12} />}
                                    </div>
                                    <span className="text-[11px] font-bold tracking-tight">{tab.label}</span>
                                    {isActive && <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-blue-600 rounded-t-full" />}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* ── Content ── */}
            <div className="container mt-8">
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                    <div className="p-7">

                        {/* ══ MAIN TAB ══ */}
                        {activeTab === 'main' && (
                            <div className="animate-in fade-in slide-in-from-bottom-3 duration-400">
                                <SectionHeader icon={FileText} title="Main Agency Information" description="Define core legal and business records for your new partner." />
                                <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-14 gap-y-6">
                                    {/* Left */}
                                    <div className="space-y-5">
                                        <Field label="Agency Name" required>
                                            <input type="text" value={formData.name} onChange={(e) => handleInputChange('name', e.target.value)} className={inputCls} placeholder="e.g. Skyline Travel Solutions Ltd." />
                                        </Field>
                                        <Field label="Administrative Name">
                                            <input type="text" value={formData.owner} onChange={(e) => handleInputChange('owner', e.target.value)} className={inputCls} placeholder="Primary person in charge" />
                                        </Field>
                                        <Field label="Email">
                                            <div className="relative">
                                                <input type="email" value={formData.email} onChange={(e) => handleInputChange('email', e.target.value)} className={`${inputCls} pr-10`} placeholder="accounts@skyline-travel.com" />
                                                <Mail size={15} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-300" />
                                            </div>
                                        </Field>
                                        <div className="grid grid-cols-2 gap-5">
                                            <Field label="Office Phone">
                                                <div className="flex gap-2">
                                                    <div className="shrink-0 w-14 flex items-center justify-center text-xs font-bold text-gray-500 bg-gray-50 border border-gray-200 rounded-xl">+880</div>
                                                    <input type="text" value={formData.phone} onChange={(e) => handleInputChange('phone', e.target.value)} className={inputCls} />
                                                </div>
                                            </Field>
                                            <Field label="Mobile Phone">
                                                <div className="flex gap-2">
                                                    <div className="shrink-0 w-14 flex items-center justify-center text-xs font-bold text-gray-500 bg-gray-50 border border-gray-200 rounded-xl">+880</div>
                                                    <input type="text" value={formData.mobilePhone} onChange={(e) => handleInputChange('mobilePhone', e.target.value)} className={inputCls} />
                                                </div>
                                            </Field>
                                        </div>
                                        <div className="grid grid-cols-2 gap-5">
                                            <Field label="IATA Number">
                                                <input type="text" value={formData.iataNumber} onChange={(e) => handleInputChange('iataNumber', e.target.value)} className={inputCls} placeholder="7-digit code" />
                                            </Field>
                                            <Field label="Country Reg. Number">
                                                <input type="text" value={formData.registrationNumber} onChange={(e) => handleInputChange('registrationNumber', e.target.value)} className={inputCls} placeholder="Country ID" />
                                            </Field>
                                        </div>
                                    </div>

                                    {/* Right */}
                                    <div className="space-y-5">
                                        <div className="grid grid-cols-2 gap-5">
                                            <Field label="Fiscal Number 1">
                                                <input type="text" value={formData.fiscal1} onChange={(e) => handleInputChange('fiscal1', e.target.value)} className={inputCls} placeholder="ID One" />
                                            </Field>
                                            <Field label="Fiscal Number 2">
                                                <input type="text" value={formData.fiscal2} onChange={(e) => handleInputChange('fiscal2', e.target.value)} className={inputCls} placeholder="ID Two" />
                                            </Field>
                                        </div>
                                        <div className="grid grid-cols-2 gap-5">
                                            <Field label="National Reg. No. 1">
                                                <input type="text" value={formData.nationalReg1} onChange={(e) => handleInputChange('nationalReg1', e.target.value)} className={inputCls} placeholder="National ID 1" />
                                            </Field>
                                            <Field label="National Reg. No. 2">
                                                <input type="text" value={formData.nationalReg2} onChange={(e) => handleInputChange('nationalReg2', e.target.value)} className={inputCls} placeholder="National ID 2" />
                                            </Field>
                                        </div>
                                        <div className="grid grid-cols-2 gap-5">
                                            <Field label="Fiscal Identification">
                                                <input type="text" value={formData.fiscalId} onChange={(e) => handleInputChange('fiscalId', e.target.value)} className={inputCls} placeholder="Fiscal ID" />
                                            </Field>
                                            <Field label="Account Number">
                                                <input type="text" value={formData.accountNumber} onChange={(e) => handleInputChange('accountNumber', e.target.value)} className={`${inputCls} font-bold text-blue-600`} placeholder="ACC-0000" />
                                            </Field>
                                        </div>
                                    </div>
                                </div>

                            </div>
                        )}

                        {/* ══ CONTACT TAB ══ */}
                        {activeTab === 'contact' && (
                            <div className="animate-in fade-in slide-in-from-bottom-3 duration-400">
                                <SectionHeader icon={User} title="Account Information" description="Register the primary administrative user for this agency account." />
                                <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-14 gap-y-6">
                                    <div className="space-y-5">
                                        <Field label="Account Email">
                                            <div className="relative">
                                                <input type="email" value={formData.contactEmail} onChange={(e) => handleInputChange('contactEmail', e.target.value)} className={`${inputCls} pr-10`} placeholder="primary.contact@agency.com" />
                                                <Mail size={15} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-300" />
                                            </div>
                                        </Field>
                                        <Field label="Login / Username">
                                            <div className="relative">
                                                <input type="text" value={formData.contactUsername} onChange={(e) => handleInputChange('contactUsername', e.target.value)} className={`${inputCls} pr-10`} placeholder="Create username" />
                                                <User size={15} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-300" />
                                            </div>
                                        </Field>
                                        <Field label="Password">
                                            <input type="password" value={formData.contactPassword} onChange={(e) => handleInputChange('contactPassword', e.target.value)} className={inputCls} placeholder="••••••••" />
                                        </Field>
                                        <Field label="Confirm Password">
                                            <input type="password" value={formData.contactConfirmPassword} onChange={(e) => handleInputChange('contactConfirmPassword', e.target.value)} className={inputCls} placeholder="••••••••" />
                                        </Field>
                                    </div>
                                    <div>
                                        <Field label="Required Documents" hint="Select all documents this agency must submit for onboarding.">
                                            <DocumentSelector selected={selectedDocIds} onChange={setSelectedDocIds} />
                                        </Field>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ══ DOCUMENTS TAB ══ */}
                        {activeTab === 'documents' && (
                            <div className="animate-in fade-in slide-in-from-bottom-3 duration-400">
                                <SectionHeader icon={FileCheck} title="Document Verification" description="Review and verify documents uploaded by the agent." color="emerald" />
                                
                                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col mt-6">
                                    <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-slate-50/50">
                                        <div className="flex items-center gap-2">
                                            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest text-gray-500">Submitted Documents</h3>
                                            <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">
                                                {filteredDocs.length}
                                            </span>
                                        </div>
                                        
                                        <div className="flex flex-col sm:flex-row items-center gap-3 w-full lg:w-auto">
                                            <div className="flex p-1 bg-slate-200/60 rounded-xl w-full sm:w-auto overflow-x-auto no-scrollbar">
                                                {['ALL', 'Verified', 'IN PROGRESS', 'PENDING', 'Rejected'].map((tab) => (
                                                    <button
                                                        key={tab}
                                                        onClick={() => setDocActiveTab(tab)}
                                                        className={`flex-1 sm:flex-none px-3 py-1 rounded-lg text-[10px] font-bold transition-all whitespace-nowrap ${
                                                            docActiveTab === tab 
                                                            ? 'bg-white text-slate-900 shadow-sm' 
                                                            : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200'
                                                        }`}
                                                    >
                                                        {tab === 'ALL' ? 'All' : tab.charAt(0) + tab.slice(1).toLowerCase()}
                                                    </button>
                                                ))}
                                            </div>

                                            <div className="relative w-full sm:w-48">
                                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                                <input 
                                                    type="text" 
                                                    placeholder="Search docs..." 
                                                    value={docSearchQuery}
                                                    onChange={(e) => setDocSearchQuery(e.target.value)}
                                                    className="w-full pl-8 pr-4 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all placeholder:font-normal"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="p-4 bg-slate-50/50">
                                        {filteredDocs.length > 0 ? (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                                                {filteredDocs.map((doc, index) => {
                                                    const statusConf = getStatusConfig(doc.status);
                                                    const StatusIcon = statusConf.icon;

                                                    return (
                                                        <div key={index} className={`bg-white rounded-xl border ${statusConf.cardBorder} ${statusConf.cardHover} transition-all duration-300 hover:-translate-y-1 hover:shadow-lg flex flex-col relative pl-4 p-3 shadow-sm group cursor-pointer`}>
                                                            <div className={`absolute left-0 top-0 bottom-0 w-1 ${statusConf.leftAccent} group-hover:w-1.5 transition-all duration-300 rounded-l-xl`}></div>
                                                            <div className="flex items-start gap-3 mb-3">
                                                                <div className={`p-2 rounded-lg shrink-0 ${statusConf.iconBg} ${statusConf.iconColor} transition-transform duration-300 group-hover:scale-110`}>
                                                                    <FileText size={16} strokeWidth={1.5} />
                                                                </div>
                                                                <div className="flex-1 min-w-0">
                                                                    <div className="flex items-center gap-2">
                                                                        <h4 className="text-xs font-bold text-slate-900 truncate group-hover:text-blue-600 transition-colors">{doc.title}</h4>
                                                                        {doc.remarks && (
                                                                            <div className="relative group/tooltip inline-block shrink-0">
                                                                                <MessageSquare size={12} className={`${statusConf.iconColor} cursor-help`} />
                                                                                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2 bg-slate-900 text-white text-[10px] rounded-lg opacity-0 invisible group-hover/tooltip:opacity-100 group-hover/tooltip:visible transition-all z-10 font-medium leading-relaxed pointer-events-none shadow-xl border border-slate-700">
                                                                                    {doc.remarks}
                                                                                    <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900"></div>
                                                                                </div>
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                    <p className="text-[10px] text-slate-500 line-clamp-1 mt-0.5">{doc.description}</p>
                                                                </div>
                                                            </div>

                                                            <div className="grid grid-cols-2 gap-2 mb-3 mt-auto">
                                                                {doc.details?.map((detail, dIndex) => (
                                                                    <div key={dIndex} className="bg-slate-50 p-2 rounded-lg border border-slate-100 group-hover:bg-white group-hover:border-slate-200 transition-colors">
                                                                        <p className="text-[8px] text-slate-400 font-semibold uppercase tracking-wider truncate">{detail.label}</p>
                                                                        <p className="text-[10px] text-slate-700 font-bold truncate mt-0.5">{detail.value}</p>
                                                                    </div>
                                                                ))}
                                                            </div>

                                                            <div className="mt-auto pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                                                                <div className="flex items-center gap-2">
                                                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[8px] font-bold border ${statusConf.badgeBg} ${statusConf.badgeText} ${statusConf.badgeBorder} uppercase tracking-wider`}>
                                                                        <StatusIcon size={10} strokeWidth={2.5} />
                                                                        {doc.status}
                                                                    </span>
                                                                </div>

                                                                <div className="flex items-center gap-1">
                                                                    {doc.fileUrl && (
                                                                        <button 
                                                                            onClick={(e) => { e.stopPropagation(); setViewingDoc(doc); }}
                                                                            className={`inline-flex items-center gap-1 px-2 py-1 border rounded text-[10px] font-bold transition-all shadow-sm ${statusConf.btnStyle}`}
                                                                            title="View Document"
                                                                        >
                                                                            <Eye size={12} />
                                                                        </button>
                                                                    )}
                                                                    
                                                                    {doc.status !== 'Verified' && (
                                                                        <button 
                                                                            onClick={(e) => { e.stopPropagation(); openRemarksModal(index, 'APPROVE'); }}
                                                                            className={`inline-flex items-center gap-1 px-2 py-1 border border-emerald-200 text-emerald-700 bg-emerald-50/50 hover:bg-emerald-600 hover:text-white rounded text-[10px] font-bold transition-all shadow-sm`}
                                                                            title="Approve"
                                                                        >
                                                                            <Check size={12} />
                                                                        </button>
                                                                    )}
                                                                    
                                                                    <button 
                                                                        onClick={(e) => { e.stopPropagation(); openRemarksModal(index, 'REJECT'); }}
                                                                        className={`inline-flex items-center gap-1 px-2 py-1 border border-red-200 text-red-700 bg-red-50/50 hover:bg-red-600 hover:text-white rounded text-[10px] font-bold transition-all shadow-sm`}
                                                                        title="Reject"
                                                                    >
                                                                        <X size={12} />
                                                                    </button>

                                                                    <button 
                                                                        onClick={(e) => { e.stopPropagation(); openRemarksModal(index, 'REMARKS'); }}
                                                                        className={`inline-flex items-center gap-1 px-2 py-1 border border-amber-200 text-amber-700 bg-amber-50/50 hover:bg-amber-600 hover:text-white rounded text-[10px] font-bold transition-all shadow-sm`}
                                                                        title="Add Remarks"
                                                                    >
                                                                        <MessageSquare size={12} />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        ) : (
                                            <div className="p-12 text-center">
                                                <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-white border border-slate-100 shadow-sm mb-4">
                                                    <Search className="text-slate-400" size={24} />
                                                </div>
                                                <h3 className="text-sm font-bold text-slate-900 mb-1">No documents found</h3>
                                                <p className="text-xs text-slate-500 max-w-xs mx-auto">Try adjusting your filters or search query.</p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ══ ADDRESS TAB ══ */}
                        {activeTab === 'address' && (
                            <div className="animate-in fade-in slide-in-from-bottom-3 duration-400">
                                <SectionHeader icon={MapPin} title="Address Information" description="Specify the physical location and billing jurisdiction of the agency." />
                                <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-14 gap-y-6">
                                    <div className="space-y-5">
                                        <Field label="Address Type">
                                            <SelectWrap>
                                                <select value={formData.addressType} onChange={(e) => handleInputChange('addressType', e.target.value)} className={selectCls}>
                                                    <option>Billing</option>
                                                    <option>Mailing</option>
                                                    <option>Shipping</option>
                                                </select>
                                            </SelectWrap>
                                        </Field>
                                        <Field label="Address" required>
                                            <textarea rows={3} value={formData.address} onChange={(e) => handleInputChange('address', e.target.value)} className={`${inputCls} resize-none`} placeholder="House / Street / Building details" />
                                        </Field>
                                        <Field label="District">
                                            <input type="text" value={formData.district} onChange={(e) => handleInputChange('district', e.target.value)} className={inputCls} placeholder="District name" />
                                        </Field>
                                    </div>
                                    <div className="space-y-5">
                                        <div className="grid grid-cols-2 gap-5">
                                            <Field label="Country" required>
                                                <SelectWrap>
                                                    <select value={formData.country} onChange={(e) => handleInputChange('country', e.target.value)} className={selectCls}>
                                                        <option>Bangladesh</option>
                                                        <option>India</option>
                                                        <option>USA</option>
                                                        <option>UK</option>
                                                    </select>
                                                </SelectWrap>
                                            </Field>
                                            <Field label="ZIP Code">
                                                <input type="text" value={formData.zipCode} onChange={(e) => handleInputChange('zipCode', e.target.value)} className={inputCls} placeholder="e.g. 1206" />
                                            </Field>
                                        </div>
                                        <div className="grid grid-cols-2 gap-5">
                                            <Field label="State">
                                                <SelectWrap>
                                                    <select value={formData.region} onChange={(e) => handleInputChange('region', e.target.value)} className={selectCls}>
                                                        <option>Select…</option>
                                                        <option>Dhaka</option>
                                                        <option>Chittagong</option>
                                                    </select>
                                                </SelectWrap>
                                            </Field>
                                            <Field label="Other State">
                                                <input type="text" value={formData.otherState} onChange={(e) => handleInputChange('otherState', e.target.value)} className={inputCls} placeholder="Manual entry" />
                                            </Field>
                                        </div>
                                        <div className="grid grid-cols-2 gap-5">
                                            <Field label="City">
                                                <SelectWrap>
                                                    <select value={formData.city} onChange={(e) => handleInputChange('city', e.target.value)} className={selectCls}>
                                                        <option>Select…</option>
                                                        <option>Dhaka City</option>
                                                        <option>Uttara</option>
                                                        <option>Gulshan</option>
                                                    </select>
                                                </SelectWrap>
                                            </Field>
                                            <Field label="Other City">
                                                <input type="text" value={formData.otherCity} onChange={(e) => handleInputChange('otherCity', e.target.value)} className={inputCls} placeholder="Manual entry" />
                                            </Field>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ══ FINANCIAL TAB ══ */}
                        {activeTab === 'financial' && (
                            <div className="animate-in fade-in slide-in-from-bottom-3 duration-400">
                                <SectionHeader icon={CreditCard} title="Financial Information" description="Configure accounting codes, credit limits, and reporting preferences." />
                                <div className="space-y-10">
                                    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                                        <Field label="Customer Accounting Code">
                                            <input type="text" value={formData.accountingCode} onChange={(e) => handleInputChange('accountingCode', e.target.value)} className={inputCls} placeholder="Internal Ref" />
                                        </Field>
                                        <Field label="Payment Mode" required>
                                            <SelectWrap>
                                                <select value={formData.paymentMode} onChange={(e) => handleInputChange('paymentMode', e.target.value)} className={selectCls}>
                                                    <option>On account</option>
                                                    <option>Cash down</option>
                                                </select>
                                            </SelectWrap>
                                        </Field>
                                        <Field label="Billing Channel" required>
                                            <SelectWrap>
                                                <select value={formData.billingChannel} onChange={(e) => handleInputChange('billingChannel', e.target.value)} className={selectCls}>
                                                    <option>Select Channel…</option>
                                                    <option>GDS</option>
                                                    <option>Direct Web</option>
                                                    <option>API</option>
                                                </select>
                                            </SelectWrap>
                                        </Field>
                                    </div>

                                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                                        <Field label="Insurance Company">
                                            <input type="text" value={formData.insuranceCompany} onChange={(e) => handleInputChange('insuranceCompany', e.target.value)} className={inputCls} placeholder="Insurance Partner" />
                                        </Field>
                                        <Field label="Insurance Amount">
                                            <div className="relative">
                                                <input type="text" value={formData.insuranceAmount} onChange={(e) => handleInputChange('insuranceAmount', e.target.value)} className={`${inputCls} pr-10`} placeholder="0.00" />
                                                <CreditCard size={15} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-300" />
                                            </div>
                                        </Field>
                                    </div>

                                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-14 gap-y-6">
                                        <div className="space-y-5">
                                            <Field label="Reporting Frequency">
                                                <SelectWrap>
                                                    <select value={formData.reportingFrequency} onChange={(e) => handleInputChange('reportingFrequency', e.target.value)} className={selectCls}>
                                                        <option>Daily</option>
                                                        <option>Fortnightly</option>
                                                        <option>Manually</option>
                                                        <option>Weekly</option>
                                                        <option>Monthly</option>
                                                    </select>
                                                </SelectWrap>
                                            </Field>
                                            <ToggleCard title="Currency-Specific Reporting" subtitle="Generate distinct reports per transaction currency." />
                                        </div>
                                        <div className="space-y-5">
                                            <Field label="Reporting Currency">
                                                <SelectWrap icon={Globe}>
                                                    <select value={formData.reportingCurrency} onChange={(e) => handleInputChange('reportingCurrency', e.target.value)} className={selectCls}>
                                                        <option>Euro (EUR)</option>
                                                        <option>Dollar (USD)</option>
                                                        <option>Taka (BDT)</option>
                                                    </select>
                                                </SelectWrap>
                                            </Field>
                                            <ToggleCard title="Enable Credit Limits" subtitle="Activate credit management for this partner." defaultChecked accent="emerald" />
                                        </div>
                                    </div>

                                    <Field label="Financial Remarks">
                                        <textarea rows={3} value={formData.financialRemarks} onChange={(e) => handleInputChange('financialRemarks', e.target.value)} className={`${inputCls} resize-none`} placeholder="Additional financial context or special instructions…" />
                                    </Field>
                                </div>
                            </div>
                        )}

                        {/* ══ MANAGEMENT TAB ══ */}
                        {activeTab === 'management' && (
                            <div className="animate-in fade-in slide-in-from-bottom-3 duration-400">
                                <SectionHeader icon={Settings} title="Management Configuration" description="Define access levels, operational settings, and currency permissions." />
                                <div className="grid grid-cols-1 xl:grid-cols-2 gap-12">
                                    {/* Left */}
                                    <div>
                                        <div className="flex items-center gap-2 mb-6">
                                            <div className="w-1 h-5 bg-blue-500 rounded-full" />
                                            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-widest">Operational Settings</span>
                                        </div>
                                        <div className="space-y-5">
                                            <div className="grid grid-cols-2 gap-5">
                                                <Field label="Airport" required>
                                                    <SelectWrap>
                                                        <select value={formData.airport} onChange={(e) => handleInputChange('airport', e.target.value)} className={selectCls}>
                                                            <option>DAC - Dhaka</option>
                                                            <option>CGP - Chittagong</option>
                                                            <option>ZYL - Sylhet</option>
                                                        </select>
                                                    </SelectWrap>
                                                </Field>
                                                <Field label="Default Leg">
                                                    <SelectWrap>
                                                        <select value={formData.defaultLeg} onChange={(e) => handleInputChange('defaultLeg', e.target.value)} className={selectCls}>
                                                            <option>International</option>
                                                            <option>Domestic</option>
                                                            <option>Mixed</option>
                                                        </select>
                                                    </SelectWrap>
                                                </Field>
                                            </div>
                                            <Field label="Public Class Level" required>
                                                <div className="flex items-center gap-3">
                                                    <input type="number" value={formData.publicClassStart} onChange={(e) => handleInputChange('publicClassStart', e.target.value)} className={inputCls} />
                                                    <div className="w-5 h-px bg-gray-200 shrink-0" />
                                                    <input type="number" value={formData.publicClassEnd} onChange={(e) => handleInputChange('publicClassEnd', e.target.value)} className={inputCls} />
                                                </div>
                                            </Field>
                                            <Field label="IT Class Level">
                                                <input type="text" value={formData.itClassLevel} onChange={(e) => handleInputChange('itClassLevel', e.target.value)} className={inputCls} placeholder="Enter alphanumeric code" />
                                            </Field>
                                        </div>
                                    </div>

                                    {/* Right */}
                                    <div>
                                        <div className="flex items-center gap-2 mb-6">
                                            <div className="w-1 h-5 bg-emerald-500 rounded-full" />
                                            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-widest">Currency & Exchange</span>
                                        </div>
                                        <div className="space-y-5">
                                            <Field label="Default Currency" required>
                                                <SelectWrap icon={Globe}>
                                                    <select value={formData.currency} onChange={(e) => handleInputChange('currency', e.target.value)} className={selectCls}>
                                                        <option>BDT - Bangladeshi Taka</option>
                                                        <option>USD - US Dollar</option>
                                                        <option>EUR - Euro</option>
                                                        <option>GBP - British Pound</option>
                                                    </select>
                                                </SelectWrap>
                                            </Field>
                                            <Field label="Authorized Sales Currencies" required hint="Selected currencies will be available for ticketing and reporting.">
                                                <CurrencySelector selected={selectedCurrencies} onChange={setSelectedCurrencies} />
                                            </Field>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ══ ADDITIONAL TAB ══ */}
                        {activeTab === 'additional' && (
                            <div className="animate-in fade-in slide-in-from-bottom-3 duration-400">
                                <SectionHeader icon={PlusCircle} title="Additional Information" description="Capture secondary business records and administrative notes." />
                                <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-14 gap-y-6">
                                    <div className="space-y-5">
                                        <Field label="Foundation Date">
                                            <input type="date" value={formData.createdDate} onChange={(e) => handleInputChange('createdDate', e.target.value)} className={inputCls} />
                                        </Field>
                                        <Field label="Alarm Salesman">
                                            <input type="text" value={formData.alarmSalesman} onChange={(e) => handleInputChange('alarmSalesman', e.target.value)} className={inputCls} placeholder="Salesman name or ID" />
                                        </Field>
                                    </div>
                                    <div className="space-y-5">
                                        <Field label="Comments">
                                            <textarea rows={4} value={formData.comments} onChange={(e) => handleInputChange('comments', e.target.value)} className={`${inputCls} resize-none`} placeholder="Additional administrative notes or background information…" />
                                        </Field>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>

        {/* REMARKS MODAL */}
        {isRemarksModalOpen && (
            <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden transform transition-all">
                    <div className="flex items-center justify-between p-5 border-b border-slate-100">
                        <h3 className="text-lg font-bold text-slate-900">
                            {actionType === 'APPROVE' ? 'Approve' : actionType === 'REJECT' ? 'Reject' : 'Remarks'}: {submittedDocs[selectedDocIndex]?.title}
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
                        <h3 className="text-white font-bold text-xs bg-slate-900/50 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-700/50 shadow-lg">{viewingDoc.title}</h3>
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
            .no-scrollbar::-webkit-scrollbar { display: none; }
            .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        `}} />
        </>
    );
};

export default CreateAgency;