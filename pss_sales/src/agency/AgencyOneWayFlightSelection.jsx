import React, { useEffect, useMemo, useState } from 'react';
import Header from '../components/Header';
import Stepper from '../components/Stepper';
import { ArrowLeft, ChevronDown, Info, Check, X } from 'lucide-react';
import { RBD_LABELS as rbdLabels, getFareRuleLines, getBaggageAllowanceKg, getBaggageAllowanceText } from '../utils/routePricing';
import { journeyFare, rbdOptionPrice, segmentRbdPrice, formatMoney, useFareCalendar } from '../services/pricing';
import IndicativeFareBadge from '../components/IndicativeFareBadge';
import { getBaggageUpsellOptions } from '../utils/baggageOffers';
import RbdSelector from '../components/RbdSelector';
import BaggageUpgradeSelector from '../components/BaggageUpgradeSelector';
import { useInventoryFlights, rbdCodesFor, defaultRbdFor, rbdLabelFor, inventorySegmentFields, airportName, airportLabel } from '../services/inventory';
import JourneyBadge from '../components/JourneyBadge';

const AgencyOneWayFlightSelection = ({ onBack, onContinue, searchData, onBookingClick, onSearchClick, onCashboxClick }) => {
    const currencyCode = searchData?.options?.currency || 'BDT';
    // Every amount comes from Pricing already in the fare's currency; nothing is converted here.
    const getPrice = (amount, ccy) => formatMoney(amount, ccy || currencyCode);
    const showDetailsEnabled = Boolean(searchData?.options?.displayRealAvailability);

    const passengerCounts = searchData?.passengers || { adults: 1, children: 0, infants: 0 };
    const origin = searchData?.route?.origin || 'DAC';
    const destination = searchData?.route?.destination || 'CXB';

    const [selectedDate, setSelectedDate] = useState(new Date(searchData?.date || Date.now()));
    const [timeSlot, setTimeSlot] = useState('all');
    const DEFAULT_RBD = 'M9';
    const [showBaseFare, setShowBaseFare] = useState(true);
    const [showTaxes, setShowTaxes] = useState(true);
    const [showFareConditions, setShowFareConditions] = useState(true);

    const formattedDate = `${selectedDate.toLocaleDateString('en-GB', { day: '2-digit' })} ${selectedDate.toLocaleDateString('en-GB', { month: 'short' })}, ${selectedDate.toLocaleDateString('en-GB', { weekday: 'short' })}`;
    const prevDate = new Date(selectedDate.getTime() - 86400000);
    const nextDate = new Date(selectedDate.getTime() + 86400000);
    const formatDetailDate = (value) => {
        const date = value instanceof Date ? value : new Date(value);
        return `${date.toLocaleDateString('en-GB', { day: '2-digit' })} ${date.toLocaleDateString('en-GB', { month: 'short' })}, ${date.toLocaleDateString('en-GB', { weekday: 'short' })}`;
    };
    const isoDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    // A leg's own date (live flights can arrive the next day), else the selected day.
    const legDateLabel = (iso) => formatDetailDate(iso ? new Date(`${iso}T00:00`) : selectedDate);
    const getMinutes = (time) => {
        const parts = String(time || '').split(':').map((v) => Number(v));
        if (parts.length !== 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) return null;
        return parts[0] * 60 + parts[1];
    };
    const getDurationLabel = (start, end) => {
        const startMin = getMinutes(start);
        const endMin = getMinutes(end);
        if (!Number.isFinite(startMin) || !Number.isFinite(endMin)) return '-';
        let delta = endMin - startMin;
        if (delta < 0) delta += 24 * 60;
        const h = Math.floor(delta / 60);
        const m = delta % 60;
        return `${h}h ${m}m`;
    };
    // Live flights and seats from the Inventory module for the selected day, priced by Pricing for this
    // passenger mix and currency (AGENCY channel for agency users).
    const { flights, source: flightSource, error: flightError } = useInventoryFlights(origin, destination, isoDate(selectedDate), { passengers: passengerCounts, currency: currencyCode });

    const [selectedFlightId, setSelectedFlightId] = useState('');
    const [rbdSelections, setRbdSelections] = useState({});
    const [baggageSelections, setBaggageSelections] = useState({});
    const [optionDetailsOpen, setOptionDetailsOpen] = useState({});
    const [viewDetailsOpen, setViewDetailsOpen] = useState({});

    const visibleFlights = useMemo(() => {
        const selectedCabin = searchData?.options?.cabinClass || 'Any Cabin';
        const slotFiltered = timeSlot === 'all' ? flights : flights.filter((f) => f.slot === timeSlot);
        if (selectedCabin === 'Any Cabin') return slotFiltered;
        const cabinFiltered = slotFiltered.filter((f) => (f.cabin || 'Economy') === selectedCabin);
        return cabinFiltered.length ? cabinFiltered : slotFiltered;
    }, [flights, timeSlot, searchData?.options?.cabinClass]);

    // Fallback RBD for a leg before its live RBDs are known (defaultRbdFor picks the cheapest by Pricing price).
    const lowestRbd = DEFAULT_RBD;

    const buildDateStrip = (centreDate) => {
        const start = new Date(centreDate.getTime() - 3 * 86400000);
        return Array.from({ length: 7 }, (_, i) => new Date(start.getTime() + i * 86400000));
    };

    const dateStrip = buildDateStrip(selectedDate);
    // Lowest fare per day for the passenger mix (Pricing, via the Sales API's fare calendar).
    const fareCalendar = useFareCalendar(origin, destination, isoDate(dateStrip[0]), 7, { passengers: passengerCounts, currency: currencyCode });

    useEffect(() => {
        if (!selectedFlightId) return;
        if (visibleFlights.some((flight) => flight.id === selectedFlightId)) return;
        setSelectedFlightId('');
    }, [visibleFlights, selectedFlightId]);
    useEffect(() => {
        setOptionDetailsOpen((prev) => {
            const next = { ...prev };
            flights.forEach((f) => {
                if (typeof next[f.id] !== 'boolean') next[f.id] = false;
            });
            return next;
        });
    }, [flights]);
    useEffect(() => {
        if (!showDetailsEnabled) {
            setOptionDetailsOpen({});
        }
    }, [showDetailsEnabled]);

    const getLegRbd = (flightId, legIndex) => {
        const stored = rbdSelections[flightId]?.[legIndex];
        return stored || defaultRbdFor(flights.find((f) => f.id === flightId)?.segments?.[legIndex], lowestRbd);
    };

    const handleLegRbdSelect = (flightId, legIndex, rbd) => {
        setRbdSelections((prev) => {
            const existing = prev[flightId] || {};
            return {
                ...prev,
                [flightId]: { ...existing, [legIndex]: rbd },
            };
        });
    };

    // Optional extra-baggage tier, chosen independently per leg.
    const getBaggageSelection = (flightId, legIndex) => baggageSelections[flightId]?.[legIndex] || null;
    const handleBaggageSelect = (flightId, legIndex, kg) => {
        setBaggageSelections((prev) => ({ ...prev, [flightId]: { ...(prev[flightId] || {}), [legIndex]: kg } }));
    };
    // In the selected currency, at Pricing's exchange rates.
    const getBaggageUpgradePrice = (flightId, legIndex) => {
        const kg = getBaggageSelection(flightId, legIndex);
        if (!kg) return 0;
        const tier = getBaggageUpsellOptions(currencyCode).find((t) => t.kg === kg);
        return tier?.price || 0;
    };
    const getFlightBaggageTotal = (flight) => flight.segments.reduce((sum, _, i) => sum + getBaggageUpgradePrice(flight.id, i), 0);

    // Pricing's fare for the RBD chosen on each leg: the journey's own price when every leg is in the same class
    // (one itinerary, through fares), else each leg's price summed. No client-side discount.
    const calculateFlightPricing = (flight) => {
        const fare = journeyFare(flight, flight.segments.map((_, legIndex) => getLegRbd(flight.id, legIndex)), passengerCounts);
        const baggage = getFlightBaggageTotal(flight);
        return { ...fare, baseFare: fare.base, discount: 0, baggage, total: fare.total + baggage, rbd: getLegRbd(flight.id, 0) };
    };

    const activeFlight = selectedFlightId
        ? (visibleFlights.find((flight) => flight.id === selectedFlightId) || null)
        : null;
    const activeSegments = activeFlight?.segments || [];
    const activeLegRbds = activeSegments.map((_, index) => getLegRbd(activeFlight?.id, index));
    const activePrimaryRbd = activeLegRbds[0] || (activeFlight ? lowestRbd : null);
    const activeFare = activeFlight ? journeyFare(activeFlight, activeLegRbds, passengerCounts) : null;
    const fareCurrency = activeFare?.currency || currencyCode;
    const combinedPricing = activeFare?.pricing || { adult: 0, child: 0, infant: 0, tax: 0, childTax: 0, infantTax: 0 };

    const adultTotalRbd = passengerCounts.adults * combinedPricing.adult;
    const childTotalRbd = passengerCounts.children * combinedPricing.child;
    const infantTotalRbd = passengerCounts.infants * combinedPricing.infant;
    const adultTaxTotal = passengerCounts.adults * combinedPricing.tax;
    const childTaxTotal = passengerCounts.children * combinedPricing.childTax;
    const infantTaxTotal = passengerCounts.infants * combinedPricing.infantTax;
    const taxesRbd = activeFare?.taxes || 0;
    const baseFareRbd = activeFare?.base || 0;
    const discountRbd = 0;
    const baggagePrice = activeFlight ? getFlightBaggageTotal(activeFlight) : 0;
    const totalRbd = (activeFare?.total || 0) + baggagePrice;

    const activeRbdSymbol = !activePrimaryRbd
        ? ''
        : activeLegRbds.length > 1
            ? activeLegRbds.map((rbd) => rbd.replace(/[0-9]/g, '')).join('+')
            : activePrimaryRbd.replace(/[0-9]/g, '');
    const activeRbdLabel = activeLegRbds.length > 1
        ? 'Mixed RBD'
        : (rbdLabels[activePrimaryRbd] || activePrimaryRbd);

    return (
        <div className="min-h-screen pb-10 bg-[var(--bg-page)] theme-container relative overflow-hidden">
            <div className="theme-ambient">
                <span></span>
                <span></span>
                <span></span>
            </div>
            <Header activeTab="booking" onBookingClick={onBookingClick} onSearchClick={onSearchClick} onCashboxClick={onCashboxClick} />

            <main className="container mt-8 relative z-10">
                {/* Page header - Redesigned to match Dashboard theme */}
                <div className="mb-7 rounded-2xl overflow-hidden relative header-wave-container" style={{ background: 'var(--dash-header)' }}>
                    <div className="px-8 py-8 relative z-10">
                        <div className="flex items-center gap-2 mb-3">
                            <div className="flex items-center bg-white/20 backdrop-blur-md py-1 px-3 gap-1.5 rounded-full border border-white/30">
                                <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></div>
                                <span className="text-white/90 text-[10px] font-bold uppercase tracking-wider">
                                    Agent Booking
                                </span>
                            </div>
                        </div>
                        <h1 className="text-2xl font-black text-white">One-Way Selection</h1>
                        <p className="text-white/70 text-xs mt-1 max-w-lg">
                            Select the best one-way flight option for your customer.
                        </p>

                        <div className="mt-6">
                            <Stepper currentStep={1} />
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-12 gap-6">
                    <div className="col-span-12 lg:col-span-9 space-y-4">
                        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
                            {/* Section header with icon */}
                            <div className="flex items-center gap-3 px-4 py-2.5 bg-slate-50 border-b border-gray-200">
                                <div className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center">
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21 4 19 4c-1 0-2 .5-2.5 1L12 9 4 7.2l-1.5 1.5L9 12l-3 3H3l-1 1.5L6 18l1.5 3L9 20v-3l3-3 3.2 5.5 1.6-1.3z" /></svg>
                                </div>
                                <div>
                                    <span className="font-bold text-slate-800 text-sm">
                                        {airportLabel(origin)} → {airportLabel(destination)}
                                    </span>
                                    <span className="ml-2 text-xs text-slate-500">{visibleFlights.length} Options</span>
                                </div>
                                <div className="ml-auto flex items-center gap-2">
                                    <span className="text-xs text-slate-500">Time</span>
                                    <select
                                        className="text-xs border border-gray-200 rounded px-2 py-0.5 bg-white"
                                        value={timeSlot}
                                        onChange={e => setTimeSlot(e.target.value)}
                                    >
                                        <option value="all">All</option>
                                        <option value="morning">Morning</option>
                                        <option value="afternoon">Afternoon</option>
                                        <option value="evening">Evening</option>
                                    </select>
                                    <span className="text-xs text-slate-500 ml-1">Sort By</span>
                                    <select className="text-xs border border-gray-200 rounded px-2 py-0.5 bg-white">
                                        <option>None</option>
                                        <option>Departure</option>
                                        <option>Price</option>
                                    </select>
                                </div>
                            </div>

                            {/* 7-day date strip */}
                            <div className="grid grid-cols-7 border-b border-gray-200">
                                {dateStrip.map((d) => {
                                    const isSelected = d.toDateString() === selectedDate.toDateString();
                                    const dayName = d.toLocaleDateString('en-GB', { weekday: 'short' });
                                    const dayNum = d.toLocaleDateString('en-GB', { day: '2-digit' });
                                    const day = fareCalendar[isoDate(d)];
                                    return (
                                        <button
                                            key={d.toISOString()}
                                            onClick={() => setSelectedDate(d)}
                                            className={`flex flex-col items-center py-2 px-1 text-center text-xs transition-all border-r last:border-r-0 border-gray-200 ${isSelected ? 'bg-blue-600 text-white' : 'hover:bg-blue-50 text-slate-600'}`}
                                        >
                                            <span className="font-medium">{dayName}</span>
                                            <span className={`font-bold text-[11px] ${isSelected ? 'text-white' : 'text-slate-500'}`}>{dayNum}</span>
                                            <span className={`font-semibold text-[10px] mt-0.5 ${isSelected ? 'text-blue-100' : 'text-blue-600'}`} title={day?.fallback ? 'Indicative fare' : undefined}>
                                                {day?.lowestFare != null ? `${day.currency} ${getPrice(day.lowestFare, day.currency)}${day.fallback ? '*' : ''}` : '—'}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Flights List */}
                            <div className="p-4 space-y-4 bg-slate-50/50">
                                {flightSource === 'loading' ? (
                                    <div className="text-sm text-slate-500">Loading flights…</div>
                                ) : flightSource === 'error' ? (
                                    <div className="text-sm text-rose-600">Can't reach the Inventory module: {flightError?.message}</div>
                                ) : visibleFlights.length === 0 ? (
                                    <div className="rounded-2xl border border-rose-200 bg-gradient-to-br from-rose-50 to-orange-50 p-6">
                                        <div className="text-base font-bold text-rose-700 mb-1">No Flights Available</div>
                                        <div className="text-sm text-rose-600">
                                            No flights found for route {origin} - {destination} on {formattedDate}.
                                        </div>
                                        <div className="text-xs text-rose-500 mt-2">Try another date or route.</div>
                                    </div>
                                ) : (
                                    [...visibleFlights]
                                        .sort((a, b) => Number(Boolean(a.stopover)) - Number(Boolean(b.stopover)))
                                        .map((flight, idx) => {
                                            const pricing = calculateFlightPricing(flight);
                                            const isSelected = selectedFlightId === flight.id;
                                            const isOpen = viewDetailsOpen[flight.id] ?? false;
                                            const currentRbd = getLegRbd(flight.id, 0);

                                            return (
                                                <div key={flight.id} className={`relative ${isSelected ? 'bg-emerald-50/40' : 'bg-white hover:bg-slate-50/40'} transition-colors rounded-2xl border border-slate-200 shadow-sm overflow-hidden`}>
                                                    {idx === 0 && (
                                                        <div className="absolute top-0 left-0 text-[10px] font-semibold uppercase tracking-wide text-white bg-blue-700 px-2.5 py-0.5 rounded-br-md z-10">
                                                            Best Deal
                                                        </div>
                                                    )}
                                                    {/* Main row */}
                                                    <div className={`grid grid-cols-[minmax(180px,1fr)_100px_1fr_100px_auto] items-center gap-3 px-4 py-3 ${idx === 0 ? 'pt-5' : ''} ${isSelected ? 'ring-2 ring-emerald-500 ring-inset rounded-sm' : ''}`}>
                                                        {/* Route + cabin */}
                                                        <div className="min-w-0">
                                                            <div className="text-[11px] text-slate-400 mb-0.5">Option {idx + 1}</div>
                                                            <div className="font-bold text-base text-slate-900 leading-tight">
                                                                {origin} → {destination}
                                                            </div>
                                                            <div className="text-[11px] text-slate-500 mt-0.5">{flight.cabin || 'Economy'}</div>
                                                            <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                                                                <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" /></svg>
                                                                {flight.aircraft}
                                                            </div>
                                                        </div>
                                                        {/* Depart */}
                                                        <div>
                                                            <div className="text-2xl font-bold text-slate-900 leading-none">{flight.depart}</div>
                                                            <div className="text-[11px] text-slate-500 mt-0.5">{formatDetailDate(selectedDate)}</div>
                                                        </div>
                                                        {/* Duration bar */}
                                                        <div className="flex flex-col items-center">
                                                            <div className="text-[13px] font-semibold text-slate-600">{flight.duration}</div>
                                                <JourneyBadge flight={flight} className="mb-1" />
                                                            <div className="w-full flex items-center gap-1 mt-1">
                                                                <div className="h-px flex-1 bg-slate-300 relative">
                                                                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-blue-500"></div>
                                                                </div>
                                                            </div>
                                                            <div className="text-[11px] text-slate-400 mt-0.5">{flight.segments && flight.segments.length > 1 ? `${flight.segments.length - 1} Stop(s)` : 'Direct Flight'}</div>
                                                        </div>
                                                        {/* Arrive */}
                                                        <div>
                                                            <div className="text-2xl font-bold text-slate-900 leading-none">{flight.arrive}</div>
                                                            <div className="text-[11px] text-slate-500 mt-0.5">{formatDetailDate(selectedDate)}</div>
                                                        </div>
                                                        {/* Price + Select */}
                                                        <div className="flex flex-col items-end gap-2">
                                                            <div className="text-[10px] text-slate-400">From</div>
                                                            {pricing.available
                                                                ? <div className="text-lg font-bold text-slate-900 whitespace-nowrap">{pricing.currency} {getPrice(pricing.total, pricing.currency)}</div>
                                                                : <div className="text-sm font-bold text-slate-400 whitespace-nowrap">No fare</div>}
                                                            <IndicativeFareBadge show={pricing.available && pricing.fallback} unavailable={pricing.pricingUnavailable} note={pricing.note} compact />
                                                            <button
                                                                type="button"
                                                                onClick={() => setSelectedFlightId(flight.id)}
                                                                className={`h-8 px-4 text-sm font-bold rounded-lg transition-all ${isSelected ? 'bg-emerald-600 text-white' : 'bg-blue-700 text-white hover:bg-blue-800'}`}
                                                            >
                                                                {isSelected ? '✓ Selected' : 'Select'}
                                                            </button>
                                                        </div>
                                                    </div>

                                                    {/* Sub-row: flight no + toggle */}
                                                    <div className="px-4 py-1.5 flex items-center justify-between bg-slate-50/70 border-t border-slate-100">
                                                        <div className="text-[11px] text-slate-500 flex items-center gap-2">
                                                            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" /></svg>
                                                            {flight.id} · {flight.aircraft}
                                                        </div>
                                                        <div className="text-[12px] font-bold text-blue-700">{pricing.available ? `Total: ${pricing.currency} ${getPrice(pricing.total, pricing.currency)}` : 'No fare'}</div>
                                                        <button
                                                            type="button"
                                                            onClick={e => { e.stopPropagation(); setViewDetailsOpen(prev => ({ ...prev, [flight.id]: !prev[flight.id] })); }}
                                                            className="text-[11px] font-semibold text-blue-700 hover:text-blue-900 flex items-center gap-1"
                                                        >
                                                            {isOpen ? 'Hide Details' : 'Show Details'}
                                                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform ${isOpen ? 'rotate-180' : ''}`}><polyline points="6 9 12 15 18 9"></polyline></svg>
                                                        </button>
                                                    </div>

                                                    {/* Expanded segment details */}
                                                    {isOpen && (
                                                        <div className="px-4 pb-4 border-t border-slate-100">
                                                            <div className="rounded-lg border border-slate-200 bg-white mt-3 overflow-hidden">
                                                                {/* Departure airport header */}
                                                                <div className="flex items-center justify-between bg-slate-100 px-3 py-1.5 text-[12px] font-semibold text-slate-700">
                                                                    <span>Departure from {airportLabel(origin)} <span className="font-normal text-slate-500">{airportName(origin)}</span></span>
                                                                    {flight.segments[0]?.departureTerminal && <span className="text-slate-500">{flight.segments[0].departureTerminal}</span>}
                                                                </div>

                                                                {/* Segment rows */}
                                                                {flight.segments.map((segment, sIdx) => (
                                                                    <div key={sIdx} className="p-3 grid grid-cols-[16px_1fr] gap-2">
                                                                        <div className="pt-1 flex flex-col items-center">
                                                                            <div className="w-2.5 h-2.5 rounded-full bg-sky-500"></div>
                                                                            {sIdx !== flight.segments.length - 1 && <div className="w-px flex-1 bg-slate-300 mt-1"></div>}
                                                                        </div>
                                                                        <div className="border border-slate-200 rounded-md p-2.5">
                                                                            <div className="grid grid-cols-[1fr_110px_110px_1fr] gap-2 items-start">
                                                                                <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5">
                                                                                    <span className="text-[11px] text-slate-500 font-semibold">{segment.leg}</span>
                                                                                    <span className="text-slate-300">·</span>
                                                                                    <span className="text-[12px] font-bold text-blue-700">{segment.flightNo}</span>
                                                                                    <span className="text-slate-300">·</span>
                                                                                    <span className="text-[14px] font-bold text-slate-800">{segment.from}-{segment.to}</span>
                                                                                    <span className="text-slate-300">·</span>
                                                                                    <span className="text-[11px] text-slate-500">{segment.aircraft}</span>
                                                                                </div>
                                                                                <div>
                                                                                    <div className="h-4"></div>
                                                                                    <div className="text-sm font-semibold text-slate-800">{segment.depart}</div>
                                                                                    <div className="text-[11px] text-slate-500">{legDateLabel(segment.departDate)}</div>
                                                                                </div>
                                                                                <div>
                                                                                    <div className="h-4"></div>
                                                                                    <div className="text-sm font-semibold text-slate-800">{segment.arrive}</div>
                                                                                    <div className="text-[11px] text-slate-500">{legDateLabel(segment.arriveDate)}</div>
                                                                                </div>
                                                                            </div>
                                                                            <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-3">
                                                                                <RbdSelector
                                                                                    options={rbdCodesFor(segment).map((rbd) => ({ code: rbd, label: rbdLabelFor(segment, rbd) || rbdLabels[rbd] || rbd, price: rbdOptionPrice(segment, rbd) == null ? '—' : getPrice(rbdOptionPrice(segment, rbd), pricing.currency) }))}
                                                                                    value={getLegRbd(flight.id, sIdx)}
                                                                                    onChange={(rbd) => handleLegRbdSelect(flight.id, sIdx, rbd)}
                                                                                    currencyCode={pricing.currency || currencyCode}
                                                                                />
                                                                                <BaggageUpgradeSelector
                                                                                    includedKg={getBaggageAllowanceKg(getLegRbd(flight.id, sIdx), segmentRbdPrice(segment, getLegRbd(flight.id, sIdx)))}
                                                                                    includedText={getBaggageAllowanceText(getLegRbd(flight.id, sIdx), segmentRbdPrice(segment, getLegRbd(flight.id, sIdx)))}
                                                                                    value={getBaggageSelection(flight.id, sIdx)}
                                                                                    onChange={(kg) => handleBaggageSelect(flight.id, sIdx, kg)}
                                                                                    currencyCode={currencyCode}
                                                                                />
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                ))}

                                                                {/* Arrival airport footer */}
                                                                <div className="flex items-center justify-between bg-slate-100 px-3 py-1.5 text-[12px] font-semibold text-slate-700">
                                                                    <span>Destination at {airportLabel(destination)} <span className="font-normal text-slate-500">{airportName(destination)}</span></span>
                                                                    {flight.segments[flight.segments.length - 1]?.arrivalTerminal && <span className="text-slate-500">{flight.segments[flight.segments.length - 1].arrivalTerminal}</span>}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="col-span-12 lg:col-span-3 flex flex-col gap-4">
                        <div className="card p-2.5 bg-orange-50 border-l-4 border-orange-400">
                            <div className="flex items-center gap-2 mb-0.5 text-orange-800 font-bold text-sm">
                                <Info size={16} /> Notice Board
                            </div>
                            <p className="text-xs text-orange-700 leading-relaxed">
                                Please ensure your passport is valid for at least 6 months. Visa requirements have been updated.
                            </p>
                        </div>

                        {activeFlight && activePrimaryRbd && (
                            <div className="card p-4 bg-slate-50 border border-slate-200">
                                <div className="flex items-center justify-between mb-2">
                                    <div className="text-xs font-bold text-blue-700">
                                        Fare Summary ({activeRbdLabel} - {activeRbdSymbol || activePrimaryRbd})
                                    </div>
                                    <div className="text-[10px] font-bold text-slate-600"></div>
                                </div>
                                <div className="space-y-1.5 text-xs text-gray-600">
                                    <button
                                        type="button"
                                        onClick={() => setShowBaseFare((prev) => !prev)}
                                        className="w-full flex items-center justify-between font-semibold text-gray-700"
                                        aria-expanded={showBaseFare}
                                    >
                                        <span className="flex items-center gap-2">
                                            <ChevronDown size={14} className={`${showBaseFare ? 'rotate-0' : '-rotate-90'} transition-transform`} />
                                            Base Fare
                                        </span>
                                        <span>{fareCurrency} {getPrice(baseFareRbd, fareCurrency)}</span>
                                    </button>
                                    {showBaseFare && (
                                        <div className="space-y-1 pl-5 text-[11px] text-gray-500">
                                            {passengerCounts.adults > 0 && (
                                                <div className="flex justify-between">
                                                    <span>Adult ({passengerCounts.adults} x {getPrice(combinedPricing.adult, fareCurrency)})</span>
                                                    <span>{fareCurrency} {getPrice(adultTotalRbd, fareCurrency)}</span>
                                                </div>
                                            )}
                                            {passengerCounts.children > 0 && (
                                                <div className="flex justify-between">
                                                    <span>Child ({passengerCounts.children} x {getPrice(combinedPricing.child, fareCurrency)})</span>
                                                    <span>{fareCurrency} {getPrice(childTotalRbd, fareCurrency)}</span>
                                                </div>
                                            )}
                                            {passengerCounts.infants > 0 && (
                                                <div className="flex justify-between">
                                                    <span>Infant ({passengerCounts.infants} x {getPrice(combinedPricing.infant, fareCurrency)})</span>
                                                    <span>{fareCurrency} {getPrice(infantTotalRbd, fareCurrency)}</span>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setShowTaxes((prev) => !prev)}
                                        className="w-full flex items-center justify-between font-semibold text-gray-700 pt-1.5 border-t border-slate-200"
                                        aria-expanded={showTaxes}
                                    >
                                        <span className="flex items-center gap-2">
                                            <ChevronDown size={14} className={`${showTaxes ? 'rotate-0' : '-rotate-90'} transition-transform`} />
                                            Taxes and Surcharges
                                        </span>
                                        <span>{fareCurrency} {getPrice(taxesRbd, fareCurrency)}</span>
                                    </button>
                                    {showTaxes && (
                                        <div className="space-y-1 pl-5 text-[11px] text-gray-500">
                                            {passengerCounts.adults > 0 && (
                                                <div className="flex justify-between">
                                                    <span>Adult Taxes ({passengerCounts.adults} x {getPrice(combinedPricing.tax, fareCurrency)})</span>
                                                    <span>{fareCurrency} {getPrice(adultTaxTotal, fareCurrency)}</span>
                                                </div>
                                            )}
                                            {passengerCounts.children > 0 && (
                                                <div className="flex justify-between">
                                                    <span>Child Taxes ({passengerCounts.children} x {getPrice(combinedPricing.childTax, fareCurrency)})</span>
                                                    <span>{fareCurrency} {getPrice(childTaxTotal, fareCurrency)}</span>
                                                </div>
                                            )}
                                            {passengerCounts.infants > 0 && (
                                                <div className="flex justify-between">
                                                    <span>Infant Taxes ({passengerCounts.infants} x {getPrice(combinedPricing.infantTax, fareCurrency)})</span>
                                                    <span>{fareCurrency} {getPrice(infantTaxTotal, fareCurrency)}</span>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                    {discountRbd > 0 && (
                                        <div className="flex items-center justify-between font-semibold text-gray-700 pt-2 border-t border-slate-200">
                                            <span className="italic">Discounts</span>
                                            <span className="text-emerald-600 italic">- {fareCurrency} {getPrice(discountRbd, fareCurrency)}</span>
                                        </div>
                                    )}
                                </div>
                                {activeSegments.map((seg, index) => {
                                    const kg = getBaggageSelection(activeFlight.id, index);
                                    const price = getBaggageUpgradePrice(activeFlight.id, index);
                                    if (!kg || price <= 0) return null;
                                    return (
                                        <div key={`baggage-${index}`} className="flex justify-between text-xs font-semibold text-gray-600 pt-1">
                                            <span>{seg.leg}: Extra Baggage ({kg}kg)</span>
                                            <span>{currencyCode} {getPrice(price, currencyCode)}</span>
                                        </div>
                                    );
                                })}
                                <div className="flex justify-between text-sm font-bold text-gray-800 mt-3 pt-2 border-t border-slate-200">
                                    <span>Total Amount</span>
                                    <span>{activeFare?.available ? `${fareCurrency} ${getPrice(totalRbd, fareCurrency)}` : 'No fare'}</span>
                                </div>
                                {activeFare?.available && activeFare.fallback && (
                                    <div className="mt-2 flex flex-col gap-1">
                                        <IndicativeFareBadge show unavailable={activeFare.pricingUnavailable} note={activeFare.note} />
                                        <div className="text-[10px] text-amber-700">{activeFare.note || 'Indicative fare: confirmed by Pricing when the booking is made.'}</div>
                                    </div>
                                )}
                                {activeFare?.fareBasis && <div className="mt-1 text-[10px] text-gray-400">Fare basis {activeFare.fareBasis}</div>}
                            </div>
                        )}

                        {activeFlight && (
                            <div className="card p-3">
                                <button
                                    type="button"
                                    onClick={() => setShowFareConditions((prev) => !prev)}
                                    className="w-full flex items-center justify-between mb-1 pb-1 border-b border-gray-100"
                                    aria-expanded={showFareConditions}
                                >
                                    <span className="text-sm font-bold">Fare Conditions</span>
                                    <ChevronDown size={16} className={`text-gray-400 transition-transform ${showFareConditions ? 'rotate-0' : '-rotate-90'}`} />
                                </button>
                                {showFareConditions && (
                                    <div className="text-xs text-slate-600 leading-relaxed">
                                        {activeSegments.length > 1 ? (
                                            <div className="space-y-2">
                                                {activeSegments.map((segment, index) => {
                                                    const legRbd = activeLegRbds[index];
                                                    const legSymbol = legRbd.replace(/[0-9]/g, '');
                                                    return (
                                                        <div key={`${segment.flightNo}-${legRbd}`}>
                                                            <div className="text-[11px] text-slate-500 mb-1">
                                                                {segment.leg}: RBD {legSymbol} ({legRbd})
                                                            </div>
                                                            <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                                                                {getFareRuleLines(legRbd, segmentRbdPrice(segment, legRbd)).map((item) => (
                                                                    <li key={`${segment.flightNo}-${item}`}>{item}</li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        ) : (
                                            <>
                                                <div className="text-[11px] text-slate-500 mb-1">RBD {activeRbdSymbol || activePrimaryRbd}: {activeRbdLabel}</div>
                                                <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                                                    {getFareRuleLines(activePrimaryRbd, segmentRbdPrice(activeSegments[0], activePrimaryRbd)).map((item) => (
                                                        <li key={item}>{item}</li>
                                                    ))}
                                                </ul>
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="mt-auto grid grid-cols-2 gap-3">
                            <button
                                onClick={onBack}
                                className="w-full py-2.5 border border-slate-300 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-50 flex items-center justify-center gap-2 transition-colors"
                            >
                                <ArrowLeft size={16} /> Back to Search
                            </button>

                            <button
                                onClick={() => {
                                    const selectedFlight = activeFlight;
                                    if (!selectedFlight) return;
                                    const selectedSegments = activeSegments.map((segment, index) => {
                                        const legRbd = activeLegRbds[index];
                                        return {
                                            segmentIndex: index,
                                            flightId: selectedFlight.id,
                                            rbd: legRbd,
                                            origin: segment.from,
                                            destination: segment.to,
                                            depart: segment.depart,
                                            arrive: segment.arrive,
                                            duration: selectedFlight.duration,
                                            aircraft: selectedFlight.aircraft,
                                            flightNumber: segment.flightNo,
                                            ...inventorySegmentFields(segment, legRbd),
                                        };
                                    });
                                    onContinue({
                                        selectedFlight: { ...selectedFlight, flightNumber: selectedFlight.id },
                                        selectedRbd: activePrimaryRbd,
                                        selectedSegments,
                                        totalFare: totalRbd,
                                        baseFare: baseFareRbd,
                                        taxes: taxesRbd,
                                        discount: discountRbd,
                                        currency: fareCurrency,
                                        fare: activeFare,
                                        selectedBaggage: activeSegments.map((_, index) => {
                                            const kg = getBaggageSelection(selectedFlight.id, index);
                                            return kg ? { legIndex: index, kg, price: getBaggageUpgradePrice(selectedFlight.id, index), currency: currencyCode } : null;
                                        }),
                                    });
                                }}
                                disabled={!activeFlight}
                                className={`w-full py-2.5 rounded-lg font-semibold shadow-md transition-colors flex items-center justify-center gap-2 ${activeFlight ? 'bg-blue-700 text-white hover:bg-blue-800' : 'bg-slate-200 text-slate-500 cursor-not-allowed'}`}
                            >
                                Continue <ChevronDown size={16} className="rotate-[-90deg]" />
                            </button>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default AgencyOneWayFlightSelection;
