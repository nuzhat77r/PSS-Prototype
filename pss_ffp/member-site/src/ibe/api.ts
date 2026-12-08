import { useEffect, useState } from "react";

/**
 * The booking engine API (pss_ibe/backend). The website reaches it at /ibe/api/v1 on its own address: the dev
 * server and the production web server pass it on to the API. Set VITE_IBE_API to call another address.
 */
export const API_BASE = (import.meta.env.VITE_IBE_API as string | undefined)?.replace(/\/$/, "") || "/ibe/api/v1";

/** Where the signed-in SkyStar member's session is kept (see member.tsx). */
export const SESSION_KEY = "ss-skystar-session";
const memberToken = (): string | null => { try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null")?.token ?? null; } catch { return null; } };

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string, public body?: Record<string, unknown>) { super(message); }
}

async function call<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  let r: Response;
  try {
    r = await fetch(API_BASE + path, {
      ...init,
      headers: { Accept: "application/json", ...(init?.json !== undefined ? { "Content-Type": "application/json" } : {}), ...(memberToken() ? { Authorization: `Bearer ${memberToken()}` } : {}) },
      body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
    });
  } catch {
    throw new ApiError("We can't reach the booking service. Please check your connection and try again.", 0);
  }
  const body = r.headers.get("content-type")?.includes("json") ? await r.json() : null;
  if (!r.ok) {
    const detail = Array.isArray(body?.detail) ? "Please check the details you entered." : null;
    throw new ApiError(body?.message || detail || `The booking service answered ${r.status}.`, r.status, body?.code, body ?? undefined);
  }
  return body as T;
}
const qs = (o: Record<string, string | number | undefined>) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)])).toString();

/* ---------- types ---------- */
/** `miles`: the same fare as a reward, in SkyStar Miles (taxes are still paid in cash). */
export type PaxPrice = { base: number; taxes: number; total: number; miles?: number };
export type FareOffer = {
  family: string; rbd: string; fareBasis: string; currency: string; adult: PaxPrice; child: PaxPrice | null; infant: PaxPrice | null;
  total: number; baggageKg: number | null; refundable: boolean; changeable: boolean; seats: number; miles?: number;
};
export type Segment = { no: string; from: string; to: string; dep: string; arr: string; departDate: string; arriveDate: string; inventoryFlightId: string; aircraft: string; departureTerminal: string; arrivalTerminal: string; mins: number };
export type ApiFlight = {
  id: string; no: string; from: string; to: string; date: string; arrDate: string; dep: string; arr: string; mins: number; stop: string | null; aircraft: string;
  /** A sample flight: shown while the route has no priced flight in the PSS. */
  demo?: boolean;
  segments: Segment[]; fares: Record<string, FareOffer>; base: { economy: number | null; business: number | null }; seats: { economy: number | null; business: number | null };
  /** Lowest adult reward price per cabin, in miles. */
  miles?: { economy: number | null; business: number | null };
};
export type Airport = { code: string; city: string; name: string; country: string; domestic: boolean; destinations: string[] };
export type ExtrasPrices = { currency: string; bags: { kg: number; price: number }[]; sports: number; co2PerTonne: number; stopoverPerNight: number; seats: Record<string, number> };
export type ApiSeat = { id: string; row: number; col: string; type: "business" | "extra" | "preferred" | "standard"; bassinet: boolean; taken: boolean; price: number };
export type SeatMap = { aircraft: string; cabin: string; groups: string[][]; exit: number[]; seats: ApiSeat[] };
export type Quote = {
  currency: string; fare: number; taxes: number; seats: number; bags: number; sports: number; carbon: number; co2: number; carbonCost: number; stopover: number;
  promo: string | null; discount: number; total: number; milesEarned: number; milesNeeded: number; priceChanged?: boolean;
  /** A reward trip: the fare is paid with `miles`, and `total` is the cash part (taxes, fees and extras). */
  award?: boolean; miles?: number; mileValue?: number | null; awardMember?: string;
};
export type TripBody = {
  legs: { origin: string; destination: string; date: string; flightId: string; fare: string }[];
  passengers: { type: string; title: string; first: string; last: string; dob: string; nationality: string; passport: string; ffp: string }[];
  extras: { seats: Record<string, Record<number, string>>; bags: Record<string, number>; meals: Record<string, { order: string; first?: string; second?: string }>; sports: number; wheelchair: number[]; carbon: boolean };
  stopover: number; promo: string; award?: boolean;
};
export type Member = { number: string; first: string; last: string; tier: string; miles: number; email: string; phone: string; dob: string; nationality: string; passport: string };
export type BookingView = { pnr: string; status: string; demo?: boolean; tickets: string[]; quote: Quote; payment: { method: string; reference: string; amount: number; currency: string; paidAt: string; miles?: number; milesRef?: string; milesBalance?: number } | null; enrolled?: string | { error: string } | null; message?: string };

/* ---------- calls ---------- */
export const api = {
  airports: () => call<Airport[]>("/airports"),
  operatingDays: (origin: string, destination: string, from: string, to: string) => call<{ days: string[] }>(`/operating-days?${qs({ origin, destination, from, to })}`),
  flights: (origin: string, destination: string, date: string, adults: number, children: number, infants: number) =>
    call<{ flights: ApiFlight[] }>(`/flights?${qs({ origin, destination, date, adults, children, infants })}`),
  lowestFares: (origin: string, destination: string, from: string, to: string, cabin: "economy" | "business" = "economy", award = false) =>
    call<{ fares: Record<string, number> }>(`/lowest-fares?${qs({ origin, destination, from, to, cabin, award: award ? "true" : undefined })}`),
  offers: (origin: string) => call<{ offers: { to: string; date: string | null; economy: number | null; business: number | null }[] }>(`/offers?${qs({ origin })}`),
  extras: (origin: string, destination: string, date: string) => call<ExtrasPrices>(`/extras?${qs({ origin, destination, date })}`),
  seatMap: (flight: string, aircraft: string, fare: string) => call<SeatMap>(`/seat-map?${qs({ flight, aircraft, fare })}`),
  quote: (body: TripBody) => call<Quote>("/quote", { method: "POST", json: body }),
  book: (body: TripBody & { contact: { email: string; code: string; phone: string; join: boolean } }) =>
    call<{ pnr: string; status: string; quote: Quote }>("/bookings", { method: "POST", json: body }),
  pay: (pnr: string, body: { lastName: string; method: string; amount: number; cardNumber?: string; voucher?: string; memberNumber?: string; displayCurrency?: string }) =>
    call<BookingView>(`/bookings/${encodeURIComponent(pnr)}/payment`, { method: "POST", json: body }),
  booking: (pnr: string, lastName: string) => call<BookingView>(`/bookings/${encodeURIComponent(pnr)}?${qs({ lastName })}`),
  signIn: (number: string, lastName: string) => call<{ token: string; expiresInMinutes: number; member: Member }>("/members/sign-in", { method: "POST", json: { number, lastName } }),
  me: () => call<{ member: Member }>("/members/me"),
  verifyMember: (number: string, lastName: string) => call<{ valid: boolean; tier?: string; first?: string; message?: string }>(`/members/verify?${qs({ number, lastName })}`),
};

/* ---------- a small cache so pages and steps share answers ---------- */
const memo = new Map<string, { at: number; p: Promise<unknown> }>();
export function cachedCall<T>(key: string, load: () => Promise<T>, seconds = 60): Promise<T> {
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < seconds * 1000) return hit.p as Promise<T>;
  const p = load().catch(e => { memo.delete(key); throw e; });
  memo.set(key, { at: Date.now(), p });
  return p;
}

/** Load something for a page: `data` once it's there, `error` if it failed. `key` null = nothing to load yet. */
export function useApi<T>(key: string | null, load: () => Promise<T>, seconds = 60) {
  const [state, setState] = useState<{ key: string | null; data?: T; error?: ApiError }>({ key: null });
  useEffect(() => {
    if (!key) return;
    let live = true;
    cachedCall(key, load, seconds).then(data => live && setState({ key, data }), (error: ApiError) => live && setState({ key, error }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const current = state.key === key;
  return { data: current ? state.data : undefined, error: current ? state.error : undefined, loading: !!key && (!current || (!state.data && !state.error)) };
}

/** The network: every airport we fly from, with its destinations. Shared by the search steps and the offers. */
export const useAirports = () => useApi("airports", api.airports, 600);
