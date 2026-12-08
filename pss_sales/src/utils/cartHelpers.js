import { inventoryLegs } from '../services/api';

// Shared cart/order helpers used by both BookingManagement.jsx (embedded views) and
// CartPage.jsx (the standalone per-booking cart page) — kept in one place so the two never
// drift on what a cart item/kind/refund calculation means.

export const ANCILLARY_UNIT_PRICE_BY_TYPE = {
    Baggage: 2000,
    Meals: 600,
    Seat: 800,
    Lounge: 2500,
};

// A flight can reach the cart before a passenger's identity is fully filled in (a fresh booking,
// or a brand-new passenger added via "Add Flight") — this is the one shared rule for whether
// checkout may proceed for them: real first/last name plus a date of birth.
export const isPassengerComplete = (p) => !!(p?.firstName?.trim() && p?.lastName?.trim() && p?.dob);

// Route summary ("Dhaka to Rajshahi, Dhaka to Cox's Bazar") and fare/tax split for one PNR's
// FARE item — pulled from its real segments/fareBreakdown, not just the flat amount the cart
// item itself carries. Shared by CartPage.jsx's global and per-PNR cart views.
export const getRouteSummary = (pnrData) => {
    const segs = pnrData?.segments || [];
    if (!segs.length) return null;
    return segs.map((s) => s.route || `${s.origin || '?'} - ${s.destination || '?'}`).join(', ');
};
export const getFareTaxBreakdown = (pnrData) => {
    const segs = pnrData?.fareBreakdown?.segments || [];
    let fare = 0, tax = 0;
    segs.forEach((s) => (s.passengers || []).forEach((p) => { fare += Number(p.fare) || 0; tax += Number(p.tax) || 0; }));
    return { fare, tax };
};
// Same idea for an ADD_FLIGHT item — it already carries its own route/unit-fares, it just needs
// the referenced PNR's passenger list to resolve `source: 'existing'` entries' passenger type.
export const getAddFlightRouteSummary = (item) => `${item.flightData?.origin || '?'} to ${item.flightData?.destination || '?'}`;
export const getAddFlightBreakdown = (item, pnrData) => {
    const uf = item.unitFares || {};
    const list = item.passengerList || [];
    let fare = 0;
    list.forEach((entry) => {
        const type = entry.source === 'existing' ? (pnrData?.passengers?.[entry.existingIndex]?.type || 'Adult') : (entry.type || 'Adult');
        fare += type === 'Child' ? (uf.child ?? uf.adult ?? 0) : type === 'Infant' ? (uf.infant ?? 0) : (uf.adult ?? 0);
    });
    return { fare, tax: (uf.tax || 0) * list.length };
};

export const generateETicketNumber = () => {
    const prefix = '176';
    const tail = String(Math.floor(Math.random() * 1_000_000_0000)).padStart(10, '0');
    return `${prefix}${tail}`;
};

export const generateCouponNumber = () => String(Math.floor(Math.random() * 9000) + 1000);

export const generateEmdCode = () => {
    const prefix = 'EMD';
    const tail = String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0');
    return `${prefix}${tail}`;
};

// One id per completed cart checkout — stamped across every item created/updated in that
// checkout (ticket, ancillaries, EMDs, SSRs, refund) so they can all be traced back to the
// single confirmed payment that produced them.
export const generateBookingId = () => {
    const prefix = 'BK';
    const tail = String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0');
    return `${prefix}${tail}`;
};

// Normalizes a PNR's raw `segments`/route fields into the display shape used across the app.
// A PNR segment's Inventory data (flight, cabin, legs, terminals, distance). Screens that rebuild segments
// keep it, so saving the PNR still sells the same flights and seats.
const INVENTORY_FIELDS = ['arrivalTime', 'arrivalDate', 'departureTerminal', 'arrivalTerminal', 'inventoryFlightId', 'cabinCode', 'legs', 'distanceKm', 'international', 'via'];
export const inventoryFieldsOf = (seg) => Object.fromEntries(INVENTORY_FIELDS.filter((k) => seg?.[k] !== undefined && seg[k] !== '').map((k) => [k, seg[k]]));

export const normalizeSegments = (pnrData) => {
    if (pnrData?.segments?.length) {
        return pnrData.segments.map((seg) => ({
            id: seg.id || seg.segmentId || seg.code,
            route: seg.route || `${seg.origin || ''} - ${seg.destination || ''}`,
            date: seg.date,
            time: seg.time || 'TBD',
            flightNumber: seg.flightNumber || seg.flightNo || '',
            duration: seg.duration || '',
            class: seg.class || 'Economy',
            status: seg.status || '',
            origin: seg.origin || '',
            destination: seg.destination || '',
            aircraft: seg.aircraft || '',
            // Present only on a passenger-scoped ADD_FLIGHT segment; absent means "everyone."
            passengerIndexes: seg.passengerIndexes,
            // Inventory data: kept so saving the PNR still sells the same flights and seats.
            ...inventoryFieldsOf(seg),
        }));
    }
    if (pnrData?.route) {
        const [origin, destination] = pnrData.route.split(/[-–]/).map((s) => s.trim());
        return [{ id: 'SEG1', route: pnrData.route, date: pnrData.date, time: 'TBD', origin, destination }];
    }
    return [];
};

// Builds a Map of fare-breakdown segment → { passengers: [{fare, tax, name}] }, keyed the same
// way `normalizeSegments`/coupons key their `segmentKey` (segmentId/id/code/route).
export const buildFareBreakdownBySegment = (pnrData) => {
    const map = new Map();
    (pnrData?.fareBreakdown?.segments || []).forEach((seg) => {
        const key = seg.segmentId || seg.id || seg.code || seg.route;
        if (key) map.set(key, seg);
    });
    return map;
};

// Pure (non-closure) version of the penalty lookup — the fare rule captured on the ORIGINAL
// booking (pnrData.fareRules) wins over whatever the current fare-rule config says, so a
// customer keeps the policy they booked under even if it's since changed. The Sales API fills
// fareRules from the Pricing quote's penalties (refundPenalty / reissuePenalty per segment, in the PNR
// currency); the cart asks the engine itself first (/refund-quote, /reissue-quote) and only uses this
// when Pricing can't be asked. `kind` is 'REFUND' or 'REISSUE'.
export const getSegmentPenalty = (pnrData, segmentKey, baseFareTotal, rerouteContext = null, kind = 'REFUND') => {
    const rules = pnrData?.fareRules?.segments || [];
    const match = rules.find((rule) => rule.segmentId === segmentKey || rule.id === segmentKey || rule.route === segmentKey);
    if (match) {
        const own = kind === 'REISSUE' ? match.reissuePenalty : match.refundPenalty;
        if (own !== undefined && own !== null) return Number(own) || 0;
        if (match.penaltyType === 'amount') return Number(match.penaltyValue) || 0;
        if (match.penaltyType === 'percent') return baseFareTotal * ((Number(match.penaltyValue) || 0) / 100);
    }
    // Only an old booking without Pricing penalties gets here: Pricing's DUMMY_V1 penalty (BDT 2,500 / USD 50).
    const fallbackPenalty = pnrData?.currency === 'USD' ? 50 : 2500;
    return rerouteContext ? (rerouteContext.penalty || fallbackPenalty) : fallbackPenalty;
};

// Splices the newly-picked replacement flight into an already-fetched PNR's segments while a
// reroute is in progress (rerouteContext + flightSelectionData both set) — same substitution
// BookingManagement.jsx's own `segments` memo does, trimmed to the "PNR already exists" case
// (CartPage only ever operates on a PNR that's already been fetched, never a fresh in-progress
// booking search, so the pre-PNR fallback branches aren't needed here).
export const computeSegmentsWithReroute = (pnrData, rerouteContext, flightSelectionData, searchData) => {
    const baseSegments = normalizeSegments(pnrData);
    if (!rerouteContext || !flightSelectionData) return baseSegments;

    // The flight-selection screens' onContinue payload carries the real route/time per leg in
    // `selectedSegments[]` — `selectedFlight` is just the raw flight-card object (id/duration/
    // aircraft), it never has origin/destination itself.
    const newFlight = flightSelectionData.selectedFlight || flightSelectionData;
    const newLegs = flightSelectionData.selectedSegments || [];
    const firstLeg = newLegs[0] || {};
    const lastLeg = newLegs[newLegs.length - 1] || firstLeg;
    const origin = firstLeg.origin || newFlight.origin || searchData?.route?.origin;
    const destination = lastLeg.destination || newFlight.destination || searchData?.route?.destination;
    const newSeg = {
        id: `NEWSEG-${Date.now()}`,
        route: `${origin || '?'} - ${destination || '?'}`,
        date: firstLeg.date || newFlight.date || searchData?.date,
        time: `${firstLeg.depart || newFlight.departure || newFlight.departureTime || ''} - ${lastLeg.arrive || newFlight.arrival || newFlight.arrivalTime || ''}`,
        flightNumber: firstLeg.flightNumber || newFlight.flightNumber || newFlight.flightNo || '',
        duration: newFlight.duration || '',
        class: firstLeg.rbd || newFlight.class || 'Economy',
        status: 'HK',
        origin, destination,
        // The flights behind this journey, which the Sales API sells in Inventory.
        legs: inventoryLegs(newLegs),
    };
    const updatedSegments = [...baseSegments];
    if (rerouteContext.isAddition) {
        // "Add Flight" — append a brand new leg rather than replacing an existing one.
        updatedSegments.push(newSeg);
    } else if (rerouteContext.deletedSegmentIndex >= 0 && rerouteContext.deletedSegmentIndex < updatedSegments.length) {
        updatedSegments[rerouteContext.deletedSegmentIndex] = newSeg;
    }
    return updatedSegments;
};

export const CART_KIND_LABELS = {
    FARE: 'Fare', ANCILLARY: 'Ancillary', SSR: 'Free SSR', REFUND: 'Refund', REROUTE: 'Reroute',
    ANCILLARY_REFUND: 'Ancillary Refund', SSR_REMOVE: 'SSR Removal', SPLIT: 'Split PNR',
    ADD_FLIGHT: 'New Flight',
};

export const CART_KIND_BADGE_CLASS = {
    FARE: 'bg-indigo-50 text-indigo-700',
    ANCILLARY: 'bg-blue-50 text-blue-700',
    SSR: 'bg-emerald-50 text-emerald-700',
    REFUND: 'bg-rose-50 text-rose-700',
    REROUTE: 'bg-amber-50 text-amber-700',
    ANCILLARY_REFUND: 'bg-rose-50 text-rose-700',
    SSR_REMOVE: 'bg-slate-100 text-slate-600',
    SPLIT: 'bg-purple-50 text-purple-700',
    ADD_FLIGHT: 'bg-teal-50 text-teal-700',
};

// 6-char PNR code generator — shared by the Split-PNR flow and by Add-Flight's own new-PNR
// creation (both "spawn a sibling PNR from within a cart checkout").
export const generatePnrCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let pnr = '';
    for (let i = 0; i < 6; i++) pnr += chars.charAt(Math.floor(Math.random() * chars.length));
    return pnr;
};

// Builds the new segment for one ADD_FLIGHT cart item — `passengerIndexes` is the one addition
// to the segment shape: a segment with no `passengerIndexes` (every pre-existing segment) is
// treated as "applies to everyone" everywhere it's read, so this stays backward compatible.
export const buildAddFlightSegment = (flightData, passengerIndexes) => ({
    id: `NEWSEG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    route: `${flightData?.origin || '?'} - ${flightData?.destination || '?'}`,
    date: flightData?.date,
    time: flightData?.time || 'TBD',
    flightNumber: flightData?.flightNumber || '',
    duration: flightData?.duration || '',
    class: flightData?.class || 'Economy',
    status: 'HK',
    origin: flightData?.origin || '',
    destination: flightData?.destination || '',
    passengerIndexes,
    ...(flightData?.legs ? { legs: flightData.legs } : {}),
});

// The `fareBreakdown.segments[]` entry for a newly added, passenger-scoped segment — same shape
// `buildFareBreakdownBySegment` already expects, just built from the chosen subset instead of
// the whole PNR party, with fare/tax picked from the new flight's own per-type unit prices.
export const buildAddFlightFareBreakdownSegment = (segment, allPassengers, passengerIndexes, unitFares = {}) => ({
    segmentId: segment.id,
    route: segment.route,
    passengers: (passengerIndexes || []).map((idx) => {
        const p = allPassengers[idx] || {};
        const type = p.type || 'Adult';
        const fare = type === 'Child' ? (unitFares.child ?? unitFares.adult ?? 0)
            : type === 'Infant' ? (unitFares.infant ?? 0)
                : (unitFares.adult ?? 0);
        return {
            passengerId: idx,
            name: `${p.firstName || ''} ${p.lastName || ''}`.trim() || `Passenger ${idx + 1}`,
            type,
            fare,
            tax: unitFares.tax ?? 0,
        };
    }),
});

// Builds one ticket coupon per (passenger, segment) pair — scoped by each segment's own
// `passengerIndexes` when present (an ADD_FLIGHT leg covering only some of the party), defaulting
// to every passenger for a segment that doesn't carry that field (every ordinary/pre-existing
// segment). Replaces the old unconditional "every passenger x every segment" cross-product so a
// passenger left off an added flight doesn't get a coupon for it.
export const buildCouponsForSegments = (passengers, segments, ticketNumbers = []) => {
    const coupons = [];
    (segments || []).forEach((seg, sIdx) => {
        const segmentKey = seg.id || seg.route || `SEG${sIdx + 1}`;
        const scopedIndexes = Array.isArray(seg.passengerIndexes) && seg.passengerIndexes.length
            ? seg.passengerIndexes
            : (passengers || []).map((_, i) => i);
        scopedIndexes.forEach((pIdx) => {
            const p = passengers[pIdx];
            if (!p) return;
            const passengerTicket = ticketNumbers[pIdx] || generateETicketNumber();
            coupons.push({
                id: `C-${pIdx}-${sIdx}-${passengerTicket}`,
                ticketNumber: passengerTicket,
                couponNumber: `${generateCouponNumber()}${sIdx + 1}`,
                passengerIndex: pIdx,
                passengerName: `${p.firstName || ''} ${p.lastName || ''}`.trim() || `Passenger ${pIdx + 1}`,
                passengerType: p.type || '-',
                segmentKey,
                route: seg.route,
            });
        });
    });
    return coupons;
};

// "Add Flight" from the cart is an independent shopping-cart purchase — it becomes its OWN new
// PNR (not a segment bolted onto the original), carrying only the passengers chosen for it
// (existing PNR passengers copied in, or brand-new ones), sharing the checkout's Booking ID and
// pointing back at the original via `parentPnr` (same shape Split-PNR's child records use).
export const buildAddFlightChildPnr = ({ originalPnrData, item, bookingId }) => {
    const childPassengers = (item.passengerList || []).map((entry) => (
        entry.source === 'existing'
            ? { ...(originalPnrData?.passengers?.[entry.existingIndex] || {}) }
            : { firstName: entry.firstName || '', lastName: entry.lastName || '', title: entry.title || 'MR', type: entry.type || 'Adult' }
    ));
    const allIndexes = childPassengers.map((_, i) => i);
    const segment = buildAddFlightSegment(item.flightData, allIndexes);
    const fareSegment = buildAddFlightFareBreakdownSegment(segment, childPassengers, allIndexes, item.unitFares);
    const ticketNumbers = childPassengers.map(() => generateETicketNumber());
    const couponNumbers = childPassengers.map(() => generateCouponNumber());
    const passengersWithCoupon = childPassengers.map((p, idx) => ({ ...p, couponNumber: couponNumbers[idx] }));
    const coupons = buildCouponsForSegments(passengersWithCoupon, [segment], ticketNumbers);
    const issuedOn = new Date().toISOString().split('T')[0];
    const now = new Date().toISOString();
    return {
        pnr: generatePnrCode(),
        parentPnr: originalPnrData?.pnr || null,
        bookingId,
        status: 'TICKETED',
        segments: [segment],
        fareBreakdown: { segments: [fareSegment] },
        passengers: passengersWithCoupon,
        totalAmount: Number(item.amount) || 0,
        currency: originalPnrData?.currency,
        coupons,
        eticket: { ticketNumber: ticketNumbers[0], ticketNumbers, couponNumbers, status: 'Issued', issuedOn, bookingId },
        contactInfo: originalPnrData?.contactInfo,
        contactDetails: originalPnrData?.contactDetails,
        createdAt: now,
        updatedAt: now,
        bookingHistory: [{
            type: 'PNR_CREATED', action: 'PNR Created via Add Flight',
            description: `PNR created from an independently added flight in ${originalPnrData?.pnr || 'a booking'}'s cart`,
            timestamp: now, performedBy: 'System', role: 'SYSTEM',
            details: { 'Parent PNR': originalPnrData?.pnr || '-', 'Booking ID': bookingId },
        }],
    };
};

// The shared "ticket" half of a cart checkout: issues/reissues the ORIGINAL PNR's own fare
// (FARE/REROUTE items) and spawns a brand-new sibling PNR for every ADD_FLIGHT item — never
// merging an added flight's segment/passengers into the original PNR. Pure: returns the patch
// and new-PNR objects for the caller to persist (`updatePnr`/`createPnr`), no API calls here.
export const computeTicketAndAddFlightCheckout = ({ pnrData, currentSegments, cartItems, paymentForm, bookingId }) => {
    const fareItem = cartItems.find((i) => i.kind === 'FARE');
    const rerouteItem = cartItems.find((i) => i.kind === 'REROUTE');
    const ticketItem = fareItem || rerouteItem;
    const addFlightItems = cartItems.filter((i) => i.kind === 'ADD_FLIGHT');
    const childPnrs = addFlightItems.map((item) => buildAddFlightChildPnr({ originalPnrData: pnrData, item, bookingId }));

    if (!ticketItem) {
        return { hasTicketWork: false, ticketPatch: null, childPnrs, ticketNumber: null, ticketTotal: 0 };
    }

    const passengers = pnrData?.passengers || [];
    const currencyCode = pnrData?.currency || 'USD';
    const ticketNumbers = passengers.map(() => generateETicketNumber());
    const ticketNumber = pnrData?.eticket?.ticketNumber || ticketNumbers[0] || generateETicketNumber();
    const couponNumbers = passengers.map((p) => p.couponNumber || generateCouponNumber());
    const issuedOn = new Date().toISOString().split('T')[0];
    const updatedEticket = { ...(pnrData?.eticket || {}), ticketNumber, ticketNumbers, couponNumbers, status: 'Issued', issuedOn, bookingId };
    const updatedPassengers = passengers.map((p, idx) => ({ ...p, couponNumber: p.couponNumber || couponNumbers[idx] }));
    const couponList = buildCouponsForSegments(updatedPassengers, currentSegments, ticketNumbers);
    const ticketTotal = (fareItem?.amount || 0) + (rerouteItem?.amount || 0);
    const paymentRecord = {
        method: (paymentForm?.method || 'Cash').toUpperCase(), issuedOn, place: '-',
        referenceNo: paymentForm?.transactionId || '', currency: currencyCode,
        amountCollected: ticketTotal, totalFare: ticketTotal,
    };
    const updatedItinerary = pnrData?.itinerary ? { ...pnrData.itinerary, segments: currentSegments } : undefined;
    const ticketPatch = {
        status: 'TICKETED', eticket: updatedEticket, passengers: updatedPassengers, coupons: couponList, payment: paymentRecord,
        // A reroute priced by Pricing's /reissue-quote: the Sales API records the REISSUE and adopts the new quote.
        ...(rerouteItem?.raw?.pricingReissue ? { pricingReissue: rerouteItem.raw.pricingReissue } : {}),
        ...(updatedItinerary ? { itinerary: updatedItinerary } : {}),
        ...(pnrData?.segments || currentSegments.length ? { segments: currentSegments } : {}),
    };
    return { hasTicketWork: true, ticketPatch, childPnrs, ticketNumber, ticketTotal };
};

// Pure ancillary-draft expansion (one paid ancillary + one EMD per passenger) — no approval
// queue, additions go straight to cart. Shared by CartPage.jsx's global and per-PNR cart views
// (BookingManagement.jsx keeps its own richer version tied to its ancillary-request queue).
export const expandAncillaryDraft = (draft, currentPassengers, bookingId, paymentForm, currencyCode) => {
    const passengerLabels = Array.isArray(draft.passengers) && draft.passengers.length ? draft.passengers : [draft.passenger].filter(Boolean);
    if (!passengerLabels.length) return { ancillaries: [], emdRecords: [] };
    const perPassengerAmount = Number(draft.amountPerPassenger ?? (Number(draft.unitPrice || 0) * Number(draft.quantity || 1))) || 0;
    const createdAncillaries = passengerLabels.map((label, idx) => {
        const passengerIndex = currentPassengers.findIndex((p) => `${p.firstName || ''} ${p.lastName || ''}`.trim().toLowerCase() === String(label || '').toLowerCase());
        const passengerRef = passengerIndex >= 0 ? currentPassengers[passengerIndex] : null;
        return {
            id: `anc-${Date.now()}-${idx}`,
            type: draft.type, segment: draft.segment, quantity: draft.quantity, unitPrice: draft.unitPrice, remarks: draft.remarks,
            amount: perPassengerAmount, passenger: label,
            paymentMethod: paymentForm.method, transactionId: paymentForm.transactionId || '', bookingId,
            paidAt: new Date().toISOString(), passengerId: passengerRef?.id || null, passengerIndex: passengerIndex >= 0 ? passengerIndex : null,
        };
    });
    const createdEmdRecords = createdAncillaries.map((ancillaryRecord, idx) => ({
        id: `emd-${Date.now()}-${idx}`, code: generateEmdCode(), status: 'ISSUED', type: draft.type || 'Ancillary',
        passenger: ancillaryRecord.passenger, passengerId: ancillaryRecord.passengerId, passengerIndex: ancillaryRecord.passengerIndex,
        segment: draft.segment, amount: ancillaryRecord.amount, currency: currencyCode,
        paymentMethod: paymentForm.method, transactionId: paymentForm.transactionId || '', ancillaryId: ancillaryRecord.id,
        bookingId, issuedOn: new Date().toISOString().split('T')[0],
    }));
    return { ancillaries: createdAncillaries, emdRecords: createdEmdRecords };
};

// The shared "everything else" half of a cart checkout: ancillaries, SSRs (add + remove), and
// refunds. Pure — returns the patch fields for the caller to persist. Shared by CartPage.jsx's
// global and per-PNR cart views (BookingManagement.jsx keeps its own ancillary handling, see
// `expandAncillaryDraft` above, but reuses this for SSR/refund via its own equivalent inline code).
export const computeAncillarySsrRefundPatch = ({ pnrData, cartItems, paymentForm, bookingId }) => {
    const passengers = pnrData?.passengers || [];
    const currencyCode = pnrData?.currency || 'USD';
    const ancillaryItems = cartItems.filter((i) => i.kind === 'ANCILLARY');
    const ssrItems = cartItems.filter((i) => i.kind === 'SSR');
    const refundItem = cartItems.find((i) => i.kind === 'REFUND');
    const ancillaryRefundItems = cartItems.filter((i) => i.kind === 'ANCILLARY_REFUND');
    const ssrRemoveItems = cartItems.filter((i) => i.kind === 'SSR_REMOVE');

    const expanded = ancillaryItems.map((item) => expandAncillaryDraft(item.raw, passengers, bookingId, paymentForm, currencyCode));
    const createdAncillaries = expanded.flatMap((e) => e.ancillaries);
    const createdEmdRecords = expanded.flatMap((e) => e.emdRecords);
    const newSsrRecords = ssrItems.map((item) => ({ ...item.raw, bookingId }));

    const ssrRemoveIds = new Set(ssrRemoveItems.map((item) => item.raw?.ssrId).filter(Boolean));
    const nextSsrs = [...(pnrData?.ssrs || []), ...newSsrRecords].filter((s) => !ssrRemoveIds.has(s.id));
    const refundedEmdIds = new Set(ancillaryRefundItems.map((item) => item.raw?.emdId).filter(Boolean));
    const nextAncillaries = [...(pnrData?.ancillaries || []), ...createdAncillaries];
    const nextEmdRecords = [...(pnrData?.emdRecords || []), ...createdEmdRecords].map((emd) => (
        refundedEmdIds.has(emd.id) ? { ...emd, status: 'REFUNDED', refundedAt: new Date().toISOString() } : emd
    ));

    let refundPatch = {};
    let refundNextStatus = null;
    if (refundItem) {
        const coupons = pnrData?.coupons || [];
        const selectedIds = refundItem.raw?.selectedCouponIds || [];
        const updatedCoupons = coupons.map((c) => (selectedIds.includes(c.id) ? { ...c, status: 'REFUNDED' } : c));
        const anyOpen = updatedCoupons.some((c) => c.status !== 'REFUNDED');
        refundNextStatus = anyOpen ? 'PARTIALLY_REFUNDED' : 'REFUNDED';
        refundPatch = {
            status: refundNextStatus,
            refund: {
                refundedAt: new Date().toISOString(), currency: currencyCode, coupons: updatedCoupons.filter((c) => c.status === 'REFUNDED'), refundableTotal: -refundItem.amount, bookingId,
                // The engine's refund quote the amount came from: the Sales API records the REFUND in Pricing's ledger.
                ...(refundItem.raw?.pricingRefund?.quoteId ? { pricingQuoteId: refundItem.raw.pricingRefund.quoteId, pricingPaxIds: refundItem.raw.pricingRefund.paxIds || [] } : {}),
                ...(refundItem.raw?.indicative ? { indicative: true } : {}),
            },
            coupons: updatedCoupons,
        };
    }

    return {
        patch: { ...refundPatch, ancillaries: nextAncillaries, emdRecords: nextEmdRecords, ssrs: nextSsrs },
        refundNextStatus,
        counts: { ancillaryItems: ancillaryItems.length, ssrItems: ssrItems.length, ancillaryRefundItems: ancillaryRefundItems.length, ssrRemoveItems: ssrRemoveItems.length, refundItem },
    };
};

// Every distinct Booking ID stamped anywhere on this PNR — the PNR's own top-level `bookingId`
// only reflects its most recent checkout, so earlier ones only survive on the items they
// created (ancillaries/EMDs/SSRs) or on the eticket/refund records. Most-recent-looking first
// (reverse insertion order) since `bookingId`s are generated in increasing chronological order.
export const getPnrBookingIds = (pnr) => {
    const ids = new Set();
    const add = (value) => { if (value) ids.add(String(value).toUpperCase()); };
    (pnr?.ancillaries || []).forEach((a) => add(a?.bookingId));
    (pnr?.emdRecords || []).forEach((e) => add(e?.bookingId));
    (pnr?.ssrs || []).forEach((s) => add(s?.bookingId));
    add(pnr?.eticket?.bookingId);
    add(pnr?.refund?.bookingId);
    add(pnr?.bookingId);
    return Array.from(ids).reverse();
};

const resolveSegmentRoute = (pnr, segmentKey) => {
    const seg = (pnr?.segments || []).find((s) => s?.id === segmentKey);
    if (seg) return seg.route || `${seg.origin || '?'}-${seg.destination || '?'}`;
    const fareSeg = (pnr?.fareBreakdown?.segments || []).find((s) => (s.segmentId || s.id || s.code) === segmentKey);
    return fareSeg?.route || segmentKey || 'Segment';
};

const sumSegmentFare = (pnr, segmentKey) => {
    const fareSeg = (pnr?.fareBreakdown?.segments || []).find((s) => (s.segmentId || s.id || s.code) === segmentKey);
    return (fareSeg?.passengers || []).reduce((sum, p) => sum + (Number(p.fare) || 0) + (Number(p.tax) || 0), 0);
};

// Reconstructs exactly what a specific past checkout contained, read-only, from the records it
// left behind — used by Order History so a Booking ID found via search shows its
// flights/ancillaries/SSRs/refund even though the live cart itself is emptied after checkout.
// The ticket portion is one line PER FLIGHT/SEGMENT (not one lump "Ticket Issued" line) so a
// single leg of a round trip can be removed/refunded independently of the other.
export const getOrderItemsForBookingId = (pnr, bookingId) => {
    const items = [];

    if (pnr?.eticket?.bookingId === bookingId) {
        const coupons = pnr?.coupons || [];
        const bySegment = coupons.reduce((acc, c) => {
            const key = c.segmentKey || 'Segment';
            if (!acc[key]) acc[key] = [];
            acc[key].push(c);
            return acc;
        }, {});
        Object.entries(bySegment).forEach(([segmentKey, segCoupons]) => {
            const allReversed = segCoupons.every((c) => c.status === 'REFUNDED');
            items.push({
                kind: 'FARE',
                label: `Flight: ${resolveSegmentRoute(pnr, segmentKey)}`,
                detail: pnr.eticket.ticketNumber ? `Ticket ${pnr.eticket.ticketNumber}` : '',
                amount: sumSegmentFare(pnr, segmentKey),
                removable: !allReversed,
                couponIds: segCoupons.map((c) => c.id),
                reversedNote: allReversed ? 'REFUNDED' : null,
            });
        });
    }

    (pnr?.ancillaries || []).filter((a) => a?.bookingId === bookingId).forEach((a) => {
        const linkedEmd = (pnr?.emdRecords || []).find((e) => e?.ancillaryId === a.id);
        const alreadyReversed = linkedEmd?.status === 'VOID' || linkedEmd?.status === 'REFUNDED';
        items.push({
            kind: 'ANCILLARY', label: a.type || 'Ancillary', detail: a.passenger || '', amount: a.amount,
            removable: !alreadyReversed, ancillaryId: a.id, emdId: linkedEmd?.id || null,
            reversedNote: alreadyReversed ? linkedEmd.status : null,
        });
    });
    (pnr?.ssrs || []).filter((s) => s?.bookingId === bookingId).forEach((s) => {
        items.push({ kind: 'SSR', label: s.code || 'SSR', detail: s.passenger || '', amount: 0, removable: true, ssrId: s.id });
    });
    if (pnr?.refund?.bookingId === bookingId) {
        items.push({ kind: 'REFUND', label: 'Refund', detail: `${pnr.refund.coupons?.length || 0} coupon(s)`, amount: -(pnr.refund.refundableTotal || 0) });
    }
    return items;
};

// Pure extraction of the refund-amount calculation (was inline in a useMemo tied to
// `refundCouponSelection` component state) — takes an explicit list of coupon ids instead, so
// it can be called directly from a one-click "remove this segment" action with no modal/state
// round-trip, as well as from the manual multi-segment Refund modal.
// ctx = { coupons, fareBreakdownBySegment (Map), ancillaries, emdRecords, ssrs, getSegmentPenalty }
export const computeRefundForCoupons = (couponIds, ctx) => {
    const { coupons, fareBreakdownBySegment, ancillaries, emdRecords, ssrs, getSegmentPenalty } = ctx;
    const selectedCoupons = (coupons || []).filter((c) => couponIds.includes(c.id));
    const breakdownSegments = [];
    let baseFareTotal = 0;
    let taxTotal = 0;
    let penaltyTotal = 0;

    const couponsBySegment = selectedCoupons.reduce((acc, coupon) => {
        const key = coupon.segmentKey;
        if (!acc[key]) acc[key] = [];
        acc[key].push(coupon);
        return acc;
    }, {});

    Object.entries(couponsBySegment).forEach(([segKey, segCoupons]) => {
        const fareData = fareBreakdownBySegment.get(segKey) || fareBreakdownBySegment.get(segCoupons[0]?.route);
        const passengersList = fareData?.passengers || [];
        const passengerRows = segCoupons.map((coupon) => {
            const passengerIndex = coupon.passengerIndex ?? 0;
            const match = passengersList[passengerIndex] || passengersList.find((p) => {
                const name = `${p.name || p.passengerName || ''}`.trim().toUpperCase();
                return name === (coupon.passengerName || '').toUpperCase();
            }) || {};
            const passengerBase = Number(match.fare) || 0;
            const passengerTax = Number(match.tax) || 0;
            return {
                couponId: coupon.id,
                name: coupon.passengerName,
                type: coupon.passengerType,
                baseFare: passengerBase,
                tax: passengerTax,
            };
        });

        const segmentBaseSelected = passengerRows.reduce((sum, p) => sum + p.baseFare, 0);
        const segmentTaxSelected = passengerRows.reduce((sum, p) => sum + p.tax, 0);
        const segmentPenalty = getSegmentPenalty(segKey, segmentBaseSelected);
        baseFareTotal += segmentBaseSelected;
        taxTotal += segmentTaxSelected;
        penaltyTotal += segmentPenalty;

        const passengersWithPenalty = passengerRows.map((p) => {
            const share = segmentBaseSelected ? (p.baseFare / segmentBaseSelected) : 0;
            const passengerPenalty = segmentPenalty * share;
            return {
                name: p.name, type: p.type, baseFare: p.baseFare, tax: p.tax,
                penalty: passengerPenalty,
                refundable: Math.max(p.baseFare - passengerPenalty, 0) + p.tax,
            };
        });

        breakdownSegments.push({
            key: segKey,
            route: segCoupons[0]?.route || segKey,
            baseFare: segmentBaseSelected,
            tax: segmentTaxSelected,
            penalty: segmentPenalty,
            refundable: Math.max(segmentBaseSelected - segmentPenalty, 0) + segmentTaxSelected,
            passengers: passengersWithPenalty,
        });
    });

    const voidedAncillaries = new Set((emdRecords || []).filter((emd) => emd.status === 'VOID').map((emd) => emd.ancillaryId));
    const ancillaryTotal = (ancillaries || []).reduce((sum, item) => {
        if (voidedAncillaries.has(item.id)) return sum;
        return sum + (Number(item.amount) || 0);
    }, 0);
    const ssrTotal = (ssrs || []).reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const otherChargesTotal = ancillaryTotal + ssrTotal;
    const refundableTotal = Math.max(baseFareTotal - penaltyTotal, 0) + taxTotal + (selectedCoupons.length ? otherChargesTotal : 0);

    return {
        baseFareTotal, taxTotal, penaltyTotal,
        otherChargesTotal: selectedCoupons.length ? otherChargesTotal : 0,
        refundableTotal, segments: breakdownSegments, selectedCoupons, coupons: coupons || [],
    };
};

// The PNR change for a new ticketing time limit (from the cart's time-limit control): the time limit
// replaces the old one, as Booking Management's Time Limit modal does, with a booking-history entry.
export const buildTimeLimitPatch = (pnrData, { dateTime, remarks, city, previous }, user) => {
    const entry = { id: `tl-${Date.now()}`, city: city || 'Ticketing', dateTime, remarks: remarks || 'Updated from the cart' };
    const when = new Date(dateTime).toLocaleString();
    return {
        timeLimits: [entry],
        bookingHistory: [
            ...(pnrData?.bookingHistory || []),
            {
                type: 'TIME_LIMIT_UPDATED', action: 'Time Limit Updated',
                description: `PNR time limit updated to ${when}${previous ? ` (was ${new Date(previous.dateTime).toLocaleString()})` : ''}`,
                timestamp: new Date().toISOString(), performedBy: user?.name || 'System', role: user?.role || 'SYSTEM',
                details: {
                    'New Date Time': when,
                    'Previous Date Time': previous ? new Date(previous.dateTime).toLocaleString() : 'None',
                    'Remarks': entry.remarks,
                },
            },
        ],
    };
};

// PNRs whose time limit can no longer be moved.
export const isTimeLimitLocked = (pnrData) => ['TICKETED', 'CANCELLED', 'REFUNDED', 'Issued'].includes(pnrData?.status);
