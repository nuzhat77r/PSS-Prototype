import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowUpCircle, Armchair, BedDouble, CheckCircle2, CircleX, Gift, Luggage, Plane, RefreshCcw, Share2, X } from "lucide-react";
import { toast } from "sonner";
import imgSIN from "@/assets/dest-singapore.jpg";
import imgBKK from "@/assets/dest-bangkok.jpg";
import imgDXB from "@/assets/dest-dubai.jpg";
import imgKUL from "@/assets/dest-kualalumpur.jpg";
import imgCXB from "@/assets/dest-coxsbazar.jpg";
import imgBeach from "@/assets/dest-beach.jpg";

const DEST_IMG: Record<string, string> = { SIN: imgSIN, BKK: imgBKK, DXB: imgDXB, SHJ: imgDXB, AUH: imgDXB, KUL: imgKUL, CXB: imgCXB };
import IbeLayout, { btnGhost, btnPrimary } from "../IbeLayout";
import { useBooking, legsOf, Pick, adultFare, adultMiles, offerOf, miles } from "../BookingContext";
import { city, family, fareLabel, fmtDash, fmtDur, money, nextDay } from "../data";

/** One selected flight under a teal date bar, as on the mockup's flight summary. */
export function LegRow({ p, date, details = true }: { p: Pick; date: string; details?: boolean }) {
  const f = p.flight;
  const [open, setOpen] = useState(false);
  const award = useBooking().s.search.miles;
  return (
    <div className="bg-white shadow-[0_2px_8px_rgba(14,59,58,0.1)]">
      <p className="bg-ss-navy text-white text-[13px] px-4 py-1.5 flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" /> {fmtDash(date)}</p>
      <div className="px-6 py-5 grid grid-cols-[48px_auto_1fr_auto_1fr_auto_auto] items-center gap-5">
        <Plane className="h-7 w-7 -rotate-45 text-ss-navy" strokeWidth={1.25} />
        <div className="text-right"><p className="text-[11px] text-ss-muted">{f.from}</p><p className="text-[16px] font-medium">{f.dep}</p></div>
        <div className="text-center text-[11px] text-ss-muted min-w-[120px]">{fmtDur(f.mins)}<div className="h-px bg-ss-line my-1 relative"><Plane className="absolute -left-1 -top-[6px] h-3 w-3 rotate-45 text-ss-navy" /></div><span className="underline">{f.stop ? `1 stop · ${f.stop}` : "Non-stop"}</span></div>
        <div><p className="text-[11px] text-ss-muted">{f.to}</p><p className="text-[16px] font-medium">{f.arr}{nextDay(f) && <sup className="text-[10px] ml-0.5">+1</sup>}</p></div>
        <p className="text-[13px] text-ss-muted">{fareLabel(p.fare)} <span className="block text-[11px]">{f.no} · {f.aircraft}</span></p>
        {award
          ? <p className="text-[16px] font-medium">{miles(adultMiles(p))} <span className="block text-[11px] text-ss-muted font-normal">+ {money(offerOf(p)?.adult.taxes ?? 0)} per adult</span></p>
          : <p className="text-[16px] font-medium">{money(adultFare(p))} <span className="text-[11px] text-ss-muted font-normal">per adult</span></p>}
        {details && <button type="button" onClick={() => setOpen(o => !o)} className="pl-5 border-l border-ss-line text-[12px] font-semibold text-ss-navy underline tracking-[0.04em]">FLIGHT DETAILS</button>}
      </div>
      {open && <div className="border-t border-ss-line px-6 py-3 text-[12px] text-ss-muted">{city(f.from)} ({f.from}) → {f.stop ? `${city(f.stop)} (${f.stop}) → ` : ""}{city(f.to)} ({f.to}) · {f.no} · {f.aircraft} · Operated by US-Bangla Airlines · Check-in baggage {offerOf(p)?.baggageKg ? `${offerOf(p)!.baggageKg}kg` : family(p.fare).baggage} · Booking class {offerOf(p)?.rbd}</div>}
    </div>
  );
}

const ROWS: { icon: typeof Luggage; label: string; note?: string; get: (p: Pick) => string; good?: (v: string) => boolean; group: 1 | 2 }[] = [
  { icon: Luggage, label: "Baggage", get: p => (offerOf(p)?.baggageKg ? `${offerOf(p)!.baggageKg}kg` : family(p.fare).bagShort), group: 1 },
  { icon: Armchair, label: "Seat selection", get: p => family(p.fare).key === "eco-light" ? "From BDT 1,200" : family(p.fare).cabin === "business" || family(p.fare).key === "eco-flex" ? "Complimentary (all seats)" : "Complimentary (standard seats)", good: v => v.startsWith("Compl"), group: 1 },
  { icon: Gift, label: "Earn SkyStar Miles", get: p => `${Math.round(p.flight.mins * 8 * family(p.fare).miles / 100).toLocaleString()} SkyStar Miles`, group: 1 },
  { icon: ArrowUpCircle, label: "Upgrade with miles", get: p => family(p.fare).upgrade === "Eligible" ? "Allowed" : "Not allowed", group: 1 },
  { icon: CircleX, label: "Booking cancellation fee", get: p => (offerOf(p) && !offerOf(p)!.refundable ? "Not allowed" : family(p.fare).refund), good: v => v.startsWith("Free"), group: 2 },
  { icon: RefreshCcw, label: "Booking change fee", note: "(a fare difference may apply)", get: p => family(p.fare).change.replace(" + fare difference", ""), good: v => v.startsWith("Free"), group: 2 },
];

export default function Summary() {
  const { s, set } = useBooking();
  const nav = useNavigate();
  const [ask, setAsk] = useState(false);
  const [nights, setNights] = useState(s.stopover || 0);
  if (!s.out || (s.search.trip === "return" && !s.back)) return <Navigate to="/flights/select" replace />;
  const legs = legsOf(s);
  const dest = city(s.search.to);
  const packageImg = DEST_IMG[s.search.to] ?? imgBeach;
  // The stopover is in the city the journey connects in; on a trip from Dhaka without a connection, at the destination.
  const stopCode = s.out.flight.stop ?? (s.search.from !== "DAC" ? "DAC" : s.search.to);
  const stopCity = city(stopCode);
  const go = () => nav("/flights/passengers");

  return (
    <IbeLayout step={0} panel="search">
      <div className="max-w-[1248px] mx-auto px-6 pt-8">
        <div className="bg-white px-6 py-5 shadow-[0_1px_4px_rgba(14,59,58,0.06)] flex flex-wrap items-end gap-3">
          <div>
            <p className="text-[13px] font-semibold text-ss-navy">{s.search.trip === "return" ? "Round trip" : "One way"}</p>
            <h1 className="mt-1 flex items-center gap-3 font-brand text-[26px] font-light"><span className="h-7 w-7 rounded-full border border-ss-navy grid place-items-center"><Plane className="h-3.5 w-3.5 rotate-45" /></span>{city(s.search.from)} <span className="text-[16px] text-ss-muted">to</span> {dest}</h1>
          </div>
          <button type="button" className="ml-auto flex items-center gap-1 text-[12px] text-ss-navy" onClick={() => { navigator.clipboard?.writeText(location.href).catch(() => {}); toast.success("Search link copied"); }}><Share2 className="h-3.5 w-3.5" /> Save and share your search</button>
        </div>

        <div className="bg-[#EEF3F1] px-6 md:px-12 py-6">
          {legs.map((l, i) => (
            <section key={l.key} className={i ? "mt-8 pt-6 border-t border-ss-line" : ""}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-brand text-[18px] font-normal">{l.key === "out" ? "Departing flights" : "Returning flights"}</h2>
                <button type="button" onClick={() => { set(l.key === "out" ? { out: null, back: null } : { back: null }); nav("/flights/select"); }} className="text-[12px] text-ss-navy">Change Flight</button>
              </div>
              {l.key === "out" && (
                <div className="mb-3 bg-white shadow-[0_2px_8px_rgba(14,59,58,0.1)] grid md:grid-cols-[140px_1fr_auto] items-stretch">
                  <div className="bg-ss-navy text-white flex flex-col items-center justify-center gap-1.5 py-5">
                    <BedDouble className="h-9 w-9" strokeWidth={1.25} />
                    <span className="text-[11px] font-semibold tracking-[0.18em]">HOLIDAYS</span>
                  </div>
                  <div className="px-5 py-4">
                    <p className="text-[16px] text-ss-navy">{stopCity} Stopover</p>
                    <p className="mt-1 text-[12px] text-ss-muted">Break your journey in {stopCity}: a hotel with breakfast, airport transfers and a half-day city tour, from {money(s.prices?.stopoverPerNight ?? 6500)} a night, all on one booking.</p>
                    <p className="mt-2.5 flex flex-wrap gap-x-6 gap-y-1 text-[12px]">{["Hotels", "Flight", "Tour", "Transfers"].map(x => <span key={x} className="flex items-center gap-1"><CheckCircle2 className="h-4 w-4 fill-[#0E3B3A] text-white" />{x}</span>)}</p>
                  </div>
                  <div className="px-5 py-4 flex flex-col items-end justify-center text-right">
                    {s.stopover ? <><p className="text-[13px] text-ss-navy font-semibold">{s.stopover} night{s.stopover > 1 ? "s" : ""} in {stopCity} added</p><button type="button" onClick={() => set({ stopover: 0 })} className="mt-1 text-[12px] text-ss-muted underline">Remove</button></>
                      : <button type="button" onClick={() => setAsk(true)} className="h-10 px-6 rounded-full bg-ss-red text-white text-[13px] font-semibold hover:bg-ss-red-hover shadow-[0_6px_16px_-6px_rgba(227,27,35,0.5)]">Include Stopover</button>}
                  </div>
                </div>
              )}
              <LegRow p={l.p} date={l.date} />
            </section>
          ))}
          <div className="mt-8 flex items-center"><button type="button" className={btnGhost} onClick={() => nav("/flights/select")}>Back</button><button type="button" className={`${btnPrimary} ml-auto`} onClick={go}>Continue</button></div>
        </div>

        <div className="bg-white mt-6 px-6 md:px-9 py-8">
          <h2 className="font-brand text-[22px] font-normal text-ss-navy">Here's a summary of fare conditions</h2>
          <p className="mt-3 text-[14px]">For more information, refer to the <span className="text-ss-navy">full fare conditions</span>.</p>
          <div className="mt-5 border border-ss-line overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr>
                  <th className="bg-[#EEF3F1] text-left px-5 py-3 font-semibold w-[34%]">Fare Conditions</th>
                  {legs.map(l => <th key={l.key} className="bg-ss-navy text-white px-4 py-2 font-medium border-l border-white/20">{l.p.flight.from} - {l.p.flight.to}<span className="block font-semibold">{fareLabel(l.p.fare)}</span></th>)}
                </tr>
              </thead>
              {[1, 2].map(g => (
                <tbody key={g} className={g === 2 ? "bg-[#F6F8F7]" : ""}>
                  {ROWS.filter(r => r.group === g).map(r => (
                    <tr key={r.label}>
                      <td className="px-5 py-2.5"><span className="flex items-start gap-3 font-medium text-ss-navy"><r.icon className="h-5 w-5 text-ss-navy shrink-0" strokeWidth={1.75} /><span>{r.label}{r.note && <span className="block text-[11px] font-normal text-ss-navy">{r.note}</span>}</span></span></td>
                      {legs.map(l => { const v = r.get(l.p); return <td key={l.key} className={`px-4 py-2.5 text-center border-l border-ss-line font-semibold ${r.good?.(v) ? "text-[#15803D]" : v === "Not allowed" ? "text-ss-muted font-medium" : ""}`}>{v}</td>; })}
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
            <div className="border-t border-ss-line px-5 py-5 space-y-3 text-[13px]">
              <p>Cancellation, booking change and no-show fees will follow the more restrictive fare condition or the higher fee.</p>
              <p>Fees shown are indicative. As some fees are set in US dollars, the actual amount may vary with exchange rates.</p>
              <p className="font-semibold">Fares are not guaranteed until payment is completed.</p>
            </div>
          </div>
          <div className="mt-6 flex justify-end"><button type="button" onClick={go} className="h-12 px-10 rounded-full bg-ss-red text-white shadow-[0_6px_16px_-4px_rgba(227,27,35,0.45)] hover:bg-ss-red-hover text-[13px] font-semibold tracking-[0.12em]">PROCEED</button></div>
        </div>
      </div>

      {ask && (
        <div className="fixed inset-0 z-50 bg-ss-navy/50 grid place-items-center p-4" onClick={() => setAsk(false)}>
          <div className="bg-white rounded-xl w-full max-w-[420px] overflow-hidden shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="relative"><img src={packageImg} alt="" className="h-40 w-full object-cover" /><button type="button" aria-label="Close" onClick={() => setAsk(false)} className="absolute top-3 right-3 h-8 w-8 rounded-full bg-white grid place-items-center"><X className="h-4 w-4" /></button></div>
            <div className="p-6">
              <p className="text-[15px]">How many nights would you like to stop over in {stopCity}?</p>
              <select value={nights} onChange={e => setNights(+e.target.value)} className="mt-3 h-11 w-full rounded-md border border-ss-line bg-[#F6F8F7] px-3 text-[14px]">
                <option value={0}>Please select</option>{[1, 2, 3, 4, 5, 6, 7].map(n => <option key={n} value={n}>{n} night{n > 1 ? "s" : ""}</option>)}
              </select>
              <p className="mt-2 text-[12px] text-ss-muted">From {money(s.prices?.stopoverPerNight ?? 6500)} per room per night, including breakfast, transfers and a half-day tour.</p>
              <button type="button" disabled={!nights} onClick={() => { set({ stopover: nights }); setAsk(false); }} className={`${btnPrimary} mt-5 w-full`}>Add to my trip</button>
            </div>
          </div>
        </div>
      )}
    </IbeLayout>
  );
}
