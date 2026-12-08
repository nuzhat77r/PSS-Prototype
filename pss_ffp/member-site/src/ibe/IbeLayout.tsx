import { ReactNode, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeftRight, ChevronDown, Globe, Plane, Star, User } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import LandingFooter from "@/components/landing/LandingFooter";
import { Logo } from "@/components/landing/LandingHeader";
import { AIRPORTS } from "@/components/landing/airports";
import { useBooking, totals, legsOf, Search, useServerPricing, priceText, miles } from "./BookingContext";
import { MemberSignIn, refreshMember, setSession, useMember } from "./member";
import { city, fmtDate, fmtDay, fareLabel, money } from "./data";

export const STEPS = [
  { label: "Flights", to: "/flights/select" },
  { label: "Passengers", to: "/flights/passengers" },
  { label: "Seats", to: "/flights/seats" },
  { label: "Add-ons", to: "/flights/extras" },
  { label: "Payment", to: "/flights/payment" },
];

export const card = "bg-white rounded-xl border border-ss-line shadow-[0_2px_10px_rgba(14,59,58,0.06)]";
export const btnPrimary = "h-11 px-8 rounded-full bg-ss-red text-white shadow-[0_6px_16px_-4px_rgba(227,27,35,0.45)] hover:bg-ss-red-hover text-[14px] font-semibold transition-colors disabled:opacity-40 disabled:shadow-none disabled:cursor-not-allowed inline-flex items-center justify-center gap-2";
export const btnGhost = "h-11 px-8 rounded-full bg-white border border-ss-navy/25 text-ss-navy text-[14px] font-medium hover:border-ss-navy/60 hover:bg-[#F6F8F7] transition-colors inline-flex items-center justify-center gap-2";
export const btnOutline = "h-9 px-4 rounded-full border border-ss-navy/25 text-ss-navy text-[13px] font-medium hover:border-ss-navy/60 hover:bg-[#F6F8F7] transition-colors inline-flex items-center justify-center gap-1.5";
export const input = "h-11 w-full rounded-md border border-ss-line bg-white px-3 text-[14px] text-ss-navy outline-none focus:border-ss-navy focus:ring-2 focus:ring-ss-sky/40 placeholder:text-ss-muted/80";
export const lbl = "block text-[11px] font-medium uppercase tracking-[0.04em] text-ss-muted mb-1";

export function paxText(q: Search) {
  const p = [`${q.adults} Adult${q.adults > 1 ? "s" : ""}`];
  if (q.children) p.push(`${q.children} Child${q.children > 1 ? "ren" : ""}`);
  if (q.infants) p.push(`${q.infants} Infant${q.infants > 1 ? "s" : ""}`);
  return p.join(", ");
}

/** Search editor shown under the route panel when "Edit search" is pressed. */
function ModifySearch({ onDone }: { onDone: () => void }) {
  const { s, reset } = useBooking();
  const nav = useNavigate();
  const [q, setQ] = useState<Search>(s.search);
  const up = (p: Partial<Search>) => setQ(x => ({ ...x, ...p }));
  const sel = `${input} appearance-none pr-8`;
  const count = (k: "adults" | "children" | "infants", min: number, max: number) => (
    <select className={sel} value={q[k]} onChange={e => up({ [k]: +e.target.value } as Partial<Search>)}>{Array.from({ length: max - min + 1 }, (_, i) => i + min).map(n => <option key={n}>{n}</option>)}</select>
  );
  return (
    <form className="max-w-[1248px] mx-auto px-6 py-6 grid gap-3 md:grid-cols-6 lg:grid-cols-[120px_1fr_auto_1fr_140px_140px_80px_80px_80px_130px_auto] items-end"
      onSubmit={e => { e.preventDefault(); reset(q); onDone(); nav("/flights/select"); }}>
      <div><span className={lbl}>Trip</span><select className={sel} value={q.trip} onChange={e => up({ trip: e.target.value as Search["trip"] })}><option value="return">Return</option><option value="oneway">One way</option></select></div>
      <div><span className={lbl}>From</span><select className={sel} value={q.from} onChange={e => up({ from: e.target.value })}>{AIRPORTS.map(a => <option key={a[1]} value={a[1]}>{a[0]} ({a[1]})</option>)}</select></div>
      <button type="button" aria-label="Swap" onClick={() => up({ from: q.to, to: q.from })} className="h-11 w-11 rounded-full border border-ss-line bg-white grid place-items-center text-ss-navy hover:bg-ss-tint"><ArrowLeftRight className="h-4 w-4" /></button>
      <div><span className={lbl}>To</span><select className={sel} value={q.to} onChange={e => up({ to: e.target.value })}>{AIRPORTS.filter(a => a[1] !== q.from).map(a => <option key={a[1]} value={a[1]}>{a[0]} ({a[1]})</option>)}</select></div>
      <div><span className={lbl}>Depart</span><input type="date" className={input} value={q.depart} onChange={e => up({ depart: e.target.value })} /></div>
      <div><span className={lbl}>Return</span><input type="date" className={input} disabled={q.trip === "oneway"} value={q.ret} min={q.depart} onChange={e => up({ ret: e.target.value })} /></div>
      <div><span className={lbl}>Adults</span>{count("adults", 1, 9)}</div>
      <div><span className={lbl}>Children</span>{count("children", 0, 8)}</div>
      <div><span className={lbl}>Infants</span>{count("infants", 0, q.adults)}</div>
      <div><span className={lbl}>Cabin</span><select className={sel} value={q.cabin} onChange={e => up({ cabin: e.target.value as Search["cabin"] })}><option value="economy">Economy</option><option value="business">Business</option></select></div>
      <button className={btnPrimary}>Search</button>
      <label className="md:col-span-6 lg:col-span-11 flex items-center gap-2 text-[13px] cursor-pointer"><input type="checkbox" checked={q.miles} onChange={e => up({ miles: e.target.checked })} className="h-4 w-4 accent-[#0E3B3A]" /> Book with SkyStar Miles (the fare in miles, taxes and fees in cash)</label>
    </form>
  );
}

/** The 5-step progress bar: numbered circles, the current step on a white tab with an arrow edge. */
function Stepper({ step }: { step: number }) {
  return (
    <nav className="bg-[#EEF3F1] border-b border-ss-line">
      <ol className="max-w-[1248px] mx-auto flex overflow-x-auto">
        {STEPS.map((x, i) => {
          const on = i === step, done = i < step;
          const inner = (
            <>
              <span className={`h-6 w-6 shrink-0 rounded-full grid place-items-center text-[12px] font-semibold ${i <= step ? "bg-ss-navy text-white" : "bg-ss-sky/60 text-white"}`}>{i + 1}</span>
              <span className="whitespace-nowrap text-[13px] font-semibold tracking-[0.06em] uppercase">{x.label}</span>
            </>
          );
          const cls = `relative flex-1 min-w-[160px] h-14 flex items-center justify-center gap-2.5 ${on ? "bg-white text-ss-navy [clip-path:polygon(0_0,calc(100%-22px)_0,100%_50%,calc(100%-22px)_100%,0_100%)]" : done ? "text-ss-navy" : "text-ss-muted"}`;
          return <li key={x.label} className="contents">{done ? <Link to={x.to} className={`${cls} hover:text-ss-navy/70`}>{inner}</Link> : <span className={cls}>{inner}</span>}</li>;
        })}
      </ol>
    </nav>
  );
}

/** Route summary used on the flight search steps: a dark strip, the two legs and the "Edit search" tab. */
function SearchPanel() {
  const { s } = useBooking();
  const q = s.search;
  const [edit, setEdit] = useState(false);
  const legs = [{ over: "Departing", a: q.from, b: q.to, d: q.depart }, ...(q.trip === "return" ? [{ over: "Returning", a: q.to, b: q.from, d: q.ret }] : [])];
  return (
    <>
      <div className="bg-ss-navy text-white">
        <p className="max-w-[1248px] mx-auto px-6 h-10 flex items-center gap-2 text-[13px] font-semibold tracking-[0.04em]">
          {q.from} - {q.to} {q.trip === "return" && <><ArrowLeftRight className="h-3.5 w-3.5" /> {q.to} - {q.from}</>} <span className="text-white/50">•</span> {paxText(q)}
        </p>
      </div>
      <div className="bg-[#F1F6F4] border-b border-ss-line relative">
        <div className="max-w-[1248px] mx-auto px-6 pt-5 pb-10 grid md:grid-cols-2 gap-y-4">
          {legs.map((l, i) => (
            <div key={l.over} className={`grid grid-cols-[1fr_auto_1fr] items-end gap-6 ${i === 1 ? "md:border-l md:border-ss-line md:pl-8" : "md:pr-8"}`}>
              <div><p className="text-[12px] text-ss-muted">{l.over}</p><p className="text-[12px] font-semibold mt-0.5">{fmtDay(l.d)}</p><p className="text-[18px] font-medium text-ss-navy">{city(l.a)} ({l.a})</p></div>
              <Plane className="h-5 w-5 rotate-45 text-ss-navy mb-1" />
              <div><p className="text-[12px] font-semibold">{fmtDay(l.d)}</p><p className="text-[18px] font-medium text-ss-navy">{city(l.b)} ({l.b})</p></div>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setEdit(e => !e)}
          className="absolute left-1/2 -translate-x-1/2 bottom-0 h-8 px-9 rounded-t-2xl bg-white border border-b-0 border-ss-line text-[11px] font-semibold tracking-[0.12em] text-ss-navy hover:text-ss-navy/70 flex items-center gap-1.5">
          EDIT SEARCH <ChevronDown className={`h-3.5 w-3.5 transition-transform ${edit ? "rotate-180" : ""}`} />
        </button>
      </div>
      {edit && <div className="bg-white border-b border-ss-line"><ModifySearch onDone={() => setEdit(false)} /></div>}
    </>
  );
}

/** Thin bar used after flight selection: route, dates, "View details" and the running total. */
function TripBar() {
  const { s } = useBooking();
  const q = s.search;
  const t = totals(s);
  const [open, setOpen] = useState<"" | "itin" | "price">("");
  const toggle = (k: "itin" | "price") => setOpen(o => (o === k ? "" : k));
  return (
    <div className="bg-[#F1F6F4] border-b border-ss-line relative">
      <div className="max-w-[1248px] mx-auto px-6 h-14 flex items-center gap-4">
        <div className="leading-tight">
          <p className="text-[14px] font-medium flex items-center gap-1.5">{q.from} <Plane className="h-3.5 w-3.5 rotate-45 text-ss-navy" /> {q.to}</p>
          <p className="text-[12px] text-ss-muted">{fmtDate(q.depart, { day: "numeric", month: "short", year: "numeric" })}{q.trip === "return" && ` - ${fmtDate(q.ret, { day: "numeric", month: "short", year: "numeric" })}`}
            <span className="mx-1.5 text-ss-line">|</span><button type="button" onClick={() => toggle("itin")} className="font-semibold text-ss-navy">View details</button></p>
        </div>
        <button type="button" onClick={() => toggle("price")} className="ml-auto flex items-center gap-1.5 text-[15px] text-ss-navy font-medium">
          Total {priceText(t)} <ChevronDown className={`h-4 w-4 transition-transform ${open === "price" ? "rotate-180" : ""}`} />
        </button>
      </div>
      {open && (
        <div className="absolute z-30 inset-x-0 top-full bg-white border-b border-ss-line shadow-[0_12px_24px_rgba(14,59,58,0.1)]">
          <div className="max-w-[1248px] mx-auto px-6 py-5 text-[14px]">
            {open === "itin" ? (
              <div className="grid md:grid-cols-2 gap-4">
                {legsOf(s).map(l => (
                  <div key={l.key} className="rounded-lg bg-ss-tint/60 p-4">
                    <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ss-navy">{l.key === "out" ? "Departing" : "Returning"} · {fmtDate(l.date)}</p>
                    <p className="mt-1">{city(l.p.flight.from)} ({l.p.flight.from}) {l.p.flight.dep} → {city(l.p.flight.to)} ({l.p.flight.to}) {l.p.flight.arr}</p>
                    <p className="text-ss-muted text-[13px]">{l.p.flight.no} · {l.p.flight.aircraft} · {fareLabel(l.p.fare)}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="ml-auto max-w-[420px] space-y-1.5">
                {t.award && <div className="flex justify-between"><span className="text-ss-muted">Fare, paid with SkyStar Miles</span><span>{miles(t.miles)}</span></div>}
                {[["Fare", t.award ? 0 : t.fare], ["Taxes, fees and charges", t.taxes], ["Stopover", t.stopover], ["Seats", t.seats], ["Extra baggage", t.bags], ["Sports equipment", t.sports], ["Carbon contribution", t.carbon], ["Promo discount", -t.discount]]
                  .filter(([, v]) => v).map(([k, v]) => <div key={k as string} className="flex justify-between"><span className="text-ss-muted">{k}</span><span>{money(v as number)}</span></div>)}
                <div className="flex justify-between pt-2 mt-2 border-t border-ss-line font-semibold"><span>Total for {paxText(q).toLowerCase()}</span><span>{priceText(t)}</span></div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** Frame for every booking step. `panel` picks the route summary: the search panel on step 1, the trip bar afterwards. */
export default function IbeLayout({ step, children, panel = "trip" }: { step: number; children: ReactNode; panel?: "search" | "trip" | "none" }) {
  const { isLoggedIn, user } = useAuth();
  const { s, set } = useBooking();
  const member = useMember();
  useEffect(() => { window.scrollTo(0, 0); }, [step]);
  useEffect(() => { refreshMember(); }, []); // the balance as the loyalty system has it now
  useServerPricing(); // the server's price for the trip, kept current on every step
  return (
    <div className={`min-h-screen flex flex-col bg-[#F6F8F7] font-brand text-ss-navy ${s.search.miles ? "ss-award" : ""}`}>
      <header className="bg-white text-ss-navy border-b border-ss-line">
        <div className="max-w-[1248px] mx-auto px-6 h-16 flex items-center gap-6">
          <Logo className="h-[42px]" />
          <div className="ml-auto flex items-center gap-6 text-[14px]">
            {member
              ? <div className="flex items-center gap-3">
                  <span className="h-9 w-9 rounded-full bg-ss-navy text-white grid place-items-center text-[12px] font-semibold">{member.member.first[0]}{member.member.last[0]}</span>
                  <span className="leading-tight"><span className="block font-semibold">{member.member.first} {member.member.last}</span>
                    <span className="block text-[12px] text-ss-muted">{member.member.number} · {member.member.tier} · <b className="text-ss-navy">{miles(member.member.miles)}</b></span></span>
                  <button type="button" onClick={() => setSession(null)} className="text-[12px] text-ss-muted underline hover:text-ss-navy">Sign out</button>
                </div>
              : isLoggedIn
              ? <Link to="/dashboard" className="flex items-center gap-2 hover:opacity-80"><span className="h-8 w-8 rounded-full bg-ss-tint text-ss-navy grid place-items-center text-[12px] font-semibold">{user?.name.split(" ").map(w => w[0]).join("").slice(0, 2)}</span>{user?.name.split(" ")[0]} · SkyStar</Link>
              : <Link to="/login" className="flex items-center gap-2 hover:opacity-80"><User className="h-[18px] w-[18px]" strokeWidth={1.5} /> Log-in or Sign-up</Link>}
            <span className="hidden sm:flex items-center gap-1.5"><Globe className="h-[18px] w-[18px]" strokeWidth={1.5} /> English</span>
          </div>
        </div>
      </header>
      {panel === "trip" && <TripBar />}
      {step >= 0 && <Stepper step={step} />}
      {panel === "search" && <SearchPanel />}
      {s.search.miles && step >= 0 && (
        <div className="max-w-[1248px] mx-auto w-full px-6 pt-6">
          {member
            ? <p className="flex flex-wrap items-center gap-2 rounded-xl bg-ss-navy text-white px-5 py-3 text-[13px]">
                <Star className="h-4 w-4 text-ss-sky" /> <b>Booking with SkyStar Miles.</b> Fares are shown in miles; taxes, fees and extras are paid in cash.
                <span className="ml-auto">Your balance: <b>{miles(member.member.miles)}</b></span>
              </p>
            : <div className="grid md:grid-cols-[1fr_auto] gap-4 items-end">
                <MemberSignIn note="Fares are shown in miles. Your miles are used when you pay; taxes, fees and extras are paid in cash." />
                <button type="button" onClick={() => set({ search: { ...s.search, miles: false }, quote: null, quoteKey: "", held: null })} className={btnGhost}>Pay the fare in cash instead</button>
              </div>}
        </div>
      )}
      <main className="flex-1 pb-16">{children}</main>
      <LandingFooter />
    </div>
  );
}

/** Back / Continue row at the end of a step. */
export function StepNav({ back, next, nextLabel = "Continue", disabled, extra }: { back?: () => void; next: () => void; nextLabel?: ReactNode; disabled?: boolean; extra?: ReactNode }) {
  const nav = useNavigate();
  return (
    <div className="mt-8 flex items-center gap-4">
      <button type="button" className={btnGhost} onClick={back ?? (() => nav(-1))}>Back</button>
      <span className="ml-auto" />
      {extra}
      <button type="button" className={btnPrimary} disabled={disabled} onClick={next}>{nextLabel}</button>
    </div>
  );
}
