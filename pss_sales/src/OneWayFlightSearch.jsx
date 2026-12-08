import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, ShieldCheck, Clock } from 'lucide-react';
import { useAuth } from './utils/AuthContext';
import Header from './components/Header';
import Stepper from './components/Stepper';
import SearchForm from './components/SearchForm';

const OneWayFlightSearch = ({ onSearch, onQuickSale, onSearchClick, onBookingClick, onCashboxClick, initialData }) => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [showVerificationModal, setShowVerificationModal] = useState(false);

    useEffect(() => {
        if (user?.role === 'AGENCY') {
            const agencies = JSON.parse(localStorage.getItem('pss_agencies') || '[]');
            const agency = agencies.find(a => a.id === user.agencyId);
            const isVerified = agency ? (agency.status !== 'KYC Pending' && agency.status !== 'Under Review' && agency.setupStatus?.all_completed) : true;
            
            if (!isVerified) {
                setShowVerificationModal(true);
            }
        }
    }, [user]);

    const handleGoToProfile = () => {
        navigate('/agent-profile');
        setShowVerificationModal(false);
    };

    return (
        <div className="min-h-screen bg-fixed-sky theme-container relative overflow-hidden" style={{ fontFamily: '"Segoe UI", Inter, sans-serif' }}>
            <div className="theme-ambient"><span /><span /><span /></div>
            {/* Verification Modal */}
            {showVerificationModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-300 border border-slate-100">
                        <div className="bg-gradient-to-br from-indigo-600 to-violet-700 p-8 text-center relative overflow-hidden">
                            {/* Decorative background elements */}
                            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 blur-2xl" />
                            <div className="absolute bottom-0 left-0 w-24 h-24 bg-indigo-400/20 rounded-full -ml-12 -mb-12 blur-xl" />
                            
                            <div className="relative z-10">
                                <div className="w-20 h-20 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center mx-auto mb-6 border border-white/30 shadow-xl">
                                    <Clock className="text-white animate-pulse" size={40} />
                                </div>
                                <h3 className="text-2xl font-bold text-white mb-2 tracking-tight">Verification Pending</h3>
                                <p className="text-indigo-100 text-sm leading-relaxed">
                                    Your agency account is currently under review by our compliance team.
                                </p>
                            </div>
                        </div>
                        
                        <div className="p-8">
                            <div className="space-y-4 mb-8">
                                <div className="flex gap-4 items-start">
                                    <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center flex-shrink-0 border border-amber-100">
                                        <AlertCircle className="text-amber-500" size={20} />
                                    </div>
                                    <div>
                                        <h4 className="text-sm font-bold text-slate-800">Restricted Access</h4>
                                        <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                                            Booking features will remain locked until your KYC documents are verified.
                                        </p>
                                    </div>
                                </div>
                                
                                <div className="flex gap-4 items-start">
                                    <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center flex-shrink-0 border border-blue-100">
                                        <ShieldCheck className="text-blue-500" size={20} />
                                    </div>
                                    <div>
                                        <h4 className="text-sm font-bold text-slate-800">Complete Onboarding</h4>
                                        <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                                            Please ensure all required business documents are uploaded in your profile.
                                        </p>
                                    </div>
                                </div>
                            </div>
                            
                            <button
                                onClick={handleGoToProfile}
                                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-4 rounded-2xl transition-all duration-300 flex items-center justify-center gap-2 group shadow-xl shadow-slate-200"
                            >
                                Go to Agent Profile
                                <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
                            </button>
                            
                            <p className="text-center mt-6 text-[10px] text-slate-400 font-medium uppercase tracking-widest">
                                US-Bangla Airlines PSS Support
                            </p>
                        </div>
                    </div>
                </div>
            )}

            <Header onQuickSale={onQuickSale} onSearchClick={onSearchClick} onBookingClick={onBookingClick} onCashboxClick={onCashboxClick} activeTab="booking" />

            <main className="container relative z-10 pb-28 pt-16">
                {/* Page header - Redesigned to match Figma theme */}
                <div className="mb-7 rounded-2xl overflow-hidden relative header-wave-container" style={{ background: 'var(--dash-header)' }}>
                    <div className="px-8 py-10 relative z-10">
                        <div className="flex items-center gap-2 mb-3">
                            <div className="flex items-center bg-white/20 backdrop-blur-md py-1 px-3 gap-1.5 rounded-full border border-white/30">
                                <span className="text-white/90 text-[10px] font-bold uppercase tracking-wider">
                                    Smart Booking
                                </span>
                            </div>
                        </div>
                        <h1 className="text-3xl font-black text-white">New Booking</h1>
                        <p className="text-white/70 text-sm mt-1 max-w-lg">
                            Create a new Passenger Name Record to book flights
                        </p>
                    </div>
                </div>

                <div className="mb-8">
                    <Stepper currentStep={0} />
                </div>

                <SearchForm onSearch={onSearch} initialData={initialData} />
            </main>
        </div>
    );
}

export default OneWayFlightSearch;
