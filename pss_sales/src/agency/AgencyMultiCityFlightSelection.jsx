import React, { useEffect, useState } from 'react';
import Header from '../components/Header';
import Stepper from '../components/Stepper';
import { ArrowLeft, ChevronDown, Info } from 'lucide-react';
import { RBD_LABELS as rbdLabels, getFareRuleLines, getBaggageAllowanceKg, getBaggageAllowanceText } from '../utils/routePricing';
import { journeyFare, rbdOptionPrice, segmentRbdPrice, formatMoney, useItineraryQuote } from '../services/pricing';
import IndicativeFareBadge from '../components/IndicativeFareBadge';
import { getBaggageUpsellOptions } from '../utils/baggageOffers';
import RbdSelector from '../components/RbdSelector';
import BaggageUpgradeSelector from '../components/BaggageUpgradeSelector';
import { fetchInventoryFlights, isBookable, rbdCodesFor, defaultRbdFor, rbdLabelFor, inventorySegmentFields, airportName, airportLabel } from '../services/inventory';
import JourneyBadge from '../components/JourneyBadge';

const pad2 = (n) => String(n).padStart(2, '0');
const toIsoDate = (d) => (d instanceof Date && !Number.isNaN(d.getTime()) ? `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}` : '');
// A live segment's own date (live flights can arrive the next day), else the leg's selected day.
const segDate = (iso, fallback) => (iso ? new Date(`${iso}T00:00`) : fallback);

const AgencyMultiCityFlightSelection = ({ onBack, onContinue, searchData, onBookingClick, onSearchClick, onCashboxClick }) => {
    const currencyCode = searchData?.options?.currency || 'BDT';
    // Every amount comes from Pricing already in the fare's currency (journey.prices); nothing is converted here.
    const getPrice = (amount, ccy) => formatMoney(amount, ccy || currencyCode);

    const passengerCounts = searchData?.passengers || { adults: 1, children: 0, infants: 0 };
    const legs = searchData?.segments || searchData?.legs || [];
    const [selectedFlightIds, setSelectedFlightIds] = useState({});
    const [rbdSelections, setRbdSelections] = useState({});
    const [viewDetailsOpen, setViewDetailsOpen] = useState({});
    const [timeSlots, setTimeSlots] = useState({});
    const [baggageByLeg, setBaggageByLeg] = useState({});
    // Extra baggage in the selected currency, at Pricing's exchange rates.
    const getBaggagePrice = (kg) => (kg ? (getBaggageUpsellOptions(currencyCode).find((t) => t.kg === kg)?.price || 0) : 0);

    const [legDates, setLegDates] = useState(() => {
        return legs.reduce((acc, leg, idx) => {
            acc[idx] = new Date(leg.date || Date.now());
            return acc;
        }, {});
    });

    // We store separate boolean for showing conditions per leg
    const [showFareConditionsLeg, setShowFareConditionsLeg] = useState({});

    const setSelectedDateForLeg = (idx, d) => setLegDates(prev => ({ ...prev, [idx]: d }));

    const formatDetailDate = (value) => {
        const date = value instanceof Date ? value : new Date(value);
        return `${date.toLocaleDateString('en-GB', { day: '2-digit' })} ${date.toLocaleDateString('en-GB', { month: 'short' })}, ${date.toLocaleDateString('en-GB', { weekday: 'short' })}`;
    };

    // Live flights from the Inventory module, fetched per leg for its selected day (hooks can't loop,
    // so one effect for all legs). Each leg is { status: 'loaded', flights } or { status: 'error', error };
    // missing means still loading.
    const paxKey = `${passengerCounts.adults || 0}/${passengerCounts.children || 0}/${passengerCounts.infants || 0}-${currencyCode}`;
    const legKeys = `${legs.map((leg, idx) => `${leg.origin}-${leg.destination}-${toIsoDate(legDates[idx])}`).join('|')}#${paxKey}`;
    const [liveFlightsByLeg, setLiveFlightsByLeg] = useState({ key: null, map: {} });
    useEffect(() => {
        let cancelled = false;
        Promise.all(legs.map((leg, idx) => {
            const date = toIsoDate(legDates[idx]);
            if (!leg.origin || !leg.destination || !date) return Promise.resolve({ status: 'loaded', flights: [] });
            return fetchInventoryFlights(String(leg.origin).toUpperCase(), String(leg.destination).toUpperCase(), date, { passengers: passengerCounts, currency: currencyCode })
                // Ids are made leg-unique (rbdSelections is keyed by flight id); the real flight number stays in `flightNumber`.
                .then((flights) => ({ status: 'loaded', flights: flights.map((f) => ({ ...f, id: `${f.id}-${idx}`, flightNumber: f.flightNumber || f.id })) }))
                .catch((error) => {
                    console.warn('Inventory flights unavailable:', error.message);
                    return { status: 'error', error: error.message };
                });
        })).then((results) => {
            if (cancelled) return;
            setLiveFlightsByLeg({ key: legKeys, map: results.reduce((acc, r, idx) => ({ ...acc, [idx]: r }), {}) });
        });
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [legKeys]);
    const liveMap = liveFlightsByLeg.key === legKeys ? liveFlightsByLeg.map : {};
    const getLegStatus = (legIndex) => liveMap[legIndex] || { status: 'loading' };
    const getAllFlightsForLeg = (legIndex) => (getLegStatus(legIndex).flights || []).filter(isBookable);
    // The flight the agent selected on a leg, or null.
    const getSelectedFlight = (legIndex) => getAllFlightsForLeg(legIndex).find((f) => f.id === selectedFlightIds[`leg-${legIndex}`]) || null;

    const getVisibleFlights = (leg, legIndex) => {
        const rawFlights = getAllFlightsForLeg(legIndex);
        const selectedCabin = searchData?.options?.cabinClass || 'Any Cabin';
        const tSlot = timeSlots[legIndex] || 'all';
        const slotFiltered = tSlot === 'all' ? rawFlights : rawFlights.filter((f) => f.slot === tSlot);
        if (selectedCabin === 'Any Cabin') return slotFiltered;
        const cabinFiltered = slotFiltered.filter((f) => (f.cabin || 'Economy') === selectedCabin);
        return cabinFiltered.length ? cabinFiltered : slotFiltered;
    };


    const getLegRbd = (flightId, legIndex, defaultRbd) => {
        return rbdSelections[flightId]?.[legIndex] || defaultRbd;
    };

    const handleLegRbdSelect = (flightId, legIndex, rbd) => {
        setRbdSelections((prev) => ({
            ...prev,
            [flightId]: { ...(prev[flightId] || {}), [legIndex]: rbd },
        }));
    };

    // The journey's fare from Pricing for the RBD picked on each of its segments (journey price when all segments
    // share the RBD, else the sum of the segments' own prices). No client-side discount.
    const calculateFlightPricing = (flight) => {
        const legRbds = (flight.segments || []).map((seg, idx) => getLegRbd(flight.id, idx, defaultRbdFor(seg, null)));
        const fare = journeyFare(flight, legRbds, passengerCounts);
        return { ...fare, baseFare: fare.base, discount: 0, rbd: legRbds[0] };
    };

    // Per search leg, the selection in the shape the booking flow takes: one entry per leg with its flown segments
    // (live ones carry what the booking needs to sell the seats).
    const buildSelectedSegments = () => legs.map((leg, idx) => {
        const flight = getSelectedFlight(idx) || {};
        const flightId = flight.id;
        const segments = (flight.segments || []).map((seg, sIdx) => {
            const rbd = getLegRbd(flightId, sIdx, defaultRbdFor(seg, null));
            return {
                segmentIndex: idx, legIndex: sIdx, flightId, rbd,
                origin: seg.from, destination: seg.to, date: seg.departDate || toIsoDate(legDates[idx]),
                depart: seg.depart, arrive: seg.arrive,
                aircraft: seg.aircraft || flight.aircraft, flightNumber: seg.flightNo,
                ...inventorySegmentFields(seg, rbd),
            };
        });
        return {
            segmentIndex: idx, flightId, rbd: segments[0]?.rbd,
            origin: leg.origin, destination: leg.destination, date: toIsoDate(legDates[idx]),
            depart: flight.depart, arrive: flight.arrive, duration: flight.duration, aircraft: flight.aircraft,
            flightNumber: flight.flightNumber || flight.segments?.[0]?.flightNo || flightId,
            source: flight.source,
            segments,
        };
    });

    // The whole itinerary priced as ONE quote once every leg has a flight.
    const allLegsSelected = legs.length > 0 && legs.every((_, idx) => getSelectedFlight(idx));
    const selectedSegmentsForQuote = allLegsSelected ? buildSelectedSegments() : [];
    const quoteSegments = selectedSegmentsForQuote.flatMap((l) => l.segments).map((s) => ({
        origin: s.origin, destination: s.destination, departDate: s.departDate || s.date, depart: s.depart,
        flightNumber: s.flightNumber, inventoryFlightId: s.inventoryFlightId, rbd: s.rbd,
    }));
    const { quote: itineraryQuote, loading: quoteLoading } = useItineraryQuote(quoteSegments, passengerCounts, currencyCode, { enabled: allLegsSelected });
    const quoteAvailable = Boolean(itineraryQuote?.totals && itineraryQuote.totals.grand != null && !itineraryQuote.pricingUnavailable);

    // Build 7-day date strip
    const buildDateStrip = (centreDate) => {
        const start = new Date(centreDate.getTime() - 3 * 86400000);
        return Array.from({ length: 7 }, (_, i) => new Date(start.getTime() + i * 86400000));
    };

    const fareConditionItems = [
        'Changes allowed with fee',
        'Cancellation allowed with fee',
        'No refund if no show',
    ];

    // Sub-render function for the Flight List
    const renderLegSection = (leg, legIndex) => {
        const visibleFlights = getVisibleFlights(leg, legIndex);
        const legStatus = getLegStatus(legIndex);
        const selDate = legDates[legIndex] || new Date();
        const currentStrip = buildDateStrip(selDate);
        // Lowest Pricing fare among the visible flights (only known for the day that was searched).
        const visibleFares = visibleFlights.map((f) => calculateFlightPricing(f)).filter((f) => f.available);
        const lowestFare = visibleFares.length > 0 ? visibleFares.reduce((a, b) => (b.total < a.total ? b : a)) : null;

        const activeFlightId = selectedFlightIds[`leg-${legIndex}`];
        const tSlot = timeSlots[legIndex] || 'all';

        return (
            <div key={`section-${legIndex}`} className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden mb-6">
                <div className="flex items-center gap-3 px-4 py-2.5 bg-slate-50 border-b border-gray-200">
                    <div className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center text-xs font-bold text-white">
                        {legIndex + 1}
                    </div>
                    <div>
                        <span className="font-bold text-slate-800 text-sm">{airportLabel(leg.origin)} → {airportLabel(leg.destination)}</span>
                        <span className="ml-2 text-xs text-slate-500">{visibleFlights.length} Options</span>
                    </div>
                    <div className="ml-auto flex items-center gap-2">
                        <span className="text-xs text-slate-500">Time</span>
                        <select className="text-xs border border-gray-200 rounded px-2 py-0.5 bg-white" value={tSlot} onChange={e => setTimeSlots(p => ({ ...p, [legIndex]: e.target.value }))}>
                            <option value="all">All</option>
                            <option value="morning">Morning</option>
                            <option value="afternoon">Afternoon</option>
                            <option value="evening">Evening</option>
                        </select>
                    </div>
                </div>

                {/* 7-Day Date Strip */}
                <div className="flex bg-white border-b border-gray-200 select-none">
                    {currentStrip.map((date, i) => {
                        const isSelected = date.toDateString() === selDate.toDateString();
                        const dayPrice = isSelected && lowestFare ? lowestFare.total : 0;
                        return (
                            <div
                                key={i}
                                onClick={() => setSelectedDateForLeg(legIndex, date)}
                                className={`flex flex-col items-center justify-center py-2 px-1 flex-1 cursor-pointer transition-colors border-r border-gray-100 last:border-r-0
                                ${isSelected ? 'bg-blue-600 text-white' : 'hover:bg-blue-50 text-slate-600'}`}
                            >
                                <div className={`text-[11px] font-bold ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>
                                    {date.toLocaleDateString('en-GB', { weekday: 'short' }).toUpperCase()}
                                </div>
                                <div className="text-sm font-black my-0.5">{date.getDate()} {date.toLocaleDateString('en-GB', { month: 'short' })}</div>
                                {dayPrice > 0 && (
                                    <div className={`text-[10px] font-medium ${isSelected ? 'text-blue-200' : 'text-slate-400'}`}>
                                        {lowestFare.currency} {getPrice(dayPrice, lowestFare.currency)}{lowestFare.fallback ? '*' : ''}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>

                {/* Flights List */}
                <div className="p-4 bg-slate-50/50">
                    {legStatus.status === 'loading' ? (
                        <div className="py-8 text-center text-slate-400 text-sm">Loading flights…</div>
                    ) : legStatus.status === 'error' ? (
                        <div className="py-8 text-center text-slate-400 text-sm">Can't reach the Inventory module: {legStatus.error}</div>
                    ) : visibleFlights.length === 0 ? (
                        <div className="py-8 text-center text-slate-400 text-sm">No flights available for this date</div>
                    ) : (
                        <div className="space-y-2.5">
                            {visibleFlights.map((flight, idx) => {
                                const pricing = calculateFlightPricing(flight);
                                const isSelected = selectedFlightIds[`leg-${legIndex}`] === flight.id;
                                const isOpen = viewDetailsOpen[`segment-${legIndex}-${flight.id}`] ?? false;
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
                                                <div className="font-bold text-base text-slate-900 leading-tight">{leg.origin} → {leg.destination}</div>
                                                <div className="text-[11px] text-slate-500 mt-0.5">{flight.cabin || 'Economy'}</div>
                                                <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                                                    <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" /></svg>
                                                    {flight.aircraft}
                                                </div>
                                            </div>
                                            {/* Depart */}
                                            <div>
                                                <div className="text-2xl font-bold text-slate-900 leading-none">{flight.depart}</div>
                                                <div className="text-[11px] text-slate-500 mt-0.5">{selDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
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
                                                <div className="text-[11px] text-slate-500 mt-0.5">{selDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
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
                                                    onClick={() => {
                                                        setSelectedFlightIds(prev => ({
                                                            ...prev,
                                                            [`leg-${legIndex}`]: flight.id
                                                        }));
                                                    }}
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
                                                {flight.flightNumber} · {flight.aircraft}
                                            </div>
                                            <div className="text-[12px] font-bold text-blue-700">{pricing.available ? `Total: ${pricing.currency} ${getPrice(pricing.total, pricing.currency)}` : 'No fare'}</div>
                                            <button
                                                type="button"
                                                onClick={() => setViewDetailsOpen(prev => ({ ...prev, [`segment-${legIndex}-${flight.id}`]: !prev[`segment-${legIndex}-${flight.id}`] }))}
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
                                                        <span>Departure from {airportLabel(leg.origin)} <span className="font-normal text-slate-500">{airportName(leg.origin)}</span></span>
                                                        <span className="text-slate-500">{flight.segments[0]?.departureTerminal}</span>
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
                                                                        <span className="text-[11px] text-slate-500 font-semibold">{segment.leg || `Segment ${sIdx + 1}`}</span>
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
                                                                        <div className="text-[11px] text-slate-500">{segDate(segment.departDate, selDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                                                                    </div>
                                                                    <div>
                                                                        <div className="h-4"></div>
                                                                        <div className="text-sm font-semibold text-slate-800">{segment.arrive}</div>
                                                                        <div className="text-[11px] text-slate-500">{segDate(segment.arriveDate, selDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                                                                    </div>
                                                                </div>
                                                                <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-3">
                                                                    <RbdSelector
                                                                        options={rbdCodesFor(segment).map((rbd) => ({ code: rbd, label: rbdLabelFor(segment, rbd) || rbdLabels[rbd] || rbd, price: rbdOptionPrice(segment, rbd) == null ? '—' : getPrice(rbdOptionPrice(segment, rbd), pricing.currency) }))}
                                                                        value={getLegRbd(flight.id, sIdx, defaultRbdFor(segment, null))}
                                                                        onChange={(rbd) => handleLegRbdSelect(flight.id, sIdx, rbd)}
                                                                        currencyCode={pricing.currency || currencyCode}
                                                                    />
                                                                    <BaggageUpgradeSelector
                                                                        includedKg={getBaggageAllowanceKg(getLegRbd(flight.id, sIdx, defaultRbdFor(segment, null)), segmentRbdPrice(segment, getLegRbd(flight.id, sIdx, defaultRbdFor(segment, null))))}
                                                                        includedText={getBaggageAllowanceText(getLegRbd(flight.id, sIdx, defaultRbdFor(segment, null)), segmentRbdPrice(segment, getLegRbd(flight.id, sIdx, defaultRbdFor(segment, null))))}
                                                                        value={baggageByLeg[legIndex] || null}
                                                                        onChange={(kg) => setBaggageByLeg((p) => ({ ...p, [legIndex]: kg }))}
                                                                        currencyCode={currencyCode}
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>
                                                    ))}

                                                    {/* Arrival airport footer */}
                                                    <div className="flex items-center justify-between bg-slate-100 px-3 py-1.5 text-[12px] font-semibold text-slate-700">
                                                        <span>Destination at {airportLabel(leg.destination)} <span className="font-normal text-slate-500">{airportName(leg.destination)}</span></span>
                                                        <span className="text-slate-500">{flight.segments[flight.segments.length - 1]?.arrivalTerminal}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        );
    }

    // Sidebar rendering

    // Per-leg fares (Pricing) of the selected flights, and the totals: the itinerary quote when available, else the
    // sum of the legs (an estimate).
    const legFares = legs.map((_, idx) => {
        const flight = getSelectedFlight(idx);
        return flight ? calculateFlightPricing(flight) : null;
    });
    const baggageTotal = legs.reduce((sum, _, idx) => sum + getBaggagePrice(baggageByLeg[idx] || null), 0);
    const legsFareSum = legFares.reduce((sum, f) => sum + (f?.available ? f.total : 0), 0);
    const legsBaseSum = legFares.reduce((sum, f) => sum + (f?.available ? f.base : 0), 0);
    const legsTaxSum = legFares.reduce((sum, f) => sum + (f?.available ? f.taxes : 0), 0);
    const legsCurrency = legFares.find((f) => f?.available)?.currency || currencyCode;
    const legsFallback = legFares.some((f) => f?.available && f.fallback);
    const legsAllPriced = legFares.every((f) => f?.available);
    const totalsCurrency = quoteAvailable ? (itineraryQuote.currency || currencyCode) : legsCurrency;
    const grandTotal = quoteAvailable ? Number(itineraryQuote.totals.grand) + baggageTotal : legsFareSum + baggageTotal;
    const totalBaseFare = quoteAvailable ? Number(itineraryQuote.totals.base) || 0 : legsBaseSum;
    const totalTaxes = quoteAvailable ? (Number(itineraryQuote.totals.taxes) || 0) + (Number(itineraryQuote.totals.surcharges) || 0) : legsTaxSum;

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
                        <h1 className="text-2xl font-black text-white">Multi-City Selection</h1>
                        <p className="text-white/70 text-xs mt-1 max-w-lg">
                            Customize the itinerary by selecting flights for each leg of the customer's journey.
                        </p>

                        <div className="mt-6">
                            <Stepper currentStep={1} />
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-12 gap-6">
                    {/* ── Left: Flight sections ── */}
                    <div className="col-span-12 lg:col-span-9 space-y-5">
                        {legs.map((leg, index) => renderLegSection(leg, index))}
                    </div>

                    {/* ── Right: Sidebar ── */}
                    <div className="col-span-12 lg:col-span-3 flex flex-col gap-3">
                        {/* Back button */}
                        <button
                            onClick={onBack}
                            className="w-full py-2 border border-slate-300 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-50 flex items-center justify-center gap-2 transition-colors bg-white shadow-sm"
                        >
                            <ArrowLeft size={15} /> Back to Search
                        </button>

                        {/* Continue button — shown only when all are selected */}
                        {allLegsSelected && (
                            <button
                                onClick={() => {
                                    // Prepare data
                                    const processedLegs = legs.map((leg, idx) => {
                                        const flightId = getSelectedFlight(idx)?.id;
                                        const kg = baggageByLeg[idx] || null;
                                        const fare = legFares[idx];
                                        return {
                                            flightId, rbd: rbdSelections[flightId],
                                            selectedBaggage: kg ? { kg, price: getBaggagePrice(kg), currency: currencyCode } : null,
                                            fare: fare?.available ? { currency: fare.currency, pricing: fare.pricing, baseFare: fare.base, taxes: fare.taxes, total: fare.total, fallback: fare.fallback, fareBasis: fare.fareBasis } : null,
                                        };
                                    });
                                    // Same per-leg shape as MultiCityFlightSelection: one entry per search leg, with its flown segments.
                                    const selectedSegments = buildSelectedSegments();
                                    onContinue({
                                        processedLegs, selectedSegments, grandTotal, totalFare: grandTotal,
                                        currency: totalsCurrency, itineraryQuote: quoteAvailable ? itineraryQuote : null,
                                        baseFare: totalBaseFare, taxes: totalTaxes, discount: 0,
                                    });
                                }}
                                className="w-full py-2.5 rounded-lg font-bold text-sm text-white bg-blue-600 hover:bg-blue-700 flex items-center justify-center gap-2 transition-all shadow-md"
                            >
                                Continue to Customer Details
                                <ChevronDown size={15} className="rotate-[-90deg]" />
                            </button>
                        )}

                        {/* ── Per-Leg Breakdowns in Sidebar (Only show if a flight is selected for this leg) ── */}
                        {legs.map((leg, idx) => {
                            const selectedFlight = getSelectedFlight(idx);
                            if (!selectedFlight) return null; // Only show breakdown if selected
                            const flightId = selectedFlight.id;
                            const firstSeg = selectedFlight.segments?.[0];
                            // The agent's pick, else the flight's cheapest live RBD
                            const rbd = getLegRbd(flightId, 0, defaultRbdFor(firstSeg, null));
                            // This leg's fare from Pricing for the selected flight and RBD(s).
                            const legFare = legFares[idx];
                            const pricingData = legFare.pricing;
                            const fareCcy = legFare.currency || currencyCode;

                            const aFare = passengerCounts.adults * pricingData.adult;
                            const cFare = passengerCounts.children * pricingData.child;
                            const iFare = passengerCounts.infants * pricingData.infant;
                            const totalTax = legFare.taxes;
                            const discount = 0;
                            const legBaggageKg = baggageByLeg[idx] || null;
                            const legBaggagePrice = getBaggagePrice(legBaggageKg);
                            const legTotal = legFare.total;

                            // Condition display state
                            const isOpen = showFareConditionsLeg[idx] ?? true;
                            const toggleOpen = () => setShowFareConditionsLeg(p => ({ ...p, [idx]: !isOpen }));

                            const title = `Leg ${idx + 1}`;

                            return (
                                <div key={idx} className="space-y-3 pt-3 first:pt-0">
                                    <div className="flex items-center gap-2">
                                        <div className="w-1.5 h-4 bg-emerald-500 rounded"></div>
                                        <div className="font-bold text-slate-800 text-sm">{title}: {leg.origin}-{leg.destination}</div>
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
                                                {getFareRuleLines(rbd, segmentRbdPrice(firstSeg, rbd)).map(r => (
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
                                                {rbdLabelFor(firstSeg, rbd) || rbdLabels[rbd] || rbd}
                                            </div>
                                        </div>
                                        <div className="px-4 py-3 space-y-2 text-[12px]">
                                            {!legFare.available ? (
                                                <div className="text-slate-400 font-semibold">No fare for this class</div>
                                            ) : (<>
                                            {passengerCounts.adults > 0 && (
                                                <div className="flex items-center justify-between text-slate-600">
                                                    <span>Adult ({passengerCounts.adults}) × {fareCcy} {getPrice(pricingData.adult, fareCcy)}</span>
                                                    <span className="font-semibold">{fareCcy} {getPrice(aFare, fareCcy)}</span>
                                                </div>
                                            )}
                                            {passengerCounts.children > 0 && (
                                                <div className="flex items-center justify-between text-slate-600">
                                                    <span>Child ({passengerCounts.children}) × {fareCcy} {getPrice(pricingData.child, fareCcy)}</span>
                                                    <span className="font-semibold">{fareCcy} {getPrice(cFare, fareCcy)}</span>
                                                </div>
                                            )}
                                            {passengerCounts.infants > 0 && (
                                                <div className="flex items-center justify-between text-slate-600">
                                                    <span>Infant ({passengerCounts.infants}) × {fareCcy} {getPrice(pricingData.infant, fareCcy)}</span>
                                                    <span className="font-semibold">{fareCcy} {getPrice(iFare, fareCcy)}</span>
                                                </div>
                                            )}
                                            <div className="flex items-center justify-between text-slate-600 border-t border-slate-100 pt-1.5">
                                                <span>Taxes & Fees</span>
                                                <span className="font-semibold">{fareCcy} {getPrice(totalTax, fareCcy)}</span>
                                            </div>
                                            {discount > 0 && (
                                                <div className="flex items-center justify-between text-emerald-600">
                                                    <span>Discount</span>
                                                    <span className="font-semibold">-{fareCcy} {getPrice(discount, fareCcy)}</span>
                                                </div>
                                            )}
                                            {legBaggagePrice > 0 && (
                                                <div className="flex items-center justify-between text-slate-600">
                                                    <span>Extra Baggage ({legBaggageKg}kg)</span>
                                                    <span className="font-semibold">{currencyCode} {getPrice(legBaggagePrice, currencyCode)}</span>
                                                </div>
                                            )}
                                            <div className="flex items-center justify-between font-bold text-slate-900 border-t border-slate-200 pt-2 text-sm">
                                                <span>{title} Total</span>
                                                <span className="text-blue-700">{fareCcy === currencyCode || !legBaggagePrice
                                                    ? `${fareCcy} ${getPrice(legTotal + (fareCcy === currencyCode ? legBaggagePrice : 0), fareCcy)}`
                                                    : `${fareCcy} ${getPrice(legTotal, fareCcy)} + ${currencyCode} ${getPrice(legBaggagePrice, currencyCode)}`}</span>
                                            </div>
                                            {legFare.fallback && (
                                                <div><IndicativeFareBadge show unavailable={legFare.pricingUnavailable} note={legFare.note} compact /></div>
                                            )}
                                            </>)}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}

                        {/* Grand Total Footer */}
                        {allLegsSelected && (
                            <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-xl p-4 text-white shadow-md relative overflow-hidden mt-1">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-16 translate-x-8 blur-2xl"></div>
                                <div className="relative z-10 flex items-center justify-between">
                                    <div>
                                        <div className="text-blue-100 text-[11px] font-medium uppercase tracking-wider mb-0.5">Grand Total</div>
                                        <div className="text-xs text-blue-200">{legs.length} Legs Selected</div>
                                        <div className="text-[10px] text-blue-200 mt-0.5">
                                            {quoteAvailable ? 'Priced as one itinerary' : quoteLoading ? 'Pricing itinerary…' : 'Estimate (sum of legs)'}
                                            {baggageTotal > 0 ? ' · incl. extra baggage' : ''}
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        {quoteAvailable || legsAllPriced
                                            ? <div className="text-2xl font-bold">{totalsCurrency} {getPrice(grandTotal, totalsCurrency)}</div>
                                            : <div className="text-sm font-bold text-blue-100">No fare</div>}
                                        <IndicativeFareBadge
                                            show={quoteAvailable ? Boolean(itineraryQuote.indicative || itineraryQuote.fallback) : legsFallback}
                                            unavailable={quoteAvailable ? false : legFares.some((f) => f?.pricingUnavailable)}
                                            compact
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Fare Rules Apply notice */}
                        <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5 text-[11px] text-amber-800">
                            <div className="font-bold mb-0.5">⚠ Fare Rules Apply</div>
                            <div className="leading-relaxed">Selected fare is subject to airline conditions. Changes subject to {currencyCode} 50 per pax re-issue fee.</div>
                        </div>

                        {/* Prompt when not all selected */}
                        {!allLegsSelected && (
                            <div className="bg-blue-50 border border-blue-200 rounded-lg px-3 py-3 text-center text-[12px] text-blue-700 shadow-sm mt-3">
                                <div className="font-semibold mb-1 w-full text-center">Select Flights</div>
                                Please select a flight for all {legs.length} legs to continue.
                            </div>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
};

export default AgencyMultiCityFlightSelection;
