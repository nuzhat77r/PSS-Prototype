import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, Check, ChevronDown, MapPin, Plane } from "lucide-react";
import splash from "@/assets/meal-splash.jpg";
import IbeLayout, { btnPrimary } from "../IbeLayout";
import { useBooking, legsOf, seatedPax, MealPick } from "../BookingContext";
import { MEAL_MENU, Meal, city, fmtDate } from "../data";

// One photo per dish, found by its key: assets/meal-<key>.jpg.
const PHOTOS = import.meta.glob("@/assets/meal-*.jpg", { eager: true, import: "default" }) as Record<string, string>;
const photo = (key: string) => Object.entries(PHOTOS).find(([p]) => p.endsWith(`/meal-${key}.jpg`))?.[1];

/** The dish photo, with a tick when it is chosen. */
function MealArt({ m, on }: { m: Meal; on: boolean }) {
  const src = photo(m.key);
  return (
    <div className={`relative aspect-[4/3] rounded-lg overflow-hidden ring-2 transition ${on ? "ring-ss-red" : "ring-transparent group-hover:ring-ss-line"}`} style={{ background: m.tone }}>
      {src ? <img src={src} alt={m.name} loading="lazy" className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-500" />
        : <span className="absolute inset-0 grid place-items-center text-[52px]">{m.art}</span>}
      <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-medium text-ss-navy">{m.tag}</span>
      {m.preorder && <span className="absolute right-2 top-2 rounded-full bg-ss-navy/85 px-2 py-0.5 text-[10px] font-medium text-white">Pre-order only</span>}
      {on && <span className="absolute right-2 bottom-2 h-7 w-7 rounded-full bg-ss-red grid place-items-center shadow"><Check className="h-4 w-4 text-white" strokeWidth={3} /></span>}
    </div>
  );
}

function Menu({ title, items, value, onPick }: { title: string; items: Meal[]; value?: string; onPick: (k: string) => void }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="border-t border-ss-line pt-4 mt-6">
      <button type="button" onClick={() => setOpen(o => !o)} className="w-full flex items-center justify-between text-[14px] font-semibold">{title}<ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} /></button>
      {open && (
        <div className="mt-4 grid grid-cols-2 md:grid-cols-3 gap-4">
          {items.map(m => (
            <label key={m.key} className="cursor-pointer group">
              <MealArt m={m} on={value === m.key} />
              <span className="mt-2 flex gap-2 text-[13px]">
                <input type="radio" checked={value === m.key} onChange={() => onPick(m.key)} className="mt-0.5 h-4 w-4 accent-[#E31B23] shrink-0" />
                <span>{m.name}{m.preorder && <span className="block text-[11px] text-ss-muted">Menu only available upon pre-order</span>}</span>
              </span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Meals() {
  const { s, set } = useBooking();
  const nav = useNavigate();
  const [legIdx, setLegIdx] = useState(0);
  if (!s.out || !s.pax.length) return <Navigate to="/flights/passengers" replace />;
  const legs = legsOf(s);
  const leg = legs[legIdx];
  const f = leg.p.flight;
  const people = seatedPax(s);
  const long = f.mins >= 180;
  const pickFor = (i: number): MealPick => s.extras.meals[`${leg.key}-${i}`] ?? { order: "now" };
  const update = (i: number, p: Partial<MealPick>) => set({ extras: { ...s.extras, meals: { ...s.extras.meals, [`${leg.key}-${i}`]: { ...pickFor(i), ...p } } } });

  return (
    <IbeLayout step={3}>
      <div className="max-w-[1100px] mx-auto px-6 pt-8">
        <div className="relative h-[260px] rounded-xl overflow-hidden text-white">
          <img src={splash} alt="" className="absolute inset-0 h-full w-full object-cover object-[70%_60%]" />
          <span className="absolute inset-0 bg-[linear-gradient(90deg,rgba(14,59,58,0.88)_0%,rgba(14,59,58,0.55)_40%,rgba(14,59,58,0)_75%)]" />
          <button type="button" onClick={() => nav("/flights/extras")} className="absolute left-6 top-5 flex items-center gap-2 text-[14px] hover:opacity-80"><ArrowLeft className="h-5 w-5" /> Back</button>
          <div className="absolute left-6 bottom-7 max-w-[460px]">
            <p className="text-[12px] font-medium tracking-[0.16em] text-white/80">IN-FLIGHT DINING</p>
            <p className="mt-2 text-[34px] font-light leading-tight">Pre-order your meal</p>
            <p className="mt-2 text-[14px] text-white/90">Bangladeshi favourites, Asian and Western dishes, freshly prepared for your flight.</p>
          </div>
        </div>
        <p className="mt-5 text-[14px] leading-7 text-ss-muted">Pre-order your in-flight meal up to 24 hours before departure, including dishes only available on pre-order.<br />Special meals for health, religious or dietary needs can be requested from Manage booking after purchase.</p>

        <div className="mt-6 bg-white shadow-[0_1px_6px_rgba(14,59,58,0.1)]">
          <div className="flex border-b border-ss-line">
            {legs.map((l, i) => (
              <button key={l.key} type="button" onClick={() => setLegIdx(i)}
                className={`h-14 flex items-center gap-4 pr-8 text-[15px] font-semibold ${i === legIdx ? "" : "text-ss-muted"}`}>
                <span className={`h-full flex items-center gap-2 pl-6 pr-8 text-white text-[14px] [clip-path:polygon(0_0,100%_0,calc(100%-22px)_100%,0_100%)] ${i === legIdx ? "bg-ss-navy" : "bg-ss-sky"}`}><MapPin className="h-4 w-4" /> Itinerary {i + 1} / {legs.length}</span>
                {l.p.flight.from} <Plane className="h-4 w-4 rotate-45" /> {l.p.flight.to}
              </button>
            ))}
          </div>
          <div className="px-6 py-6 grid grid-cols-[1fr_auto_1fr] items-center gap-6 border-b border-ss-line">
            <p className="text-right text-[22px] font-semibold">{city(f.from)}</p>
            <div className="text-center">
              <p className="text-[14px] font-semibold">{f.no} <span className="text-ss-line mx-2">|</span> <span className="underline font-normal">{f.aircraft}</span></p>
              <p className="my-2 flex items-center gap-1"><span className="h-3.5 w-3.5 rounded-full bg-ss-navy" /><span className="w-24 border-t-2 border-dotted border-ss-muted" /><span className="h-2 w-2 rounded-full border border-ss-muted" /><span className="w-24 border-t-2 border-dotted border-ss-muted" /><span className="h-3.5 w-3.5 rounded-full bg-ss-navy" /></p>
              <p className="text-[14px]">{fmtDate(leg.date)}, {f.dep}</p>
            </div>
            <p className="text-[22px] font-semibold">{city(f.to)}</p>
          </div>

          <div className="px-6 py-6 space-y-10">
            {people.map(({ p, i }) => {
              const m = pickFor(i);
              return (
                <div key={i} className="grid md:grid-cols-[220px_1fr] gap-6">
                  <label className="flex items-start gap-2 text-[14px] font-medium uppercase"><input type="checkbox" checked readOnly className="mt-1 h-4 w-4 accent-[#0E3B3A]" />{p.first} {p.last}</label>
                  <div>
                    <p className="text-[12px] text-ss-navy">In-flight meal selection<span className="text-[#D92D20]">*</span></p>
                    <label className="relative block max-w-[400px]">
                      <select value={m.order} onChange={e => update(i, { order: e.target.value as MealPick["order"] })} className="appearance-none w-full h-11 border-b-2 border-ss-navy bg-transparent text-[15px] outline-none">
                        <option value="now">Order now</option><option value="none">Choose on board</option>
                      </select>
                      <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none" />
                    </label>
                    {m.order === "now" && <>
                      <Menu title={long ? "First meal menu" : "Meal menu"} items={MEAL_MENU.first} value={m.first} onPick={k => update(i, { first: k })} />
                      {long && <Menu title="Second meal menu" items={MEAL_MENU.second} value={m.second} onPick={k => update(i, { second: k })} />}
                    </>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          {legIdx < legs.length - 1 && <button type="button" className={btnPrimary} onClick={() => { setLegIdx(legIdx + 1); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Next itinerary</button>}
          <button type="button" className={btnPrimary} onClick={() => nav("/flights/extras")}>Save meals</button>
        </div>
      </div>
    </IbeLayout>
  );
}
