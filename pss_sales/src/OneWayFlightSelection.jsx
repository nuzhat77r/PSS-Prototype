import React, { useEffect, useMemo, useState } from 'react';
import Header from './components/Header';
import Stepper from './components/Stepper';
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, Check, X, AlertTriangle, Plane, Users } from 'lucide-react';
import { RBD_LABELS as rbdLabels, getFareRuleLines as getFareRules, getBaggageAllowanceKg, getBaggageAllowanceText, isRestrictiveRuleLine } from './utils/routePricing';
import { journeyFare, rbdOptionPrice, segmentRbdPrice, formatMoney, useFareCalendar, useItineraryQuote } from './services/pricing';
import TaxBreakdown from './components/TaxBreakdown';
import IndicativeFareBadge from './components/IndicativeFareBadge';
import { getBaggageUpsellOptions } from './utils/baggageOffers';
import RbdSelector from './components/RbdSelector';
import BaggageUpgradeSelector from './components/BaggageUpgradeSelector';
import { useInventoryFlights, rbdCodesFor, defaultRbdFor, rbdLabelFor, seatAvailabilityOf, inventorySegmentFields, airportName, airportLabel } from './services/inventory';
import JourneyBadge from './components/JourneyBadge';

// ─── Helpers ─────────────────────────────────────────────────────────────────
const fmt2 = (n) => String(n).padStart(2, '0');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const formatShortDate = (d) => `${WDAYS[d.getDay()]} ${fmt2(d.getDate())}/${fmt2(d.getMonth() + 1)}`;
const formatDateFull = (d) => `${WDAYS[d.getDay()]}, ${fmt2(d.getDate())} ${MONTHS[d.getMonth()]}, ${d.getFullYear()}`;
const addDays = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
const isoDate = (d) => `${d.getFullYear()}-${fmt2(d.getMonth() + 1)}-${fmt2(d.getDate())}`;
// "29 Sep, Tue" for a leg's own date (live flights can arrive the next day), else the selected day.
const legDateLabel = (iso, fallback) => {
    const d = iso ? new Date(`${iso}T00:00`) : fallback;
    return `${fmt2(d.getDate())} ${MONTHS[d.getMonth()]}, ${WDAYS[d.getDay()]}`;
};

// ─── Main Component ───────────────────────────────────────────────────────────
const OneWayFlightSelection = ({ onBack, onContinue, searchData, onBookingClick, onSearchClick, onCashboxClick }) => {
    const currencyCode = searchData?.options?.currency || 'BDT';
    // Every amount comes from Pricing already in the fare's currency (journey.prices); nothing is converted here.
    const getPrice = (amount, ccy) => formatMoney(amount, ccy || currencyCode);
    const showDetailsEnabled = Boolean(searchData?.options?.displayRealAvailability);

    const passengerCounts = searchData?.passengers || { adults: 1, children: 0, infants: 0 };
    const origin = searchData?.route?.origin || 'DAC';
    const destination = searchData?.route?.destination || 'CXB';

    const baseDate = new Date(searchData?.date || Date.now());
    const [selectedDate, setSelectedDate] = useState(baseDate);
    const [carouselStart, setCarouselStart] = useState(0); // index offset for carousel

    const [timeSlot, setTimeSlot] = useState('all');
    const [sortBy, setSortBy] = useState('none');
    const [selectedFlightId, setSelectedFlightId] = useState('');
    const [waitlistFlightId, setWaitlistFlightId] = useState('');
    const [rbdSelections, setRbdSelections] = useState({});
    const [baggageSelections, setBaggageSelections] = useState({});
    const [detailOpen, setDetailOpen] = useState({});
    const [showFareConditions, setShowFareConditions] = useState(true);
    const waitlistActivated = Boolean(searchData?.options?.activateWaitlist);

    // 7-day carousel: 3 before + selected + 3 after from baseDate
    const carouselDays = useMemo(() => {
        return Array.from({ length: 7 }, (_, i) => addDays(baseDate, i - 3 + carouselStart));
    }, [baseDate, carouselStart]);

    // Lowest fare per day for the passenger mix (Pricing, via the Sales API's fare calendar).
    const fareCalendar = useFareCalendar(origin, destination, isoDate(carouselDays[0]), 7, { passengers: passengerCounts, currency: currencyCode });
    const dayPrices = carouselDays.map((d) => fareCalendar[isoDate(d)] || null);

    // Live flights and seats from the Inventory module for the selected day, priced by Pricing for this
    // passenger mix and currency. Closed / sold-out journeys are kept so they can be waitlisted.
    const { flights, source: flightSource, error: flightError } = useInventoryFlights(origin, destination, isoDate(selectedDate), { includeClosed: true, passengers: passengerCounts, currency: currencyCode });
    const liveAvailability = useMemo(() => seatAvailabilityOf(flights), [flights]);

    // A flight is only sold out if ITS OWN pool is empty — sibling flights on the same
    // day are unaffected. The whole page only falls back to the waitlist screen once every
    // tracked flight for the day is full (see `allFlightsSoldOut` below).
    const getFlightAvailability = (flightId) => liveAvailability[flightId] || null;
    const isFlightSoldOut = (flightId) => {
        const avail = getFlightAvailability(flightId);
        return !!avail && avail.available <= 0;
    };

    const trackedFlightIds = useMemo(
        () => flights.map((f) => f.id).filter((id) => liveAvailability[id]),
        [flights, liveAvailability]
    );
    const allFlightsSoldOut = trackedFlightIds.length > 0 && trackedFlightIds.every((id) => isFlightSoldOut(id));

    // Default the waitlist target to the first tracked flight once every flight is full,
    // so the "Join the Waitlist" panel always has a concrete flight to show/submit — the
    // agent can still change it via the picker below instead of it silently being flight #1.
    useEffect(() => {
        if (allFlightsSoldOut && trackedFlightIds.length && !trackedFlightIds.includes(waitlistFlightId)) {
            setWaitlistFlightId(trackedFlightIds[0]);
        }
    }, [allFlightsSoldOut, trackedFlightIds, waitlistFlightId]);

    const visibleFlights = useMemo(() => {
        if (allFlightsSoldOut) return [];
        let result = timeSlot === 'all' ? flights : flights.filter((f) => f.slot === timeSlot);
        if (sortBy === 'departure') result = [...result].sort((a, b) => a.depart.localeCompare(b.depart));
        else if (sortBy === 'arrival') result = [...result].sort((a, b) => a.arrive.localeCompare(b.arrive));
        return result;
    }, [flights, timeSlot, sortBy, allFlightsSoldOut]);

    const lowestRbd = 'M9';
    const getLegRbd = (flightId, legIndex) => rbdSelections[flightId]?.[legIndex]
        || defaultRbdFor(flights.find((f) => f.id === flightId)?.segments?.[legIndex], lowestRbd);
    const handleLegRbdSelect = (flightId, legIndex, rbd) => {
        setRbdSelections((prev) => ({ ...prev, [flightId]: { ...(prev[flightId] || {}), [legIndex]: rbd } }));
    };

    // Optional extra-baggage tier, chosen independently per leg (each leg can carry its own upgrade).
    const getBaggageSelection = (flightId, legIndex) => baggageSelections[flightId]?.[legIndex] || null;
    const handleBaggageSelect = (flightId, legIndex, kg) => {
        setBaggageSelections((prev) => ({ ...prev, [flightId]: { ...(prev[flightId] || {}), [legIndex]: kg } }));
    };
    // In the fare currency, at Pricing's exchange rates.
    const getBaggageUpgradePrice = (flightId, legIndex) => {
        const kg = getBaggageSelection(flightId, legIndex);
        if (!kg) return 0;
        const tier = getBaggageUpsellOptions(currencyCode).find((t) => t.kg === kg);
        return tier?.price || 0;
    };
    const getFlightBaggageTotal = (flight) => flight.segments.reduce((sum, _, i) => sum + getBaggageUpgradePrice(flight.id, i), 0);

    const activeFlight = visibleFlights.find((f) => f.id === selectedFlightId) || null;
    const activeSegments = activeFlight?.segments || [];
    const activeLegRbds = activeSegments.map((_, i) => getLegRbd(activeFlight?.id, i));
    const activePrimaryRbd = activeLegRbds[0] || lowestRbd;

    // Per-flight price (shown on each card): Pricing's fare for the RBD chosen on each leg — the journey's own
    // price when every leg is in the same class (one itinerary, through fares), else each leg's price summed.
    const calcFlightTotal = (flight) => {
        const fare = journeyFare(flight, flight.segments.map((_, i) => getLegRbd(flight.id, i)), passengerCounts);
        const baggage = getFlightBaggageTotal(flight);
        return { ...fare, discount: 0, baggage, total: fare.total + baggage };
    };

    // Pricing's full quote for the selected flight and classes: the tax / surcharge lines of the price breakdown.
    const activeQuoteSegments = useMemo(() => (activeFlight?.segments || []).map((seg, i) => ({
        origin: seg.from, destination: seg.to, depart: seg.depart, arrive: seg.arrive, flightNumber: seg.flightNo,
        rbd: activeLegRbds[i] || lowestRbd, ...inventorySegmentFields(seg, activeLegRbds[i] || lowestRbd),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    })), [activeFlight, activeLegRbds.join('|')]);
    const { quote: activeQuote, loading: activeQuoteLoading } = useItineraryQuote(activeQuoteSegments, passengerCounts, currencyCode, { enabled: activeQuoteSegments.length > 0 });

    // Active flight breakdown for sidebar
    const activeFare = activeFlight ? calcFlightTotal(activeFlight) : null;
    const activeRbdLabel = rbdLabels[activePrimaryRbd] || activePrimaryRbd;
    // Fare conditions follow the class picked on the selected flight, or (before Select) on the first flight listed,
    // with refund / change / baggage from the fare filed in Pricing for that class.
    const conditionsFlight = activeFlight || visibleFlights[0] || null;
    const conditionsRbd = conditionsFlight ? getLegRbd(conditionsFlight.id, 0) : activePrimaryRbd;
    const activeRuleLines = getFareRules(conditionsRbd, segmentRbdPrice(conditionsFlight?.segments?.[0], conditionsRbd));

    const formattedSelectedDate = formatDateFull(selectedDate);

    const handleContinue = () => {
        const flight = activeFlight;
        if (!flight) return;
        const segs = flight.segments.map((seg, i) => ({
            segmentIndex: i, flightId: flight.id, rbd: activeLegRbds[i] || lowestRbd,
            origin: seg.from, destination: seg.to, depart: seg.depart, arrive: seg.arrive,
            duration: flight.duration, aircraft: seg.aircraft || flight.aircraft, flightNumber: seg.flightNo,
            ...inventorySegmentFields(seg, activeLegRbds[i] || lowestRbd),
        }));
        const selectedBaggageByLeg = flight.segments.map((_, i) => {
            const kg = getBaggageSelection(flight.id, i);
            return kg ? { legIndex: i, kg, price: getBaggageUpgradePrice(flight.id, i), currency: currencyCode } : null;
        });
        onContinue({
            selectedFlight: { ...flight, flightNumber: flight.id },
            selectedRbd: activePrimaryRbd,
            selectedSegments: segs,
            totalFare: activeFare?.total || 0,
            baseFare: activeFare?.base || 0,
            taxes: activeFare?.taxes || 0,
            discount: 0,
            currency: activeFare?.currency || currencyCode,
            fare: activeFare,
            selectedBaggage: selectedBaggageByLeg,
        });
    };

    // Sold out + "Activate Waitlist" was checked at search time — hand off the same shape
    // handleContinue() uses (so passenger details renders normally) plus a waitlist flag.
    // `flightId` is the specific flight being waitlisted (defaults to the first tracked
    // flight, since this is only reachable once every flight for the day is full anyway).
    const handleContinueWaitlist = (flightId) => {
        const flight = flights.find((f) => f.id === flightId);
        if (!flight) return;
        const rbd = lowestRbd;
        // A full flight has no seats to price; the PNR is priced by Pricing when the waitlist is promoted.
        const fare = journeyFare(flight, flight.segments.map(() => rbd), passengerCounts);
        const base = fare.base;
        const taxes = fare.taxes;
        const segs = flight.segments.map((seg, i) => ({
            segmentIndex: i, flightId: flight.id, rbd,
            origin: seg.from, destination: seg.to, depart: seg.depart, arrive: seg.arrive,
            duration: flight.duration, aircraft: seg.aircraft || flight.aircraft, flightNumber: seg.flightNo,
            ...inventorySegmentFields(seg, rbd),
        }));
        onContinue({
            selectedFlight: { ...flight, flightNumber: flight.id },
            selectedRbd: rbd,
            selectedSegments: segs,
            totalFare: base + taxes,
            baseFare: base,
            taxes,
            discount: 0,
            currency: fare.currency,
            fare,
            isWaitlist: true,
            waitlistMeta: {
                origin, destination,
                date: isoDate(selectedDate),
                flightNumber: flight.id,
            },
        });
    };

    // ─── Flight Card ──────────────────────────────────────────────────────────
    const FlightCard = ({ flight, idx }) => {
        const isSelected = selectedFlightId === flight.id;
        const isOpen = detailOpen[flight.id] ?? false;
        const fare = calcFlightTotal(flight);
        const availability = getFlightAvailability(flight.id);
        const soldOut = isFlightSoldOut(flight.id);

        return (
            <div className={`rounded-xl border overflow-hidden transition-all ${isSelected ? 'border-blue-500 ring-2 ring-blue-200' : 'border-gray-200 bg-white'}`}>
                {/* Option Badge */}
                <div className="px-4 pt-3 pb-0">
                    <span className="inline-block bg-blue-600 text-white text-[10px] font-bold px-2 py-0.5 rounded mb-2">Option {idx + 1}</span>
                </div>

                {/* Main Row */}
                <div className="px-4 pb-3 flex items-center gap-4">
                    {/* Route + Cabin */}
                    <div className="w-32 shrink-0">
                        <div className="font-bold text-base text-gray-900 flex items-center gap-1">
                            {origin} <span className="text-gray-400 text-sm">→</span> {destination}
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">{flight.cabin || 'Economy'}</div>
                    </div>

                    {/* Depart */}
                    <div className="text-center shrink-0">
                        <div className="text-2xl font-bold text-gray-900 leading-none">{flight.depart}</div>
                        <div className="text-[11px] text-gray-500 mt-0.5">{formatShortDate(selectedDate)}</div>
                    </div>

                    {/* Duration line */}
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

                    {/* Arrive */}
                    <div className="text-center shrink-0">
                        <div className="text-2xl font-bold text-gray-900 leading-none">{flight.arrive}</div>
                        <div className="text-[11px] text-gray-500 mt-0.5">{formatShortDate(selectedDate)}</div>
                    </div>

                    {/* Price + Select */}
                    <div className="flex items-center gap-3 ml-auto shrink-0">
                        {!soldOut && (
                            <div className="text-right">
                                <div className="text-[10px] text-gray-400 font-medium">From</div>
                                {fare.available
                                    ? <div className="text-lg font-bold text-gray-900">{fare.currency} {getPrice(fare.total, fare.currency)}</div>
                                    : <div className="text-sm font-bold text-gray-400">No fare</div>}
                                <IndicativeFareBadge show={fare.available && fare.fallback} unavailable={fare.pricingUnavailable} note={fare.note} compact />
                            </div>
                        )}
                        {soldOut ? (
                            waitlistActivated ? (
                                <button
                                    type="button"
                                    onClick={() => handleContinueWaitlist(flight.id)}
                                    className="px-4 py-2 rounded-lg text-sm font-bold bg-amber-600 text-white hover:bg-amber-700 transition-colors"
                                >
                                    Join Waitlist
                                </button>
                            ) : (
                                <span className="px-4 py-2 rounded-lg text-sm font-bold bg-rose-100 text-rose-600">Sold Out</span>
                            )
                        ) : (
                            <button
                                type="button"
                                onClick={() => setSelectedFlightId(flight.id)}
                                className={`px-5 py-2 rounded-lg text-sm font-bold transition-colors ${isSelected ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white hover:bg-blue-700'}`}
                            >
                                {isSelected ? 'Selected' : 'Select'}
                            </button>
                        )}
                    </div>
                </div>

                {/* Sub-row: aircraft + seats-left/sold-out + show/hide details */}
                <div className="px-4 py-1.5 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[11px] text-gray-500">
                        <Plane size={11} className="text-blue-500" />
                        <span>{flight.segments.map((s) => s.aircraft || flight.aircraft).filter((v, i, a) => a.indexOf(v) === i).join(' · ')}</span>
                        {flight.segments.length > 1 && (
                            <span className="text-gray-400">·</span>
                        )}
                        {flight.segments.map((s) => s.flightNo).join(' / ')}
                        {availability && (
                            <span className={`ml-2 font-semibold ${soldOut ? 'text-rose-500' : 'text-amber-600'}`}>
                                · {soldOut ? 'Sold out' : `${availability.available} of ${availability.capacity} seats left`}
                            </span>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={() => setDetailOpen((prev) => ({ ...prev, [flight.id]: !isOpen }))}
                        className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1"
                    >
                        {isOpen ? 'Hide Details' : 'Show Details'}
                        <ChevronDown size={12} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                </div>

                {/* Detail Panel */}
                {isOpen && (
                    <div className="border-t border-gray-100 bg-white">
                        {/* Departure header */}
                        <div className="flex items-center justify-between px-4 py-2 bg-gray-50 border-b border-gray-100">
                            <span className="text-xs font-semibold text-gray-700">
                                Departure from {airportLabel(origin)}{' '}
                                <span className="text-gray-400 font-normal">{airportName(origin)}</span>
                            </span>
                            {flight.segments[0]?.departureTerminal && <span className="text-xs text-gray-400">{flight.segments[0].departureTerminal}</span>}
                        </div>

                        <div className="px-3 py-2 space-y-2">
                            {flight.segments.map((seg, legIdx) => (
                                <React.Fragment key={`${flight.id}-${seg.flightNo}-${legIdx}`}>
                                    <div className="flex gap-2.5">
                                        {/* Timeline dot */}
                                        <div className="flex flex-col items-center pt-1 w-3 shrink-0">
                                            <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                                            {legIdx < flight.segments.length - 1 && <div className="w-px flex-1 bg-gray-200 mt-1 min-h-[16px]"></div>}
                                        </div>
                                        {/* Segment card */}
                                        <div className="flex-1 border border-gray-200 rounded-lg p-2.5 bg-white">
                                            <div className="grid grid-cols-[1fr_auto_auto] gap-3 items-start">
                                                {/* Flight info */}
                                                <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5">
                                                    <span className="text-[10px] text-gray-400">{seg.leg}</span>
                                                    <span className="text-gray-300">·</span>
                                                    <span className="text-xs font-bold text-blue-600">{seg.flightNo}</span>
                                                    <span className="text-gray-300">·</span>
                                                    <span className="text-sm font-bold text-gray-800">{seg.from}-{seg.to}</span>
                                                    <span className="text-gray-300">·</span>
                                                    <span className="text-[11px] text-gray-500">{seg.aircraft || flight.aircraft}</span>
                                                </div>
                                                {/* Times */}
                                                <div className="text-center">
                                                    <div className="text-xs font-bold text-gray-800">{seg.depart}</div>
                                                    <div className="text-[10px] text-gray-400">{legDateLabel(seg.departDate, selectedDate)}</div>
                                                </div>
                                                <div className="text-center">
                                                    <div className="text-xs font-bold text-gray-800">{seg.arrive}</div>
                                                    <div className="text-[10px] text-gray-400">{legDateLabel(seg.arriveDate, selectedDate)}</div>
                                                </div>
                                            </div>
                                            {/* RBD (left) + leg-wise baggage upgrade (right) */}
                                            <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-3">
                                                <RbdSelector
                                                    options={rbdCodesFor(seg)
                                                        .map((rbd) => ({ code: rbd, label: rbdLabelFor(seg, rbd) || rbdLabels[rbd] || rbd, price: rbdOptionPrice(seg, rbd) == null ? '—' : getPrice(rbdOptionPrice(seg, rbd), fare.currency) }))
                                                    }
                                                    value={getLegRbd(flight.id, legIdx)}
                                                    onChange={(rbd) => handleLegRbdSelect(flight.id, legIdx, rbd)}
                                                    currencyCode={fare.currency || currencyCode}
                                                />
                                                <BaggageUpgradeSelector
                                                    includedKg={getBaggageAllowanceKg(getLegRbd(flight.id, legIdx), segmentRbdPrice(seg, getLegRbd(flight.id, legIdx)))}
                                                    includedText={getBaggageAllowanceText(getLegRbd(flight.id, legIdx), segmentRbdPrice(seg, getLegRbd(flight.id, legIdx)))}
                                                    value={getBaggageSelection(flight.id, legIdx)}
                                                    onChange={(kg) => handleBaggageSelect(flight.id, legIdx, kg)}
                                                    currencyCode={currencyCode}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Stopover banner */}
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
                                Destination at {airportLabel(destination)}{' '}
                                <span className="text-gray-400 font-normal">{airportName(destination)}</span>
                            </span>
                            {flight.segments[flight.segments.length - 1]?.arrivalTerminal && <span className="text-xs text-gray-400">{flight.segments[flight.segments.length - 1].arrivalTerminal}</span>}
                        </div>

                        {/* Fare Summary — on-theme */}
                        <div className="mt-2 overflow-hidden rounded-xl border border-blue-100 shadow-sm">
                            <div className="flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-blue-700 to-blue-600">
                                <span className="text-xs font-bold text-white uppercase tracking-wide">Fare Summary</span>
                            </div>
                            <div className="divide-y divide-slate-100 bg-white">
                                {flight.segments.map((seg, legIdx) => {
                                    const selectedRbd = getLegRbd(flight.id, legIdx);
                                    // A journey priced as one itinerary (through fare) has no per-leg amount.
                                    const legFare = flight.segments.length > 1 && fare.throughFare ? null : journeyFare({ segments: [seg], prices: {} }, [selectedRbd], passengerCounts);
                                    const totalLegPrice = legFare?.available ? legFare.base : null;
                                    return (
                                        <div key={`${flight.id}-${legIdx}-summary`} className="flex items-center justify-between px-3 py-1.5 hover:bg-slate-50 transition-colors">
                                            <div className="flex-1 min-w-0 flex items-center gap-2">
                                                <span className="text-[9px] uppercase font-bold text-slate-400 tracking-widest">{seg.leg}</span>
                                                <span className="text-sm font-extrabold text-blue-700">{selectedRbd}</span>
                                                <span className="text-[11px] font-medium text-slate-500 truncate">{rbdLabels[selectedRbd] || selectedRbd}</span>
                                            </div>
                                            <div className="text-sm font-bold text-emerald-600 shrink-0">{totalLegPrice == null ? (legIdx === 0 ? 'Through fare' : '') : `${fare.currency} ${getPrice(totalLegPrice, fare.currency)}`}</div>
                                        </div>
                                    );
                                })}
                                {flight.segments.map((seg, legIdx) => {
                                    const kg = getBaggageSelection(flight.id, legIdx);
                                    const price = getBaggageUpgradePrice(flight.id, legIdx);
                                    if (!kg || price <= 0) return null;
                                    return (
                                        <div key={`${flight.id}-${legIdx}-baggage`} className="flex items-center justify-between px-3 py-1.5">
                                            <div className="text-[11px] font-medium text-slate-600">{seg.leg}: Extra Baggage ({kg}kg)</div>
                                            <div className="text-sm font-bold text-slate-700">{currencyCode} {getPrice(price, currencyCode)}</div>
                                        </div>
                                    );
                                })}
                                <div className="flex items-center justify-between px-3 py-2 bg-blue-50 border-t border-blue-100">
                                    <span className="text-sm font-bold text-slate-700">Total</span>
                                    <span className="text-base font-bold text-blue-700 flex items-center gap-2">
                                        <IndicativeFareBadge show={fare.available && fare.fallback} unavailable={fare.pricingUnavailable} note={fare.note} compact />
                                        {fare.currency} {getPrice(fare.total, fare.currency)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        );
    };

    // ─── Render ───────────────────────────────────────────────────────────────
    return (
        <div className="min-h-screen bg-fixed-sky theme-container relative overflow-hidden" style={{ fontFamily: '"Segoe UI", Inter, sans-serif' }}>
            <div className="theme-ambient"><span></span><span></span><span></span></div>
            <Header activeTab="booking" onBookingClick={onBookingClick} onSearchClick={onSearchClick} onCashboxClick={onCashboxClick} />

            <main className="container relative z-10 pb-28 pt-16">

                <div className="mb-8">
                    <Stepper currentStep={1} />
                </div>

                <div className="grid grid-cols-12 gap-5">
                    {/* ── Left: Flight List ─────────────────────────── */}
                    <div className="col-span-12 lg:col-span-9 space-y-4">

                        {/* Date Carousel Card */}
                        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
                            <div className="flex items-stretch">
                                {/* Route label */}
                                <div className="flex items-center gap-3 px-4 py-3 border-r border-gray-100 min-w-[140px]">
                                    <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 shrink-0">
                                        <Plane size={16} />
                                    </div>
                                    <div>
                                        <div className="font-bold text-sm text-gray-900">{origin} - {destination}</div>
                                        <div className="text-[11px] text-gray-500">{visibleFlights.length} Options</div>
                                    </div>
                                </div>

                                {/* Prev arrow */}
                                <button
                                    onClick={() => setCarouselStart((p) => p - 1)}
                                    className="px-2 flex items-center justify-center text-gray-400 hover:text-blue-600 hover:bg-gray-50 border-r border-gray-100 transition-colors"
                                >
                                    <ChevronLeft size={16} />
                                </button>

                                {/* Days */}
                                <div className="flex flex-1 overflow-hidden">
                                    {carouselDays.map((day, i) => {
                                        const isSel = day.toDateString() === selectedDate.toDateString();
                                        return (
                                            <button
                                                key={i}
                                                onClick={() => setSelectedDate(day)}
                                                className={`flex-1 flex flex-col items-center justify-center py-3 px-1 border-r border-gray-100 last:border-r-0 transition-colors text-center ${isSel ? 'bg-blue-600 text-white' : 'hover:bg-gray-50 text-gray-700'}`}
                                            >
                                                <div className={`text-[10px] font-medium uppercase ${isSel ? 'text-blue-100' : 'text-gray-400'}`}>
                                                    {WDAYS[day.getDay()]}
                                                </div>
                                                <div className={`text-sm font-bold ${isSel ? 'text-white' : 'text-gray-700'}`}>
                                                    {fmt2(day.getDate())}
                                                </div>
                                                <div className={`text-[10px] ${isSel ? 'text-blue-100' : 'text-gray-400'}`}>
                                                    {MONTHS[day.getMonth()]}
                                                </div>
                                                <div className={`text-[11px] font-bold mt-0.5 ${isSel ? 'text-white' : 'text-blue-600'}`} title={dayPrices[i]?.fallback ? 'Indicative fare' : undefined}>
                                                    {dayPrices[i]?.lowestFare != null ? `${dayPrices[i].currency} ${getPrice(dayPrices[i].lowestFare, dayPrices[i].currency)}${dayPrices[i].fallback ? '*' : ''}` : '—'}
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>

                                {/* Next arrow */}
                                <button
                                    onClick={() => setCarouselStart((p) => p + 1)}
                                    className="px-2 flex items-center justify-center text-gray-400 hover:text-blue-600 hover:bg-gray-50 border-l border-gray-100 transition-colors"
                                >
                                    <ChevronRight size={16} />
                                </button>
                            </div>

                            {/* Filters bar */}
                            <div className="flex items-center gap-4 px-4 py-2 border-t border-gray-100 bg-gray-50 text-xs">
                                <div className="flex items-center gap-2">
                                    <span className="text-gray-600 font-medium">Time</span>
                                    <select
                                        value={timeSlot}
                                        onChange={(e) => setTimeSlot(e.target.value)}
                                        className="border border-gray-200 rounded px-2 py-1 bg-white text-gray-700"
                                    >
                                        <option value="all">All</option>
                                        <option value="morning">Morning</option>
                                        <option value="afternoon">Afternoon</option>
                                        <option value="evening">Evening</option>
                                    </select>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="text-gray-600 font-medium">Sort By</span>
                                    <select
                                        value={sortBy}
                                        onChange={(e) => setSortBy(e.target.value)}
                                        className="border border-gray-200 rounded px-2 py-1 bg-white text-gray-700"
                                    >
                                        <option value="none">None</option>
                                        <option value="departure">Departure</option>
                                        <option value="arrival">Arrival</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        {/* Flight Cards */}
                        <div className="space-y-3">
                            {flightSource === 'loading' ? (
                                <div className="rounded-xl border border-gray-200 bg-gray-50 p-6 text-center">
                                    <div className="text-sm text-gray-500">Loading flights…</div>
                                </div>
                            ) : flightSource === 'error' ? (
                                <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center">
                                    <div className="text-sm text-rose-600">Can't reach the Inventory module: {flightError?.message}</div>
                                </div>
                            ) : flights.length === 0 ? (
                                <div className="rounded-xl border border-gray-200 bg-gray-50 p-6 text-center">
                                    <div className="text-sm text-gray-500">No flights on this day. Try another date.</div>
                                </div>
                            ) : allFlightsSoldOut ? (
                                <div className="rounded-xl border border-rose-200 bg-rose-50 p-6">
                                    <div className="text-center mb-4">
                                        <div className="text-base font-bold text-rose-700 mb-1">No Seats Available</div>
                                        <div className="text-sm text-rose-600">
                                            All flights on {origin} - {destination} for {formattedSelectedDate} are fully booked ({trackedFlightIds.join(', ')}).
                                        </div>
                                    </div>
                                    {waitlistActivated ? (
                                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-left max-w-md mx-auto">
                                            <div className="flex items-center gap-2 text-sm font-bold text-amber-800 mb-1">
                                                <Users size={15} /> Join the Waitlist
                                            </div>
                                            <div className="text-xs text-amber-700 mb-3">
                                                Every flight on this route/date is fully booked. Placing {passengerCounts.adults + passengerCounts.children + passengerCounts.infants} passenger(s) on the priority waitlist — if a seat is freed up (e.g. another passenger refunds), a PNR will be created automatically with a payment time limit for you to confirm.
                                            </div>
                                            <div className="mb-3">
                                                <div className="text-[10px] font-bold text-amber-800 uppercase tracking-wider mb-1.5">Waitlisting for flight</div>
                                                <div className="space-y-1.5">
                                                    {trackedFlightIds.map((id) => {
                                                        const f = flights.find((fl) => fl.id === id);
                                                        if (!f) return null;
                                                        return (
                                                            <label key={id} className="flex items-center gap-2 text-xs text-amber-900 bg-white border border-amber-200 rounded-lg px-3 py-2 cursor-pointer">
                                                                <input
                                                                    type="radio"
                                                                    name="waitlistFlight"
                                                                    checked={waitlistFlightId === id}
                                                                    onChange={() => setWaitlistFlightId(id)}
                                                                />
                                                                <span className="font-bold">{id}</span>
                                                                <span className="text-amber-600">{f.depart} - {f.arrive}</span>
                                                            </label>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleContinueWaitlist(waitlistFlightId)}
                                                className="w-full py-2.5 rounded-lg bg-amber-600 text-white text-sm font-bold hover:bg-amber-700 transition-colors"
                                            >
                                                Continue to Waitlist Details for {waitlistFlightId}
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="text-xs text-rose-500 text-center">
                                            Enable "Activate Waitlist" in the search options to join the priority waitlist for this flight.
                                        </div>
                                    )}
                                </div>
                            ) : visibleFlights.length === 0 ? (
                                <div className="rounded-xl border border-gray-200 bg-gray-50 p-6 text-center">
                                    <div className="text-sm text-gray-500">No flights match the selected filters.</div>
                                </div>
                            ) : (
                                <>
                                {visibleFlights.map((flight, idx) => (
                                    <FlightCard key={flight.id} flight={flight} idx={idx} />
                                ))}
                                </>
                            )}
                        </div>
                    </div>

                    {/* ── Right: Sidebar ────────────────────────────── */}
                    <div className="col-span-12 lg:col-span-3 flex flex-col gap-3">

                        {/* Back to Search */}
                        <button
                            onClick={onBack}
                            className="w-full flex items-center justify-center gap-2 py-2.5 border border-gray-300 rounded-lg text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-colors bg-white"
                        >
                            <ArrowLeft size={15} /> Back to Search
                        </button>

                        {/* Continue Button */}
                        <button
                            onClick={handleContinue}
                            disabled={!activeFlight}
                            className={`w-full py-3 rounded-lg text-sm font-bold shadow transition-colors flex items-center justify-center gap-2 ${activeFlight ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}
                        >
                            Continue to Customer Details
                        </button>

                        {/* Fare Conditions */}
                        <div className="bg-white border border-gray-200 rounded-xl p-4">
                            <button
                                type="button"
                                onClick={() => setShowFareConditions((p) => !p)}
                                className="w-full flex items-center justify-between"
                            >
                                <span className="text-sm font-bold text-gray-800">Fare Conditions</span>
                                <ChevronDown size={15} className={`text-gray-400 transition-transform ${showFareConditions ? '' : '-rotate-90'}`} />
                            </button>
                            {showFareConditions && (
                                <ul className="mt-3 space-y-2">
                                    {activeRuleLines.map((line, i) => {
                                        const isNo = isRestrictiveRuleLine(line);
                                        return (
                                            <li key={i} className="flex items-start gap-2 text-xs text-gray-700">
                                                {isNo
                                                    ? <X size={13} className="text-red-500 mt-0.5 shrink-0" />
                                                    : <Check size={13} className="text-emerald-500 mt-0.5 shrink-0" />}
                                                {line}
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </div>

                        {/* Price Breakdown */}
                        {activeFlight && activeFare && (
                            <div className="overflow-hidden rounded-xl border border-gray-200 shadow-sm">
                                <div className="px-4 py-2.5 bg-gradient-to-r from-blue-700 to-blue-600">
                                    <div className="text-sm font-bold text-white uppercase tracking-wide">Price Breakdown</div>
                                </div>
                                <div className="bg-white p-4">
                                <div className="space-y-2 text-xs">
                                    {passengerCounts.adults > 0 && (
                                        <div className="flex justify-between text-gray-600">
                                            <span>Adult ({passengerCounts.adults}) × {activeFare.currency} {getPrice(activeFare.pricing.adult, activeFare.currency)}</span>
                                            <span className="font-semibold">{activeFare.currency} {getPrice(passengerCounts.adults * activeFare.pricing.adult, activeFare.currency)}</span>
                                        </div>
                                    )}
                                    {passengerCounts.children > 0 && (
                                        <div className="flex justify-between text-gray-600">
                                            <span>Child ({passengerCounts.children}) × {activeFare.currency} {getPrice(activeFare.pricing.child, activeFare.currency)}</span>
                                            <span className="font-semibold">{activeFare.currency} {getPrice(passengerCounts.children * activeFare.pricing.child, activeFare.currency)}</span>
                                        </div>
                                    )}
                                    {passengerCounts.infants > 0 && (
                                        <div className="flex justify-between text-gray-600">
                                            <span>Infant ({passengerCounts.infants}) × {activeFare.currency} {getPrice(activeFare.pricing.infant, activeFare.currency)}</span>
                                            <span className="font-semibold">{activeFare.currency} {getPrice(passengerCounts.infants * activeFare.pricing.infant, activeFare.currency)}</span>
                                        </div>
                                    )}
                                    <TaxBreakdown quote={activeFare.fallback ? null : activeQuote} loading={activeQuoteLoading} total={activeFare.taxes} currency={activeFare.currency} />
                                    {activeFare.baggage > 0 && (
                                        <div className="flex justify-between text-gray-600">
                                            <span>Extra Baggage</span>
                                            <span className="font-semibold">{currencyCode} {getPrice(activeFare.baggage, currencyCode)}</span>
                                        </div>
                                    )}
                                    {activeFare.discount > 0 && (
                                        <div className="flex justify-between text-emerald-600">
                                            <span>Discount</span>
                                            <span className="font-semibold">- {activeFare.currency} {getPrice(activeFare.discount, activeFare.currency)}</span>
                                        </div>
                                    )}
                                </div>
                                <div className="flex justify-between mt-3 pt-3 border-t border-gray-200">
                                    <span className="text-sm font-bold text-gray-900">Total</span>
                                    <span className="text-base font-bold text-blue-600">{activeFare.currency} {getPrice(activeFare.total, activeFare.currency)}</span>
                                </div>
                                {activeFare.fallback && (
                                    <div className="mt-2 flex flex-col gap-1">
                                        <IndicativeFareBadge show unavailable={activeFare.pricingUnavailable} note={activeFare.note} />
                                        <div className="text-[10px] text-amber-700">{activeFare.note || 'Indicative fare: confirmed by Pricing when the booking is made.'}</div>
                                    </div>
                                )}
                                {activeFare.fareBasis && <div className="mt-1 text-[10px] text-gray-400">Fare basis {activeFare.fareBasis}</div>}

                                {/* Fare rules note */}
                                <div className="mt-3 rounded-lg bg-amber-50 border border-amber-200 p-2.5 flex items-start gap-2">
                                    <AlertTriangle size={13} className="text-amber-500 mt-0.5 shrink-0" />
                                    <div className="text-[11px] text-amber-700">
                                        <span className="font-bold">Fare Rules Apply.</span>{' '}
                                        Selected fare is {activeRbdLabel.toLowerCase().includes('non') ? 'non-refundable. Changes allowed with fee.' : 'refundable with fee.'}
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

export default OneWayFlightSelection;
