import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { SectionHead, wrap } from "./Container";
import coxsbazar from "@/assets/dest-coxsbazar.jpg";
import dubai from "@/assets/dest-dubai.jpg";
import singapore from "@/assets/dest-singapore.jpg";
import kualalumpur from "@/assets/dest-kualalumpur.jpg";
import bangkok from "@/assets/dest-bangkok.jpg";
import { useBooking } from "@/ibe/BookingContext";

const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
import male from "@/assets/dest-beach.jpg";

// Sample return fares from Dhaka in BDT, taxes included (demo data).
const PLACES = [
  { city: "Dubai", code: "DXB", dates: "14 Dec 2026 – 13 Jan 2027", economy: 38500, business: 96400, image: dubai, wide: true },
  { city: "Singapore", code: "SIN", dates: "18 Dec 2026 – 08 Jan 2027", economy: 32900, business: 84700, image: singapore },
  { city: "Bangkok", code: "BKK", dates: "20 Dec 2026 – 05 Jan 2027", economy: 27500, business: 71600, image: bangkok },
  { city: "Cox's Bazar", code: "CXB", dates: "12 – 15 Dec 2026", economy: 4999, business: 11900, image: coxsbazar },
  { city: "Kuala Lumpur", code: "KUL", dates: "22 Dec 2026 – 06 Jan 2027", economy: 29800, business: 78200, image: kualalumpur },
  { city: "Malé", code: "MLE", dates: "08 – 15 Feb 2027", economy: 34200, business: 88900, image: male, wide: true },
];
const ORIGINS: [string, string, number][] = [["Dhaka", "DAC", 1], ["Chattogram", "CGP", 1.06], ["Sylhet", "ZYL", 1.09]];

function Select({ caption, value, onChange, children, width }: { caption: string; value: string | number; onChange: (v: string) => void; children: React.ReactNode; width: string }) {
  return (
    <label className={`relative h-[52px] ${width} pl-4 pr-10 rounded-xl border border-ss-line bg-white flex flex-col justify-center cursor-pointer hover:border-ss-navy transition-colors`}>
      <span className="text-[12px] font-medium text-ss-muted leading-4">{caption}</span>
      <select value={value} onChange={e => onChange(e.target.value)} aria-label={caption} className="appearance-none bg-transparent text-[14px] text-ss-navy outline-none cursor-pointer">{children}</select>
      <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 text-ss-muted pointer-events-none" strokeWidth={1.5} />
    </label>
  );
}

/** "Places we think you'll love": photo tiles of mixed widths, priced for the chosen origin, trip type and cabin. */
export default function Destinations() {
  const navigate = useNavigate();
  const { reset } = useBooking();
  const [origin, setOrigin] = useState(0);
  const [trip, setTrip] = useState<"return" | "oneway">("return");
  const [cabin, setCabin] = useState<"economy" | "business">("economy");
  const [city, code, factor] = ORIGINS[origin];
  const price = (p: (typeof PLACES)[number]) => {
    const base = cabin === "economy" ? p.economy : p.business;
    return factor === 1 && trip === "return" ? base : Math.round((base * factor * (trip === "oneway" ? 0.58 : 1)) / 10) * 10;
  };

  return (
    <section className="bg-ss-tint py-24 font-brand">
      <div className={wrap}>
        <div className="flex flex-wrap items-end justify-between gap-6 mb-10">
          <SectionHead over={`FARES FROM ${city.toUpperCase()}`} title="Places we think you'll love" sub={`${trip === "return" ? "Return" : "One-way"} fares in BDT, taxes included. Prices change with your departure city, trip type and class.`} />
          <div className="flex flex-wrap items-center gap-3">
            <Select caption="From" value={origin} onChange={v => setOrigin(Number(v))} width="w-[200px]">
              {ORIGINS.map(([c, k], i) => <option key={k} value={i}>{c} ({k})</option>)}
            </Select>
            <div className="h-[52px] p-1 rounded-full border border-ss-line bg-white flex gap-1" role="radiogroup" aria-label="Trip type">
              {(["return", "oneway"] as const).map(t => (
                <button key={t} type="button" role="radio" aria-checked={trip === t} onClick={() => setTrip(t)}
                  className={`px-5 rounded-full text-[14px] font-medium transition-colors ${trip === t ? "bg-ss-navy text-white" : "text-ss-muted hover:text-ss-navy"}`}>
                  {t === "return" ? "Return" : "One way"}
                </button>
              ))}
            </div>
            <Select caption="Class" value={cabin} onChange={v => setCabin(v as "economy" | "business")} width="w-[160px]">
              <option value="economy">Economy</option><option value="business">Business</option>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 auto-rows-[240px] md:auto-rows-[320px] gap-6">
          {PLACES.map(p => (
            <button key={p.code} type="button"
              onClick={() => { reset({ trip, from: code, to: p.code, depart: inDays(7), ret: inDays(14), adults: 1, children: 0, infants: 0, cabin, miles: false, promo: "" }); navigate("/flights/select"); }}
              className={`group relative rounded-2xl overflow-hidden text-left ${p.wide ? "col-span-2" : ""}`}>
              <img src={p.image} alt={p.city} className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-[900ms]" />
              <div className="absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-b from-transparent to-[rgba(14,59,58,0.85)]" />
              <div className="absolute left-6 right-6 bottom-6 text-white">
                <p className="text-[28px] leading-[34px]">{p.city}</p>
                <p className="mt-1 text-[12px] font-medium text-white/80">{p.dates}</p>
                <span className="mt-1 inline-block rounded-full bg-white px-3 py-1.5 text-[12px] font-medium text-ss-navy">
                  {cabin === "economy" ? "Economy" : "Business"} from BDT {price(p).toLocaleString("en-US")}
                </span>
              </div>
            </button>
          ))}
        </div>
        <div className="flex justify-center mt-10">
          <Link to="/book-flights" className="h-12 px-8 rounded-full border border-ss-navy text-ss-navy text-[14px] font-medium flex items-center hover:bg-ss-navy/90 hover:text-white transition-colors">View more fares</Link>
        </div>
      </div>
    </section>
  );
}
