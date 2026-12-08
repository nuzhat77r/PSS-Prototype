import React, { useState, useMemo, useEffect } from 'react';
import { 
    User, Mail, Phone, MapPin, Globe, ShieldCheck, 
    FileText, CheckCircle2, Clock, Upload, Eye, 
    RefreshCw, Building2, BadgeCheck, Coins, Wallet,
    ChevronRight, MoreVertical, Search, Bell, Menu,
    AlertCircle, Plus, X, ArrowUpRight, Check, MessageSquare, XCircle,
    Settings, Calendar, BookOpen, CreditCard, ChevronDown
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import { useAuth } from '../utils/AuthContext';
import { API_URL } from '../services/apiBase';

/* ─────────────────────────────────────────────
   Reusable UI Components from CreateAgency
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

const Toggle = ({ defaultChecked }) => (
    <label className="relative inline-flex items-center cursor-pointer">
        <input type="checkbox" className="sr-only peer" defaultChecked={defaultChecked} />
        <div className="w-11 h-6 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[3px] after:start-[3px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-[18px] after:w-[18px] after:transition-all peer-checked:bg-blue-600"></div>
    </label>
);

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

const allCurrencies = ['EUR','GBP','USD','XOF','AED','BDT','CNY','HKD','INR','KWD','LKR','MVR','MYR','NPR','OMR','PKR','QAR','SAR','SGD','THB','UYU','AUD','CAD','JPY','NZD','ZAR'];

const CurrencySelector = ({ selected, onChange }) => {
    const [search, setSearch] = useState('');
    const filtered = allCurrencies.filter(c => c.includes(search.toUpperCase()));

    const toggle = (c) => onChange(selected.includes(c) ? selected.filter(x => x !== c) : [...selected, c]);

    return (
        <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
            <div className="flex flex-wrap gap-1.5 p-3 min-h-[52px] bg-gray-50/60 border-b border-gray-100">
                {selected.length === 0 && <span className="text-xs text-gray-400 italic self-center">No currencies selected…</span>}
                {selected.map(c => (
                    <span key={c} className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 bg-blue-600 text-white rounded-lg text-[10px] font-bold">
                        {c}
                        <button onClick={() => toggle(c)} className="p-0.5 hover:bg-white/20 rounded transition-colors"><X size={10} strokeWidth={3} /></button>
                    </span>
                ))}
            </div>
            <div className="flex items-center gap-2 px-3 py-2.5 border-b border-gray-100">
                <Search size={14} className="text-gray-400 shrink-0" />
                <input value={search} onChange={e => setSearch(e.target.value)} className="flex-1 text-xs font-medium text-gray-800 outline-none placeholder:text-gray-300" placeholder="Search currency…" />
            </div>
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

const AgentProfile = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const agencyId = user?.agencyId || user?.id || 'AGT-7842';
    
    const [mainTab, setMainTab] = useState('Documents');
    const [agencyData, setAgencyData] = useState(null);
    const [updatedFields, setUpdatedFields] = useState({});

    const [kycDocuments, setKycDocuments] = useState([]);

    const profileInfo = [
        { label: 'Agent ID', value: agencyId || 'Unknown ID', icon: MapPin },
        { label: 'Role', value: agencyData?.owner ? 'Owner' : 'General Manager', icon: Settings },
        { label: 'Joined', value: agencyData?.createdAt ? new Date(agencyData.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : 'Recently', icon: Calendar },
        { label: 'Email', value: agencyData?.email || user?.email || 'N/A', icon: Mail },
        { label: 'Phone', value: agencyData?.phone || user?.phone || 'N/A', icon: Phone },
        { label: 'IATA Code', value: agencyData?.iataCode || 'Pending', icon: BookOpen },
        { label: 'Privileged Currency', value: 'USD', icon: Wallet },
    ];

    useEffect(() => {
        const loadData = async () => {
            const agencies = JSON.parse(localStorage.getItem('pss_agencies') || '[]');
            let agency = agencies.find(a => a.id === agencyId);
            
            if (!agency) {
                try {
                    const response = await fetch(`${API_URL}/agencies/${agencyId}`);
                    if (response.ok) {
                        agency = await response.json();
                    }
                } catch (err) {
                    console.error('Failed to fetch agency from API:', err);
                }
            }
            
            if (agency) {
                setAgencyData(agency);
                setUpdatedFields({
                  addressType: agency.addressType || 'Billing',
                  address: agency.address || '',
                  district: agency.district || '',
                  country: agency.country || 'Bangladesh',
                  zipCode: agency.zipCode || '',
                  region: agency.region || '',
                  otherState: agency.otherState || '',
                  city: agency.city || '',
                  otherCity: agency.otherCity || '',

                  accountingCode: agency.accountingCode || '',
                  paymentMode: agency.paymentMode || 'On account',
                  billingChannel: agency.billingChannel || 'GDS',
                  insuranceCompany: agency.insuranceCompany || '',
                  insuranceAmount: agency.insuranceAmount || '',
                  reportingFrequency: agency.reportingFrequency || 'Daily',
                  reportingCurrency: agency.reportingCurrency || 'Euro (EUR)',
                  financialRemarks: agency.financialRemarks || '',

                  airport: agency.airport || 'DAC - Dhaka',
                  defaultLeg: agency.defaultLeg || 'International',
                  publicClassStart: agency.publicClassStart || '',
                  publicClassEnd: agency.publicClassEnd || '',
                  itClassLevel: agency.itClassLevel || '',
                  currency: agency.currency || 'USD - US Dollar',
                });

                const reqDocs = agency.requiredDocuments || ['nic', 'trade', 'tin', 'agreement'];
                const saved = localStorage.getItem(`kycDocuments_${agencyId}`);
                if (saved) {
                    setKycDocuments(JSON.parse(saved));
                } else {
                    const docIdToDetails = {
                        'nic': { title: 'National Identification Card', description: 'Government issued ID card', details: [{ label: 'Required for', value: 'Identity Verification' }] },
                        'cac': { title: 'Civil Aviation Certificate', description: 'CAAB authorization license', details: [{ label: 'Required for', value: 'Aviation Compliance' }] },
                        'iata': { title: 'IATA Certificate', description: 'International Air Transport Association accreditation', details: [{ label: 'Required for', value: 'International Standards' }] },
                        'trade': { title: 'Trade License', description: 'Local municipality business license', details: [{ label: 'Required for', value: 'Business Operations' }] },
                        'tin': { title: 'TIN Certificate', description: 'Tax Identification Number', details: [{ label: 'Required for', value: 'Tax Compliance' }] },
                        'bin': { title: 'BIN Certificate', description: 'Business Identification Number for VAT', details: [{ label: 'Required for', value: 'VAT Registration' }] },
                        'agent-pic': { title: 'Agent Picture', description: 'Recent passport size photograph', details: [{ label: 'Required for', value: 'Profile Identification' }] },
                        'agreement': { title: 'Agent Agreement', description: 'Signed SLA and partnership agreement', details: [{ label: 'Required for', value: 'Partnership Terms' }] },
                        'passport': { title: 'Passport Details', description: 'International travel document', details: [{ label: 'Required for', value: 'International Travel Clearance' }] },
                        'dbid': { title: 'DBID', description: 'Digital Business Identification', details: [{ label: 'Required for', value: 'Digital Verification' }] },
                        'office': { title: 'Office Space Agreement', description: 'Rental or lease agreement for physical office', details: [{ label: 'Required for', value: 'Office Verification' }] },
                        'refs': { title: 'Additional References', description: 'Two professional business references', details: [{ label: 'Required for', value: 'Reference Check' }] }
                    };
                    
                    const initialDocs = reqDocs.map(docId => {
                        const info = docIdToDetails[docId];
                        if (!info) return null;
                        return {
                            id: docId,
                            title: info.title,
                            status: 'PENDING',
                            description: info.description,
                            details: info.details,
                            remarks: '',
                            action: 'Upload'
                        };
                    }).filter(Boolean);
                    setKycDocuments(initialDocs);
                }
            }
        };
        loadData();
    }, [agencyId]);

    useEffect(() => {
        if (kycDocuments.length > 0) {
            localStorage.setItem(`kycDocuments_${agencyId}`, JSON.stringify(kycDocuments));
        }
    }, [kycDocuments, agencyId]);

    const updateSetupStatus = (field, value) => {
        const updatedAgencies = JSON.parse(localStorage.getItem('pss_agencies') || '[]');
        const agencyIndex = updatedAgencies.findIndex(a => a.id === agencyId);
        
        if (agencyIndex !== -1) {
          updatedAgencies[agencyIndex].setupStatus = {
            ...updatedAgencies[agencyIndex].setupStatus,
            [field]: value
          };
          
          const allCompleted = 
            updatedAgencies[agencyIndex].setupStatus.documents_submitted &&
            updatedAgencies[agencyIndex].setupStatus.address_added &&
            updatedAgencies[agencyIndex].setupStatus.financial_configured &&
            updatedAgencies[agencyIndex].setupStatus.management_info;
          
          updatedAgencies[agencyIndex].setupStatus.all_completed = allCompleted;
          updatedAgencies[agencyIndex] = {
            ...updatedAgencies[agencyIndex],
            ...updatedFields
          };
          
          localStorage.setItem('pss_agencies', JSON.stringify(updatedAgencies));
          setAgencyData(updatedAgencies[agencyIndex]);
        }
    };

    const updateAgencyField = (field, value) => {
        setUpdatedFields(prev => ({ ...prev, [field]: value }));
        const updatedAgencies = JSON.parse(localStorage.getItem('pss_agencies') || '[]');
        const agencyIndex = updatedAgencies.findIndex(a => a.id === agencyId);
        if (agencyIndex !== -1) {
          updatedAgencies[agencyIndex][field] = value;
          localStorage.setItem('pss_agencies', JSON.stringify(updatedAgencies));
          setAgencyData(updatedAgencies[agencyIndex]);
        }
    };

    const isAllComplete = agencyData?.setupStatus?.documents_submitted && 
                          agencyData?.setupStatus?.address_added && 
                          agencyData?.setupStatus?.financial_configured && 
                          agencyData?.setupStatus?.management_info;
                          
    const handleSubmitForVerification = () => {
        if (!isAllComplete) return;
        const updatedAgencies = JSON.parse(localStorage.getItem('pss_agencies') || '[]');
        const agencyIndex = updatedAgencies.findIndex(a => a.id === agencyId);
        if (agencyIndex !== -1) {
            updatedAgencies[agencyIndex].status = 'Under Review';
            localStorage.setItem('pss_agencies', JSON.stringify(updatedAgencies));
            setAgencyData(updatedAgencies[agencyIndex]);
            alert('Your profile has been submitted for verification. Sales will review it shortly.');
        }
    };

    const [activeTab, setActiveTab] = useState('ALL');
    const [searchQuery, setSearchQuery] = useState('');
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [selectedDocIndex, setSelectedDocIndex] = useState(null);
    const [newDocForm, setNewDocForm] = useState({
        category: '',
        details: {},
        file: null,
        fileName: ''
    });

    const documentSchemas = {
        'National Identification Card': {
            description: 'Government issued ID card',
            fields: [
                { label: 'Number', key: 'number', type: 'text', placeholder: 'Enter ID Number' },
                { label: 'Expiry', key: 'expiry', type: 'date' }
            ]
        },
        'Passport Details': {
            description: 'International travel document',
            fields: [
                { label: 'Passport No', key: 'passportNo', type: 'text', placeholder: 'Enter Passport Number' },
                { label: 'Expiry', key: 'expiry', type: 'date' }
            ]
        },
        'Office Space Agreement': {
            description: 'Rental or lease agreement for physical office',
            fields: [
                { label: 'Agreement No', key: 'agreementNo', type: 'text' },
                { label: 'Expiry', key: 'expiry', type: 'date' }
            ]
        },
        'Trade License': {
            description: 'Local municipality business license',
            fields: [
                { label: 'License No', key: 'licenseNo', type: 'text' },
                { label: 'Issued', key: 'issued', type: 'text', placeholder: 'e.g. Dhaka City Corp' }
            ]
        },
        'IATA Certificate': {
            description: 'International Air Transport Association accreditation',
            fields: [
                { label: 'Cert No', key: 'certNo', type: 'text' },
                { label: 'Level', key: 'level', type: 'text' }
            ]
        },
        'Civil Aviation Certificate': {
            description: 'CAAB authorization license',
            fields: [
                { label: 'License No', key: 'licenseNo', type: 'text' },
                { label: 'Expiry', key: 'expiry', type: 'date' }
            ]
        },
        'TIN Certificate': {
            description: 'Tax Identification Number',
            fields: [
                { label: 'TIN No', key: 'tinNo', type: 'text' },
                { label: 'Tax Circle', key: 'taxCircle', type: 'text' }
            ]
        },
        'BIN Certificate': {
            description: 'Business Identification Number for VAT',
            fields: [
                { label: 'BIN No', key: 'binNo', type: 'text' },
                { label: 'Valid Until', key: 'expiry', type: 'date' }
            ]
        },
        'Agent Picture': {
            description: 'Recent passport size photograph',
            fields: [
                { label: 'Format', key: 'format', type: 'text', placeholder: 'e.g. JPEG' },
                { label: 'Date', key: 'date', type: 'date' }
            ]
        },
        'Agent Agreement': {
            description: 'Signed SLA and partnership agreement',
            fields: [
                { label: 'Agreement No', key: 'agreementNo', type: 'text' },
                { label: 'Valid Until', key: 'expiry', type: 'date' }
            ]
        },
        'DBID': {
            description: 'Digital Business Identification',
            fields: [
                { label: 'DBID No', key: 'dbidNo', type: 'text' },
                { label: 'Verified On', key: 'date', type: 'date' }
            ]
        },
        'Additional References': {
            description: 'Professional business references',
            fields: [
                { label: 'Name', key: 'name', type: 'text' },
                { label: 'Contact', key: 'contact', type: 'text' }
            ]
        }
    };

    const handleAddDocument = (e) => {
        e.preventDefault();
        if (!newDocForm.category) return;

        const schema = documentSchemas[newDocForm.category];
        const updatedDetails = schema.fields.map(f => ({
            label: f.label,
            value: newDocForm.details[f.key] || 'N/A'
        }));

        const fileUrl = newDocForm.file ? URL.createObjectURL(newDocForm.file) : null;

        if (selectedDocIndex !== null) {
            // Update existing entry
            setKycDocuments(prev => {
                const newDocs = [...prev];
                newDocs[selectedDocIndex] = {
                    ...newDocs[selectedDocIndex],
                    status: 'IN PROGRESS',
                    details: updatedDetails,
                    action: 'Reupload',
                    fileUrl: fileUrl || newDocs[selectedDocIndex].fileUrl,
                    fileName: newDocForm.fileName || newDocs[selectedDocIndex].fileName
                };
                return newDocs;
            });
        } else {
            // Add new entry
            const newDoc = {
                title: newDocForm.category,
                status: 'IN PROGRESS',
                description: schema ? schema.description : 'Custom document',
                details: updatedDetails,
                action: 'Reupload',
                fileUrl: fileUrl,
                fileName: newDocForm.fileName
            };
            setKycDocuments(prev => [newDoc, ...prev]);
        }
        
        setIsAddModalOpen(false);
        setSelectedDocIndex(null);
        setNewDocForm({ category: '', details: {}, file: null, fileName: '' });
    };

    const openUploadModal = (index, doc) => {
        setSelectedDocIndex(index);
        setNewDocForm({
            category: doc.title,
            details: doc.status === 'IN PROGRESS' ? doc.details.reduce((acc, curr) => {
                // Map back to key if possible, but for simplicity we rely on index-based mapping in schema
                return acc;
            }, {}) : {},
            file: null,
            fileName: doc.fileName || ''
        });
        setIsAddModalOpen(true);
    };

    const handleFormChange = (key, value) => {
        setNewDocForm(prev => ({
            ...prev,
            details: { ...prev.details, [key]: value }
        }));
    };

    const progressStats = useMemo(() => {
        const total = kycDocuments.length;
        const completed = kycDocuments.filter(d => d.status === 'Verified').length;
        const percentage = Math.round((completed / total) * 100);
        return { total, completed, percentage };
    }, [kycDocuments]);

    const filteredDocs = useMemo(() => {
        return kycDocuments.filter(doc => {
            const matchesTab = activeTab === 'ALL' || doc.status === activeTab;
            const matchesSearch = doc.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                                  doc.description.toLowerCase().includes(searchQuery.toLowerCase());
            return matchesTab && matchesSearch;
        });
    }, [kycDocuments, activeTab, searchQuery]);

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

    return (
        <div className="min-h-screen bg-[#F8FAFC] font-sans text-slate-900 pb-12 theme-container relative overflow-hidden">
            <div className="theme-ambient"><span /><span /><span /></div>
            <Header 
                activeTab="agent-profile"
                onBookingClick={() => navigate('/')}
                onSearchClick={() => navigate('/search')}
                onCashboxClick={() => navigate('/cashbox')}
            />

            <main className="container py-8 relative z-10">
                
                {/* Page header - Redesigned to match Dashboard theme */}
                <div className="mb-7 rounded-2xl overflow-hidden relative header-wave-container" style={{ background: 'var(--dash-header)' }}>
                    <div className="px-8 py-10 relative z-10">
                        <div className="flex items-center gap-2 mb-3">
                            <div className="flex items-center bg-white/20 backdrop-blur-md py-1 px-3 gap-1.5 rounded-full border border-white/30">
                                <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></div>
                                <span className="text-white/90 text-[10px] font-bold uppercase tracking-wider">
                                    Agent Profile
                                </span>
                            </div>
                        </div>
                        <h1 className="text-3xl font-black text-white">{agencyData?.name || user?.name || 'Agent User'}</h1>
                        <p className="text-white/70 text-sm mt-1 max-w-lg">
                            Manage your account details, agency verification, and security settings.
                        </p>
                    </div>
                </div>

                {/* Profile Card Section */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden mb-6">
                    
                    <div className="px-6 pb-6 relative flex flex-col lg:flex-row gap-6 lg:gap-8">
                        {/* Avatar & Primary Info */}
                        <div className="flex flex-col items-center lg:items-start -mt-10 lg:-mt-12 shrink-0 relative z-10">
                            <div className="w-28 h-28 bg-white rounded-2xl p-1.5 shadow-lg border border-slate-100 mb-4">
                                <div className="w-full h-full bg-slate-100 text-slate-600 rounded-xl flex items-center justify-center text-3xl font-bold">
                                    {user?.name?.charAt(0) || 'A'}
                                </div>
                            </div>
                            <div className="text-center lg:text-left">
                                <h1 className="text-2xl font-bold text-slate-900 flex items-center justify-center lg:justify-start gap-2">
                                    {agencyData?.name || user?.name || 'Agent User'}
                                    <BadgeCheck className="text-blue-500" size={20} />
                                </h1>
                                <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 text-xs font-bold mt-2">
                                    {agencyId}
                                </span>
                            </div>
                            
                            <button className="mt-4 w-full px-4 py-2 bg-white border border-slate-200 hover:border-blue-300 hover:text-blue-600 text-slate-700 text-sm font-bold rounded-xl transition-all shadow-sm">
                                Edit Profile
                            </button>
                        </div>

                        {/* Secondary Profile Details Grid */}
                        <div className="flex-1 pt-4 lg:pt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-6 gap-x-8">
                            {profileInfo.filter(info => info.label !== 'Agent ID').map((info, index) => (
                                <div key={index} className="flex flex-col">
                                    <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                                        <info.icon size={14} />
                                        <span className="text-[11px] font-bold uppercase tracking-wider">{info.label}</span>
                                    </div>
                                    <span className="text-sm font-medium text-slate-800">{info.value}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* 2. COMPLIANCE PROGRESS BANNER */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 flex flex-col md:flex-row items-center gap-6 mb-8">
                    <div className="flex items-center gap-4 shrink-0">
                        <div className="w-14 h-14 rounded-full bg-blue-50 border-[4px] border-blue-100 flex items-center justify-center text-blue-600 relative">
                            {progressStats.percentage === 100 ? <Check size={24} strokeWidth={3} /> : <ShieldCheck size={28} />}
                            {progressStats.percentage < 100 && (
                                <div className="absolute -top-1 -right-1 w-4 h-4 bg-amber-400 border-2 border-white rounded-full"></div>
                            )}
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-slate-900">KYC Compliance</h2>
                            <p className="text-sm font-medium text-slate-500">
                                {progressStats.completed} of {progressStats.total} documents verified
                            </p>
                        </div>
                    </div>
                    
                    <div className="flex-1 w-full">
                        <div className="flex justify-between items-end mb-2">
                            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Completion Progress</span>
                            <span className="text-xl font-black text-slate-900">{progressStats.percentage}%</span>
                        </div>
                        <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                            <div 
                                className="h-full bg-blue-600 rounded-full transition-all duration-1000 ease-out relative"
                                style={{ width: `${progressStats.percentage}%` }}
                            >
                                <div className="absolute inset-0 bg-white/20 w-full h-full" style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent)', transform: 'translateX(-100%)', animation: 'shimmer 2s infinite' }}></div>
                            </div>
                        </div>
                    </div>
                    
                    {(agencyData?.status === 'KYC Pending' || !agencyData?.status) && (
                        <div className="mt-4 md:mt-0 md:ml-4 shrink-0 flex flex-col items-center gap-2">
                            <button 
                                onClick={handleSubmitForVerification}
                                disabled={!isAllComplete}
                                className={`px-5 py-2.5 rounded-xl font-bold transition-all shadow-sm flex items-center gap-2 ${
                                    isAllComplete 
                                        ? 'bg-blue-600 text-white hover:bg-blue-700 hover:shadow-md' 
                                        : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                }`}
                            >
                                <ArrowUpRight size={18} />
                                Submit for Verification
                            </button>
                            {!isAllComplete && <span className="text-[10px] text-slate-500 font-medium">Complete all tabs to submit</span>}
                        </div>
                    )}
                    
                    {agencyData?.status === 'Under Review' && (
                        <div className="mt-4 md:mt-0 md:ml-4 shrink-0 px-4 py-2 bg-amber-50 border border-amber-200 text-amber-700 rounded-xl flex items-center gap-2 font-bold text-sm">
                            <Clock size={16} />
                            Under Review
                        </div>
                    )}
                    
                    {agencyData?.status === 'ACTIVE' && (
                        <div className="mt-4 md:mt-0 md:ml-4 shrink-0 px-4 py-2 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl flex items-center gap-2 font-bold text-sm">
                            <CheckCircle2 size={16} />
                            Verified & Active
                        </div>
                    )}
                </div>

                {/* TABS NAVIGATION */}
                <div className="flex items-center gap-2 mb-6 border-b border-slate-200 pb-2 overflow-x-auto">
                    {['Documents', 'Address', 'Financial', 'Management'].map(tab => (
                        <button
                            key={tab}
                            onClick={() => setMainTab(tab)}
                            className={`px-4 py-2 text-sm font-bold rounded-lg transition-colors ${
                                mainTab === tab ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
                            }`}
                        >
                            {tab}
                        </button>
                    ))}
                </div>

                {mainTab === 'Documents' && (
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
                    {/* 3. DOCUMENT CENTER (List View Layout) */}
                    {/* Header & Controls */}
                    <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-slate-50/50">
                        <div className="flex items-center gap-2">
                            <h3 className="text-lg font-bold text-slate-900">Document Center</h3>
                            <span className="px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700 text-xs font-bold">
                                {filteredDocs.length}
                            </span>
                        </div>
                        
                        <div className="flex flex-col sm:flex-row items-center gap-3 w-full lg:w-auto">
                            {/* Segmented Control for Tabs */}
                            <div className="flex p-1 bg-slate-200/60 rounded-xl self-stretch sm:self-auto overflow-x-auto no-scrollbar w-full sm:w-auto">
                                {['ALL', 'Verified', 'IN PROGRESS', 'PENDING', 'Rejected'].map((tab) => (
                                    <button
                                        key={tab}
                                        onClick={() => setActiveTab(tab)}
                                        className={`flex-1 sm:flex-none px-4 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                                            activeTab === tab 
                                            ? 'bg-white text-slate-900 shadow-sm' 
                                            : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200'
                                        }`}
                                    >
                                        {tab === 'ALL' ? 'All' : tab.charAt(0) + tab.slice(1).toLowerCase()}
                                    </button>
                                ))}
                            </div>

                            {/* Search */}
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

                            {/* Add Button */}
                            <button 
                                onClick={() => {
                                    setSelectedDocIndex(null);
                                    setNewDocForm({ category: '', details: {} });
                                    setIsAddModalOpen(true);
                                }}
                                className="w-full sm:w-auto px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-bold transition-colors shadow-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                            >
                                <Plus size={16} />
                                Add Document
                            </button>
                        </div>
                    </div>

                    {/* Card Grid View */}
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

                                            <div className="flex items-center justify-between pt-4 border-t border-slate-100 mt-auto">
                                                <div className="flex items-center gap-2">
                                                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-bold border ${statusConf.badgeBg} ${statusConf.badgeText} ${statusConf.badgeBorder}`}>
                                                        <StatusIcon size={12} strokeWidth={2.5} />
                                                        {doc.status}
                                                    </span>
                                                </div>
                                                
                                                <div className="flex items-center gap-2">
                                                    {doc.status !== 'PENDING' && (
                                                        <button 
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                if (doc.fileUrl) {
                                                                    window.open(doc.fileUrl, '_blank');
                                                                } else {
                                                                    alert('No file attached to this document.');
                                                                }
                                                            }}
                                                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 border rounded-lg text-xs font-bold transition-all shadow-sm ${statusConf.btnStyle}`}
                                                        >
                                                            <Eye size={14} />
                                                            View
                                                        </button>
                                                    )}
                                                    {doc.action && (
                                                        <button 
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                openUploadModal(index, doc);
                                                            }}
                                                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 border rounded-lg text-xs font-bold transition-all shadow-sm ${statusConf.btnStyle}`}
                                                        >
                                                            {doc.status === 'IN PROGRESS' || doc.status === 'Verified' ? <RefreshCw size={14} /> : <Upload size={14} />}
                                                            {doc.status === 'PENDING' ? 'Upload' : 'Reupload'}
                                                        </button>
                                                    )}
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
                                <p className="text-sm text-slate-500 max-w-sm mx-auto">We couldn't find any documents matching your current search criteria.</p>
                                <button 
                                    onClick={() => {setSearchQuery(''); setActiveTab('ALL');}}
                                    className="mt-6 text-sm font-bold text-blue-600 hover:text-blue-700"
                                >
                                    Clear all filters
                                </button>
                            </div>
                        )}
                    </div>
                    
                    <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center gap-2">
                        <input type="checkbox" checked={agencyData?.setupStatus?.documents_submitted || false} onChange={(e) => updateSetupStatus('documents_submitted', e.target.checked)} className="w-4 h-4 rounded" />
                        <span className="text-sm font-medium text-slate-700">Mark Documents as complete (Ready for Sales Verification)</span>
                    </div>
                </div>
                )}
                
                {mainTab === 'Address' && (
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 w-full">
                        <SectionHeader icon={MapPin} title="Address Information" description="Specify the physical location and billing jurisdiction of the agency." />
                        <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-14 gap-y-6">
                            <div className="space-y-5">
                                <Field label="Address Type">
                                    <SelectWrap>
                                        <select value={updatedFields.addressType} onChange={(e) => updateAgencyField('addressType', e.target.value)} className={selectCls}>
                                            <option>Billing</option>
                                            <option>Mailing</option>
                                            <option>Shipping</option>
                                        </select>
                                    </SelectWrap>
                                </Field>
                                <Field label="Address" required>
                                    <textarea rows={3} value={updatedFields.address} onChange={(e) => updateAgencyField('address', e.target.value)} className={`${inputCls} resize-none`} placeholder="House / Street / Building details" />
                                </Field>
                                <Field label="District">
                                    <input type="text" value={updatedFields.district} onChange={(e) => updateAgencyField('district', e.target.value)} className={inputCls} placeholder="District name" />
                                </Field>
                            </div>
                            <div className="space-y-5">
                                <div className="grid grid-cols-2 gap-5">
                                    <Field label="Country" required>
                                        <SelectWrap>
                                            <select value={updatedFields.country} onChange={(e) => updateAgencyField('country', e.target.value)} className={selectCls}>
                                                <option>Bangladesh</option>
                                                <option>India</option>
                                                <option>USA</option>
                                                <option>UK</option>
                                            </select>
                                        </SelectWrap>
                                    </Field>
                                    <Field label="ZIP Code">
                                        <input type="text" value={updatedFields.zipCode} onChange={(e) => updateAgencyField('zipCode', e.target.value)} className={inputCls} placeholder="e.g. 1206" />
                                    </Field>
                                </div>
                                <div className="grid grid-cols-2 gap-5">
                                    <Field label="State">
                                        <SelectWrap>
                                            <select value={updatedFields.region} onChange={(e) => updateAgencyField('region', e.target.value)} className={selectCls}>
                                                <option>Select…</option>
                                                <option>Dhaka</option>
                                                <option>Chittagong</option>
                                            </select>
                                        </SelectWrap>
                                    </Field>
                                    <Field label="Other State">
                                        <input type="text" value={updatedFields.otherState} onChange={(e) => updateAgencyField('otherState', e.target.value)} className={inputCls} placeholder="Manual entry" />
                                    </Field>
                                </div>
                                <div className="grid grid-cols-2 gap-5">
                                    <Field label="City">
                                        <SelectWrap>
                                            <select value={updatedFields.city} onChange={(e) => updateAgencyField('city', e.target.value)} className={selectCls}>
                                                <option>Select…</option>
                                                <option>Dhaka City</option>
                                                <option>Uttara</option>
                                                <option>Gulshan</option>
                                            </select>
                                        </SelectWrap>
                                    </Field>
                                    <Field label="Other City">
                                        <input type="text" value={updatedFields.otherCity} onChange={(e) => updateAgencyField('otherCity', e.target.value)} className={inputCls} placeholder="Manual entry" />
                                    </Field>
                                </div>
                            </div>
                        </div>
                        <div className="mt-8 pt-4 border-t border-gray-200">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input type="checkbox" checked={agencyData?.setupStatus?.address_added || false} onChange={(e) => updateSetupStatus('address_added', e.target.checked)} className="w-4 h-4 rounded" />
                            <span className="text-sm font-medium text-gray-700">Mark as complete</span>
                          </label>
                        </div>
                    </div>
                )}
                
                {mainTab === 'Financial' && (
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 w-full">
                        <SectionHeader icon={CreditCard} title="Financial Information" description="Configure accounting codes, credit limits, and reporting preferences." />
                        <div className="space-y-10">
                            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                                <Field label="Customer Accounting Code">
                                    <input type="text" value={updatedFields.accountingCode} onChange={(e) => updateAgencyField('accountingCode', e.target.value)} className={inputCls} placeholder="Internal Ref" />
                                </Field>
                                <Field label="Payment Mode" required>
                                    <SelectWrap>
                                        <select value={updatedFields.paymentMode} onChange={(e) => updateAgencyField('paymentMode', e.target.value)} className={selectCls}>
                                            <option>On account</option>
                                            <option>Cash down</option>
                                        </select>
                                    </SelectWrap>
                                </Field>
                                <Field label="Billing Channel" required>
                                    <SelectWrap>
                                        <select value={updatedFields.billingChannel} onChange={(e) => updateAgencyField('billingChannel', e.target.value)} className={selectCls}>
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
                                    <input type="text" value={updatedFields.insuranceCompany} onChange={(e) => updateAgencyField('insuranceCompany', e.target.value)} className={inputCls} placeholder="Insurance Partner" />
                                </Field>
                                <Field label="Insurance Amount">
                                    <div className="relative">
                                        <input type="text" value={updatedFields.insuranceAmount} onChange={(e) => updateAgencyField('insuranceAmount', e.target.value)} className={`${inputCls} pr-10`} placeholder="0.00" />
                                        <CreditCard size={15} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-300" />
                                    </div>
                                </Field>
                            </div>

                            <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-14 gap-y-6">
                                <div className="space-y-5">
                                    <Field label="Reporting Frequency">
                                        <SelectWrap>
                                            <select value={updatedFields.reportingFrequency} onChange={(e) => updateAgencyField('reportingFrequency', e.target.value)} className={selectCls}>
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
                                            <select value={updatedFields.reportingCurrency} onChange={(e) => updateAgencyField('reportingCurrency', e.target.value)} className={selectCls}>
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
                                <textarea rows={3} value={updatedFields.financialRemarks} onChange={(e) => updateAgencyField('financialRemarks', e.target.value)} className={`${inputCls} resize-none`} placeholder="Additional financial context or special instructions…" />
                            </Field>
                        </div>
                        <div className="mt-8 pt-4 border-t border-gray-200">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input type="checkbox" checked={agencyData?.setupStatus?.financial_configured || false} onChange={(e) => updateSetupStatus('financial_configured', e.target.checked)} className="w-4 h-4 rounded" />
                            <span className="text-sm font-medium text-gray-700">Mark as complete</span>
                          </label>
                        </div>
                    </div>
                )}
                
                {mainTab === 'Management' && (
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 w-full">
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
                                                <select value={updatedFields.airport} onChange={(e) => updateAgencyField('airport', e.target.value)} className={selectCls}>
                                                    <option>DAC - Dhaka</option>
                                                    <option>CGP - Chittagong</option>
                                                    <option>ZYL - Sylhet</option>
                                                </select>
                                            </SelectWrap>
                                        </Field>
                                        <Field label="Default Leg">
                                            <SelectWrap>
                                                <select value={updatedFields.defaultLeg} onChange={(e) => updateAgencyField('defaultLeg', e.target.value)} className={selectCls}>
                                                    <option>International</option>
                                                    <option>Domestic</option>
                                                    <option>Mixed</option>
                                                </select>
                                            </SelectWrap>
                                        </Field>
                                    </div>
                                    <Field label="Public Class Level" required>
                                        <div className="flex items-center gap-3">
                                            <input type="number" value={updatedFields.publicClassStart} onChange={(e) => updateAgencyField('publicClassStart', e.target.value)} className={inputCls} />
                                            <div className="w-5 h-px bg-gray-200 shrink-0" />
                                            <input type="number" value={updatedFields.publicClassEnd} onChange={(e) => updateAgencyField('publicClassEnd', e.target.value)} className={inputCls} />
                                        </div>
                                    </Field>
                                    <Field label="IT Class Level">
                                        <input type="text" value={updatedFields.itClassLevel} onChange={(e) => updateAgencyField('itClassLevel', e.target.value)} className={inputCls} placeholder="Enter alphanumeric code" />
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
                                            <select value={updatedFields.currency} onChange={(e) => updateAgencyField('currency', e.target.value)} className={selectCls}>
                                                <option>BDT - Bangladeshi Taka</option>
                                                <option>USD - US Dollar</option>
                                                <option>EUR - Euro</option>
                                                <option>GBP - British Pound</option>
                                            </select>
                                        </SelectWrap>
                                    </Field>
                                    <Field label="Authorized Sales Currencies" required hint="Selected currencies will be available for ticketing and reporting.">
                                        <CurrencySelector 
                                            selected={updatedFields.authorizedCurrencies || ['USD','EUR','BDT','GBP','AED','SAR']} 
                                            onChange={(val) => updateAgencyField('authorizedCurrencies', val)} 
                                        />
                                    </Field>
                                </div>
                            </div>
                        </div>

                      <div className="mt-8 pt-4 border-t border-gray-200">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="checkbox" checked={agencyData?.setupStatus?.management_info || false} onChange={(e) => updateSetupStatus('management_info', e.target.checked)} className="w-4 h-4 rounded" />
                          <span className="text-sm font-medium text-gray-700">Mark as complete</span>
                        </label>
                      </div>
                    </div>
                )}

            </main>
            
            {/* Add Document Modal Overlay */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden transform transition-all">
                        <div className="flex items-center justify-between p-5 border-b border-slate-100">
                            <h3 className="text-lg font-bold text-slate-900">
                                {selectedDocIndex !== null ? `Upload ${kycDocuments[selectedDocIndex].title}` : 'Add New Document'}
                            </h3>
                            <button 
                                onClick={() => {
                                    setIsAddModalOpen(false);
                                    setSelectedDocIndex(null);
                                }}
                                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>
                        <form onSubmit={handleAddDocument}>
                            <div className="p-6 space-y-5">
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1.5">Document Category</label>
                                    <select 
                                        className={`w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-sm appearance-none ${selectedDocIndex !== null ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                                        required
                                        disabled={selectedDocIndex !== null}
                                        value={newDocForm.category}
                                        onChange={(e) => setNewDocForm({ ...newDocForm, category: e.target.value, details: {} })}
                                    >
                                        <option value="">Select required document...</option>
                                        {Object.keys(documentSchemas).map(cat => (
                                            <option key={cat} value={cat}>{cat}</option>
                                        ))}
                                    </select>
                                </div>
                                
                                {newDocForm.category && documentSchemas[newDocForm.category].fields.map(field => (
                                    <div key={field.key}>
                                        <label className="block text-sm font-bold text-slate-700 mb-1.5">{field.label}</label>
                                        <input 
                                            type={field.type}
                                            placeholder={field.placeholder || `Enter ${field.label}`}
                                            className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-sm"
                                            required
                                            value={newDocForm.details[field.key] || ''}
                                            onChange={(e) => handleFormChange(field.key, e.target.value)}
                                        />
                                    </div>
                                ))}
                                
                                <div className="pt-2">
                                    <label className="block text-sm font-bold text-slate-700 mb-1.5">File Upload</label>
                                    <div className={`border-2 border-dashed rounded-2xl p-8 text-center transition-colors cursor-pointer group relative ${newDocForm.fileName ? 'border-emerald-300 bg-emerald-50/30' : 'border-slate-200 hover:bg-slate-50 hover:border-blue-300'}`}>
                                        <input 
                                            type="file" 
                                            className="absolute inset-0 opacity-0 cursor-pointer" 
                                            required={selectedDocIndex === null && !newDocForm.fileName}
                                            onChange={(e) => {
                                                const file = e.target.files[0];
                                                if (file) {
                                                    setNewDocForm(prev => ({ ...prev, file, fileName: file.name }));
                                                }
                                            }}
                                        />
                                        <div className={`inline-flex items-center justify-center w-12 h-12 rounded-xl mb-4 group-hover:scale-110 transition-transform ${newDocForm.fileName ? 'bg-emerald-100 text-emerald-600' : 'bg-blue-50 text-blue-600'}`}>
                                            {newDocForm.fileName ? <Check size={24} /> : <Upload size={24} />}
                                        </div>
                                        <p className="text-sm font-bold text-slate-700">
                                            {newDocForm.fileName ? 'File Selected' : 'Click to browse or drag file here'}
                                        </p>
                                        <p className={`text-xs mt-1 truncate max-w-xs mx-auto ${newDocForm.fileName ? 'text-emerald-600 font-bold' : 'text-slate-500'}`}>
                                            {newDocForm.fileName || 'Supports PDF, JPG, PNG (Max 10MB)'}
                                        </p>
                                    </div>
                                </div>
                            </div>
                            <div className="p-5 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
                                <button 
                                    type="button"
                                    onClick={() => {
                                        setIsAddModalOpen(false);
                                        setSelectedDocIndex(null);
                                        setNewDocForm({ category: '', details: {}, file: null, fileName: '' });
                                    }}
                                    className="px-5 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-200 bg-slate-100 rounded-xl transition-colors"
                                >
                                    Cancel
                                </button>
                                <button 
                                    type="submit"
                                    className="px-5 py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-sm"
                                >
                                    Submit Document
                                </button>
                            </div>
                        </form>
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

export default AgentProfile;