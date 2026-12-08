import React, { useEffect, useMemo, useState } from 'react';
import Header from './components/Header';
import Stepper from './components/Stepper';
import { ArrowLeft, Plane, ChevronDown, User, Check, X, Calendar, Search, RefreshCw, Plus, Trash2, Info, Lock } from 'lucide-react';
import { createPnr, getPnrById, updatePnr, inventoryPnrSegments } from './services/api';
import { createWaitlistEntry } from './utils/waitlist';
import { useAuth } from './utils/AuthContext';
import { canCreateGroupPnr } from './utils/auth';
import { formatMoney, useSelectionQuote, pricingChannel } from './services/pricing';
import IndicativeFareBadge from './components/IndicativeFareBadge';

const OneWayPassengerDetails = ({ onBack, onBook, searchData, onBookingClick, onSearchClick, onCashboxClick, flightSelectionData, customerData }) => {
    const { user } = useAuth();

    // The selected itinerary priced by Pricing as one (a round trip / multi-city is one quote, spec G25). The PNR itself
    // is priced again by the Sales API when it is created (real passenger types and dates of birth), which fixes its
    // fareBreakdown, total and currency.
    const price = useSelectionQuote(searchData, flightSelectionData);
    const currencyCode = price.currency || searchData?.options?.currency || 'BDT';
    const getPrice = (amount) => formatMoney(amount, currencyCode);

    const isRoundTrip = searchData?.type === 'Round Trip';
    const isMultiCity = searchData?.type === 'Multi-City';
    const selectedRbd = flightSelectionData?.selectedRbd || 'M9';

    // Flight Context sidebar — shown from the flight actually picked on the selection screen.
    const contextSegments = flightSelectionData?.selectedSegments || [];
    const contextFirst = contextSegments[0];
    const contextLast = contextSegments[contextSegments.length - 1];
    const contextDate = contextFirst?.departDate || searchData?.date || '';
    const contextDateLabel = /^\d{4}-\d{2}-\d{2}$/.test(contextDate) ? contextDate.split('-').reverse().join('/') : contextDate;
    const contextFlightNumber = flightSelectionData?.selectedFlight?.flightNumber || contextFirst?.flightNumber || '—';
    const contextDuration = flightSelectionData?.selectedFlight?.duration || contextFirst?.duration || '';

    const passengerCounts = searchData?.passengers || { adults: 1, children: 0, infants: 0 };
    const totalPassengers = passengerCounts.adults + passengerCounts.children + passengerCounts.infants;

    // Totals — Pricing's quote of the whole itinerary.
    const totalBaseFare = price.base;
    const totalTaxes = price.taxes;
    const displayTotal = getPrice(price.total);
    const perType = (ptc) => price.perType?.[ptc] || { base: 0, tax: 0 };
    // A provisional per-segment breakdown sent with a new PNR; the Sales API replaces it with the quote's own.
    const provisionalBreakdown = (segmentList, people) => ({
        currency: currencyCode,
        source: 'selection',
        segments: segmentList.map((segment) => ({
            segmentId: segment.id,
            route: `${segment.origin} - ${segment.destination}`,
            passengers: people.map((p, idx) => {
                const type = p.type || 'Adult';
                const t = perType(type === 'Child' ? 'CHD' : type === 'Infant' ? 'INF' : 'ADT');
                return {
                    passengerId: p.id || `P${idx + 1}`,
                    name: `${p.firstName || 'Passenger'} ${p.lastName || ''}`.trim(),
                    type,
                    fare: Math.round(((t.base || 0) / Math.max(segmentList.length, 1)) * 100) / 100,
                    tax: Math.round(((t.tax || 0) / Math.max(segmentList.length, 1)) * 100) / 100,
                };
            }),
        })),
    });

    // Booking Success State
    const [showSuccessModal, setShowSuccessModal] = useState(false);
    const [generatedPNR, setGeneratedPNR] = useState(null);

    // Waitlist mode — set from OneWayFlightSelection when the chosen flight/date was sold
    // out and "Activate Waitlist" was checked at search time.
    const isWaitlistBooking = Boolean(flightSelectionData?.isWaitlist);
    const [waitlistPriority, setWaitlistPriority] = useState(null);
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

    // Generate random PNR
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
        const firstName = customerData.firstName || '';
        const lastName = customerData.lastName || '';
        return {
            firstName,
            lastName,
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
        const normalizedPassengers = passengerData.map((p) => {
            const isInfant = String(p?.type || '').toLowerCase().startsWith('infant');
            const linkedAdultIndex = Number.isFinite(p?.linkedAdultIndex) ? Number(p.linkedAdultIndex) : null;
            return {
                ...p,
                linkedAdultIndex: isInfant ? linkedAdultIndex : null,
            };
        });
        try {
            const unlinkedInfants = normalizedPassengers.filter((p) => (
                String(p?.type || '').toLowerCase().startsWith('infant') && !Number.isFinite(p?.linkedAdultIndex)
            ));
            if (unlinkedInfants.length) {
                alert('Please assign each infant to an adult before booking.');
                return;
            }

            if (isWaitlistBooking) {
                const meta = flightSelectionData.waitlistMeta || {};
                const customerInfo = buildCustomerInfo();
                const contactInfo = buildContactInfo(customerInfo);
                const entry = {
                    origin: meta.origin,
                    destination: meta.destination,
                    date: meta.date,
                    flightNumber: meta.flightNumber,
                    passengers: normalizedPassengers.map((p) => ({
                        firstName: p.firstName || 'PASSENGER',
                        lastName: p.lastName || 'NAME',
                        type: p.type || 'Adult',
                        title: p.title || 'MR',
                        dob: p.dob || '',
                    })),
                    currency: currencyCode,
                    totalAmount: displayTotal,
                    ...(customerInfo ? { customer: customerInfo } : {}),
                    ...(contactInfo ? { contactInfo } : {}),
                    requestedBy: user?.name || 'System',
                };
                const created = await createWaitlistEntry(entry);
                setWaitlistPriority(created?.priority ?? null);
                setShowSuccessModal(true);
                return;
            }

            if (searchData?.addTicketForPnrId) {
                const existing = await getPnrById(searchData.addTicketForPnrId);
                // If the PNR's previous itinerary was cancelled, start the new one fresh instead
                // of stacking a segment onto dead cancelled segments. The account balance carried
                // on `previousBalance` from the cancellation survives via the `...existing` spread
                // and is applied against the new charge when the PNR is reissued.
                const wasCancelled = String(existing.status || '').toUpperCase() === 'CANCELLED';
                const baseSegments = wasCancelled ? [] : (existing.segments || []);
                const baseFareSegments = wasCancelled ? [] : (existing.fareBreakdown?.segments || []);
                const nextIndex = baseSegments.length + 1;
                // The flights picked (live Inventory segments), else a placeholder segment in the selected class.
                const liveNew = inventoryPnrSegments(flightSelectionData?.selectedSegments, nextIndex);
                const newSegments = liveNew || [{
                    id: `SEG${nextIndex}`,
                    origin: searchData?.route?.origin || '',
                    destination: searchData?.route?.destination || '',
                    date: searchData?.date || new Date().toISOString().split('T')[0],
                    time: 'TBD',
                    class: selectedRbd,
                }];
                const newSegment = newSegments[0];
                // Provisional amounts; the Sales API re-prices the PNR with Pricing when it is saved.
                const newFareSegments = provisionalBreakdown(newSegments, existing.passengers || []).segments;
                const historyEntry = {
                    type: 'ITINERARY_ADDED',
                    action: 'Itinerary Added',
                    description: wasCancelled
                        ? `New itinerary added to PNR ${existing.pnr} after cancellation (${newSegment.origin}-${newSegment.destination}) — ready to reissue`
                        : `Additional itinerary added to PNR ${existing.pnr} (${newSegment.origin}-${newSegment.destination})`,
                    timestamp: new Date().toISOString(),
                    performedBy: user?.name || 'System',
                    role: user?.role || 'SYSTEM',
                    details: {
                        'Route': `${newSegment.origin}-${newSegment.destination}`,
                        'Date': newSegment.date,
                    },
                };
                const updated = {
                    ...existing,
                    status: wasCancelled ? 'Active' : existing.status,
                    segments: [...baseSegments, ...newSegments],
                    fareBreakdown: {
                        currency: existing.currency || currencyCode,
                        segments: [...baseFareSegments, ...newFareSegments],
                    },
                    totalAmount: wasCancelled ? undefined : existing.totalAmount,
                    eticket: wasCancelled ? null : existing.eticket,
                    bookingHistory: [...(existing.bookingHistory || []), historyEntry],
                    updatedAt: new Date().toISOString(),
                };
                const saved = await updatePnr(existing.id, updated);
                setGeneratedPNR(saved.pnr);
                setShowSuccessModal(true);
                return;
            }

            const pnr = generatePNR();

            const buildMultiCitySegments = () => {
                const baseSegments = searchData?.segments || [];
                const selectedSegments = flightSelectionData?.selectedSegments || [];
                // Live Inventory flights on every leg: one PNR segment per flown leg, so the Sales API can sell the seats.
                const allLegsFlown = selectedSegments.length > 0
                    && (!baseSegments.length || selectedSegments.length === baseSegments.length)
                    && selectedSegments.every((s) => s?.segments?.length);
                const liveSegments = allLegsFlown && inventoryPnrSegments(selectedSegments.flatMap((s) => s.segments));
                if (liveSegments) return liveSegments;
                if (!baseSegments.length) {
                    return [{
                        id: 'SEG1',
                        origin: '',
                        destination: '',
                        date: new Date().toISOString().split('T')[0],
                        time: 'TBD',
                        flightNumber: selectedSegments[0]?.flightId || '',
                        class: selectedSegments[0]?.rbd || flightSelectionData?.selectedRbd || 'Economy',
                    }];
                }
                return baseSegments.map((seg, idx) => {
                    const selected = selectedSegments[idx] || {};
                    const time = selected.depart && selected.arrive ? `${selected.depart} - ${selected.arrive}` : 'TBD';
                    return {
                        id: seg.id || seg.segmentId || `SEG${idx + 1}`,
                        origin: seg.origin,
                        destination: seg.destination,
                        date: seg.date || new Date().toISOString().split('T')[0],
                        time,
                        flightNumber: selected.flightId || `BS${(idx + 1) * 100}`,
                        class: selected.rbd || flightSelectionData?.selectedRbd || 'Economy',
                        duration: selected.duration || '',
                        aircraft: selected.aircraft || '',
                    };
                });
            };

            const outbound = {
                id: 'SEG1',
                origin: searchData?.route?.origin || '',
                destination: searchData?.route?.destination || '',
                date: searchData?.date || new Date().toISOString().split('T')[0],
                time: 'TBD',
                flightNumber: flightSelectionData?.selectedFlight?.flightNumber || flightSelectionData?.selectedOutbound || '',
                class: flightSelectionData?.selectedFlight?.class || flightSelectionData?.selectedRbd || 'Economy',
                aircraft: flightSelectionData?.selectedFlight?.aircraft || flightSelectionData?.selectedSegments?.[0]?.aircraft || '',
            };
            const inbound = isRoundTrip ? {
                id: 'SEG2',
                origin: searchData?.route?.destination || '',
                destination: searchData?.route?.origin || '',
                date: searchData?.returnDate || searchData?.date || new Date().toISOString().split('T')[0],
                time: 'TBD',
                flightNumber: flightSelectionData?.selectedInbound || '',
                class: flightSelectionData?.selectedRbd || 'Economy',
            } : null;
            // Live Inventory flights: one PNR segment per flown leg, so the Sales API can sell the seats.
            const liveOutbound = !isMultiCity && inventoryPnrSegments(flightSelectionData?.selectedSegments);
            const liveInbound = liveOutbound && inbound && inventoryPnrSegments(flightSelectionData?.selectedInboundSegments, liveOutbound.length + 1);
            const segmentList = isMultiCity
                ? buildMultiCitySegments()
                : liveOutbound
                    ? [...liveOutbound, ...(inbound ? liveInbound || [inbound] : [])]
                    : (inbound ? [outbound, inbound] : [outbound]);
            // Every flight comes from Inventory; a segment without its Inventory flight can't be sold.
            if (!segmentList.length || segmentList.some((segment) => !segment.inventoryFlightId)) {
                window.alert('This itinerary has no seats to sell (its flight data is incomplete). Go back and select the flight again.');
                return;
            }
            const fareBreakdown = provisionalBreakdown(segmentList, normalizedPassengers);

            // Create PNR data
            // Full ISO (UTC, with Z): a truncated "YYYY-MM-DDTHH:mm" would be read as local time, hours off.
            const timeLimitDate = new Date(Date.now() + 30 * 60 * 1000).toISOString();
            const customerInfo = buildCustomerInfo();
            const contactInfo = buildContactInfo(customerInfo);
            const routeLabel = isMultiCity
                ? `${segmentList[0]?.origin || 'MULTI'}-${segmentList[segmentList.length - 1]?.destination || 'MULTI'}`
                : `${searchData?.route?.origin || segmentList[0]?.origin || ''}-${searchData?.route?.destination || segmentList[0]?.destination || ''}`;
            const createdByUserId =
                (typeof window !== 'undefined' && window.localStorage?.getItem('currentUserId')) ||
                'JB';
            const pnrData = {
                id: pnr,
                pnr: pnr,
                status: 'BOOKED',
                createdByUserId,
                // Who sells it decides the fares Pricing applies: AGENCY for agencies, BO for staff.
                salesChannel: pricingChannel(user),
                createdByRole: user?.role || undefined,
                    passengers: normalizedPassengers.map(p => ({
                    firstName: p.firstName || 'PASSENGER',
                    lastName: p.lastName || 'NAME',
                    type: p.type || 'Adult',
                    title: p.title || 'MR',
                    dob: p.dob || '',
                    ffp: p.ffp || '',
                    id: p.id || null,
                    linkedAdultIndex: Number.isFinite(p?.linkedAdultIndex) ? Number(p.linkedAdultIndex) : null,
                })),
                route: routeLabel,
                date: segmentList[0]?.date || searchData?.date || new Date().toISOString().split('T')[0],
                totalAmount: displayTotal,
                currency: currencyCode,
                createdAt: new Date().toISOString(),
                fareBreakdown,
                timeLimits: [
                    {
                        id: `tl-${Date.now()}`,
                        city: `${segmentList[segmentList.length - 1]?.destination || searchData?.route?.destination || ''} - Destination`,
                        dateTime: timeLimitDate,
                        remarks: 'Auto time limit',
                    }
                ],
                segments: segmentList,
                ...(customerInfo ? { customer: customerInfo } : {}),
                ...(contactInfo ? { contactInfo } : {}),
            };

            // Save to server
            const createdPnr = await createPnr(pnrData);

            // Get the final PNR (use the one from response if available, otherwise use generated)
            const finalPnr = createdPnr?.pnr || pnr;

            // Navigate to booking management and pass the PNR
            onBook(normalizedPassengers, finalPnr);

            // Also set local state for the success modal
            setGeneratedPNR(finalPnr);
            setShowSuccessModal(true);
        } catch (error) {
            console.error('Error creating PNR:', error);
            if (error?.refused) {
                // Inventory refused the seats (sold out, sales closed, flight locked): don't pretend it booked.
                window.alert(`Booking not created. ${error.message}`);
                return;
            }
            const fallbackPnr = generatePNR();
            onBook(normalizedPassengers, fallbackPnr);
            setGeneratedPNR(fallbackPnr);
            setShowSuccessModal(true);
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
                            <Search size={12} /> Search Passenger
                        </button>
                        <button className="flex-1 bg-white border border-blue-200 text-blue-600 px-3 py-1.5 rounded textxs font-bold shadow-sm hover:shadow flex items-center justify-center gap-2 transition-all text-xs">
                            <RefreshCw size={12} /> FFP Member Search
                        </button>
                        <button className="flex-1 bg-white border border-blue-200 text-blue-600 px-3 py-1.5 rounded textxs font-bold shadow-sm hover:shadow flex items-center justify-center gap-2 transition-all text-xs">
                            <Plus size={12} /> Add Ancillaries
                        </button>
                        <button className="px-3 py-1.5 rounded text-xs font-bold text-red-500 hover:bg-red-50 border border-transparent hover:border-red-100 transition-all flex items-center gap-1">
                            <Trash2 size={12} /> Clear All
                        </button>
                    </div>

                    {/* Form Fields */}
                    <div className="grid grid-cols-4 gap-4 mb-4">
                        <div className="col-span-1">
                            <label className="text-xs font-semibold text-gray-700 mb-1 block">Title*</label>
                            <div className="relative">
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
                                <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                            </div>
                        </div>
                        <div className="col-span-1">
                            <label className="text-xs font-semibold text-gray-700 mb-1 block">First Name*</label>
                            <input
                                type="text"
                                value={passenger.firstName}
                                onChange={(e) => handlePassengerChange(overallIndex, 'firstName', e.target.value)}
                                placeholder="Enter first name"
                                className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                            />
                        </div>
                        <div className="col-span-1">
                            <label className="text-xs font-semibold text-gray-700 mb-1 block">Last Name*</label>
                            <input
                                type="text"
                                value={passenger.lastName}
                                onChange={(e) => handlePassengerChange(overallIndex, 'lastName', e.target.value)}
                                placeholder="Enter last name"
                                className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                            />
                        </div>
                        <div className="col-span-1">
                            <label className="text-xs font-semibold text-gray-700 mb-1 block">Date of Birth*</label>
                            <div className="relative">
                                <input
                                    type="date"
                                    value={passenger.dob}
                                    onChange={(e) => handlePassengerChange(overallIndex, 'dob', e.target.value)}
                                    className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none"
                                />
                                <Calendar size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                            </div>
                        </div>
                    </div>

                    {/* Infant Association */}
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
                                            <option key={`infant-adult-link-${overallIndex}-${adult.idx}`} value={adult.idx}>
                                                {adult.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* FFP (Optional) */}
                    <div>
                        <label className="text-xs font-semibold text-gray-400 mb-1 block">Frequent Flyer Program Number</label>
                        <input
                            type="text"
                            value={passenger.ffp || ''}
                            onChange={(e) => handlePassengerChange(overallIndex, 'ffp', e.target.value)}
                            placeholder="Enter FFP number"
                            className="w-full h-10 border border-dashed rounded px-3 text-sm focus:border-blue-500 outline-none bg-gray-50"
                        />
                    </div>

                    {/* Primary Contact (only for first adult) */}
                    {type === 'Adult' && index === 0 && (
                        <div className="mt-6 pt-4 border-t border-gray-100">
                            <h4 className="text-xs font-bold text-gray-800 flex items-center gap-2 mb-3">
                                <span className="rotate-90">📞</span> Booking Contact Profile
                            </h4>
                            <div className="grid grid-cols-3 gap-4">
                                <div className="col-span-1">
                                    <label className="text-xs font-semibold text-gray-700 mb-1 block">Email Address*</label>
                                    <input type="email" defaultValue="customer@email.com" className="w-full h-10 border rounded px-3 text-sm focus:border-blue-500 outline-none" />
                                </div>
                                <div className="col-span-1">
                                    <label className="text-xs font-semibold text-gray-700 mb-1 block">Mobile (Primary)*</label>
                                    <div className="flex">
                                        <span className="h-10 px-2 bg-gray-50 border border-r-0 rounded-l flex items-center text-xs text-gray-500">+880 <ChevronDown size={10} className="ml-1" /></span>
                                        <input type="text" placeholder="Enter number" className="w-full h-10 border rounded-r px-3 text-sm focus:border-blue-500 outline-none" />
                                    </div>
                                </div>
                                <div className="col-span-1">
                                    <label className="text-xs font-semibold text-gray-700 mb-1 block">Destination Contact</label>
                                    <div className="flex">
                                        <span className="h-10 px-2 bg-gray-50 border border-r-0 rounded-l flex items-center text-xs text-gray-500">+880 <ChevronDown size={10} className="ml-1" /></span>
                                        <input type="text" placeholder="Enter number" className="w-full h-10 border rounded-r px-3 text-sm focus:border-blue-500 outline-none" />
                                    </div>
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
            if (i === 0 && customerData) {
                list.push({
                    type: 'Adult',
                    title: (customerData.title || 'MR').toUpperCase().replace('.', ''),
                    firstName: customerData.firstName || '',
                    lastName: customerData.lastName || '',
                    dob: customerData.dob || '',
                    ffp: customerData.ffp || '',
                    id: customerData.id || customerData.customerId || null
                });
            } else {
                list.push({ type: 'Adult', title: 'MR', firstName: '', lastName: '', dob: '', ffp: '', id: null });
            }
        }
        for (let i = 0; i < passengerCounts.children; i++) {
            list.push({ type: 'Child', title: 'MISS', firstName: '', lastName: '', dob: '', ffp: '', id: null });
        }
        for (let i = 0; i < passengerCounts.infants; i++) {
                list.push({ type: 'Infant', title: 'INFANT', firstName: '', lastName: '', dob: '', ffp: '', id: null, linkedAdultIndex: passengerCounts.adults > 0 ? 0 : null });
        }
        return list;
    }, [passengerCounts.adults, passengerCounts.children, passengerCounts.infants, customerData]);

    useEffect(() => {
        setPassengerData(buildPassengers);
    }, [buildPassengers]);

    const handlePassengerChange = (index, field, value) => {
        setPassengerData((prev) => prev.map((p, i) => (i === index ? { ...p, [field]: value } : p)));
    };

    return (
        <div className="min-h-screen bg-fixed-sky theme-container relative overflow-hidden" style={{ fontFamily: '"Segoe UI", Inter, sans-serif' }}>
            <div className="theme-ambient"><span></span><span></span><span></span></div>
            <Header activeTab="booking" onBookingClick={onBookingClick} onSearchClick={onSearchClick} onCashboxClick={onCashboxClick} />

            {/* Success Modal */}
            {showSuccessModal && (
                <div className="fixed inset-0 bg-blue-900/80 z-[100] flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full text-center relative overflow-hidden animate-bounce-in">
                        <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-blue-400 to-indigo-600"></div>

                        {isWaitlistBooking ? (
                            <>
                                <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-6 relative">
                                    <div className="absolute inset-0 rounded-full border-4 border-amber-200 animate-ping opacity-25"></div>
                                    <Check size={40} className="text-amber-600 animate-scale-in" />
                                </div>

                                <h2 className="text-2xl font-bold text-gray-900 mb-2">Added to Waitlist</h2>
                                <p className="text-gray-500 text-sm mb-6">
                                    This flight is fully booked. You'll be notified and a PNR will be created automatically with a payment time limit as soon as a seat is freed up.
                                </p>

                                <div className="bg-gray-50 rounded-lg p-4 mb-6 border border-gray-100">
                                    <div className="text-xs text-gray-500 uppercase tracking-widest font-bold mb-1">Waitlist Priority</div>
                                    <div className="text-3xl font-mono font-bold text-amber-600 tracking-wider">#{waitlistPriority ?? '-'}</div>
                                </div>

                                <button onClick={() => window.location.reload()} className="w-full py-3 bg-amber-600 text-white rounded-lg font-bold hover:bg-amber-700 shadow-lg transform active:scale-95 transition-all mb-3">
                                    Back to Home
                                </button>
                            </>
                        ) : (
                            <>
                                <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6 relative">
                                    <div className="absolute inset-0 rounded-full border-4 border-green-200 animate-ping opacity-25"></div>
                                    <Check size={40} className="text-green-600 animate-scale-in" />
                                </div>

                                <h2 className="text-2xl font-bold text-gray-900 mb-2">Booking Confirmed!</h2>
                                <p className="text-gray-500 text-sm mb-6">Your PNR has been successfully created. A confirmation email has been sent.</p>

                                <div className="bg-gray-50 rounded-lg p-4 mb-6 border border-gray-100">
                                    <div className="text-xs text-gray-500 uppercase tracking-widest font-bold mb-1">PNR Reference</div>
                                    <div className="text-3xl font-mono font-bold text-blue-600 tracking-wider">{generatedPNR}</div>
                                </div>

                                <button onClick={onBook} className="w-full py-3 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 shadow-lg transform active:scale-95 transition-all mb-3">
                                    Manage Booking
                                </button>
                                <button onClick={() => window.location.reload()} className="text-gray-400 text-xs font-bold hover:text-gray-600">
                                    Back to Home
                                </button>
                            </>
                        )}
                    </div>
                </div>
            )}

            <main className="container relative z-10 pb-28 pt-16">

                <div className="mb-8">
                    <Stepper currentStep={3} /> {/* Step 3: Passenger */}
                </div>

                <div className="grid grid-cols-12 gap-6">
                    {/* Left Column: Passenger Forms */}
                    <div className="col-span-12 lg:col-span-8">
                        <div className="mb-6">
                            <h2 className="text-lg font-bold text-gray-800 mb-1">Passenger Details</h2>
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
                                <button className="px-6 py-2.5 border border-gray-300 rounded text-sm font-medium text-gray-700 hover:bg-gray-50">
                                    Save as Draft
                                </button>
                                <button
                                    onClick={handleBook}
                                    className="px-8 py-2.5 bg-blue-600 text-white rounded text-sm font-bold shadow-lg hover:shadow-xl hover:bg-blue-700 flex items-center gap-2 transform active:scale-95 transition-all"
                                >
                                    Book <Check size={16} />
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Sidebar */}
                    <div className="col-span-12 lg:col-span-4 space-y-4">
                        {/* Flight Context */}
                        <div className="card p-0 overflow-hidden border border-blue-100 sticky top-4">
                            <div className="bg-blue-600 p-3 text-white flex items-center gap-2 font-bold text-xs uppercase tracking-wider">
                                <Plane size={16} className="rotate-90" /> Flight Context
                            </div>
                            <div className="p-4 bg-white">
                                {isMultiCity ? (
                                    <div className="space-y-3 mb-4">
                                        {(searchData?.segments || []).map((seg, idx) => (
                                            <div key={`${seg.origin}-${seg.destination}-${idx}`} className="border-b border-dashed border-gray-200 pb-2 last:border-0">
                                                <div className="text-[10px] uppercase font-bold text-gray-400 mb-1">Segment {idx + 1}</div>
                                                <div className="font-bold text-gray-800">{seg.origin || 'ORG'} → {seg.destination || 'DST'}</div>
                                                <div className="text-xs text-gray-500">{new Date(seg.date || Date.now()).toLocaleDateString()}</div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="text-left">
                                            <div className="text-2xl font-bold text-gray-800">{contextFlightNumber}</div>
                                            <div className="text-xs text-gray-500">{contextDateLabel}</div>
                                        </div>
                                        <div className="text-center">
                                            <div className="text-2xl font-bold text-gray-800">{contextFirst?.depart || '--:--'}</div>
                                            <div className="text-xs text-gray-500">{contextFirst?.origin || searchData?.route?.origin || ''}</div>
                                        </div>
                                        <div className="flex flex-col items-center px-2">
                                            <div className="text-[10px] text-gray-400">{contextDuration}</div>
                                            <Plane size={14} className="text-green-500 rotate-90 my-1" />
                                            <div className="text-[10px] text-green-600 font-bold">Economy Class</div>
                                        </div>
                                        <div className="text-center">
                                            <div className="text-2xl font-bold text-gray-800">{contextLast?.arrive || '--:--'}</div>
                                            <div className="text-xs text-gray-500">{contextLast?.destination || searchData?.route?.destination || ''}</div>
                                        </div>
                                    </div>
                                )}

                                <div className="space-y-2 border-t border-dashed border-gray-200 pt-4 mb-4">
                                    <div className="flex justify-between text-xs text-gray-600">
                                        <span>Total Base Fare</span>
                                        <span className="font-bold text-blue-600">{currencyCode} {getPrice(totalBaseFare)}</span>
                                    </div>
                                    <div className="flex justify-between text-xs text-gray-600">
                                        <span>Total Taxes & Fees</span>
                                        <span className="font-bold text-orange-500">{currencyCode} {getPrice(totalTaxes)}</span>
                                    </div>
                                    {(price.indicative || price.loading || price.source === 'quote') && (
                                        <div className="flex items-center justify-between gap-2 text-[10px]">
                                            <IndicativeFareBadge show={price.indicative} unavailable={price.pricingUnavailable} note={price.note} compact />
                                            {price.loading && <span className="text-gray-400">Pricing the itinerary…</span>}
                                            {!price.loading && price.source === 'quote' && <span className="text-gray-400">{isRoundTrip || isMultiCity ? 'Priced as one itinerary' : 'Priced by Pricing'}{price.fareBasis ? ` · ${price.fareBasis}` : ''}</span>}
                                        </div>
                                    )}
                                </div>

                                <div className="border-t border-gray-100 pt-3 flex justify-between items-center">
                                    <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Total Amount</span>
                                    <span className="text-xl font-bold text-gray-900">{currencyCode} {displayTotal}</span>
                                </div>
                            </div>

                            {/* Detailed Fare Breakdown (within sidebar) — first-leg per-passenger rate */}
                            <div className="bg-gray-50 p-4 border-t border-gray-100">
                                <div className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-4 flex items-center gap-2">
                                    <span className="text-blue-500">#</span> Detailed Fare Breakdown
                                </div>

                                <div className="space-y-3">
                                    {/* Adult Breakdown */}
                                    {passengerCounts.adults > 0 && (
                                        <div className="bg-white border rounded p-3 shadow-sm">
                                            <div className="flex justify-between items-center mb-1">
                                                <span className="text-xs font-bold text-gray-700">Adult (x{passengerCounts.adults})</span>
                                                <span className="text-xs font-bold text-gray-900">{currencyCode} {getPrice((perType('ADT').base + perType('ADT').tax) * passengerCounts.adults)}</span>
                                            </div>
                                            <div className="flex gap-1">
                                                <span className="text-[10px] text-gray-400">Fare: {currencyCode} {getPrice(perType('ADT').base)}</span>
                                                <span className="text-[10px] text-gray-300">|</span>
                                                <span className="text-[10px] text-gray-400">Tax: {currencyCode} {getPrice(perType('ADT').tax)}</span>
                                            </div>
                                        </div>
                                    )}

                                    {/* Child Breakdown */}
                                    {passengerCounts.children > 0 && (
                                        <div className="bg-white border rounded p-3 shadow-sm">
                                            <div className="flex justify-between items-center mb-1">
                                                <span className="text-xs font-bold text-gray-700">Child (x{passengerCounts.children})</span>
                                                <span className="text-xs font-bold text-gray-900">{currencyCode} {getPrice((perType('CHD').base + perType('CHD').tax) * passengerCounts.children)}</span>
                                            </div>
                                            <div className="flex gap-1">
                                                <span className="text-[10px] text-gray-400">Fare: {currencyCode} {getPrice(perType('CHD').base)}</span>
                                                <span className="text-[10px] text-gray-300">|</span>
                                                <span className="text-[10px] text-gray-400">Tax: {currencyCode} {getPrice(perType('CHD').tax)}</span>
                                            </div>
                                        </div>
                                    )}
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
            </main >
        </div >
    );
};

export default OneWayPassengerDetails;


