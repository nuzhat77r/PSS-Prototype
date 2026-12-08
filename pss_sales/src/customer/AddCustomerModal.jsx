import React, { useState, useEffect } from 'react';
import { X, User, Lock, FileText, CheckCircle2, ChevronRight, ChevronLeft, AlertCircle, Pencil } from 'lucide-react';

const AddCustomerModal = ({ isOpen, onClose, onSave, initialData = null }) => {
    const [activeTab, setActiveTab] = useState('main'); // 'main' | 'login'
    const isEdit = !!initialData;

    const [formData, setFormData] = useState({
        title: '',
        lastName: '',
        firstName: '',
        middleName: '',
        dob: '',
        email: '',
        idType: '',
        homePhone: '+880',
        mobilePhone: '+880',
        officePhone: '+880',
        nationality: '',
        language: '',
        spokenLanguage: '',
        addressType: '',
        login: '',
        password: '',
        confirmPassword: '',
    });

    useEffect(() => {
        if (isOpen) {
            if (initialData) {
                setFormData({
                    ...formData,
                    ...initialData,
                    password: '', // Don't pre-fill password for security
                    confirmPassword: '',
                });
            } else {
                setFormData({
                    title: '',
                    lastName: '',
                    firstName: '',
                    middleName: '',
                    dob: '',
                    email: '',
                    idType: '',
                    homePhone: '+880',
                    mobilePhone: '+880',
                    officePhone: '+880',
                    nationality: '',
                    language: '',
                    spokenLanguage: '',
                    addressType: '',
                    login: '',
                    password: '',
                    confirmPassword: '',
                });
            }
            setActiveTab('main');
        }
    }, [isOpen, initialData]);

    if (!isOpen) return null;

    const tabs = [
        { id: 'main', label: 'Main Information', icon: <User size={16} /> },
        { id: 'login', label: 'User Login', icon: <Lock size={16} /> }
    ];

    const currentTabIndex = tabs.findIndex(t => t.id === activeTab);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleNext = () => {
        if (currentTabIndex < tabs.length - 1) {
            setActiveTab(tabs[currentTabIndex + 1].id);
        }
    };

    const handleBack = () => {
        if (currentTabIndex > 0) {
            setActiveTab(tabs[currentTabIndex - 1].id);
        }
    };

    const handleSubmit = (e) => {
        if (e) e.preventDefault();
        
        if (formData.password && formData.confirmPassword && formData.password !== formData.confirmPassword) {
            alert("Passwords do not match!");
            return;
        }
        
        // Pass the full form data object up
        onSave(formData);
        onClose();
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 overflow-hidden">
            {/* Backdrop */}
            <div 
                className="absolute inset-0 bg-slate-900/40 backdrop-blur-md transition-opacity animate-in fade-in duration-300"
                onClick={onClose}
            ></div>

            {/* Modal Content */}
            <div className="relative bg-white w-full max-w-4xl rounded-[24px] shadow-2xl flex flex-col max-h-[95vh] animate-in zoom-in-95 slide-in-from-bottom-8 duration-300">
                {/* Header Section */}
                <div className="px-8 pt-8 pb-6 border-b border-slate-50 flex items-start justify-between">
                    <div className="space-y-1">
                        <div className="flex items-center gap-3">
                            <div className={`p-2 rounded-lg ${isEdit ? 'bg-amber-50 text-amber-600' : 'bg-blue-50 text-blue-600'}`}>
                                {isEdit ? <Pencil size={20} /> : <UserPlusIcon className="size-5" />}
                            </div>
                            <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                                {isEdit ? 'Update Customer Profile' : 'Register New Customer'}
                            </h2>
                        </div>
                        {/* <p className="text-sm text-slate-500 font-medium ml-11">Fill in the details below to create a comprehensive customer profile.</p> */}
                    </div>
                    <button 
                        onClick={onClose}
                        className="p-3 hover:bg-slate-100 rounded-full text-slate-400 transition-all hover:rotate-90"
                    >
                        <X size={24} />
                    </button>
                </div>

                {/* Progress / Tab Indicator */}
                <div className="px-8 py-4 bg-slate-50/50 flex items-center justify-center gap-1 border-b border-slate-100">
                    {tabs.map((tab, idx) => {
                        const isCompleted = tabs.findIndex(t => t.id === activeTab) > idx;
                        const isActive = activeTab === tab.id;
                        
                        return (
                            <React.Fragment key={tab.id}>
                                <button 
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`flex items-center gap-3 px-4 py-2 rounded-xl transition-all duration-300 ${isActive ? 'bg-white shadow-md text-blue-600 ring-1 ring-slate-200/50' : isCompleted ? 'text-blue-600' : 'text-slate-400 hover:text-slate-600'}`}
                                >
                                    <div className={`size-8 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all ${isActive ? 'bg-blue-600 border-blue-600 text-white' : isCompleted ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-200 text-slate-400'}`}>
                                        {isCompleted ? <CheckCircle2 size={16} /> : idx + 1}
                                    </div>
                                    <span className="text-sm font-bold tracking-tight whitespace-nowrap">{tab.label}</span>
                                </button>
                                {idx < tabs.length - 1 && (
                                    <div className="h-0.5 w-8 bg-slate-200 mx-2 rounded-full overflow-hidden shrink-0">
                                        <div className={`h-full bg-blue-500 transition-all duration-500 ${isCompleted ? 'w-full' : 'w-0'}`}></div>
                                    </div>
                                )}
                            </React.Fragment>
                        );
                    })}
                </div>

                {/* Content Area */}
                <div className="flex-1 overflow-y-auto p-8 space-y-8">
                    {activeTab === 'main' && (
                        <div className="animate-in fade-in slide-in-from-right-8 duration-500 space-y-10">
                            {/* Section 1: Personal Identity */}
                            <section>
                                <div className="flex items-center gap-2 mb-6 border-b border-slate-100 pb-2">
                                    <div className="size-2 bg-blue-500 rounded-full"></div>
                                    <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">Personal Identity</h3>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                                    <FormSelect label="Title" name="title" value={formData.title} onChange={handleInputChange} options={['Mr.', 'Mrs.', 'Ms.', 'Dr.']} />
                                    <FormInput label="First Name" name="firstName" value={formData.firstName} onChange={handleInputChange} required placeholder="John" />
                                    <FormInput label="Middle Name" name="middleName" value={formData.middleName} onChange={handleInputChange} placeholder="Quincy" />
                                    <FormInput label="Last Name" name="lastName" value={formData.lastName} onChange={handleInputChange} required placeholder="Doe" />
                                    <div className="md:col-span-1">
                                        <FormInput label="Date of Birth" name="dob" type="date" value={formData.dob} onChange={handleInputChange} />
                                    </div>
                                    <div className="md:col-span-1">
                                        <FormInput label="Nationality" name="nationality" value={formData.nationality} onChange={handleInputChange} options={['Bangladeshi', 'Emirati', 'Saudi', 'American']} />
                                    </div>
                                    <div className="md:col-span-2">
                                        <FormSelect label="Identification Type" name="idType" value={formData.idType} onChange={handleInputChange} options={['Passport', 'National ID', 'NID', 'Driving License']} />
                                    </div>
                                </div>
                            </section>

                            {/* Section 2: Contact Details */}
                            <section>
                                <div className="flex items-center gap-2 mb-6 border-b border-slate-100 pb-2">
                                    <div className="size-2 bg-emerald-500 rounded-full"></div>
                                    <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">Contact Details</h3>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    <div className="md:col-span-1">
                                        <FormInput label="E-mail" name="email" type="email" placeholder="john.doe@example.com" value={formData.email} onChange={handleInputChange} required />
                                    </div>
                                    <FormInput label="Mobile Phone" name="mobilePhone" value={formData.mobilePhone} onChange={handleInputChange} required placeholder="+880 1xxx..." />
                                    <FormInput label="Home Phone" name="homePhone" value={formData.homePhone} onChange={handleInputChange} placeholder="+880 1xxx..." />
                                    <FormInput label="Office Phone" name="officePhone" value={formData.officePhone} onChange={handleInputChange} placeholder="+880 1xxx..." />
                                    <FormSelect label="Address Type" name="addressType" value={formData.addressType} onChange={handleInputChange} options={['Home', 'Office', 'Other']} />
                                </div>
                            </section>

                            {/* Section 3: Preferences & IDs */}
                            <section>
                                <div className="flex items-center gap-2 mb-6 border-b border-slate-100 pb-2">
                                    <div className="size-2 bg-amber-500 rounded-full"></div>
                                    <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">Preferences & IDs</h3>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <FormSelect label="System Language" name="language" value={formData.language} onChange={handleInputChange} options={['English', 'Bengali', 'Arabic']} />
                                    <FormSelect label="Spoken Language" name="spokenLanguage" value={formData.spokenLanguage} onChange={handleInputChange} options={['English', 'Bengali', 'Arabic']} />
                                </div>
                            </section>
                        </div>
                    )}

                    {activeTab === 'login' && (
                        <div className="max-w-2xl mx-auto space-y-8 animate-in fade-in slide-in-from-right-8 duration-500">
                            <div className="bg-slate-50 p-8 rounded-[24px] border border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="md:col-span-2">
                                    <FormInput label="Login / Username" name="login" value={formData.login} onChange={handleInputChange} placeholder="johndoe123" />
                                </div>
                                <FormInput label="Password" name="password" type="password" value={formData.password} onChange={handleInputChange} placeholder="••••••••" />
                                <FormInput label="Confirm Password" name="confirmPassword" type="password" value={formData.confirmPassword} onChange={handleInputChange} placeholder="••••••••" />
                                
                                {formData.password && formData.confirmPassword && (
                                    <div className={`md:col-span-2 flex items-center gap-2 text-xs font-bold py-2 px-4 rounded-lg animate-in fade-in duration-300 ${formData.password === formData.confirmPassword ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500'}`}>
                                        {formData.password === formData.confirmPassword ? (
                                            <><CheckCircle2 size={14} /> Passwords match perfectly</>
                                        ) : (
                                            <><AlertCircle size={14} /> Passwords do not match</>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}


                </div>

                {/* Footer Controls */}
                <div className="px-8 py-6 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between rounded-b-[24px]">
                    <button 
                        type="button"
                        onClick={onClose}
                        className="px-6 py-3 text-sm font-bold text-slate-400 hover:text-slate-700 transition-colors"
                    >
                        Cancel registration
                    </button>
                    
                    <div className="flex items-center gap-4">
                        {currentTabIndex > 0 && (
                            <button 
                                onClick={handleBack}
                                className="flex items-center gap-2 px-6 py-3 text-sm font-bold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-all active:scale-95"
                            >
                                <ChevronLeft size={18} />
                                Back
                            </button>
                        )}
                        
                        {currentTabIndex < tabs.length - 1 ? (
                            <button 
                                onClick={handleNext}
                                className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-xl text-sm font-bold shadow-xl shadow-blue-100 transition-all active:scale-95 flex items-center gap-2 group"
                            >
                                Next Step
                                <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
                            </button>
                        ) : (
                            <button 
                                onClick={handleSubmit}
                                className={`px-10 py-3 rounded-xl text-sm font-bold shadow-2xl transition-all active:scale-95 flex items-center gap-2 group ${isEdit ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-100' : 'bg-slate-900 hover:bg-black text-white shadow-slate-200'}`}
                            >
                                <CheckCircle2 size={18} className="group-hover:scale-110 transition-transform" />
                                {isEdit ? 'Update Profile' : 'Register Customer'}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

// Sub-components
const UserPlusIcon = ({ className }) => (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
    </svg>
);

const FormInput = ({ label, name, value, onChange, type = "text", placeholder, required }) => (
    <div className="flex flex-col gap-2">
        <label className="text-[11px] font-bold text-slate-400 uppercase tracking-widest pl-1">
            {label} {required && <span className="text-red-500">*</span>}
        </label>
        <input 
            type={type}
            name={name}
            value={value}
            onChange={onChange}
            placeholder={placeholder || label}
            required={required}
            className="w-full p-3 bg-white border border-slate-200 rounded-xl text-[13px] font-medium outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all shadow-sm placeholder:text-slate-300"
        />
    </div>
);

const FormSelect = ({ label, name, value, onChange, options }) => (
    <div className="flex flex-col gap-2">
        <label className="text-[11px] font-bold text-slate-400 uppercase tracking-widest pl-1">{label}</label>
        <select 
            name={name}
            value={value}
            onChange={onChange}
            className="w-full p-3 bg-white border border-slate-200 rounded-xl text-[13px] font-medium outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all shadow-sm appearance-none cursor-pointer"
        >
            <option value="">Select Option</option>
            {options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
        </select>
    </div>
);

export default AddCustomerModal;
