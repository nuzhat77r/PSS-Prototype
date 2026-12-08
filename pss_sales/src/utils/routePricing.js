// RBD labels, fare-rule texts, airport countries and currency formatting shared by the booking screens.
//
// Fares are NOT computed here any more: every price comes from the Pricing module (services/pricing.js; search
// results carry `journey.prices` / `segment.rbds[].price`). The old formula (distance tier x class multiplier) is
// Pricing's fallback DUMMY_V1, computed server side, and shown with an "Indicative fare" badge.

const BASE_RBD_LABELS = {
    F10: 'First Class Premium',
    A2: 'Business Flex',
    P9: 'Business Plus',
    CC: 'Business Comfort',
    D100: 'Premium Economy',
    J22: 'Premium Economy Plus',
    I24: 'Premium Economy Flex',
    Y9: 'Economy Flex',
    H9: 'Economy Plus',
    K099: 'Economy Comfort',
    MR: 'Economy MR',
    L9: 'Economy Light',
    G9: 'Economy Green',
    V9: 'Economy Basic',
    S9: 'Economy Saver',
    N0: 'Economy Ultra Saver',
    Q0: 'Economy Budget',
    O9: 'Economy Basic',
    EA: 'Economy Advance',
    T0: 'Economy Tier0',
    UR: 'Economy Unrestricted',
    B9: 'Economy Saver',
    W4: 'Economy Weekday',
    I2: 'Economy Instant',
    Z4: 'Economy Zone',
    X0: 'Economy Extra',
    M9: 'Economy Light',
    Q9: 'Economy Basic',
    T9: 'Economy Basic',
};

// Inventory sends RBDs as NAVS codes: the booking-class letter plus seats left ("K9", "T2").
// Codes this table doesn't list resolve by their letter, so live flights price and label like the rest.
const byLetter = (table) => {
    const first = {};
    Object.keys(table).forEach((code) => { if (!(code[0] in first)) first[code[0]] = table[code]; });
    return (code) => {
        const c = String(code || '').toUpperCase();
        return table[c] ?? first[c[0]];
    };
};
const labelFor = byLetter(BASE_RBD_LABELS);
export const RBD_LABELS = new Proxy(BASE_RBD_LABELS, {
    get: (target, key) => (typeof key === 'string' && /^[A-Z][A-Z0-9]{0,3}$/.test(key) ? labelFor(key) : target[key]),
});

// Display order of the classes (dearest first) when Pricing has no price to sort them by. Not used for amounts.
export const RBD_CLASS_MULTIPLIER = {
    F10: 3.750, A2: 3.500, P9: 3.333, CC: 3.250, D100: 3.167, J22: 3.083, I24: 3.000,
    H9: 2.917, Y9: 2.750, K099: 2.667, MR: 2.583, B9: 2.500, M9: 2.333, Q9: 2.167,
    L9: 1.833, G9: 2.083, V9: 2.000, S9: 1.917, N0: 1.750, Q0: 1.667, T9: 1.667,
    O9: 1.583, EA: 1.500, T0: 1.417, UR: 1.333, W4: 1.250, I2: 1.167, Z4: 1.083, X0: 1.000,
};

// Currencies and their rates (BDT per 1 unit) come from Pricing's exchange rates (services/pricing.js loads them
// and calls setExchangeRates). Until then only BDT is known.
export const CURRENCY_CONFIG = {
    BDT: { rate: 1, decimals: 0 },
};
export const setExchangeRates = (rates) => {
    Object.entries(rates || {}).forEach(([code, r]) => {
        if (r?.rate) CURRENCY_CONFIG[code] = { rate: Number(r.rate), decimals: r.decimals ?? (code === 'BDT' ? 0 : 2) };
    });
};
// A BDT amount in another currency at Pricing's rate (null when the rate isn't known).
export const convertFromBdt = (baseBdt, currencyCode = 'BDT') => {
    const config = CURRENCY_CONFIG[currencyCode];
    return config ? (Number(baseBdt) || 0) / config.rate : null;
};
export const formatPrice = (baseBdt, currencyCode = 'BDT') => {
    const config = CURRENCY_CONFIG[currencyCode] || CURRENCY_CONFIG.BDT;
    const value = (Number(baseBdt) || 0) / config.rate;
    return value.toLocaleString('en-US', { minimumFractionDigits: config.decimals, maximumFractionDigits: config.decimals });
};

// Airport code -> country, just enough coverage for the routes this app offers before Inventory's
// airports are loaded, used to flag a sector as international (passport/visa
// required) vs. domestic. Unlisted codes default to Bangladesh so an unrecognized
// domestic hop doesn't get mistakenly treated as international.
export const AIRPORT_COUNTRY = {
    DAC: 'BD', CXB: 'BD', CGP: 'BD', JSR: 'BD', ZYL: 'BD', SPD: 'BD', RJH: 'BD',
    BKK: 'TH', HAN: 'VN', SGN: 'VN', SIN: 'SG', CGK: 'ID', KUL: 'MY', MNL: 'PH',
    DXB: 'AE', JED: 'SA', RUH: 'SA', LHR: 'GB', JFK: 'US',
};

// ── Live route data from Inventory ───────────────────────────────────────────
// services/inventory.js registers every sector it's shown (distance from City Pairs, domestic or
// international) and every airport's country. Kept in localStorage so a reloaded page shows the same.
const ROUTES_KEY = 'pss.inventoryRoutes';
const loadRoutes = () => {
    try { return JSON.parse(window.localStorage.getItem(ROUTES_KEY) || '{}'); } catch { return {}; }
};
const liveRoutes = typeof window === 'undefined' ? {} : loadRoutes();
const routeKey = (o, d) => [String(o || '').trim().toUpperCase(), String(d || '').trim().toUpperCase()].sort().join('-');

export const registerRoute = (origin, destination, distanceKm, international) => {
    if (!origin || !destination) return;
    const key = routeKey(origin, destination);
    const next = { km: distanceKm || liveRoutes[key]?.km, international: international ?? liveRoutes[key]?.international };
    if (liveRoutes[key]?.km === next.km && liveRoutes[key]?.international === next.international) return;
    liveRoutes[key] = next;
    try { window.localStorage.setItem(ROUTES_KEY, JSON.stringify(liveRoutes)); } catch { /* storage unavailable */ }
};

export const registerAirportCountries = (airports) => {
    (airports || []).forEach((a) => { if (a.code && a.countryCode) AIRPORT_COUNTRY[a.code] = a.countryCode; });
};

export const getAirportCountry = (code) => AIRPORT_COUNTRY[String(code || '').trim().toUpperCase()] || 'BD';

// A sector is international when Inventory's City Pairs say so, or its airports are in different countries.
export const isInternationalSector = (origin, destination) => (
    liveRoutes[routeKey(origin, destination)]?.international
    ?? getAirportCountry(origin) !== getAirportCountry(destination)
);

// True if ANY segment in the itinerary crosses a border — used to gate passport/visa
// (API/DOCS) requirements for the whole booking.
export const isInternationalItinerary = (segmentsList = []) => (
    (segmentsList || []).some((seg) => isInternationalSector(seg?.origin, seg?.destination))
);

// Fare-rule text is unified by class letter (first character of the RBD code) so every
// screen shows the same policy wording for the same class instead of three different phrasings.
const FARE_RULE_LINES_BY_CLASS = {
    F: ['Fully refundable', 'Free date/route change', 'Priority baggage, 40kg allowance'],
    A: ['Fully refundable', 'Free date/route change', '32kg baggage allowance'],
    P: ['Refundable with fee', 'Free date change', '30kg baggage allowance'],
    C: ['Refundable with fee', 'Free date change', '30kg baggage allowance'],
    D: ['Refundable with fee', 'Changes allowed with fee', '25kg baggage allowance'],
    J: ['Refundable with fee', 'Changes allowed with fee', '25kg baggage allowance'],
    I: ['Refundable with fee', 'Changes allowed with fee', '25kg baggage allowance'],
    Y: ['Fully refundable', 'Changes allowed free of charge', '25kg baggage allowance'],
    H: ['Refundable with fee', 'Changes allowed with fee', '25kg baggage allowance'],
    K: ['Non-refundable', 'Changes allowed with fee', '20kg baggage allowance'],
    M: ['Non-refundable', 'Changes allowed with fee', '20kg baggage allowance'],
    L: ['Non-refundable', 'Changes not allowed', '15kg baggage allowance'],
    G: ['Non-refundable', 'Changes allowed with fee', '20kg baggage allowance'],
    V: ['Non-refundable', 'Changes not allowed', '15kg baggage allowance'],
    S: ['Non-refundable', 'Changes allowed with fee', '15kg baggage allowance'],
    N: ['Non-refundable', 'Changes not allowed', '15kg baggage allowance'],
    Q: ['Non-refundable', 'Changes not allowed', '10kg baggage allowance'],
    O: ['Non-refundable', 'Changes not allowed', '10kg baggage allowance'],
    E: ['Non-refundable', 'Changes not allowed', '10kg baggage allowance'],
    T: ['Non-refundable', 'No changes, no refund', '10kg baggage allowance'],
    U: ['Fully refundable', 'Changes allowed free of charge', '20kg baggage allowance'],
    B: ['Non-refundable', 'Changes allowed with fee', '20kg baggage allowance'],
    W: ['Non-refundable', 'Changes not allowed', '10kg baggage allowance'],
    Z: ['Non-refundable', 'Changes not allowed', '7kg baggage allowance (cabin only)'],
    X: ['Non-refundable', 'Changes not allowed', '10kg baggage allowance'],
};
// Free baggage of the fare filed in Pricing, from a search price (`segment.rbds[].price` / `journey.prices[rbd]`):
// { allowance, unit: 'KG' | 'PC' } or null when Pricing sent none (no fare filed, indicative price, older Pricing).
export const pricedBaggage = (price) => {
    const bag = price && !price.fallback ? price.baggage : null;
    const allowance = Number(bag?.allowance);
    if (!bag || bag.allowance == null || !Number.isFinite(allowance)) return null;
    return { allowance, unit: String(bag.unit || 'KG').toUpperCase() === 'PC' ? 'PC' : 'KG' };
};
const baggageText = (bag) => (bag.unit === 'PC' ? `${bag.allowance} piece${bag.allowance === 1 ? '' : 's'}` : `${bag.allowance}kg`);
// A fare filed in Pricing whose baggage allowance was left empty (Pricing answered `baggage: null`): shown as such
// rather than with the class wording's allowance, so a missing "Wt allow." on Fares Setup is noticed.
const baggageNotFiled = (price) => Boolean(price && price.available && !price.fallback && 'baggage' in price && !pricedBaggage(price));

// Fare conditions for a class. With `price` (the class's search price from Pricing) the refund, change and baggage
// lines follow the fare actually filed in Pricing; the wording table above is only used for what Pricing did not say.
export const getFareRuleLines = (rbdOrClass, price) => {
    const code = String(rbdOrClass || '').trim().toUpperCase().charAt(0);
    const lines = [...(FARE_RULE_LINES_BY_CLASS[code] || ['Non-refundable', 'Changes allowed with fee', 'No refund for no-show'])];
    if (!price || price.fallback || !price.available) return lines;
    if (typeof price.refundable === 'boolean') lines[0] = price.refundable ? 'Refundable (fees per fare rules)' : 'Non-refundable';
    if (typeof price.changeable === 'boolean') lines[1] = price.changeable ? 'Changes allowed (fees per fare rules)' : 'Changes not allowed';
    const bag = pricedBaggage(price);
    if (bag || baggageNotFiled(price)) {
        const text = bag ? `${baggageText(bag)} baggage allowance` : 'No baggage allowance filed for this fare';
        const at = lines.findIndex((line) => /baggage|allowance/i.test(line));
        if (at >= 0) lines[at] = text; else lines.push(text);
    }
    return lines;
};

// The included baggage allowance as a number (kg), for the baggage-upsell UI. With `price`, the allowance filed in
// Pricing wins; otherwise it is parsed from the class wording above (10kg for an unlisted class).
export const getBaggageAllowanceKg = (rbdOrClass, price) => {
    const bag = pricedBaggage(price);
    if (bag && bag.unit === 'KG') return bag.allowance;
    if (baggageNotFiled(price)) return 0;
    const lines = getFareRuleLines(rbdOrClass);
    const bagLine = lines.find((line) => /baggage/i.test(line));
    const match = bagLine && bagLine.match(/(\d+)\s*kg/i);
    return match ? Number(match[1]) : 10;
};

// The included allowance as display text: "20kg", or "2 pieces" for a piece-concept fare filed in Pricing.
export const getBaggageAllowanceText = (rbdOrClass, price) => {
    const bag = pricedBaggage(price);
    if (bag) return baggageText(bag);
    if (baggageNotFiled(price)) return 'No baggage filed';
    return `${getBaggageAllowanceKg(rbdOrClass)}kg`;
};

// A fare-condition line that restricts the passenger (red cross rather than green tick).
export const isRestrictiveRuleLine = (line) => /\bno\b|non-|\bnot\b/i.test(String(line || ''));
