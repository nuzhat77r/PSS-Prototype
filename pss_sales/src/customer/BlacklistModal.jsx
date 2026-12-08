import React, { useState, useEffect } from 'react';
import { X, ShieldAlert, MapPin, Save, Globe, PlaneTakeoff } from 'lucide-react';

const BlacklistModal = ({ isOpen, onClose, customer, onSave, mode = 'blacklist' }) => {
    const isReadOnly = mode === 'whitelist';
    const [formData, setFormData] = useState({
        title: '', ruleNumber: '', isAlert: false, isBlock: false,
        bookingDateStart: '', bookingDateEnd: '',
        travelDateStart: '', travelDateEnd: '',
        message: '', activeBO: true, activeFO: true,
        operatingCarrier: '', depAirport: '', originCountry: '',
        arrAirport: '', destCountry: ''
    });

    // Auto-fill logic if you open this for a specific customer
    useEffect(() => {
        if (customer && isOpen) {
            setFormData(prev => ({
                ...prev,
                title: ` ${customer.firstName} ${customer.lastName}`,
                message: `Manual flag added for PNR: ${customer.pnr || 'N/A'}`
            }));
        }
    }, [customer, isOpen]);

    if (!isOpen) return null;

    const handleInputChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
    };

    return (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
            
            <div className="relative bg-white w-full max-w-4xl rounded-3xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden border border-slate-200">
                
                {/* Header */}
                <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                    <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg shadow-inner ${isReadOnly ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}`}>
                            {isReadOnly ? <ShieldAlert className="rotate-180" size={24} /> : <ShieldAlert size={24} />}
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-slate-900">{isReadOnly ? 'Whitelist Customer' : 'Blacklist a Customer'}</h2>
                            <p className="text-xs text-slate-500 font-medium italic">{isReadOnly ? 'Remove restriction and clear alert' : 'Strictly for Routing & Booking restrictions'}</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-white rounded-full transition-colors shadow-sm border border-transparent hover:border-slate-200">
                        <X size={20} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-8 space-y-12">
                    

                    {/* Section 0: Customer Info (Read Only) */}
                    <section>
                         <div className="flex items-center gap-2 mb-6 border-l-4 border-blue-500 pl-4">
                            <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400">Customer Details (ReadOnly)</h3>
                        </div>
                        <div className="space-y-6 bg-slate-50/50 p-6 rounded-2xl border border-slate-100 mb-8">
                            {/* Personal Info */}
                            <div>
                                <h4 className="text-xs font-bold text-slate-800 uppercase mb-4 border-b border-slate-200 pb-2">Personal Information</h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                    <ReadOnlyInput label="Last Name" value={customer?.lastName || '-'} />
                                    <ReadOnlyInput label="First Name" value={customer?.firstName || 'Hasan'} />
                                    <ReadOnlyInput label="Middle Name" value={customer?.middleName || ''} />
                                    <ReadOnlyInput label="Birthdate" value={customer?.dob || '31/10/1985'} />
                                    <ReadOnlyInput label="Gender" value={customer?.gender || 'Male'} />
                                    <ReadOnlyInput label="Nationality" value={customer?.nationality || 'Bangladeshi'} />
                                    <ReadOnlyInput label="E-mail" value={customer?.email || 'N/A'} />
                                    <ReadOnlyInput label="Phone Number" value={customer?.phone || customer?.mobile || '+880 1812-345678'} />
                                </div>
                            </div>

                            {/* Travel Documents */}
                            <div>
                                <h4 className="text-xs font-bold text-slate-800 uppercase mb-4 border-b border-slate-200 pb-2">Travel Documents</h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                    <ReadOnlyInput label="Document Type" value={customer?.documentType || 'Passport'} />
                                    <ReadOnlyInput label="Document Number" value={customer?.documentNumber || 'EB0563366'} />
                                    <ReadOnlyInput label="Expiry Date" value={customer?.expiryDate || '03/06/2033'} />
                                    <ReadOnlyInput label="Issuing Country" value={customer?.issuingCountry || 'Bangladesh'} />
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Section 1: Alert Configuration */}
                    <section>
                        <div className="flex items-center gap-2 mb-6 border-l-4 border-red-500 pl-4">
                            <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400">Rule Definition</h3>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                            <div className="md:col-span-2">
                                <FormInput label="Title" name="title" value={formData.title} onChange={handleInputChange} placeholder="Reason for restriction..." disabled={isReadOnly} />
                            </div>
                            <FormInput label="Rule Number" name="ruleNumber" value={formData.ruleNumber} onChange={handleInputChange} placeholder="BL-1001" disabled={isReadOnly} />
                            
                            <div className="flex items-end gap-6 pb-2">
                                <Checkbox label="Alert Only" name="isAlert" checked={formData.isAlert} onChange={handleInputChange} disabled={isReadOnly} />
                                <Checkbox label="Hard Block" name="isBlock" checked={formData.isBlock} onChange={handleInputChange} color="red" disabled={isReadOnly} />
                            </div>

                            <FormInput type="date" label="Booking From" name="bookingDateStart" value={formData.bookingDateStart} onChange={handleInputChange} disabled={isReadOnly} />
                            <FormInput type="date" label="Booking To" name="bookingDateEnd" value={formData.bookingDateEnd} onChange={handleInputChange} disabled={isReadOnly} />
                            <FormInput type="date" label="Travel From" name="travelDateStart" value={formData.travelDateStart} onChange={handleInputChange} disabled={isReadOnly} />
                            <FormInput type="date" label="Travel To" name="travelDateEnd" value={formData.travelDateEnd} onChange={handleInputChange} disabled={isReadOnly} />
                            
                            <div className="md:col-span-3">
                                <FormInput label="Message to Agents" name="message" value={formData.message} onChange={handleInputChange} placeholder="Instruction for Front Office..." disabled={isReadOnly} />
                            </div>
                            <div className="flex flex-col justify-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100">
                                <Checkbox label="Show in BO" name="activeBO" checked={formData.activeBO} onChange={handleInputChange} disabled={isReadOnly} />
                                <Checkbox label="Show in FO" name="activeFO" checked={formData.activeFO} onChange={handleInputChange} disabled={isReadOnly} />
                            </div>
                        </div>
                    </section>

                    {/* Section 2: Routing & Logistics */}
                    <section>
                        <div className="flex items-center gap-2 mb-6 border-l-4 border-emerald-500 pl-4">
                            <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400">Geographic & Carrier Limits</h3>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            {/* <FormSelect 
                                icon={<PlaneTakeoff size={14}/>}
                                label="Operating Carrier" name="operatingCarrier" value={formData.operatingCarrier} onChange={handleInputChange} 
                                options={['US-Bangla Airlines', 'Emirates', 'Qatar Airways', 'Air India']} 
                            /> */}
                            
                            <div className="space-y-6">
                                <FormSelect label="Departure Airport" name="depAirport" value={formData.depAirport} onChange={handleInputChange} options={['Dhaka (DAC)', 'Dubai (DXB)', 'London (LHR)']} disabled={isReadOnly} />
                                <FormSelect icon={<Globe size={14}/>} label="Origin Country" name="originCountry" value={formData.originCountry} onChange={handleInputChange} options={['Bangladesh', 'UAE', 'UK']} disabled={isReadOnly} />
                            </div>

                            <div className="space-y-6">
                                <FormSelect label="Arrival Airport" name="arrAirport" value={formData.arrAirport} onChange={handleInputChange} options={['Chittagong (CGP)', 'Cox\'s Bazar (CXB)', 'Singapore (SIN)']} disabled={isReadOnly} />
                                <FormSelect icon={<Globe size={14}/>} label="Final Destination" name="destCountry" value={formData.destCountry} onChange={handleInputChange} options={['Bangladesh', 'Singapore', 'Thailand']} disabled={isReadOnly} />
                            </div>
                        </div>
                    </section>
                </div>

                {/* Footer */}
                <div className="px-8 py-6 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-4">
                    <button onClick={onClose} className="text-sm font-bold text-slate-400 hover:text-slate-600 px-4">
                        Cancel
                    </button>
                    <button 
                        onClick={() => onSave(formData)}
                        className={`flex items-center gap-2 text-white px-10 py-3 rounded-2xl text-sm font-bold transition-all shadow-lg active:scale-95 ${
                            isReadOnly 
                                ? 'bg-emerald-600 hover:bg-emerald-700 hover:shadow-emerald-200' 
                                : 'bg-red-600 hover:bg-red-700 hover:shadow-red-200'
                        }`}
                    >
                        <Save size={18} />
                        {isReadOnly ? 'Confirm Whitelist' : 'Apply Rule'}
                    </button>
                </div>
            </div>
        </div>
    );
};

// Reusable UI Components
const FormInput = ({ label, name, value, onChange, type = "text", placeholder, disabled }) => (
    <div className={`flex flex-col gap-1.5 ${disabled ? 'opacity-60 pointer-events-none' : ''}`}>
        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{label}</label>
        <input 
            type={type} name={name} value={value} onChange={onChange} placeholder={placeholder} disabled={disabled}
            className="w-full p-3 bg-white border border-slate-200 rounded-xl text-sm font-medium outline-none focus:ring-4 focus:ring-red-50/50 focus:border-red-200 transition-all shadow-sm placeholder:text-slate-300 disabled:bg-slate-100"
        />
    </div>
);

const FormSelect = ({ label, name, value, onChange, options, icon, disabled }) => (
    <div className={`flex flex-col gap-1.5 ${disabled ? 'opacity-60 pointer-events-none' : ''}`}>
        <div className="flex items-center gap-2 ml-1">
            {icon && <span className="text-slate-400">{icon}</span>}
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</label>
        </div>
        <select 
            name={name} value={value} onChange={onChange} disabled={disabled}
            className="w-full p-3 bg-white border border-slate-200 rounded-xl text-sm font-medium outline-none focus:ring-4 focus:ring-emerald-50/50 focus:border-emerald-200 transition-all shadow-sm cursor-pointer appearance-none disabled:bg-slate-100"
        >
            <option value="">Any / All</option>
            {options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
        </select>
    </div>
);

const Checkbox = ({ label, name, checked, onChange, color = "blue", disabled }) => (
    <label className={`flex items-center gap-3 cursor-pointer group ${disabled ? 'opacity-60 pointer-events-none' : ''}`}>
        <div className="relative flex items-center">
            <input 
                type="checkbox" name={name} checked={checked} onChange={onChange} disabled={disabled}
                className={`w-5 h-5 rounded-md border-slate-300 text-${color}-600 focus:ring-${color}-500 transition-all cursor-pointer disabled:bg-slate-200`}
            />
        </div>
        <span className="text-xs font-bold text-slate-600 group-hover:text-slate-900 transition-colors uppercase tracking-tight">{label}</span>
    </label>
);

const ReadOnlyInput = ({ label, value }) => (
    <div className="flex flex-col gap-1.5 opacity-75">
        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{label}</label>
        <div className="w-full p-3 bg-slate-100 border border-slate-200 rounded-xl text-sm font-medium text-slate-700">
            {value}
        </div>
    </div>
);

export default BlacklistModal;