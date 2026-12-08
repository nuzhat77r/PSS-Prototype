import React from 'react';
import Header from '../../components/Header';
import { ArrowLeft, ShieldAlert, AlertTriangle, CheckCircle2, Info, ArrowRight, Image as ImageIcon } from 'lucide-react';

const BlacklistCustomerGuide = ({ onBookingClick, onSearchClick, onCashboxClick }) => {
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
                    <div className="bg-gradient-to-br from-indigo-700 to-indigo-900 px-8 py-8 text-white relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -mr-32 -mt-32" />
                        <div className="relative z-10">
                            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center mb-3">
                                <ShieldAlert size={20} />
                            </div>
                            <h1 className="text-2xl font-black mb-1">How to Blacklist a Customer</h1>
                            <p className="text-indigo-100 text-[13px] max-w-xl">Restricting problematic passengers from future bookings.</p>
                        </div>
                    </div>

                    <div className="p-8">
                        {/* Warning Box */}
                        <div className="bg-rose-50 border border-rose-100 rounded-xl p-4 mb-6 flex gap-3">
                            <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-rose-500 shadow-sm flex-shrink-0">
                                <AlertTriangle size={16} />
                            </div>
                            <p className="text-[12px] text-rose-900 leading-relaxed">
                                <strong>Caution:</strong> Blacklisting is a critical action that prevents any PNR creation across the network.
                            </p>
                        </div>

                        {/* Step by Step */}
                        <div className="space-y-8">
                            <section>
                                <div className="flex items-center gap-2 mb-3">
                                    <span className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center text-[11px] font-bold">1</span>
                                    <h2 className="text-md font-bold text-slate-800">Identify the Profile</h2>
                                </div>
                                <div className="pl-8 text-slate-600 space-y-3">
                                    <p className="text-[13px]">Search for the customer using their Passport Number or Unique ID.</p>
                                    
                                    {/* Image Placeholder */}
                                    <div className="rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-6 flex flex-col items-center justify-center gap-2 group hover:border-indigo-300 transition-colors">
                                        <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-slate-400 group-hover:text-indigo-500 shadow-sm transition-colors">
                                            <ImageIcon size={20} />
                                        </div>
                                        <div className="text-[11px] font-bold text-slate-400 group-hover:text-indigo-600 uppercase tracking-widest">Search Result Screenshot</div>
                                    </div>
                                </div>
                            </section>

                            <section>
                                <div className="flex items-center gap-2 mb-3">
                                    <span className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center text-[11px] font-bold">2</span>
                                    <h2 className="text-md font-bold text-slate-800">Access Security Settings</h2>
                                </div>
                                <div className="pl-8 text-slate-600 space-y-3">
                                    <p className="text-[13px]">Open profile details and go to the <strong className="text-slate-800">Status & Security</strong> tab.</p>
                                </div>
                            </section>

                            <section>
                                <div className="flex items-center gap-2 mb-3">
                                    <span className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center text-[11px] font-bold">3</span>
                                    <h2 className="text-md font-bold text-slate-800">Apply Blacklist Status</h2>
                                </div>
                                <div className="pl-8 text-slate-600 space-y-4">
                                    <p className="text-[13px]">Toggle <strong className="text-rose-600">Blacklist Status</strong> to ON and provide a reason.</p>
                                    
                                    {/* Image Placeholder */}
                                    <div className="rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-6 flex flex-col items-center justify-center gap-2 group hover:border-indigo-300 transition-colors">
                                        <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-slate-400 group-hover:text-indigo-500 shadow-sm transition-colors">
                                            <ImageIcon size={20} />
                                        </div>
                                        <div className="text-[11px] font-bold text-slate-400 group-hover:text-indigo-600 uppercase tracking-widest">Security Tab Toggle Screenshot</div>
                                    </div>
                                </div>
                            </section>
                        </div>

                        {/* Footer */}
                        <div className="mt-8 pt-6 border-t border-slate-100 flex items-center justify-between">
                            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">USBA-DOC-CP02</div>
                            <div className="text-[10px] text-slate-400">© 2026 USBA PSS</div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default BlacklistCustomerGuide;
