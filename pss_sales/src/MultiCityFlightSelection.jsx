
import React, { useEffect, useMemo, useState } from 'react';
import Header from './components/Header';
import Stepper from './components/Stepper';
import { ArrowLeft, ChevronDown, Info } from 'lucide-react';
import { RBD_LABELS as rbdLabels, getFareRuleLines, getBaggageAllowanceKg, getBaggageAllowanceText } from './utils/routePricing';
import { journeyFare, rbdOptionPrice, segmentRbdPrice, formatMoney, useItineraryQuote, quotePerType } from './services/pricing';
import IndicativeFareBadge from './components/IndicativeFareBadge';
import { getBaggageUpsellOptions } from './utils/baggageOffers';
import RbdSelector from './components/RbdSelector';
import BaggageUpgradeSelector from './components/BaggageUpgradeSelector';
import { fetchInventoryFlights, isBookable, rbdCodesFor, defaultRbdFor, rbdLabelFor, inventorySegmentFields, airportName, airportLabel } from './services/inventory';
import JourneyBadge from './components/JourneyBadge';

const formatDetailDate = (value) => {
    const date = value instanceof Date ? value : new Date(value);
    return `${date.toLocaleDateString('en-GB', { day: '2-digit' })} ${date.toLocaleDateString('en-GB', { month: 'short' })}, ${date.toLocaleDateString('en-GB', { weekday: 'short' })}`;
};

// YYYY-MM-DD for a search leg's date (the search form already sends that shape).
const toIsoDate = (value) => {
    if (!value) return '';
    if (/^\d{4}-\d{2}-\d{2}/.test(String(value))) return String(value).slice(0, 10);
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
// A live leg's own date (live flights can arrive the next day), else the search leg's date.
const legDetailDate = (iso, fallback) => (iso ? new Date(`${iso}T00:00`) : fallback);

const MultiCityFlightSelection = ({ onBack, onContinue, searchData, onBookingClick, onSearchClick, onCashboxClick }) => {
    const currencyCode = searchData?.options?.currency || 'BDT';
    // Every amount comes from Pricing already in the fare's currency (journey.prices / the quote); nothing is converted here.
    const getPrice = (amount, ccy) => formatMoney(amount, ccy || currencyCode);
    const showDetailsEnabled = Boolean(searchData?.options?.displayRealAvailability);

    const segments = searchData?.segments || [];
    const passengerCounts = searchData?.passengers || { adults: 1, children: 0, infants: 0 };

    // The RBD the agent picked last (null until they pick one).
    const [pickedRbd, setPickedRbd] = useState(null);
    const [rbdSelections, setRbdSelections] = useState({});
    const [baggageSelections, setBaggageSelections] = useState({});
    const [selections, setSelections] = useState({});
    const [segmentTimeSlots, setSegmentTimeSlots] = useState(
        segments.reduce((acc, _, idx) => ({ ...acc, [idx]: 'all' }), {})
    );
    const [optionDetailsOpen, setOptionDetailsOpen] = useState({});
    const [viewDetailsOpen, setViewDetailsOpen] = useState({});
    const [showBaseFare, setShowBaseFare] = useState(true);
    const [showTaxes, setShowTaxes] = useState(true);
    const [showFareConditions, setShowFareConditions] = useState(true);

    useEffect(() => {
        if (!showDetailsEnabled) {
            setOptionDetailsOpen({});
        }
    }, [showDetailsEnabled]);

    const handleSelect = (segmentIndex, flightId) => {
        setSelections((prev) => ({ ...prev, [segmentIndex]: flightId }));
    };

    // One RBD per flown leg (leg 0 under the flight id, later legs under `${flightId}:${legIndex}`).
    const handleRbdSelect = (segmentIndex, flightId, rbd, legIndex = 0) => {
        const key = legIndex ? `${flightId}:${legIndex}` : flightId;
        setRbdSelections((prev) => {
            const segmentMap = prev[segmentIndex] || {};
            return { ...prev, [segmentIndex]: { ...segmentMap, [key]: rbd } };
        });
        setPickedRbd(rbd);
    };
    const handleTimeSlotChange = (segmentIndex, slot) => {
        setSegmentTimeSlots((prev) => ({ ...prev, [segmentIndex]: slot }));
    };

    // Baggage upgrade, chosen independently per leg (search segment) — keyed by which flight
    // option is under consideration for that leg, same shape as rbdSelections.
    const getBaggageSelection = (segmentIndex, flightId) => baggageSelections[segmentIndex]?.[flightId] || null;
    const handleBaggageSelect = (segmentIndex, flightId, kg) => {
        setBaggageSelections((prev) => ({ ...prev, [segmentIndex]: { ...(prev[segmentIndex] || {}), [flightId]: kg } }));
    };
    // In the selected currency, at Pricing's exchange rates.
    const getBaggageUpgradePrice = (segmentIndex, flightId) => {
        const kg = getBaggageSelection(segmentIndex, flightId);
        if (!kg) return 0;
        const tier = getBaggageUpsellOptions(currencyCode).find((t) => t.kg === kg);
        return tier?.price || 0;
    };

    // Live flights from the Inventory module, fetched per leg (hooks can't loop, so one effect for all legs).
    // Each leg is { status: 'loaded', flights } or { status: 'error', error }; missing means still loading.
    // Journeys are priced by Pricing for this passenger mix and currency, so those are part of the search key.
    const paxKey = `${passengerCounts.adults || 0}/${passengerCounts.children || 0}/${passengerCounts.infants || 0}`;
    const legKeys = `${segments.map((s) => `${s.origin}-${s.destination}-${toIsoDate(s.date)}`).join('|')}#${paxKey}-${currencyCode}`;
    const [liveFlightsByLeg, setLiveFlightsByLeg] = useState({ key: null, map: {} });
    useEffect(() => {
        let cancelled = false;
        Promise.all(segments.map((s) => {
            const date = toIsoDate(s.date);
            if (!s.origin || !s.destination || !date) return Promise.resolve({ status: 'loaded', flights: [] });
            return fetchInventoryFlights(String(s.origin).toUpperCase(), String(s.destination).toUpperCase(), date, { passengers: passengerCounts, currency: currencyCode })
                .then((flights) => ({ status: 'loaded', flights }))
                .catch((error) => {
                    console.warn('Inventory flights unavailable:', error.message);
                    return { status: 'error', error: error.message };
                });
        })).then((results) => {
            if (cancelled) return;
            setLiveFlightsByLeg({ key: legKeys, map: results.reduce((acc, r, i) => ({ ...acc, [i]: r }), {}) });
        });
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [legKeys]);
    const liveMap = liveFlightsByLeg.key === legKeys ? liveFlightsByLeg.map : {};
    const getLegStatus = (index) => liveMap[index] || { status: 'loading' };
    const getOpenLegFlights = (index) => (getLegStatus(index).flights || []).filter(isBookable);
    // The flight the agent selected on a leg, or null.
    const getSelectedFlight = (index) => getOpenLegFlights(index).find((f) => f.id === selections[index]) || null;
    const getSelectedFlightId = (index) => getSelectedFlight(index)?.id;
    const allLegsSelected = segments.length > 0 && segments.every((_, index) => getSelectedFlight(index));
    const getLegRbd = (index, flight, legIndex) => {
        const key = legIndex ? `${flight?.id}:${legIndex}` : flight?.id;
        return rbdSelections[index]?.[key] || defaultRbdFor(flight?.segments?.[legIndex], pickedRbd);
    };

    // The RBD the summary describes: the agent's last pick, else the first selected leg's RBD.
    const selectedRbd = pickedRbd || segments.map((_, index) => {
        const flight = getSelectedFlight(index);
        return flight ? getLegRbd(index, flight, 0) : null;
    }).find(Boolean) || null;
    const rbdSymbol = selectedRbd ? selectedRbd.replace(/[0-9]/g, '') : '';
    // Pricing's fare for that RBD on the first selected leg (refund / change / baggage in Fare Conditions).
    const selectedRbdPrice = segmentRbdPrice(segments.map((_, index) => getSelectedFlight(index)).find(Boolean)?.segments?.[0], selectedRbd);

    // The flown segments of a leg's flight, in the shape the booking and Pricing's itinerary quote take.
    const buildLegSegments = (index, segment, flight) => (flight.segments || []).map((seg, legIndex) => {
        const rbd = getLegRbd(index, flight, legIndex);
        return {
            segmentIndex: index, legIndex, flightId: flight.id, rbd,
            origin: seg.from, destination: seg.to, date: seg.departDate || segment.date,
            depart: seg.depart, arrive: seg.arrive,
            aircraft: seg.aircraft || flight.aircraft, flightNumber: seg.flightNo,
            ...inventorySegmentFields(seg, rbd),
        };
    });

    // A leg's price: Pricing's fare for the RBD chosen on each of its flown segments (the journey's own price when
    // every segment is in the same class, else each segment's price summed), plus that leg's extra baggage.
    const calcLegFare = (index, flight) => {
        const fare = journeyFare(flight, (flight.segments || []).map((_, legIndex) => getLegRbd(index, flight, legIndex)), passengerCounts);
        const baggage = getBaggageUpgradePrice(index, flight.id);
        return { ...fare, discount: 0, baggage, total: fare.total + baggage };
    };

    // Only legs with a selected flight are priced.
    const legFares = segments.flatMap((_, index) => {
        const flight = getSelectedFlight(index);
        return flight ? [calcLegFare(index, flight)] : [];
    });
    const legsCurrency = legFares[0]?.currency || currencyCode;
    const legsAvailable = legFares.length > 0 && legFares.every((f) => f.available);
    const legsFallback = legFares.some((f) => f.available && f.fallback);
    const legsPricingUnavailable = legFares.some((f) => f.pricingUnavailable);
    const legsNote = legFares.find((f) => f.fallback && f.note)?.note || null;
    const sumLegs = (fn) => legFares.reduce((sum, f) => sum + (Number(fn(f)) || 0), 0);
    const legUnit = {
        adult: sumLegs((f) => f.pricing.adult), child: sumLegs((f) => f.pricing.child), infant: sumLegs((f) => f.pricing.infant),
        tax: sumLegs((f) => f.pricing.tax), childTax: sumLegs((f) => f.pricing.childTax), infantTax: sumLegs((f) => f.pricing.infantTax),
    };
    const legsBase = sumLegs((f) => f.base);
    const legsTaxes = sumLegs((f) => f.taxes);
    const baggageTotal = segments.reduce((sum, _, index) => sum + getBaggageUpgradePrice(index, getSelectedFlightId(index)), 0);

    // Once every leg has a flight, Pricing quotes the whole multi-city itinerary as ONE.
    const allSelectedSegments = useMemo(() => (allLegsSelected
        ? segments.flatMap((segment, index) => buildLegSegments(index, segment, getSelectedFlight(index)))
        : [])
        // eslint-disable-next-line react-hooks/exhaustive-deps
    , [allLegsSelected, segments, rbdSelections, selections, pickedRbd, liveFlightsByLeg, legKeys]);
    const { quote: itineraryQuote, loading: quoteLoading } = useItineraryQuote(allSelectedSegments, passengerCounts, currencyCode, { enabled: allLegsSelected });
    const quoteOk = Boolean(allLegsSelected && itineraryQuote?.totals && itineraryQuote.available !== false && Number.isFinite(Number(itineraryQuote.totals.grand)));
    const quoteTotals = quoteOk ? itineraryQuote.totals : null;
    const quotePax = quoteOk ? quotePerType(itineraryQuote) : {};

    // What the sidebar and onContinue use: the itinerary quote when there is one, else the legs summed (estimate).
    const summaryCurrency = quoteOk ? (itineraryQuote.currency || quoteTotals.currency || currencyCode) : legsCurrency;
    const baseFareTotal = quoteOk ? Number(quoteTotals.base) || 0 : legsBase;
    const taxesTotal = quoteOk ? (Number(quoteTotals.taxes) || 0) + (Number(quoteTotals.surcharges) || 0) : legsTaxes;
    const fareTotal = quoteOk ? Number(quoteTotals.grand) || 0 : legsBase + legsTaxes;
    const grandTotal = fareTotal + baggageTotal;
    const summaryAvailable = quoteOk || legsAvailable;
    const summaryIndicative = quoteOk ? Boolean(itineraryQuote.indicative || itineraryQuote.fallback) : legsFallback;
    const summaryPricingUnavailable = quoteOk ? Boolean(itineraryQuote.pricingUnavailable) : legsPricingUnavailable;
    const summaryNote = quoteOk ? ((itineraryQuote.warnings || [])[0] || null) : legsNote;
    // Per passenger type: unit fare / unit tax / totals, from the quote's byPtc when there is one, else the legs summed.
    const paxLine = (ptc, count, unitBase, unitTax) => {
        const q = quotePax[ptc];
        if (q) {
            const n = Number(q.count) || count || 1;
            return { unit: q.unit || q.base / n, unitTax: q.tax / n, base: q.base, tax: q.tax };
        }
        return { unit: unitBase, unitTax, base: count * unitBase, tax: count * unitTax };
    };
    const adultLine = paxLine('ADT', passengerCounts.adults, legUnit.adult, legUnit.tax);
    const childLine = paxLine('CHD', passengerCounts.children, legUnit.child, legUnit.childTax);
    const infantLine = paxLine('INF', passengerCounts.infants, legUnit.infant, legUnit.infantTax);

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
                                    Flight Booking
                                </span>
                            </div>
                        </div>
                        <h1 className="text-2xl font-black text-white">Multi-City Selection</h1>
                        <p className="text-white/70 text-xs mt-1 max-w-lg">
                            Customize your itinerary by selecting flights for each leg of your journey.
                        </p>

                        <div className="mt-6">
                            <Stepper currentStep={1} />
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-12 gap-6">
                    <div className="col-span-12 lg:col-span-9 space-y-6">
                        {segments.map((segment, index) => {
                            const slot = segmentTimeSlots[index] || 'all';
                            const legFlights = getOpenLegFlights(index);
                            const visibleFlights = slot === 'all' ? legFlights : legFlights.filter((f) => f.slot === slot);
                            const legStatus = getLegStatus(index);
                            const segmentDate = new Date(segment.date || Date.now());
                            const formattedDate = segmentDate.toLocaleDateString('en-US', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });

                            return (
                                <div key={`${segment.origin}-${segment.destination}-${index}`} className="space-y-3">
                                    <div className="bg-white border border-gray-200 rounded-lg">
                                        <div className="flex flex-wrap items-center justify-between px-4 py-3 border-b border-gray-100 text-xs text-gray-600">
                                            <div className="flex items-center gap-3">
                                                <span className="font-bold text-green-700">{segment.origin} - {segment.destination}</span>
                                                <span className="text-gray-400">|</span>
                                                <span className="font-semibold">{visibleFlights.length} options</span>
                                                <span className="text-gray-400">|</span>
                                                <span>{formattedDate}</span>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-semibold">Time</span>
                                                    <select
                                                        className="text-xs border rounded px-2 py-1 bg-white"
                                                        value={slot}
                                                        onChange={(e) => handleTimeSlotChange(index, e.target.value)}
                                                    >
                                                        <option value="all">All</option>
                                                        <option value="morning">Morning</option>
                                                        <option value="afternoon">Afternoon</option>
                                                        <option value="evening">Evening</option>
                                                    </select>
                                                </div>
                                                <span className="font-semibold">Sort by</span>
                                                <select className="text-xs border rounded px-2 py-1 bg-white">
                                                    <option>None</option>
                                                    <option>Departure</option>
                                                    <option>Arrival</option>
                                                    <option>Duration</option>
                                                </select>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="space-y-2.5">
                                        {legStatus.status === 'loading' && (
                                            <div className="py-8 text-center text-slate-400 text-sm">Loading flights…</div>
                                        )}
                                        {legStatus.status === 'error' && (
                                            <div className="py-8 text-center text-slate-400 text-sm">Can't reach the Inventory module: {legStatus.error}</div>
                                        )}
                                        {legStatus.status === 'loaded' && visibleFlights.length === 0 && (
                                            <div className="py-8 text-center text-slate-400 text-sm">No flights on this day. Try another date.</div>
                                        )}
                                        {visibleFlights.map((flight, idx) => {
                                            const cardKey = `${index}-${flight.id}`;
                                const detailOpen = optionDetailsOpen[cardKey] ?? false;
                                            const legs = flight.segments || [];
                                            const cardFare = calcLegFare(index, flight);
                                            return (
                                                <div key={cardKey} className={`relative border border-slate-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow ${getSelectedFlightId(index) === flight.id ? 'ring-2 ring-emerald-500 bg-emerald-50/40' : 'bg-white'}`}>
                                                    {idx === 0 && <div className="absolute top-0 left-0 text-[10px] font-semibold uppercase tracking-wide text-white bg-blue-700 px-2.5 py-0.5 rounded-br-md">Best Deal</div>}
                                                    <div className={`grid grid-cols-[minmax(220px,1fr)_124px_260px_124px_104px] items-center gap-3 px-3 py-3 border-b border-slate-100 ${idx === 0 ? 'pt-5' : ''}`}>
                                                        <div className="min-w-0">
                                                            <div className="text-[11px] text-slate-400 mb-0.5">Option {idx + 1}</div>
                                                            <div className="font-bold text-lg text-slate-900 leading-tight">{segment.origin} {'->'} {segment.destination}</div>
                                                            <div className="text-[12px] text-slate-500 mt-0.5">{flight.cabin || 'Economy'}</div>
                                                        </div>
                                                        <div className="text-[30px] font-bold text-slate-900 whitespace-nowrap leading-none tracking-tight">
                                                            {flight.depart}
                                                            <div className="text-[15px] font-semibold text-slate-700 mt-1">{formattedDate}</div>
                                                        </div>
                                                        <div className="flex flex-col items-center justify-center">
                                                            <div className="flex items-center justify-center gap-1.5 text-[16px] font-semibold text-slate-700 whitespace-nowrap">
                                                                <span className="text-slate-500">?</span>
                                                                <span>{flight.duration}</span>
                                                            </div>
                                                            <JourneyBadge flight={flight} className="mt-1" />
                                                        </div>
                                                        <div className="text-[30px] font-bold text-slate-900 whitespace-nowrap leading-none tracking-tight">
                                                            {flight.arrive}
                                                            <div className="text-[15px] font-semibold text-slate-700 mt-1">{formattedDate}</div>
                                                        </div>
                                                        <button type="button" onClick={() => handleSelect(index, flight.id)} className="h-9 px-4 text-sm font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 justify-self-end">
                                                            Select
                                                        </button>
                                                    </div>

                                                    <div className="px-3 py-2 grid grid-cols-[1fr_160px_auto] items-center gap-3 bg-slate-50/70 border-b border-slate-100">
                                                        <div className="text-[11px] text-slate-500 truncate pr-3">
                                                            {legs.map((leg) => `${leg.flightNo} · ${leg.aircraft || flight.aircraft}`).join('  |  ')}
                                                        </div>
                                                        <div className="text-[12px] font-bold text-blue-700 whitespace-nowrap text-center">
                                                            {cardFare.available
                                                                ? <>Total: {cardFare.currency} {getPrice(cardFare.total, cardFare.currency)}</>
                                                                : <span className="text-slate-400">No fare</span>}
                                                            <div><IndicativeFareBadge show={cardFare.available && cardFare.fallback} unavailable={cardFare.pricingUnavailable} note={cardFare.note} compact /></div>
                                                        </div>
                                                        <button type="button" onClick={() => setViewDetailsOpen((prev) => ({ ...prev, [`segment-${index}-${flight.id}`]: !(prev[`segment-${index}-${flight.id}`] ?? false) }))} className="text-[11px] font-semibold text-blue-700 hover:text-blue-800">
                                                            {(viewDetailsOpen[`segment-${index}-${flight.id}`] ?? false) ? 'Hide Details' : 'View Details'}
                                                        </button>
                                                        {showDetailsEnabled && (
                                                            <button
                                                                type="button"
                                                                onClick={() => setOptionDetailsOpen((prev) => ({ ...prev, [cardKey]: !detailOpen }))}
                                                                className="text-[11px] font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1"
                                                            >
                                                                {detailOpen ? 'Hide Detail' : 'Show Detail'}
                                                                <ChevronDown size={13} className={`transition-transform ${detailOpen ? 'rotate-180' : 'rotate-0'}`} />
                                                            </button>
                                                        )}
                                                        {!showDetailsEnabled && <div />}
                                                    </div>

                                                    {showDetailsEnabled && detailOpen && (
                                                        <div className="px-3 pb-3">
                                                            <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
                                                                {/* Departure header */}
                                                                <div className="bg-slate-50 border-b border-slate-200 px-4 py-2 flex items-center justify-between">
                                                                    <span className="text-xs font-bold text-slate-700">
                                                                        Departure from {airportLabel(segment.origin)}
                                                                        <span className="ml-2 text-slate-400 font-medium">{airportName(segment.origin)}</span>
                                                                    </span>
                                                                    <span className="text-xs text-slate-400 font-medium">{legs[0]?.departureTerminal}</span>
                                                                </div>

                                                                <div className="divide-y divide-slate-100">
                                                                    {legs.map((legSegment, legIndex) => (
                                                                        <React.Fragment key={`${cardKey}-${legSegment.flightNo}`}>
                                                                            {/* Leg info row */}
                                                                            <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-4 px-4 py-2">
                                                                                <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5">
                                                                                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">{legSegment.leg || `Segment ${legIndex + 1}`}</span>
                                                                                    <span className="text-slate-300">·</span>
                                                                                    <span className="text-[13px] font-bold text-blue-700">{legSegment.flightNo}</span>
                                                                                    <span className="text-slate-300">·</span>
                                                                                    <span className="text-[13px] font-bold text-slate-800">{legSegment.from} → {legSegment.to}</span>
                                                                                    <span className="text-slate-300">·</span>
                                                                                    <span className="text-[11px] text-slate-500">{legSegment.aircraft}</span>
                                                                                </div>
                                                                                <div className="text-center">
                                                                                    <div className="text-[11px] text-slate-400 uppercase tracking-wide">Depart</div>
                                                                                    <div className="text-[18px] font-bold text-slate-900 leading-tight">{legSegment.depart}</div>
                                                                                    <div className="text-[10px] text-slate-400">{formatDetailDate(legDetailDate(legSegment.departDate, segmentDate))}</div>
                                                                                </div>
                                                                                <div className="text-center">
                                                                                    <div className="text-[11px] text-slate-400 uppercase tracking-wide">Arrive</div>
                                                                                    <div className="text-[18px] font-bold text-slate-900 leading-tight">{legSegment.arrive}</div>
                                                                                    <div className="text-[10px] text-slate-400">{formatDetailDate(legDetailDate(legSegment.arriveDate, segmentDate))}</div>
                                                                                </div>
                                                                            </div>

                                                                            {/* RBD (left) + leg-wise baggage upgrade (right) */}
                                                                            <div className="bg-slate-50/60 border-t border-dashed border-slate-200 px-4 py-2 grid grid-cols-1 md:grid-cols-2 gap-3">
                                                                                <RbdSelector
                                                                                    options={rbdCodesFor(legSegment).map((rbd) => ({ code: rbd, label: rbdLabelFor(legSegment, rbd) || rbdLabels[rbd] || rbd, price: rbdOptionPrice(legSegment, rbd) == null ? '—' : getPrice(rbdOptionPrice(legSegment, rbd), cardFare.currency) }))}
                                                                                    value={getLegRbd(index, flight, legIndex)}
                                                                                    onChange={(rbd) => handleRbdSelect(index, flight.id, rbd, legIndex)}
                                                                                    currencyCode={cardFare.currency || currencyCode}
                                                                                />
                                                                                <BaggageUpgradeSelector
                                                                                    includedKg={getBaggageAllowanceKg(getLegRbd(index, flight, legIndex), segmentRbdPrice(legSegment, getLegRbd(index, flight, legIndex)))}
                                                                                    includedText={getBaggageAllowanceText(getLegRbd(index, flight, legIndex), segmentRbdPrice(legSegment, getLegRbd(index, flight, legIndex)))}
                                                                                    value={getBaggageSelection(index, flight.id)}
                                                                                    onChange={(kg) => handleBaggageSelect(index, flight.id, kg)}
                                                                                    currencyCode={currencyCode}
                                                                                />
                                                                            </div>

                                                                            {legIndex < legs.length - 1 && flight.stopover?.duration && (
                                                                                <div className="bg-amber-50 border-t border-amber-100 px-4 py-2 flex items-center justify-between text-[11px] font-semibold text-amber-700">
                                                                                    <span>Connection at {airportLabel(flight.stopover.via)}: {flight.stopover.duration} · change of plane</span>
                                                                                    <span className="text-amber-600">{[legSegment.arrivalTerminal, airportName(flight.stopover.via)].filter(Boolean).join(' · ')}</span>
                                                                                </div>
                                                                            )}
                                                                        </React.Fragment>
                                                                    ))}
                                                                </div>

                                                                {/* Destination footer */}
                                                                <div className="bg-slate-50 border-t border-slate-200 px-4 py-2 flex items-center justify-between">
                                                                    <span className="text-xs font-bold text-slate-700">
                                                                        Destination at {airportLabel(segment.destination)}
                                                                        <span className="ml-2 text-slate-400 font-medium">{airportName(segment.destination)}</span>
                                                                    </span>
                                                                    <span className="text-xs text-slate-400 font-medium">{legs[legs.length - 1]?.arrivalTerminal}</span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}
                                                    {(viewDetailsOpen[`segment-${index}-${flight.id}`] ?? false) && (
                                                        <div className="px-3 pb-3 border-t border-slate-100">
                                                            <div className="mt-3 rounded-lg border border-slate-200 bg-white overflow-hidden">
                                                                {/* Departure header */}
                                                                <div className="bg-slate-50 border-b border-slate-200 px-4 py-2 flex items-center justify-between">
                                                                    <span className="text-xs font-bold text-slate-700">
                                                                        Departure from {airportLabel(segment.origin)}
                                                                        <span className="ml-2 text-slate-400 font-medium">{airportName(segment.origin)}</span>
                                                                    </span>
                                                                    <span className="text-xs text-slate-400 font-medium">{legs[0]?.departureTerminal}</span>
                                                                </div>

                                                                <div className="divide-y divide-slate-100">
                                                                    {legs.map((legSegment, legIndex) => (
                                                                        <React.Fragment key={`${cardKey}-details-${legSegment.flightNo}`}>
                                                                            {/* Leg info row */}
                                                                            <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-4 px-4 py-2">
                                                                                <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5">
                                                                                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">{legSegment.leg || `Segment ${legIndex + 1}`}</span>
                                                                                    <span className="text-slate-300">·</span>
                                                                                    <span className="text-[13px] font-bold text-blue-700">{legSegment.flightNo}</span>
                                                                                    <span className="text-slate-300">·</span>
                                                                                    <span className="text-[13px] font-bold text-slate-800">{legSegment.from} → {legSegment.to}</span>
                                                                                    <span className="text-slate-300">·</span>
                                                                                    <span className="text-[11px] text-slate-500">{legSegment.aircraft}</span>
                                                                                </div>
                                                                                <div className="text-center">
                                                                                    <div className="text-[11px] text-slate-400 uppercase tracking-wide">Depart</div>
                                                                                    <div className="text-[18px] font-bold text-slate-900 leading-tight">{legSegment.depart}</div>
                                                                                    <div className="text-[10px] text-slate-400">{formatDetailDate(legDetailDate(legSegment.departDate, segmentDate))}</div>
                                                                                </div>
                                                                                <div className="text-center">
                                                                                    <div className="text-[11px] text-slate-400 uppercase tracking-wide">Arrive</div>
                                                                                    <div className="text-[18px] font-bold text-slate-900 leading-tight">{legSegment.arrive}</div>
                                                                                    <div className="text-[10px] text-slate-400">{formatDetailDate(legDetailDate(legSegment.arriveDate, segmentDate))}</div>
                                                                                </div>
                                                                            </div>

                                                                            {/* Full-width RBD palette */}
                                                                            <div className="bg-slate-50/60 border-t border-dashed border-slate-200 px-4 py-2">
                                                                                <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Select RBD Class</div>
                                                                                <div className="flex flex-wrap gap-1.5">
                                                                                    {rbdCodesFor(legSegment).map((rbd) => {
                                                                                        const optionPrice = rbdOptionPrice(legSegment, rbd);
                                                                                        const adultPrice = optionPrice == null ? 'No fare' : `${cardFare.currency} ${getPrice(optionPrice, cardFare.currency)}`;
                                                                                        const isSelected = getLegRbd(index, flight, legIndex) === rbd;
                                                                                        return (
                                                                                            <button
                                                                                                key={`${cardKey}-details-${legSegment.flightNo}-${rbd}`}
                                                                                                type="button"
                                                                                                onClick={() => handleRbdSelect(index, flight.id, rbd, legIndex)}
                                                                                                title={rbdLabelFor(legSegment, rbd) || rbdLabels[rbd] || rbd}
                                                                                                className={`flex flex-col items-center justify-center px-3 py-1.5 rounded-lg border text-[10px] font-bold leading-tight transition-all min-w-[62px] ${
                                                                                                    isSelected
                                                                                                        ? 'bg-blue-600 text-white border-blue-600 ring-2 ring-blue-300 shadow-md scale-105'
                                                                                                        : 'bg-white text-slate-700 border-slate-200 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700'
                                                                                                }`}
                                                                                            >
                                                                                                <span className="text-[11px] font-extrabold">{rbd}</span>
                                                                                                <span className={`text-[9px] mt-0.5 font-semibold ${isSelected ? 'text-blue-100' : 'text-blue-500'}`}>
                                                                                                    {adultPrice}
                                                                                                </span>
                                                                                            </button>
                                                                                        );
                                                                                    })}
                                                                                </div>
                                                                            </div>

                                                                            {legIndex < legs.length - 1 && flight.stopover?.duration && (
                                                                                <div className="bg-amber-50 border-t border-amber-100 px-4 py-2 flex items-center justify-between text-[11px] font-semibold text-amber-700">
                                                                                    <span>Connection at {airportLabel(flight.stopover.via)}: {flight.stopover.duration} · change of plane</span>
                                                                                    <span className="text-amber-600">{[legSegment.arrivalTerminal, airportName(flight.stopover.via)].filter(Boolean).join(' · ')}</span>
                                                                                </div>
                                                                            )}
                                                                        </React.Fragment>
                                                                    ))}
                                                                </div>

                                                                {/* Destination footer */}
                                                                <div className="bg-slate-50 border-t border-slate-200 px-4 py-2 flex items-center justify-between">
                                                                    <span className="text-xs font-bold text-slate-700">
                                                                        Destination at {airportLabel(segment.destination)}
                                                                        <span className="ml-2 text-slate-400 font-medium">{airportName(segment.destination)}</span>
                                                                    </span>
                                                                    <span className="text-xs text-slate-400 font-medium">{legs[legs.length - 1]?.arrivalTerminal}</span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        })}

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
                        {selectedRbd && (
                            <div className="card p-4 bg-slate-50 border border-slate-200">
                                <div className="flex items-center justify-between mb-2">
                                    <div className="text-xs font-bold text-blue-700">
                                        Fare Summary ({rbdLabels[selectedRbd] || selectedRbd} - {rbdSymbol || selectedRbd})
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
                                        <span>{summaryAvailable ? `${summaryCurrency} ${getPrice(baseFareTotal, summaryCurrency)}` : 'No fare'}</span>
                                    </button>
                                    {showBaseFare && (
                                        <div className="space-y-1 pl-5 text-[11px] text-gray-500">
                                        {passengerCounts.adults > 0 && (
                                            <div className="flex justify-between">
                                                <span>Adult ({passengerCounts.adults} x {getPrice(adultLine.unit, summaryCurrency)})</span>
                                                <span>{summaryCurrency} {getPrice(adultLine.base, summaryCurrency)}</span>
                                            </div>
                                        )}
                                        {passengerCounts.children > 0 && (
                                            <div className="flex justify-between">
                                                <span>Child ({passengerCounts.children} x {getPrice(childLine.unit, summaryCurrency)})</span>
                                                <span>{summaryCurrency} {getPrice(childLine.base, summaryCurrency)}</span>
                                            </div>
                                        )}
                                        {passengerCounts.infants > 0 && (
                                            <div className="flex justify-between">
                                                <span>Infant ({passengerCounts.infants} x {getPrice(infantLine.unit, summaryCurrency)})</span>
                                                <span>{summaryCurrency} {getPrice(infantLine.base, summaryCurrency)}</span>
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
                                        <span>{summaryAvailable ? `${summaryCurrency} ${getPrice(taxesTotal, summaryCurrency)}` : 'No fare'}</span>
                                    </button>
                                    {showTaxes && (
                                        <div className="space-y-1 pl-5 text-[11px] text-gray-500">
                                        {passengerCounts.adults > 0 && (
                                            <div className="flex justify-between">
                                                <span>Adult Taxes ({passengerCounts.adults} x {getPrice(adultLine.unitTax, summaryCurrency)})</span>
                                                <span>{summaryCurrency} {getPrice(adultLine.tax, summaryCurrency)}</span>
                                            </div>
                                        )}
                                        {passengerCounts.children > 0 && (
                                            <div className="flex justify-between">
                                                <span>Child Taxes ({passengerCounts.children} x {getPrice(childLine.unitTax, summaryCurrency)})</span>
                                                <span>{summaryCurrency} {getPrice(childLine.tax, summaryCurrency)}</span>
                                            </div>
                                        )}
                                        {passengerCounts.infants > 0 && (
                                            <div className="flex justify-between">
                                                <span>Infant Taxes ({passengerCounts.infants} x {getPrice(infantLine.unitTax, summaryCurrency)})</span>
                                                <span>{summaryCurrency} {getPrice(infantLine.tax, summaryCurrency)}</span>
                                            </div>
                                        )}
                                    </div>
                                    )}
                                </div>
                                {segments.map((segment, index) => {
                                    const kg = getBaggageSelection(index, getSelectedFlightId(index));
                                    const price = getBaggageUpgradePrice(index, getSelectedFlightId(index));
                                    if (!kg || price <= 0) return null;
                                    return (
                                        <div key={`baggage-${index}`} className="flex justify-between text-xs font-semibold text-gray-600 pt-1">
                                            <span>Leg {index + 1}: Extra Baggage ({kg}kg)</span>
                                            <span>{currencyCode} {getPrice(price, currencyCode)}</span>
                                        </div>
                                    );
                                })}
                                <div className="flex justify-between text-sm font-bold text-gray-800 mt-3 pt-2 border-t border-slate-200">
                                    <span>Total Amount</span>
                                    <span>{summaryAvailable ? `${summaryCurrency} ${getPrice(grandTotal, summaryCurrency)}` : 'No fare'}</span>
                                </div>
                                <div className="mt-1 flex flex-col gap-1 text-[10px]">
                                    {quoteOk && <span className="font-semibold text-emerald-700">Priced as one itinerary</span>}
                                    {!quoteOk && allLegsSelected && quoteLoading && <span className="text-slate-500">Pricing the itinerary as one…</span>}
                                    {!quoteOk && summaryAvailable && (
                                        <span className="text-slate-500">Estimate: sum of the leg fares{allLegsSelected ? '' : ' selected so far'}</span>
                                    )}
                                    {summaryAvailable && summaryIndicative && (
                                        <IndicativeFareBadge show unavailable={summaryPricingUnavailable} note={summaryNote} className="self-start" />
                                    )}
                                    {quoteOk && itineraryQuote.fareBasis && <span className="text-gray-400">Fare basis {itineraryQuote.fareBasis}</span>}
                                </div>
                            </div>
                        )}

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
                            {showFareConditions && !selectedRbd && (
                                <div className="text-xs text-slate-500 leading-relaxed">Select a flight on each leg to see its fare conditions.</div>
                            )}
                            {showFareConditions && selectedRbd && (
                                <div className="text-xs text-slate-600 leading-relaxed">
                                    <div className="text-[11px] text-slate-500 mb-1">RBD {rbdSymbol || selectedRbd}: {rbdLabels[selectedRbd] || selectedRbd}</div>
                                    <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                                        {getFareRuleLines(selectedRbd, selectedRbdPrice).map((item) => (
                                            <li key={item}>{item}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>

                        <div className="mt-auto grid grid-cols-2 gap-3">
                            <button
                                onClick={onBack}
                                className="w-full py-2.5 border border-slate-300 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-50 flex items-center justify-center gap-2 transition-colors"
                            >
                                <ArrowLeft size={16} /> Back to Search
                            </button>

                            <button
                                disabled={!allLegsSelected}
                                title={allLegsSelected ? undefined : 'Select a flight on every leg to continue'}
                                onClick={() => {
                                    if (!allLegsSelected) return;
                                    const selectedSegments = segments.map((segment, index) => {
                                        const flight = getSelectedFlight(index);
                                        const flightId = flight.id;
                                        const legFare = calcLegFare(index, flight);
                                        return {
                                            segmentIndex: index,
                                            flightId,
                                            rbd: getLegRbd(index, flight, 0),
                                            origin: segment.origin,
                                            destination: segment.destination,
                                            date: segment.date,
                                            depart: flight.depart,
                                            arrive: flight.arrive,
                                            duration: flight.duration,
                                            aircraft: flight.aircraft,
                                            flightNumber: flight.flightNumber || flightId,
                                            source: flight.source,
                                            // One entry per flown leg; live legs carry what the booking needs to sell the seats.
                                            segments: buildLegSegments(index, segment, flight),
                                            fare: legFare,
                                        };
                                    });
                                    onContinue({
                                        selectedRbd,
                                        selectedSegments,
                                        selectedFlightsBySegment: segments.reduce((acc, _, index) => ({ ...acc, [index]: getSelectedFlightId(index) }), {}),
                                        totalFare: grandTotal,
                                        baseFare: baseFareTotal,
                                        taxes: taxesTotal,
                                        discount: 0,
                                        currency: summaryCurrency,
                                        itineraryQuote: quoteOk ? itineraryQuote : null,
                                        selectedBaggage: segments.map((segment, index) => {
                                            const kg = getBaggageSelection(index, getSelectedFlightId(index));
                                            return kg ? { segmentIndex: index, kg, price: getBaggageUpgradePrice(index, getSelectedFlightId(index)), currency: currencyCode } : null;
                                        }),
                                    });
                                }}
                                className="w-full py-2.5 bg-blue-700 text-white rounded-lg font-semibold shadow-md hover:bg-blue-800 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-blue-700"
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

export default MultiCityFlightSelection;


