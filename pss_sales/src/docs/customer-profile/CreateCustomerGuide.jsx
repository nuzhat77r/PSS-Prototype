import React from 'react';
import Header from '../../components/Header';
import { ArrowLeft, UserPlus, CheckCircle2, Info, ArrowRight, Image as ImageIcon } from 'lucide-react';

const CreateCustomerGuide = ({ onBookingClick, onSearchClick, onCashboxClick }) => {
    return (
        <div className="min-h-screen bg-[var(--bg-page)] theme-container">
            <div className="theme-ambient"><span /><span /><span /></div>
            <Header 
                onSearchClick={onSearchClick} 
                onBookingClick={onBookingClick} 
                onCashboxClick={onCashboxClick} 
                activeTab="documentation" 
            />

            <main className="container mt-6 relative z-10 pb-10 max-w-4xl mx-auto px-4">
                <div className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
                    {/* Hero Section */}
                    <div className="bg-gradient-to-br from-indigo-600 to-indigo-800 px-8 py-8 text-white relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -mr-32 -mt-32" />
                        <div className="relative z-10">
                            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center mb-3">
                                <UserPlus size={20} />
                            </div>
                            <h1 className="text-2xl font-black mb-1">How to Create a Customer</h1>
                            <p className="text-indigo-100 text-[13px] max-w-xl">Register new passenger profiles in the USBA PSS system.</p>
                        </div>
                    </div>

                    <div className="p-8">
                        {/* Summary Box */}
                        <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 mb-6 flex gap-3">
                            <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-indigo-500 shadow-sm flex-shrink-0">
                                <Info size={16} />
                            </div>
                            <p className="text-[12px] text-indigo-900 leading-relaxed">
                                <strong>Pro Tip:</strong> Complete profiles reduce booking time by up to 60%.
                            </p>
                        </div>

                        {/* Step by Step */}
                        <div className="space-y-8">
                            <section>
                                <div className="flex items-center gap-2 mb-3">
                                    <span className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center text-[11px] font-bold">1</span>
                                    <h2 className="text-md font-bold text-slate-800">Navigate to Profiles</h2>
                                </div>
                                <div className="pl-8 text-slate-600 space-y-3">
                                    <p className="text-[13px]">Select <strong className="text-slate-800">Customers</strong> → <strong className="text-slate-800">Customer Profiles</strong>.</p>
                                    
                                    {/* Image Placeholder */}
                                    <div className="rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-6 flex flex-col items-center justify-center gap-2 group hover:border-indigo-300 transition-colors">
                                        <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-slate-400 group-hover:text-indigo-500 shadow-sm transition-colors">
                                            <ImageIcon size={20} />
                                        </div>
                                        <div className="text-[11px] font-bold text-slate-400 group-hover:text-indigo-600 uppercase tracking-widest">Interface Screenshot Here</div>
                                    </div>
                                </div>
                            </section>

                            <section>
                                <div className="flex items-center gap-2 mb-3">
                                    <span className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center text-[11px] font-bold">2</span>
                                    <h2 className="text-md font-bold text-slate-800">Initialize New Entry</h2>
                                </div>
                                <div className="pl-8 text-slate-600 space-y-3">
                                    <p className="text-[13px]">Click <strong className="text-indigo-600">+ New Customer</strong> at the top right.</p>
                                    <ul className="space-y-1.5 list-none">
                                        {['Have passport ready', 'Collect mobile/email', 'Note SSR preferences'].map((item, i) => (
                                            <li key={i} className="flex items-center gap-2 text-[12px]">
                                                <CheckCircle2 size={12} className="text-emerald-500" /> {item}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </section>

                            <section>
                                <div className="flex items-center gap-2 mb-3">
                                    <span className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center text-[11px] font-bold">3</span>
                                    <h2 className="text-md font-bold text-slate-800">Complete Data Form</h2>
                                </div>
                                <div className="pl-8 text-slate-600 space-y-4">
                                    <p className="text-[13px]">Fill in required fields. Mandatory fields are marked with (*).</p>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <div className="p-3 rounded-lg border border-slate-100 bg-slate-50/50">
                                            <h4 className="text-[10px] font-black uppercase text-slate-400 mb-1 tracking-widest">Personal Info</h4>
                                            <p className="text-[11px] leading-relaxed">Name, DOB, and Gender.</p>
                                        </div>
                                        <div className="p-3 rounded-lg border border-slate-100 bg-slate-50/50">
                                            <h4 className="text-[10px] font-black uppercase text-slate-400 mb-1 tracking-widest">Passport Data</h4>
                                            <p className="text-[11px] leading-relaxed">Number, Country, and Expiry.</p>
                                        </div>
                                    </div>
                                    
                                    {/* Image Placeholder */}
                                    <div className="rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-6 flex flex-col items-center justify-center gap-2 group hover:border-indigo-300 transition-colors">
                                        <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-slate-400 group-hover:text-indigo-50 shadow-sm transition-colors">
                                            <ImageIcon size={20} />
                                        </div>
                                        <div className="text-[11px] font-bold text-slate-400 group-hover:text-indigo-600 uppercase tracking-widest">Form Fields Screenshot</div>
                                    </div>
                                </div>
                            </section>
                        </div>

                        {/* Footer */}
                        <div className="mt-8 pt-6 border-t border-slate-100 flex items-center justify-between">
                            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">USBA-DOC-CP01</div>
                            <div className="text-[10px] text-slate-400">© 2026 USBA PSS</div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default CreateCustomerGuide;
