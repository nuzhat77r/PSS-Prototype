import React, { useState } from 'react';
import Header from './components/Header';
import BookingHistoryModal from './components/BookingHistoryModal';
import {
    Printer, RefreshCw, Layers, Plus, Settings, Link, Share2,
    DollarSign, XCircle, CheckSquare, CreditCard, Edit3,
    FileText, Plane, Download, Trash2, ArrowRight, ArrowLeft, ChevronDown, ChevronUp, Clock
} from 'lucide-react';

const RoundTripBookingManagement = ({ searchData, onHome, onBookingClick, onSearchClick }) => {
    const pnrRef = "08M8OK";
    const customerName = "PSS PSS (12402190)";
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

    // Helper to format date
    const formatDate = (dateStr) => {
        if (!dateStr) return 'Wed 15/01';
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: '2-digit' });
    };

    const handleAction = (actionName) => {
        alert(`Action triggered: ${actionName}`);
    };

    const handlePrint = () => {
        window.print();
    };

    const ActionButton = ({ icon: Icon, label, badge, width = "auto", onClick }) => (
        <button
            onClick={onClick || (() => handleAction(label))}
            className={`
            group flex items-center justify-center gap-2 px-4 py-2.5 rounded 
            bg-[#17a2b8] hover:bg-[#138496] text-white 
            shadow-sm hover:shadow-md transition-all duration-200 
            text-xs font-bold tracking-wide
            ${width === 'full' ? 'w-full' : ''}
        `}>
            <Icon size={14} strokeWidth={2.5} className="group-hover:scale-110 transition-transform" />
            <span>{label}</span>
            {badge && <span className="ml-1 bg-white/20 px-1.5 py-0.5 rounded text-[10px]">{badge}</span>}
        </button>
    );

    const IconButton = ({ icon: Icon, onClick }) => (
        <button
            onClick={onClick}
            className="w-9 h-9 flex items-center justify-center rounded bg-gray-100/50 hover:bg-gray-200 text-gray-400 border border-gray-200 transition-colors">
            <Icon size={18} />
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
                {/* Back Button */}
                <button
                    onClick={onHome}
                    className="mb-4 flex items-center gap-2 text-gray-500 hover:text-[#17a2b8] font-bold text-sm transition-colors"
                >
                    <ArrowLeft size={16} /> Back to Search
                </button>

                {/* Main Card */}
                <div className="bg-white rounded shadow-xl overflow-hidden border border-gray-100">

                    {/* Header Row */}
                    <div className="flex">
                        <div className="flex-1 bg-white p-6 flex items-center border-b border-gray-100">
                            <h1 className="text-3xl font-black text-gray-800 tracking-tight">{pnrRef}</h1>
                        </div>
                        <div className="bg-[#f0ad4e] w-48 flex items-center justify-center relative overflow-hidden">
                            <div className="absolute inset-0 bg-yellow-500/10"></div>
                            <span className="text-white text-xl font-bold uppercase tracking-widest relative z-10 shadow-sm">Option</span>
                        </div>
                    </div>

                    {/* Actions Grid */}
                    <div className="p-6 bg-white space-y-4 border-b border-gray-100">
                        <div className="flex gap-3 flex-wrap">
                            <IconButton icon={Download} onClick={() => handleAction('Download')} />
                            <ActionButton icon={RefreshCw} label="Refresh" onClick={() => window.location.reload()} />
                            <ActionButton icon={Layers} label="PNR - Segment display" />
                            <ActionButton icon={Printer} label="Print PNR" onClick={handlePrint} />
                        </div>

                        <div className="flex gap-3 flex-wrap">
                            <IconButton icon={Edit3} onClick={() => handleAction('Edit')} />
                            <ActionButton icon={Plus} label="Add new tickets" />
                            <ActionButton icon={Settings} label="Manage ancillaries" />
                            <ActionButton icon={Link} label="Copy link to PNR in FO" onClick={() => { navigator.clipboard.writeText(window.location.href); alert('Link copied!'); }} />
                            <ActionButton icon={Share2} label="Transfer PNR" />
                            <ActionButton icon={DollarSign} label="Change sale currency" />
                        </div>

                        <div className="flex gap-3 flex-wrap">
                            <IconButton icon={ArrowRight} onClick={() => handleAction('Next')} />
                            <ActionButton icon={CheckSquare} label="CRM Tracking" />
                            <ActionButton icon={FileText} label="Travel policies" />
                            <ActionButton icon={Download} label="PNR Documents" badge="0" />
                        </div>

                        <div className="flex gap-3 flex-wrap">
                            <IconButton icon={DollarSign} onClick={() => handleAction('Finance')} />
                            <ActionButton icon={Download} label="Cash" />
                            <ActionButton icon={XCircle} label="Cancel booking" onClick={() => { if (confirm('Are you sure you want to cancel?')) handleAction('Cancel Booking'); }} />
                            <ActionButton icon={CheckSquare} label="Issue" />
                            <ActionButton icon={CreditCard} label="Online payments monitoring" />
                            <button onClick={() => handleAction('Refund Ancillary')} className="bg-[#6c757d] hover:bg-[#5a6268] text-white px-4 py-2.5 rounded text-xs font-bold flex items-center gap-2 shadow-sm transition-colors">
                                <RefreshCw size={14} /> Refund ancillary
                            </button>
                            <button onClick={() => setIsHistoryModalOpen(true)} className="bg-[#17a2b8] hover:bg-[#138496] text-white px-4 py-2.5 rounded text-xs font-bold flex items-center gap-2 shadow-sm transition-colors">
                                <Clock size={14} /> History
                            </button>
                            <ActionButton icon={Edit3} label="Manual pricing" />
                        </div>
                    </div>

                    <div className="p-6 bg-[#f8f9fa]">
                        <SectionBlock
                            title="Customers"
                            badge="1"
                            open={sectionOpen.customers}
                            onToggle={() => setSectionOpen((prev) => ({ ...prev, customers: !prev.customers }))}
                            actions={(
                                <select className="bg-white border border-[#17a2b8] text-[#17a2b8] text-xs font-bold rounded px-3 py-1.5 cursor-pointer hover:bg-cyan-50 focus:outline-none transition-colors">
                                    <option>Currency of sales BDT</option>
                                </select>
                            )}
                        >
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div>
                                    <div className="text-xs font-bold text-gray-400 uppercase tracking-wider">Customer</div>
                                    <div className="mt-1 text-sm font-bold text-[#0088cc]">{customerName}</div>
                                </div>
                                <div>
                                    <div className="text-xs font-bold text-gray-400 uppercase tracking-wider">Contact</div>
                                    <div className="mt-1 text-sm font-bold text-gray-700">+8801700000000</div>
                                </div>
                                <div>
                                    <div className="text-xs font-bold text-gray-400 uppercase tracking-wider">Payment</div>
                                    <div className="mt-1 text-sm font-bold text-gray-700">Cash down (BDT)</div>
                                </div>
                            </div>
                        </SectionBlock>

                        <SectionBlock
                            title="Itinerary"
                            badge="2"
                            open={sectionOpen.itinerary}
                            onToggle={() => setSectionOpen((prev) => ({ ...prev, itinerary: !prev.itinerary }))}
                        >
                            <div className="space-y-2">
                                <div className="bg-[#006080] text-white h-12 flex items-stretch rounded overflow-hidden">
                                    <div className="px-6 flex items-center gap-3 bg-[#0a4f66] min-w-[200px]">
                                        <Plane size={18} />
                                        <span className="font-bold text-sm tracking-wide">
                                            {searchData?.route?.origin || 'DAC'} - {searchData?.route?.destination || 'CXB'}
                                        </span>
                                    </div>

                                    <div className="px-6 flex items-center gap-2 flex-grow border-l border-[#0a4f66]/50">
                                        <span className="font-medium text-blue-100 text-xs uppercase">Departure</span>
                                        <span className="font-bold text-sm">{formatDate(searchData?.date)}</span>
                                    </div>

                                    <div className="flex items-center">
                                        <button onClick={() => handleAction('Update Taxes')} className="h-full px-6 bg-[#17a2b8] hover:bg-[#138496] text-xs font-bold tracking-wide transition-colors">
                                            Update taxes
                                        </button>
                                        <button onClick={() => handleAction('Delete')} className="h-full px-6 bg-[#17a2b8] hover:bg-[#138496] text-xs font-bold tracking-wide transition-colors border-l border-cyan-800/20">
                                            Delete
                                        </button>
                                    </div>
                                </div>

                                <div className="bg-[#006080] text-white h-12 flex items-stretch rounded overflow-hidden">
                                    <div className="px-6 flex items-center gap-3 bg-[#0a4f66] min-w-[200px]">
                                        <Plane size={18} className="rotate-180" />
                                        <span className="font-bold text-sm tracking-wide">
                                            {searchData?.route?.destination || 'CXB'} - {searchData?.route?.origin || 'DAC'}
                                        </span>
                                    </div>

                                    <div className="px-6 flex items-center gap-2 flex-grow border-l border-[#0a4f66]/50">
                                        <span className="font-medium text-blue-100 text-xs uppercase">Return</span>
                                        <span className="font-bold text-sm">{formatDate(searchData?.returnDate)}</span>
                                    </div>

                                    <div className="flex items-center">
                                        <button onClick={() => handleAction('Update Taxes')} className="h-full px-6 bg-[#17a2b8] hover:bg-[#138496] text-xs font-bold tracking-wide transition-colors">
                                            Update taxes
                                        </button>
                                        <button onClick={() => handleAction('Delete')} className="h-full px-6 bg-[#17a2b8] hover:bg-[#138496] text-xs font-bold tracking-wide transition-colors border-l border-cyan-800/20">
                                            Delete
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </SectionBlock>
                    </div>
                </div>

                {/* Booking History Modal */}
                <BookingHistoryModal
                    pnr={pnrRef}
                    history={[
                        {
                            type: "PNR_CREATED",
                            action: "PNR Created",
                            description: `PNR ${pnrRef} created for Round Trip`,
                            timestamp: new Date().toISOString(),
                            performedBy: "Sales Agent",
                            role: "SALES",
                            details: { Route: "DAC-CXB-DAC" }
                        }
                    ]}
                    isOpen={isHistoryModalOpen}
                    onClose={() => setIsHistoryModalOpen(false)}
                    currentUser={{ name: "Sales Agent", role: "SALES" }}
                />
            </div>
        </div>
    );
};

export default RoundTripBookingManagement;
