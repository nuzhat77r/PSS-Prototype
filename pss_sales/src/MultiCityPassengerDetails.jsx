import React, { useEffect, useMemo, useState } from 'react';
import Header from './components/Header';
import Stepper from './components/Stepper';
import { ArrowLeft, Plane, ChevronDown, Check, Search, RefreshCw, Trash2, User, Info, Lock } from 'lucide-react';
import { createPnr } from './services/api';
import { useAuth } from './utils/AuthContext';
import { canCreateGroupPnr } from './utils/auth';

const MultiCityPassengerDetails = ({ onBack, onBook, searchData, onBookingClick, onSearchClick, onCashboxClick }) => {
    const { user } = useAuth();
    const segments = searchData?.segments || [];
    const passengerCounts = searchData?.passengers || { adults: 1, children: 0, infants: 0 };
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
    const currencyConfig = {
        'BDT': { symbol: 'BDT', rate: 110, decimals: 0 },
        'USD': { symbol: '$', rate: 1, decimals: 2 },
        'EUR': { symbol: 'EUR', rate: 0.92, decimals: 2 },
        'GBP': { symbol: 'GBP', rate: 0.79, decimals: 2 },
    };
    const currencyCode = searchData?.options?.currency || 'BDT';
    const config = currencyConfig[currencyCode] || currencyConfig['USD'];
    const fares = { adult: 280, child: 220, infant: 60 };
    const taxPerPerson = 40.00;
    const segmentCount = segments.length || 1;
    const totalPassengers = passengerCounts.adults + passengerCounts.children + passengerCounts.infants;
    const getPrice = (base) => (base * config.rate).toFixed(config.decimals);
    const totalBaseFareUSD = segmentCount * ((passengerCounts.adults * fares.adult) +
        (passengerCounts.children * fares.child) +
        (passengerCounts.infants * fares.infant));
    const totalTaxesUSD = segmentCount * taxPerPerson * totalPassengers;
    const grandTotalUSD = totalBaseFareUSD + totalTaxesUSD;
    const displayTotal = getPrice(grandTotalUSD);

    const generatePNR = () => {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let pnr = '';
        for (let i = 0; i < 6; i++) {
            pnr += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return pnr;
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
            const getAmount = (base) => Number(getPrice(base));
            const normalizedSegments = (segments.length ? segments : [{
                origin: 'DAC',
                destination: 'DXB',
                date: new Date().toISOString().split('T')[0],
                time: 'TBD',
            }]).map((seg, idx) => ({
                id: seg.id || seg.segmentId || `SEG${idx + 1}`,
                origin: seg.origin,
                destination: seg.destination,
                date: seg.date,
                time: seg.time || 'TBD',
            }));
            const fareBreakdown = {
                currency: currencyCode,
                segments: normalizedSegments.map((seg) => ({
                    segmentId: seg.id,
                    route: `${seg.origin} - ${seg.destination}`,
                    passengers: normalizedPassengers.map((p, idx) => {
                        const type = p.type || 'Adult';
                        const baseFare = type === 'Child' ? fares.child : type === 'Infant' ? fares.infant : fares.adult;
                        return {
                            passengerId: p.id || `P${idx + 1}`,
                            name: `${p.firstName || 'Passenger'} ${p.lastName || ''}`.trim(),
                            type,
                            fare: getAmount(baseFare),
                            tax: getAmount(taxPerPerson),
                        };
                    }),
                })),
            };
            const timeLimitDate = new Date(Date.now() + 30 * 60 * 1000).toISOString().slice(0, 16);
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
                route: segments.length ? `${segments[0].origin}-${segments[segments.length - 1].destination}` : 'MULTI',
                date: segments[0]?.date || new Date().toISOString().split('T')[0],
                totalAmount: displayTotal,
                currency: currencyCode,
                createdAt: new Date().toISOString(),
                fareBreakdown,
                timeLimits: [
                    {
                        id: `tl-${Date.now()}`,
                        city: `${normalizedSegments[normalizedSegments.length - 1]?.destination || 'DST'} - Destination`,
                        dateTime: timeLimitDate,
                        remarks: 'Auto time limit',
                    }
                ],
                segments: normalizedSegments,
            };

            const created = await createPnr(pnrData);
            const finalPnr = created?.pnr || pnr;
            setGeneratedPNR(finalPnr);
            setShowSuccessModal(true);
        } catch (error) {
            console.error('Error creating PNR:', error);
            alert('Failed to create booking. Please try again.');
        }
    };

    const renderPassengerForm = (type, index, overallIndex) => {
        const passenger = passengerData[overallIndex] || { type, title: 'MR', firstName: '', lastName: '', dob: '', ffp: '' };
        return (
        <div key={`${type}-${index}`} className="card p-0 overflow-hidden mb-6 border border-gray-200 shadow-sm">
            <div className="bg-white p-4 border-b border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold text-sm bg-blue-600`}>
                        {overallIndex + 1}
                    </div>
                    <h3 className="text-sm font-bold text-gray-800">Passenger {overallIndex + 1} - {type}</h3>
                </div>
                <ChevronDown size={18} className="text-gray-400" />
            </div>
            <div className="p-4 bg-white">
                <div className="grid grid-cols-3 gap-4">
                    <div className="col-span-1">
                        <label className="text-xs font-semibold text-gray-700 mb-1 block">First Name*</label>
                        <input
                            type="text"
                            value={passenger.firstName}
                            onChange={(e) => handlePassengerChange(overallIndex, 'firstName', e.target.value)}
                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                        />
                    </div>
                    <div className="col-span-1">
                        <label className="text-xs font-semibold text-gray-700 mb-1 block">Last Name*</label>
                        <input
                            type="text"
                            value={passenger.lastName}
                            onChange={(e) => handlePassengerChange(overallIndex, 'lastName', e.target.value)}
                            className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                        />
                    </div>
                </div>
                {type === 'Infant' && (
                    <div className="bg-yellow-50 border border-yellow-100 rounded p-3 mt-4 flex items-start gap-3">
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
                                        <option key={`mc-infant-adult-link-${overallIndex}-${adult.idx}`} value={adult.idx}>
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
                        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6 relative">
                            <Check size={40} className="text-green-600 animate-scale-in" />
                        </div>
                        <h2 className="text-2xl font-bold text-gray-900 mb-2">Multi-City Confirmed!</h2>
                        <p className="text-gray-500 text-sm mb-6">Your multi-city PNR has been successfully created.</p>
                        <div className="bg-gray-50 rounded-lg p-4 mb-6 border border-gray-100">
                            <div className="text-xs text-gray-500 uppercase tracking-widest font-bold mb-1">PNR Reference</div>
                        <div className="text-3xl font-mono font-bold text-blue-600 tracking-wider">{generatedPNR}</div>
                        </div>
                        <button onClick={() => onBook(passengerData, generatedPNR)} className="w-full py-3 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 shadow-lg transition-all mb-3">
                            Manage Booking
                        </button>
                    </div>
                </div>
            )}

            <main className="container mt-8">
                <div className="mb-6">
                    <h1 className="text-xl font-bold text-gray-900">Passenger Details (Multi-City)</h1>
                </div>

                <div className="mb-8">
                    <Stepper currentStep={3} />
                </div>

                <div className="grid grid-cols-12 gap-6">
                    <div className="col-span-12 lg:col-span-8">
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
                        <div className="flex justify-end pt-4">
                            <button
                                onClick={handleBook}
                                className="px-8 py-3 bg-blue-600 text-white rounded text-sm font-bold shadow-lg hover:bg-blue-700"
                            >
                                Book Multi-City Trip
                            </button>
                        </div>
                    </div>

                    <div className="col-span-12 lg:col-span-4">
                        <div className="card p-0 overflow-hidden border border-blue-100 sticky top-4">
                            <div className="bg-blue-600 p-3 text-white flex items-center gap-2 font-bold text-xs uppercase tracking-wider">
                                <Plane size={16} /> Trip Summary
                            </div>
                            <div className="p-4 bg-white space-y-4">
                                {segments.map((seg, idx) => (
                                    <div key={idx} className="border-b border-gray-100 pb-2 last:border-0">
                                        <div className="text-[10px] uppercase font-bold text-gray-400 mb-1">Segment {idx + 1}</div>
                                        <div className="font-bold text-gray-800">{seg.origin} → {seg.destination}</div>
                                        <div className="text-xs text-gray-500">BS101 • {new Date(seg.date).toLocaleDateString()}</div>
                                    </div>
                                ))}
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

export default MultiCityPassengerDetails;
