import React from 'react';
import { Plane, RefreshCw, X, Users, Clock, Luggage } from 'lucide-react';
import { airportName, airportCity, useInventoryAirports } from '../services/inventory';
import { RBD_LABELS, getBaggageAllowanceKg } from '../utils/routePricing';

// The itinerary of a PNR in the cart: one row per flight, with times, airports, terminals,
// duration, fare class, cabin and segment status. A rerouted segment that stands for several
// flights (`legs`) shows each of them.

const CABINS = { F: 'First', J: 'Business', C: 'Business', W: 'Premium Economy', Y: 'Economy' };
const STATUS = {
    HK: ['Confirmed', 'bg-emerald-50 text-emerald-700'], KK: ['Confirmed', 'bg-emerald-50 text-emerald-700'],
    RR: ['Reconfirmed', 'bg-emerald-50 text-emerald-700'], TK: ['Schedule change', 'bg-amber-100 text-amber-800'],
    HL: ['Waitlisted', 'bg-amber-100 text-amber-800'], HN: ['Requested', 'bg-amber-100 text-amber-800'],
    UN: ['Cancelled', 'bg-rose-100 text-rose-700'], UC: ['Cancelled', 'bg-rose-100 text-rose-700'],
    NO: ['Cancelled', 'bg-rose-100 text-rose-700'], XX: ['Cancelled', 'bg-rose-100 text-rose-700'], HX: ['Cancelled', 'bg-rose-100 text-rose-700'],
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const parseDay = (raw) => {
    if (!raw) return null;
    const iso = String(raw).match(/^(\d{4})-(\d{2})-(\d{2})/);
    const d = iso ? new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])) : new Date(raw);
    return Number.isNaN(d.getTime()) ? null : d;
};
export const formatDay = (raw) => {
    const d = parseDay(raw);
    return d ? `${DAYS[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : (raw || '');
};

// "13:00 - 13:50" (rerouted segments) or "13:00" + arrivalTime (live bookings).
const timesOf = (seg) => {
    const [dep, arr] = String(seg.time || '').split(/\s*-\s*/);
    return { depart: dep && dep !== 'TBD' ? dep : '--:--', arrive: seg.arrivalTime || arr || '--:--' };
};

// The flights to show for a PNR segment: its legs when it stands for a journey, else itself.
const flightsOf = (seg) => (Array.isArray(seg.legs) && seg.legs.length
    ? seg.legs.map((leg) => ({ ...leg, status: seg.status, passengerIndexes: seg.passengerIndexes }))
    : [seg]);

// City for an airport code, or '' while Inventory's airport list hasn't loaded (so a code isn't shown twice).
const cityOf = (code) => { const c = airportCity(code); return c && c !== code ? c : ''; };
const place = (code) => (cityOf(code) ? `${cityOf(code)} (${code})` : code);

const Terminal = ({ value }) => (value ? <div className="text-[10px] text-slate-400">Terminal {String(value).replace(/^T/i, '')}</div> : null);

const FlightRow = ({ flight }) => {
    const { depart, arrive } = timesOf(flight);
    // Stored as the NAVS code seen when booking ("K9": class K, 9+ seats then); the class is the letter.
    const rbd = String(flight.class || '').toUpperCase();
    const rbdLetter = /^[A-Z]/.test(rbd) ? rbd[0] : '';
    const rbdName = RBD_LABELS[rbd];
    const cabin = CABINS[flight.cabinCode] || (rbdName ? rbdName.split(' ')[0] : '');
    const [statusLabel, statusTone] = STATUS[String(flight.status || 'HK').toUpperCase()] || [flight.status, 'bg-slate-100 text-slate-600'];
    const baggage = rbdLetter ? getBaggageAllowanceKg(rbd) : null;
    const nextDay = flight.arrivalDate && flight.arrivalDate !== flight.date;
    return (
        <div className="grid grid-cols-12 gap-3 items-center">
            {/* Flight */}
            <div className="col-span-12 sm:col-span-3 flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 shrink-0 rounded-xl bg-[#147a8c]/10 flex items-center justify-center text-[#147a8c]"><Plane size={17} /></div>
                <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-800">{flight.flightNumber || '—'}</div>
                    <div className="text-[11px] text-slate-500 truncate" title={flight.aircraft}>{flight.aircraft || 'Aircraft not set'}</div>
                </div>
            </div>
            {/* Departure → arrival */}
            <div className="col-span-12 sm:col-span-6 flex items-center gap-3">
                <div className="text-left min-w-[76px]">
                    <div className="text-lg font-bold text-slate-900 leading-tight">{depart}</div>
                    <div className="text-xs font-semibold text-slate-700">{flight.origin} <span className="font-normal text-slate-500">{cityOf(flight.origin)}</span></div>
                    <Terminal value={flight.departureTerminal} />
                </div>
                <div className="flex-1 flex flex-col items-center text-[10px] text-slate-400">
                    <span className="flex items-center gap-1">{flight.duration ? <><Clock size={10} /> {flight.duration}</> : (flight.via?.length ? '' : 'Direct')}</span>
                    {flight.via?.length > 0 && (
                        <span className="text-amber-700 font-semibold" title="Same flight, no change of plane">
                            Direct · transit {flight.via.map((v) => `${v.airport}${v.groundTime ? ` (${v.groundTime})` : ''}`).join(', ')}
                        </span>
                    )}
                    <div className="w-full flex items-center gap-1 my-0.5">
                        <span className="w-1.5 h-1.5 rounded-full border border-slate-300" />
                        <span className="flex-1 border-t border-dashed border-slate-300" />
                        <Plane size={11} className="text-slate-400" />
                        <span className="flex-1 border-t border-dashed border-slate-300" />
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                    </div>
                    <span className="truncate max-w-full" title={`${airportName(flight.origin)} → ${airportName(flight.destination)}`}>{formatDay(flight.date)}</span>
                </div>
                <div className="text-right min-w-[76px]">
                    <div className="text-lg font-bold text-slate-900 leading-tight">
                        {arrive}{nextDay && <sup className="text-[9px] font-bold text-amber-600 ml-0.5">+1</sup>}
                    </div>
                    <div className="text-xs font-semibold text-slate-700"><span className="font-normal text-slate-500">{cityOf(flight.destination)}</span> {flight.destination}</div>
                    <Terminal value={flight.arrivalTerminal} />
                </div>
            </div>
            {/* Fare and status */}
            <div className="col-span-12 sm:col-span-3 flex sm:flex-col sm:items-end gap-1.5 flex-wrap">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${statusTone}`}>{statusLabel}</span>
                {rbdLetter && (
                    <span className="text-[11px] text-slate-600" title={`Fare class ${rbdLetter}${rbdName ? ` (${rbdName})` : ''}`}>
                        <span className="font-bold text-slate-800">Class {rbdLetter}</span>{cabin ? ` · ${cabin}` : ''}{rbdName ? ` · ${rbdName}` : ''}
                    </span>
                )}
                {baggage && <span className="text-[10px] text-slate-400 flex items-center gap-1"><Luggage size={10} /> {baggage} kg</span>}
            </div>
        </div>
    );
};

const TripDetails = ({ segments, passengers = [], onReshop, onRemove }) => {
    useInventoryAirports(); // re-render with city/airport names once Inventory's airport list is in
    if (!segments?.length) return null;
    const flights = segments.flatMap(flightsOf);
    const first = flights[0];
    const last = flights[flights.length - 1];
    const passengerNames = (indexes) => indexes.map((i) => {
        const p = passengers[i];
        return p ? `${p.firstName || ''} ${p.lastName || ''}`.trim() : `Passenger ${i + 1}`;
    }).join(', ');

    return (
        <div className="card overflow-hidden">
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
                <div>
                    <div className="font-bold text-sm text-slate-800">Trip details</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                        {place(first.origin)} → {place(last.destination)} · {formatDay(first.date)}
                    </div>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200">{flights.length} flight{flights.length === 1 ? '' : 's'}</span>
                    <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 flex items-center gap-1">
                        <Users size={11} /> {passengers.length} passenger{passengers.length === 1 ? '' : 's'}
                    </span>
                </div>
            </div>
            <div className="divide-y divide-slate-100">
                {segments.map((seg, idx) => {
                    const segFlights = flightsOf(seg);
                    return (
                        <div key={seg.id || idx} className="px-5 py-4">
                            <div className="flex items-center justify-between mb-3">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    Segment {idx + 1} · {seg.origin} → {seg.destination}
                                    {segFlights.length > 1 ? ` · Connecting via ${segFlights.slice(1).map((f) => f.origin).join(', ')}` : segFlights[0]?.via?.length ? ` · Direct, transit ${segFlights[0].via.map((v) => v.airport).join(', ')}` : ' · Direct'}
                                    {Array.isArray(seg.passengerIndexes) && <span className="normal-case tracking-normal font-medium"> · {passengerNames(seg.passengerIndexes)}</span>}
                                </span>
                                <div className="flex items-center gap-2">
                                    {onReshop && (
                                        <button
                                            onClick={() => onReshop(seg, idx)}
                                            className="flex items-center gap-1 text-xs font-semibold text-[#147a8c] border border-[#147a8c]/30 rounded-lg px-2.5 py-1 hover:bg-[#147a8c]/5"
                                        >
                                            <RefreshCw size={12} /> Reshop Flight
                                        </button>
                                    )}
                                    {onRemove && segments.length > 1 && (
                                        <button onClick={() => onRemove(seg, idx)} className="text-slate-400 hover:text-rose-600" title="Remove this flight"><X size={16} /></button>
                                    )}
                                </div>
                            </div>
                            <div className="space-y-4">
                                {segFlights.map((flight, i) => (
                                    <React.Fragment key={`${flight.flightNumber}-${i}`}>
                                        {i > 0 && (
                                            <div className="ml-12 text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-100 rounded-full px-2 py-0.5 w-fit">
                                                Change of plane at {flight.origin} · {airportName(flight.origin)}
                                            </div>
                                        )}
                                        <FlightRow flight={flight} />
                                    </React.Fragment>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default TripDetails;
