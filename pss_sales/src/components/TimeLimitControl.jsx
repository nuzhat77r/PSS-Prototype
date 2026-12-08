import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Clock, Pencil, X } from 'lucide-react';

// A PNR's ticketing time limit, shown beside a cart item, with an inline editor to move it. The time
// limit is the PNR's (every item of the same PNR shows the same one); saving goes through `onSave`,
// which updates the PNR, and the Sales API moves Inventory's time limit with it.

const pad = (n) => String(n).padStart(2, '0');
// datetime-local value ("2026-10-02T18:00") in the browser's time zone.
const toLocalInput = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const formatWhen = (date) => `${pad(date.getDate())} ${MONTHS[date.getMonth()]}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;

const formatLeft = (ms) => {
    const minutes = Math.round(ms / 60000);
    if (minutes < 60) return `${minutes}m left`;
    const hours = Math.floor(minutes / 60);
    if (hours < 48) return `${hours}h ${minutes % 60}m left`;
    return `${Math.floor(hours / 24)}d ${hours % 24}h left`;
};

// The PNR's time limit: the latest entry (as Booking Management shows it).
export const currentTimeLimit = (timeLimits) => (timeLimits || [])
    .filter((tl) => tl?.dateTime && !Number.isNaN(new Date(tl.dateTime).getTime()))
    .reduce((latest, tl) => (!latest || new Date(tl.dateTime) > new Date(latest.dateTime) ? tl : latest), null);

const PANEL_WIDTH = 288;
const PANEL_HEIGHT = 300;

const QUICK = [{ label: '+30m', minutes: 30 }, { label: '+2h', minutes: 120 }, { label: '+24h', minutes: 1440 }];

const TimeLimitControl = ({ timeLimits, onSave, readOnly = false, readOnlyReason = '' }) => {
    const current = currentTimeLimit(timeLimits);
    const [now, setNow] = useState(() => Date.now());
    const [open, setOpen] = useState(false);
    const [value, setValue] = useState('');
    const [remarks, setRemarks] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const anchorRef = useRef(null);
    const panelRef = useRef(null);
    const [position, setPosition] = useState(null);

    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 30000);
        return () => clearInterval(timer);
    }, []);

    // The panel lives in document.body (cards around it clip overflow), fixed under the ✎ button,
    // or above it when there's no room below, and kept inside the window.
    useLayoutEffect(() => {
        if (!open) return undefined;
        const place = () => {
            const r = anchorRef.current?.getBoundingClientRect();
            if (!r) return;
            const below = window.innerHeight - r.bottom >= PANEL_HEIGHT + 8 || r.top < PANEL_HEIGHT + 8;
            const left = Math.min(Math.max(8, r.right - PANEL_WIDTH), window.innerWidth - PANEL_WIDTH - 8);
            setPosition(below ? { top: r.bottom + 6, left } : { bottom: window.innerHeight - r.top + 6, left });
        };
        place();
        window.addEventListener('resize', place);
        window.addEventListener('scroll', place, true);
        return () => {
            window.removeEventListener('resize', place);
            window.removeEventListener('scroll', place, true);
        };
    }, [open]);

    // Click outside or Escape closes it.
    useEffect(() => {
        if (!open) return undefined;
        const onDown = (e) => {
            if (!panelRef.current?.contains(e.target) && !anchorRef.current?.contains(e.target)) setOpen(false);
        };
        const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onDown);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    const when = current ? new Date(current.dateTime) : null;
    const left = when ? when.getTime() - now : null;
    const tone = !when ? 'bg-slate-100 text-slate-500'
        : left <= 0 ? 'bg-rose-100 text-rose-700'
            : left < 60 * 60 * 1000 ? 'bg-amber-100 text-amber-800'
                : 'bg-emerald-50 text-emerald-700';

    const openEditor = () => {
        const base = when && left > 0 ? when : new Date(Date.now() + 30 * 60 * 1000);
        setValue(toLocalInput(base));
        setRemarks('');
        setError('');
        setOpen(true);
    };

    const bump = (minutes) => {
        const from = value ? new Date(value) : new Date();
        const start = from.getTime() < Date.now() ? new Date() : from;
        setValue(toLocalInput(new Date(start.getTime() + minutes * 60000)));
    };

    const save = async () => {
        const date = new Date(value);
        if (!value || Number.isNaN(date.getTime())) { setError('Choose a date and time.'); return; }
        if (date.getTime() <= Date.now()) { setError('The time limit must be in the future.'); return; }
        setSaving(true);
        setError('');
        try {
            await onSave({ dateTime: date.toISOString(), remarks: remarks.trim(), city: current?.city || 'Ticketing', previous: current });
            setOpen(false);
        } catch (e) {
            setError(e?.message || 'The time limit could not be saved.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div ref={anchorRef} className="relative flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${tone}`}
                title={when ? `Ticketing time limit: ${when.toLocaleString()}${current.remarks ? ` (${current.remarks})` : ''}` : 'No time limit on this PNR'}
            >
                <Clock size={11} />
                {when ? <>TL {formatWhen(when)} · {left <= 0 ? 'Expired' : formatLeft(left)}</> : 'No TL'}
            </span>
            {!readOnly && onSave && (
                <button
                    type="button"
                    onClick={() => (open ? setOpen(false) : openEditor())}
                    className="p-1 rounded text-slate-400 hover:text-[#147a8c] hover:bg-slate-100"
                    title="Update time limit"
                >
                    <Pencil size={12} />
                </button>
            )}
            {readOnly && readOnlyReason && <span className="text-[10px] text-slate-400">{readOnlyReason}</span>}

            {open && position && createPortal(
                <div
                    ref={panelRef}
                    style={{ position: 'fixed', width: PANEL_WIDTH, zIndex: 1000, ...position }}
                    className="rounded-lg border border-slate-200 bg-white p-3 shadow-xl text-left"
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-slate-700">Update time limit</span>
                        <button type="button" onClick={() => setOpen(false)} className="text-slate-400 hover:text-slate-600"><X size={14} /></button>
                    </div>
                    <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wide mb-1">Ticket by</label>
                    <input
                        type="datetime-local"
                        value={value}
                        min={toLocalInput(new Date())}
                        onChange={(e) => setValue(e.target.value)}
                        className="w-full h-8 border rounded px-2 text-xs bg-white"
                    />
                    <div className="flex gap-1.5 mt-1.5">
                        {QUICK.map((q) => (
                            <button key={q.label} type="button" onClick={() => bump(q.minutes)}
                                className="px-2 py-0.5 rounded-full border border-slate-200 text-[10px] font-semibold text-slate-600 hover:bg-slate-50">
                                {q.label}
                            </button>
                        ))}
                    </div>
                    <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wide mt-2 mb-1">Remarks</label>
                    <input
                        type="text"
                        value={remarks}
                        placeholder="Optional, e.g. customer paying tomorrow"
                        onChange={(e) => setRemarks(e.target.value)}
                        className="w-full h-8 border rounded px-2 text-xs bg-white"
                    />
                    {when && <div className="mt-2 text-[10px] text-slate-400">Current: {when.toLocaleString()}</div>}
                    {error && <div className="mt-2 text-[11px] text-rose-600">{error}</div>}
                    <div className="mt-3 flex justify-end gap-2">
                        <button type="button" onClick={() => setOpen(false)} className="px-3 py-1 rounded text-xs font-semibold text-slate-600 hover:bg-slate-100">Cancel</button>
                        <button type="button" onClick={save} disabled={saving}
                            className="px-3 py-1 rounded text-xs font-semibold text-white bg-[#147a8c] hover:bg-[#10606e] disabled:opacity-60">
                            {saving ? 'Saving…' : 'Save'}
                        </button>
                    </div>
                </div>,
                document.body,
            )}
        </div>
    );
};

export default TimeLimitControl;
