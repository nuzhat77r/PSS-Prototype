import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Check, ChevronLeft, ClipboardCheck, ExternalLink, Gift, Star, Timer, UserCircle2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import wingImg from "@/assets/booking-passenger-hero.jpg";
import memberImg from "@/assets/benefit-priority.jpg";
import IbeLayout from "../IbeLayout";
import { useBooking, totals, Pax, Contact, priceText } from "../BookingContext";
import { useMember } from "../member";
import { money } from "../data";
import { api } from "../api";

const COUNTRIES = ["Bangladesh", "India", "Nepal", "Singapore", "Malaysia", "Thailand", "United Arab Emirates", "Saudi Arabia", "Oman", "Qatar", "China", "Maldives", "United Kingdom", "United States"];
const CODES: [string, string][] = [["Bangladesh", "+880"], ["India", "+91"], ["Nepal", "+977"], ["Singapore", "+65"], ["Malaysia", "+60"], ["Thailand", "+66"], ["United Arab Emirates", "+971"], ["Saudi Arabia", "+966"], ["Oman", "+968"], ["Qatar", "+974"], ["United Kingdom", "+44"], ["United States", "+1"]];

/** Boxed field with its caption inside the border, like the mockup's inputs. */
function Box({ label, bad, children, className = "" }: { label: string; bad?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block bg-white border ${bad ? "border-red-400" : "border-ss-line"} rounded px-3 pt-1.5 pb-1 focus-within:border-ss-navy ${className}`}>
      <span className="block text-[10px] uppercase tracking-[0.04em] text-ss-muted">{label}</span>
      {children}
    </label>
  );
}
const field = "w-full bg-transparent text-[14px] text-ss-navy outline-none h-6 placeholder:text-ss-muted/70";

function blank(type: Pax["type"]): Pax { return { type, title: "", first: "", last: "", dob: "", nationality: "Bangladesh", passport: "", ffp: "" }; }

export default function Passengers() {
  const { s, set } = useBooking();
  const { isLoggedIn, user } = useAuth();
  const member = useMember()?.member;
  const nav = useNavigate();
  const q = s.search;
  const types: Pax["type"][] = [...Array(q.adults).fill("Adult"), ...Array(q.children).fill("Child"), ...Array(q.infants).fill("Infant")];

  const [pax, setPax] = useState<Pax[]>(() => types.map((t, i) => {
    const prev = s.pax[i];
    if (prev && prev.type === t) return prev;
    if (i === 0 && member) { // the signed-in SkyStar member travels first, with their number on the booking
      return { ...blank("Adult"), first: member.first, last: member.last, dob: member.dob, passport: member.passport, ffp: member.number };
    }
    if (i === 0 && isLoggedIn && user) {
      const [first, ...rest] = user.name.split(" ");
      return { ...blank("Adult"), title: "Ms", first, last: rest.join(" ") };
    }
    return blank(t);
  }));
  const [contact, setContact] = useState<Contact>(() => s.contact.email ? s.contact : { ...s.contact, email: member?.email || (isLoggedIn && user ? user.email : "") });
  const [active, setActive] = useState(0);
  const [tried, setTried] = useState(false);
  const [checking, setChecking] = useState(false);
  const [ffpErr, setFfpErr] = useState<Record<number, string>>({});
  if (!s.out) return <Navigate to="/flights/select" replace />;

  const up = (i: number, p: Partial<Pax>) => setPax(list => list.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const paxOk = (p: Pax) => !!(p.title && p.first.trim() && p.last.trim() && p.dob && p.passport.trim());
  const emailOk = /\S+@\S+\.\S+/.test(contact.email), phoneOk = contact.phone.replace(/\D/g, "").length >= 6;
  const valid = pax.every(paxOk) && emailOk && phoneOk;
  const bad = (v: string) => tried && !v.trim();
  const next = () => {
    setTried(true);
    const firstBad = pax.findIndex(p => !paxOk(p));
    if (firstBad >= 0) { setActive(firstBad); window.scrollTo({ top: 380, behavior: "smooth" }); return; }
    if (!valid) return;
    // A SkyStar number must belong to the passenger: checked with the loyalty programme before going on.
    const withNo = pax.map((x, i) => ({ x, i })).filter(({ x }) => x.ffp.trim());
    if (!withNo.length) { setFfpErr({}); set({ pax, contact }); nav("/flights/seats"); return; }
    setChecking(true);
    Promise.all(withNo.map(({ x, i }) => api.verifyMember(x.ffp.trim(), x.last.trim()).then(r => [i, r.valid ? "" : r.message ?? "Not found"] as const)))
      .then(rows => {
        const errs = Object.fromEntries(rows.filter(([, m]) => m)) as Record<number, string>;
        setFfpErr(errs);
        const first = Object.keys(errs).map(Number)[0];
        if (first !== undefined) { setActive(first); window.scrollTo({ top: 380, behavior: "smooth" }); return; }
        set({ pax, contact }); nav("/flights/seats");
      }, e => setFfpErr({ [withNo[0].i]: e.message }))
      .finally(() => setChecking(false));
  };
  const p = pax[active];
  const t = totals(s);

  return (
    <IbeLayout step={1}>
      <div className="max-w-[1000px] mx-auto px-6 pt-8">
        <h1 className="font-brand flex items-center gap-3 text-[24px] font-light"><UserCircle2 className="h-6 w-6 text-ss-navy" strokeWidth={1.5} /> Complete all passenger information</h1>
        <p className="mt-5 text-[12px] text-ss-muted">US-Bangla Airlines uses your personal information to operate your journey, in line with our <span className="text-ss-navy font-medium">Privacy Notice <ExternalLink className="inline h-3 w-3" /></span></p>
        <p className="mt-3 text-[12px] text-ss-navy">Need special assistance? <ExternalLink className="inline h-3 w-3" /></p>

        {isLoggedIn ? (
          <div className="mt-5 grid md:grid-cols-[200px_1fr] bg-white border border-ss-line overflow-hidden">
            <img src={wingImg} alt="" className="h-full min-h-[120px] w-full object-cover" />
            <div className="p-5 flex items-center gap-4">
              <span className="h-11 w-11 rounded-full bg-ss-tint grid place-items-center"><Star className="h-5 w-5 text-ss-navy" /></span>
              <div><p className="text-[15px]">Welcome back, {user?.name.split(" ")[0]}</p><p className="text-[13px] text-ss-muted">{t.award ? <>Your details are filled in. This reward trip uses {t.miles.toLocaleString()} miles from {member?.number ?? user?.memberId}; reward flights don't earn miles.</> : <>Your details are filled in and {t.milesEarned.toLocaleString()} SkyStar Miles will be added to {member?.number ?? user?.memberId}.</>}</p></div>
            </div>
          </div>
        ) : (
          <div className="mt-5 grid md:grid-cols-[200px_1fr] bg-[#F6F8F7] border border-ss-line overflow-hidden">
            <img src={wingImg} alt="" className="h-full min-h-[120px] w-full object-cover" />
            <div className="p-4 text-[13px]">
              <p className="text-[15px] font-light">Book and add your SkyStar membership ID to enjoy</p>
              <ul className="mt-2 space-y-1.5">
                <li className="flex items-center gap-2 text-ss-navy"><Timer className="h-4 w-4" /> Free cancellation within 24 hours <ExternalLink className="h-3 w-3" /></li>
                <li className="flex items-center gap-2"><ClipboardCheck className="h-4 w-4 text-ss-muted" /> Priority online check-in</li>
                <li className="flex items-center gap-2"><Gift className="h-4 w-4 text-ss-muted" /> Flexible payment options like Miles Plus Cash</li>
              </ul>
              <Link to="/login" className="mt-3 inline-grid place-items-center h-9 w-40 rounded-full border border-ss-navy/25 text-ss-navy text-[13px] font-medium hover:border-ss-navy/60 hover:bg-[#F6F8F7]">Sign in</Link>
            </div>
          </div>
        )}

        <section className="mt-8 pt-6 border-t border-ss-line">
          <h2 className="font-brand text-[18px] font-light text-ss-navy">Passenger information</h2>
          <p className="mt-2 text-[12px] text-ss-muted">Please enter all details exactly as they appear on this passenger's passport. <span className="text-ss-navy">Tips for inputting passenger name</span></p>
          <p className="mt-1 text-[12px] text-ss-muted">All fields are required unless marked as optional.</p>
          {tried && !valid && <p className="mt-3 rounded border border-red-200 bg-red-50 px-4 py-2 text-[13px] text-red-700">Please complete the highlighted fields.</p>}
          <div className="mt-4 grid md:grid-cols-[200px_1fr] gap-3 items-start">
            <div className="space-y-1.5">
              {pax.map((x, i) => (
                <button key={i} type="button" onClick={() => setActive(i)}
                  className={`relative w-full flex items-center gap-2.5 px-3 py-2 text-left transition-colors ${i === active ? "bg-ss-navy text-white" : "bg-[#EEF3F1] hover:bg-ss-tint"}`}>
                  <UserCircle2 className="h-4 w-4 shrink-0" />
                  <span className="min-w-0"><span className="block text-[10px] uppercase opacity-80">{x.type}</span><span className="block text-[12px] font-semibold truncate">{x.first ? `${x.first} ${x.last}` : `Passenger${i + 1}`}</span></span>
                  {paxOk(x) && <Check className="ml-auto h-4 w-4" />}
                  {i === active && <span className="hidden md:block absolute -right-[9px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[9px] border-y-transparent border-l-[9px] border-l-ss-navy" />}
                </button>
              ))}
            </div>
            <div className="bg-[#EEF3F1] p-4 space-y-3">
              <div className="grid md:grid-cols-2 gap-3">
                <Box label="Title" bad={bad(p.title)}>
                  <select className={field} value={p.title} onChange={e => up(active, { title: e.target.value })}><option value="">Select</option>{(p.type === "Adult" ? ["Mr", "Ms", "Mrs", "Dr"] : ["Mstr", "Miss"]).map(t => <option key={t}>{t}</option>)}</select>
                </Box>
                <Box label="Date of birth" bad={bad(p.dob)}><input type="date" className={field} value={p.dob} max={new Date().toISOString().slice(0, 10)} onChange={e => up(active, { dob: e.target.value })} /></Box>
              </div>
              <div className="grid md:grid-cols-2 gap-3">
                <Box label="Family name" bad={bad(p.last)}><input className={field} value={p.last} onChange={e => up(active, { last: e.target.value })} placeholder="Surname" /></Box>
                <Box label="Given name(s) (first name & middle name)" bad={bad(p.first)}><input className={field} value={p.first} onChange={e => up(active, { first: e.target.value })} /></Box>
              </div>
              <div className="grid md:grid-cols-2 gap-3">
                <Box label="Nationality"><select className={field} value={p.nationality} onChange={e => up(active, { nationality: e.target.value })}>{COUNTRIES.map(c => <option key={c}>{c}</option>)}</select></Box>
                <Box label="Passport number" bad={bad(p.passport)}><input className={`${field} uppercase`} value={p.passport} onChange={e => up(active, { passport: e.target.value.toUpperCase() })} placeholder="A01234567" /></Box>
              </div>
              {p.type !== "Infant" && <>
                <p className="pt-1 text-[12px] font-semibold">Frequent flyer programme (optional)</p>
                <div className="grid md:grid-cols-2 gap-3">
                  <Box label="Programme name"><select className={field}><option>SkyStar (US-Bangla Airlines)</option></select></Box>
                  <Box label="Programme number" bad={!!ffpErr[active]}><input className={`${field} uppercase`} value={p.ffp} onChange={e => { up(active, { ffp: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12) }); setFfpErr(m => ({ ...m, [active]: "" })); }} placeholder="e.g. FFP10006" /></Box>
                </div>
                {ffpErr[active] && <p className="text-[12px] text-red-700">{ffpErr[active]} Check the number and that the last name is as on the SkyStar account, or leave it empty.</p>}
              </>}
              {active < pax.length - 1 && <div className="text-right"><button type="button" onClick={() => setActive(active + 1)} className="text-[12px] font-medium text-ss-navy">Next passenger ›</button></div>}
            </div>
          </div>
        </section>

        <section className="mt-8 pt-6 border-t border-ss-line">
          <h2 className="font-brand text-[18px] font-light text-ss-navy">Contact information</h2>
          <p className="mt-2 text-[12px] text-ss-muted">Please provide your contact details in case we need to notify you of any changes to your flights.</p>
          <div className="mt-4 grid md:grid-cols-[200px_1fr] gap-3 items-start">
            <p className="bg-[#EEF3F1] px-3 py-2.5 flex items-center gap-2 text-[12px] font-semibold"><UserCircle2 className="h-4 w-4" /> Contact Person</p>
            <div className="bg-[#EEF3F1] p-4 space-y-3">
              <Box label="Contact person" className="md:w-1/2">
                <select className={field} value={contact.person} onChange={e => setContact({ ...contact, person: +e.target.value })}>{pax.map((x, i) => x.type === "Adult" && <option key={i} value={i}>{x.first ? `${x.first} ${x.last}` : `Passenger${i + 1}`}</option>)}</select>
              </Box>
              <div className="flex gap-5 text-[12px]">
                {(["mobile", "business"] as const).map(k => (
                  <label key={k} className="flex items-center gap-1.5 cursor-pointer"><input type="radio" checked={contact.kind === k} onChange={() => setContact({ ...contact, kind: k })} className="accent-[#0E3B3A]" /> <span className={contact.kind === k ? "font-semibold" : "text-ss-navy"}>{k === "mobile" ? "Mobile" : "Business"}</span></label>
                ))}
              </div>
              <div className="grid md:grid-cols-2 gap-3">
                <Box label="Country / region code"><select className={field} value={contact.code} onChange={e => setContact({ ...contact, code: e.target.value })}>{CODES.map(([n, c]) => <option key={n} value={c}>{n} ({c})</option>)}</select></Box>
                <Box label="Phone number" bad={tried && !phoneOk}><input inputMode="tel" className={field} value={contact.phone} onChange={e => setContact({ ...contact, phone: e.target.value.replace(/[^\d ]/g, "") })} placeholder="17XX XXXXXX" /></Box>
              </div>
              <Box label="Email address" bad={tried && !emailOk}><input type="email" className={field} value={contact.email} onChange={e => setContact({ ...contact, email: e.target.value })} placeholder="name@example.com" /></Box>
              {!isLoggedIn && (
                <div className="grid md:grid-cols-[160px_1fr] bg-white border border-ss-line overflow-hidden mt-2">
                  <img src={memberImg} alt="" className="h-full min-h-[110px] w-full object-cover" />
                  <div className="p-4 text-[12px]">
                    <p className="text-[15px] font-light text-ss-navy">Become a SkyStar member now to enjoy</p>
                    <ul className="mt-2 space-y-1 text-ss-muted">
                      <li className="flex gap-1.5"><Check className="h-3.5 w-3.5 text-ss-navy" /> Free 24-hour cancellation (terms and conditions apply)</li>
                      <li className="flex gap-1.5"><Check className="h-3.5 w-3.5 text-ss-navy" /> Priority online check-in up to 48 hours in advance</li>
                      <li className="flex gap-1.5"><Check className="h-3.5 w-3.5 text-ss-navy" /> Earn {t.milesEarned.toLocaleString()} SkyStar Miles for this booking</li>
                    </ul>
                    <label className="mt-3 pt-3 border-t border-ss-line flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={contact.join} onChange={e => setContact({ ...contact, join: e.target.checked })} className="accent-[#0E3B3A]" /> Sign me up to become a SkyStar member</label>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        <div className="mt-6 bg-ss-navy text-white px-6 py-4 flex items-center justify-end gap-6">
          <p className="text-[18px] font-light">Total <span className="font-semibold">{priceText(t)}</span></p>
          <button type="button" onClick={next} className="h-11 w-full max-w-[220px] rounded-full bg-ss-red text-white text-[14px] font-semibold shadow-[0_6px_16px_-4px_rgba(227,27,35,0.55)] hover:bg-ss-red-hover disabled:opacity-50" disabled={checking}>{checking ? "Checking SkyStar number…" : "Continue"}</button>
        </div>
        <Link to="/" className="mt-3 inline-flex items-center gap-1 text-[12px] text-ss-muted hover:text-ss-navy"><ChevronLeft className="h-3.5 w-3.5" /> Start a new search</Link>
      </div>
    </IbeLayout>
  );
}
