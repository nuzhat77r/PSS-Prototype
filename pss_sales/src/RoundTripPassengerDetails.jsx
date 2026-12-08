import React, { useEffect, useMemo, useState } from 'react';
import Header from './components/Header';
import Stepper from './components/Stepper';
import { ArrowLeft, Plane, ChevronDown, User, Check, X, Calendar, Search, RefreshCw, Plus, Trash2, Info, Lock } from 'lucide-react';
import { createPnr } from './services/api';
import { useAuth } from './utils/AuthContext';
import { canCreateGroupPnr } from './utils/auth';
import { getRbdPricing, formatPrice } from './utils/routePricing';

const RoundTripPassengerDetails = ({ onBack, onBook, searchData, flightSelectionData, customerData, onBookingClick, onSearchClick, onCashboxClick }) => {
    const { user } = useAuth();

    const currencyCode = searchData?.options?.currency || 'BDT';
    const getPrice = (baseBdt) => formatPrice(baseBdt, currencyCode);
    const selectedRbd = flightSelectionData?.selectedRbd || 'M9';

    // Per-leg, route-aware pricing — the same `getRbdPricing` call the selection screen used,
    // so the fare shown here (and the PNR's fareBreakdown/Issue total) always matches what the
    // customer saw picking outbound/inbound flights, instead of separate hardcoded numbers.
    const outboundOrigin = searchData?.route?.origin || 'DAC';
    const outboundDestination = searchData?.route?.destination || 'CXB';
    const outboundPricing = useMemo(
        () => getRbdPricing(selectedRbd, outboundOrigin, outboundDestination),
        [selectedRbd, outboundOrigin, outboundDestination]
    );
    const inboundPricing = useMemo(
        () => getRbdPricing(selectedRbd, outboundDestination, outboundOrigin),
        [selectedRbd, outboundOrigin, outboundDestination]
    );

    const passengerCounts = searchData?.passengers || { adults: 1, children: 0, infants: 0 };
    const totalPassengers = passengerCounts.adults + passengerCounts.children + passengerCounts.infants;

    // Totals — sum of both legs' real route-priced fare, matching flightSelectionData's own totals.
    const totalBaseFareUSD = [outboundPricing, inboundPricing].reduce((sum, p) => (
        sum + passengerCounts.adults * p.adult + passengerCounts.children * p.child + passengerCounts.infants * p.infant
    ), 0);
    const totalTaxesUSD = [outboundPricing, inboundPricing].reduce((sum, p) => sum + totalPassengers * p.tax, 0);
    const grandTotalUSD = totalBaseFareUSD + totalTaxesUSD;
    const displayTotal = getPrice(grandTotalUSD);

    // Booking Success State
    const [showSuccessModal, setShowSuccessModal] = useState(false);
    const [generatedPNR, setGeneratedPNR] = useState(null);
    const [passengerData, setPassengerData] = useState([]);
    const adultPassengerOptions = useMemo(
        () => passengerData
            .map((p, idx) => ({
                idx,
                isAdult: String(p?.type || '').toLowerCase().startsWith('adult'),
                name: `${p.title ? `${p.title} ` : ''}${p.firstName || ''} ${p.lastName || ''}`.trim() || `Adult ${idx + 1}`,
            }))
            .filter((row) => row.isAdult),
        [passengerData]
    );

    const generatePNR = () => {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let pnr = '';
        for (let i = 0; i < 6; i++) {
            pnr += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return pnr;
    };

    const buildCustomerInfo = () => {
        if (!customerData) return null;
        return {
            firstName: customerData.firstName || '',
            lastName: customerData.lastName || '',
            customerId: customerData.customerId || customerData.id,
            id: customerData.id || customerData.customerId,
            title: customerData.title,
            dob: customerData.dob,
        };
    };

    const buildContactInfo = (customerInfo) => {
        if (!customerData) return null;
        const name = customerInfo ? `${customerInfo.firstName || ''} ${customerInfo.lastName || ''}`.trim() : '';
        const mobile = customerData.mobile || customerData.phone || '';
        const email = customerData.email || '';
        if (!name && !mobile && !email) return null;
        return { name, mobile, email };
    };

    const handleBook = async () => {
        try {
            const normalizedPassengers = passengerData.map((p) => {
                const isInfant = String(p?.type || '').toLowerCase().startsWith('infant');
                const linkedAdultIndex = Number.isFinite(p?.linkedAdultIndex) ? Number(p.linkedAdultIndex) : null;
                return {
                    ...p,
                    linkedAdultIndex: isInfant ? linkedAdultIndex : null,
                };
            });
            const unlinkedInfants = normalizedPassengers.filter((p) => (
                String(p?.type || '').toLowerCase().startsWith('infant') && !Number.isFinite(p?.linkedAdultIndex)
            ));
            if (unlinkedInfants.length) {
                alert('Please assign each infant to an adult before booking.');
                return;
            }
            const pnr = generatePNR();
            const outbound = {
                id: 'SEG1',
                origin: searchData?.route?.origin || 'DAC',
                destination: searchData?.route?.destination || 'DXB',
                date: searchData?.date || new Date().toISOString().split('T')[0],
                time: 'TBD',
                flightNumber: flightSelectionData?.selectedOutbound || 'BS107',
                class: flightSelectionData?.selectedRbd || 'Economy',
            };
            const inbound = {
                id: 'SEG2',
                origin: searchData?.route?.destination || 'DXB',
                destination: searchData?.route?.origin || 'DAC',
                date: searchData?.returnDate || searchData?.date || new Date().toISOString().split('T')[0],
                time: 'TBD',
                flightNumber: flightSelectionData?.selectedInbound || 'BS142',
                class: flightSelectionData?.selectedRbd || 'Economy',
            };
            const fareBreakdown = {
                currency: currencyCode,
                segments: [outbound, inbound].map((seg, segIdx) => ({
                    segmentId: seg.id,
                    route: `${seg.origin} - ${seg.destination}`,
                    passengers: normalizedPassengers.map((p, idx) => {
                        const segPricing = segIdx === 0 ? outboundPricing : inboundPricing;
                        const type = p.type || 'Adult';
                        const baseFare = type === 'Child' ? segPricing.child : type === 'Infant' ? segPricing.infant : segPricing.adult;
                        return {
                            passengerId: p.id || `P${idx + 1}`,
                            name: `${p.firstName || 'Passenger'} ${p.lastName || ''}`.trim(),
                            type,
                            fare: baseFare,
                            tax: segPricing.tax,
                        };
                    }),
                })),
            };
            const timeLimitDate = new Date(Date.now() + 30 * 60 * 1000).toISOString().slice(0, 16);
            const customerInfo = buildCustomerInfo();
            const contactInfo = buildContactInfo(customerInfo);
            const createdByUserId =
                (typeof window !== 'undefined' && window.localStorage?.getItem('currentUserId')) ||
                'JB';
            const pnrData = {
                pnr: pnr,
                status: 'BOOKED',
                createdByUserId,
                passengers: normalizedPassengers.map(p => ({
                    firstName: p.firstName || 'PASSENGER',
                    lastName: p.lastName || 'NAME',
                    type: p.type || 'Adult',
                    title: p.title || 'MR',
                    dob: p.dob || '',
                    ffp: p.ffp || '',
                    linkedAdultIndex: Number.isFinite(p?.linkedAdultIndex) ? Number(p.linkedAdultIndex) : null,
                })),
                route: `${searchData?.route?.origin || 'DAC'}-${searchData?.route?.destination || 'DXB'}`,
                date: searchData?.date || new Date().toISOString().split('T')[0],
                totalAmount: displayTotal,
                currency: currencyCode,
                createdAt: new Date().toISOString(),
                fareBreakdown,
                timeLimits: [
                    {
                        id: `tl-${Date.now()}`,
                        city: `${searchData?.route?.destination || 'DXB'} - Destination`,
                        dateTime: timeLimitDate,
                        remarks: 'Auto time limit',
                    }
                ],
                segments: [outbound, inbound],
                ...(customerInfo ? { customer: customerInfo } : {}),
                ...(contactInfo ? { contactInfo } : {}),
            };

            const created = await createPnr(pnrData);
            const finalPnr = created?.pnr || pnr;
            onBook(normalizedPassengers, finalPnr);
            setGeneratedPNR(finalPnr);
            setShowSuccessModal(true);
        } catch (error) {
            console.error('Error creating PNR:', error);
            alert('Failed to create booking. Please try again.');
        }
    };

    // Helper to render forms
    const renderPassengerForm = (type, index, overallIndex) => {
        const passenger = passengerData[overallIndex] || { type, title: 'MR', firstName: '', lastName: '', dob: '', ffp: '' };
        return (
            <div key={`${type}-${index}`} className="card p-0 overflow-hidden mb-6 border border-gray-200 shadow-sm transition-all hover:shadow-md">
                {/* Header */}
                <div className="bg-white p-4 border-b border-gray-100 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold text-sm
                            ${type === 'Adult' ? 'bg-blue-600' : type === 'Child' ? 'bg-green-500' : 'bg-orange-400'}`}>
                            {overallIndex + 1}
                        </div>
                        <h3 className="text-sm font-bold text-gray-800">Passenger {overallIndex + 1} - {type}</h3>
                        {type === 'Adult' && index === 0 && (
                            <span className="bg-blue-50 text-blue-600 text-[10px] px-2 py-0.5 rounded border border-blue-100 font-medium">Primary Contact</span>
                        )}
                    </div>
                    <ChevronDown size={18} className="text-gray-400" />
                </div>

                <div className="p-4 bg-white">
                    {/* Command Center */}
                    <div className="bg-blue-50/50 p-2 rounded-lg border border-blue-100/50 mb-6 flex flex-wrap gap-2">
                        <div className="text-[10px] font-bold text-blue-400 uppercase tracking-widest w-full mb-1 flex items-center gap-1">
                            <div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div> Command Center
                        </div>
                        <button className="flex-1 bg-white border border-blue-200 text-blue-600 px-3 py-1.5 rounded textxs font-bold shadow-sm hover:shadow flex items-center justify-center gap-2 transition-all text-xs">
                            <Search size={12} /> Search
                        </button>
                        <button className="flex-1 bg-white border border-blue-200 text-blue-600 px-3 py-1.5 rounded textxs font-bold shadow-sm hover:shadow flex items-center justify-center gap-2 transition-all text-xs">
                            <RefreshCw size={12} /> FFP
                        </button>
                        <button className="px-3 py-1.5 rounded text-xs font-bold text-red-500 hover:bg-red-50 border border-transparent hover:border-red-100 transition-all flex items-center gap-1">
                            <Trash2 size={12} />
                        </button>
                    </div>

                    {/* Form Fields */}
                    <div className="grid grid-cols-4 gap-4 mb-4">
                        <div className="col-span-1">
                            <label className="text-xs font-semibold text-gray-700 mb-1 block">Title*</label>
                            <select
                                className="w-full h-10 border rounded px-3 text-sm appearance-none bg-white focus:border-blue-500 outline-none"
                                value={passenger.title || (type === 'Infant' ? 'MASTER' : 'MR')}
                                onChange={(e) => handlePassengerChange(overallIndex, 'title', e.target.value)}
                            >
                                <option>MR</option>
                                <option>MRS</option>
                                <option>MS</option>
                                <option>MISS</option>
                                <option>MASTER</option>
                            </select>
                        </div>
                        <div className="col-span-1">
                            <label className="text-xs font-semibold text-gray-700 mb-1 block">First Name*</label>
                            <input
                                type="text"
                                value={passenger.firstName}
                                onChange={(e) => handlePassengerChange(overallIndex, 'firstName', e.target.value)}
                                placeholder="First name"
                                className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                            />
                        </div>
                        <div className="col-span-1">
                            <label className="text-xs font-semibold text-gray-700 mb-1 block">Last Name*</label>
                            <input
                                type="text"
                                value={passenger.lastName}
                                onChange={(e) => handlePassengerChange(overallIndex, 'lastName', e.target.value)}
                                placeholder="Last name"
                                className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                            />
                        </div>
                        <div className="col-span-1">
                            <label className="text-xs font-semibold text-gray-700 mb-1 block">Date of Birth*</label>
                            <input
                                type="date"
                                value={passenger.dob}
                                onChange={(e) => handlePassengerChange(overallIndex, 'dob', e.target.value)}
                                className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                            />
                        </div>
                    </div>
                    {type === 'Infant' && (
                        <div className="bg-yellow-50 border border-yellow-100 rounded p-3 mb-4 flex items-start gap-3">
                            <div className="p-1.5 bg-yellow-100 rounded-full text-yellow-600 mt-1">
                                <Info size={14} />
                            </div>
                            <div className="flex-1">
                                <h4 className="text-xs font-bold text-yellow-800 uppercase mb-1">Adult Association</h4>
                                <p className="text-xs text-yellow-700 mb-2">Assign this infant to one adult passenger.</p>
                                <div className="flex items-center gap-2">
                                    <span className="text-xs text-yellow-800 font-semibold flex items-center gap-1">
                                        <User size={11} />
                                        Linked Adult
                                    </span>
                                    <select
                                        value={Number.isFinite(passenger?.linkedAdultIndex) ? String(passenger.linkedAdultIndex) : ''}
                                        onChange={(e) => handlePassengerChange(overallIndex, 'linkedAdultIndex', e.target.value === '' ? null : Number(e.target.value))}
                                        className="h-8 min-w-[190px] border border-yellow-200 rounded px-2 text-xs bg-white text-slate-700"
                                    >
                                        <option value="">Select Adult</option>
                                        {adultPassengerOptions.map((adult) => (
                                            <option key={`rt-infant-adult-link-${overallIndex}-${adult.idx}`} value={adult.idx}>
                                                {adult.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        );
    };

    let overallIndex = 0;

    const buildPassengers = useMemo(() => {
        const list = [];
        for (let i = 0; i < passengerCounts.adults; i++) {
            list.push({ type: 'Adult', title: 'MR', firstName: '', lastName: '', dob: '', ffp: '' });
        }
        for (let i = 0; i < passengerCounts.children; i++) {
            list.push({ type: 'Child', title: 'MISS', firstName: '', lastName: '', dob: '', ffp: '' });
        }
        for (let i = 0; i < passengerCounts.infants; i++) {
            list.push({ type: 'Infant', title: 'INFANT', firstName: '', lastName: '', dob: '', ffp: '', linkedAdultIndex: passengerCounts.adults > 0 ? 0 : null });
        }
        return list;
    }, [passengerCounts.adults, passengerCounts.children, passengerCounts.infants]);

    useEffect(() => {
        setPassengerData(buildPassengers);
    }, [buildPassengers]);

    const handlePassengerChange = (index, field, value) => {
        setPassengerData((prev) => prev.map((p, i) => (i === index ? { ...p, [field]: value } : p)));
    };

    return (
        <div className="min-h-screen pb-10 bg-[var(--bg-page)] relative">
            <Header activeTab="booking" onBookingClick={onBookingClick} onSearchClick={onSearchClick} onCashboxClick={onCashboxClick} />

            {/* Success Modal */}
            {showSuccessModal && (
                <div className="fixed inset-0 bg-blue-900/80 z-[100] flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full text-center relative overflow-hidden animate-bounce-in">
                        <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-blue-400 to-indigo-600"></div>

                        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6 relative">
                            <div className="absolute inset-0 rounded-full border-4 border-green-200 animate-ping opacity-25"></div>
                            <Check size={40} className="text-green-600 animate-scale-in" />
                        </div>

                        <h2 className="text-2xl font-bold text-gray-900 mb-2">Round Trip Confirmed!</h2>
                        <p className="text-gray-500 text-sm mb-6">Your round trip PNR has been successfully created.</p>

                        <div className="bg-gray-50 rounded-lg p-4 mb-6 border border-gray-100">
                            <div className="text-xs text-gray-500 uppercase tracking-widest font-bold mb-1">PNR Reference</div>
                        <div className="text-3xl font-mono font-bold text-blue-600 tracking-wider">{generatedPNR}</div>
                        </div>

                        <button onClick={() => onBook(passengerData, generatedPNR)} className="w-full py-3 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 shadow-lg transform active:scale-95 transition-all mb-3">
                            Manage Booking
                        </button>
                        <button onClick={() => window.location.reload()} className="text-gray-400 text-xs font-bold hover:text-gray-600">
                            Back to Home
                        </button>
                    </div>
                </div>
            )}

            <main className="container mt-8">
                <div className="mb-8">
                    <Stepper currentStep={3} /> {/* Step 3: Passenger */}
                </div>

                <div className="grid grid-cols-12 gap-6">
                    {/* Left Column: Passenger Forms */}
                    <div className="col-span-12 lg:col-span-8">
                        <div className="mb-6">
                            <h2 className="text-lg font-bold text-gray-800 mb-1">Passenger Details (Round Trip)</h2>
                            <p className="text-xs text-gray-500">Validation & profile synchronization engine.</p>
                        </div>

                        <div className="space-y-6">
                            {Array.from({ length: passengerCounts.adults }).map((_, i) => {
                                const form = renderPassengerForm('Adult', i, overallIndex);
                                overallIndex++;
                                return form;
                            })}
                            {Array.from({ length: passengerCounts.children }).map((_, i) => {
                                const form = renderPassengerForm('Child', i, overallIndex);
                                overallIndex++;
                                return form;
                            })}
                            {Array.from({ length: passengerCounts.infants }).map((_, i) => {
                                const form = renderPassengerForm('Infant', i, overallIndex);
                                overallIndex++;
                                return form;
                            })}
                        </div>

                        {/* Action Buttons */}
                        <div className="flex justify-between items-center pt-8 pb-12">
                            <button
                                onClick={onBack}
                                className="px-6 py-2.5 border border-gray-300 rounded text-sm font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                            >
                                <ArrowLeft size={16} /> Back to Customer Selection
                            </button>
                            <div className="flex gap-4">
                                <button
                                    onClick={handleBook}
                                    className="px-8 py-2.5 bg-blue-600 text-white rounded text-sm font-bold shadow-lg hover:shadow-xl hover:bg-blue-700 flex items-center gap-2 transform active:scale-95 transition-all"
                                >
                                    Book Round Trip <Check size={16} />
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Sidebar */}
                    <div className="col-span-12 lg:col-span-4 space-y-4">
                        {/* Round Trip Flight Context */}
                        <div className="card p-0 overflow-hidden border border-blue-100 sticky top-4">
                            <div className="bg-blue-600 p-3 text-white flex items-center gap-2 font-bold text-xs uppercase tracking-wider">
                                <Plane size={16} className="rotate-90" /> Round Trip Summary
                            </div>
                            <div className="p-4 bg-white">
                                {/* Outbound */}
                                <div className="mb-4 pb-4 border-b border-gray-100">
                                    <div className="text-[10px] uppercase font-bold text-blue-500 mb-1">Outbound</div>
                                    <div className="flex justify-between items-center">
                                        <div className="font-bold text-gray-800">{searchData?.route?.origin || 'DAC'} → {searchData?.route?.destination || 'CXB'}</div>
                                        <div className="text-xs text-gray-500">BS107</div>
                                    </div>
                                    <div className="text-xs text-gray-500">12:10 - 13:05</div>
                                </div>
                                {/* Inbound */}
                                <div className="mb-4">
                                    <div className="text-[10px] uppercase font-bold text-teal-600 mb-1">Inbound</div>
                                    <div className="flex justify-between items-center">
                                        <div className="font-bold text-gray-800">{searchData?.route?.destination || 'CXB'} → {searchData?.route?.origin || 'DAC'}</div>
                                        <div className="text-xs text-gray-500">BS142</div>
                                    </div>
                                    <div className="text-xs text-gray-500">09:15 - 10:10</div>
                                </div>

                                <div className="border-t border-gray-100 pt-3 flex justify-between items-center">
                                    <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Total Amount</span>
                                    <span className="text-xl font-bold text-gray-900">{currencyCode} {displayTotal}</span>
                                </div>
                            </div>
                        </div>

                        {/* Booking Settings (New) */}
                        <div className="card p-4 border border-gray-200 mt-4">
                            <h3 className="font-bold text-sm mb-3 text-gray-800 flex items-center gap-2">
                                <span className="w-1 h-4 bg-blue-600 rounded-full"></span>
                                Booking Settings
                            </h3>
                            <div className="space-y-4">
                                <div>
                                    <label className="text-xs font-semibold text-gray-500 mb-1 block">Ticketing Time Limit (TK TL)</label>
                                    <input
                                        type="datetime-local"
                                        className="w-full text-xs border rounded p-2 bg-gray-50 focus:bg-white focus:border-blue-500 transition-colors outline-none cursor-pointer"
                                    />
                                </div>

                                {canCreateGroupPnr(user) ? (
                                    <label className="flex items-center gap-3 cursor-pointer p-3 border border-dashed border-gray-300 rounded hover:bg-blue-50 hover:border-blue-200 transition-all group">
                                        <input type="checkbox" className="w-4 h-4 accent-blue-600 rounded cursor-pointer" />
                                        <div className="flex-1">
                                            <div className="text-xs font-bold text-gray-700 group-hover:text-blue-700">Group PNR</div>
                                            <div className="text-[10px] text-gray-500">Mark this booking as a group</div>
                                        </div>
                                    </label>
                                ) : (
                                    <div className="p-3 border border-gray-300 rounded bg-gray-50 flex items-center gap-3 opacity-60 cursor-not-allowed">
                                        <Lock size={16} className="text-gray-400" />
                                        <div className="flex-1">
                                            <div className="text-xs font-bold text-gray-500">Group PNR</div>
                                            <div className="text-[10px] text-gray-400">Not available for your account</div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default RoundTripPassengerDetails;
