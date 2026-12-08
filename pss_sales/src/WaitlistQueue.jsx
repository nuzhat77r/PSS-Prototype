import React, { useEffect, useMemo, useState } from 'react';
import Header from './components/Header';
import { ArrowLeft, Users, Clock, RefreshCw, CheckCircle2, XCircle, ExternalLink, Zap } from 'lucide-react';
import {
    getWaitlistEntries,
    updateWaitlistEntry,
    getSeatAvailability,
    processWaitlistForFlight,
} from './utils/waitlist';

const STATUS_STYLES = {
    WAITLISTED: 'bg-amber-50 text-amber-700 border-amber-200',
    PNR_CREATED: 'bg-blue-50 text-blue-700 border-blue-200',
    CANCELLED: 'bg-slate-100 text-slate-500 border-slate-200',
};

const STATUS_LABEL = {
    WAITLISTED: 'Waiting',
    PNR_CREATED: 'PNR Created — Awaiting Payment',
    CANCELLED: 'Cancelled',
};

const passengerLabel = (entry) => {
    const list = entry.passengers || [];
    if (!list.length) return '-';
    const first = `${list[0].firstName || ''} ${list[0].lastName || ''}`.trim() || 'Passenger';
    return list.length > 1 ? `${first} + ${list.length - 1} more` : first;
};

const WaitlistQueue = ({ onBookingClick, onSearchClick, onCashboxClick, onViewPNR }) => {
    const [entries, setEntries] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [availabilityByFlight, setAvailabilityByFlight] = useState({});
    const [processingKey, setProcessingKey] = useState(null);
    const [priorityDrafts, setPriorityDrafts] = useState({});

    const loadEntries = async () => {
        setIsLoading(true);
        const all = await getWaitlistEntries();
        setEntries(all);
        setIsLoading(false);
    };

    useEffect(() => {
        loadEntries();
    }, []);

    // Group entries by flight (origin-destination-date-flightNumber) — each flight on a
    // day sells against its own seat pool, so its waitlist is tracked separately too.
    const groups = useMemo(() => {
        const map = new Map();
        entries.forEach((entry) => {
            const key = `${entry.origin}-${entry.destination}-${entry.date}-${entry.flightNumber}`;
            if (!map.has(key)) {
                map.set(key, { key, origin: entry.origin, destination: entry.destination, date: entry.date, flightNumber: entry.flightNumber, items: [] });
            }
            map.get(key).items.push(entry);
        });
        map.forEach((group) => {
            group.items.sort((a, b) => (Number(a.priority) || 0) - (Number(b.priority) || 0));
        });
        return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
    }, [entries]);

    useEffect(() => {
        groups.forEach((group) => {
            getSeatAvailability(group.origin, group.destination, group.date, group.flightNumber).then((avail) => {
                setAvailabilityByFlight((prev) => ({ ...prev, [group.key]: avail }));
            });
        });
    }, [groups]);

    const handlePriorityChange = (id, value) => {
        setPriorityDrafts((prev) => ({ ...prev, [id]: value }));
    };

    const handlePrioritySave = async (entry) => {
        const draft = priorityDrafts[entry.id];
        if (draft === undefined || draft === '' || Number(draft) === entry.priority) return;
        await updateWaitlistEntry(entry.id, { priority: Number(draft) });
        setPriorityDrafts((prev) => { const next = { ...prev }; delete next[entry.id]; return next; });
        loadEntries();
    };

    const handleCancelEntry = async (entry) => {
        if (!window.confirm(`Cancel the waitlist request for ${passengerLabel(entry)}?`)) return;
        await updateWaitlistEntry(entry.id, { status: 'CANCELLED', cancelledAt: new Date().toISOString() });
        loadEntries();
    };

    const handleAcknowledge = async (entry) => {
        await updateWaitlistEntry(entry.id, { notified: true });
        loadEntries();
    };

    const handleProcessGroup = async (group) => {
        setProcessingKey(group.key);
        const { promoted } = await processWaitlistForFlight(group.origin, group.destination, group.date, group.flightNumber);
        setProcessingKey(null);
        if (!promoted.length) {
            alert('No seats are currently free for this flight — nothing to promote yet.');
        } else {
            alert(`Promoted ${promoted.length} waitlist ${promoted.length > 1 ? 'entries' : 'entry'} to a new PNR (payment time limit applied).`);
        }
        loadEntries();
    };

    return (
        <div className="min-h-screen bg-fixed-sky theme-container relative" style={{ fontFamily: '"Segoe UI", Inter, sans-serif' }}>
            <div className="theme-ambient"><span></span><span></span><span></span></div>
            <Header activeTab="booking" onBookingClick={onBookingClick} onSearchClick={onSearchClick} onCashboxClick={onCashboxClick} showSalesActions />

            <main className="container relative z-10 pb-28 pt-16">
                <div className="flex items-center gap-3 mb-6">
                    <button
                        onClick={onBookingClick}
                        className="flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-slate-800 hover:bg-slate-50"
                        title="Back"
                    >
                        <ArrowLeft size={16} />
                    </button>
                    <div>
                        <h1 className="text-lg font-bold text-slate-800">Waitlist Queue</h1>
                        <p className="text-xs text-slate-500">Manage flights with waitlisted passengers — priority order, seat availability, and auto-promoted bookings.</p>
                    </div>
                    <button
                        onClick={loadEntries}
                        className="ml-auto flex items-center gap-1.5 px-3 h-8 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                        <RefreshCw size={13} /> Refresh
                    </button>
                </div>

                {isLoading ? (
                    <div className="text-sm text-slate-500">Loading waitlist…</div>
                ) : groups.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                        No waitlist requests yet. Activate the waitlist while searching a sold-out flight to see entries here.
                    </div>
                ) : (
                    <div className="space-y-5">
                        {groups.map((group) => {
                            const availability = availabilityByFlight[group.key];
                            const activeItems = group.items.filter((e) => e.status !== 'CANCELLED');
                            const waitingCount = group.items.filter((e) => e.status === 'WAITLISTED').length;
                            return (
                                <div key={group.key} className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
                                    <div className="flex flex-wrap items-center gap-3 px-4 py-3 bg-slate-50 border-b border-slate-200">
                                        <div className="flex items-center gap-2 font-bold text-slate-800 text-sm">
                                            <Users size={15} className="text-slate-400" />
                                            {group.origin} → {group.destination}
                                            <span className="text-slate-400 font-normal">·</span>
                                            <span className="text-slate-500 font-semibold">{group.date}</span>
                                            {group.flightNumber && <span className="text-slate-400 font-normal">({group.flightNumber})</span>}
                                        </div>
                                        {availability && (
                                            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${availability.available > 0 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                                                {availability.available} of {availability.capacity} seats free
                                            </span>
                                        )}
                                        <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
                                            {waitingCount} waiting
                                        </span>
                                        <button
                                            onClick={() => handleProcessGroup(group)}
                                            disabled={processingKey === group.key || !availability || availability.available <= 0}
                                            className={`ml-auto flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-bold transition-colors ${
                                                !availability || availability.available <= 0
                                                    ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                                    : 'bg-emerald-600 text-white hover:bg-emerald-700'
                                            }`}
                                            title={!availability || availability.available <= 0 ? 'No free seats to promote into' : 'Create PNRs for the highest-priority waiting passengers now'}
                                        >
                                            <Zap size={13} /> {processingKey === group.key ? 'Processing…' : 'Check & Promote Now'}
                                        </button>
                                    </div>

                                    <div className="divide-y divide-slate-100">
                                        {activeItems.map((entry) => {
                                            const isNewBooking = entry.status === 'PNR_CREATED' && !entry.notified;
                                            return (
                                                <div key={entry.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 text-sm ${isNewBooking ? 'bg-blue-50/50' : ''}`}>
                                                    <input
                                                        type="number"
                                                        disabled={entry.status !== 'WAITLISTED'}
                                                        value={priorityDrafts[entry.id] ?? entry.priority}
                                                        onChange={(e) => handlePriorityChange(entry.id, e.target.value)}
                                                        onBlur={() => handlePrioritySave(entry)}
                                                        className="w-14 h-8 border border-slate-200 rounded px-2 text-xs font-bold text-center disabled:bg-slate-50 disabled:text-slate-400"
                                                        title="Priority (lower = served first)"
                                                    />
                                                    <div className="min-w-[140px]">
                                                        <div className="font-semibold text-slate-800">{passengerLabel(entry)}</div>
                                                        <div className="text-[11px] text-slate-500">{(entry.passengers || []).length} passenger(s) · {entry.currency} {entry.totalAmount || 0}</div>
                                                    </div>
                                                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${STATUS_STYLES[entry.status] || 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                                                        {STATUS_LABEL[entry.status] || entry.status}
                                                    </span>
                                                    {isNewBooking && (
                                                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full border bg-rose-50 text-rose-700 border-rose-200 animate-pulse">
                                                            New — needs confirmation
                                                        </span>
                                                    )}
                                                    {entry.status === 'PNR_CREATED' && entry.paymentDeadline && (
                                                        <span className="flex items-center gap-1 text-[11px] text-slate-500">
                                                            <Clock size={12} /> Pay by {new Date(entry.paymentDeadline).toLocaleString()}
                                                        </span>
                                                    )}
                                                    <div className="ml-auto flex items-center gap-2">
                                                        {entry.status === 'PNR_CREATED' && entry.createdPnrCode && (
                                                            <button
                                                                onClick={() => { handleAcknowledge(entry); onViewPNR?.(entry.createdPnrCode); }}
                                                                className="flex items-center gap-1 px-3 h-8 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
                                                            >
                                                                <ExternalLink size={13} /> Manage PNR {entry.createdPnrCode}
                                                            </button>
                                                        )}
                                                        {isNewBooking && (
                                                            <button
                                                                onClick={() => handleAcknowledge(entry)}
                                                                className="flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 text-slate-500 text-xs font-semibold hover:bg-slate-50"
                                                                title="Dismiss the 'new booking' badge"
                                                            >
                                                                <CheckCircle2 size={13} /> Acknowledge
                                                            </button>
                                                        )}
                                                        {entry.status === 'WAITLISTED' && (
                                                            <button
                                                                onClick={() => handleCancelEntry(entry)}
                                                                className="flex items-center gap-1 px-2.5 h-8 rounded-lg border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-50"
                                                            >
                                                                <XCircle size={13} /> Cancel
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </main>
        </div>
    );
};

export default WaitlistQueue;
