import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    Plane, RefreshCw, Search, X, Users, Ticket, Armchair, Lock, Ban, CheckCircle2, AlertTriangle,
    PlaneTakeoff, ChevronRight, BarChart3, CircleDollarSign, Timer,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { API_URL } from './services/apiBase';
import { airportCity, airportName, useInventoryAirports } from './services/inventory';

// Flights: every flight in Inventory with its seats (booked, ticketed, unticketed, available), sale status,
// check-in progress and what Sales sold on it. Summary first, then the list, then one flight in detail.

const RANGES = [
    { id: 'today', label: 'Today', days: 0 },
    { id: '7', label: 'Next 7 days', days: 6 },
    { id: '14', label: 'Next 14 days', days: 13 },
    { id: '30', label: 'Next 30 days', days: 29 },
];
const SALE_STATUS = {
    OPEN: { label: 'Open', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200', Icon: CheckCircle2 },
    SOLD_OUT: { label: 'Sold out', tone: 'bg-rose-50 text-rose-700 border-rose-200', Icon: Ban },
    SALES_CLOSED: { label: 'Sales closed', tone: 'bg-amber-50 text-amber-800 border-amber-200', Icon: Lock },
    CANCELLED: { label: 'Cancelled', tone: 'bg-slate-100 text-slate-600 border-slate-300', Icon: X },
    DEPARTED: { label: 'Departed', tone: 'bg-slate-50 text-slate-500 border-slate-200', Icon: PlaneTakeoff },
};
const PHASE = {
    UPCOMING: { label: 'Scheduled', tone: 'text-slate-500' },
    IN_AIR: { label: 'In the air', tone: 'text-sky-700' },
    ARRIVED: { label: 'Arrived', tone: 'text-slate-400' },
};
// Chart colours (validated categorical slots 1 and 2; available seats as a recessive neutral).
const C_TICKETED = '#2a78d6';
const C_UNTICKETED = '#eb6834';
const C_AVAILABLE = '#d9dbe0';

const pad = (n) => String(n).padStart(2, '0');
const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const dayLabel = (iso, long = false) => {
    const [y, m, d] = iso.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    return long ? `${DAYS[date.getDay()]}, ${pad(d)} ${MONTHS[m - 1]} ${y}` : `${DAYS[date.getDay()]} ${pad(d)} ${MONTHS[m - 1]}`;
};
const num = (v) => (Number(v) || 0).toLocaleString('en-US');
const money = (v, cur = 'BDT') => `${cur} ${(Number(v) || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
const timeLocal = (iso) => (iso ? new Date(iso).toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
const untilLabel = (iso) => {
    const ms = new Date(iso).getTime() - Date.now();
    if (ms <= 0) return null;
    const m = Math.round(ms / 60000);
    if (m < 60) return `in ${m}m`;
    if (m < 48 * 60) return `in ${Math.floor(m / 60)}h ${m % 60}m`;
    return `in ${Math.floor(m / 1440)}d`;
};

const fetchJson = async (url) => {
    const r = await fetch(url);
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body?.message || `HTTP ${r.status}`);
    return body;
};

// ── small pieces ─────────────────────────────────────────────────────────────
const StatusPill = ({ status }) => {
    const s = SALE_STATUS[status] || SALE_STATUS.OPEN;
    return (
        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${s.tone}`}>
            <s.Icon size={10} /> {s.label}
        </span>
    );
};

const Tile = ({ icon: Icon, label, value, sub, tone = 'text-slate-900' }) => (
    <div className="card p-4 min-w-0">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <Icon size={13} className="text-[#147a8c]" /> {label}
        </div>
        <div className={`mt-1.5 text-2xl font-black leading-tight ${tone}`}>{value}</div>
        {sub && <div className="mt-0.5 text-[11px] text-slate-500 leading-snug">{sub}</div>}
    </div>
);

// Seats of one flight as a bar: ticketed | booked, not ticketed | available.
const LoadBar = ({ f, wide = false }) => {
    const cap = Math.max(f.capacity, 1);
    const t = (100 * f.ticketed) / cap;
    const u = (100 * f.unticketed) / cap;
    return (
        <div className={wide ? 'w-full' : 'w-32'}>
            <div className="flex h-2 rounded-full overflow-hidden bg-slate-200 gap-px" title={`${f.ticketed} ticketed · ${f.unticketed} not ticketed · ${f.available} available of ${f.capacity}`}>
                <div style={{ width: `${t}%`, background: C_TICKETED }} />
                <div style={{ width: `${u}%`, background: C_UNTICKETED }} />
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-slate-500">
                <span className="font-bold text-slate-800">{f.loadFactorPct}%</span>
                <span>{num(f.booked)}/{num(f.capacity)}</span>
            </div>
        </div>
    );
};

const RouteCell = ({ f }) => (
    <div className="flex items-center gap-2 min-w-0">
        <div className="text-right">
            <div className="text-sm font-bold text-slate-900">{f.depart}</div>
            <div className="text-[11px] font-semibold text-slate-600">{f.origin}</div>
        </div>
        <div className="flex-1 min-w-[70px] flex flex-col items-center text-[10px] text-slate-400">
            <span>{f.duration}</span>
            <div className="w-full flex items-center gap-1">
                <span className="flex-1 border-t border-dashed border-slate-300" />
                <Plane size={10} />
                <span className="flex-1 border-t border-dashed border-slate-300" />
            </div>
            <span className={f.transits.length ? 'text-emerald-700 font-semibold' : ''}>
                {f.transits.length ? `Direct · transit ${f.transits.join(', ')}` : 'Direct'}
            </span>
        </div>
        <div>
            <div className="text-sm font-bold text-slate-900">{f.arrive}{f.arriveDate !== (f.departDate || f.date) && <sup className="text-[9px] text-amber-600 ml-0.5">+1</sup>}</div>
            <div className="text-[11px] font-semibold text-slate-600">{f.destination}</div>
        </div>
    </div>
);

// ── charts ───────────────────────────────────────────────────────────────────
const DayTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const d = payload[0].payload;
    return (
        <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
            <div className="font-bold text-slate-800 mb-1">{dayLabel(d.date, true)} · {d.flights} flights</div>
            <div className="flex justify-between gap-6"><span className="text-slate-500">Ticketed</span><span className="font-semibold">{num(d.ticketed)}</span></div>
            <div className="flex justify-between gap-6"><span className="text-slate-500">Booked, not ticketed</span><span className="font-semibold">{num(d.unticketed)}</span></div>
            <div className="flex justify-between gap-6"><span className="text-slate-500">Available</span><span className="font-semibold">{num(d.available)}</span></div>
            <div className="flex justify-between gap-6 border-t border-slate-100 mt-1 pt-1"><span className="text-slate-500">Load</span>
                <span className="font-semibold">{d.capacity ? Math.round((100 * d.booked) / d.capacity) : 0}%</span></div>
        </div>
    );
};

const SeatsByDay = ({ days }) => (
    <div className="card p-4">
        <div className="flex items-center gap-1.5 text-sm font-bold text-slate-800"><BarChart3 size={15} className="text-[#147a8c]" /> Seats by day</div>
        <div className="text-[11px] text-slate-500 mb-2">Every operating flight, per departure day</div>
        <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
                <BarChart data={days.map((d) => ({ ...d, label: dayLabel(d.date) }))} barCategoryGap="22%" margin={{ top: 4, right: 4, left: -12, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="#eef0f3" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748b' }} tickLine={false} axisLine={{ stroke: '#e2e8f0' }} interval="preserveStartEnd" />
                    <YAxis tick={{ fontSize: 10, fill: '#64748b' }} tickLine={false} axisLine={false} />
                    <Tooltip content={<DayTooltip />} cursor={{ fill: 'rgba(20,122,140,0.06)' }} />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, color: '#475569' }} />
                    <Bar dataKey="ticketed" name="Ticketed" stackId="s" fill={C_TICKETED} stroke="#fff" strokeWidth={1} />
                    <Bar dataKey="unticketed" name="Booked, not ticketed" stackId="s" fill={C_UNTICKETED} stroke="#fff" strokeWidth={1} />
                    <Bar dataKey="available" name="Available" stackId="s" fill={C_AVAILABLE} stroke="#fff" strokeWidth={1} radius={[4, 4, 0, 0]} />
                </BarChart>
            </ResponsiveContainer>
        </div>
    </div>
);

const RoutesByLoad = ({ routes }) => (
    <div className="card p-4">
        <div className="flex items-center gap-1.5 text-sm font-bold text-slate-800"><Plane size={15} className="text-[#147a8c]" /> Load factor by route</div>
        <div className="text-[11px] text-slate-500 mb-3">Seats booked of seats flown, highest first</div>
        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {routes.map((r) => (
                <div key={r.route} className="grid grid-cols-[72px_1fr_44px] items-center gap-2 text-xs" title={`${r.flights} flights · ${num(r.booked)} of ${num(r.capacity)} seats`}>
                    <span className="font-semibold text-slate-700">{r.route.replace('-', ' → ')}</span>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.min(r.loadFactorPct, 100)}%`, background: C_TICKETED }} /></div>
                    <span className="text-right font-bold text-slate-800">{r.loadFactorPct}%</span>
                </div>
            ))}
            {!routes.length && <div className="text-xs text-slate-400">No flights in this range.</div>}
        </div>
    </div>
);

// ── one flight ───────────────────────────────────────────────────────────────
const Section = ({ title, children, right }) => (
    <div className="rounded-xl border border-slate-200 bg-white">
        <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">{title}</span>{right}
        </div>
        <div className="p-4">{children}</div>
    </div>
);

const FlightDetail = ({ id, onClose, onViewPNR }) => {
    const [state, setState] = useState({ data: null, error: null, loading: true });
    const [q, setQ] = useState('');
    useEffect(() => {
        let cancelled = false;
        setState({ data: null, error: null, loading: true });
        fetchJson(`${API_URL}/flight-board/${encodeURIComponent(id)}`)
            .then((data) => { if (!cancelled) setState({ data, error: null, loading: false }); })
            .catch((error) => { if (!cancelled) setState({ data: null, error, loading: false }); });
        return () => { cancelled = true; };
    }, [id]);
    useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape') onClose(); };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [onClose]);

    const f = state.data;
    const manifest = useMemo(() => {
        const needle = q.trim().toLowerCase();
        const rows = (f?.manifest || []).flatMap((p) => p.passengers.map((x) => ({ ...x, locator: p.locator, cabin: p.cabinCode, rbd: p.rbd, bookedBy: p.bookedBy, createdAt: p.createdAt })));
        return needle ? rows.filter((r) => `${r.name} ${r.locator} ${r.ticketNumber || ''} ${r.bookedBy}`.toLowerCase().includes(needle)) : rows;
    }, [f, q]);

    return (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
            <div className="absolute inset-0 bg-slate-900/30" onClick={onClose} />
            <div className="relative h-full w-full max-w-4xl bg-slate-50 shadow-2xl overflow-y-auto">
                <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-5 py-3 flex items-center justify-between">
                    <div>
                        <div className="text-lg font-black text-slate-900">{f ? `${f.flightNumber} · ${f.route.join(' → ')}` : id}</div>
                        {f && <div className="text-xs text-slate-500">{dayLabel(f.departDate || f.date, true)}{f.departDate && f.departDate !== f.date ? ` (flight of ${dayLabel(f.date)})` : ''} · {f.aircraftType} ({f.aircraftRegistration})</div>}
                    </div>
                    <button onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Close (Esc)"><X size={18} /></button>
                </div>
                {state.loading && <div className="p-10 text-center text-sm text-slate-400">Loading flight from Inventory…</div>}
                {state.error && <div className="p-10 text-center text-sm text-rose-600">Can't load this flight: {state.error.message}</div>}
                {f && (
                    <div className="p-5 space-y-4">
                        <div className="flex flex-wrap items-center gap-2">
                            <StatusPill status={f.saleStatus} />
                            {f.locked && <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700"><Lock size={10} /> Locked</span>}
                            {f.modified && <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">Changed for this date</span>}
                            <span className={`text-xs font-semibold ${PHASE[f.phase].tone}`}>{PHASE[f.phase].label}{untilLabel(f.departUtc) ? ` · departs ${untilLabel(f.departUtc)}` : ''}</span>
                            {f.offer.template && <span className="text-xs text-slate-500">Offer template: <span className="font-semibold text-slate-700">{f.offer.template.name}</span></span>}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            <Tile icon={Armchair} label="Load" value={`${f.loadFactorPct}%`} sub={`${num(f.booked)} booked of ${num(f.capacity)}`} />
                            <Tile icon={Ticket} label="Ticketed" value={num(f.ticketed)} sub={`${num(f.unticketed)} not ticketed · ${num(f.voided)} voided`} />
                            <Tile icon={CheckCircle2} label="Available" value={num(f.available)} sub={f.navs || 'seats left to sell'} />
                            <Tile icon={CircleDollarSign} label="Sold in Sales" value={money(f.sales.revenue)} sub={`${f.sales.pnrs} PNRs · ${f.sales.passengers} passengers`} />
                        </div>
                        <LoadBar f={f} wide />

                        <Section title="Itinerary">
                            <div className="space-y-3">
                                {f.legs.map((leg, i) => (
                                    <div key={i} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                                        <div>
                                            <div className="text-xl font-black text-slate-900">{leg.depart}</div>
                                            <div className="text-xs font-semibold text-slate-700">{leg.origin} · {airportCity(leg.origin)}</div>
                                            <div className="text-[11px] text-slate-500">{airportName(leg.origin)}{leg.departureTerminal ? ` · Terminal ${leg.departureTerminal}` : ''} · {dayLabel(leg.departDate)}</div>
                                        </div>
                                        <div className="text-center text-[11px] text-slate-400"><PlaneTakeoff size={14} className="mx-auto" />{leg.duration}</div>
                                        <div className="text-right">
                                            <div className="text-xl font-black text-slate-900">{leg.arrive}</div>
                                            <div className="text-xs font-semibold text-slate-700">{airportCity(leg.destination)} · {leg.destination}</div>
                                            <div className="text-[11px] text-slate-500">{airportName(leg.destination)}{leg.arrivalTerminal ? ` · Terminal ${leg.arrivalTerminal}` : ''} · {dayLabel(leg.arriveDate)}</div>
                                        </div>
                                        {i < f.legs.length - 1 && (
                                            <div className="col-span-3 text-center text-[11px] font-semibold text-emerald-700 bg-emerald-50 rounded-full py-0.5">
                                                Transit at {leg.destination} · same aircraft
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </Section>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Section title="Check-in & boarding (local time)">
                                {f.windows ? (
                                    <dl className="grid grid-cols-2 gap-y-1.5 text-xs">
                                        <dt className="text-slate-500">Check-in opens</dt><dd className="font-semibold text-right">{timeLocal(f.windows.checkInOpens)}</dd>
                                        <dt className="text-slate-500">Check-in closes</dt><dd className="font-semibold text-right">{timeLocal(f.windows.checkInCloses)}</dd>
                                        <dt className="text-slate-500">Boarding starts</dt><dd className="font-semibold text-right">{timeLocal(f.windows.boardingStarts)}</dd>
                                        <dt className="text-slate-500">Boarding ends</dt><dd className="font-semibold text-right">{timeLocal(f.windows.boardingEnds)}</dd>
                                    </dl>
                                ) : <div className="text-xs text-slate-400">No DCS configuration for {f.origin}.</div>}
                                {f.dcs && (
                                    <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-4 gap-2 text-center text-xs">
                                        <div><div className="text-slate-500">DCS</div><div className="font-bold">{f.dcs.status}</div></div>
                                        <div><div className="text-slate-500">Gate</div><div className="font-bold">{f.dcs.gate || '—'}</div></div>
                                        <div><div className="text-slate-500">Checked in</div><div className="font-bold">{num(f.dcs.paxCheckedIn)}</div></div>
                                        <div><div className="text-slate-500">Boarded</div><div className="font-bold">{num(f.dcs.paxBoarded)}</div></div>
                                    </div>
                                )}
                            </Section>
                            <Section title="Seats by cabin">
                                <table className="w-full text-xs">
                                    <thead><tr className="text-slate-500 text-left"><th className="font-semibold pb-1">Cabin</th><th className="font-semibold text-right">Seats</th><th className="font-semibold text-right">Booked</th><th className="font-semibold text-right">Ticketed</th><th className="font-semibold text-right">Not tkt</th><th className="font-semibold text-right">Free</th></tr></thead>
                                    <tbody>
                                        {f.cabins.map((c) => (
                                            <tr key={c.cabinCode} className="border-t border-slate-100">
                                                <td className="py-1.5 font-bold">{c.cabinCode}</td><td className="text-right">{num(c.capacity)}</td><td className="text-right">{num(c.booked)}</td>
                                                <td className="text-right">{num(c.ticketed)}</td><td className="text-right">{num(c.unticketed)}</td><td className="text-right font-semibold">{num(c.available)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </Section>
                        </div>

                        <Section title={`Fare classes (RBD)${f.navs ? ` · ${f.navs}` : ''}`}>
                            {f.offer.rbds.length ? (
                                <table className="w-full text-xs">
                                    <thead><tr className="text-slate-500 text-left"><th className="font-semibold pb-1">RBD</th><th className="font-semibold">Name</th><th className="font-semibold">Cabin</th><th className="font-semibold">Group</th><th className="font-semibold text-right">Authorized</th><th className="font-semibold text-right">Booked</th><th className="font-semibold text-right">Held</th><th className="font-semibold text-right">Available</th><th className="font-semibold text-right">GDS</th></tr></thead>
                                    <tbody>
                                        {f.offer.rbds.map((r) => (
                                            <tr key={r.rbdCode} className={`border-t border-slate-100 ${r.closed ? 'text-slate-400' : ''}`}>
                                                <td className="py-1.5 font-mono font-bold">{r.rbdCode}</td><td>{r.label}</td><td>{r.cabinCode}</td><td>{r.groupName}</td>
                                                <td className="text-right">{num(r.authorized)}</td><td className="text-right">{num(r.booked)}</td><td className="text-right">{num(r.held)}</td>
                                                <td className="text-right font-semibold">{r.closed ? 'Closed' : num(r.available)}</td><td className="text-right">{r.broadcastToGds ? 'Yes' : '—'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            ) : <div className="text-xs text-slate-400">{f.offer.notes?.[0] || 'No offer template on this flight: it sells by cabin.'}</div>}
                        </Section>

                        <Section title={`Booked in Sales (${f.salesPnrs.length})`}>
                            {f.salesPnrs.length ? (
                                <table className="w-full text-xs">
                                    <thead><tr className="text-slate-500 text-left"><th className="font-semibold pb-1">PNR</th><th className="font-semibold">Status</th><th className="font-semibold">Passengers</th><th className="font-semibold">Booked</th><th className="font-semibold text-right">Amount</th><th /></tr></thead>
                                    <tbody>
                                        {f.salesPnrs.map((p) => (
                                            <tr key={p.id} className="border-t border-slate-100">
                                                <td className="py-1.5 font-mono font-bold">{p.pnr}</td><td>{p.status}</td><td className="max-w-[220px] truncate" title={p.passengers.join(', ')}>{p.passengers.join(', ')}</td>
                                                <td>{timeLocal(p.createdAt)}</td><td className="text-right font-semibold">{money(p.amount, p.currency)}</td>
                                                <td className="text-right"><button onClick={() => onViewPNR?.({ pnr: p.pnr })} className="text-[#147a8c] font-semibold hover:underline">Open</button></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            ) : <div className="text-xs text-slate-400">No Sales bookings on this flight yet.</div>}
                        </Section>

                        <Section
                            title={`Passenger list (${num(f.passengerTotals.passengers)} in ${num(f.passengerTotals.pnrs)} PNRs · ${num(f.passengerTotals.ticketed)} ticketed)`}
                            right={(
                                <div className="relative">
                                    <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, PNR, ticket" className="h-7 w-44 rounded border border-slate-200 pl-6 pr-2 text-xs" />
                                </div>
                            )}
                        >
                            {Object.keys(f.passengerTotals.byChannel).length > 0 && (
                                <div className="flex flex-wrap gap-1.5 mb-3">
                                    {Object.entries(f.passengerTotals.byChannel).map(([ch, n]) => (
                                        <span key={ch} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{ch}: {n} PNR{n === 1 ? '' : 's'}</span>
                                    ))}
                                </div>
                            )}
                            <div className="max-h-80 overflow-y-auto">
                                <table className="w-full text-xs">
                                    <thead className="sticky top-0 bg-white"><tr className="text-slate-500 text-left"><th className="font-semibold pb-1">Passenger</th><th className="font-semibold">Type</th><th className="font-semibold">PNR</th><th className="font-semibold">Cabin / RBD</th><th className="font-semibold">Ticket</th><th className="font-semibold">Channel</th></tr></thead>
                                    <tbody>
                                        {manifest.map((r, i) => (
                                            <tr key={`${r.locator}-${i}`} className="border-t border-slate-100">
                                                <td className="py-1.5 font-semibold text-slate-800">{r.name}</td><td>{r.type}</td><td className="font-mono">{r.locator}</td>
                                                <td>{r.cabin} / {r.rbd}</td><td className="font-mono">{r.ticketNumber || <span className="text-amber-700 font-sans font-semibold">Not ticketed</span>}</td><td>{r.bookedBy}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                {!manifest.length && <div className="py-3 text-center text-xs text-slate-400">{q ? `Nobody matches “${q}”.` : 'No passengers booked yet.'}</div>}
                            </div>
                        </Section>
                    </div>
                )}
            </div>
        </div>
    );
};

// ── page ─────────────────────────────────────────────────────────────────────
const FlightsBoard = ({ onViewPNR }) => {
    useInventoryAirports();
    const [range, setRange] = useState('7');
    const [state, setState] = useState({ data: null, error: null, loading: true });
    const [filters, setFilters] = useState({ text: '', origin: '', destination: '', status: 'ALL', pendingOnly: false });
    const [sort, setSort] = useState('departure');
    const [selected, setSelected] = useState(null);

    const load = useCallback(() => {
        const days = RANGES.find((r) => r.id === range).days;
        const today = new Date();
        setState((s) => ({ ...s, loading: true }));
        fetchJson(`${API_URL}/flight-board?from=${isoDay(today)}&to=${isoDay(addDays(today, days))}`)
            .then((data) => setState({ data, error: null, loading: false }))
            .catch((error) => setState((s) => ({ ...s, error, loading: false })));
    }, [range]);
    useEffect(() => { load(); }, [load]);
    useEffect(() => { const t = setInterval(load, 60000); return () => clearInterval(t); }, [load]);

    const data = state.data;
    const s = data?.summary;
    const flights = useMemo(() => {
        if (!data) return [];
        const t = filters.text.trim().toUpperCase();
        let rows = data.flights.filter((f) => (
            (!t || `${f.flightNumber} ${f.route.join(' ')} ${f.aircraftRegistration} ${f.aircraftType}`.toUpperCase().includes(t))
            && (!filters.origin || f.origin === filters.origin)
            && (!filters.destination || f.destination === filters.destination)
            && (filters.status === 'ALL' || (filters.status === 'LOCKED' ? f.locked : f.saleStatus === filters.status))
            && (!filters.pendingOnly || f.unticketed > 0)
        ));
        const key = {
            departure: (f) => f.departUtc,
            load: (f) => -f.loadFactorPct,
            available: (f) => f.available,
            unticketed: (f) => -f.unticketed,
        }[sort];
        rows = [...rows].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
        return rows;
    }, [data, filters, sort]);
    const byDate = useMemo(() => {
        if (sort !== 'departure') return [[null, flights]];
        const groups = new Map();
        // By local departure date: a next-day departure (Inventory's +1) sits under the day it leaves.
        flights.forEach((f) => { const day = f.departDate || f.date; if (!groups.has(day)) groups.set(day, []); groups.get(day).push(f); });
        return [...groups.entries()];
    }, [flights, sort]);
    const airportsIn = (key) => [...new Set((data?.flights || []).map((f) => f[key]))].sort();

    return (
        <main className="container pt-8 pb-16 relative z-10 space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900">Flights</h1>
                    <div className="text-sm text-slate-500">
                        Live from Inventory{data ? ` · ${dayLabel(data.from)} – ${dayLabel(data.to)} · updated ${new Date(data.generatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
                    </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex rounded-lg border border-slate-200 bg-white p-0.5">
                        {RANGES.map((r) => (
                            <button key={r.id} onClick={() => setRange(r.id)}
                                className={`px-3 py-1.5 rounded-md text-xs font-semibold ${range === r.id ? 'bg-[#147a8c] text-white' : 'text-slate-600 hover:bg-slate-50'}`}>
                                {r.label}
                            </button>
                        ))}
                    </div>
                    <button onClick={load} className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50">
                        <RefreshCw size={13} className={state.loading ? 'animate-spin' : ''} /> Refresh
                    </button>
                </div>
            </div>

            {state.error && !data && (
                <div className="card p-6 text-sm text-rose-700 flex items-center gap-2"><AlertTriangle size={16} /> Can't load flights from Inventory: {state.error.message}</div>
            )}
            {!data && !state.error && <div className="card p-10 text-center text-sm text-slate-400">Loading flights from Inventory…</div>}

            {s && (
                <>
                    <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
                        <Tile icon={Plane} label="Flights" value={num(s.operating)} sub={`${s.today} today · ${s.cancelled} cancelled`} />
                        <Tile icon={Armchair} label="Load factor" value={`${s.loadFactorPct}%`} sub={`${num(s.booked)} of ${num(s.capacity)} seats booked`} />
                        <Tile icon={Ticket} label="Ticketed" value={num(s.ticketed)} sub={`${num(s.unticketed)} not ticketed on ${s.pendingTicketingFlights} flights`} />
                        <Tile icon={CheckCircle2} label="Seats available" value={num(s.available)} sub={s.overbooked ? `${s.overbooked} overbooked flights` : 'across open flights'} />
                        <Tile icon={Timer} label="Next 24 hours" value={num(s.departingIn24h)} sub={`${s.inAir} in the air now`} />
                        <Tile icon={Lock} label="Not on sale" value={num((s.byStatus.SOLD_OUT || 0) + (s.byStatus.SALES_CLOSED || 0))}
                            sub={`${s.byStatus.SOLD_OUT || 0} sold out · ${s.byStatus.SALES_CLOSED || 0} closed · ${s.locked} locked`} />
                        <Tile icon={CircleDollarSign} label="Sold in Sales" value={money(s.sales.revenue)} sub={`${s.sales.pnrs} PNRs · ${s.sales.passengers} passengers`} />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                        <div className="lg:col-span-2"><SeatsByDay days={s.byDay} /></div>
                        <RoutesByLoad routes={s.routes} />
                    </div>

                    <div className="card overflow-hidden">
                        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center gap-2">
                            <div className="relative">
                                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input value={filters.text} onChange={(e) => setFilters((p) => ({ ...p, text: e.target.value }))} placeholder="Flight, airport, aircraft"
                                    className="h-8 w-52 rounded-lg border border-slate-200 pl-8 pr-2 text-xs bg-white" />
                            </div>
                            <select value={filters.origin} onChange={(e) => setFilters((p) => ({ ...p, origin: e.target.value }))} className="h-8 rounded-lg border border-slate-200 px-2 text-xs bg-white">
                                <option value="">From: any</option>{airportsIn('origin').map((c) => <option key={c} value={c}>{c} · {airportCity(c)}</option>)}
                            </select>
                            <select value={filters.destination} onChange={(e) => setFilters((p) => ({ ...p, destination: e.target.value }))} className="h-8 rounded-lg border border-slate-200 px-2 text-xs bg-white">
                                <option value="">To: any</option>{airportsIn('destination').map((c) => <option key={c} value={c}>{c} · {airportCity(c)}</option>)}
                            </select>
                            <div className="flex flex-wrap gap-1">
                                {[['ALL', 'All'], ['OPEN', 'Open'], ['SOLD_OUT', 'Sold out'], ['SALES_CLOSED', 'Sales closed'], ['LOCKED', 'Locked'], ['DEPARTED', 'Departed'], ['CANCELLED', 'Cancelled']].map(([v, l]) => (
                                    <button key={v} onClick={() => setFilters((p) => ({ ...p, status: v }))}
                                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${filters.status === v ? 'bg-[#147a8c] text-white border-[#147a8c]' : 'bg-white text-slate-600 border-slate-200'}`}>
                                        {l}{v !== 'ALL' && v !== 'LOCKED' && s.byStatus[v] ? ` ${s.byStatus[v]}` : ''}
                                    </button>
                                ))}
                            </div>
                            <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                                <input type="checkbox" checked={filters.pendingOnly} onChange={(e) => setFilters((p) => ({ ...p, pendingOnly: e.target.checked }))} /> Not ticketed only
                            </label>
                            <select value={sort} onChange={(e) => setSort(e.target.value)} className="ml-auto h-8 rounded-lg border border-slate-200 px-2 text-xs bg-white">
                                <option value="departure">Sort: departure</option><option value="load">Sort: highest load</option>
                                <option value="available">Sort: fewest seats left</option><option value="unticketed">Sort: most not ticketed</option>
                            </select>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead>
                                    <tr className="text-[10px] uppercase tracking-wide text-slate-500 border-b border-slate-200">
                                        <th className="px-4 py-2 font-semibold">Flight</th><th className="px-2 py-2 font-semibold">Route</th><th className="px-2 py-2 font-semibold">Aircraft</th>
                                        <th className="px-2 py-2 font-semibold">Load</th><th className="px-2 py-2 font-semibold text-right">Booked</th><th className="px-2 py-2 font-semibold text-right">Ticketed</th>
                                        <th className="px-2 py-2 font-semibold text-right">Not tkt</th><th className="px-2 py-2 font-semibold text-right">Free</th>
                                        <th className="px-2 py-2 font-semibold">Status</th><th className="px-2 py-2 font-semibold">Sales</th><th />
                                    </tr>
                                </thead>
                                <tbody>
                                    {byDate.map(([day, rows]) => (
                                        <React.Fragment key={day || 'all'}>
                                            {day && (
                                                <tr className="bg-slate-50/80"><td colSpan={11} className="px-4 py-1.5 text-[11px] font-bold text-slate-600">
                                                    {dayLabel(day, true)} <span className="font-normal text-slate-400">· {rows.length} flight{rows.length === 1 ? '' : 's'}</span>
                                                </td></tr>
                                            )}
                                            {rows.map((f) => (
                                                <tr key={f.id} onClick={() => setSelected(f.id)} className={`border-t border-slate-100 cursor-pointer hover:bg-[#147a8c]/5 ${f.status === 'cancelled' || f.phase === 'ARRIVED' ? 'opacity-60' : ''}`}>
                                                    <td className="px-4 py-2.5">
                                                        <div className="text-sm font-black text-slate-900">{f.flightNumber}</div>
                                                        <div className={`text-[10px] font-semibold ${PHASE[f.phase].tone}`}>
                                                            {f.dcs?.status ? f.dcs.status.replace('_', ' ') : PHASE[f.phase].label}{f.phase === 'UPCOMING' && untilLabel(f.departUtc) ? ` · ${untilLabel(f.departUtc)}` : ''}
                                                        </div>
                                                    </td>
                                                    <td className="px-2 py-2.5 min-w-[220px]"><RouteCell f={f} /></td>
                                                    <td className="px-2 py-2.5"><div className="text-xs font-semibold text-slate-700 max-w-[140px] truncate" title={f.aircraftType}>{f.aircraftType}</div><div className="text-[10px] text-slate-400">{f.aircraftRegistration}</div></td>
                                                    <td className="px-2 py-2.5"><LoadBar f={f} /></td>
                                                    <td className="px-2 py-2.5 text-right text-sm font-semibold">{num(f.booked)}</td>
                                                    <td className="px-2 py-2.5 text-right text-sm">{num(f.ticketed)}</td>
                                                    <td className={`px-2 py-2.5 text-right text-sm ${f.unticketed ? 'text-amber-700 font-semibold' : 'text-slate-400'}`}>{num(f.unticketed)}</td>
                                                    <td className={`px-2 py-2.5 text-right text-sm font-semibold ${f.available <= 0 ? 'text-rose-600' : ''}`}>{num(f.available)}</td>
                                                    <td className="px-2 py-2.5"><div className="flex flex-col items-start gap-1"><StatusPill status={f.saleStatus} />{f.locked && <span className="text-[10px] font-semibold text-slate-500 flex items-center gap-0.5"><Lock size={9} /> Locked</span>}</div></td>
                                                    <td className="px-2 py-2.5 text-xs">{f.sales.pnrs ? <><div className="font-semibold text-slate-800">{f.sales.pnrs} PNR · {f.sales.passengers} pax</div><div className="text-[10px] text-slate-500">{money(f.sales.revenue)}</div></> : <span className="text-slate-300">—</span>}</td>
                                                    <td className="pr-3"><ChevronRight size={16} className="text-slate-300" /></td>
                                                </tr>
                                            ))}
                                        </React.Fragment>
                                    ))}
                                </tbody>
                            </table>
                            {!flights.length && <div className="py-10 text-center text-sm text-slate-400">No flights match these filters.</div>}
                        </div>
                        <div className="px-4 py-2 border-t border-slate-100 text-[11px] text-slate-500 flex flex-wrap gap-4">
                            <span>{flights.length} of {data.flights.length} flights</span>
                            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: C_TICKETED }} /> Ticketed</span>
                            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: C_UNTICKETED }} /> Booked, not ticketed</span>
                            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-slate-200" /> Available</span>
                            <span className="flex items-center gap-1"><Users size={11} /> Click a flight for seats per fare class, passengers and check-in</span>
                        </div>
                    </div>
                </>
            )}

            {selected && <FlightDetail id={selected} onClose={() => setSelected(null)} onViewPNR={onViewPNR} />}
        </main>
    );
};

export default FlightsBoard;
