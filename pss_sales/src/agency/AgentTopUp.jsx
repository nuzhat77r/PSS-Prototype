import React, { useState } from 'react';
import { useTopUp } from '../contexts/TopUpContext';
import { 
    Send, 
    History, 
    Wallet, 
    Building2, 
    CreditCard, 
    Calendar, 
    Hash, 
    Paperclip,
    ChevronRight,
    CheckCircle2,
    Clock,
    XCircle,
    ArrowRight,
    DollarSign,
    Lock
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header';

const AgentTopUp = () => {
    const navigate = useNavigate();
    const { topUpRequests: allRequests, handleAddTopUpRequest: onSubmitRequest } = useTopUp();
    const [activeTab, setActiveTab] = useState('Submit Request');
    const [activeMethod, setActiveMethod] = useState('Cheque');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showSuccess, setShowSuccess] = useState(false);

    const methods = ['Cheque', 'Bank Deposit', 'Bank Transfer', 'Cash', 'Mobile Banking'];

    const stats = [
        { label: 'Wallet Balance', value: '৳ 14,250.50', icon: Wallet, color: 'text-indigo-600', bg: 'bg-indigo-50' },
        { label: 'Total Deposited', value: '৳ 1,24,500.00', icon: DollarSign, color: 'text-emerald-600', bg: 'bg-emerald-50' },
        { label: 'Pending Requests', value: '03', icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50' },
        { label: 'Last Topup', value: '৳ 5,000.00', icon: Calendar, color: 'text-blue-600', bg: 'bg-blue-50' },
    ];

    // Get the latest 5 requests for this agent
    const recentHistory = allRequests
        .filter(req => req.agentCode === 'FT01686') // Current agent
        .slice(0, 5)
        .map(req => ({
            id: req.sl,
            date: req.createdOn,
            method: req.depositType,
            amount: req.reqAmount,
            status: req.status
        }));

    const [formData, setFormData] = useState({
        chequeNo: '',
        chequeBank: '',
        depositDate: '',
        reference: '',
        bankAccount: '',
        amount: '',
        charge: '0',
        attachment: null,
        mobileBankingMethod: '',
        transactionId: ''
    });

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleFileChange = (e) => {
        setFormData(prev => ({ ...prev, attachment: e.target.files[0] }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);

        const processSubmission = (attachmentUrl = null) => {
            const now = new Date();
            const pad = (n) => n.toString().padStart(2, '0');
            
            // Format to match dummy data exactly: MM-DD-YYYY HH:mm:ss AM/PM
            let hh = now.getHours();
            const ampm = hh >= 12 ? 'PM' : 'AM';
            hh = hh % 12;
            hh = hh ? hh : 12;
            
            const formattedDate = `${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${now.getFullYear()} ${pad(hh)}:${pad(now.getMinutes())}:${pad(now.getSeconds())} ${ampm}`;

            const generate19DigitTnx = () => {
                const timestamp = Date.now().toString(); // 13 digits
                const random = Math.floor(Math.random() * 1000000).toString().padStart(6, '0'); // 6 digits
                return `TNX${timestamp}${random}`;
            };

            const isMobile = activeMethod === 'Mobile Banking';
            const calcCharge = isMobile ? parseFloat(formData.amount || 0) * 0.015 : parseFloat(formData.charge || 0);
            const calcTopUp = isMobile ? parseFloat(formData.amount || 0) - calcCharge : parseFloat(formData.amount || 0) - parseFloat(formData.charge || 0);

            const newReq = {
                // sl will be overridden/assigned by App.jsx
                agentCode: 'FT01686', // Using an existing agent code to ensure it passes filters
                agentName: 'Tahsin Turag', 
                createdOn: formattedDate,
                depositRef: generate19DigitTnx(),
                reference: isMobile ? formData.transactionId : formData.reference,
                ledgerTnx: 'N/A',
                agentTnx: formData.chequeNo || 'N/A',
                status: 'Requested',
                reqAmount: parseFloat(formData.amount).toLocaleString(undefined, {minimumFractionDigits: 2}),
                charge: calcCharge.toLocaleString(undefined, {minimumFractionDigits: 2}),
                topUpAmount: calcTopUp.toLocaleString(undefined, {minimumFractionDigits: 2}),
                depositName: isMobile ? formData.mobileBankingMethod : (formData.chequeBank || formData.bankAccount || activeMethod),
                depositType: isMobile ? formData.mobileBankingMethod + ' deposit' : activeMethod,
                requestedBy: 'agent@portal.com',
                zone: 'Dhaka',
                manager: 'Sabbir Ahmed',
                attachment: attachmentUrl
            };

            if (onSubmitRequest) {
                onSubmitRequest(newReq);
            }

            setIsSubmitting(false);
            setShowSuccess(true);
            
            // Success Modal / Redirect
            setTimeout(() => {
                setShowSuccess(false);
                setFormData({
                    chequeNo: '',
                    chequeBank: '',
                    depositDate: '',
                    reference: '',
                    bankAccount: '',
                    amount: '',
                    charge: '0',
                    attachment: null,
                    mobileBankingMethod: '',
                    transactionId: ''
                });
            }, 3000);
        };

        if (formData.attachment) {
            const reader = new FileReader();
            reader.onloadend = () => {
                processSubmission(reader.result);
            };
            reader.readAsDataURL(formData.attachment);
        } else {
            // Simulate API delay for consistency if no attachment
            setTimeout(() => {
                processSubmission();
            }, 1500);
        }
    };

    return (
        <div className="min-h-screen bg-[#F1F5F9] font-sans theme-container relative overflow-hidden">
            <div className="theme-ambient"><span /><span /><span /></div>
            <Header 
                activeTab="agent-top-up"
                onBookingClick={() => navigate('/')}
                onSearchClick={() => navigate('/search')}
                onCashboxClick={() => navigate('/cashbox')}
            />

            <main className="container pt-8 pb-20 relative z-10">
                {/* Page header - Redesigned to match Dashboard theme */}
                <div className="mb-7 rounded-2xl overflow-hidden relative header-wave-container" style={{ background: 'var(--dash-header)' }}>
                    <div className="px-8 py-10 relative z-10">
                        <div className="flex items-center gap-2 mb-3">
                            <div className="flex items-center bg-white/20 backdrop-blur-md py-1 px-3 gap-1.5 rounded-full border border-white/30">
                                <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></div>
                                <span className="text-white/90 text-[10px] font-bold uppercase tracking-wider">
                                    Financial Portal
                                </span>
                            </div>
                        </div>
                        <h1 className="text-3xl font-black text-white">Topup Dashboard</h1>
                        <p className="text-white/70 text-sm mt-1 max-w-lg">
                            Manage your agency balance, request wallet top-ups, and track payment transactions.
                        </p>
                    </div>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
                    {stats.map((stat, index) => (
                        <div key={index} className="bg-white p-6 rounded-2xl border border-slate-100 flex items-center gap-5 shadow-sm hover:shadow-md transition-shadow">
                            <div className={`p-4 ${stat.bg} ${stat.color} rounded-xl`}>
                                <stat.icon size={24} />
                            </div>
                            <div>
                                <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest mb-0.5">{stat.label}</p>
                                <h3 className="text-xl font-bold text-slate-900 tabular-nums">{stat.value}</h3>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Main Content Grid */}
                <div className="grid grid-cols-1 xl:grid-cols-1 gap-8">
                    {/* Form Container */}
                    <div className="bg-white rounded-2xl shadow-[0_30px_60px_-15px_rgba(0,0,0,0.05)] border border-slate-100 overflow-hidden">
                        <div className="px-10 pt-8 flex items-center justify-between">
                            <h2 className="text-lg font-bold text-slate-900">Submit New Request</h2>
                            <div className="flex items-center gap-2 bg-indigo-50 px-4 py-2 rounded-full">
                                <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse"></span>
                                <span className="text-[10px] font-semibold text-indigo-600 uppercase tracking-widest">Active Session</span>
                            </div>
                        </div>
                    {/* Method Selection Bar */}
                    <div className="bg-[#FBFCFE] border-b border-slate-50 px-8 py-4">
                       <div className="flex items-center gap-3 overflow-x-auto no-scrollbar">
                           {methods.map(method => (
                               <button
                                   key={method}
                                   onClick={() => setActiveMethod(method)}
                                   className={`px-5 py-2 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all duration-300 whitespace-nowrap ${
                                       activeMethod === method 
                                       ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' 
                                       : 'bg-white text-slate-400 border border-slate-100 hover:border-indigo-200 hover:text-indigo-600'
                                   }`}
                               >
                                   {method}
                               </button>
                           ))}
                       </div>
                    </div>

                    <div className="p-10">
                        <form onSubmit={handleSubmit}>
                            {/* Grid of Inputs */}
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-10 gap-y-8">
                                
                                {activeMethod === 'Mobile Banking' ? (
                                    <>
                                        <div className="space-y-2.5">
                                            <label className="flex items-center gap-2 text-[11px] font-bold text-slate-800 uppercase tracking-widest ml-1">
                                                Payment Method <span className="text-rose-500 font-bold">*</span>
                                            </label>
                                            <div className="relative group/field">
                                                <Wallet className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within/field:text-indigo-500 transition-colors" size={18} />
                                                <select 
                                                    name="mobileBankingMethod"
                                                    value={formData.mobileBankingMethod}
                                                    onChange={handleInputChange}
                                                    className="w-full bg-slate-50 border-2 border-transparent focus:border-indigo-100 focus:bg-white rounded-lg pl-12 pr-4 py-4 text-sm font-bold text-slate-800 shadow-inner hover:bg-slate-100 focus:outline-none transition-all appearance-none cursor-pointer"
                                                    required
                                                >
                                                    <option value="">Select Method</option>
                                                    <option value="bKash">bKash</option>
                                                    <option value="Nagad">Nagad</option>
                                                </select>
                                            </div>
                                        </div>

                                        <div className="space-y-2.5">
                                            <label className="flex items-center gap-2 text-[11px] font-bold text-slate-800 uppercase tracking-widest ml-1">
                                                Amount <span className="text-rose-500 font-bold">*</span>
                                            </label>
                                            <div className="relative group/field">
                                                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-black transition-colors group-focus-within/field:text-indigo-500">৳</div>
                                                <input 
                                                    type="number"
                                                    name="amount"
                                                    value={formData.amount}
                                                    onChange={handleInputChange}
                                                    placeholder="0"
                                                    className="w-full bg-slate-50 border-2 border-transparent focus:border-indigo-100 focus:bg-white rounded-lg pl-10 pr-4 py-4 text-sm font-bold text-slate-800 shadow-inner hover:bg-slate-100 focus:outline-none transition-all"
                                                    required
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-2.5">
                                            <label className="flex items-center gap-2 text-[11px] font-bold text-slate-800 uppercase tracking-widest ml-1">
                                                Transaction ID <span className="text-rose-500 font-bold">*</span>
                                            </label>
                                            <div className="relative group/field">
                                                <Hash className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within/field:text-indigo-500 transition-colors" size={18} />
                                                <input 
                                                    type="text"
                                                    name="transactionId"
                                                    value={formData.transactionId}
                                                    onChange={handleInputChange}
                                                    placeholder="Enter TrxID"
                                                    className="w-full bg-slate-50 border-2 border-transparent focus:border-indigo-100 focus:bg-white rounded-lg pl-12 pr-4 py-4 text-sm font-semibold text-slate-800 shadow-inner hover:bg-slate-100 focus:outline-none transition-all placeholder:text-slate-300"
                                                    required
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-2.5">
                                            <label className="flex items-center gap-2 text-[11px] font-bold text-slate-800 uppercase tracking-widest ml-1">
                                                Deposit Date <span className="text-rose-500 font-bold">*</span>
                                            </label>
                                            <div className="relative group/field">
                                                <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within/field:text-indigo-500 transition-colors" size={18} />
                                                <input 
                                                    type="date"
                                                    name="depositDate"
                                                    value={formData.depositDate}
                                                    onChange={handleInputChange}
                                                    className="w-full bg-slate-50 border-2 border-transparent focus:border-indigo-100 focus:bg-white rounded-lg pl-12 pr-4 py-4 text-sm font-bold text-slate-800 shadow-inner hover:bg-slate-100 focus:outline-none transition-all cursor-pointer"
                                                    required
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-2.5">
                                            <label className="flex items-center gap-2 text-[11px] font-bold text-slate-800 uppercase tracking-widest ml-1">
                                                Gateway Fee (1.5%)
                                            </label>
                                            <div className="relative group/field">
                                                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-black transition-colors">৳</div>
                                                <input 
                                                    type="text"
                                                    value={(parseFloat(formData.amount || 0) * 0.015).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                                                    readOnly
                                                    className="w-full bg-slate-100 border-2 border-transparent rounded-lg pl-10 pr-4 py-4 text-sm font-bold text-slate-500 shadow-inner cursor-not-allowed outline-none"
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-2.5">
                                            <label className="flex items-center gap-2 text-[11px] font-bold text-slate-800 uppercase tracking-widest ml-1">
                                                Depositable Amount
                                            </label>
                                            <div className="relative group/field">
                                                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-black transition-colors">৳</div>
                                                <input 
                                                    type="text"
                                                    value={(parseFloat(formData.amount || 0) * 0.985).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                                                    readOnly
                                                    className="w-full bg-emerald-50 border-2 border-transparent rounded-lg pl-10 pr-4 py-4 text-sm font-bold text-emerald-600 shadow-inner cursor-not-allowed outline-none"
                                                />
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        {activeMethod !== 'Bank Deposit' && (
                                            <>
                                                <div className="space-y-2.5">
                                                    <label className="flex items-center gap-2 text-[11px] font-bold text-slate-800 uppercase tracking-widest ml-1">
                                                        {activeMethod} No <span className="text-rose-500 font-bold">*</span>
                                                    </label>
                                                    <div className="relative group/field">
                                                        <Hash className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within/field:text-indigo-500 transition-colors" size={18} />
                                                        <input 
                                                            type="text"
                                                            name="chequeNo"
                                                            value={formData.chequeNo}
                                                            onChange={handleInputChange}
                                                            placeholder={`Enter ${activeMethod} #`}
                                                            className="w-full bg-slate-50 border-2 border-transparent focus:border-indigo-100 focus:bg-white rounded-lg pl-12 pr-4 py-4 text-sm font-semibold text-slate-800 shadow-inner hover:bg-slate-100 focus:outline-none transition-all placeholder:text-slate-300"
                                                            required
                                                        />
                                                    </div>
                                                </div>

                                                <div className="space-y-2.5">
                                                    <label className="flex items-center gap-2 text-[11px] font-bold text-slate-800 uppercase tracking-widest ml-1">
                                                        {activeMethod} Bank <span className="text-rose-500 font-bold">*</span>
                                                    </label>
                                                    <div className="relative group/field">
                                                        <Building2 className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within/field:text-indigo-500 transition-colors" size={18} />
                                                        <input 
                                                            type="text"
                                                            name="chequeBank"
                                                            value={formData.chequeBank}
                                                            onChange={handleInputChange}
                                                            placeholder="Enter Bank Name"
                                                            className="w-full bg-slate-50 border-2 border-transparent focus:border-indigo-100 focus:bg-white rounded-lg pl-12 pr-4 py-4 text-sm font-semibold text-slate-800 shadow-inner hover:bg-slate-100 focus:outline-none transition-all placeholder:text-slate-300"
                                                            required
                                                        />
                                                    </div>
                                                </div>
                                            </>
                                        )}

                                        <div className="space-y-2.5">
                                            <label className="flex items-center gap-2 text-[11px] font-bold text-slate-800 uppercase tracking-widest ml-1">
                                                {activeMethod === 'Bank Deposit' ? 'Deposit Bank' : 'Firsttrip Bank A/C'} <span className="text-rose-500 font-bold">*</span>
                                            </label>
                                            <div className="relative group/field">
                                                <Building2 className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within/field:text-indigo-500 transition-colors" size={18} />
                                                <select 
                                                    name="bankAccount"
                                                    value={formData.bankAccount}
                                                    onChange={handleInputChange}
                                                    className="w-full bg-slate-50 border-2 border-transparent focus:border-indigo-100 focus:bg-white rounded-lg pl-12 pr-4 py-4 text-sm font-bold text-slate-800 shadow-inner hover:bg-slate-100 focus:outline-none transition-all appearance-none cursor-pointer"
                                                    required
                                                >
                                                    <option value="">Select One</option>
                                                    <option value="BRAC Bank (PSS Ops)">BRAC Bank (PSS Ops)</option>
                                                    <option value="The City Bank (Sales)">The City Bank (Sales)</option>
                                                    <option value="HSBC (Global)">HSBC (Global)</option>
                                                </select>
                                            </div>
                                        </div>
                                        <div className="space-y-2.5">
                                            <label className="flex items-center gap-2 text-[11px] font-bold text-slate-800 uppercase tracking-widest ml-1">
                                                Deposit Date <span className="text-rose-500 font-bold">*</span>
                                            </label>
                                            <div className="relative group/field">
                                                <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within/field:text-indigo-500 transition-colors" size={18} />
                                                <input 
                                                    type="date"
                                                    name="depositDate"
                                                    value={formData.depositDate}
                                                    onChange={handleInputChange}
                                                    className="w-full bg-slate-50 border-2 border-transparent focus:border-indigo-100 focus:bg-white rounded-lg pl-12 pr-4 py-4 text-sm font-bold text-slate-800 shadow-inner hover:bg-slate-100 focus:outline-none transition-all cursor-pointer"
                                                    required
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-2.5">
                                            <label className="flex items-center gap-2 text-[11px] font-bold text-slate-800 uppercase tracking-widest ml-1">
                                                Reference <span className="text-rose-500 font-bold">*</span>
                                            </label>
                                            <div className="relative group/field">
                                                <Hash className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within/field:text-indigo-500 transition-colors" size={18} />
                                                <input 
                                                    type="text"
                                                    name="reference"
                                                    value={formData.reference}
                                                    onChange={handleInputChange}
                                                    placeholder="Enter Reference"
                                                    className="w-full bg-slate-50 border-2 border-transparent focus:border-indigo-100 focus:bg-white rounded-lg pl-12 pr-4 py-4 text-sm font-semibold text-slate-800 shadow-inner hover:bg-slate-100 focus:outline-none transition-all placeholder:text-slate-300"
                                                    required
                                                />
                                            </div>
                                        </div>


                                        <div className="space-y-2.5">
                                            <label className="flex items-center gap-2 text-[11px] font-bold text-slate-800 uppercase tracking-widest ml-1">
                                                Amount <span className="text-rose-500 font-bold">*</span>
                                            </label>
                                            <div className="relative group/field">
                                                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-black transition-colors group-focus-within/field:text-indigo-500">৳</div>
                                                <input 
                                                    type="number"
                                                    name="amount"
                                                    value={formData.amount}
                                                    onChange={handleInputChange}
                                                    placeholder="0"
                                                    className="w-full bg-slate-50 border-2 border-transparent focus:border-indigo-100 focus:bg-white rounded-lg pl-10 pr-4 py-4 text-sm font-bold text-slate-800 shadow-inner hover:bg-slate-100 focus:outline-none transition-all"
                                                    required
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-2.5">
                                            <label className="flex items-center gap-2 text-[11px] font-bold text-slate-800 uppercase tracking-widest ml-1">
                                                Gateway Fee / Charge <span className="text-rose-500 font-bold">*</span>
                                            </label>
                                            <div className="relative group/field">
                                                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-black transition-colors group-focus-within/field:text-indigo-500">৳</div>
                                                <input 
                                                    type="number"
                                                    name="charge"
                                                    value={formData.charge}
                                                    onChange={handleInputChange}
                                                    placeholder="0"
                                                    className="w-full bg-slate-50 border-2 border-transparent focus:border-indigo-100 focus:bg-white rounded-lg pl-10 pr-4 py-4 text-sm font-bold text-slate-600 shadow-inner hover:bg-slate-100 focus:outline-none transition-all"
                                                    required
                                                />
                                            </div>
                                        </div>
                                    </>
                                )}

                                <div className="space-y-2.5">
                                    <label className="flex items-center gap-2 text-[11px] font-bold text-slate-800 uppercase tracking-widest ml-1">
                                        Attachment <span className="text-rose-500 font-bold">*</span>
                                    </label>
                                    <div className="relative flex items-center h-[58px]">
                                        <input 
                                            type="file" 
                                            id="file-upload" 
                                            className="hidden" 
                                            onChange={handleFileChange}
                                        />
                                        <label 
                                            htmlFor="file-upload" 
                                            className="flex-1 h-full bg-indigo-50/50 border-2 border-dashed border-indigo-200 rounded-lg flex items-center px-4 gap-3 cursor-pointer hover:bg-indigo-50 transition-all group/upload"
                                        >
                                            <div className="p-1.5 bg-indigo-600 rounded-md text-white group-hover/upload:scale-110 transition-transform">
                                                <Paperclip size={14} />
                                            </div>
                                            <span className="text-[10px] font-semibold text-indigo-600 uppercase tracking-wider truncate">
                                                {formData.attachment ? formData.attachment.name : 'Choose File'}
                                            </span>
                                            {!formData.attachment && <span className="text-[9px] text-slate-400 ml-auto">No file chosen</span>}
                                        </label>
                                    </div>
                                </div>

                            </div>

                            {/* Info Box */}
                            <div className="mt-12 p-6 bg-slate-50 rounded-xl border border-slate-100 flex items-start gap-4">
                                <div className="p-2 bg-amber-100 rounded-lg text-amber-600 mt-0.5">
                                    <Clock size={16} />
                                </div>
                                <div>
                                    <h4 className="text-sm font-bold text-slate-800 mb-1 uppercase tracking-tight">Processing Note</h4>
                                    <p className="text-xs font-medium text-slate-500 leading-relaxed">
                                        All deposit requests are manually verified by our finance team. Standard processing time is 15-30 minutes during business hours. For instant top-ups, please use <span className="text-indigo-600 font-bold cursor-pointer hover:underline">Online Deposit</span> method.
                                    </p>
                                </div>
                            </div>

                            {/* Submit Row */}
                            <div className="mt-10 flex items-center justify-end">
                                <button 
                                    type="submit"
                                    disabled={isSubmitting}
                                    className={`relative group flex items-center gap-3 px-8 py-3.5 bg-indigo-600 text-white rounded-xl text-xs font-bold uppercase tracking-[0.1em] shadow-xl shadow-indigo-100 transition-all active:scale-95 ${
                                        isSubmitting ? 'opacity-70 cursor-wait' : 'hover:bg-indigo-700'
                                    }`}
                                >
                                    {isSubmitting ? (
                                        <>
                                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                            Processing...
                                        </>
                                    ) : (
                                        <>
                                            Submit Request
                                            <div className="w-6 h-6 bg-white/10 rounded-md flex items-center justify-center group-hover:translate-x-1 transition-transform">
                                                <ArrowRight size={16} />
                                            </div>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>

                    {/* History Table */}
                    <div className="mt-12 bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                        <div className="px-10 py-8 border-b border-slate-50 flex items-center justify-between">
                            <div>
                                <h3 className="text-lg font-bold text-slate-900">Recent History</h3>
                                <p className="text-slate-400 text-xs font-medium mt-1">Track your most recent topup requests</p>
                            </div>
                            <button className="px-5 py-2 bg-slate-50 hover:bg-slate-100 rounded-lg text-[10px] font-bold text-slate-600 uppercase tracking-widest transition-colors flex items-center gap-2">
                                View Full Report
                                <ChevronRight size={14} />
                            </button>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead>
                                    <tr className="bg-slate-50/10">
                                        <th className="px-10 py-5 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest whitespace-nowrap">Date & Time</th>
                                        <th className="px-10 py-5 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest whitespace-nowrap">Method</th>
                                        <th className="px-10 py-5 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest whitespace-nowrap">Amount</th>
                                        <th className="px-10 py-5 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest whitespace-nowrap">Status</th>
                                        <th className="px-10 py-5 text-right text-[10px] font-bold text-slate-400 uppercase tracking-widest whitespace-nowrap">Details</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {recentHistory.map((item) => (
                                        <tr key={item.id} className="group hover:bg-indigo-50/30 transition-colors">
                                            <td className="px-10 py-6">
                                                <div className="flex items-center gap-3">
                                                    <div className="text-sm font-bold text-slate-700">{item.date}</div>
                                                    {item.date && item.date.startsWith(new Date().toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' }).replace(/\//g, '-')) && (
                                                        <span className="px-1.5 py-0.5 bg-rose-500 text-white text-[7px] font-black rounded flex items-center gap-1 animate-pulse">
                                                            <div className="w-1 h-1 bg-white rounded-full"></div>
                                                            NEW
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-10 py-6">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-8 h-8 bg-slate-100 rounded-md flex items-center justify-center text-slate-500 group-hover:bg-white group-hover:text-indigo-600 transition-colors">
                                                        {item.method.includes('Bank') ? <Building2 size={14} /> : <Wallet size={14} />}
                                                    </div>
                                                    <span className="text-sm font-bold text-slate-600">{item.method}</span>
                                                </div>
                                            </td>
                                            <td className="px-10 py-6">
                                                <div className="text-sm font-bold text-slate-900">৳ {item.amount}</div>
                                            </td>
                                            <td className="px-10 py-6">
                                                <span className={`px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest flex items-center w-fit gap-1.5 ${
                                                    item.status === 'Completed' ? 'bg-emerald-50 text-emerald-600' :
                                                    item.status === 'Pending' ? 'bg-amber-50 text-amber-600' :
                                                    'bg-rose-50 text-rose-600'
                                                }`}>
                                                    <span className={`w-1.5 h-1.5 rounded-full ${
                                                        item.status === 'Completed' ? 'bg-emerald-500' :
                                                        item.status === 'Pending' ? 'bg-amber-500' :
                                                        'bg-rose-500'
                                                    }`}></span>
                                                    {item.status}
                                                </span>
                                            </td>
                                            <td className="px-10 py-6 text-right">
                                                <button className="p-2.5 bg-slate-50 group-hover:bg-white rounded-lg text-slate-400 group-hover:text-indigo-600 transition-all border border-transparent group-hover:border-indigo-100">
                                                    <ChevronRight size={18} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </main>

            {/* Success Overlay */}
            {showSuccess && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-indigo-950/20 backdrop-blur-md animate-in fade-in duration-300">
                    <div className="bg-white rounded-2xl p-12 text-center shadow-2xl shadow-indigo-900/10 max-w-sm animate-in zoom-in-95 duration-500">
                        <div className="w-24 h-24 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-8 relative">
                           <CheckCircle2 size={64} />
                           <div className="absolute inset-0 bg-emerald-500 rounded-full animate-ping opacity-20"></div>
                        </div>
                        <h2 className="text-2xl font-bold text-slate-900 mb-4 tracking-tighter uppercase">Request Sent!</h2>
                        <p className="text-slate-500 font-medium mb-8">
                            Your top-up request has been submitted successfully. You can track the status in the history tab.
                        </p>
                        <button 
                            onClick={() => setShowSuccess(false)}
                            className="w-full py-4 bg-slate-900 text-white rounded-xl font-bold uppercase tracking-widest transition-all active:scale-95"
                        >
                            Got It
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AgentTopUp;
