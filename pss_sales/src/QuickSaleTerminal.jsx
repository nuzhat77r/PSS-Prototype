import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useAuth } from './utils/AuthContext';
import { createPnr, searchFlights, getPnrByCode, updatePnr } from './services/api';
import { journeyLabel } from './components/JourneyBadge';

// ─── Command definitions ────────────────────────────────────────────────────
// Single source of truth: every command actually wired up in executeCommand(),
// each with a description so the right-hand panel and next-step suggestions
// never point users at a command that doesn't do anything.
const COMMAND_CATEGORIES = {
    AVAILABILITY: {
        description: 'Availability',
        items: [
            { code: 'AV', syntax: 'AV DACDXB 2ADT1CHD1INF', desc: 'Search availability — route + passenger mix' },
        ],
    },
    FARE: {
        description: 'Fare Display',
        items: [
            { code: 'FDI', syntax: 'FDI 1', desc: 'Show fare classes & prices for a result line' },
            { code: 'PRD', syntax: 'PRD 1', desc: 'Alias for FDI (price display)' },
        ],
    },
    BOOKING: {
        description: 'Booking',
        items: [
            { code: '0[L][C]', syntax: '01Y', desc: 'Sell line 1, class Y, for the whole party', noComplete: true },
        ],
    },
    PASSENGER: {
        description: 'Passenger',
        items: [
            { code: '-NAME', syntax: '-SMITH/JOHN MR', desc: 'Add the next passenger (type auto-assigned)', noComplete: true },
            { code: 'PA', syntax: 'PASMITH/JOHN MR', desc: 'Alias for -NAME' },
            { code: 'DOB', syntax: 'DOB1 15JAN1990', desc: 'Set date of birth for passenger 1', noComplete: true },
            { code: 'FFP', syntax: 'FFP1 BG123456', desc: 'Set frequent flyer number for passenger 1', noComplete: true },
        ],
    },
    CONTACT: {
        description: 'Contact',
        items: [
            { code: '9', syntax: '9 email@x.com', desc: 'Add phone or email (auto-detected)' },
            { code: 'CTE', syntax: 'CTE email@x.com', desc: 'Add contact email explicitly' },
            { code: 'CTF', syntax: 'CTF +8801XXXXXXXXX', desc: 'Add contact phone explicitly' },
        ],
    },
    PRICING: {
        description: 'Pricing & Discounts',
        items: [
            { code: 'PRS', syntax: 'PRS', desc: 'Recap of the booking in progress / retrieved PNR' },
            { code: 'CP', syntax: 'CP PROMO10', desc: 'Apply a discount coupon code' },
            { code: 'DC', syntax: 'DC PROMO10', desc: 'Alias for CP' },
        ],
    },
    PAYMENT: {
        description: 'Payment',
        items: [
            { code: 'FOP', syntax: 'FOP CASH', desc: 'Set the form of payment before saving' },
            { code: 'FOPCA', syntax: 'FOPCA', desc: 'Alias for FOP CASH' },
        ],
    },
    PNR: {
        description: 'PNR Mgmt',
        items: [
            { code: 'ER', syntax: 'ER', desc: 'End transaction — save the new PNR' },
            { code: 'ET', syntax: 'ET', desc: 'Alias for ER' },
            { code: 'PNR', syntax: 'PNR ABC123', desc: 'Retrieve an existing PNR' },
            { code: 'RC', syntax: 'RC ABC123', desc: 'Alias for PNR retrieval' },
            { code: 'TL', syntax: 'TL CXB 2026-03-13 1800', desc: 'Add a time limit (live on retrieved PNR, else queued)' },
            { code: 'RM', syntax: 'RM Customer confirmed bags', desc: 'Add a remark (live on retrieved PNR, else queued)' },
            { code: 'TKT', syntax: 'TKT', desc: 'Issue the ticket for a retrieved PNR' },
            { code: 'XI', syntax: 'XI', desc: 'Cancel a retrieved PNR' },
        ],
    },
    HELP: {
        description: 'System',
        items: [
            { code: 'HELP', syntax: 'HE / HELP / ?', desc: 'Show command help' },
            { code: 'CLS', syntax: 'CLS / CLEAR', desc: 'Clear the terminal screen' },
            { code: 'EXIT', syntax: 'EXIT / QUIT', desc: 'Close the terminal' },
        ],
    },
};
const ALL_COMMANDS = Object.values(COMMAND_CATEGORIES)
    .flatMap((c) => c.items)
    .filter((item) => !item.noComplete)
    .map((item) => item.code);
const COMMAND_LOOKUP = Object.values(COMMAND_CATEGORIES).flatMap((c) => c.items)
    .reduce((acc, item) => { acc[item.code] = item; return acc; }, {});

// Fares come from Pricing with the AV search (journey.prices); see FDI.

const COUPONS = {
    PROMO10: { type: 'percent', value: 10, label: '10% off base fare' },
    FLAT500: { type: 'flat', value: 500, label: 'Flat 500 off' },
    WELCOME15: { type: 'percent', value: 15, label: '15% off — new customer' },
};

const EMPTY_BOOKING_STATE = {
    paxCounts: { adults: 1, children: 0, infants: 0 },
    itinerary: [],
    passengers: [],
    contact: { email: '', phone: '' },
    coupon: null,
    paymentMethod: '',
    remarks: [],
    timeLimits: [],
};

const parsePaxToken = (token) => {
    if (!token) return null;
    const m = token.match(/^(?:(\d+)ADT)?(?:(\d+)CHD)?(?:(\d+)INF)?$/);
    if (!m || !(m[1] || m[2] || m[3])) return null;
    return {
        adults: parseInt(m[1] || '0', 10),
        children: parseInt(m[2] || '0', 10),
        infants: parseInt(m[3] || '0', 10),
    };
};

const DEFAULT_HEIGHT = 320;
const MIN_HEIGHT     = 52;   // header-only (minimized)
const EXPANDED_HEIGHT = Math.round(window.innerHeight * 0.68);

// ─── Component ───────────────────────────────────────────────────────────────
const QuickSaleTerminal = ({ onClose, onTerminalSync, onHeightChange }) => {
    const { user } = useAuth();
    const bottomRef   = useRef(null);
    const inputRef    = useRef(null);
    const dragRef     = useRef(null);
    const dragging    = useRef(false);
    const dragStartY  = useRef(0);
    const dragStartH  = useRef(0);

    const [height, setHeight]           = useState(DEFAULT_HEIGHT);
    const [minimized, setMinimized]     = useState(false);
    const [showPanel, setShowPanel]     = useState(true);
    const [activeTab, setActiveTab]     = useState('new-booking');
    const [input, setInput]             = useState('');
    const [suggestions, setSuggestions] = useState([]);
    const [selSugg, setSelSugg]         = useState(-1);
    const [bookingState, setBookingState] = useState(EMPTY_BOOKING_STATE);
    const [lastResults, setLastResults] = useState([]);
    const [retrievedPnr, setRetrievedPnr] = useState(null);
    const [history, setHistory]         = useState([
        { type: 'system', content: '══════════════════════════════════════════════' },
        { type: 'system', content: '  PSS QUICK SALE TERMINAL v2.1' },
        { type: 'system', content: `  User: ${user?.name} (${user?.role})` },
        { type: 'system', content: '══════════════════════════════════════════════' },
        { type: 'system', content: 'Type HELP or HE for command list' },
    ]);

    // Notify parent of height changes
    useEffect(() => {
        const h = minimized ? MIN_HEIGHT : height;
        onHeightChange?.(h);
    }, [height, minimized, onHeightChange]);

    // Auto-scroll
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [history]);

    // Focus input on open
    useEffect(() => { inputRef.current?.focus(); }, []);

    const log = (msg, type = 'system') =>
        setHistory(prev => [...prev, { type, content: msg }]);

    // ── Contextual "what to type next" ──────────────────────────────────────
    // Recomputed from live booking / retrieved-PNR state (not from "last command
    // run"), so it's always an accurate reflection of the current graphical
    // state — exactly the hybrid link between the terminal and the visual page.
    const totalPaxNeeded = (bookingState.paxCounts.adults || 0) + (bookingState.paxCounts.children || 0) + (bookingState.paxCounts.infants || 0);
    const maxPaxNeeded = totalPaxNeeded || bookingState.itinerary.reduce((max, seg) => Math.max(max, seg.paxCount || 0), 0);
    const hasContact = !!(bookingState.contact.email || bookingState.contact.phone);
    const hasDraft = lastResults.length || bookingState.itinerary.length || bookingState.passengers.length;

    const nextSteps = useMemo(() => {
        const steps = [];

        // Operating on a retrieved existing PNR (no new-booking draft active)
        if (retrievedPnr && !hasDraft) {
            const issued = retrievedPnr.status === 'TICKETED' || retrievedPnr.status === 'Issued';
            const cancelled = retrievedPnr.status === 'CANCELLED';
            if (!issued && !cancelled) steps.push({ code: 'TKT', ...COMMAND_LOOKUP.TKT });
            steps.push({ code: 'RM', ...COMMAND_LOOKUP.RM });
            steps.push({ code: 'TL', ...COMMAND_LOOKUP.TL });
            if (!cancelled) steps.push({ code: 'XI', ...COMMAND_LOOKUP.XI });
            return steps.slice(0, 4);
        }

        if (!lastResults.length && !bookingState.itinerary.length) {
            steps.push({ code: 'AV', ...COMMAND_LOOKUP.AV });
            return steps;
        }
        if (lastResults.length && !bookingState.itinerary.length) {
            steps.push({ code: 'FDI', ...COMMAND_LOOKUP.FDI });
            steps.push({ code: '0[L][C]', ...COMMAND_LOOKUP['0[L][C]'] });
            return steps;
        }
        if (bookingState.itinerary.length && bookingState.passengers.length < maxPaxNeeded) {
            steps.push({ code: '-NAME', ...COMMAND_LOOKUP['-NAME'] });
        }
        if (lastResults.length) {
            steps.push({ code: '0[L][C]', ...COMMAND_LOOKUP['0[L][C]'], syntax: '02Y', desc: 'Sell another line / segment' });
        }
        if (bookingState.passengers.length && !hasContact) {
            steps.push({ code: '9', ...COMMAND_LOOKUP['9'] });
        }
        if (bookingState.passengers.length && hasContact && !bookingState.coupon) {
            steps.push({ code: 'CP', ...COMMAND_LOOKUP.CP });
        }
        if (bookingState.passengers.length && hasContact && !bookingState.paymentMethod) {
            steps.push({ code: 'FOP', ...COMMAND_LOOKUP.FOP });
        }
        if (bookingState.itinerary.length && bookingState.passengers.length && hasContact) {
            steps.push({ code: 'ER', ...COMMAND_LOOKUP.ER });
        }
        steps.push({ code: 'PRS', ...COMMAND_LOOKUP.PRS });
        return steps.slice(0, 4);
    }, [bookingState, lastResults, maxPaxNeeded, hasContact, hasDraft, retrievedPnr]);

    // ── Drag-to-resize ──────────────────────────────────────────────────────
    const onDragStart = useCallback((e) => {
        e.preventDefault();
        dragging.current   = true;
        dragStartY.current = e.clientY;
        dragStartH.current = height;

        const onMove = (ev) => {
            if (!dragging.current) return;
            const delta = dragStartY.current - ev.clientY;
            const next  = Math.max(MIN_HEIGHT + 40, Math.min(window.innerHeight * 0.85, dragStartH.current + delta));
            setHeight(next);
            setMinimized(false);
        };
        const onUp = () => {
            dragging.current = false;
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
    }, [height]);

    // ── Commands ────────────────────────────────────────────────────────────
    const executeCommand = async (cmd) => {
        const raw     = cmd.trim();
        const upper   = raw.toUpperCase();
        const parts   = upper.split(/\s+/);
        const mainCmd = parts[0];

        // AV — availability (route + optional ADT/CHD/INF passenger mix, any order)
        if (['AV', 'AVACC', 'AC', 'ACR'].includes(mainCmd)) {
            const routeToken = parts.slice(1).find((p) => /^[A-Z]{6}$/.test(p));
            const paxToken = parts.slice(1).find((p) => /ADT|CHD|INF/.test(p));
            const pax = parsePaxToken(paxToken) || { adults: 1, children: 0, infants: 0 };
            if (!pax.adults && !pax.children && !pax.infants) pax.adults = 1;
            const origin = routeToken?.substring(0, 3) || 'DAC';
            const destination = routeToken?.substring(3, 6) || 'DXB';
            const totalPax = pax.adults + pax.children + pax.infants;
            log(`AV — SEARCHING ${origin}→${destination}  (${pax.adults}ADT/${pax.children}CHD/${pax.infants}INF)...`);
            setRetrievedPnr(null);
            setBookingState((prev) => ({ ...prev, paxCounts: pax, passengers: [] }));
            try {
                onTerminalSync?.({ step: 'search', data: { type: 'One Way', route: { origin, destination }, date: new Date().toISOString().split('T')[0], passengers: pax } });
                const results = await searchFlights({ origin, destination, passengers: pax });
                setLastResults(results);
                if (!results.length) { log('NO FLIGHTS FOUND'); return; }
                log('LINE  FLT          DEP    ARR    DUR      TYPE                     AC');
                results.forEach((f, i) => {
                    log(`${String(i+1).padEnd(5)} ${(f.id||f.flightNumber).padEnd(12)} ${(f.departureTime||f.depart).padEnd(6)} ${(f.arrivalTime||f.arrive).padEnd(6)} ${(f.duration||'').padEnd(8)} ${journeyLabel(f).toUpperCase().padEnd(24)} ${f.aircraftType||f.aircraft||''}`);
                    // Live seats per RBD from Inventory, one NAVS line per leg (e.g. "BS116 DACJSR  B9 H9 K9 L7 T0").
                    (f.segments || []).filter((sg) => sg.rbds).forEach((sg) => log(`      ${sg.flightNo.padEnd(7)} ${sg.from}${sg.to}  ${sg.rbds.map((r) => r.code).join(' ')}`));
                });
                log(`USE 0[LINE][CLASS] e.g. 01Y — sells for all ${totalPax} passenger(s)`);
            } catch { log('API ERROR DURING FLIGHT SEARCH', 'error'); }
            return;
        }

        // FDI / PRD — fare display
        if (mainCmd.startsWith('FDI') || mainCmd === 'PRD') {
            if (!lastResults.length) { log('RUN AV FIRST.'); return; }
            const lineIdx = (parts[1] ? parseInt(parts[1], 10) : (mainCmd.length > 3 ? parseInt(mainCmd.slice(3), 10) : 1)) - 1;
            const flight  = lastResults[lineIdx];
            if (!flight) { log(`INVALID LINE. VALID: 1-${lastResults.length}`, 'error'); return; }
            log(`FARE DISPLAY — ${flight.flightNumber||flight.id}`);
            // Pricing's fares for this journey and the AV passenger mix (an RBD on every leg, priced as one itinerary).
            const prices = Object.values(flight.prices || {}).filter((p) => p?.available);
            if (!prices.length) { log('NO FARES (PRICING DID NOT PRICE THIS JOURNEY)', 'error'); return; }
            log(`RBD   FARE BASIS   ADT      CHD      INF      TAX      TOTAL  ${prices[0].currency}`);
            log('──────────────────────────────────────────────────────────────');
            const n = (v) => (v == null ? '-' : String(v)).padStart(8);
            prices.sort((a, b) => (b.adult || 0) - (a.adult || 0)).forEach((p) =>
                log(`${p.rbd.padEnd(5)} ${String(p.fareBasis || '').padEnd(10)} ${n(p.adult)} ${n(p.child)} ${n(p.infant)} ${n(p.taxPerPax)} ${n(p.total)}${p.fallback ? '  *INDICATIVE' : ''}`)
            );
            if (prices.some((p) => p.fallback)) log('* INDICATIVE FARE (PRICING FALLBACK DUMMY_V1)');
            return;
        }

        // 0[LINE][CLASS][optional PAX] — sell (defaults to the full party from AV)
        if (/^0\d+[A-Z]\d*$/.test(mainCmd)) {
            const m = mainCmd.match(/^0(\d+)([A-Z])(\d*)$/);
            const flight = lastResults[parseInt(m[1],10)-1];
            if (!flight) { log('INVALID LINE NUMBER.', 'error'); return; }
            const paxCount = m[3] ? parseInt(m[3],10) : (totalPaxNeeded || 1);
            const seg = { ...flight, flightClass: m[2], paxCount };
            setBookingState(prev => ({ ...prev, itinerary: [...prev.itinerary, seg] }));
            log(`SOLD ${paxCount} SEAT(S) IN ${m[2]} ON ${flight.flightNumber||flight.id}`);
            onTerminalSync?.({ step: 'selection', data: { selectedOutbound: seg } });
            return;
        }

        // -SMITH/JOHN MR — name (PA is a plain-letter alias). Type (Adult/Child/
        // Infant) is auto-assigned from position vs. the AV passenger mix.
        if (mainCmd.startsWith('-') || mainCmd.startsWith('PA')) {
            const nameData = (mainCmd.startsWith('-') ? upper.substring(1) : upper.replace(/^PA/, '')).trim();
            const m = nameData.match(/^\d*([A-Z]+)\/([A-Z ]+)$/);
            if (m) {
                const idx = bookingState.passengers.length;
                if (totalPaxNeeded && idx >= totalPaxNeeded) {
                    log(`ALL ${totalPaxNeeded} PASSENGER(S) ALREADY ADDED. USE PRS TO REVIEW.`, 'error');
                    return;
                }
                const { adults, children } = bookingState.paxCounts;
                let type = 'Adult';
                if (idx >= adults && idx < adults + children) type = 'Child';
                else if (idx >= adults + children && totalPaxNeeded) type = 'Infant';

                const lastName = m[1], fParts = m[2].trim().split(' ');
                const pax = { title: fParts[1]||'MR', firstName: fParts[0], lastName, type };
                setBookingState(prev => {
                    const s = { ...prev, passengers: [...prev.passengers, pax] };
                    onTerminalSync?.({ step: 'passenger', data: s });
                    return s;
                });
                log(`PASSENGER ${idx+1} ADDED: ${lastName}/${fParts[0]} ${fParts[1]||'MR'} (${type})`);
            } else { log('FORMAT: -LASTNAME/FIRSTNAME TITLE', 'error'); }
            return;
        }

        // DOB[N] — date of birth for passenger N
        if (/^DOB\d+$/.test(mainCmd)) {
            const idx = parseInt(mainCmd.slice(3), 10) - 1;
            const value = parts[1];
            if (!bookingState.passengers[idx]) { log(`NO PASSENGER ${idx+1} YET. ADD WITH -NAME FIRST.`, 'error'); return; }
            if (!value) { log('PROVIDE DOB, e.g. DOB1 15JAN1990', 'error'); return; }
            setBookingState(prev => {
                const passengers = prev.passengers.map((p, i) => i === idx ? { ...p, dob: value } : p);
                const s = { ...prev, passengers };
                onTerminalSync?.({ step: 'passenger', data: s });
                return s;
            });
            log(`PASSENGER ${idx+1} DOB SET: ${value}`);
            return;
        }

        // FFP[N] — frequent flyer number for passenger N
        if (/^FFP\d+$/.test(mainCmd)) {
            const idx = parseInt(mainCmd.slice(3), 10) - 1;
            const value = parts[1];
            if (!bookingState.passengers[idx]) { log(`NO PASSENGER ${idx+1} YET. ADD WITH -NAME FIRST.`, 'error'); return; }
            if (!value) { log('PROVIDE FFP NUMBER, e.g. FFP1 BG123456', 'error'); return; }
            setBookingState(prev => {
                const passengers = prev.passengers.map((p, i) => i === idx ? { ...p, ffp: value } : p);
                const s = { ...prev, passengers };
                onTerminalSync?.({ step: 'passenger', data: s });
                return s;
            });
            log(`PASSENGER ${idx+1} FFP SET: ${value}`);
            return;
        }

        // 9 / CTE / CTF — contact
        if (mainCmd === '9' || mainCmd === 'CT' || mainCmd === 'CTE' || mainCmd === 'CTF') {
            const c = parts[1]; if (!c) { log('MISSING CONTACT', 'error'); return; }
            const isEmail = mainCmd === 'CTE' ? true : mainCmd === 'CTF' ? false : c.includes('@');
            setBookingState(prev => {
                const s = { ...prev, contact: { ...prev.contact, [isEmail?'email':'phone']: c } };
                onTerminalSync?.({ step: 'passenger', data: s });
                return s;
            });
            log(`CONTACT ${isEmail?'EMAIL':'PHONE'}: ${c}`);
            return;
        }

        // CP / DC — apply a discount coupon
        if (mainCmd === 'CP' || mainCmd === 'DC') {
            const code = parts[1];
            if (!code) { log('PROVIDE COUPON CODE, e.g. CP PROMO10', 'error'); return; }
            const coupon = COUPONS[code];
            if (!coupon) { log(`INVALID COUPON. TRY: ${Object.keys(COUPONS).join(', ')}`, 'error'); return; }
            setBookingState(prev => ({ ...prev, coupon: { code, ...coupon } }));
            log(`COUPON APPLIED: ${code} — ${coupon.label}`);
            return;
        }

        // FOP / FOPCA — form of payment
        if (mainCmd === 'FOP' || mainCmd === 'FOPCA') {
            const method = mainCmd === 'FOPCA' ? 'CASH' : (parts[1] || 'CASH');
            setBookingState(prev => ({ ...prev, paymentMethod: method }));
            log(`FORM OF PAYMENT SET: ${method}`);
            return;
        }

        // PRS — recap of either the in-progress sale or the retrieved PNR
        if (mainCmd === 'PRS') {
            if (retrievedPnr) {
                log(`── PNR ${retrievedPnr.pnr} RECAP ──────────────`);
                log(` STATUS: ${retrievedPnr.status}`);
                (retrievedPnr.passengers || []).forEach(p => log(` ${p.lastName}/${p.firstName} ${p.title||''}`));
                (retrievedPnr.segments || []).forEach(s => {
                    const flight = s.flightNumber ? `${s.flightNumber} ${s.class || ''}`.trim() : 'FLIGHT TBD';
                    log(` ${flight} ${s.origin}-${s.destination}${s.date ? ` on ${s.date}` : ''}`);
                });
                (retrievedPnr.timeLimits || []).forEach(tl => log(` TL: ${tl.city} — ${tl.dateTime}`));
                (retrievedPnr.remarks || []).forEach(r => log(` RM: ${r}`));
                return;
            }
            if (!bookingState.itinerary.length && !bookingState.passengers.length) {
                log('NOTHING TO SUMMARIZE YET. START WITH AV OR RETRIEVE A PNR.', 'error');
                return;
            }
            log('── BOOKING RECAP ──────────────────────────');
            log(` PASSENGERS NEEDED: ${bookingState.paxCounts.adults}ADT / ${bookingState.paxCounts.children}CHD / ${bookingState.paxCounts.infants}INF`);
            bookingState.itinerary.forEach((f, i) => log(` SEG${i+1}: ${f.flightNumber||f.id} ${f.origin}-${f.destination} CLASS ${f.flightClass} x${f.paxCount}`));
            bookingState.passengers.forEach((p, i) => log(` PAX${i+1}: ${p.lastName}/${p.firstName} ${p.title} [${p.type}]${p.dob ? ` DOB:${p.dob}` : ''}${p.ffp ? ` FFP:${p.ffp}` : ''}`));
            if (bookingState.contact.email) log(` EMAIL: ${bookingState.contact.email}`);
            if (bookingState.contact.phone) log(` PHONE: ${bookingState.contact.phone}`);
            if (bookingState.coupon) log(` COUPON: ${bookingState.coupon.code} — ${bookingState.coupon.label}`);
            bookingState.timeLimits.forEach(tl => log(` TL: ${tl.city} — ${tl.dateTime}`));
            bookingState.remarks.forEach(r => log(` RM: ${r}`));
            log(` FORM OF PAYMENT: ${bookingState.paymentMethod || '(not set)'}`);
            return;
        }

        // TL — time limit: live update if a PNR is retrieved, else queued for ER
        if (mainCmd === 'TL') {
            const city = parts[1]; const date = parts[2]; const time = parts[3];
            if (!city || !date) { log('FORMAT: TL <CITY> <DATE> [TIME]  e.g. TL CXB 2026-03-13 1800', 'error'); return; }
            const entry = { id: `tl-${Date.now()}`, city, dateTime: time ? `${date}T${time}` : date, remarks: 'Added via terminal' };
            if (retrievedPnr) {
                try {
                    const updated = await updatePnr(retrievedPnr.id, { ...retrievedPnr, timeLimits: [...(retrievedPnr.timeLimits||[]), entry] });
                    setRetrievedPnr(updated);
                    log(`TIME LIMIT ADDED TO PNR ${updated.pnr}: ${city} — ${entry.dateTime}`);
                } catch { log('FAILED TO SAVE TIME LIMIT', 'error'); }
            } else {
                setBookingState(prev => ({ ...prev, timeLimits: [...prev.timeLimits, entry] }));
                log(`TIME LIMIT QUEUED (saves with ER): ${city} — ${entry.dateTime}`);
            }
            return;
        }

        // RM — remark: live update if a PNR is retrieved, else queued for ER
        if (mainCmd === 'RM') {
            const text = raw.slice(2).trim();
            if (!text) { log('PROVIDE REMARK TEXT, e.g. RM Customer requested aisle seat', 'error'); return; }
            if (retrievedPnr) {
                try {
                    const updated = await updatePnr(retrievedPnr.id, { ...retrievedPnr, remarks: [...(retrievedPnr.remarks||[]), text] });
                    setRetrievedPnr(updated);
                    log(`REMARK ADDED TO PNR ${updated.pnr}: "${text}"`);
                } catch { log('FAILED TO SAVE REMARK', 'error'); }
            } else {
                setBookingState(prev => ({ ...prev, remarks: [...prev.remarks, text] }));
                log(`REMARK QUEUED (saves with ER): "${text}"`);
            }
            return;
        }

        // TKT — issue the ticket for a retrieved PNR (mirrors the Issue button)
        if (mainCmd === 'TKT') {
            if (!retrievedPnr) { log('RETRIEVE A PNR FIRST WITH PNR/RC.', 'error'); return; }
            if (retrievedPnr.status === 'TICKETED' || retrievedPnr.status === 'Issued') { log(`PNR ${retrievedPnr.pnr} IS ALREADY ISSUED.`, 'error'); return; }
            log(`ISSUING TICKET FOR ${retrievedPnr.pnr}...`);
            try {
                const updated = await updatePnr(retrievedPnr.id, { ...retrievedPnr, status: 'TICKETED' });
                setRetrievedPnr(updated);
                log(`✓ TICKET ISSUED FOR PNR ${updated.pnr}`);
                onTerminalSync?.({ step: 'management', data: { pnr: updated.pnr } });
            } catch { log('FAILED TO ISSUE TICKET', 'error'); }
            return;
        }

        // XI — cancel a retrieved PNR (mirrors "Cancel booking")
        if (mainCmd === 'XI') {
            if (!retrievedPnr) { log('RETRIEVE A PNR FIRST WITH PNR/RC.', 'error'); return; }
            if (retrievedPnr.status === 'CANCELLED') { log(`PNR ${retrievedPnr.pnr} IS ALREADY CANCELLED.`, 'error'); return; }
            log(`CANCELLING ${retrievedPnr.pnr}...`);
            try {
                const updated = await updatePnr(retrievedPnr.id, { ...retrievedPnr, status: 'CANCELLED' });
                setRetrievedPnr(updated);
                log(`✓ PNR ${updated.pnr} CANCELLED`);
            } catch { log('FAILED TO CANCEL PNR', 'error'); }
            return;
        }

        // ER / ET / TKOK — end transaction
        if (mainCmd === 'ER' || mainCmd === 'ET' || mainCmd === 'TKOK') {
            if (!bookingState.itinerary.length) { log('NO ITINERARY SEGMENTS.', 'error'); return; }
            if (!bookingState.passengers.length) { log('NO PASSENGERS.', 'error'); return; }
            log('SAVING PNR...');
            const pnrId = Math.random().toString(36).substring(2,8).toUpperCase();
            // Shown estimate: Pricing's journey totals for the sold classes. The Sales API prices the PNR itself with
            // Pricing (fare breakdown, total, currency) when it is saved; the coupon is recorded on the PNR.
            const totalAmount = bookingState.itinerary.reduce((sum, f) => sum + (Number(f.prices?.[f.flightClass]?.total) || 0), 0);
            // One PNR segment per flown leg, with its Inventory flight, so the seats are sold and priced.
            const pnrSegments = bookingState.itinerary.flatMap((f) => ((f.segments || []).length ? f.segments : [f]).map((sg) => ({
                origin: sg.from || sg.origin || f.origin, destination: sg.to || sg.destination || f.destination,
                flightNumber: sg.flightNo || sg.flightNumber || f.flightNumber || f.id, class: f.flightClass,
                date: sg.departDate || f.departureDate || f.date || new Date().toISOString().split('T')[0],
                time: sg.depart || '', arrivalTime: sg.arrive || '',
                ...(sg.inventoryFlightId ? { inventoryFlightId: sg.inventoryFlightId, cabinCode: sg.rbds?.find((r) => r.rbd === f.flightClass)?.cabinCode } : {}),
            }))).map((sg, i) => ({ id: `SEG${i + 1}`, ...sg }));
            try {
                await createPnr({
                    id: pnrId, pnr: pnrId, status: 'BOOKED',
                    passengers: bookingState.passengers,
                    segments: pnrSegments,
                    contactInfo: { mobile: bookingState.contact.phone||'', email: bookingState.contact.email||'' },
                    paymentMethod: bookingState.paymentMethod || 'CASH',
                    discountCode: bookingState.coupon?.code || null,
                    discountLabel: bookingState.coupon?.label || null,
                    totalAmount,
                    timeLimits: bookingState.timeLimits,
                    remarks: bookingState.remarks,
                    createdAt: new Date().toISOString()
                });
                const saved = await getPnrByCode(pnrId).catch(() => null);
                log(`✓ PNR CONFIRMED: ${pnrId}${saved?.totalAmount ? `  TOTAL ${saved.currency || 'BDT'} ${saved.totalAmount}${saved.pricing?.indicative ? ' (INDICATIVE)' : ''}` : ''}`);
                onTerminalSync?.({ step: 'management', data: { pnr: pnrId } });
                setBookingState(EMPTY_BOOKING_STATE);
                setLastResults([]);
            } catch { log('FAILED TO CREATE PNR', 'error'); }
            return;
        }

        // PNR retrieval (RC is a common alias) — also syncs the graphical page
        if (mainCmd === 'PNR' || mainCmd === 'RC') {
            const code = parts[1]; if (!code) { log('PROVIDE PNR CODE', 'error'); return; }
            log(`RETRIEVING ${code}...`);
            try {
                const pnr = await getPnrByCode(code);
                if (!pnr) { log(`${code} NOT FOUND`, 'error'); setRetrievedPnr(null); return; }
                setRetrievedPnr(pnr);
                // Retrieving an existing PNR switches context away from any
                // unfinished new-booking draft, symmetric to how AV clears
                // retrievedPnr — keeps "suggested next" pointed at the right mode.
                setBookingState(EMPTY_BOOKING_STATE);
                setLastResults([]);
                log(`PNR: ${pnr.pnr} | STATUS: ${pnr.status}`);
                pnr.passengers?.forEach(p => log(` ${p.lastName}/${p.firstName} ${p.title}`));
                pnr.segments?.forEach(s => {
                    const flight = s.flightNumber ? `${s.flightNumber} ${s.class || ''}`.trim() : 'FLIGHT TBD';
                    log(` ${flight} ${s.origin}-${s.destination}${s.date ? ` on ${s.date}` : ''}`);
                });
                log('USE TKT TO ISSUE · RM TO ADD REMARK · TL TO ADD TIME LIMIT · XI TO CANCEL');
                onTerminalSync?.({ step: 'management', data: { pnr: pnr.pnr } });
            } catch { log('ERROR RETRIEVING PNR', 'error'); }
            return;
        }

        // HELP
        if (['HELP','HE','?'].includes(mainCmd)) {
            log('╔══════════ PSS TERMINAL COMMANDS ══════════╗');
            log('  AV DACDXB 2ADT1CHD  → availability + pax mix');
            log('  FDI 1              → fare display for line 1');
            log('  01Y                → sell line 1, class Y, all pax');
            log('  -SMITH/JOHN MR     → add next passenger');
            log('  DOB1 15JAN1990     → set passenger 1 DOB');
            log('  FFP1 BG123456      → set passenger 1 frequent flyer');
            log('  9 +880... / email  → add phone / email');
            log('  CP PROMO10         → apply discount coupon');
            log('  FOP CASH           → set form of payment');
            log('  PRS                → booking recap / running summary');
            log('  ER                 → end transaction / save PNR');
            log('  PNR XXXXXX         → retrieve PNR');
            log('  TKT / RM / TL / XI → issue / remark / time limit / cancel');
            log('  CLS/CLEAR          → clear screen');
            log('  EXIT               → close terminal');
            log('╚═══════════════════════════════════════════╝');
            return;
        }

        if (['CLEAR','CLS'].includes(mainCmd)) { setHistory([]); return; }
        if (['EXIT','QUIT'].includes(mainCmd)) { log('Closing...'); setTimeout(onClose, 300); return; }

        log(`✗ Unknown: ${mainCmd}  (type HE for help)`, 'error');
    };

    const handleKeyDown = async (e) => {
        if (e.key === 'Enter' && input.trim()) {
            setHistory(prev => [...prev, { type:'user', content:`❯ ${input.toUpperCase()}` }]);
            await executeCommand(input);
            setInput(''); setSuggestions([]);
        } else if (e.key === 'ArrowDown' && suggestions.length) {
            e.preventDefault(); setSelSugg(p => Math.min(p+1, suggestions.length-1));
        } else if (e.key === 'ArrowUp' && suggestions.length) {
            e.preventDefault(); setSelSugg(p => Math.max(p-1, -1));
        } else if (e.key === 'Tab' && selSugg >= 0) {
            e.preventDefault(); setInput(suggestions[selSugg]+' '); setSuggestions([]); setSelSugg(-1);
        }
    };

    const handleInputChange = (v) => {
        setInput(v);
        setSuggestions(v ? ALL_COMMANDS.filter(c => c.startsWith(v.toUpperCase())).slice(0,5) : []);
        setSelSugg(-1);
    };

    const currentHeight = minimized ? MIN_HEIGHT : height;

    // ── Render ───────────────────────────────────────────────────────────────
    return (
        <div style={{
            position: 'fixed',
            bottom: 0, left: 0, right: 0,
            height: `${currentHeight}px`,
            zIndex: 9000,
            display: 'flex',
            flexDirection: 'column',
            transition: dragging.current ? 'none' : 'height 0.25s cubic-bezier(0.2,0.8,0.2,1)',
            backgroundColor: 'rgba(10,12,28,0.97)',
            backdropFilter: 'blur(16px)',
            borderTop: '1px solid rgba(0,217,255,0.35)',
            boxShadow: '0 -8px 40px rgba(0,0,0,0.6), 0 0 30px rgba(0,217,255,0.12)',
            fontFamily: '"Fira Code","Consolas",monospace',
            overflow: 'hidden',
        }}>

            {/* ── DRAG HANDLE ─────────────────────────────────────────────── */}
            {!minimized && (
                <div
                    ref={dragRef}
                    onMouseDown={onDragStart}
                    style={{
                        height: '6px',
                        cursor: 'ns-resize',
                        background: 'linear-gradient(90deg,transparent,rgba(0,217,255,0.4),transparent)',
                        flexShrink: 0,
                        position: 'relative',
                    }}
                    title="Drag to resize"
                >
                    <div style={{
                        position: 'absolute', left: '50%', top: '50%',
                        transform: 'translate(-50%,-50%)',
                        width: '40px', height: '3px', borderRadius: '2px',
                        background: 'rgba(0,217,255,0.6)'
                    }} />
                </div>
            )}

            {/* ── HEADER ──────────────────────────────────────────────────── */}
            <div style={{
                height: '44px', minHeight: '44px',
                background: 'rgba(20,23,45,0.95)',
                borderBottom: minimized ? 'none' : '1px solid rgba(0,217,255,0.18)',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '0 14px', flexShrink: 0, userSelect: 'none'
            }}>
                {/* Left: branding */}
                <div style={{ display:'flex', alignItems:'center', gap:'10px' }}>
                    <span style={{ color:'#00d9ff', fontWeight:700, fontSize:'12px', letterSpacing:'1.5px', textShadow:'0 0 10px rgba(0,217,255,0.6)' }}>
                        ⏣ PSS TERMINAL
                    </span>
                    {!minimized && <span style={{ color:'rgba(255,255,255,0.35)', fontSize:'11px' }}>v2.1 — HYBRID MODE</span>}
                    {!minimized && (
                        <div style={{ display:'flex', gap:'6px', marginLeft:'8px' }}>
                            {['new-booking','manage','search','reports'].map(t => (
                                <button key={t} onClick={() => setActiveTab(t)} style={{
                                    padding:'3px 10px', border:'none', cursor:'pointer',
                                    borderRadius:'4px', fontSize:'10px', fontFamily:'"Inter",sans-serif',
                                    fontWeight: activeTab===t ? 700 : 400,
                                    background: activeTab===t ? 'rgba(0,217,255,0.18)' : 'transparent',
                                    color: activeTab===t ? '#00d9ff' : 'rgba(255,255,255,0.45)',
                                    borderBottom: activeTab===t ? '1px solid #00d9ff' : '1px solid transparent',
                                    transition: 'all 0.15s',
                                    letterSpacing:'0.5px'
                                }}>{t.toUpperCase().replace('-',' ')}</button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Right: controls */}
                <div style={{ display:'flex', alignItems:'center', gap:'10px' }}>
                    {!minimized && (
                        <button onClick={() => setShowPanel(p=>!p)} style={{
                            background:'transparent', border:'none', cursor:'pointer',
                            color: showPanel ? '#00d9ff' : 'rgba(255,255,255,0.4)',
                            fontSize:'11px', fontFamily:'"Inter",sans-serif', padding:'2px 8px',
                        }}>
                            {showPanel ? '▣ PANEL' : '▢ PANEL'}
                        </button>
                    )}
                    <div style={{ display:'flex', gap:'7px', alignItems:'center' }}>
                        {/* Minimize / Restore */}
                        <button
                            title={minimized ? 'Restore' : 'Minimize'}
                            onClick={() => setMinimized(p=>!p)}
                            style={{ width:'13px', height:'13px', borderRadius:'50%', border:'none', cursor:'pointer', background:'#ffbd2e' }}
                        />
                        {/* Expand */}
                        {!minimized && (
                            <button
                                title="Expand"
                                onClick={() => { setHeight(EXPANDED_HEIGHT); setMinimized(false); }}
                                style={{ width:'13px', height:'13px', borderRadius:'50%', border:'none', cursor:'pointer', background:'#28c940' }}
                            />
                        )}
                        {/* Close */}
                        <button
                            title="Close Terminal"
                            onClick={onClose}
                            style={{ width:'13px', height:'13px', borderRadius:'50%', border:'none', cursor:'pointer', background:'#ff5f56' }}
                        />
                    </div>
                </div>
            </div>

            {/* ── BODY (hidden when minimized) ────────────────────────────── */}
            {!minimized && (
                <div style={{ flex:1, display:'flex', overflow:'hidden', minHeight:0 }}>

                    {/* OUTPUT + INPUT */}
                    <div style={{ flex:1, display:'flex', flexDirection:'column', overflow:'hidden' }}>
                        {/* output */}
                        <div style={{
                            flex:1, overflowY:'auto', padding:'12px 16px',
                            color:'#00ff88', fontSize:'12.5px', lineHeight:'1.75',
                            textShadow:'0 0 4px rgba(0,255,136,0.25)',
                        }}>
                            {history.map((item, idx) => (
                                <div key={idx} style={{
                                    color: item.type==='user' ? '#00d9ff' : item.type==='error' ? '#ff5f56' : '#00ff88',
                                    marginTop: item.type==='user' && idx>0 ? '10px' : '1px',
                                    marginBottom: item.type==='user' ? '4px' : '1px',
                                }}>
                                    {item.content}
                                </div>
                            ))}
                            <div ref={bottomRef} />
                        </div>

                        {/* autocomplete (while typing) */}
                        {suggestions.length > 0 && (
                            <div style={{
                                borderTop:'1px solid rgba(0,217,255,0.1)',
                                display:'flex', gap:'6px', padding:'6px 16px', flexWrap:'wrap',
                                background:'rgba(0,0,0,0.3)',
                            }}>
                                {suggestions.map((s, i) => (
                                    <span key={s} onClick={() => { setInput(s+' '); setSuggestions([]); inputRef.current?.focus(); }}
                                        style={{
                                            padding:'2px 10px', borderRadius:'10px', fontSize:'11px', cursor:'pointer',
                                            background: selSugg===i ? 'rgba(0,217,255,0.25)' : 'rgba(0,217,255,0.08)',
                                            color: selSugg===i ? '#fff' : '#00d9ff',
                                            border:'1px solid rgba(0,217,255,0.25)',
                                            fontFamily:'"Fira Code",monospace',
                                        }}
                                        onMouseEnter={() => setSelSugg(i)}
                                    >{s}</span>
                                ))}
                            </div>
                        )}

                        {/* contextual "what's next" — reflects current booking / PNR state */}
                        {suggestions.length === 0 && !input && nextSteps.length > 0 && (
                            <div style={{
                                borderTop:'1px solid rgba(0,217,255,0.1)',
                                padding:'8px 16px', background:'rgba(0,0,0,0.3)',
                            }}>
                                <div style={{ fontSize:'9px', color:'rgba(255,255,255,0.35)', letterSpacing:'1px', marginBottom:'5px', fontFamily:'"Inter",sans-serif' }}>
                                    SUGGESTED NEXT
                                </div>
                                <div style={{ display:'flex', gap:'8px', flexWrap:'wrap' }}>
                                    {nextSteps.map((s, i) => (
                                        <span
                                            key={`${s.code}-${i}`}
                                            onClick={() => { setInput(s.syntax + ' '); inputRef.current?.focus(); }}
                                            title={s.desc}
                                            style={{
                                                display:'flex', alignItems:'baseline', gap:'6px',
                                                padding:'3px 10px', borderRadius:'10px', fontSize:'11px', cursor:'pointer',
                                                background:'rgba(0,255,136,0.08)', border:'1px solid rgba(0,255,136,0.25)',
                                            }}
                                        >
                                            <span style={{ color:'#00ff88', fontFamily:'"Fira Code",monospace', fontWeight:700 }}>{s.syntax}</span>
                                            <span style={{ color:'rgba(255,255,255,0.5)', fontFamily:'"Inter",sans-serif', fontSize:'10px' }}>{s.desc}</span>
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* input row */}
                        <div style={{
                            borderTop:'1px solid rgba(0,217,255,0.2)',
                            padding:'10px 16px', display:'flex', alignItems:'center', gap:'10px',
                            background:'rgba(0,0,0,0.35)', backdropFilter:'blur(4px)', flexShrink:0,
                        }}>
                            <span style={{ color:'#00d9ff', fontWeight:'bold', fontSize:'14px', textShadow:'0 0 8px rgba(0,217,255,0.7)' }}>❯</span>
                            <input
                                ref={inputRef}
                                type="text"
                                value={input}
                                onChange={e => handleInputChange(e.target.value)}
                                onKeyDown={handleKeyDown}
                                placeholder="TYPE COMMAND (e.g. AV, HE, CLS)…"
                                style={{
                                    flex:1, background:'transparent', border:'none', outline:'none',
                                    color:'#fff', fontFamily:'"Fira Code","Consolas",monospace',
                                    fontSize:'13px', textTransform:'uppercase', caretColor:'#00d9ff',
                                }}
                                autoFocus
                            />
                            {input && (
                                <span style={{ color:'rgba(255,255,255,0.3)', fontSize:'10px', fontFamily:'"Inter",sans-serif' }}>
                                    TAB to complete · ENTER to run
                                </span>
                            )}
                        </div>
                    </div>

                    {/* RIGHT PANEL */}
                    {showPanel && (
                        <div style={{
                            width:'260px', borderLeft:'1px solid rgba(0,217,255,0.12)',
                            overflowY:'auto', padding:'14px 12px',
                            fontSize:'11px', color:'rgba(255,255,255,0.65)',
                            fontFamily:'"Inter",sans-serif', background:'rgba(13,15,31,0.5)',
                        }}>
                            <div style={{ fontWeight:700, color:'#00d9ff', letterSpacing:'1px', marginBottom:'14px', fontSize:'10px' }}>
                                ALL COMMANDS
                            </div>
                            {Object.entries(COMMAND_CATEGORIES).map(([key, cat]) => (
                                <div key={key} style={{ marginBottom:'14px' }}>
                                    <div style={{ color:'rgba(255,255,255,0.85)', fontWeight:600, fontSize:'10px', marginBottom:'6px', borderBottom:'1px solid rgba(255,255,255,0.07)', paddingBottom:'3px' }}>
                                        {cat.description.toUpperCase()}
                                    </div>
                                    <div style={{ display:'flex', flexDirection:'column', gap:'6px' }}>
                                        {cat.items.map((item) => {
                                            const isSuggested = nextSteps.some((s) => s.code === item.code);
                                            return (
                                                <div
                                                    key={item.code}
                                                    onClick={() => { setInput(item.syntax + ' '); inputRef.current?.focus(); }}
                                                    title={item.desc}
                                                    style={{
                                                        cursor:'pointer', padding:'4px 6px', borderRadius:'5px',
                                                        background: isSuggested ? 'rgba(0,255,136,0.08)' : 'transparent',
                                                        border: isSuggested ? '1px solid rgba(0,255,136,0.25)' : '1px solid transparent',
                                                    }}
                                                >
                                                    <div style={{ color: isSuggested ? '#00ff88' : '#00d9ff', fontFamily:'"Fira Code",monospace', fontSize:'10.5px', fontWeight:700 }}>
                                                        {item.syntax}
                                                    </div>
                                                    <div style={{ color:'rgba(255,255,255,0.55)', fontSize:'10px', lineHeight:'1.4', marginTop:'1px' }}>
                                                        {item.desc}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}
                            <div style={{ marginTop:'8px', paddingTop:'12px', borderTop:'1px dashed rgba(0,217,255,0.2)', color:'#00ff88', fontSize:'10px', fontStyle:'italic' }}>
                                💡 Tab = autocomplete · click any command to insert it
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default QuickSaleTerminal;
