import { createPnr } from '../services/api';

import { API_URL } from '../services/apiBase';
import { fetchInventoryFlights, isBookable, defaultRbdFor } from '../services/inventory';

// Seats come from the Inventory module: every journey on a route/day sells against its own flights'
// seats, and a journey that isn't open for sale (sold out, sales closed, locked) counts as full.
const journeyAvailability = (journey) => ({
    route: `${journey.origin}-${journey.destination}`, origin: journey.origin, destination: journey.destination, date: journey.date,
    flightNumber: journey.id, capacity: journey.capacity, booked: Math.max(journey.capacity - journey.available, 0),
    available: isBookable(journey) ? journey.available : 0, status: journey.status,
});

const findJourney = (journeys, flightNumber) => {
    const fn = String(flightNumber || '').toUpperCase();
    return journeys.find((j) => j.id.toUpperCase() === fn) || journeys.find((j) => j.segments.some((s) => s.flightNo.toUpperCase() === fn)) || null;
};

// Seat availability for one journey (its id, e.g. "BS116" or "BS115-BS116") on a route/date, or null
// if Inventory has no such journey. Without `flightNumber`, the most seats left on any journey that day.
export const getSeatAvailability = async (origin, destination, date, flightNumber) => {
    let journeys;
    try {
        journeys = await fetchInventoryFlights(String(origin || '').toUpperCase(), String(destination || '').toUpperCase(), date);
    } catch (error) {
        console.error('Seat availability unavailable:', error.message);
        return null;
    }
    if (flightNumber) {
        const journey = findJourney(journeys, flightNumber);
        return journey ? journeyAvailability(journey) : null;
    }
    const best = journeys.map(journeyAvailability).sort((a, b) => b.available - a.available)[0];
    return best || null;
};

// Availability per journey for a route/date, so a flight list can grey out only the full ones.
export const getRouteSeatAvailability = async (origin, destination, date) => {
    try {
        const journeys = await fetchInventoryFlights(String(origin || '').toUpperCase(), String(destination || '').toUpperCase(), date);
        return journeys.map(journeyAvailability);
    } catch (error) {
        console.error('Seat availability unavailable:', error.message);
        return [];
    }
};

// PNR segments for a waitlisted party promoted onto a journey: one per flown flight, in the cheapest
// fare class with seats, so the Sales API holds those seats in Inventory.
const promotedSegments = async (origin, destination, date, flightNumber) => {
    const journeys = await fetchInventoryFlights(String(origin).toUpperCase(), String(destination).toUpperCase(), date);
    const journey = findJourney(journeys, flightNumber);
    if (!journey) return null;
    return journey.segments.map((seg, i) => {
        const rbd = defaultRbdFor(seg, '');
        return {
            id: `SEG${i + 1}`, origin: seg.from, destination: seg.to, date: seg.departDate, time: seg.depart, arrivalTime: seg.arrive,
            flightNumber: seg.flightNo, class: rbd, cabinCode: seg.rbds?.find((r) => r.code === rbd)?.cabinCode, aircraft: seg.aircraft,
            inventoryFlightId: seg.inventoryFlightId,
        };
    });
};

// ─── Waitlist entry CRUD (json-server `/waitlist` collection) ──────────────────

export const getWaitlistEntries = async () => {
    try {
        const response = await fetch(`${API_URL}/waitlist`);
        if (!response.ok) throw new Error('Network response was not ok');
        return await response.json();
    } catch (error) {
        console.error('Error fetching waitlist entries:', error);
        return [];
    }
};

export const getWaitlistForFlight = async (origin, destination, date, flightNumber) => {
    const all = await getWaitlistEntries();
    const o = String(origin || '').toUpperCase();
    const d = String(destination || '').toUpperCase();
    const fn = flightNumber ? String(flightNumber).toUpperCase() : null;
    return all.filter((w) => (
        String(w.origin || '').toUpperCase() === o &&
        String(w.destination || '').toUpperCase() === d &&
        w.date === date &&
        (!fn || String(w.flightNumber || '').toUpperCase() === fn)
    ));
};

export const createWaitlistEntry = async (entry) => {
    const existing = await getWaitlistForFlight(entry.origin, entry.destination, entry.date, entry.flightNumber);
    const nextPriority = existing.reduce((max, w) => Math.max(max, Number(w.priority) || 0), 0) + 1;
    const payload = {
        status: 'WAITLISTED',
        priority: nextPriority,
        requestedAt: new Date().toISOString(),
        createdPnrId: null,
        createdPnrCode: null,
        notified: false,
        ...entry,
    };
    const response = await fetch(`${API_URL}/waitlist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    return response.json();
};

export const updateWaitlistEntry = async (id, patch) => {
    const response = await fetch(`${API_URL}/waitlist/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
    });
    return response.json();
};

export const deleteWaitlistEntry = async (id) => {
    await fetch(`${API_URL}/waitlist/${id}`, { method: 'DELETE' });
};

const generateWaitlistPnrCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i += 1) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
};

// Promotes as many highest-priority WAITLISTED entries as there are free seats for a
// flight, creating a real (unpaid) PNR with a payment time limit for each one promoted.
// Called after a refund/cancellation frees up seats, or manually from the Waitlist Queue.
export const processWaitlistForFlight = async (origin, destination, date, flightNumber, { paymentWindowHours = 24 } = {}) => {
    const availability = await getSeatAvailability(origin, destination, date, flightNumber);
    if (!availability || availability.available <= 0) return { promoted: [], availability };

    const entries = (await getWaitlistForFlight(origin, destination, date, flightNumber))
        .filter((w) => w.status === 'WAITLISTED')
        .sort((a, b) => (Number(a.priority) || 0) - (Number(b.priority) || 0));

    const promoted = [];
    let seatsLeft = availability.available;

    for (const entry of entries) {
        if (seatsLeft <= 0) break;
        const seatsNeeded = (entry.passengers || []).length || 1;
        if (seatsNeeded > seatsLeft) continue; // wait for enough freed seats for this whole party

        // eslint-disable-next-line no-await-in-loop
        const liveSegments = await promotedSegments(origin, destination, date, flightNumber);
        if (!liveSegments) break; // the journey no longer exists in Inventory
        const deadline = new Date(Date.now() + paymentWindowHours * 60 * 60 * 1000).toISOString();
        const pnrCode = generateWaitlistPnrCode();
        const nowIso = new Date().toISOString();
        const pnrPayload = {
            pnr: pnrCode,
            status: 'ON_HOLD',
            source: 'WAITLIST',
            waitlistEntryId: entry.id,
            passengers: entry.passengers || [],
            route: `${origin}-${destination}`,
            date,
            currency: entry.currency || 'BDT',
            totalAmount: entry.totalAmount || 0,
            segments: liveSegments,
            timeLimits: [{
                id: `tl-${Date.now()}`,
                city: `${origin} - Waitlist Confirmation`,
                dateTime: deadline,
                remarks: 'Waitlist seat held — pay to confirm before this time or the seat is released back to the waitlist.',
            }],
            bookingHistory: [{
                type: 'WAITLIST_PROMOTED',
                action: 'PNR Created from Waitlist',
                description: `PNR ${pnrCode} auto-created from the waitlist (priority ${entry.priority}). Payment due by ${new Date(deadline).toLocaleString()}.`,
                timestamp: nowIso,
                performedBy: 'System',
                role: 'SYSTEM',
                details: {
                    'Waitlist Priority': entry.priority,
                    'Payment Deadline': new Date(deadline).toLocaleString(),
                },
            }],
            createdAt: nowIso,
            updatedAt: nowIso,
        };

        let createdPnr;
        try {
            // eslint-disable-next-line no-await-in-loop
            createdPnr = await createPnr(pnrPayload);
        } catch (error) {
            if (error?.refused) break; // Inventory has no seats for it after all
            throw error;
        }
        // eslint-disable-next-line no-await-in-loop
        await updateWaitlistEntry(entry.id, {
            status: 'PNR_CREATED',
            createdPnrId: createdPnr.id,
            createdPnrCode: createdPnr.pnr,
            promotedAt: nowIso,
            paymentDeadline: deadline,
            notified: false,
        });
        promoted.push({ entry, pnr: createdPnr });
        seatsLeft -= seatsNeeded;
    }

    return { promoted, availability };
};
