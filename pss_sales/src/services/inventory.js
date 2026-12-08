// Live flights and airports from the Inventory module, via the Sales API (/inventory/*).
//
// Each journey has the shape the flight-selection screens use (id, depart, arrive, duration, stopover,
// segments[{ from, to, depart, arrive, flightNo, aircraft, rbdAvailability }]) plus live data: seats left
// (`available`), sale `status` ('OPEN' | 'SOLD_OUT' | 'SALES_CLOSED'), and per segment `rbds`
// [{ code: 'K9', rbd: 'K', cabinCode, label, available }], `inventoryFlightId` (e.g. BS116-2026-09-29, what
// the Sales API sells seats on), `distanceKm`, `international` and `idDocument`.
// Prices come from the Pricing module with the search: `journey.prices[rbd]`, `segment.rbds[].price` and
// `journey.pricing` (see services/pricing.js for reading them).
import { useEffect, useState } from 'react';
import { API_URL } from './apiBase';
import { RBD_CLASS_MULTIPLIER, registerRoute, registerAirportCountries } from '../utils/routePricing';
import { paxCounts, pricingChannel } from './pricing';

const cache = new Map();
const SEARCH_CACHE_MS = 15000;

// Distances and domestic/international for every sector we've been shown, so fares and document rules
// (utils/routePricing) come from Inventory's City Pairs instead of guesses.
const remember = (flights) => {
    (flights || []).forEach((f) => (f.segments || []).forEach((s) => registerRoute(s.from, s.to, s.distanceKm, s.international)));
};

// `passengers` ({ adults, children, infants }), `currency` and `channel` are what Pricing prices the results for.
export const fetchInventoryFlights = async (origin, destination, date, { passengers, currency = 'BDT', channel } = {}) => {
    const pax = paxCounts(passengers);
    const ch = channel || pricingChannel();
    const key = `${origin}-${destination}-${date}-${pax.adults}/${pax.children}/${pax.infants}-${currency}-${ch}`;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < SEARCH_CACHE_MS) return hit.flights;
    const params = new URLSearchParams({
        origin, destination, date, adults: String(pax.adults), children: String(pax.children), infants: String(pax.infants), currency, channel: ch,
    });
    const response = await fetch(`${API_URL}/inventory/flights?${params}`);
    if (!response.ok) throw new Error(`Inventory flights: HTTP ${response.status}`);
    const flights = await response.json();
    remember(flights);
    cache.set(key, { at: Date.now(), flights });
    return flights;
};

// Forget cached searches (e.g. after a booking changed the seat counts).
export const clearInventoryFlights = () => cache.clear();

// Only journeys that can be sold right now.
export const isBookable = (journey) => journey?.status === 'OPEN' && journey.available > 0;

// Journeys for a route and day (YYYY-MM-DD) from Inventory. `source` is 'loading', 'inventory' or 'error'
// (Sales API or Inventory unreachable; `error` says why). Closed and sold-out journeys are left out unless
// `includeClosed` (for screens that offer a waitlist on them).
export const useInventoryFlights = (origin, destination, date, { includeClosed = false, passengers, currency = 'BDT', channel } = {}) => {
    const [state, setState] = useState({ key: null, flights: [], source: 'loading', error: null });
    const pax = paxCounts(passengers);
    const ch = channel || pricingChannel();
    const key = origin && destination && date
        ? `${String(origin).toUpperCase()}-${String(destination).toUpperCase()}-${date}-${pax.adults}/${pax.children}/${pax.infants}-${currency}-${ch}` : null;
    useEffect(() => {
        if (!key) return undefined;
        let cancelled = false;
        fetchInventoryFlights(String(origin).toUpperCase(), String(destination).toUpperCase(), date, { passengers: pax, currency, channel: ch })
            .then((flights) => { if (!cancelled) setState({ key, flights, source: 'inventory', error: null }); })
            .catch((error) => {
                console.error('Inventory flights unavailable:', error.message);
                if (!cancelled) setState({ key, flights: [], source: 'error', error });
            });
        return () => { cancelled = true; };
    }, [key]);
    if (state.key !== key) return { flights: [], source: 'loading', loading: true, error: null };
    const flights = includeClosed ? state.flights : state.flights.filter(isBookable);
    return { flights, source: state.source, loading: false, error: state.error };
};

// ── Airports ─────────────────────────────────────────────────────────────────
let airportList = null;
let airportRequest = null;
const airportByCode = {};

// Airports Inventory's active schedules serve: [{ code, name, city, country, countryCode }].
export const fetchInventoryAirports = () => {
    if (airportList) return Promise.resolve(airportList);
    if (!airportRequest) {
        airportRequest = fetch(`${API_URL}/inventory/airports`)
            .then((r) => { if (!r.ok) throw new Error(`Inventory airports: HTTP ${r.status}`); return r.json(); })
            .then((list) => {
                airportList = list;
                list.forEach((a) => { airportByCode[a.code] = a; });
                registerAirportCountries(list);
                return list;
            })
            .finally(() => { airportRequest = null; });
    }
    return airportRequest;
};

export const useInventoryAirports = () => {
    const [state, setState] = useState({ airports: airportList || [], loading: !airportList, error: null });
    useEffect(() => {
        if (airportList) return undefined;
        let cancelled = false;
        fetchInventoryAirports()
            .then((airports) => { if (!cancelled) setState({ airports, loading: false, error: null }); })
            .catch((error) => { if (!cancelled) setState({ airports: [], loading: false, error }); });
        return () => { cancelled = true; };
    }, []);
    return state;
};

// Names for screens that label an airport code. Loaded once; codes not (yet) known fall back to the code.
fetchInventoryAirports().catch(() => {});
const titleCase = (s) => String(s || '').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
export const airportName = (code) => (airportByCode[code] ? titleCase(airportByCode[code].name) : `${code} Airport`);
export const airportCity = (code) => (airportByCode[code] ? airportByCode[code].city : code);
export const airportLabel = (code) => (airportByCode[code] ? `${code} (${airportByCode[code].city})` : code);

// ── RBDs ─────────────────────────────────────────────────────────────────────
const mult = (letter) => {
    const code = Object.keys(RBD_CLASS_MULTIPLIER).find((c) => c[0] === letter);
    return code ? RBD_CLASS_MULTIPLIER[code] : 1;
};
// Dearest first by Pricing's adult fare for the class on this segment; classes without a price by the display order.
const priceRank = (r) => (r.price?.available ? 1000 + Number(r.price.adult || 0) : RBD_CLASS_MULTIPLIER[r.code] ?? mult(r.rbd));

// RBD codes with seats (and a fare, once priced) on a live segment, dearest first (cheapest last, as the screens list them).
// `demoCodes` / `demoAvailability` are only used for a segment without live RBDs.
export const rbdCodesFor = (seg, demoCodes = [], demoAvailability) => {
    if (seg?.rbds) {
        return seg.rbds.filter((r) => r.available > 0 && r.price?.available !== false).sort((a, b) => priceRank(b) - priceRank(a)).map((r) => r.code);
    }
    const avail = seg?.rbdAvailability || demoAvailability || {};
    return demoCodes.filter((code) => avail[code]);
};

// The RBD selected before the agent picks one: the cheapest live RBD with seats, else `fallback`.
export const defaultRbdFor = (seg, fallback) => {
    const codes = seg?.rbds ? rbdCodesFor(seg) : [];
    return codes.length ? codes[codes.length - 1] : fallback;
};

// Live label for an RBD code on a segment ("Economy Flex"), if Inventory named it.
export const rbdLabelFor = (seg, code) => seg?.rbds?.find((r) => r.code === code)?.label;

// Seats per journey id, in the shape of utils/waitlist.js getRouteSeatAvailability().
export const seatAvailabilityOf = (flights) => {
    const map = {};
    (flights || []).forEach((f) => {
        if (f.source === 'inventory') map[f.id] = { flightNumber: f.id, capacity: f.capacity, available: isBookable(f) ? f.available : 0, status: f.status };
    });
    return map;
};

// Extra fields a flight-selection screen adds to each selected segment so the booking can sell
// the seats in Inventory (see inventoryPnrSegments in services/api.js).
export const inventorySegmentFields = (seg, rbd) => (seg?.inventoryFlightId ? {
    inventoryFlightId: seg.inventoryFlightId,
    cabinCode: seg.rbds?.find((r) => r.code === rbd)?.cabinCode,
    departDate: seg.departDate,
    arriveDate: seg.arriveDate,
    legDuration: seg.duration,
    via: seg.via?.length ? seg.via : undefined,
    departureTerminal: seg.departureTerminal || undefined,
    arrivalTerminal: seg.arrivalTerminal || undefined,
    distanceKm: seg.distanceKm,
    international: seg.international,
} : {});

// ── Ancillaries and SSRs ─────────────────────────────────────────────────────
const catalogCache = new Map();
const CATALOG_CACHE_MS = 60000;
const cachedJson = async (key, url) => {
    const hit = catalogCache.get(key);
    if (hit && Date.now() - hit.at < CATALOG_CACHE_MS) return hit.data;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Inventory catalogue: HTTP ${response.status}`);
    const data = await response.json();
    catalogCache.set(key, { at: Date.now(), data });
    return data;
};

// Passenger type code for Inventory's ancillary rules.
export const paxTypeCode = (type) => ({ adult: 'ADT', child: 'CHD', infant: 'INF' }[String(type || '').toLowerCase()] || '');

// Inventory's ancillary catalogue for a sector: [{ id, name, kind, groupLabel, items: [{ id, code, name,
// description, price, currency, imageUrl, tags, attributes, maxPieces, bookable, reason, closesAt }] }].
// `segment` is a PNR segment ({ origin, destination, date, time }); `passengerType` 'ADT' | 'CHD' | 'INF'.
// Items come from Inventory, prices from Pricing (`priceSource: 'pricing'`), else the catalogue price with a `priceNote`.
export const fetchAncillaryCatalog = (segment, passengerType = '', { currency = 'BDT', channel } = {}) => {
    const params = new URLSearchParams({
        origin: segment?.origin || '', destination: segment?.destination || '',
        date: isoDay(segment?.date), time: String(segment?.time || '').split(/\s*-\s*/)[0].slice(0, 5), passengerType,
        currency: currency || 'BDT', channel: channel || pricingChannel(),
    });
    return cachedJson(`anc-${params}`, `${API_URL}/inventory/ancillaries?${params}`);
};

// SSR codes with descriptions, grouped as in Inventory's SSR Management: { groups: [{ name, description, codes: [{ code, description }] }], codes },
// each code with its Pricing price (`price`, `currency`, `priced`; most SSRs are free).
export const fetchSsrCatalog = ({ origin = '', destination = '', currency = 'BDT', channel } = {}) => {
    const params = new URLSearchParams({ origin, destination, currency: currency || 'BDT', channel: channel || pricingChannel() });
    return cachedJson(`ssrs-${params}`, `${API_URL}/inventory/ssrs?${params}`);
};

const MONTH_INDEX = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
// PNR segment dates come as 2026-10-01 or "01 Oct 2026".
const isoDay = (raw) => {
    const s = String(raw || '').trim();
    const iso = s.match(/^\d{4}-\d{2}-\d{2}/);
    if (iso) return iso[0];
    const m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})[A-Za-z]*\s+(\d{2,4})$/);
    if (!m || !MONTH_INDEX[m[2].toLowerCase()]) return '';
    const year = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${year}-${String(MONTH_INDEX[m[2].toLowerCase()]).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
};

const useLoaded = (load, deps) => {
    const [state, setState] = useState({ data: null, loading: true, error: null });
    useEffect(() => {
        let cancelled = false;
        setState((prev) => ({ ...prev, loading: true, error: null }));
        load()
            .then((data) => { if (!cancelled) setState({ data, loading: false, error: null }); })
            .catch((error) => { if (!cancelled) setState({ data: null, loading: false, error }); });
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);
    return state;
};

export const useAncillaryCatalog = (segment, passengerType = '', { currency = 'BDT' } = {}) => {
    const key = `${segment?.origin}-${segment?.destination}-${segment?.date}-${segment?.time}-${passengerType}-${currency}`;
    const { data, loading, error } = useLoaded(() => (segment ? fetchAncillaryCatalog(segment, passengerType, { currency }) : Promise.resolve([])), [key]);
    return { categories: data || [], loading, error };
};

// SSR codes (and their Pricing prices for the sector / currency, when given).
export const useSsrCatalog = ({ origin = '', destination = '', currency = 'BDT' } = {}) => {
    const { data, loading, error } = useLoaded(() => fetchSsrCatalog({ origin, destination, currency }), [`${origin}-${destination}-${currency}`]);
    return { groups: data?.groups || [], codes: data?.codes || [], loading, error, pricingNote: data?.pricingNote || null };
};
