import React, { useEffect, useMemo, useState } from 'react';
import Header from '../components/Header';
import Stepper from '../components/Stepper';
import { ArrowLeft, ChevronDown, Info } from 'lucide-react';
import { RBD_LABELS as rbdLabels, getFareRuleLines, getBaggageAllowanceKg, getBaggageAllowanceText } from '../utils/routePricing';
import { journeyFare, rbdOptionPrice, segmentRbdPrice, formatMoney, useFareCalendar, useItineraryQuote } from '../services/pricing';
import IndicativeFareBadge from '../components/IndicativeFareBadge';
import { getBaggageUpsellOptions } from '../utils/baggageOffers';
import RbdSelector from '../components/RbdSelector';
import BaggageUpgradeSelector from '../components/BaggageUpgradeSelector';
import { useInventoryFlights, rbdCodesFor, defaultRbdFor, rbdLabelFor, inventorySegmentFields, airportName, airportLabel } from '../services/inventory';
import JourneyBadge from '../components/JourneyBadge';

const fmt2 = (n) => String(n).padStart(2, '0');
const isoDate = (d) => `${d.getFullYear()}-${fmt2(d.getMonth() + 1)}-${fmt2(d.getDate())}`;

const AgencyRoundTripFlightSelection = ({ onBack, onContinue, searchData, onBookingClick, onSearchClick, onCashboxClick }) => {
    const currencyCode = searchData?.options?.currency || 'BDT';
    const getPrice = (amount, ccy) => formatMoney(amount, ccy || currencyCode);

    const passengerCounts = searchData?.passengers || { adults: 1, children: 0, infants: 0 };
    const origin = searchData?.route?.origin || 'DAC';
    const destination = searchData?.route?.destination || 'CXB';
    const [selectedDateOutbound, setSelectedDateOutbound] = useState(new Date(searchData?.date || Date.now()));
    const [selectedDateReturn, setSelectedDateReturn] = useState(new Date((searchData?.returnDate) || new Date(Date.now() + 7 * 86400000)));
    const [timeSlotOutbound, setTimeSlotOutbound] = useState('all');
    const [timeSlotReturn, setTimeSlotReturn] = useState('all');
    const DEFAULT_RBD = 'M9';
    const [viewDetailsOutbound, setViewDetailsOutbound] = useState({});
    const [viewDetailsReturn, setViewDetailsReturn] = useState({});
    const [showBaseFare, setShowBaseFare] = useState(true);
    const [showTaxes, setShowTaxes] = useState(true);
    const [showFareConditionsOutbound, setShowFareConditionsOutbound] = useState(true);
    const [showFareConditionsReturn, setShowFareConditionsReturn] = useState(true);

    const formatDetailDate = (value) => {
        const date = value instanceof Date ? value : new Date(value);
        return `${date.toLocaleDateString('en-GB', { day: '2-digit' })} ${date.toLocaleDateString('en-GB', { month: 'short' })}, ${date.toLocaleDateString('en-GB', { weekday: 'short' })}`;
    };

    const formattedOutboundDate = formatDetailDate(selectedDateOutbound);
    const formattedReturnDate = formatDetailDate(selectedDateReturn);
    const prevOutboundDate = new Date(selectedDateOutbound.getTime() - 86400000);
    const nextOutboundDate = new Date(selectedDateOutbound.getTime() + 86400000);
    const prevReturnDate = new Date(selectedDateReturn.getTime() - 86400000);
    const nextReturnDate = new Date(selectedDateReturn.getTime() + 86400000);

    // Live flights and seats from the Inventory module for each direction's selected day, each direction shopped
    // one-way and priced by Pricing for this passenger mix and currency.
    const outboundResult = useInventoryFlights(origin, destination, isoDate(selectedDateOutbound), { passengers: passengerCounts, currency: currencyCode });
    const returnResult = useInventoryFlights(destination, origin, isoDate(selectedDateReturn), { passengers: passengerCounts, currency: currencyCode });
    const outboundFlights = outboundResult.flights;
    const returnFlights = returnResult.flights;

    const [selectedFlightIdOutbound, setSelectedFlightIdOutbound] = useState('');
    const [selectedFlightIdReturn, setSelectedFlightIdReturn] = useState('');
    const [rbdSelections, setRbdSelections] = useState({});
    const [baggageOutbound, setBaggageOutbound] = useState(null);
    const [baggageReturn, setBaggageReturn] = useState(null);
    // Extra baggage in the selected currency, at Pricing's exchange rates.
    const getBaggagePrice = (kg) => (kg ? (getBaggageUpsellOptions(currencyCode).find((t) => t.kg === kg)?.price || 0) : 0);

    const visibleOutboundFlights = useMemo(() => {
        const selectedCabin = searchData?.options?.cabinClass || 'Any Cabin';
        const slotFiltered = timeSlotOutbound === 'all' ? outboundFlights : outboundFlights.filter((f) => f.slot === timeSlotOutbound);
        if (selectedCabin === 'Any Cabin') return slotFiltered;
        const cabinFiltered = slotFiltered.filter((f) => f.cabin === selectedCabin);
        return cabinFiltered.length ? cabinFiltered : slotFiltered;
    }, [outboundFlights, timeSlotOutbound, searchData?.options?.cabinClass]);

    const visibleReturnFlights = useMemo(() => {
        const selectedCabin = searchData?.options?.cabinClass || 'Any Cabin';
        const slotFiltered = timeSlotReturn === 'all' ? returnFlights : returnFlights.filter((f) => f.slot === timeSlotReturn);
        if (selectedCabin === 'Any Cabin') return slotFiltered;
        const cabinFiltered = slotFiltered.filter((f) => f.cabin === selectedCabin);
        return cabinFiltered.length ? cabinFiltered : slotFiltered;
    }, [returnFlights, timeSlotReturn, searchData?.options?.cabinClass]);

    // Default class on each leg: the cheapest by Pricing price (defaultRbdFor).
    const getLegRbd = (flight, legIndex = 0) => rbdSelections[flight.id]?.[legIndex]
        || defaultRbdFor(flight.segments?.[legIndex], DEFAULT_RBD);
    const handleLegRbdSelect = (flightId, legIndex, rbd) => {
        setRbdSelections((prev) => ({
            ...prev,
            [flightId]: { ...prev[flightId], [legIndex]: rbd },
        }));
    };

    // Pricing's fare for the RBD chosen on each leg: the journey's own price when every leg is in the same class
    // (one itinerary, through fares), else each leg's price summed. No client-side discount.
    // eslint-disable-next-line no-unused-vars
    const calculateFlightPricing = (flight, isOutbound = true, baggageKg = null) => {
        const rbd = getLegRbd(flight, 0);
        const fare = journeyFare(flight, (flight.segments || []).map((_, i) => getLegRbd(flight, i)), passengerCounts);
        const baggage = getBaggagePrice(baggageKg);
        return {
            rbd, baseFare: fare.base, taxes: fare.taxes, discount: 0, baggage, total: fare.total + baggage,
            currency: fare.currency, fallback: Boolean(fare.fallback), pricingUnavailable: Boolean(fare.pricingUnavailable),
            available: fare.available, note: fare.note, fareBasis: fare.fareBasis, pricing: fare.pricing,
        };
    };

    const outboundFlight = selectedFlightIdOutbound ? visibleOutboundFlights.find((f) => f.id === selectedFlightIdOutbound) : null;
    const returnFlight = selectedFlightIdReturn ? visibleReturnFlights.find((f) => f.id === selectedFlightIdReturn) : null;
    const outboundPricing = outboundFlight ? calculateFlightPricing(outboundFlight, true, baggageOutbound) : null;
    const returnPricing = returnFlight ? calculateFlightPricing(returnFlight, false, baggageReturn) : null;
    const oneWaySum = outboundPricing && returnPricing ? outboundPricing.total + returnPricing.total : 0;


    // Build 7-day date strip for a given centre date
    const buildDateStrip = (centreDate) => {
        const start = new Date(centreDate.getTime() - 3 * 86400000);
        return Array.from({ length: 7 }, (_, i) => new Date(start.getTime() + i * 86400000));
    };

    const outboundStrip = buildDateStrip(selectedDateOutbound);
    const returnStrip = buildDateStrip(selectedDateReturn);

    // Lowest fare per day for the passenger mix (Pricing, via the Sales API's fare calendar), each direction one-way.
    const outboundCalendar = useFareCalendar(origin, destination, isoDate(outboundStrip[0]), 7, { passengers: passengerCounts, currency: currencyCode });
    const returnCalendar = useFareCalendar(destination, origin, isoDate(returnStrip[0]), 7, { passengers: passengerCounts, currency: currencyCode });

    // Legs emitted on continue: each journey carries its own segments.
    const toSelectedSegments = (flight) => flight.segments
        .map((seg, i) => {
            const rbd = getLegRbd(flight, i);
            return {
                segmentIndex: i, flightId: flight.id, rbd,
                origin: seg.from, destination: seg.to, depart: seg.depart, arrive: seg.arrive,
                duration: flight.duration, aircraft: seg.aircraft || flight.aircraft, flightNumber: seg.flightNo,
                ...inventorySegmentFields(seg, rbd),
            };
        });

    // Derive sidebar data
    const activeRbdOutbound = outboundFlight ? getLegRbd(outboundFlight, 0) : DEFAULT_RBD;
    const activeRbdReturn = returnFlight ? getLegRbd(returnFlight, 0) : DEFAULT_RBD;

    // Both directions chosen: the round trip priced as ONE itinerary by Pricing (spec G25). Without a quote the
    // sidebar falls back to the sum of the two one-way prices, labelled as an estimate.
    const bothChosen = Boolean(outboundFlight && returnFlight);
    const itinerarySegments = bothChosen ? [...toSelectedSegments(outboundFlight), ...toSelectedSegments(returnFlight)] : [];
    const { quote: itineraryQuote, loading: quoteLoading } = useItineraryQuote(itinerarySegments, passengerCounts, currencyCode, { enabled: bothChosen });
    const hasQuote = Boolean(bothChosen && itineraryQuote && !itineraryQuote.pricingUnavailable && itineraryQuote.totals?.grand != null);
    const baggageBothLegs = (outboundPricing?.baggage || 0) + (returnPricing?.baggage || 0);
    const totalCurrency = hasQuote ? (itineraryQuote.currency || currencyCode) : (outboundPricing?.currency || returnPricing?.currency || currencyCode);
    const totalBothLegs = hasQuote ? (Number(itineraryQuote.totals.grand) || 0) + baggageBothLegs : oneWaySum;
    const totalBaseFare = hasQuote ? Number(itineraryQuote.totals.base) || 0 : (outboundPricing?.baseFare || 0) + (returnPricing?.baseFare || 0);
    const totalTaxes = hasQuote
        ? (Number(itineraryQuote.totals.taxes) || 0) + (Number(itineraryQuote.totals.surcharges) || 0)
        : (outboundPricing?.taxes || 0) + (returnPricing?.taxes || 0);
    const totalIndicative = hasQuote
        ? Boolean(itineraryQuote.indicative || itineraryQuote.fallback)
        : Boolean(outboundPricing?.fallback || returnPricing?.fallback);

    const fareConditionItems = [
        'Changes allowed with fee',
        'Cancellation allowed with fee',
        'No refund if no show',
    ];

    // Render a single flight section (outbound or return)
    const renderFlightSection = ({
        label, flightFrom, flightTo,
        dateStrip, selectedDate, setSelectedDate,
        timeSlot, setTimeSlot,
        flights, selectedFlightId, setSelectedFlightId,
        viewDetails, setViewDetails,
        calendar,
        isOutbound,
        result,
    }) => (
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
            {/* Section header with icon */}
            <div className="flex items-center gap-3 px-4 py-2.5 bg-slate-50 border-b border-gray-200">
                <div className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21 4 19 4c-1 0-2 .5-2.5 1L12 9 4 7.2l-1.5 1.5L9 12l-3 3H3l-1 1.5L6 18l1.5 3L9 20v-3l3-3 3.2 5.5 1.6-1.3z" /></svg>
                </div>
                <div>
                    <span className="font-bold text-slate-800 text-sm">{airportLabel(flightFrom)} → {airportLabel(flightTo)}</span>
                    <span className="ml-2 text-xs text-slate-500">{flights.length} Options</span>
                </div>
                <div className="ml-auto flex items-center gap-2">
                    <span className="text-xs text-slate-500">Time</span>
                    <select className="text-xs border border-gray-200 rounded px-2 py-0.5 bg-white" value={timeSlot} onChange={e => setTimeSlot(e.target.value)}>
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
                    const day = calendar[isoDate(d)] || null;
                    return (
                        <button
                            key={d.toISOString()}
                            onClick={() => setSelectedDate(d)}
                            className={`flex flex-col items-center py-2 px-1 text-center text-xs transition-all border-r last:border-r-0 border-gray-200 ${isSelected ? 'bg-blue-600 text-white' : 'hover:bg-blue-50 text-slate-600'}`}
                        >
                            <span className="font-medium">{dayName}</span>
                            <span className={`font-bold text-[11px] ${isSelected ? 'text-white' : 'text-slate-500'}`}>{dayNum}</span>
                            <span className={`font-semibold text-[10px] mt-0.5 ${isSelected ? 'text-blue-100' : 'text-blue-600'}`} title={day?.fallback ? 'Indicative fare' : undefined}>
                                {day?.lowestFare != null ? `${day.currency || currencyCode} ${getPrice(day.lowestFare, day.currency)}${day.fallback ? '*' : ''}` : '—'}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* Flight cards */}
            <div className="divide-y divide-gray-100">
                {result.source === 'loading' ? (
                    <div className="py-8 text-center text-slate-400 text-sm">Loading flights…</div>
                ) : result.source === 'error' ? (
                    <div className="py-8 text-center text-red-600 text-sm">Can&apos;t reach the Inventory module: {result.error?.message}</div>
                ) : flights.length > 0 ? flights.map((flight, idx) => {
                    const pricing = calculateFlightPricing(flight, isOutbound);
                    const isSelected = selectedFlightId === flight.id;
                    const isOpen = viewDetails[flight.id] ?? false;
                    const currentRbd = getLegRbd(flight, 0);
                    const firstSeg = flight.segments?.[0];
                    const lastSeg = flight.segments?.[flight.segments.length - 1];
                    const flightNos = (flight.segments || []).map((s) => s.flightNo).join(' / ');
                    const legDateLabel = (iso) => (iso ? new Date(`${iso}T00:00`) : selectedDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
                    return (
                        <div key={flight.id} className={`relative ${isSelected ? 'bg-emerald-50/40' : 'bg-white hover:bg-slate-50/40'} transition-colors`}>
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
                                    <div className="font-bold text-base text-slate-900 leading-tight">{flightFrom} → {flightTo}</div>
                                    <div className="text-[11px] text-slate-500 mt-0.5">{flight.cabin || 'Economy'}</div>
                                    <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                                        <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" /></svg>
                                        {flight.aircraft}
                                    </div>
                                </div>
                                {/* Depart */}
                                <div>
                                    <div className="text-2xl font-bold text-slate-900 leading-none">{flight.depart}</div>
                                    <div className="text-[11px] text-slate-500 mt-0.5">{selectedDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                                </div>
                                {/* Duration bar */}
                                <div className="flex flex-col items-center">
                                    <div className="text-[13px] font-semibold text-slate-600">? {flight.duration}</div>
                                    <div className="w-full flex items-center gap-1 mt-1">
                                        <div className="h-px flex-1 bg-slate-300 relative">
                                            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-blue-500"></div>
                                        </div>
                                    </div>
                                    <div className="text-[11px] text-slate-400 mt-0.5">
                                        <JourneyBadge flight={flight} />
                                    </div>
                                </div>
                                {/* Arrive */}
                                <div>
                                    <div className="text-2xl font-bold text-slate-900 leading-none">{flight.arrive}</div>
                                    <div className="text-[11px] text-slate-500 mt-0.5">{selectedDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                                </div>
                                {/* Price + Select */}
                                <div className="flex flex-col items-end gap-2">
                                    <div className="text-[10px] text-slate-400">From</div>
                                    <div className="text-lg font-bold text-slate-900 whitespace-nowrap">{pricing.available ? `${pricing.currency} ${getPrice(pricing.total, pricing.currency)}` : '—'}</div>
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
                                    {flightNos} · {flight.aircraft}
                                </div>
                                <div className="text-[12px] font-bold text-blue-700">Total: {pricing.available ? `${pricing.currency} ${getPrice(pricing.total, pricing.currency)}` : (pricing.note || 'No fare for this class')}</div>
                                <button
                                    type="button"
                                    onClick={() => setViewDetails(prev => ({ ...prev, [flight.id]: !prev[flight.id] }))}
                                    className="text-[11px] font-semibold text-blue-700 hover:text-blue-900 flex items-center gap-1"
                                >
                                    {isOpen ? 'Hide Details' : 'Show Details'}
                                    <ChevronDown size={12} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                                </button>
                            </div>

                            {/* Expanded segment details */}
                            {isOpen && (
                                <div className="px-4 pb-4 border-t border-slate-100">
                                    <div className="rounded-lg border border-slate-200 bg-white mt-3 overflow-hidden">
                                        {/* Departure airport header */}
                                        <div className="flex items-center justify-between bg-slate-100 px-3 py-1.5 text-[12px] font-semibold text-slate-700">
                                            <span>Departure from {airportLabel(flightFrom)} <span className="font-normal text-slate-500">{airportName(flightFrom)}</span></span>
                                            {firstSeg?.departureTerminal && <span className="text-slate-500">{firstSeg.departureTerminal}</span>}
                                        </div>

                                        {/* Segment row */}
                                        <div className="p-3 grid grid-cols-[16px_1fr] gap-2">
                                            <div className="pt-1 flex flex-col items-center">
                                                <div className="w-2.5 h-2.5 rounded-full bg-sky-500"></div>
                                                <div className="w-px flex-1 bg-slate-300 mt-1"></div>
                                            </div>
                                            <div className="border border-slate-200 rounded-md p-2.5">
                                                <div className="grid grid-cols-[1fr_110px_110px_1fr] gap-2 items-start">
                                                    <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5">
                                                        <span className="text-[11px] text-slate-500 font-semibold">{label} 1</span>
                                                        <span className="text-slate-300">·</span>
                                                        <span className="text-[12px] font-bold text-blue-700">{flightNos}</span>
                                                        <span className="text-slate-300">·</span>
                                                        <span className="text-[14px] font-bold text-slate-800">{flightFrom}-{flightTo}</span>
                                                        <span className="text-slate-300">·</span>
                                                        <span className="text-[11px] text-slate-500">{flight.aircraft}</span>
                                                    </div>
                                                    <div>
                                                        <div className="h-4"></div>
                                                        <div className="text-sm font-semibold text-slate-800">{flight.depart}</div>
                                                        <div className="text-[11px] text-slate-500">{legDateLabel(firstSeg?.departDate)}</div>
                                                    </div>
                                                    <div>
                                                        <div className="h-4"></div>
                                                        <div className="text-sm font-semibold text-slate-800">{flight.arrive}</div>
                                                        <div className="text-[11px] text-slate-500">{legDateLabel(lastSeg?.arriveDate)}</div>
                                                    </div>
                                                </div>
                                                <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-3">
                                                    <RbdSelector
                                                        options={rbdCodesFor(firstSeg).map((rbd) => ({ code: rbd, label: rbdLabelFor(firstSeg, rbd) || rbdLabels[rbd] || rbd, price: rbdOptionPrice(firstSeg, rbd) == null ? '—' : getPrice(rbdOptionPrice(firstSeg, rbd), pricing.currency) }))}
                                                        value={currentRbd}
                                                        onChange={(rbd) => handleLegRbdSelect(flight.id, 0, rbd)}
                                                        currencyCode={currencyCode}
                                                    />
                                                    <BaggageUpgradeSelector
                                                        includedKg={getBaggageAllowanceKg(currentRbd, segmentRbdPrice(firstSeg, currentRbd))}
                                                        includedText={getBaggageAllowanceText(currentRbd, segmentRbdPrice(firstSeg, currentRbd))}
                                                        value={isOutbound ? baggageOutbound : baggageReturn}
                                                        onChange={isOutbound ? setBaggageOutbound : setBaggageReturn}
                                                        currencyCode={currencyCode}
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        {/* Arrival airport footer */}
                                        <div className="flex items-center justify-between bg-slate-100 px-3 py-1.5 text-[12px] font-semibold text-slate-700">
                                            <span>Destination at {airportLabel(flightTo)} <span className="font-normal text-slate-500">{airportName(flightTo)}</span></span>
                                            {lastSeg?.arrivalTerminal && <span className="text-slate-500">{lastSeg.arrivalTerminal}</span>}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    );
                }) : (
                    <div className="py-8 text-center text-slate-400 text-sm">No flights available for this date</div>
                )}
            </div>
        </div>
    );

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
                                    Agent Booking
                                </span>
                            </div>
                        </div>
                        <h1 className="text-2xl font-black text-white">Select Your Flights</h1>
                        <p className="text-white/70 text-xs mt-1 max-w-lg">
                            Select flights for your customer's round-trip journey.
                        </p>

                        <div className="mt-6">
                            <Stepper currentStep={1} />
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-12 gap-6">
                    {/* ── Left: Flight sections ── */}
                    <div className="col-span-12 lg:col-span-9 space-y-5">
                        {renderFlightSection({
                            label: 'Outbound',
                            flightFrom: origin,
                            flightTo: destination,
                            dateStrip: outboundStrip,
                            selectedDate: selectedDateOutbound,
                            setSelectedDate: setSelectedDateOutbound,
                            timeSlot: timeSlotOutbound,
                            setTimeSlot: setTimeSlotOutbound,
                            flights: visibleOutboundFlights,
                            selectedFlightId: selectedFlightIdOutbound,
                            setSelectedFlightId: setSelectedFlightIdOutbound,
                            viewDetails: viewDetailsOutbound,
                            setViewDetails: setViewDetailsOutbound,
                            calendar: outboundCalendar,
                            isOutbound: true,
                            result: outboundResult,
                        })}

                        {renderFlightSection({
                            label: 'Return',
                            flightFrom: destination,
                            flightTo: origin,
                            dateStrip: returnStrip,
                            selectedDate: selectedDateReturn,
                            setSelectedDate: setSelectedDateReturn,
                            timeSlot: timeSlotReturn,
                            setTimeSlot: setTimeSlotReturn,
                            flights: visibleReturnFlights,
                            selectedFlightId: selectedFlightIdReturn,
                            setSelectedFlightId: setSelectedFlightIdReturn,
                            viewDetails: viewDetailsReturn,
                            setViewDetails: setViewDetailsReturn,
                            calendar: returnCalendar,
                            isOutbound: false,
                            result: returnResult,
                        })}
                    </div>

                    {/* ── Right: Sidebar ── */}
                    <div className="col-span-12 lg:col-span-3 flex flex-col gap-3">
                        {/* Back button */}
                        <button
                            onClick={onBack}
                            className="w-full py-2 border border-slate-300 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-50 flex items-center justify-center gap-2 transition-colors"
                        >
                            <ArrowLeft size={15} /> Back to Search
                        </button>

                        {/* Continue button — shown only when both selected */}
                        {outboundFlight && returnFlight && (
                            <button
                                onClick={() => onContinue({
                                    selectedFlight: { ...outboundFlight, flightNumber: outboundFlight.flightNumber || outboundFlight.id },
                                    selectedFlightOutbound: outboundFlight,
                                    selectedFlightReturn: returnFlight,
                                    selectedSegments: toSelectedSegments(outboundFlight),
                                    selectedInboundSegments: toSelectedSegments(returnFlight),
                                    selectedRbd: outboundPricing?.rbd,
                                    selectedRbdOutbound: outboundPricing?.rbd,
                                    selectedRbdReturn: returnPricing?.rbd,
                                    outboundPricing,
                                    returnPricing,
                                    totalBothLegs,
                                    totalFare: totalBothLegs,
                                    baseFare: totalBaseFare,
                                    taxes: totalTaxes,
                                    discount: 0,
                                    currency: totalCurrency,
                                    itineraryQuote: hasQuote ? itineraryQuote : null,
                                    selectedBaggage: {
                                        outbound: baggageOutbound ? { kg: baggageOutbound, price: outboundPricing?.baggage || 0, currency: currencyCode } : null,
                                        inbound: baggageReturn ? { kg: baggageReturn, price: returnPricing?.baggage || 0, currency: currencyCode } : null,
                                    },
                                })}
                                className="w-full py-2.5 rounded-lg font-bold text-sm text-white bg-blue-600 hover:bg-blue-700 flex items-center justify-center gap-2 transition-all shadow-md"
                            >
                                Continue to Customer Details
                                <ChevronDown size={15} className="rotate-[-90deg]" />
                            </button>
                        )}

                        {/* ── Per-Leg Breakdowns ── */}
                        {[
                            { flight: outboundFlight, rbd: activeRbdOutbound, pricing: outboundPricing, title: 'Outbound', isOutbound: true },
                            { flight: returnFlight, rbd: activeRbdReturn, pricing: returnPricing, title: 'Return', isOutbound: false }
                        ].map(({ flight, rbd, pricing, title, isOutbound }) => {
                            if (!flight || !pricing) return null;
                            // Per-passenger amounts from Pricing (journeyFare), in the fare's own currency.
                            const pricingData = pricing.pricing || { adult: 0, child: 0, infant: 0, tax: 0, childTax: 0, infantTax: 0 };
                            const ccy = pricing.currency || currencyCode;
                            const aFare = passengerCounts.adults * pricingData.adult;
                            const cFare = passengerCounts.children * pricingData.child;
                            const iFare = passengerCounts.infants * pricingData.infant;
                            const totalTax = pricing.taxes;

                            // Condition display state
                            const isOpen = isOutbound ? showFareConditionsOutbound : showFareConditionsReturn;
                            const toggleOpen = isOutbound
                                ? () => setShowFareConditionsOutbound(p => !p)
                                : () => setShowFareConditionsReturn(p => !p);
                            const legBaggage = isOutbound ? baggageOutbound : baggageReturn;

                            return (
                                <div key={title} className="space-y-3 pt-3 first:pt-0">
                                    <div className="flex items-center gap-2">
                                        <div className="w-1.5 h-4 bg-blue-600 rounded"></div>
                                        <div className="font-bold text-slate-800 text-sm">{title} Flight</div>
                                    </div>

                                    {/* Fare Conditions */}
                                    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
                                        <button
                                            type="button"
                                            onClick={toggleOpen}
                                            className="w-full flex items-center justify-between px-4 py-2.5 text-sm font-bold text-slate-800 border-b border-slate-100 bg-slate-50 hover:bg-slate-100 transition-colors"
                                        >
                                            Fare Conditions
                                            <ChevronDown size={15} className={`text-slate-400 transition-transform ${isOpen ? 'rotate-0' : '-rotate-90'}`} />
                                        </button>
                                        {isOpen && (
                                            <div className="px-4 py-2.5 space-y-1.5">
                                                {fareConditionItems.map(item => (
                                                    <div key={item} className="flex items-start gap-2 text-[12px] text-slate-600">
                                                        <span className="text-emerald-500 font-bold mt-0.5">✓</span>
                                                        {item}
                                                    </div>
                                                ))}
                                                {getFareRuleLines(rbd, segmentRbdPrice(flight.segments?.[0], rbd)).map(r => (
                                                    <div key={r} className="flex items-start gap-2 text-[12px] text-slate-600">
                                                        <span className="text-emerald-500 font-bold mt-0.5">✓</span>
                                                        {r}
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {/* Fare Breakdown */}
                                    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
                                        <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 bg-slate-50">
                                            <div className="text-sm font-bold text-slate-800">Fare Breakdown</div>
                                            <div className="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                                                {rbdLabelFor(flight.segments?.[0], rbd) || rbdLabels[rbd] || rbd}
                                            </div>
                                        </div>
                                        <div className="px-4 py-3 space-y-2 text-[12px]">
                                            {passengerCounts.adults > 0 && (
                                                <div className="flex items-center justify-between text-slate-600">
                                                    <span>Adult ({passengerCounts.adults}) × {ccy} {getPrice(pricingData.adult, ccy)}</span>
                                                    <span className="font-semibold">{ccy} {getPrice(aFare, ccy)}</span>
                                                </div>
                                            )}
                                            {passengerCounts.children > 0 && (
                                                <div className="flex items-center justify-between text-slate-600">
                                                    <span>Child ({passengerCounts.children}) × {ccy} {getPrice(pricingData.child, ccy)}</span>
                                                    <span className="font-semibold">{ccy} {getPrice(cFare, ccy)}</span>
                                                </div>
                                            )}
                                            {passengerCounts.infants > 0 && (
                                                <div className="flex items-center justify-between text-slate-600">
                                                    <span>Infant ({passengerCounts.infants}) × {ccy} {getPrice(pricingData.infant, ccy)}</span>
                                                    <span className="font-semibold">{ccy} {getPrice(iFare, ccy)}</span>
                                                </div>
                                            )}
                                            <div className="flex items-center justify-between text-slate-600 border-t border-slate-100 pt-1.5">
                                                <span>Taxes & Fees</span>
                                                <span className="font-semibold">{ccy} {getPrice(totalTax, ccy)}</span>
                                            </div>
                                            {pricing.discount > 0 && (
                                                <div className="flex items-center justify-between text-emerald-600">
                                                    <span>Discount</span>
                                                    <span className="font-semibold">-{ccy} {getPrice(pricing.discount, ccy)}</span>
                                                </div>
                                            )}
                                            {pricing.baggage > 0 && (
                                                <div className="flex items-center justify-between text-slate-600">
                                                    <span>Extra Baggage ({legBaggage}kg)</span>
                                                    <span className="font-semibold">{currencyCode} {getPrice(pricing.baggage, currencyCode)}</span>
                                                </div>
                                            )}
                                            <div className="flex items-center justify-between font-bold text-slate-900 border-t border-slate-200 pt-2 text-sm">
                                                <span>{title} Total</span>
                                                <span className="text-blue-700">{ccy} {getPrice(pricing.total, ccy)}</span>
                                            </div>
                                            {pricing.fallback && (
                                                <IndicativeFareBadge show unavailable={pricing.pricingUnavailable} note={pricing.note} compact />
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}

                        {/* Grand Total Footer */}
                        {outboundFlight && returnFlight && (
                            <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-xl p-4 text-white shadow-md relative overflow-hidden mt-1">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-16 translate-x-8 blur-2xl"></div>
                                <div className="relative z-10 flex items-center justify-between">
                                    <div>
                                        <div className="text-blue-100 text-[11px] font-medium uppercase tracking-wider mb-0.5">Grand Total</div>
                                        <div className="text-xs text-blue-200">
                                            {hasQuote
                                                ? 'Round trip priced as one itinerary'
                                                : quoteLoading ? 'Pricing the round trip…' : 'Outbound + Return (estimate)'}
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-2xl font-bold">{totalCurrency} {getPrice(totalBothLegs, totalCurrency)}</div>
                                        {totalIndicative && (
                                            <IndicativeFareBadge show unavailable={hasQuote ? Boolean(itineraryQuote.pricingUnavailable) : Boolean(outboundPricing?.pricingUnavailable || returnPricing?.pricingUnavailable)} compact />
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Fare Rules Apply notice */}
                        <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5 text-[11px] text-amber-800">
                            <div className="font-bold mb-0.5">⚠ Fare Rules Apply</div>
                            <div className="leading-relaxed">Selected fare is subject to airline conditions. Changes subject to {currencyCode} 50 per pax re-issue fee.</div>
                        </div>

                        {/* Prompt when no flights selected */}
                        {!outboundFlight && !returnFlight && (
                            <div className="bg-blue-50 border border-blue-200 rounded-lg px-3 py-3 text-center text-[12px] text-blue-700">
                                <div className="font-semibold mb-1">Select Flights</div>
                                Please select both outbound and return flights to continue
                            </div>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
};

export default AgencyRoundTripFlightSelection;

