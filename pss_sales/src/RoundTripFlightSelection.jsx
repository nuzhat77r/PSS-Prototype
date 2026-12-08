import React, { useMemo, useState } from 'react';
import Header from './components/Header';
import Stepper from './components/Stepper';
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, Check, X, AlertTriangle, Plane } from 'lucide-react';
import { RBD_LABELS as rbdLabels, getFareRuleLines as getFareRules, getBaggageAllowanceKg, getBaggageAllowanceText, isRestrictiveRuleLine } from './utils/routePricing';
import { journeyFare, rbdOptionPrice, segmentRbdPrice, formatMoney, useFareCalendar, useItineraryQuote } from './services/pricing';
import IndicativeFareBadge from './components/IndicativeFareBadge';
import { getBaggageUpsellOptions } from './utils/baggageOffers';
import RbdSelector from './components/RbdSelector';
import BaggageUpgradeSelector from './components/BaggageUpgradeSelector';
import { useInventoryFlights, rbdCodesFor, defaultRbdFor, rbdLabelFor, inventorySegmentFields, airportName, airportLabel } from './services/inventory';
import JourneyBadge from './components/JourneyBadge';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const fmt2 = (n) => String(n).padStart(2, '0');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const formatShortDate = (d) => `${WDAYS[d.getDay()]} ${fmt2(d.getDate())}/${fmt2(d.getMonth() + 1)}`;
const addDays = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
const isoDate = (d) => `${d.getFullYear()}-${fmt2(d.getMonth() + 1)}-${fmt2(d.getDate())}`;
// The 7 days a carousel shows: 3 before + selected + 3 after, shifted by the carousel offset.
const carouselDaysFor = (baseDate, carouselStart) => Array.from({ length: 7 }, (_, i) => addDays(baseDate, i - 3 + carouselStart));
// "29 Sep, Tue" for a leg's own date (live flights can arrive the next day), else the selected day.
const legDateLabel = (iso, fallback) => {
    const d = iso ? new Date(`${iso}T00:00`) : fallback;
    return `${fmt2(d.getDate())} ${MONTHS[d.getMonth()]}, ${WDAYS[d.getDay()]}`;
};

// ─── Shared Sub-Components ───────────────────────────────────────────────────
// `dayPrices` is the fare calendar ({ 'YYYY-MM-DD': { lowestFare, currency, fallback } }) for the visible days.
const DateCarousel = ({ label, baseDate, selectedDate, onSelect, carouselStart, onCarouselShift, dayPrices, optionCount, getPrice }) => {
    const days = useMemo(() => carouselDaysFor(baseDate, carouselStart), [baseDate, carouselStart]);
    return (
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
            <div className="flex items-stretch">
                {/* Route label */}
                <div className="flex items-center gap-3 px-4 py-3 border-r border-gray-100 min-w-[130px]">
                    <div className="w-7 h-7 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 shrink-0">
                        <Plane size={13} />
                    </div>
                    <div>
                        <div className="font-bold text-xs text-gray-900">{label}</div>
                        <div className="text-[10px] text-gray-500">{optionCount} Options</div>
                    </div>
                </div>
                {/* Prev */}
                <button onClick={() => onCarouselShift(-1)} className="px-2 flex items-center justify-center text-gray-400 hover:text-blue-600 hover:bg-gray-50 border-r border-gray-100 transition-colors">
                    <ChevronLeft size={15} />
                </button>
                {/* Days */}
                <div className="flex flex-1 overflow-hidden">
                    {days.map((day, i) => {
                        const isSel = day.toDateString() === selectedDate.toDateString();
                        const dp = dayPrices?.[isoDate(day)] || null;
                        return (
                            <button key={i} onClick={() => onSelect(day)}
                                className={`flex-1 flex flex-col items-center justify-center py-2.5 px-0.5 border-r border-gray-100 last:border-r-0 transition-colors ${isSel ? 'bg-blue-600 text-white' : 'hover:bg-gray-50 text-gray-700'}`}
                            >
                                <div className={`text-[9px] font-medium uppercase ${isSel ? 'text-blue-100' : 'text-gray-400'}`}>{WDAYS[day.getDay()]}</div>
                                <div className={`text-sm font-bold ${isSel ? 'text-white' : 'text-gray-700'}`}>{fmt2(day.getDate())}</div>
                                <div className={`text-[9px] ${isSel ? 'text-blue-100' : 'text-gray-400'}`}>{MONTHS[day.getMonth()]}</div>
                                <div className={`text-[10px] font-bold mt-0.5 ${isSel ? 'text-white' : 'text-blue-600'}`} title={dp?.fallback ? 'Indicative fare' : undefined}>
                                    {dp?.lowestFare != null ? `${dp.currency} ${getPrice(dp.lowestFare, dp.currency)}${dp.fallback ? '*' : ''}` : '—'}
                                </div>
                            </button>
                        );
                    })}
                </div>
                {/* Next */}
                <button onClick={() => onCarouselShift(1)} className="px-2 flex items-center justify-center text-gray-400 hover:text-blue-600 hover:bg-gray-50 border-l border-gray-100 transition-colors">
                    <ChevronRight size={15} />
                </button>
            </div>
        </div>
    );
};

// ─── Main Component ───────────────────────────────────────────────────────────
const RoundTripFlightSelection = ({ onBack, onContinue, searchData, onBookingClick, onSearchClick, onCashboxClick }) => {
    const currencyCode = searchData?.options?.currency || 'BDT';
    // Every amount comes from Pricing already in the fare's currency; nothing is converted here.
    const getPrice = (amount, ccy) => formatMoney(amount, ccy || currencyCode);

    const passengerCounts = searchData?.passengers || { adults: 1, children: 0, infants: 0 };
    const origin = searchData?.route?.origin || 'DAC';
    const destination = searchData?.route?.destination || 'CXB';

    // Dates
    const outboundBase = new Date(searchData?.date || Date.now());
    const inboundBase = new Date(searchData?.returnDate || addDays(outboundBase, 3));
    const [outboundDate, setOutboundDate] = useState(outboundBase);
    const [inboundDate, setInboundDate] = useState(inboundBase);
    const [outCarouselStart, setOutCarouselStart] = useState(0);
    const [inCarouselStart, setInCarouselStart] = useState(0);

    const [timeSlot, setTimeSlot] = useState('all');
    const [sortBy, setSortBy] = useState('none');

    const [selectedOutbound, setSelectedOutbound] = useState('');
    const [selectedInbound, setSelectedInbound] = useState('');
    const [outboundRbd, setOutboundRbd] = useState({});
    const [inboundRbd, setInboundRbd] = useState({});
    const [baggageSelections, setBaggageSelections] = useState({});
    const [detailOpen, setDetailOpen] = useState({});
    const [showFareConditions, setShowFareConditions] = useState(true);

    // Live flights and seats from the Inventory module for each direction's selected day, each direction
    // shopped (and priced by Pricing) one-way for display; the pair is re-quoted as one itinerary below.
    const outboundResult = useInventoryFlights(origin, destination, isoDate(outboundDate), { passengers: passengerCounts, currency: currencyCode });
    const inboundResult = useInventoryFlights(destination, origin, isoDate(inboundDate), { passengers: passengerCounts, currency: currencyCode });
    const outboundFlights = outboundResult.flights;
    const inboundFlights = inboundResult.flights;

    const applyFilters = (list) => {
        let r = timeSlot === 'all' ? list : list.filter((f) => f.slot === timeSlot);
        if (sortBy === 'departure') r = [...r].sort((a, b) => a.depart.localeCompare(b.depart));
        else if (sortBy === 'arrival') r = [...r].sort((a, b) => a.arrive.localeCompare(b.arrive));
        return r;
    };
    const visibleOut = applyFilters(outboundFlights);
    const visibleIn = applyFilters(inboundFlights);

    const lowestRbd = 'M9';
    const getOutRbd = (fid, li) => outboundRbd[fid]?.[li]
        || defaultRbdFor(outboundFlights.find((f) => f.id === fid)?.segments?.[li], lowestRbd);
    const getInRbd = (fid, li) => inboundRbd[fid]?.[li]
        || defaultRbdFor(inboundFlights.find((f) => f.id === fid)?.segments?.[li], lowestRbd);
    const setOutRbd = (fid, li, rbd) => setOutboundRbd((p) => ({ ...p, [fid]: { ...(p[fid] || {}), [li]: rbd } }));
    const setInRbd = (fid, li, rbd) => setInboundRbd((p) => ({ ...p, [fid]: { ...(p[fid] || {}), [li]: rbd } }));

    const getBaggageKey = (isOut, flightId, legIdx) => `${isOut ? 'out' : 'in'}-${flightId}-${legIdx}`;
    const getBaggageSelection = (isOut, flightId, legIdx) => baggageSelections[getBaggageKey(isOut, flightId, legIdx)] || null;
    const handleBaggageSelect = (isOut, flightId, legIdx, kg) => setBaggageSelections((p) => ({ ...p, [getBaggageKey(isOut, flightId, legIdx)]: kg }));
    // In the selected currency, at Pricing's exchange rates.
    const getBaggageUpgradePrice = (isOut, flightId, legIdx) => {
        const kg = getBaggageSelection(isOut, flightId, legIdx);
        if (!kg) return 0;
        const tier = getBaggageUpsellOptions(currencyCode).find((t) => t.kg === kg);
        return tier?.price || 0;
    };
    const getFlightBaggageTotal = (flight, isOut) => flight.segments.reduce((sum, _, i) => sum + getBaggageUpgradePrice(isOut, flight.id, i), 0);

    // One direction's price from Pricing for the RBD chosen on each leg (journey price when all legs share
    // the class, else each leg's price summed), plus that direction's baggage. No client-side discount.
    const calcFlightFare = (flight, getRbd, isOut) => {
        const legRbds = flight.segments.map((_, i) => getRbd(flight.id, i));
        const fare = journeyFare(flight, legRbds, passengerCounts);
        const baggage = getFlightBaggageTotal(flight, isOut);
        return { ...fare, discount: 0, baggage, total: fare.total + baggage, rbd: legRbds[0] || lowestRbd };
    };
    const calcTotal = (flights, selected, getRbd, isOut) => {
        const f = flights.find((x) => x.id === selected);
        return f ? calcFlightFare(f, getRbd, isOut) : null;
    };

    const outFare = calcTotal(outboundFlights, selectedOutbound, getOutRbd, true);
    const inFare = calcTotal(inboundFlights, selectedInbound, getInRbd, false);

    const activePrimaryRbd = outFare?.rbd || lowestRbd;
    const activeRbdLabel = rbdLabels[activePrimaryRbd] || activePrimaryRbd;
    // Outbound class of the selected (else first listed) outbound flight, with the fare filed in Pricing for it.
    const conditionsFlight = outboundFlights.find((f) => f.id === selectedOutbound) || visibleOut[0] || null;
    const conditionsRbd = conditionsFlight ? getOutRbd(conditionsFlight.id, 0) : activePrimaryRbd;
    const activeRuleLines = getFareRules(conditionsRbd, segmentRbdPrice(conditionsFlight?.segments?.[0], conditionsRbd));
    const bothSelected = !!outFare && !!inFare;

    // Selected-segment shape (also what onContinue hands on).
    const toSelectedSegments = (flight, getRbd) => (flight?.segments || []).map((seg, i) => {
        const rbd = getRbd(flight.id, i);
        return {
            segmentIndex: i, flightId: flight.id, rbd,
            origin: seg.from, destination: seg.to, depart: seg.depart, arrive: seg.arrive,
            duration: flight.duration, aircraft: seg.aircraft || flight.aircraft, flightNumber: seg.flightNo,
            ...inventorySegmentFields(seg, rbd),
        };
    });
    const selectedOutFlight = outboundFlights.find((f) => f.id === selectedOutbound) || null;
    const selectedInFlight = inboundFlights.find((f) => f.id === selectedInbound) || null;
    const outboundSelectedSegments = toSelectedSegments(selectedOutFlight, getOutRbd);
    const inboundSelectedSegments = toSelectedSegments(selectedInFlight, getInRbd);

    // Round trip priced as ONE itinerary by Pricing (spec G25) once both directions are chosen.
    const { quote: itineraryQuote, loading: quoteLoading } = useItineraryQuote(
        [...outboundSelectedSegments, ...inboundSelectedSegments], passengerCounts, currencyCode, { enabled: bothSelected },
    );
    const quoteReady = bothSelected && !!itineraryQuote?.totals;
    const quoteIndicative = !!(itineraryQuote?.indicative || itineraryQuote?.fallback);
    const baggageTotal = (outFare?.baggage || 0) + (inFare?.baggage || 0);
    const oneWaySum = (outFare?.total || 0) + (inFare?.total || 0);
    const fareCurrency = (quoteReady ? itineraryQuote.currency : null) || outFare?.currency || inFare?.currency || currencyCode;
    const combinedTotal = quoteReady ? (Number(itineraryQuote.totals.grand) || 0) + baggageTotal : oneWaySum;
    const combinedBase = quoteReady ? Number(itineraryQuote.totals.base) || 0 : (outFare?.base || 0) + (inFare?.base || 0);
    const combinedTaxes = quoteReady
        ? (Number(itineraryQuote.totals.taxes) || 0) + (Number(itineraryQuote.totals.surcharges) || 0)
        : (outFare?.taxes || 0) + (inFare?.taxes || 0);
    const oneWayFallback = !!(outFare?.fallback || inFare?.fallback);

    // Lowest fare per day for the passenger mix, each direction for its own visible 7 days.
    const outCarouselDays = carouselDaysFor(outboundBase, outCarouselStart);
    const inCarouselDays = carouselDaysFor(inboundBase, inCarouselStart);
    const outDayPrices = useFareCalendar(origin, destination, isoDate(outCarouselDays[0]), 7, { passengers: passengerCounts, currency: currencyCode });
    const inDayPrices = useFareCalendar(destination, origin, isoDate(inCarouselDays[0]), 7, { passengers: passengerCounts, currency: currencyCode });

    const FlightListStatus = ({ result, count }) => {
        if (result.source === 'loading') return <div className="bg-white border border-gray-200 rounded-xl p-6 text-center text-sm text-gray-500">Loading flights…</div>;
        if (result.source === 'error') return <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">Can&apos;t reach the Inventory module: {result.error?.message}</div>;
        if (count === 0) return <div className="bg-white border border-gray-200 rounded-xl p-6 text-center text-sm text-gray-500">No flights on this day. Try another date.</div>;
        return null;
    };

    // ─── Flight Card ─────────────────────────────────────────────────────────
    const FlightCard = ({ flight, idx, isOut, isSelected, onSelect, getRbd, setRbd, displayDate }) => {
        const isOpen = detailOpen[`${isOut ? 'out' : 'in'}-${flight.id}`] ?? false;
        const toggleDetail = () => setDetailOpen((p) => ({ ...p, [`${isOut ? 'out' : 'in'}-${flight.id}`]: !isOpen }));
        const fare = calcFlightFare(flight, getRbd, isOut);
        const fromLabel = isOut ? origin : destination;
        const toLabel = isOut ? destination : origin;
        const departTerminal = flight.segments[0]?.departureTerminal;
        const arriveTerminal = flight.segments[flight.segments.length - 1]?.arrivalTerminal;

        return (
            <div className={`rounded-xl border overflow-hidden transition-all ${isSelected ? 'border-blue-500 ring-2 ring-blue-200' : 'border-gray-200 bg-white'}`}>
                <div className="px-4 pt-3 pb-0">
                    <span className="inline-block bg-blue-600 text-white text-[10px] font-bold px-2 py-0.5 rounded mb-2">Option {idx + 1}</span>
                </div>
                <div className="px-4 pb-3 flex items-center gap-4">
                    <div className="w-28 shrink-0">
                        <div className="font-bold text-sm text-gray-900 flex items-center gap-1">{fromLabel} <span className="text-gray-400 text-xs">→</span> {toLabel}</div>
                        <div className="text-xs text-gray-500 mt-0.5">{flight.cabin || 'Economy'}</div>
                    </div>
                    <div className="text-center shrink-0">
                        <div className="text-2xl font-bold text-gray-900 leading-none">{flight.depart}</div>
                        <div className="text-[11px] text-gray-500 mt-0.5">{formatShortDate(displayDate)}</div>
                    </div>
                    <div className="flex-1 flex flex-col items-center">
                        <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-1">
                            <span className="text-gray-400">⊙</span>
                            <span className="font-medium">{flight.duration}</span>
                        </div>
                        <div className="relative w-full flex items-center">
                            <div className="h-px flex-1 bg-gray-300"></div>
                            <div className="w-2 h-2 rounded-full bg-blue-500 mx-1 shrink-0"></div>
                            <div className="h-px flex-1 bg-gray-300"></div>
                        </div>
                        <JourneyBadge flight={flight} className="mt-1" />
                    </div>
                    <div className="text-center shrink-0">
                        <div className="text-2xl font-bold text-gray-900 leading-none">{flight.arrive}</div>
                        <div className="text-[11px] text-gray-500 mt-0.5">{formatShortDate(displayDate)}</div>
                    </div>
                    <div className="flex items-center gap-3 ml-auto shrink-0">
                        <div className="text-right">
                            <div className="text-[10px] text-gray-400 font-medium">From</div>
                            {fare.available
                                ? <div className="text-base font-bold text-gray-900">{fare.currency} {getPrice(fare.total, fare.currency)}</div>
                                : <div className="text-sm font-bold text-gray-400">No fare</div>}
                            <IndicativeFareBadge show={fare.available && fare.fallback} unavailable={fare.pricingUnavailable} note={fare.note} compact />
                        </div>
                        <button type="button" onClick={() => onSelect(flight.id)}
                            className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors whitespace-nowrap ${isSelected ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white hover:bg-blue-700'}`}>
                            {isSelected ? 'Selected' : 'Select'}
                        </button>
                    </div>
                </div>

                {/* Sub-row */}
                <div className="px-4 py-1.5 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[11px] text-gray-500">
                        <Plane size={11} className="text-blue-500" />
                        <span>{flight.segments.map((s) => s.aircraft || flight.aircraft).filter((v, i, a) => a.indexOf(v) === i).join(' · ')}</span>
                        <span className="text-gray-400">·</span>
                        <span>{flight.segments.map((s) => s.flightNo).join(' / ')}</span>
                    </div>
                    <button type="button" onClick={toggleDetail}
                        className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1">
                        {isOpen ? 'Hide Details' : 'Show Details'}
                        <ChevronDown size={12} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                </div>

                {/* Detail panel */}
                {isOpen && (
                    <div className="border-t border-gray-100 bg-white">
                        {/* Departure header */}
                        <div className="flex items-center justify-between px-4 py-2 bg-gray-50 border-b border-gray-100">
                            <span className="text-xs font-semibold text-gray-700">
                                Departure from {airportLabel(fromLabel)}{' '}
                                <span className="text-gray-400 font-normal">{airportName(fromLabel)}</span>
                            </span>
                            {departTerminal && <span className="text-xs text-gray-400">{departTerminal}</span>}
                        </div>
                        <div className="px-3 py-2 space-y-2">
                            {flight.segments.map((seg, legIdx) => (
                                <React.Fragment key={`${flight.id}-${seg.flightNo}-${legIdx}`}>
                                    <div className="flex gap-2.5">
                                        <div className="flex flex-col items-center pt-1 w-3 shrink-0">
                                            <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                                            {legIdx < flight.segments.length - 1 && <div className="w-px flex-1 bg-gray-200 mt-1 min-h-[16px]"></div>}
                                        </div>
                                        <div className="flex-1 border border-gray-200 rounded-lg p-2.5 bg-white">
                                            <div className="grid grid-cols-[1fr_auto_auto] gap-3 items-start">
                                                <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5">
                                                    <span className="text-[10px] text-gray-400">{seg.leg}</span>
                                                    <span className="text-gray-300">·</span>
                                                    <span className="text-xs font-bold text-blue-600">{seg.flightNo}</span>
                                                    <span className="text-gray-300">·</span>
                                                    <span className="text-sm font-bold text-gray-800">{seg.from}-{seg.to}</span>
                                                    <span className="text-gray-300">·</span>
                                                    <span className="text-[11px] text-gray-500">{seg.aircraft || flight.aircraft}</span>
                                                </div>
                                                <div className="text-center">
                                                    <div className="text-xs font-bold text-gray-800">{seg.depart}</div>
                                                    <div className="text-[10px] text-gray-400">{legDateLabel(seg.departDate, displayDate)}</div>
                                                </div>
                                                <div className="text-center">
                                                    <div className="text-xs font-bold text-gray-800">{seg.arrive}</div>
                                                    <div className="text-[10px] text-gray-400">{legDateLabel(seg.arriveDate, displayDate)}</div>
                                                </div>
                                            </div>
                                            <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-3">
                                                <RbdSelector
                                                    options={rbdCodesFor(seg)
                                                        .map((rbd) => ({ code: rbd, label: rbdLabelFor(seg, rbd) || rbdLabels[rbd] || rbd, price: rbdOptionPrice(seg, rbd) == null ? '—' : getPrice(rbdOptionPrice(seg, rbd), fare.currency) }))
                                                    }
                                                    value={(isOut ? getOutRbd : getInRbd)(flight.id, legIdx)}
                                                    onChange={(rbd) => (isOut ? setOutRbd : setInRbd)(flight.id, legIdx, rbd)}
                                                    currencyCode={fare.currency || currencyCode}
                                                />
                                                <BaggageUpgradeSelector
                                                    includedKg={getBaggageAllowanceKg((isOut ? getOutRbd : getInRbd)(flight.id, legIdx), segmentRbdPrice(seg, (isOut ? getOutRbd : getInRbd)(flight.id, legIdx)))}
                                                    includedText={getBaggageAllowanceText((isOut ? getOutRbd : getInRbd)(flight.id, legIdx), segmentRbdPrice(seg, (isOut ? getOutRbd : getInRbd)(flight.id, legIdx)))}
                                                    value={getBaggageSelection(isOut, flight.id, legIdx)}
                                                    onChange={(kg) => handleBaggageSelect(isOut, flight.id, legIdx, kg)}
                                                    currencyCode={currencyCode}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                    {legIdx < flight.segments.length - 1 && flight.stopover && (
                                        <div className="ml-7 rounded bg-amber-50 border border-amber-200 px-3 py-1.5 text-[11px] font-semibold text-amber-700 flex justify-between">
                                            <span>Connection at {airportLabel(flight.stopover.via)}: {flight.stopover.duration} · change of plane</span>
                                            <span>{seg.arrivalTerminal ? `${seg.arrivalTerminal} - ` : ''}{airportName(flight.stopover.via)}</span>
                                        </div>
                                    )}
                                </React.Fragment>
                            ))}
                        </div>
                        {/* Destination footer */}
                        <div className="flex items-center justify-between px-4 py-2 bg-gray-50 border-t border-gray-100">
                            <span className="text-xs font-semibold text-gray-700">
                                Destination at {airportLabel(toLabel)}{' '}
                                <span className="text-gray-400 font-normal">{airportName(toLabel)}</span>
                            </span>
                            {arriveTerminal && <span className="text-xs text-gray-400">{arriveTerminal}</span>}
                        </div>
                        {/* Fare Summary — on-theme */}
                        <div className="px-4 pb-3 pt-2">
                            <div className="overflow-hidden rounded-xl border border-blue-100 shadow-sm">
                                <div className="flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-blue-700 to-blue-600">
                                    <span className="text-xs font-bold text-white uppercase tracking-wide">Fare Summary</span>
                                </div>
                                <div className="divide-y divide-slate-100 bg-white">
                                    {flight.segments.map((seg, legIdx) => {
                                        const selectedRbd = (isOut ? getOutRbd : getInRbd)(flight.id, legIdx);
                                        // A journey priced as one itinerary (through fare) has no per-leg amount.
                                        const legFare = flight.segments.length > 1 && fare.throughFare ? null : journeyFare({ segments: [seg], prices: {} }, [selectedRbd], passengerCounts);
                                        const totalLegPrice = legFare?.available ? legFare.base : null;
                                        return (
                                            <div key={`${flight.id}-${legIdx}-summary`} className="flex items-center justify-between px-3 py-1.5 hover:bg-slate-50 transition-colors">
                                                <div className="flex-1 min-w-0 flex items-center gap-2">
                                                    <span className="text-[9px] uppercase font-bold text-slate-400 tracking-widest">{seg.leg}</span>
                                                    <span className="text-sm font-extrabold text-blue-700">{selectedRbd}</span>
                                                    <span className="text-[11px] font-medium text-slate-500 truncate">{rbdLabelFor(seg, selectedRbd) || rbdLabels[selectedRbd] || selectedRbd}</span>
                                                </div>
                                                <div className="text-sm font-bold text-emerald-600 shrink-0">{totalLegPrice == null ? (legIdx === 0 ? 'Through fare' : '') : `${fare.currency} ${getPrice(totalLegPrice, fare.currency)}`}</div>
                                            </div>
                                        );
                                    })}
                                    {flight.segments.map((seg, legIdx) => {
                                        const kg = getBaggageSelection(isOut, flight.id, legIdx);
                                        const price = getBaggageUpgradePrice(isOut, flight.id, legIdx);
                                        if (!kg || price <= 0) return null;
                                        return (
                                            <div key={`${flight.id}-${legIdx}-baggage`} className="flex items-center justify-between px-3 py-1.5">
                                                <span className="text-[11px] font-semibold text-slate-600">{seg.leg}: Extra Baggage ({kg}kg)</span>
                                                <span className="text-sm font-bold text-slate-700">{currencyCode} {getPrice(price, currencyCode)}</span>
                                            </div>
                                        );
                                    })}
                                    <div className="flex items-center justify-between px-3 py-2 bg-blue-50 border-t border-blue-100">
                                        <span className="text-sm font-bold text-slate-700">Total</span>
                                        <span className="text-base font-bold text-blue-700 flex items-center gap-2">
                                            <IndicativeFareBadge show={fare.available && fare.fallback} unavailable={fare.pricingUnavailable} note={fare.note} compact />
                                            {fare.available ? `${fare.currency} ${getPrice(fare.total, fare.currency)}` : 'No fare'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        );
    };

    const handleContinue = () => {
        const outFlight = selectedOutFlight;
        const inFlight = selectedInFlight;
        if (!outFlight || !inFlight) return;
        onContinue({
            selectedOutbound, selectedInbound,
            selectedSegments: outboundSelectedSegments,
            selectedInboundSegments: inboundSelectedSegments,
            selectedFlight: { ...outFlight, flightNumber: outFlight.flightNumber || outFlight.id },
            selectedRbd: activePrimaryRbd,
            selectedOutboundRbd: getOutRbd(selectedOutbound, 0),
            selectedInboundRbd: getInRbd(selectedInbound, 0),
            totalFare: combinedTotal,
            baseFare: combinedBase,
            taxes: combinedTaxes,
            discount: 0,
            currency: fareCurrency,
            outboundFare: outFare,
            inboundFare: inFare,
            itineraryQuote: quoteReady ? itineraryQuote : null,
            selectedBaggage: {
                outbound: outFlight.segments.map((_, i) => {
                    const kg = getBaggageSelection(true, outFlight.id, i);
                    return kg ? { legIndex: i, kg, price: getBaggageUpgradePrice(true, outFlight.id, i), currency: currencyCode } : null;
                }),
                inbound: inFlight.segments.map((_, i) => {
                    const kg = getBaggageSelection(false, inFlight.id, i);
                    return kg ? { legIndex: i, kg, price: getBaggageUpgradePrice(false, inFlight.id, i), currency: currencyCode } : null;
                }),
            },
        });
    };

    // ─── Render ───────────────────────────────────────────────────────────────
    return (
        <div className="min-h-screen pb-10 bg-[var(--bg-page)] theme-container relative overflow-hidden">
            <div className="theme-ambient"><span></span><span></span><span></span></div>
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
                        <h1 className="text-2xl font-black text-white">Select Your Flights</h1>
                        <p className="text-white/70 text-xs mt-1 max-w-lg">
                            Compare options and select the best flights for your round-trip journey.
                        </p>

                        <div className="mt-6">
                            <Stepper currentStep={1} />
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-12 gap-5">
                    {/* ── Left: Flight Lists ──────────────────────── */}
                    <div className="col-span-12 lg:col-span-9 space-y-5">

                        {/* ── Outbound Section ──────────────────────── */}
                        <div className="space-y-3">
                            <div className="flex items-center gap-2">
                                <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center">1</span>
                                <span className="text-sm font-bold text-gray-700">Outbound — {origin} → {destination}</span>
                            </div>

                            <DateCarousel
                                label={`${origin} - ${destination}`}
                                baseDate={outboundBase}
                                selectedDate={outboundDate}
                                onSelect={setOutboundDate}
                                carouselStart={outCarouselStart}
                                onCarouselShift={(d) => setOutCarouselStart((p) => p + d)}
                                dayPrices={outDayPrices}
                                optionCount={visibleOut.length}
                                getPrice={getPrice}
                            />

                            {/* Filters */}
                            <div className="flex items-center gap-4 text-xs">
                                <div className="flex items-center gap-2">
                                    <span className="text-gray-600 font-medium">Time</span>
                                    <select value={timeSlot} onChange={(e) => setTimeSlot(e.target.value)} className="border border-gray-200 rounded px-2 py-1 bg-white text-gray-700">
                                        <option value="all">All</option>
                                        <option value="morning">Morning</option>
                                        <option value="afternoon">Afternoon</option>
                                        <option value="evening">Evening</option>
                                    </select>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="text-gray-600 font-medium">Sort By</span>
                                    <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="border border-gray-200 rounded px-2 py-1 bg-white text-gray-700">
                                        <option value="none">None</option>
                                        <option value="departure">Departure</option>
                                        <option value="arrival">Arrival</option>
                                    </select>
                                </div>
                            </div>

                            <div className="space-y-3">
                                <FlightListStatus result={outboundResult} count={visibleOut.length} />
                                {visibleOut.map((flight, idx) => (
                                    <FlightCard
                                        key={flight.id} flight={flight} idx={idx} isOut={true}
                                        isSelected={selectedOutbound === flight.id}
                                        onSelect={setSelectedOutbound}
                                        getRbd={getOutRbd} setRbd={setOutRbd}
                                        displayDate={outboundDate}
                                    />
                                ))}
                            </div>
                        </div>

                        {/* ── Inbound Section ───────────────────────── */}
                        <div className="space-y-3 pt-2 border-t border-gray-100">
                            <div className="flex items-center gap-2">
                                <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center">2</span>
                                <span className="text-sm font-bold text-gray-700">Return — {destination} → {origin}</span>
                            </div>

                            <DateCarousel
                                label={`${destination} - ${origin}`}
                                baseDate={inboundBase}
                                selectedDate={inboundDate}
                                onSelect={setInboundDate}
                                carouselStart={inCarouselStart}
                                onCarouselShift={(d) => setInCarouselStart((p) => p + d)}
                                dayPrices={inDayPrices}
                                optionCount={visibleIn.length}
                                getPrice={getPrice}
                            />

                            <div className="space-y-3">
                                <FlightListStatus result={inboundResult} count={visibleIn.length} />
                                {visibleIn.map((flight, idx) => (
                                    <FlightCard
                                        key={flight.id} flight={flight} idx={idx} isOut={false}
                                        isSelected={selectedInbound === flight.id}
                                        onSelect={setSelectedInbound}
                                        getRbd={getInRbd} setRbd={setInRbd}
                                        displayDate={inboundDate}
                                    />
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* ── Right: Sidebar ──────────────────────────── */}
                    <div className="col-span-12 lg:col-span-3 flex flex-col gap-3">

                        {/* Back */}
                        <button onClick={onBack} className="w-full flex items-center justify-center gap-2 py-2.5 border border-gray-300 rounded-lg text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-colors bg-white">
                            <ArrowLeft size={15} /> Back to Search
                        </button>

                        {/* Continue */}
                        <button
                            onClick={handleContinue}
                            disabled={!bothSelected}
                            className={`w-full py-3 rounded-lg text-sm font-bold shadow transition-colors flex items-center justify-center gap-2 ${bothSelected ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}
                        >
                            Continue to Customer Details
                        </button>

                        {/* Selection status */}
                        {(!selectedOutbound || !selectedInbound) && (
                            <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5 text-[11px] text-amber-700 font-medium">
                                {!selectedOutbound && !selectedInbound ? 'Please select an outbound and return flight.' :
                                    !selectedOutbound ? 'Please select an outbound flight.' :
                                    'Please select a return flight.'}
                            </div>
                        )}

                        {/* Fare Conditions */}
                        <div className="bg-white border border-gray-200 rounded-xl p-4">
                            <button type="button" onClick={() => setShowFareConditions((p) => !p)} className="w-full flex items-center justify-between">
                                <span className="text-sm font-bold text-gray-800">Fare Conditions</span>
                                <ChevronDown size={15} className={`text-gray-400 transition-transform ${showFareConditions ? '' : '-rotate-90'}`} />
                            </button>
                            {showFareConditions && (
                                <ul className="mt-3 space-y-2">
                                    {activeRuleLines.map((line, i) => {
                                        const isNo = isRestrictiveRuleLine(line);
                                        return (
                                            <li key={i} className="flex items-start gap-2 text-xs text-gray-700">
                                                {isNo ? <X size={13} className="text-red-500 mt-0.5 shrink-0" /> : <Check size={13} className="text-emerald-500 mt-0.5 shrink-0" />}
                                                {line}
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </div>

                        {/* Price Breakdown */}
                        {(outFare || inFare) && (
                            <div className="overflow-hidden rounded-xl border border-gray-200 shadow-sm">
                                <div className="px-4 py-2.5 bg-gradient-to-r from-blue-700 to-blue-600">
                                    <div className="text-sm font-bold text-white uppercase tracking-wide">Price Breakdown</div>
                                </div>
                                <div className="bg-white p-4">
                                <div className="space-y-2 text-xs">
                                    {outFare && (
                                        <div>
                                            <div className="text-[10px] font-bold text-gray-400 uppercase mb-1">Outbound</div>
                                            {passengerCounts.adults > 0 && (
                                                <div className="flex justify-between text-gray-600">
                                                    <span>Adult ({passengerCounts.adults}) × {outFare.currency} {getPrice(outFare.pricing.adult, outFare.currency)}</span>
                                                    <span className="font-semibold">{outFare.currency} {getPrice(passengerCounts.adults * outFare.pricing.adult, outFare.currency)}</span>
                                                </div>
                                            )}
                                            {!outFare.available && <div className="text-gray-400">No fare</div>}
                                        </div>
                                    )}
                                    {inFare && (
                                        <div>
                                            <div className="text-[10px] font-bold text-gray-400 uppercase mb-1 mt-2">Return</div>
                                            {passengerCounts.adults > 0 && (
                                                <div className="flex justify-between text-gray-600">
                                                    <span>Adult ({passengerCounts.adults}) × {inFare.currency} {getPrice(inFare.pricing.adult, inFare.currency)}</span>
                                                    <span className="font-semibold">{inFare.currency} {getPrice(passengerCounts.adults * inFare.pricing.adult, inFare.currency)}</span>
                                                </div>
                                            )}
                                            {!inFare.available && <div className="text-gray-400">No fare</div>}
                                        </div>
                                    )}
                                    {quoteReady && (
                                        <div className="flex justify-between text-gray-600 border-t border-gray-100 pt-2">
                                            <span>Round-trip base fare</span>
                                            <span className="font-semibold">{fareCurrency} {getPrice(combinedBase, fareCurrency)}</span>
                                        </div>
                                    )}
                                    <div className={`flex justify-between text-gray-600 ${quoteReady ? '' : 'border-t border-gray-100 pt-2'}`}>
                                        <span>Taxes &amp; Fees</span>
                                        <span className="font-semibold">{fareCurrency} {getPrice(combinedTaxes, fareCurrency)}</span>
                                    </div>
                                    {baggageTotal > 0 && (
                                        <div className="flex justify-between text-gray-600">
                                            <span>Extra Baggage</span>
                                            <span className="font-semibold">{currencyCode} {getPrice(baggageTotal, currencyCode)}</span>
                                        </div>
                                    )}
                                </div>
                                <div className="flex justify-between mt-3 pt-3 border-t border-gray-200">
                                    <span className="text-sm font-bold text-gray-900">{bothSelected && !quoteReady ? 'Estimated Total' : 'Total'}</span>
                                    <span className="text-base font-bold text-blue-600">{fareCurrency} {getPrice(combinedTotal, fareCurrency)}</span>
                                </div>
                                {quoteReady && (
                                    <div className="mt-1 flex flex-col gap-1">
                                        <div className="text-[10px] text-gray-500">Round trip priced as one itinerary</div>
                                        <IndicativeFareBadge show={quoteIndicative} unavailable={itineraryQuote.pricingUnavailable} note={typeof itineraryQuote.warnings?.[0] === 'string' ? itineraryQuote.warnings[0] : itineraryQuote.warnings?.[0]?.message} />
                                        {itineraryQuote.fareBasis && <div className="text-[10px] text-gray-400">Fare basis {itineraryQuote.fareBasis}</div>}
                                    </div>
                                )}
                                {bothSelected && !quoteReady && (
                                    <div className="mt-1 text-[10px] text-gray-500">
                                        {quoteLoading ? 'Estimate (sum of one-way fares) — pricing the round trip as one itinerary…' : 'Estimate (sum of one-way fares) — round-trip quote unavailable.'}
                                    </div>
                                )}
                                {!quoteReady && oneWayFallback && (
                                    <div className="mt-1">
                                        <IndicativeFareBadge show unavailable={!!(outFare?.pricingUnavailable || inFare?.pricingUnavailable)} note={outFare?.note || inFare?.note} />
                                    </div>
                                )}
                                <div className="mt-3 rounded-lg bg-amber-50 border border-amber-200 p-2.5 flex items-start gap-2">
                                    <AlertTriangle size={13} className="text-amber-500 mt-0.5 shrink-0" />
                                    <div className="text-[11px] text-amber-700">
                                        <span className="font-bold">Fare Rules Apply.</span>{' '}
                                        Selected fare is {activeRbdLabel.toLowerCase().includes('non') ? 'non-refundable.' : 'refundable with fee.'}
                                    </div>
                                </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
};

export default RoundTripFlightSelection;
