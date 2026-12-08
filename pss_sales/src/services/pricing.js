// Prices from the Pricing module, via the Sales API (/pricing/*, and the prices /inventory/flights attaches).
//
// Sales no longer computes fares: search results carry `journey.prices[rbd]` (the RBD on every segment, priced as one
// itinerary) and `segment.rbds[].price` (that segment alone), each { adult, child, infant, taxPerPax, perPax, total,
// fareBasis, fallback, currency }. A price with `fallback` is indicative (no fare filed, or Pricing was down and the
// old formula DUMMY_V1 was used): screens show the "Indicative fare" badge for it.
import { useEffect, useMemo, useState } from 'react';
import { API_URL } from './apiBase';
import { setExchangeRates } from '../utils/routePricing';

// ── channel and passengers ────────────────────────────────────────────────────
const savedUser = () => {
    try { return JSON.parse(window.localStorage.getItem('pss_user') || 'null'); } catch { return null; }
};

// The sales channel Pricing prices for: AGENCY for agency / corporate users, BO for staff (WEB is the IBE's).
export const pricingChannel = (user) => {
    const role = String((user || savedUser())?.role || '').toUpperCase();
    return role === 'AGENCY' || role === 'CORPORATE' ? 'AGENCY' : 'BO';
};

export const paxCounts = (passengers) => ({
    adults: Number(passengers?.adults ?? 1) || 0,
    children: Number(passengers?.children ?? 0) || 0,
    infants: Number(passengers?.infants ?? 0) || 0,
});

// ── money ────────────────────────────────────────────────────────────────────
const ZERO_DECIMAL = new Set(['BDT', 'INR', 'NPR', 'LKR', 'JPY']);
export const currencyDecimals = (currency) => (ZERO_DECIMAL.has(String(currency || 'BDT').toUpperCase()) ? 0 : 2);

// An amount already in `currency` (Pricing gives every amount in the requested currency; nothing is converted here).
export const formatMoney = (amount, currency = 'BDT') => {
    const d = currencyDecimals(currency);
    return (Number(amount) || 0).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
};
export const moneyLabel = (amount, currency = 'BDT') => `${currency || 'BDT'} ${formatMoney(amount, currency)}`;

// ── search prices ────────────────────────────────────────────────────────────
export const letterOf = (code) => String(code || '').trim().toUpperCase().replace(/[^A-Z]/g, '').charAt(0);

// The price of an RBD (NAVS code "K9" or letter "K") on one segment alone.
export const segmentRbdPrice = (seg, code) => {
    const letter = letterOf(code);
    const row = (seg?.rbds || []).find((r) => r.code === code) || (seg?.rbds || []).find((r) => r.rbd === letter);
    return row?.price || null;
};

const typeTax = (price, ptc) => {
    const p = price?.perPax?.[ptc];
    if (p) return (Number(p.taxes) || 0) + (Number(p.surcharges) || 0);
    return Number(price?.taxPerPax) || 0;
};

// The fare of a journey for the RBD picked on each of its segments, for the passenger mix it was searched with:
// the journey price when every segment is in the same RBD (one itinerary: through fares apply), else the sum of
// each segment's own price. { available, currency, pricing: { adult, child, infant, tax, childTax, infantTax },
// base, taxes, total, fallback, pricingUnavailable, fareBasis, note }.
export const journeyFare = (journey, legRbds, passengers) => {
    const counts = paxCounts(passengers);
    const segs = journey?.segments || [];
    const codes = segs.map((_, i) => legRbds?.[i] ?? legRbds?.[0]);
    const letters = codes.map(letterOf);
    const uniform = letters.length > 0 && letters.every((l) => l && l === letters[0]);
    const whole = uniform ? journey?.prices?.[letters[0]] : null;
    const parts = whole?.available ? [whole] : segs.map((s, i) => segmentRbdPrice(s, codes[i]));
    if (!parts.length || parts.some((p) => !p || !p.available)) {
        return { available: false, currency: journey?.pricing?.currency || 'BDT', pricing: { adult: 0, child: 0, infant: 0, tax: 0, childTax: 0, infantTax: 0 }, base: 0, taxes: 0, total: 0, fallback: false, note: 'No fare for this class' };
    }
    const sum = (fn) => parts.reduce((acc, p) => acc + (Number(fn(p)) || 0), 0);
    const pricing = {
        adult: sum((p) => p.adult), child: sum((p) => p.child ?? p.adult), infant: sum((p) => p.infant ?? 0),
        tax: sum((p) => typeTax(p, 'ADT')), childTax: sum((p) => (p.perPax?.CHD ? typeTax(p, 'CHD') : typeTax(p, 'ADT'))),
        infantTax: sum((p) => (p.perPax?.INF ? typeTax(p, 'INF') : 0)),
    };
    const base = counts.adults * pricing.adult + counts.children * pricing.child + counts.infants * pricing.infant;
    const taxes = counts.adults * pricing.tax + counts.children * pricing.childTax + counts.infants * pricing.infantTax;
    const total = parts.length === 1 && parts[0].total != null ? Number(parts[0].total) : base + taxes;
    return {
        available: true, currency: parts[0].currency || journey?.pricing?.currency || 'BDT', pricing, base, taxes, total,
        fallback: parts.some((p) => p.fallback), pricingUnavailable: parts.some((p) => p.pricingUnavailable) || Boolean(journey?.pricing?.pricingUnavailable),
        fareBasis: parts.map((p) => p.fareBasis).filter(Boolean).join('/'), note: parts.find((p) => p.note)?.note || journey?.pricing?.message || null,
        throughFare: Boolean(whole?.available),
    };
};

// The adult fare shown next to an RBD in the class picker (that segment alone).
export const rbdOptionPrice = (seg, code) => segmentRbdPrice(seg, code)?.adult ?? null;

// ── fare calendar (lowest fare per day) ──────────────────────────────────────
const calendarCache = new Map();
export const useFareCalendar = (origin, destination, fromIso, days, { passengers, currency = 'BDT', channel } = {}) => {
    const counts = paxCounts(passengers);
    const ch = channel || pricingChannel();
    const key = origin && destination && fromIso ? `${origin}-${destination}-${fromIso}-${days}-${counts.adults}${counts.children}${counts.infants}-${currency}-${ch}` : null;
    const [state, setState] = useState({ key: null, days: {} });
    useEffect(() => {
        if (!key) return undefined;
        const hit = calendarCache.get(key);
        if (hit && Date.now() - hit.at < 60000) { setState({ key, days: hit.days }); return undefined; }
        let cancelled = false;
        const params = new URLSearchParams({ origin, destination, from: fromIso, days: String(days), ...Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, String(v)])), currency, channel: ch });
        fetch(`${API_URL}/inventory/calendar?${params}`)
            .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
            .then((rows) => {
                const byDay = Object.fromEntries((rows || []).map((r) => [r.date, r]));
                calendarCache.set(key, { at: Date.now(), days: byDay });
                if (!cancelled) setState({ key, days: byDay });
            })
            .catch(() => { if (!cancelled) setState({ key, days: {} }); });
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);
    return state.key === key ? state.days : {};
};

// ── itinerary quote (round trip / multi-city priced as one) ──────────────────
const postJson = async (path, body) => {
    const response = await fetch(`${API_URL}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!response.ok) throw new Error(`Pricing: HTTP ${response.status}`);
    return response.json();
};

// `segments` in the selection screens' shape ({ origin, destination, departDate, depart, flightNumber, inventoryFlightId, rbd }).
export const quoteItinerary = ({ segments, passengers, currency = 'BDT', channel }) => postJson('/pricing/quote', {
    segments, passengers: paxCounts(passengers), currency, channel: channel || pricingChannel(),
});

// The whole itinerary's quote, refreshed when the flights, classes, passengers or currency change.
// { quote, loading, error }; quote = { currency, totals: { base, surcharges, taxes, grand, byPtc }, fallback, pricingUnavailable, ... }.
export const useItineraryQuote = (segments, passengers, currency = 'BDT', { enabled = true } = {}) => {
    const key = useMemo(() => (enabled && segments?.length ? JSON.stringify([
        segments.map((s) => [s.origin, s.destination, s.departDate || s.date, s.depart, s.flightNumber, s.inventoryFlightId, s.rbd || s.class]),
        paxCounts(passengers), currency, pricingChannel(),
    ]) : null), [enabled, segments, passengers, currency]);
    const [state, setState] = useState({ key: null, quote: null, loading: false, error: null });
    useEffect(() => {
        if (!key) return undefined;
        let cancelled = false;
        setState({ key, quote: null, loading: true, error: null });
        quoteItinerary({ segments, passengers, currency })
            .then((quote) => { if (!cancelled) setState({ key, quote, loading: false, error: null }); })
            .catch((error) => { if (!cancelled) setState({ key, quote: null, loading: false, error }); });
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);
    return state.key === key ? state : { quote: null, loading: Boolean(key), error: null };
};

// Every flown segment a selection screen handed over (one-way / connecting, round trip both ways, multi-city legs),
// in travel order, in the shape quoteItinerary takes.
export const selectionSegments = (flightSelectionData) => {
    const flat = (list) => (list || []).flatMap((s) => (Array.isArray(s?.segments) && s.segments.length ? s.segments : [s])).filter((s) => s?.origin && s?.destination);
    return [...flat(flightSelectionData?.selectedSegments), ...flat(flightSelectionData?.selectedInboundSegments)];
};

// The price of what was selected, for the customer / passenger screens: the whole itinerary quoted as one by Pricing
// (round trip and multi-city included), else what the selection screen showed while it loads or if it fails.
// { currency, base, taxes, total, perType: { ADT: { base, tax, unit } }, indicative, pricingUnavailable, loading, source, quote }.
export const useSelectionQuote = (searchData, flightSelectionData) => {
    const segments = useMemo(() => selectionSegments(flightSelectionData), [flightSelectionData]);
    const currency = searchData?.options?.currency || flightSelectionData?.currency || 'BDT';
    const passengers = searchData?.passengers;
    const ready = segments.length > 0 && segments.every((s) => s.inventoryFlightId || s.flightNumber) && !flightSelectionData?.isWaitlist;
    const { quote, loading } = useItineraryQuote(segments, passengers, currency, { enabled: ready });
    return useMemo(() => {
        if (quote?.totals) {
            const t = quote.totals;
            return {
                currency: quote.currency || t.currency || currency, base: Number(t.base) || 0, taxes: (Number(t.taxes) || 0) + (Number(t.surcharges) || 0),
                total: Number(t.grand) || 0, perType: quotePerType(quote), indicative: Boolean(quote.indicative), pricingUnavailable: Boolean(quote.pricingUnavailable),
                note: (quote.warnings || [])[0] || quote.error?.message || null, fareBasis: quote.fareBasis, loading: false, source: 'quote', quote,
            };
        }
        const sel = flightSelectionData || {};
        const p = sel.fare?.pricing;
        return {
            currency: sel.currency || currency, base: Number(sel.baseFare) || 0, taxes: Number(sel.taxes) || 0,
            total: (Number(sel.baseFare) || 0) + (Number(sel.taxes) || 0) || Number(sel.totalFare) || 0,
            perType: p ? { ADT: { base: p.adult, tax: p.tax }, CHD: { base: p.child, tax: p.childTax }, INF: { base: p.infant, tax: p.infantTax } } : {},
            indicative: Boolean(sel.fare?.fallback), pricingUnavailable: Boolean(sel.fare?.pricingUnavailable), note: sel.fare?.note || null,
            loading, source: 'selection', quote: null,
        };
    }, [quote, loading, flightSelectionData, currency]);
};

// Per-passenger-type amounts of a quote: { ADT: { base, tax, unit, count } }.
// Taxes and surcharges of a Pricing quote, added up over all passengers per code, in the quote's currency:
// [{ code: 'YQ', name: 'Carrier surcharge', amount, kind: 'surcharge' | 'tax' }], surcharges first, then taxes by amount.
const SURCHARGE_NAMES = { YQ: 'Carrier surcharge (YQ)', YR: 'Carrier surcharge (YR)' };
export const quoteTaxLines = (quote) => {
    const byCode = new Map();
    const add = (code, name, amount, kind) => {
        const key = `${kind}:${code}`;
        const row = byCode.get(key) || { code, name, amount: 0, kind };
        row.amount += Number(amount) || 0;
        byCode.set(key, row);
    };
    (quote?.perPassenger || []).forEach((p) => {
        (p.surcharges || []).forEach((s) => add(s.code, s.name || SURCHARGE_NAMES[s.code] || 'Surcharge', s.amount, 'surcharge'));
        (p.taxes || []).forEach((t) => add(t.code, t.name || t.code, t.amount, 'tax'));
    });
    return [...byCode.values()].filter((r) => r.amount).sort((a, b) => (a.kind === b.kind ? b.amount - a.amount : a.kind === 'surcharge' ? -1 : 1));
};

export const quotePerType = (quote) => Object.fromEntries(Object.entries(quote?.totals?.byPtc || {}).map(([ptc, v]) => [ptc, {
    base: Number(v.base) || 0, tax: (Number(v.taxes) || 0) + (Number(v.surcharges) || 0), unit: Number(v.unit) || 0, count: v.count,
}]));

// ── a PNR's own prices: reprice, refund, reissue ─────────────────────────────
// Before payment: the PNR re-quoted if it changed or its quote expired. { pnr, diff }.
export const repricePnr = async (pnrId) => {
    try { return await postJson(`/pricing/pnrs/${encodeURIComponent(pnrId)}/reprice`, {}); } catch { return null; }
};

// Refund of coupons [{ id, passengerIndex, segmentKey, route, passengerName, passengerType }] from the engine.
// { available, quoteId, currency, baseFareTotal, taxTotal, penaltyTotal, refundableTotal, segments, prorated, note } or
// { available: false, reason } (then the cart keeps its indicative amount).
export const fetchRefundQuote = async (pnrId, coupons, { isVoid = false } = {}) => {
    try {
        return await postJson(`/pricing/pnrs/${encodeURIComponent(pnrId)}/refund-quote`, {
            coupons: (coupons || []).map((c) => ({ id: c.id, passengerIndex: c.passengerIndex ?? 0, segmentKey: c.segmentKey, route: c.route, passengerName: c.passengerName, passengerType: c.passengerType })),
            void: isVoid,
        });
    } catch (error) {
        return { available: false, reason: `Pricing unavailable: ${error.message}` };
    }
};

// What changing the PNR to `segments` (its whole new itinerary) costs: { available, totalToCollect, additionalFare,
// additionalTaxes, penalty, residualValue, currency, quoteId, newQuoteId } or { available: false, reason }.
export const fetchReissueQuote = async (pnrId, segments) => {
    try {
        return await postJson(`/pricing/pnrs/${encodeURIComponent(pnrId)}/reissue-quote`, { segments });
    } catch (error) {
        return { available: false, reason: `Pricing unavailable: ${error.message}` };
    }
};

// A refund breakdown (cartHelpers.computeRefundForCoupons) with its fare part replaced by the engine's refund quote.
// Ancillary / SSR refunds stay as the cart computed them.
export const withEngineRefund = (local, engine) => {
    if (!engine?.available) return { ...local, engine: null, indicative: true, indicativeReason: engine?.reason || null };
    return {
        ...local,
        baseFareTotal: engine.baseFareTotal, taxTotal: engine.taxTotal, penaltyTotal: engine.penaltyTotal,
        refundableTotal: (Number(engine.refundableTotal) || 0) + (Number(local.otherChargesTotal) || 0),
        segments: engine.segments?.length ? engine.segments : local.segments,
        engine, indicative: false, currency: engine.currency,
    };
};

// ── exchange rates ────────────────────────────────────────────────────────────
let ratesState = null;
let ratesRequest = null;
export const fetchExchangeRates = () => {
    if (ratesState?.source === 'pricing') return Promise.resolve(ratesState);
    if (!ratesRequest) {
        ratesRequest = fetch(`${API_URL}/pricing/exchange-rates`)
            .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
            .then((data) => { ratesState = data; setExchangeRates(data.rates || {}); return data; })
            .catch(() => ratesState || { base: 'BDT', rates: { BDT: { rate: 1, decimals: 0 } }, source: 'unavailable' })
            .finally(() => { ratesRequest = null; });
    }
    return ratesRequest;
};
fetchExchangeRates();

export const useExchangeRates = () => {
    const [state, setState] = useState(ratesState || { base: 'BDT', rates: { BDT: { rate: 1, decimals: 0 } }, source: 'loading' });
    useEffect(() => {
        let cancelled = false;
        fetchExchangeRates().then((data) => { if (!cancelled) setState(data); });
        return () => { cancelled = true; };
    }, []);
    return state;
};

// `amount` from one currency to another through BDT (rates = BDT per 1 unit); null when a rate is unknown.
export const convertAmount = (amount, from, to, rates) => {
    if (from === to) return Number(amount) || 0;
    const a = rates?.[from]?.rate;
    const b = rates?.[to]?.rate;
    if (!a || !b) return null;
    const d = rates?.[to]?.decimals ?? currencyDecimals(to);
    return Math.round(((Number(amount) || 0) * a / b) * 10 ** d) / 10 ** d;
};
