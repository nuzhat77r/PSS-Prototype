import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeftRight, Armchair, Calendar, Clock, Package, Plane, Plus, Sparkles, Ticket, User } from "lucide-react";
import { AIRPORTS } from "./airports";
import { useBooking } from "@/ibe/BookingContext";
import { useAuth } from "@/contexts/AuthContext";
import SearchWizard, { Draft, WizardStep, ymd } from "./SearchWizard";

const TABS = [
  { key: "book", label: "Book a flight", icon: Plane },
  { key: "packages", label: "Stopover / Packages", icon: Package },
  { key: "manage", label: "Manage / Check in", icon: Ticket },
  { key: "status", label: "Flight status", icon: Clock },
] as const;
type Tab = (typeof TABS)[number]["key"];

const iso = (d: Date) => ymd(d);
const inDays = (n: number) => iso(new Date(Date.now() + n * 864e5));
const pretty = (v: string) => (v ? new Date(v + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "Select");
const nice = (v: string) => new Date(v + "T00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "short" });

/** A field box: small grey caption above a clean value. The native control is invisible on top, so the browser's picker still opens. */
function Field({ caption, value, muted, children, className = "" }: { caption: string; value: string; muted?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <div className={`relative h-16 px-5 flex flex-col justify-center min-w-0 hover:bg-ss-tint/70 transition-colors ${className}`}>
      <span className="text-[12px] font-medium tracking-[0.02em] text-ss-muted leading-none mb-1.5">{caption}</span>
      <span className={`text-[16px] truncate ${muted ? "text-ss-muted" : "text-ss-navy"}`}>{value}</span>
      {children}
    </div>
  );
}
const overlay = "absolute inset-0 w-full h-full opacity-0 cursor-pointer";
const openPicker = (e: React.MouseEvent<HTMLInputElement>) => { try { e.currentTarget.showPicker?.(); } catch { /* older browsers: focus is enough */ } };

/** Radio button drawn in the brand colour. */
function Radio({ on, children, onClick }: { on: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className="flex items-center gap-2 text-[14px] text-ss-navy">
      <span className={`w-[18px] h-[18px] rounded-full bg-white ${on ? "border-[5px] border-ss-navy" : "border-[1.5px] border-[#9AAEAA]"}`} />
      {children}
    </button>
  );
}

const btn = "h-[52px] px-10 rounded-full bg-ss-red text-white shadow-[0_6px_16px_-4px_rgba(227,27,35,0.45)] hover:bg-ss-red-hover text-[15px] font-semibold transition-colors shrink-0";
const cityOf = (c: string) => AIRPORTS.find(a => a[1] === c)?.[0] ?? c;

/** Colours of the panel: brand green on the home page; neutral greys (green only for accents) for members. */
const TONES = {
  brand: { cap: "text-ss-navy", val: "text-ss-navy", line: "border-ss-navy", icon: "text-ss-navy" },
  neutral: { cap: "text-[#6B7280]", val: "text-[#1F2933]", line: "border-[#D1D5DB] group-hover:border-[#1F2933]", icon: "text-[#6B7280]" },
};
type Tone = (typeof TONES)["brand"];

/** Underlined field from the mockup: caption, value, and an icon. */
function Line({ caption, value, muted, icon: Icon, lead, onClick, tone = TONES.brand }: { caption: string; value: string; muted?: boolean; icon: typeof User; lead?: boolean; onClick: () => void; tone?: Tone }) {
  return (
    <button type="button" onClick={onClick} className="text-left min-w-0 group">
      <span className={`block text-[13px] mb-2 ${tone.cap}`}>{caption}</span>
      <span className={`flex items-center gap-2 h-10 border-b-2 ${tone.line}`}>
        {lead && <Icon className={`h-[18px] w-[18px] shrink-0 ${tone.icon}`} strokeWidth={1.5} />}
        <span className={`flex-1 truncate text-[15px] ${muted ? "text-ss-muted" : tone.val}`}>{value}</span>
        {!lead && <Icon className={`h-5 w-5 shrink-0 ${tone.icon}`} strokeWidth={1.5} />}
      </span>
    </button>
  );
}

/** Route and dates passed in a link, e.g. "#/?search=dates&to=SIN&depart=2026-12-20&ret=2026-12-27". */
function linked(): Partial<Draft> {
  const q = new URLSearchParams(window.location.hash.split("?")[1] ?? "");
  const ok = (c: string | null) => !!c && AIRPORTS.some(a => a[1] === c);
  const day = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && v >= ymd(new Date()) ? v : "");
  return { ...(ok(q.get("from")) && { from: q.get("from")! }), ...(ok(q.get("to")) && { to: q.get("to")! }), depart: day(q.get("depart")), ret: day(q.get("ret")) };
}

/**
 * The home page's booking panel. With `rewards` (a signed-in SkyStar member's Book Flights page) it shows only the
 * flight search, books with miles by default, and uses neutral labels with a flat button.
 */
export default function QuickBook({ rewards, name, balance }: { rewards?: boolean; name?: string; balance?: string } = {}) {
  const navigate = useNavigate();
  const { reset } = useBooking();
  const { isLoggedIn, user } = useAuth();
  const [tab, setTab] = useState<Tab>("book");
  const tone = rewards ? TONES.neutral : TONES.brand;
  const go = rewards ? "h-12 px-9 rounded-lg bg-[#7A6E63] text-white hover:bg-[#665B51] text-[15px] font-semibold transition-colors shrink-0" : btn;
  const first = name ?? (isLoggedIn && user ? user.name.split(" ")[0] : "");
  const [d, setD] = useState<Draft>({ trip: "return", from: "DAC", to: "", depart: "", ret: "", ...linked(), adults: 1, children: 0, infants: 0, cabin: "", promo: "", miles: !!rewards });
  const setDraft = (p: Partial<Draft>) => setD(prev => ({ ...prev, ...p }));
  // "#/?search=dates" (or from, to, guests) opens that search step directly, for links from other pages.
  const [params] = useSearchParams();
  const deep = ["from", "to", "guests", "dates"].indexOf(params.get("search") ?? "");
  const [wizard, setWizard] = useState<WizardStep | null>(deep >= 0 ? (deep as WizardStep) : null);
  const [promoOpen, setPromoOpen] = useState(false);
  const [pnr, setPnr] = useState("");
  const [last, setLast] = useState("");
  const [flightNo, setFlightNo] = useState("BS 325");
  const [statusDate, setStatusDate] = useState(iso(new Date()));
  const [status, setStatus] = useState<string | null>(null);
  const [pkg, setPkg] = useState("CXB");
  const [pkgDate, setPkgDate] = useState(inDays(14));
  const [nights, setNights] = useState("3");

  // A destination card elsewhere on the page fills in the route and opens the date step.
  useEffect(() => {
    const h = (e: Event) => { const { to, from } = (e as CustomEvent<{ to: string; from?: string }>).detail; setTab("book"); setD(p => ({ ...p, to, from: from ?? (p.from === to ? "DAC" : p.from) })); setWizard(3); };
    // An advert elsewhere on the page (the stopover banner) opens one of the tabs.
    const t = (e: Event) => { setTab((e as CustomEvent<Tab>).detail); document.getElementById("quick-book")?.scrollIntoView({ behavior: "smooth", block: "center" }); };
    window.addEventListener("ss-book", h);
    window.addEventListener("ss-tab", t);
    return () => { window.removeEventListener("ss-book", h); window.removeEventListener("ss-tab", t); };
  }, []);

  /** Start a new booking with this search and open the flight list; a missing answer opens its step instead. */
  const run = (x: Draft) => {
    if (!x.from) return setWizard(0);
    if (!x.to) return setWizard(1);
    if (!x.depart || (x.trip !== "oneway" && !x.ret)) return setWizard(3);
    setWizard(null);
    reset({ trip: x.trip === "oneway" ? "oneway" : "return", from: x.from, to: x.to, depart: x.depart, ret: x.trip === "oneway" ? x.depart : x.ret,
      adults: x.adults, children: x.children, infants: x.infants, cabin: x.cabin || "economy", miles: x.miles, promo: x.promo });
    navigate("/flights/select");
  };
  const paxText = [`${d.adults} Adult${d.adults > 1 ? "s" : ""}`, d.children && `${d.children} Child${d.children > 1 ? "ren" : ""}`, d.infants && `${d.infants} Infant${d.infants > 1 ? "s" : ""}`].filter(Boolean).join(", ");
  const dateText = d.depart ? (d.trip === "oneway" ? pretty(d.depart) : `${nice(d.depart)} ~ ${d.ret ? pretty(d.ret) : "Return date"}`) : d.trip === "oneway" ? "Departure date" : "Departure date ~ Return date";

  return (
    <div className={`bg-white rounded-2xl overflow-hidden font-brand ${rewards ? "border border-[#E5E7EB] shadow-[0_8px_24px_rgba(17,24,39,0.06)]" : "shadow-[0_16px_48px_rgba(14,59,58,0.16)]"}`}>
      {!rewards && <div role="tablist" className="grid grid-cols-2 md:grid-cols-4 bg-[#EEF2F1]">
        {TABS.map(t => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
            className={`flex items-center justify-center gap-2 h-12 text-[14px] transition-colors ${tab === t.key ? "bg-white text-ss-navy font-medium" : "text-ss-muted hover:text-ss-navy"}`}>
            <t.icon className={`h-4 w-4 ${tab === t.key ? "text-ss-navy" : "text-ss-muted"}`} strokeWidth={1.5} /> {t.label}
          </button>
        ))}
      </div>}

      <div className="px-6 md:px-8 pt-6 pb-7">
        {tab === "book" && (
          <>
            <div className="flex flex-wrap items-center gap-3 mb-5">
              <p className={`text-[20px] ${tone.val}`}>{first ? `Hi ${first}, where would you like to go?` : "Hi, where would you like to go?"}</p>
              {!rewards && <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("ss-chat", { detail: "Where should I go this winter?" }))}
                className="h-7 px-3 rounded-full border border-ss-navy/25 bg-white text-ss-navy text-[12px] font-medium flex items-center gap-1.5 hover:border-ss-navy/60"><Sparkles className="h-3.5 w-3.5" /> Discover with AI</button>}
            </div>
            <div role="radiogroup" className="flex flex-wrap gap-8 mb-5">
              <Radio on={d.trip === "return"} onClick={() => setDraft({ trip: "return" })}>Return</Radio>
              <Radio on={d.trip === "oneway"} onClick={() => setDraft({ trip: "oneway", ret: "" })}>One way</Radio>
              <Radio on={d.trip === "multi"} onClick={() => setDraft({ trip: "multi" })}>Multi-city</Radio>
            </div>
            <div className="grid lg:grid-cols-[minmax(250px,1.1fr)_1.7fr_1fr_1fr] gap-x-8 gap-y-6 items-end">
              <div className="flex items-start gap-3">
                <button type="button" onClick={() => setWizard(0)} className="text-left min-w-0 flex-1 group">
                  <span className={`block text-[34px] leading-10 font-light group-hover:opacity-70 ${tone.val}`}>{d.from || "From"}</span>
                  <span className="block text-[14px] text-ss-muted truncate">{d.from ? cityOf(d.from) : "Departing from"}</span>
                </button>
                <button type="button" aria-label="Swap origin and destination" onClick={() => d.to && setDraft({ from: d.to, to: d.from })}
                  className={`mt-1 h-11 w-11 shrink-0 rounded-full border border-[#D5DEDB] grid place-items-center hover:border-ss-navy ${tone.val}`}><ArrowLeftRight className="h-4 w-4" strokeWidth={1.5} /></button>
                <button type="button" onClick={() => setWizard(1)} className="text-left min-w-0 flex-1 group">
                  <span className={`block text-[34px] leading-10 font-light group-hover:opacity-70 ${d.to ? tone.val : "text-ss-muted"}`}>{d.to || "To"}</span>
                  <span className="block text-[14px] text-ss-muted truncate">{d.to ? cityOf(d.to) : "Arriving at"}</span>
                </button>
              </div>
              <Line caption="Departure Date" value={dateText} muted={!d.depart} icon={Calendar} lead onClick={() => setWizard(3)} tone={tone} />
              <Line caption="Passenger(s)" value={paxText} icon={User} onClick={() => setWizard(2)} tone={tone} />
              <Line caption="Cabin Class" value={d.cabin ? (d.cabin === "economy" ? "Economy" : "Business") : "Select cabin class"} muted={!d.cabin} icon={Armchair} onClick={() => setWizard(2)} tone={tone} />
            </div>
            {d.trip === "multi" && <p className="mt-4 text-[13px] text-ss-muted">Multi-city: search your first flight here, then add the next one from the flight list.</p>}
            <div className="flex flex-wrap items-center gap-6 mt-6">
              <label className={`flex items-center gap-2.5 text-[14px] cursor-pointer ${tone.val}`}>
                <input type="checkbox" checked={d.miles} onChange={e => setDraft({ miles: e.target.checked })} className="w-[18px] h-[18px] accent-[#0E3B3A]" /> Book using SkyStar Miles
              </label>
              {rewards && d.miles && balance && <span className="text-[13px] text-[#6B7280]">{balance} available</span>}
              <div className="ml-auto flex items-center gap-6">
                {rewards && d.miles ? null : promoOpen || d.promo
                  ? <input value={d.promo} onChange={e => setDraft({ promo: e.target.value.toUpperCase() })} placeholder="Promo code" autoFocus className="h-10 w-40 border-b border-ss-navy/40 px-1 text-[14px] outline-none focus:border-ss-navy" />
                  : <button type="button" onClick={() => setPromoOpen(true)} className="flex items-center gap-1.5 text-[14px] text-ss-navy hover:text-ss-navy/70"><Plus className="h-4 w-4" strokeWidth={1.5} /> Add promo code</button>}
                <button type="button" onClick={() => run(d)} className={go}>Search flights</button>
              </div>
            </div>
            {wizard !== null && <SearchWizard draft={d} setDraft={setDraft} step={wizard} setStep={setWizard} onClose={() => setWizard(null)} onSearch={() => run(d)} />}
          </>
        )}

        {tab === "packages" && (
          <>
            <p className="text-[14px] text-ss-muted mb-5">Flights and hotel together, with bonus SkyStar Miles on every package.</p>
            <div className="flex flex-wrap items-center gap-5">
              <div className="grid grid-cols-3 flex-1 min-w-[320px] border border-ss-line rounded-xl divide-x divide-ss-line">
                <Field caption="Holiday in" value={({ CXB: "Cox's Bazar", KTM: "Kathmandu", MLE: "Malé", BKK: "Bangkok", KUL: "Kuala Lumpur" } as Record<string, string>)[pkg]}>
                  <select value={pkg} onChange={e => setPkg(e.target.value)} className={overlay} aria-label="Holiday in">
                    {[["CXB", "Cox's Bazar"], ["KTM", "Kathmandu"], ["MLE", "Malé"], ["BKK", "Bangkok"], ["KUL", "Kuala Lumpur"]].map(([k, c]) => <option key={k} value={k}>{c}</option>)}
                  </select>
                </Field>
                <Field caption="Check-in" value={pretty(pkgDate)}><input type="date" value={pkgDate} onChange={e => setPkgDate(e.target.value)} onClick={openPicker} className={overlay} aria-label="Check-in" /></Field>
                <Field caption="Nights" value={`${nights} nights`}>
                  <select value={nights} onChange={e => setNights(e.target.value)} className={overlay} aria-label="Nights">{["2", "3", "4", "5", "7"].map(n => <option key={n}>{n}</option>)}</select>
                </Field>
              </div>
              <button type="button" onClick={() => { const back = new Date(pkgDate); back.setDate(back.getDate() + +nights); run({ ...d, trip: "return", to: pkg, depart: pkgDate, ret: iso(back) }); }} className={btn}>Find packages</button>
            </div>
          </>
        )}

        {tab === "manage" && (
          <>
            <p className="text-[14px] text-ss-muted mb-5">Change your flight, choose a seat, add baggage, or check in from 48 hours before departure.</p>
            <div className="flex flex-wrap items-center gap-5">
              <div className="grid grid-cols-2 flex-1 min-w-[320px] border border-ss-line rounded-xl divide-x divide-ss-line">
                <label className="h-16 px-5 flex flex-col justify-center"><span className="text-[12px] font-medium tracking-[0.02em] text-ss-muted leading-none mb-1.5">Booking reference</span>
                  <input value={pnr} onChange={e => setPnr(e.target.value.toUpperCase())} maxLength={6} placeholder="e.g. 5XK2PQ" className="text-[16px] text-ss-navy outline-none placeholder:text-ss-muted" /></label>
                <label className="h-16 px-5 flex flex-col justify-center"><span className="text-[12px] font-medium tracking-[0.02em] text-ss-muted leading-none mb-1.5">Last name</span>
                  <input value={last} onChange={e => setLast(e.target.value)} placeholder="As on your ticket" className="text-[16px] text-ss-navy outline-none placeholder:text-ss-muted" /></label>
              </div>
              <button type="button" onClick={() => navigate("/bookings")} className={btn}>Retrieve booking</button>
            </div>
          </>
        )}

        {tab === "status" && (
          <>
            <div className="flex flex-wrap items-center gap-5">
              <div className="grid grid-cols-2 flex-1 min-w-[320px] border border-ss-line rounded-xl divide-x divide-ss-line">
                <label className="h-16 px-5 flex flex-col justify-center"><span className="text-[12px] font-medium tracking-[0.02em] text-ss-muted leading-none mb-1.5">Flight number</span>
                  <input value={flightNo} onChange={e => setFlightNo(e.target.value.toUpperCase())} className="text-[16px] text-ss-navy outline-none" /></label>
                <Field caption="Date" value={pretty(statusDate)}><input type="date" value={statusDate} onChange={e => setStatusDate(e.target.value)} onClick={openPicker} className={overlay} aria-label="Date" /></Field>
              </div>
              <button type="button" onClick={() => setStatus(flightNo.trim() || "BS 325")} className={btn}>Check status</button>
            </div>
            {status && (
              <div className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-2 border-t border-ss-line pt-4 text-[14px] text-ss-navy">
                <span className="font-medium text-ss-navy">{status}</span><span>Dhaka (DAC) 08:45 → Singapore (SIN) 15:10</span>
                <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-0.5 text-xs">On time</span><span className="text-ss-muted">Gate 6 · sample data</span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
