import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, Armchair, ArrowRightLeft, Briefcase, Check, ChevronDown, ChevronLeft, ChevronRight, CreditCard, Loader2, Luggage, Plane, Share2, Star, Wifi, X } from "lucide-react";
import { toast } from "sonner";
import upgradeImg from "@/assets/booking-upgrade-premium.jpg";
import modalImg from "@/assets/booking-passenger-hero.jpg";
import IbeLayout, { btnPrimary } from "../IbeLayout";
import { useBooking, Pick, miles } from "../BookingContext";
import { Cabin, FAMILIES, FareFamily, Flight, airportName, city, fmtDate, fmtDur, money, nextDay, terminal } from "../data";
import { api, useApi } from "../api";

const shift = (d: string, n: number) => new Date(new Date(d + "T00:00").getTime() + n * 864e5 + 12 * 36e5).toISOString().slice(0, 10);
/** Price shown on the results: one adult, one way, taxes included, as the API priced it; in miles on a reward search. */
const shown = (f: Flight, c: Cabin, fam?: FareFamily, award = false) =>
  award ? (fam ? f.fares[fam.key]?.adult.miles ?? null : f.miles?.[c] ?? null) : (fam ? f.fares[fam.key]?.adult.total ?? null : f.base[c]);
const price = (n: number, award: boolean) => (award ? miles(n) : money(n));
const SORTS = [["rec", "Recommended"], ["dep", "Departure time"], ["arr", "Arrival time"], ["dur", "Duration"], ["fare", "Fare"]] as const;
const CABIN_HEAD: Record<Cabin, string> = { economy: "bg-ss-navy", business: "bg-[#4E6B66]" };

/** Expanded "View details": each segment with airport names, terminals and aircraft. */
function Details({ f, date, onHide }: { f: Flight; date: string; onHide: () => void }) {
  const segs = f.segments.map(sg => ({ a: sg.from, b: sg.to, d: sg.dep, r: sg.arr, dd: sg.departDate, ad: sg.arriveDate, m: sg.mins, no: sg.no, ac: sg.aircraft, ta: sg.departureTerminal, tb: sg.arrivalTerminal }));
  const flying = segs.reduce((t, x) => t + x.m, 0);
  return (
    <div className="border-t border-ss-line bg-white px-6 py-5 text-[13px]">
      {segs.map((sg, i) => (
        <div key={i}>
          <div className="grid grid-cols-[130px_1fr_130px_1fr] gap-4 items-center">
            <div><p className="text-ss-muted text-[12px]">{fmtDate(sg.dd || date, { day: "numeric", month: "short", year: "numeric" })}</p><p className="text-[20px] font-medium">{sg.d}</p><p className="font-semibold">{sg.a}</p><p className="text-ss-muted text-[12px]">{airportName(sg.a)}<br />{terminal(sg.a, sg.ta)}</p></div>
            <div className="text-center text-ss-muted text-[12px]">{fmtDur(sg.m)}<div className="h-px bg-ss-line my-1.5 relative"><Plane className="absolute left-0 -top-[7px] h-3.5 w-3.5 rotate-45 text-ss-navy" /></div></div>
            <div><p className="text-ss-muted text-[12px]">{fmtDate(sg.ad || date, { day: "numeric", month: "short", year: "numeric" })}</p><p className="text-[20px] font-medium">{sg.r}</p><p className="font-semibold">{sg.b}</p><p className="text-ss-muted text-[12px]">{airportName(sg.b)}<br />{terminal(sg.b, sg.tb)}</p></div>
            <div><p className="font-medium">{sg.no.replace(/^([A-Z0-9]{2})(\d)/, "$1 $2")}</p><p className="text-ss-muted">{sg.ac || f.aircraft}</p><p className="text-ss-navy">{[f.base.economy != null && "Economy", f.base.business != null && "Business"].filter(Boolean).join(" · ")}</p></div>
          </div>
          <p className="mt-2 text-ss-muted text-[12px]">Operated by US-Bangla Airlines</p>
          {i < segs.length - 1 && <p className="my-3 rounded bg-[#EEF3F1] py-1.5 text-center text-[12px]">Connect at {city(sg.b)} ({sg.b}) · {fmtDur(Math.max(0, f.mins - flying))}</p>}
        </div>
      ))}
      <div className="mt-3 flex items-center">
        <p className="rounded bg-[#EEF3F1] px-4 py-1.5 text-[12px]">Total duration {fmtDur(f.mins)}</p>
        <button type="button" onClick={onHide} className="ml-auto text-[12px] font-medium text-ss-navy flex items-center gap-1">Hide details <ChevronDown className="h-3.5 w-3.5 rotate-180" /></button>
      </div>
    </div>
  );
}

const Section = ({ icon: Icon, title, children }: { icon: typeof Luggage; title: string; children: React.ReactNode }) => (
  <div className="py-3 border-t border-ss-line first:border-t-0">
    <p className="flex items-center gap-2 text-[13px] text-ss-navy font-medium"><Icon className="h-4 w-4" strokeWidth={1.75} />{title}</p>
    <div className="mt-1.5 pl-6 space-y-0.5 text-[12px] text-ss-navy">{children}</div>
  </div>
);
const Line = ({ k, v }: { k: string; v: string }) => <p><span className="text-ss-muted">{k}</span> <b className="font-semibold">{v}</b></p>;

/** Fare cards for one cabin, with the upgrade panel on the right. */
function FarePanel({ f, cabin, onSelect, onUpgrade }: { f: Flight; cabin: Cabin; onSelect: (fam: FareFamily) => void; onUpgrade: () => void }) {
  const fams = FAMILIES.filter(x => x.cabin === cabin);
  const award = useBooking().s.search.miles;
  const canUpgrade = cabin === "economy" && f.base.business != null;
  return (
    <div className="border-t border-ss-line bg-[#F1F6F4] p-4 md:p-5">
      <div className="grid gap-4 md:grid-cols-4">
        {fams.map(x => { const o = f.fares[x.key]; return (
          <div key={x.key} className={`relative bg-white border-t-[3px] border-ss-navy flex flex-col ${o ? "" : "opacity-60"}`}>
            {x.tag && <span className="absolute -top-[3px] right-0 bg-ss-navy text-white text-[10px] font-medium px-2 py-0.5">{x.tag}</span>}
            <p className="pt-4 text-center text-[18px] font-light text-ss-navy">{x.name}</p>
            <div className="px-4 pb-2 flex-1">
              <Section icon={Armchair} title="Seat"><p>{x.seat}</p></Section>
              <Section icon={Luggage} title="Baggage"><Line k="Cabin baggage" v={x.cabinBag} /><Line k="Check-in baggage" v={o?.baggageKg ? `${o.baggageKg}kg` : x.baggage} /></Section>
              <Section icon={Star} title="Loyalty"><Line k="SkyStar Miles" v={Math.round(f.mins * 8 * x.miles / 100).toLocaleString()} /><Line k="Upgrade with miles" v={x.upgrade} /></Section>
              <Section icon={ArrowRightLeft} title="Flexibility"><Line k="Flight change fee" v={x.change} /><Line k="Cancellation fee" v={o && !o.refundable ? "Not allowed" : x.refund} /><Line k="Standby for earlier flight" v={x.standby} /></Section>
            </div>
            {o ? <>
              <p className="text-center text-[20px] font-medium pt-2">{award ? miles(o.adult.miles ?? 0) : money(o.adult.total)}</p>
              {award && <p className="text-center text-[12px] text-ss-navy">+ {money(o.adult.taxes)} taxes and fees</p>}
              <p className="text-center text-[11px] text-ss-muted pb-2">{f.demo ? "Sample fare" : `Class ${o.rbd}`}{o.seats <= 9 ? ` · ${o.seats} seat${o.seats > 1 ? "s" : ""} left` : ""}</p>
              <button type="button" onClick={() => onSelect(x)} className="mx-4 mb-4 h-10 rounded-full bg-ss-red text-white shadow-[0_6px_16px_-4px_rgba(227,27,35,0.45)] hover:bg-ss-red-hover text-[13px] font-semibold">Select {x.name}</button>
            </> : <>
              <p className="text-center text-[15px] text-ss-muted py-3">Not available on this flight</p>
              <span className="mx-4 mb-4 h-10" />
            </>}
          </div>
        ); })}
        {fams.length < 4 && (
          <div className={`relative overflow-hidden min-h-[420px] text-white ${fams.length === 2 ? "md:col-span-2" : ""}`}>
            <img src={upgradeImg} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(14,59,58,0)_35%,rgba(14,59,58,0.92)_80%)]" />
            <div className="absolute inset-x-0 bottom-0 p-5">
              {canUpgrade ? <>
                <p className="text-[22px] font-light leading-tight">Upgrade to Business</p>
                <p className="mt-2 text-[12px] text-white/85">Lie back in a wider seat, enjoy lounge access and priority boarding, from {price((shown(f, "business", undefined, award) ?? 0) - (shown(f, "economy", undefined, award) ?? 0), award)} more.</p>
                <button type="button" onClick={onUpgrade} className="mt-4 h-10 w-full bg-white text-ss-navy text-[13px] font-medium hover:bg-ss-tint">View Fares</button>
              </> : <>
                <p className="text-[12px] text-white/75">Business Class</p>
                <p className="text-[22px] font-light leading-tight">A space for all your belongings</p>
                <p className="mt-2 text-[12px] text-white/85">Relax or work with ease with a larger meal table, a cocktail table and more personal storage space.</p>
              </>}
              <p className="mt-4 flex justify-center gap-1.5">{[0, 1, 2, 3, 4].map(i => <span key={i} className={`h-1.5 w-1.5 rounded-full ${i === 3 ? "bg-white" : "bg-white/40"}`} />)}</p>
            </div>
          </div>
        )}
      </div>
      <p className="mt-3 text-[11px] text-ss-muted">Please view the <span className="text-ss-navy">fare condition explanation</span> to find the detailed explanation of each fare condition.</p>
    </div>
  );
}

/** One flight row: times, route, flight number, then a price cell per cabin. */
function FlightRow({ f, date, open, onOpen, lowest, onSelect }: { f: Flight; date: string; open: Cabin | null; onOpen: (c: Cabin | null) => void; lowest: number; onSelect: (fam: FareFamily) => void }) {
  const [details, setDetails] = useState(false);
  const award = useBooking().s.search.miles;
  return (
    <div className="bg-white shadow-[0_1px_4px_rgba(14,59,58,0.08)]">
      <div className="grid md:grid-cols-[1fr_200px_200px] md:gap-x-2">
        <div className="px-4 py-4 grid grid-cols-[auto_1fr_auto_auto] gap-x-4 items-center">
          <div><p className="text-[20px] font-medium leading-none">{f.dep}</p><p className="mt-1 text-[11px] font-semibold">{f.from}</p></div>
          <div className="flex items-center gap-2 min-w-[110px]">
            <Plane className="h-3.5 w-3.5 rotate-45 text-ss-navy shrink-0" />
            <div className="flex-1 text-center">
              <p className="text-[10px] text-ss-muted">{fmtDur(f.mins)}</p>
              <div className="relative h-px bg-ss-line my-1">{f.stop && <span className="absolute left-1/2 -translate-x-1/2 -top-[2px] h-[5px] w-[5px] rounded-full bg-ss-navy" />}</div>
              <p className={`text-[10px] ${f.stop ? "text-ss-navy font-semibold" : "text-ss-muted"}`}>{f.stop ?? "Non-stop"}</p>
            </div>
          </div>
          <div><p className="text-[20px] font-medium leading-none">{f.arr}{nextDay(f) && <sup className="text-[10px] text-ss-navy ml-0.5">+1</sup>}</p><p className="mt-1 text-[11px] font-semibold">{f.to}</p></div>
          <div className="text-[11px] leading-tight min-w-[150px]">
            <p className="flex items-center gap-1.5"><Plane className="h-3 w-3 -rotate-45 text-ss-navy" /> US-Bangla Airlines · {f.no} {f.mins > 120 && <Wifi className="h-3 w-3 text-ss-muted" />}</p>
            <p className="text-ss-muted pl-[18px]">{f.aircraft}{f.demo && <span title="Sample schedule and fare: this route has no priced flight in the reservation system yet" className="ml-1.5 rounded-sm bg-[#FFF4E5] px-1 py-px text-[9px] font-semibold uppercase tracking-[0.06em] text-[#B45309]">Sample</span>}</p>
            <button type="button" onClick={() => setDetails(d => !d)} className="mt-1 pl-[18px] text-ss-navy font-medium flex items-center gap-0.5">View details <ChevronDown className={`h-3 w-3 transition-transform ${details ? "rotate-180" : ""}`} /></button>
          </div>
        </div>
        {(["economy", "business"] as Cabin[]).map(c => {
          const p = shown(f, c, undefined, award);
          const on = open === c;
          if (p == null) return <div key={c} className="hidden md:grid place-items-center bg-[#F4F6F5] text-[12px] text-ss-muted border-t-[3px] border-transparent">Not available</div>;
          return (
            <button key={c} type="button" onClick={() => onOpen(on ? null : c)}
              className={`relative border-t-[3px] text-center py-4 transition-colors ${on ? `${CABIN_HEAD[c]} border-transparent text-white` : `bg-white border-ss-navy hover:bg-ss-tint ${c === "business" ? "!border-[#4E6B66]" : ""}`}`}>
              {f.seats[c] && <span className="absolute top-0 left-0 bg-[#C2410C] text-white text-[10px] font-medium px-1.5 py-0.5">{f.seats[c]} seats left</span>}
              <span className={`block text-[10px] ${on ? "text-white/80" : "text-ss-navy"}`}>From</span>
              <span className={`block text-[16px] font-medium ${on ? "" : "text-ss-navy"}`}>{price(p, award)}</span>
              <ChevronDown className={`mx-auto h-3.5 w-3.5 transition-transform ${on ? "rotate-180" : "text-ss-navy"}`} />
              {p === lowest && !on && <span className="absolute bottom-0 right-0 w-0 h-0 border-l-[10px] border-l-transparent border-b-[10px] border-b-[#D92D20]" />}
              {on && <span className="absolute -bottom-[9px] left-1/2 -translate-x-1/2 w-0 h-0 border-x-[9px] border-x-transparent border-t-[9px] border-t-current text-inherit" style={{ color: c === "economy" ? "#0E3B3A" : "#4E6B66" }} />}
            </button>
          );
        })}
      </div>
      {details && <Details f={f} date={date} onHide={() => setDetails(false)} />}
      {open && <FarePanel f={f} cabin={open} onSelect={onSelect} onUpgrade={() => onOpen("business")} />}
    </div>
  );
}

/** "More choices. More flexibility. More value." shown when someone picks Light. */
function UpsellModal({ f, onKeep, onUpgrade, onClose }: { f: Flight; onKeep: () => void; onUpgrade: () => void; onClose: () => void }) {
  const award = useBooking().s.search.miles;
  const diff = (shown(f, "economy", FAMILIES.find(x => x.key === "eco-essential"), award) ?? 0) - (shown(f, "economy", FAMILIES.find(x => x.key === "eco-light"), award) ?? 0);
  return (
    <div className="fixed inset-0 z-50 bg-ss-navy/50 grid place-items-center p-4" onClick={onClose}>
      <div className="bg-white w-full max-w-[860px] grid md:grid-cols-[300px_1fr] overflow-hidden shadow-2xl animate-fade-in" onClick={e => e.stopPropagation()}>
        <img src={modalImg} alt="" className="hidden md:block h-full w-full object-cover" />
        <div className="relative p-8">
          <button type="button" onClick={onClose} aria-label="Close" className="absolute top-4 right-4 text-ss-navy"><X className="h-6 w-6" strokeWidth={1.5} /></button>
          <p className="text-[26px] font-light text-ss-navy pr-8">More choices. More flexibility. More value.</p>
          <p className="mt-3 text-[14px]">Upgrade for just <b>{price(diff, award)}</b> more per sector and enjoy the benefits of Essential.</p>
          <ul className="mt-5 space-y-2.5 text-[14px]">
            <li className="flex items-center gap-3"><Armchair className="h-4 w-4 text-ss-navy" /> Free seat pre-selection (regular)</li>
            <li className="flex items-center gap-3"><Briefcase className="h-4 w-4 text-ss-navy" /> Extra piece of check-in baggage (23kg)</li>
            <li className="flex items-center gap-3"><Star className="h-4 w-4 text-ss-navy" /> Upgrade with SkyStar Miles</li>
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            <button type="button" onClick={onKeep} className="h-11 px-6 rounded-full border border-ss-navy/25 text-ss-navy text-[14px] font-medium hover:border-ss-navy/60 hover:bg-[#F6F8F7]">Continue with Light</button>
            <button type="button" onClick={onUpgrade} className="h-11 px-6 rounded-full bg-ss-red text-white shadow-[0_6px_16px_-4px_rgba(227,27,35,0.45)] hover:bg-ss-red-hover text-[14px] font-semibold">Upgrade to Essential</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function FlightSelect() {
  const { s, set } = useBooking();
  const nav = useNavigate();
  const q = s.search;
  const returning = q.trip === "return" && !!s.out;
  const [from, to, date] = returning ? [q.to, q.from, q.ret] : [q.from, q.to, q.depart];
  const [open, setOpen] = useState<{ id: string; c: Cabin } | null>(null);
  const [sort, setSort] = useState<(typeof SORTS)[number][0]>("rec");
  const [filter, setFilter] = useState(false);
  const [nonstop, setNonstop] = useState(false);
  const [all, setAll] = useState(false);
  const [upsell, setUpsell] = useState<Flight | null>(null);

  const party = [q.adults, q.children, q.infants] as const;
  const found = useApi(from && to && date ? `flights:${from}:${to}:${date}:${party.join(",")}` : null, () => api.flights(from, to, date, ...party));
  const days = [-3, -2, -1, 0, 1, 2, 3].map(n => shift(date, n));
  const strip = useApi(`low:${from}:${to}:${days[0]}:${days[6]}:${q.miles}`, () => api.lowestFares(from, to, days[0], days[6], "economy", q.miles), 300);
  const flights = useMemo(() => {
    const fs = (found.data?.flights ?? []).filter(f => !nonstop || !f.stop);
    const by = { rec: (a: Flight, b: Flight) => (a.stop ? 1 : 0) - (b.stop ? 1 : 0) || a.dep.localeCompare(b.dep), dep: (a: Flight, b: Flight) => a.dep.localeCompare(b.dep),
      arr: (a: Flight, b: Flight) => a.arr.localeCompare(b.arr), dur: (a: Flight, b: Flight) => a.mins - b.mins, fare: (a: Flight, b: Flight) => (a.base.economy ?? 0) - (b.base.economy ?? 0) }[sort];
    return [...fs].sort(by);
  }, [found.data, sort, nonstop]);
  const lowest = Math.min(...flights.map(f => shown(f, "economy", undefined, q.miles) ?? Infinity));
  const today = new Date().toISOString().slice(0, 10);
  const setDate = (d: string) => { set({ search: returning ? { ...q, ret: d } : { ...q, depart: d, ret: q.ret < d ? d : q.ret } }); setOpen(null); };

  const choose = (f: Flight, fare: string) => {
    const pick: Pick = { flight: f, fare };
    setUpsell(null); setOpen(null);
    if (!returning) {
      set({ out: pick, back: null, seats: {}, prices: null, held: null, quote: null, quoteKey: "" });
      if (q.trip === "oneway") nav("/flights/summary"); else window.scrollTo({ top: 0, behavior: "smooth" });
    } else { set({ back: pick, seats: {}, held: null }); nav("/flights/summary"); }
  };

  return (
    <IbeLayout step={0} panel="search">
      <div className="max-w-[1248px] mx-auto px-6 pt-8">
        <div className="bg-white px-6 pt-6 pb-1 shadow-[0_1px_4px_rgba(14,59,58,0.06)]">
          <p className="text-[13px] font-semibold text-ss-navy">{returning ? "Returning flight" : "Departing flight"}</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <span className="h-7 w-7 rounded-full border border-ss-navy grid place-items-center"><Plane className="h-3.5 w-3.5 rotate-45" /></span>
            <h1 className="font-brand text-[26px] font-light">{city(from)} <span className="text-[16px] text-ss-muted">to</span> {city(to)}</h1>
            <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="ml-2 text-[12px] text-ss-navy font-medium">Modify search</button>
            {returning && s.out && <span className="ml-auto text-[12px] text-ss-muted">Departing: {s.out.flight.no} · {s.out.flight.dep} · <button type="button" className="text-ss-navy font-medium" onClick={() => set({ out: null, back: null })}>Change</button></span>}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-[12px]">
            {q.miles
              ? <p className="text-ss-muted">Price displayed is the <b className="text-ss-navy">one-way reward fare per adult in SkyStar Miles</b>. Taxes, fees and charges are paid in cash.</p>
              : <p className="text-ss-muted">Price displayed is the <b className="text-ss-navy">one-way fare per adult</b> and includes taxes, fees and charges.</p>}
            <button type="button" className="ml-auto flex items-center gap-1 text-ss-navy" onClick={() => { navigator.clipboard?.writeText(location.href).catch(() => {}); toast.success("Search link copied"); }}><Share2 className="h-3.5 w-3.5" /> Save and share your search</button>
          </div>

          {/* Date strip */}
          <div className="mt-4 flex items-stretch">
            <button type="button" aria-label="Earlier dates" onClick={() => setDate(shift(date, -1))} disabled={shift(date, -1) < today} className="px-2 text-ss-navy disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button>
            <div className="flex-1 grid grid-cols-7 gap-1">
              {days.map(d => {
                const p = strip.data?.fares[d];
                const on = d === date;
                const off = d < today || (returning && d < q.depart);
                return (
                  <button key={d} type="button" disabled={off} onClick={() => setDate(d)}
                    className={`py-2 text-center border transition-colors disabled:opacity-35 ${on ? "bg-ss-navy border-ss-navy text-white" : "bg-white border-ss-line hover:border-ss-navy"}`}>
                    <span className="block text-[12px] font-medium">{fmtDate(d)}</span>
                    <span className={`block text-[11px] ${on ? "text-white/80" : p ? "text-ss-navy" : "text-ss-muted"}`}>{p ? `From ${price(p, q.miles)}` : strip.loading ? "…" : "No flights"}</span>
                  </button>
                );
              })}
            </div>
            <button type="button" aria-label="Later dates" onClick={() => setDate(shift(date, 1))} className="px-2 text-ss-navy"><ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>

        <div className="bg-[#EEF3F1] px-6 pt-4 pb-6">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[12px]">
            <span className="text-ss-muted">Sort by:</span>
            {SORTS.map(([k, l]) => <button key={k} type="button" onClick={() => setSort(k)} className={`pb-0.5 ${sort === k ? "font-semibold border-b-2 border-ss-navy" : "text-ss-navy"}`}>{l}</button>)}
            <span className="ml-auto flex items-center gap-1.5 text-ss-muted"><span className="w-0 h-0 border-l-[8px] border-l-transparent border-b-[8px] border-b-[#D92D20]" /> Lowest price</span>
          </div>
          <div className="mt-3 grid md:grid-cols-[1fr_200px_200px] md:gap-x-2 items-end">
            <div className="flex items-center gap-4 text-[12px] pb-1.5">
              <span>{found.loading ? "Searching…" : `${flights.length} flight${flights.length === 1 ? "" : "s"} found`}</span>
              <button type="button" onClick={() => setFilter(v => !v)} className="text-ss-navy flex items-center gap-0.5">Filter <ChevronDown className={`h-3.5 w-3.5 ${filter ? "rotate-180" : ""}`} /></button>
              {filter && <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={nonstop} onChange={e => setNonstop(e.target.checked)} className="accent-[#0E3B3A]" /> Non-stop only</label>}
            </div>
            <p className={`hidden md:block ${CABIN_HEAD.economy} text-white text-center text-[12px] font-semibold py-2`}>Economy</p>
            <p className={`hidden md:block ${CABIN_HEAD.business} text-white text-center text-[12px] font-semibold py-2`}>Business</p>
          </div>
          <div className="mt-2 space-y-2.5">
            {found.loading && <div className="bg-white py-14 flex items-center justify-center gap-3 text-[14px] text-ss-muted"><Loader2 className="h-5 w-5 animate-spin text-ss-navy" /> Finding the best fares for you…</div>}
            {found.error && (
              <div className="bg-white py-12 px-6 text-center">
                <AlertCircle className="mx-auto h-7 w-7 text-ss-red" />
                <p className="mt-3 text-[16px]">We couldn't load flights right now.</p>
                <p className="mt-1 text-[13px] text-ss-muted">{found.error.message}</p>
                <button type="button" onClick={() => location.reload()} className="mt-4 h-10 px-6 rounded-full border border-ss-navy/25 text-[13px] hover:border-ss-navy/60">Try again</button>
              </div>
            )}
            {found.data && !flights.length && (
              <div className="bg-white py-12 px-6 text-center">
                <Plane className="mx-auto h-7 w-7 rotate-45 text-ss-navy" />
                <p className="mt-3 text-[16px]">No flights from {city(from)} to {city(to)} on {fmtDate(date, { weekday: "long", day: "numeric", month: "long" })}.</p>
                <p className="mt-1 text-[13px] text-ss-muted">{nonstop ? "Try including flights with a stop, or another day." : "Please pick another day from the dates above."}</p>
              </div>
            )}
            {(all ? flights : flights.slice(0, 6)).map(f => (
              <FlightRow key={f.id} f={f} date={date} lowest={lowest} open={open?.id === f.id ? open.c : null} onOpen={c => setOpen(c ? { id: f.id, c } : null)}
                onSelect={fam => (fam.key === "eco-light" && f.fares["eco-essential"] ? setUpsell(f) : choose(f, fam.key))} />
            ))}
          </div>
          {!all && flights.length > 6 && <div className="mt-5 text-center"><button type="button" onClick={() => setAll(true)} className="h-10 px-8 rounded-full border border-ss-navy/25 text-ss-navy hover:border-ss-navy/60 text-[13px] bg-white hover:bg-ss-tint">See all flights</button></div>}
          <p className="mt-4 text-right text-[12px] text-ss-muted">Flight fare including tax (per adult)</p>
        </div>

        <div className="bg-white mt-6 px-6 py-6 grid md:grid-cols-[220px_1fr_1fr_1fr] gap-6 items-center text-[13px]">
          <p className="text-[18px] font-light text-ss-navy">Why book on usbair.com?</p>
          <p className="flex items-center gap-3"><CreditCard className="h-5 w-5 text-ss-navy" /> Card fees waived</p>
          <p className="flex items-center gap-3"><Star className="h-5 w-5 text-ss-navy" /> Use Miles Plus Cash</p>
          <p className="flex items-center gap-3"><Check className="h-5 w-5 text-ss-navy" /> Change or cancel your booking with ease</p>
        </div>
      </div>
      {upsell && <UpsellModal f={upsell} onClose={() => setUpsell(null)} onKeep={() => choose(upsell, "eco-light")} onUpgrade={() => choose(upsell, "eco-essential")} />}
    </IbeLayout>
  );
}
