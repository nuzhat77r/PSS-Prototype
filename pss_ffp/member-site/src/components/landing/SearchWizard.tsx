import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Flag } from "./Flag";
import { Calendar, Check, ChevronLeft, ChevronRight, Minus, Plane, PlaneLanding, PlaneTakeoff, Plus, Users, X } from "lucide-react";
import { AIRPORTS, AIRPORT_INFO } from "./airports";
import { api, useAirports, useApi } from "@/ibe/api";

export type Draft = {
  trip: "return" | "oneway" | "multi"; from: string; to: string; depart: string; ret: string;
  adults: number; children: number; infants: number; cabin: "economy" | "business" | ""; promo: string; miles: boolean;
};
export type WizardStep = 0 | 1 | 2 | 3;

const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (v: string) => { const [y, m, d] = v.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (v: string, n: number) => { const d = parse(v); d.setDate(d.getDate() + n); return ymd(d); };
const daysBetween = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 864e5);
/** "01 Aug 26", as in the step header. */
export const short = (v: string) => (v ? parse(v).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "2-digit" }) : "");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEK = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

/** Lowest one-way fare for one guest on a day, taxes included, from the booking engine API (0 while loading or none). */
export function useLowFare(from: string, to: string, date: string, cabin: Draft["cabin"]) {
  const c = cabin === "business" ? "business" : "economy";
  const r = useApi(from && to && date ? `lowday:${from}:${to}:${date}:${c}` : null, () => api.lowestFares(from, to, date, date, c), 300);
  return r.data?.fares[date] ?? 0;
}
export const paxCount = (d: Draft) => d.adults + d.children + d.infants;
export const guestsText = (d: Draft) => `Guests x ${paxCount(d)}`;
const city = (c: string) => AIRPORTS.find(a => a[1] === c)?.[0] ?? c;

const STEPS = [
  { title: "Flying from", empty: "Departures", icon: PlaneTakeoff },
  { title: "Flying to", empty: "Destinations", icon: PlaneLanding },
  { title: "Who's travelling?", empty: "Guests x 1", icon: Users },
  { title: "Travelling when?", empty: "Select dates", icon: Calendar },
] as const;

/** The four-step header: done steps get a dark tick, the current one a grey pill with an arrow, later ones a dotted trail. */
function StepHeader({ d, step, go }: { d: Draft; step: WizardStep; go: (s: WizardStep) => void }) {
  const values = [d.from && `${city(d.from)}, ${d.from}`, d.to && `${city(d.to)}, ${d.to}`, guestsText(d),
    d.depart ? (d.trip === "oneway" || !d.ret ? short(d.depart) : `${short(d.depart)} - ${short(d.ret)}`) : ""];
  const done = (i: number) => i < step && !!values[i];
  return (
    <div className="bg-white rounded-2xl px-3 py-3 grid grid-cols-2 md:grid-cols-[1fr_1fr_0.9fr_1.25fr] gap-2 shadow-[0_8px_32px_rgba(0,0,0,0.18)]">
      {STEPS.map((s, i) => {
        const active = i === step;
        return (
          <button key={i} type="button" onClick={() => go(i as WizardStep)}
            className={`relative flex items-center gap-3 h-[68px] px-3 rounded-2xl text-left min-w-0 ${active ? "bg-[#F3F6F5]" : "hover:bg-[#F7F9F8]"}`}>
            {done(i)
              ? <span className="h-12 w-12 shrink-0 rounded-full bg-ss-navy grid place-items-center"><Check className="h-5 w-5 text-white" strokeWidth={2.5} /></span>
              : <span className={`h-12 w-12 shrink-0 rounded-full border grid place-items-center ${active ? "border-ss-navy text-ss-navy" : "border-ss-line text-ss-muted/70"}`}><s.icon className="h-5 w-5" strokeWidth={1.25} /></span>}
            <span className="min-w-0">
              <span className={`block text-[13px] whitespace-nowrap ${active || done(i) ? "text-ss-navy" : "text-ss-muted/80"}`}>{s.title}</span>
              <span className={`block text-[15px] font-semibold whitespace-nowrap overflow-hidden text-ellipsis ${active || done(i) ? "text-ss-navy" : "text-ss-muted/70"}`}>{values[i] || s.empty}</span>
            </span>
            {active && <span className="hidden xl:flex ml-auto items-center shrink-0 text-ss-navy"><span className="w-6 h-px bg-gradient-to-r from-transparent to-ss-navy" /><Plane className="h-5 w-5 -ml-0.5" fill="currentColor" strokeWidth={1} /></span>}
            {!active && !done(i) && <span className="hidden xl:block ml-auto w-10 shrink-0 border-t-2 border-dotted border-ss-muted/50" />}
          </button>
        );
      })}
    </div>
  );
}

function AirportStep({ which, d, pick }: { which: "from" | "to"; d: Draft; pick: (code: string) => void }) {
  const [q, setQ] = useState("");
  const net = useAirports();
  const served = net.data
    ? (which === "from" ? net.data.map(a => a.code) : net.data.find(a => a.code === d.from)?.destinations ?? net.data.map(a => a.code))
    : null;
  const all: [string, string][] = served ? served.map(code => [AIRPORTS.find(a => a[1] === code)?.[0] ?? net.data!.find(a => a.code === code)?.city ?? code, code]) : AIRPORTS;
  const list = all.filter(a => (which === "to" ? a[1] !== d.from : true))
    .filter(([c, code]) => !q || `${c} ${code} ${AIRPORT_INFO[code]?.join(" ")}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a[0].localeCompare(b[0]));
  const current = which === "from" ? d.from : d.to;
  return (
    <div className="px-6 md:px-8 pt-8 pb-4">
      <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder={which === "from" ? "From" : "To"}
        className="w-full h-14 border-b-2 border-[#E3E9E7] text-[28px] font-light text-ss-navy placeholder:text-ss-muted/70 outline-none focus:border-ss-navy" />
      <p className="mt-6 mb-3 text-[24px] font-light text-ss-navy">{q ? "Matching airports" : which === "to" && d.from && net.data ? `Where we fly from ${city(d.from)}` : "All Airports"}</p>
      {net.loading && <p className="mb-2 text-[13px] text-ss-muted">Loading our network…</p>}
      <div className="max-h-[52vh] overflow-y-auto -mx-2 px-2">
        {list.map(([c, code]) => (
          <button key={code} type="button" onClick={() => pick(code)}
            className={`w-full flex items-center gap-4 px-3 py-3 border-b border-[#E9EEEC] text-left rounded-lg hover:bg-[#F3F6F5] ${current === code ? "bg-[#F3F6F5]" : ""}`}>
            <Flag country={AIRPORT_INFO[code]?.[0] ?? net.data?.find(a => a.code === code)?.country} />
            <span className="min-w-0 flex-1">
              <span className="block text-[17px] font-semibold text-ss-navy">{c}, {AIRPORT_INFO[code]?.[0] ?? net.data?.find(a => a.code === code)?.country}</span>
              <span className="block text-[14px] text-ss-muted">{AIRPORT_INFO[code]?.[1] ?? net.data?.find(a => a.code === code)?.name}</span>
            </span>
            <span className="shrink-0 rounded-md bg-[#EEF2F1] px-3 py-1.5 text-[13px] font-medium text-ss-navy">{code}</span>
          </button>
        ))}
        {!list.length && <p className="py-8 text-center text-[14px] text-ss-muted">We don't fly to "{q}" yet. Try a city name or airport code.</p>}
      </div>
    </div>
  );
}

function Counter({ title, sub, value, min, max, set }: { title: string; sub: string; value: number; min: number; max: number; set: (n: number) => void }) {
  return (
    <div className="flex items-center gap-4 rounded-xl bg-[#F6F8F8] px-5 py-3.5">
      <span className="flex-1"><span className="block text-[18px] font-semibold text-ss-navy">{title}</span><span className="block text-[14px] text-ss-muted">{sub}</span></span>
      <button type="button" aria-label={`Fewer ${title}`} disabled={value <= min} onClick={() => set(value - 1)} className="h-10 w-10 rounded-md bg-ss-navy text-white grid place-items-center disabled:bg-[#CFDCDA] disabled:text-white/80"><Minus className="h-4 w-4" /></button>
      <span className="h-10 w-16 rounded-md border border-ss-navy bg-white grid place-items-center text-[16px] text-ss-navy">{value}</span>
      <button type="button" aria-label={`More ${title}`} disabled={value >= max} onClick={() => set(value + 1)} className="h-10 w-10 rounded-md bg-ss-navy text-white grid place-items-center disabled:bg-[#CFDCDA]"><Plus className="h-4 w-4" /></button>
    </div>
  );
}

function GuestStep({ d, set }: { d: Draft; set: (p: Partial<Draft>) => void }) {
  const seated = d.adults + d.children;
  return (
    <div className="px-6 md:px-8 pt-8 grid md:grid-cols-2 gap-10">
      <div>
        <p className="text-[30px] font-light text-ss-navy mb-5">Guests</p>
        <div className="space-y-2.5">
          <Counter title="Adults" sub="Age 12+" value={d.adults} min={1} max={9 - d.children} set={n => set({ adults: n, infants: Math.min(d.infants, n) })} />
          <Counter title="Children" sub="Age 2 – 11 years" value={d.children} min={0} max={9 - d.adults} set={n => set({ children: n })} />
          <Counter title="Infants" sub="Under 2 years, on an adult's lap" value={d.infants} min={0} max={d.adults} set={n => set({ infants: n })} />
        </div>
        <p className="mt-3 text-[12px] text-ss-muted">Up to 9 guests with a seat per booking ({seated} now). Each infant travels with one adult.</p>
      </div>
      <div>
        <p className="text-[30px] font-light text-ss-navy mb-5">Cabin Class</p>
        <div className="rounded-xl bg-[#F6F8F8] px-5 py-2">
          {([["economy", "Economy"], ["business", "Business"]] as const).map(([k, l]) => (
            <label key={k} className="flex items-center justify-between py-3 cursor-pointer text-[18px] text-ss-navy">
              {l}
              <input type="radio" name="cabin" checked={(d.cabin || "economy") === k} onChange={() => set({ cabin: k })} className="sr-only" />
              <span className={`h-7 w-7 rounded-full border-2 border-ss-navy grid place-items-center`}>{(d.cabin || "economy") === k && <span className="h-4 w-4 rounded-full bg-ss-navy" />}</span>
            </label>
          ))}
        </div>
        <div className="mt-6 rounded-xl bg-[#F6F8F8] px-5 pt-4 pb-3">
          <input value={d.promo} onChange={e => set({ promo: e.target.value.toUpperCase() })} placeholder="Promo code"
            className="w-full h-10 bg-transparent border-b border-[#D5DEDB] text-[16px] text-ss-navy placeholder:text-ss-muted outline-none focus:border-ss-navy" />
        </div>
      </div>
    </div>
  );
}

function Month({ y, m, d, today, onPick, open, price }: { y: number; m: number; d: Draft; today: string; onPick: (v: string) => void; open: Set<string> | null; price: number }) {
  const first = new Date(y, m, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const end = d.trip === "oneway" ? d.depart : d.ret;
  const priceDay = end || d.depart;
  return (
    <div>
      <div className="grid grid-cols-7 gap-x-2 text-center text-[13px] text-ss-muted mb-3">{WEEK.map(w => <span key={w}>{w}</span>)}</div>
      <div className="grid grid-cols-7 gap-2">
        {Array.from({ length: lead }, (_, i) => <span key={`e${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const v = `${y}-${pad(m + 1)}-${pad(i + 1)}`;
          const past = v < today || (!!open && !open.has(v) && v !== d.depart && v !== d.ret);
          const isStart = v === d.depart;
          const isEnd = d.trip !== "oneway" && v === d.ret;
          const between = d.trip !== "oneway" && d.depart && d.ret && v > d.depart && v < d.ret;
          return (
            <button key={v} type="button" disabled={past} onClick={() => onPick(v)} title={past && v >= today ? "No flight on this day" : undefined}
              className={`h-[60px] rounded-md border flex flex-col items-center justify-start pt-2 text-[17px] font-semibold transition-colors
                ${past ? "border-transparent text-ss-muted/35 cursor-not-allowed" : isStart || isEnd ? "border-ss-navy bg-ss-tint text-ss-navy" : between ? "border-[#DDE6E4] bg-[#E6EEEC] text-ss-navy" : "border-[#E3E9E7] bg-white text-ss-navy hover:border-ss-navy"}`}>
              {i + 1}
              {v === priceDay && price > 0 && <span className="mt-0.5 text-[10px] font-normal text-ss-muted">{price.toLocaleString("en-US")}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DateStep({ d, set }: { d: Draft; set: (p: Partial<Draft>) => void }) {
  const today = ymd(new Date());
  const base = parse(d.depart || today);
  const [start, setStart] = useState({ y: base.getFullYear(), m: base.getMonth() });
  const now = new Date();
  const canBack = start.y > now.getFullYear() || (start.y === now.getFullYear() && start.m > now.getMonth());
  const shift = (n: number) => setStart(s => { const t = new Date(s.y, s.m + n, 1); return { y: t.getFullYear(), m: t.getMonth() }; });
  const months = [0, 1, 2].map(i => { const t = new Date(start.y, start.m + i, 1); return { y: t.getFullYear(), m: t.getMonth() }; });
  // Days each way has a flight in the three months shown: the rest can't be picked.
  const span = [ymd(new Date(start.y, start.m, 1)), ymd(new Date(start.y, start.m + 3, 0))];
  const outDays = useApi(d.from && d.to ? `days:${d.from}:${d.to}:${span[0]}` : null, () => api.operatingDays(d.from, d.to, span[0], span[1]), 300);
  const backDays = useApi(d.from && d.to && d.trip !== "oneway" ? `days:${d.to}:${d.from}:${span[0]}` : null, () => api.operatingDays(d.to, d.from, span[0], span[1]), 300);
  const pickingReturn = d.trip !== "oneway" && !!d.depart && !d.ret;
  const shown = pickingReturn ? backDays.data : outDays.data;
  const open = shown ? new Set(shown.days.filter(x => !pickingReturn || x >= d.depart)) : null;
  const outFare = useLowFare(d.from, d.to, d.depart, d.cabin);
  const backFare = useLowFare(d.to, d.from, d.ret, d.cabin);
  const price = d.trip === "oneway" || !d.ret ? outFare : outFare && backFare ? outFare + backFare : 0;
  const pick = (v: string) => {
    if (d.trip === "oneway") return set({ depart: v, ret: "" });
    if (!d.depart || d.ret || v < d.depart) return set({ depart: v, ret: "" });
    set({ ret: v });
  };
  return (
    <div>
      <div className="bg-[#F6F8F8] px-6 md:px-8 py-6 border-b border-[#E3E9E7]">
        <div className="inline-flex rounded-full bg-white border border-[#E3E9E7] p-1">
          {([["return", "Round trip"], ["oneway", "One-way"]] as const).map(([k, l]) => (
            <button key={k} type="button" onClick={() => set(k === "oneway" ? { trip: "oneway", ret: "" } : { trip: "return" })}
              className={`h-12 w-44 rounded-full text-[16px] font-semibold ${(d.trip === "oneway" ? "oneway" : "return") === k ? "bg-ss-navy text-white" : "text-ss-muted"}`}>{l}</button>
          ))}
        </div>
      </div>
      <div className="px-6 md:px-8 pt-6">
        <p className="mb-4 text-[14px] text-ss-muted">
          {open && !open.size
            ? (pickingReturn ? `There's no return flight from ${city(d.to)} in these months. Try later months, or book one-way.` : `No flights from ${city(d.from)} to ${city(d.to)} in these months. Try later months.`)
            : pickingReturn ? "Now choose your return date." : "Days in grey have no flight."}
        </p>
        <div className="grid md:grid-cols-3 gap-8">
          {months.map((mm, i) => (
            <div key={`${mm.y}-${mm.m}`}>
              <div className="relative h-12 flex items-center justify-center mb-3">
                {i === 0 && <button type="button" aria-label="Earlier months" disabled={!canBack} onClick={() => shift(-1)} className="absolute left-0 h-11 w-11 rounded-full bg-[#F3F6F5] grid place-items-center text-ss-navy disabled:opacity-30"><ChevronLeft className="h-5 w-5" /></button>}
                <p className="text-[19px] font-semibold text-ss-navy">{MONTHS[mm.m]} {mm.y}</p>
                {i === 2 && <button type="button" aria-label="Later months" onClick={() => shift(1)} className="absolute right-0 h-11 w-11 rounded-full bg-[#F3F6F5] grid place-items-center text-ss-navy"><ChevronRight className="h-5 w-5" /></button>}
              </div>
              <Month y={mm.y} m={mm.m} d={d} today={today} onPick={pick} open={open} price={price} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Full-screen search in four steps, as in the mockup: where from, where to, who, when.
 * Each choice moves on to the next step; Continue on the last step runs the search.
 */
export default function SearchWizard({ draft, setDraft, step, setStep, onClose, onSearch }: {
  draft: Draft; setDraft: (p: Partial<Draft>) => void; step: WizardStep; setStep: (s: WizardStep) => void; onClose: () => void; onSearch: () => void;
}) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", esc); };
  }, [onClose]);

  const ready = !!draft.depart && (draft.trip === "oneway" || !!draft.ret);
  const outFare = useLowFare(draft.from, draft.to, ready ? draft.depart : "", draft.cabin);
  const backFare = useLowFare(draft.to, draft.from, ready && draft.trip !== "oneway" ? draft.ret : "", draft.cabin);
  const total = draft.trip === "oneway" ? outFare : outFare && backFare ? outFare + backFare : 0;
  const len = draft.depart && draft.ret ? daysBetween(draft.depart, draft.ret) : 0;
  const next = () => {
    if (step === 0) return setStep(draft.to ? 2 : 1);
    if (step < 3) return setStep((step + 1) as WizardStep);
    if (!draft.from) return setStep(0);
    if (!draft.to) return setStep(1);
    if (ready) onSearch();
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-[rgba(8,30,29,0.62)] backdrop-blur-[6px] font-brand" role="dialog" aria-modal="true" aria-label="Search flights">
      <div className="relative max-w-[1120px] mx-auto px-4 md:px-6 py-8">
        <button type="button" aria-label="Close search" onClick={onClose} className="absolute right-0 md:-right-6 top-6 h-9 w-9 rounded-full bg-[#C9D3D1] grid place-items-center text-white hover:bg-[#B3C0BD]"><X className="h-5 w-5" strokeWidth={2.5} /></button>
        <StepHeader d={draft} step={step} go={setStep} />
        <div className="mt-4 bg-white rounded-2xl overflow-hidden shadow-[0_8px_32px_rgba(0,0,0,0.18)] pb-6">
          {step === 0 && <AirportStep which="from" d={draft} pick={code => { setDraft({ from: code }); setStep(draft.to ? 2 : 1); }} />}
          {step === 1 && <AirportStep which="to" d={draft} pick={code => { setDraft({ to: code }); setStep(2); }} />}
          {step === 2 && <GuestStep d={draft} set={setDraft} />}
          {step === 3 && <DateStep d={draft} set={setDraft} />}

          {step >= 2 && (
            <div className={`mx-6 md:mx-8 mt-8 pt-6 ${step === 3 ? "border-t border-[#E3E9E7]" : ""} flex flex-wrap items-center gap-4`}>
              {step === 3 && (
                <div className="mr-auto">
                  <div className="flex items-center gap-2 text-[15px] text-ss-navy">
                    Prices in BDT for
                    {draft.trip !== "oneway" && draft.depart && draft.ret ? <>
                      <button type="button" aria-label="Shorter trip" disabled={len <= 1} onClick={() => setDraft({ ret: addDays(draft.ret, -1) })} className="h-9 w-9 rounded-full bg-[#F3F6F5] grid place-items-center disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button>
                      {len} {len === 1 ? "day" : "days"} trip
                      <button type="button" aria-label="Longer trip" onClick={() => setDraft({ ret: addDays(draft.ret, 1) })} className="h-9 w-9 rounded-full bg-[#F3F6F5] grid place-items-center"><ChevronRight className="h-4 w-4" /></button>
                    </> : <span className="font-medium">{draft.trip === "oneway" ? "a one-way trip" : "the dates you choose"}</span>}
                    <span className="ml-2">Per guest</span>
                  </div>
                  <button type="button" onClick={() => setDraft({ depart: "", ret: "" })} className="mt-3 text-[15px] text-ss-navy hover:underline">Reset</button>
                </div>
              )}
              <div className={`flex items-center gap-4 ${step === 3 ? "" : "ml-auto"}`}>
                {step === 3 && total > 0 && <p className="flex items-center gap-2 text-ss-navy"><span className="text-[12px] leading-4 text-ss-muted text-right">From BDT<br />Per guest</span><span className="text-[30px] font-semibold">{total.toLocaleString("en-US")}</span></p>}
                <button type="button" onClick={() => setStep((step - 1) as WizardStep)} className="h-14 px-10 rounded-full border border-ss-navy/30 text-[18px] font-medium text-ss-navy hover:border-ss-navy/70 hover:bg-[#F6F8F7]">Back</button>
                <button type="button" onClick={next} disabled={step === 3 && !ready}
                  className="h-14 px-12 rounded-full bg-ss-red text-white shadow-[0_6px_16px_-4px_rgba(227,27,35,0.45)] hover:bg-ss-red-hover text-[18px] font-semibold disabled:opacity-40 disabled:shadow-none">Continue</button>
              </div>
              {step === 3 && <p className="basis-full text-right text-[14px] text-ss-muted">Fares are inclusive of taxes and surcharges.</p>}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
