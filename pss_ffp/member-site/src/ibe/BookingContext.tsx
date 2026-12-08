import { createContext, useContext, useEffect, useMemo, useRef, useState, ReactNode } from "react";
import { toast } from "sonner";
import { Flight, family, co2For, money } from "./data";
import { api, ApiError, ExtrasPrices, Quote, TripBody } from "./api";

export type Search = { trip: "return" | "oneway"; from: string; to: string; depart: string; ret: string; adults: number; children: number; infants: number; cabin: "economy" | "business"; miles: boolean; promo: string };
export type Pick = { flight: Flight; fare: string };
export type Pax = { type: "Adult" | "Child" | "Infant"; title: string; first: string; last: string; dob: string; nationality: string; passport: string; ffp: string };
export type Contact = { person: number; kind: "mobile" | "business"; email: string; code: string; phone: string; join: boolean };
export type MealPick = { order: "now" | "none"; first?: string; second?: string };
export type Extras = {
  bags: Record<string, number>;            // `${leg}-${pax}` -> extra kg
  meals: Record<string, MealPick>;         // `${leg}-${pax}`
  sports: number; wheelchair: number[]; carbon: boolean;
};
export type Leg = "out" | "back";

type State = {
  search: Search; out: Pick | null; back: Pick | null; pax: Pax[]; contact: Contact;
  seats: Record<string, Record<number, { id: string; price: number }>>; // leg -> pax index -> seat
  extras: Extras; stopover: number; pnr: string | null; payMethod: string; currency: string;
  /** The server's price for the trip as it stands (`quoteKey` says which trip). */
  quote: Quote | null; quoteKey: string;
  /** Add-on prices for the outbound route, from the API. */
  prices: ExtrasPrices | null;
  /** The booking made at payment: held until paid. */
  held: { pnr: string; key: string; total: number } | null;
  tickets: string[]; enrolled: string | null;
  /** Miles taken for a reward booking, with the loyalty system's reference and the balance after. */
  paidMiles: { miles: number; ref: string; balance: number } | null;
};

const iso = (d: Date) => d.toISOString().slice(0, 10);
const inDays = (n: number) => iso(new Date(Date.now() + n * 864e5));

const initial: State = {
  search: { trip: "return", from: "DAC", to: "CXB", depart: inDays(7), ret: inDays(14), adults: 1, children: 0, infants: 0, cabin: "economy", miles: false, promo: "" },
  out: null, back: null, pax: [], contact: { person: 0, kind: "mobile", email: "", code: "+880", phone: "", join: false },
  seats: {}, extras: { bags: {}, meals: {}, sports: 0, wheelchair: [], carbon: false }, stopover: 0, pnr: null, payMethod: "card", currency: "BDT",
  quote: null, quoteKey: "", prices: null, held: null, tickets: [], enrolled: null, paidMiles: null,
};

const KEY = "ss-ibe-booking-v3";
type Ctx = { s: State; set: (p: Partial<State>) => void; reset: (search: Search) => void };
const BookingCtx = createContext<Ctx | null>(null);

export function BookingProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<State>(() => {
    try { const v = sessionStorage.getItem(KEY); return v ? { ...initial, ...JSON.parse(v) } : initial; } catch { return initial; }
  });
  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full or blocked */ } }, [s]);
  const value = useMemo(() => ({
    s,
    set: (p: Partial<State>) => setS(prev => ({ ...prev, ...p })),
    reset: (search: Search) => setS({ ...initial, search }),
  }), [s]);
  return <BookingCtx.Provider value={value}>{children}</BookingCtx.Provider>;
}

export function useBooking() {
  const c = useContext(BookingCtx);
  if (!c) throw new Error("useBooking needs BookingProvider");
  return c;
}

export const legsOf = (s: State) => [{ key: "out" as Leg, p: s.out, date: s.search.depart }, ...(s.back ? [{ key: "back" as Leg, p: s.back, date: s.search.ret }] : [])].filter(l => l.p) as { key: Leg; p: Pick; date: string }[];
export const seatedPax = (s: State) => s.pax.map((p, i) => ({ p, i })).filter(x => x.p.type !== "Infant");

/** The fare chosen on a flight, as the API priced it. */
export const offerOf = (p: Pick) => p.flight.fares?.[p.fare];
/** One adult, one way, taxes included. */
export const adultFare = (p: Pick) => offerOf(p)?.adult.total ?? 0;
/** One adult, one way, as a reward: miles for the fare, and the taxes in cash. */
export const adultMiles = (p: Pick) => offerOf(p)?.adult.miles ?? 0;
export const miles = (n: number) => `${Math.round(n).toLocaleString("en-US")} miles`;
/** The price to show: cash, or "miles + cash" on a reward trip. */
export const priceText = (t: { award: boolean; miles: number; total: number }) => (t.award ? `${miles(t.miles)} + ${money(t.total)}` : money(t.total));

/** Passengers for pricing: the ones entered, or placeholders from the search before the passenger step. */
function paxFor(s: State): TripBody["passengers"] {
  if (s.pax.length) return s.pax.map(p => ({ type: p.type, title: p.title, first: p.first.trim() || "Guest", last: p.last.trim() || "Guest", dob: p.dob, nationality: p.nationality, passport: p.passport, ffp: "" }));
  const q = s.search;
  const make = (type: Pax["type"], n: number) => Array.from({ length: n }, () => ({ type, title: "", first: "Guest", last: "Guest", dob: "", nationality: "", passport: "", ffp: "" }));
  return [...make("Adult", q.adults), ...make("Child", q.children), ...make("Infant", q.infants)];
}

/** The trip as the API wants it. */
export function tripBody(s: State, withFfp = false): TripBody {
  const legs = legsOf(s).map(l => ({ origin: l.p.flight.from, destination: l.p.flight.to, date: l.p.flight.date, flightId: l.p.flight.id, fare: l.p.fare }));
  const seats: TripBody["extras"]["seats"] = {};
  for (const [leg, byPax] of Object.entries(s.seats)) if (legs.length > (leg === "back" ? 1 : 0)) seats[leg] = Object.fromEntries(Object.entries(byPax).map(([i, v]) => [i, v.id]));
  return {
    legs,
    passengers: withFfp ? paxFor(s).map((p, i) => ({ ...p, ffp: s.pax[i]?.ffp.trim() ?? "" })) : paxFor(s),
    extras: { seats, bags: Object.fromEntries(Object.entries(s.extras.bags).filter(([, kg]) => kg > 0)), meals: s.extras.meals, sports: s.extras.sports, wheelchair: s.extras.wheelchair, carbon: s.extras.carbon },
    stopover: s.stopover, promo: s.search.miles ? "" : s.search.promo.trim(), award: s.search.miles,
  };
}
/** What the price depends on: names and passport details don't change it. */
export const priceKey = (s: State) => {
  const b = tripBody(s);
  return JSON.stringify({ ...b, passengers: b.passengers.map(p => p.type) });
};

const bagPrice = (prices: ExtrasPrices | null, kg: number) => (kg ? prices?.bags.find(b => b.kg === kg)?.price ?? 0 : 0);

/**
 * Price of the trip so far. The server's quote when it matches the trip as it stands; until it arrives, an
 * estimate from the API's fares and add-on prices (the same numbers, before any round-trip combination).
 */
export function totals(s: State) {
  const q = s.search;
  const legs = [s.out, s.back].filter(Boolean) as Pick[];
  const people = q.adults + q.children;
  const n = { adult: q.adults, child: q.children, infant: q.infants };
  const award = q.miles;
  let fare = 0, taxes = 0, milesFare = 0;
  for (const l of legs) {
    const o = offerOf(l);
    if (!o) continue;
    milesFare += o.miles ?? 0;
    for (const [k, count] of Object.entries(n) as [keyof typeof n, number][]) {
      const part = o[k] ?? (k === "child" ? o.adult : null);
      if (part) { fare += part.base * count; taxes += part.taxes * count; }
    }
  }
  const seats = Object.values(s.seats).reduce((t, leg) => t + Object.values(leg).reduce((a, x) => a + x.price, 0), 0);
  const bags = Object.values(s.extras.bags).reduce((t, kg) => t + bagPrice(s.prices, kg), 0);
  const sports = s.extras.sports * (s.prices?.sports ?? 0);
  const co2 = Math.round(legs.reduce((t, l) => t + co2For(l.flight.mins), 0) * people * 100) / 100;
  const carbonCost = Math.round(co2 * (s.prices?.co2PerTonne ?? 0));
  const carbon = s.extras.carbon ? carbonCost : 0;
  const stopover = s.stopover * (s.prices?.stopoverPerNight ?? 0) * Math.max(1, Math.ceil(people / 2));
  // On a reward trip the fare is paid in miles: the total is the cash part.
  const total = (award ? 0 : fare) + taxes + seats + bags + sports + carbon + stopover;
  const milesEarned = award ? 0 : legs.reduce((t, l) => t + Math.round(l.flight.mins * 8 * family(l.fare).miles / 100), 0) * people;
  const estimate = { fare, taxes, seats, bags, sports, carbon, co2, carbonCost, stopover, discount: 0, total, milesEarned, milesNeeded: Math.round(total / 1.6 / 100) * 100, award, miles: milesFare, final: false };
  if (s.quote && s.quoteKey === priceKey(s)) {
    const v = s.quote;
    return { fare: v.fare, taxes: v.taxes, seats: v.seats, bags: v.bags, sports: v.sports, carbon: v.carbon, co2: v.co2, carbonCost: v.carbonCost, stopover: v.stopover,
      discount: v.discount, total: v.total, milesEarned: v.milesEarned, milesNeeded: v.milesNeeded, award: !!v.award, miles: v.miles ?? 0, final: true };
  }
  return estimate;
}

/**
 * Keeps the server's quote and the add-on prices up to date while the traveller changes their trip.
 * Used once by the booking pages' layout.
 */
export function useServerPricing() {
  const { s, set } = useBooking();
  const key = s.out ? priceKey(s) : "";
  const asked = useRef("");
  useEffect(() => {
    if (!s.out || s.prices) return;
    const f = s.out.flight;
    api.extras(f.from, f.to, f.date).then(prices => set({ prices }), () => { /* the estimate stays without add-on prices */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.out?.flight.id, s.prices]);
  useEffect(() => {
    if (!key || key === s.quoteKey || key === asked.current) return;
    asked.current = key;
    const body = tripBody(s);
    const t = setTimeout(() => {
      api.quote(body).then(quote => set({ quote, quoteKey: key }), (e: ApiError) => {
        if (e.code === "PROMO") { toast.error(e.message, { description: "The promo code was removed." }); set({ search: { ...s.search, promo: "" } }); }
        else if (e.code === "FARE_GONE") toast.error(e.message);
        asked.current = "";
      });
    }, 250);
    return () => { clearTimeout(t); asked.current = ""; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
