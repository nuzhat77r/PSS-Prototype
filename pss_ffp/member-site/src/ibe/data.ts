import { AIRPORTS } from "@/components/landing/airports";
import type { ApiFlight, ApiSeat } from "./api";

/** Display data for the booking flow: fare families, formats, meals. Flights, fares and prices come from the IBE API. */

export type Cabin = "economy" | "business";
export type FareFamily = {
  key: string; cabin: Cabin; name: string; factor: number; tag?: string;
  seat: string; cabinBag: string; baggage: string; bagShort: string;
  miles: number; upgrade: string; change: string; refund: string; standby: string;
};
/** A flight as the IBE API returns it: one row per journey, with a fare per fare family. */
export type Flight = ApiFlight;

export const FAMILIES: FareFamily[] = [
  { key: "eco-light", cabin: "economy", name: "Light", factor: 1, seat: "Reserve seat for a fee", cabinBag: "1pc, 7kg each", baggage: "1pc, 20kg each", bagShort: "20kg",
    miles: 50, upgrade: "–", change: "BDT 4,500 + fare difference", refund: "Not allowed", standby: "–" },
  { key: "eco-essential", cabin: "economy", name: "Essential", factor: 1.12, tag: "Recommended", seat: "Regular seat free of charge", cabinBag: "1pc, 7kg each", baggage: "2pcs, 23kg each", bagShort: "2 × 23kg",
    miles: 100, upgrade: "Eligible", change: "BDT 3,000 + fare difference", refund: "BDT 4,000", standby: "–" },
  { key: "eco-flex", cabin: "economy", name: "Flex", factor: 1.28, seat: "Extra legroom, preferred and regular seats free of charge", cabinBag: "1pc, 7kg each", baggage: "2pcs, 23kg each", bagShort: "2 × 23kg",
    miles: 125, upgrade: "Eligible", change: "Free of charge + fare difference", refund: "BDT 2,500", standby: "Available" },
  { key: "biz-essential", cabin: "business", name: "Essential", factor: 1, seat: "All seats free of charge", cabinBag: "2pcs, 7kg each", baggage: "2pcs, 32kg each", bagShort: "2 × 32kg",
    miles: 150, upgrade: "–", change: "BDT 3,000 + fare difference", refund: "BDT 5,000", standby: "–" },
  { key: "biz-flex", cabin: "business", name: "Flex", factor: 1.18, seat: "All seats free of charge", cabinBag: "2pcs, 7kg each", baggage: "3pcs, 32kg each", bagShort: "3 × 32kg",
    miles: 200, upgrade: "–", change: "Free of charge + fare difference", refund: "Free of charge", standby: "Available" },
];
export const family = (k: string) => FAMILIES.find(f => f.key === k) ?? FAMILIES[0];
export const fareLabel = (k: string) => `${family(k).cabin === "economy" ? "Economy" : "Business"} ${family(k).name}`;

export const city = (code: string) => AIRPORTS.find(a => a[1] === code)?.[0] ?? code;
export const money = (n: number) => `BDT ${Math.round(n).toLocaleString("en-US")}`;
export const fmtDur = (m: number) => `${Math.floor(m / 60)}h ${m % 60}m`;
export const fmtDate = (v: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) =>
  v ? new Date(v + "T00:00").toLocaleDateString("en-GB", opts) : "";
/** "08 JUL (TUE)" as on the mockup's route panel. */
export const fmtDay = (v: string) => {
  if (!v) return "";
  const d = new Date(v + "T00:00");
  return `${String(d.getDate()).padStart(2, "0")} ${d.toLocaleDateString("en-GB", { month: "short" }).toUpperCase()} (${d.toLocaleDateString("en-GB", { weekday: "short" }).toUpperCase()})`;
};
/** "20-Jul-2026" as on the flight summary date bar. */
export const fmtDash = (v: string) => {
  const d = new Date(v + "T00:00");
  return `${String(d.getDate()).padStart(2, "0")}-${d.toLocaleDateString("en-GB", { month: "short" })}-${d.getFullYear()}`;
};

const DOMESTIC = ["DAC", "CGP", "CXB", "ZYL", "JSR", "SPD", "BZL", "RJH"];
/** Small string hash (FNV-1a with a final mix) for stable pseudo-random choices. */
export const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return h >>> 0; };
export const isDomestic = (f: { from: string; to: string }) => DOMESTIC.includes(f.from) && DOMESTIC.includes(f.to);

/** Arrives on a later day than it leaves. */
export const nextDay = (f: Flight) => !!f.arrDate && f.arrDate > f.date;
const TERMINAL: Record<string, string> = { DAC: "Terminal 3", SIN: "Terminal 1", DXB: "Terminal 1", KUL: "Terminal 1" };
/** The terminal Inventory gives for the flight, or the usual one at the airport. */
export const terminal = (c: string, given?: string) => (given ? `Terminal ${given.replace(/^terminal\s*/i, "")}` : TERMINAL[c] ?? "Main terminal");
const AIRPORT_NAMES: Record<string, string> = { DAC: "Hazrat Shahjalal Intl", CGP: "Shah Amanat Intl", CXB: "Cox's Bazar", ZYL: "Osmani Intl", SIN: "Changi", DXB: "Dubai Intl", KUL: "Kuala Lumpur Intl", BKK: "Suvarnabhumi", DOH: "Hamad Intl", MCT: "Muscat Intl", CCU: "Netaji Subhas Chandra Bose Intl", KTM: "Tribhuvan Intl", MLE: "Velana Intl", CAN: "Baiyun Intl" };
export const airportName = (c: string) => AIRPORT_NAMES[c] ?? `${city(c)} Airport`;

/* ---------- Seats (the map and prices come from the API) ---------- */
export type SeatType = ApiSeat["type"];
export type Seat = ApiSeat;

/* ---------- Add-ons ---------- */
/** Extra baggage is sold in steps of this many kg. */
export const BAG_STEP = 5;
/** Estimated CO2 in tonnes per passenger for a flight (the API uses the same rule). */
export const co2For = (mins: number) => Math.round(mins * 0.0021 * 100) / 100;

export type Meal = { key: string; name: string; tag: string; art: string; tone: string; preorder?: boolean };
export const MEAL_MENU: { first: Meal[]; second: Meal[] } = {
  first: [
    { key: "kacchi", tag: "Bangladeshi", name: "Kacchi biryani with borhani", art: "🍛", tone: "#F6E7CF" },
    { key: "khichuri", tag: "Bangladeshi", name: "Bhuna khichuri with beef curry", art: "🍲", tone: "#F3E2C4" },
    { key: "chicken", tag: "Western", name: "Grilled chicken with herb potatoes", art: "🍗", tone: "#EDE6DA" },
    { key: "fish", tag: "Western", name: "Baked fish with lemon butter sauce", art: "🐟", tone: "#E4ECEB" },
    { key: "thali", tag: "Bangladeshi", name: "Vegetable thali with dal and rice", art: "🥗", tone: "#E6EFDC", preorder: true },
    { key: "curry", tag: "Asian", name: "Green curry with jasmine rice", art: "🍜", tone: "#EAF0D8", preorder: true },
  ],
  second: [
    { key: "paratha", tag: "Bangladeshi", name: "Paratha with egg and potato bhaji", art: "🫓", tone: "#F4E6CE" },
    { key: "egg", tag: "Western", name: "Scrambled egg with hash brown", art: "🍳", tone: "#F6EDD3" },
    { key: "friedrice", tag: "Asian", name: "Fried rice with chilli chicken", art: "🍚", tone: "#EFE5D6", preorder: true },
    { key: "penne", tag: "Western", name: "Penne pasta in alfredo sauce", art: "🍝", tone: "#F2EBDD", preorder: true },
  ],
};
export const allMeals = [...MEAL_MENU.first, ...MEAL_MENU.second];

export const STOPOVER = { city: "Dhaka" };
export const CURRENCIES = [
  { code: "BDT", name: "Bangladeshi Taka (BDT)", rate: 1 },
  { code: "USD", name: "US Dollar (USD)", rate: 1 / 122 },
  { code: "AED", name: "UAE Dirham (AED)", rate: 1 / 33.2 },
  { code: "SGD", name: "Singapore Dollar (SGD)", rate: 1 / 91 },
];
