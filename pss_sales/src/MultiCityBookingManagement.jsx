import React, { useState } from 'react';
import Header from './components/Header';
import BookingHistoryModal from './components/BookingHistoryModal';
import {
    Printer, RefreshCw, Layers, Plus, Settings, Link, Share2,
    DollarSign, XCircle, CheckSquare, CreditCard, Edit3,
    FileText, Plane, Download, Trash2, ArrowRight, ArrowLeft, ChevronDown, ChevronUp, Clock
} from 'lucide-react';

const MultiCityBookingManagement = ({ searchData, onHome, onBookingClick, onSearchClick }) => {
    const pnrRef = "MC8899";
    const customerName = "PSS PSS (12402190)";
    const segments = searchData?.segments || [];
    const [sectionOpen, setSectionOpen] = useState({
        customers: true,
        itinerary: true,
        timeLimit: true,
        remarks: false,
        eticket: false,
        tst: false,
        emd: false,
    });
    const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);

    const ActionButton = ({ icon: Icon, label, onClick }) => (
        <button
            onClick={onClick}
            className="group flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-[#17a2b8] hover:bg-[#138496] text-white shadow-sm hover:shadow-md transition-all duration-200 text-xs font-bold tracking-wide"
        >
            <Icon size={14} strokeWidth={2.5} className="group-hover:scale-110 transition-transform" />
            <span>{label}</span>
        </button>
    );

    const SectionBlock = ({ title, badge, open, onToggle, actions, children }) => (
        <div className="mb-3 rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 bg-[#f6f8fb] border-b border-gray-200">
                <div className="flex items-center gap-3">
                    <button
                        onClick={onToggle}
                        className="w-7 h-7 rounded-full border border-gray-200 bg-white text-gray-500 flex items-center justify-center hover:bg-gray-100"
                        aria-label={open ? `Collapse ${title}` : `Expand ${title}`}
                    >
                        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                    <div className="text-xs font-bold text-gray-500 uppercase tracking-wider">{title}</div>
                    {badge ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-200 text-gray-600">
                            {badge}
                        </span>
                    ) : null}
                </div>
                <div className="flex items-center gap-2 text-gray-500">{actions}</div>
            </div>
            {open ? <div className="px-3 py-3 bg-[#fbfcfe]">{children}</div> : null}
        </div>
    );

    return (
        <div className="min-h-screen bg-[#f4f6f8] font-sans pb-20">
            <Header activeTab="booking" onBookingClick={onBookingClick} onSearchClick={onSearchClick} />

            <div className="container mx-auto mt-12 max-w-6xl animate-in fade-in slide-in-from-bottom-8 duration-700">
                <button
                    onClick={onHome}
                    className="mb-4 flex items-center gap-2 text-gray-500 hover:text-[#17a2b8] font-bold text-sm transition-colors"
                >
                    <ArrowLeft size={16} /> Back to Search
                </button>

                <div className="bg-white rounded shadow-xl overflow-hidden border border-gray-100">
                    <div className="flex">
                        <div className="flex-1 bg-white p-6 flex items-center border-b border-gray-100">
                            <h1 className="text-3xl font-black text-gray-800 tracking-tight">{pnrRef} <span className="text-sm font-normal text-gray-400 ml-2">(Multi-City)</span></h1>
                        </div>
                        <div className="bg-[#f0ad4e] w-48 flex items-center justify-center relative overflow-hidden">
                            <div className="absolute inset-0 bg-yellow-500/10"></div>
                            <span className="text-white text-xl font-bold uppercase tracking-widest relative z-10 shadow-sm">Option</span>
                        </div>
                    </div>

                    <div className="p-8 bg-white space-y-4">
                        <div className="flex gap-3 flex-wrap">
                            <ActionButton icon={Printer} label="Print PNR" onClick={() => window.print()} />
                            <ActionButton icon={RefreshCw} label="Refresh" onClick={() => window.location.reload()} />
                            <ActionButton icon={Clock} label="History" onClick={() => setIsHistoryModalOpen(true)} />
                        </div>
                    </div>

                    <div className="p-6 bg-[#f8f9fa]">
                        <SectionBlock
                            title="Customers"
                            badge="1"
                            open={sectionOpen.customers}
                            onToggle={() => setSectionOpen((prev) => ({ ...prev, customers: !prev.customers }))}
                        >
                            <div className="text-sm font-bold text-[#0088cc]">{customerName}</div>
                        </SectionBlock>

                        <SectionBlock
                            title="Itinerary"
                            badge={segments.length}
                            open={sectionOpen.itinerary}
                            onToggle={() => setSectionOpen((prev) => ({ ...prev, itinerary: !prev.itinerary }))}
                        >
                            {segments.map((seg, idx) => (
                                <div key={idx} className="bg-[#006080] text-white h-12 flex items-stretch border-b border-[#0a4f66]/50 last:border-0 mb-1 rounded overflow-hidden">
                                    <div className="px-6 flex items-center gap-3 bg-[#0a4f66] min-w-[200px]">
                                        <Plane size={18} />
                                        <span className="font-bold text-sm tracking-wide">
                                            {seg.origin} - {seg.destination}
                                        </span>
                                    </div>

                                    <div className="px-6 flex items-center gap-2 flex-grow border-l border-[#0a4f66]/50">
                                        <span className="font-medium text-blue-100 text-xs uppercase">Departure</span>
                                        <span className="font-bold text-sm">{new Date(seg.date).toLocaleDateString()}</span>
                                    </div>
                                </div>
                            ))}
                        </SectionBlock>
                    </div>
                </div>
            </div>
        </div>

        {/* Booking History Modal */}
        <BookingHistoryModal
            pnr={pnrRef}
            history={[
                {
                    type: "PNR_CREATED",
                    action: "PNR Created",
                    description: `PNR ${pnrRef} created for Multi-City trip`,
                    timestamp: new Date().toISOString(),
                    performedBy: "Sales Agent",
                    role: "SALES",
                    details: { Segments: segments.length }
                }
            ]}
            isOpen={isHistoryModalOpen}
            onClose={() => setIsHistoryModalOpen(false)}
            currentUser={{ name: "Sales Agent", role: "SALES" }}
        />
    );
};

export default MultiCityBookingManagement;
