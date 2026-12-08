import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, BedDouble, Bus, Car, CheckCircle2, ChevronDown, ExternalLink, Handshake, MessageSquareText, Minus, Plane, Send, ShieldCheck, Ship, UserRound, X } from "lucide-react";
import { wrap } from "./Container";
import { AIRPORTS } from "./airports";
import { api, useAirports, useApi } from "@/ibe/api";
import beach from "@/assets/dest-beach.jpg";
import flights from "@/assets/earn-flights.jpg";
import travel from "@/assets/benefit-travel.jpg";
import dubai from "@/assets/dest-dubai.jpg";
import singapore from "@/assets/dest-singapore.jpg";
import kl from "@/assets/dest-kualalumpur.jpg";
import bangkok from "@/assets/dest-bangkok.jpg";
import male from "@/assets/earn-hotels.jpg";
import coxs from "@/assets/dest-coxsbazar.jpg";
import priority from "@/assets/benefit-priority.jpg";
import cabin from "@/assets/highlight-experiences.jpg";
import lounge from "@/assets/benefit-lounge.jpg";
import travellers from "@/assets/benefit-family.jpg";
import appImg from "@/assets/hero-digital-card.jpg";

/** Ask the booking box to fill in a destination and open the date step. */
export const bookTo = (to: string, from?: string) => window.dispatchEvent(new CustomEvent("ss-book", { detail: { to, from } }));

const SERVICES = [
  { label: "Hotels", note: "Stays worldwide", icon: BedDouble, ext: false },
  { label: "Car rentals", note: "Pick up on arrival", icon: Car, ext: true },
  { label: "Tours & activities", note: "Things to do", icon: Ship, ext: true },
  { label: "Chauffeur-drive", note: "Door to airport", icon: UserRound, ext: false },
  { label: "Meet & Greet", note: "Help at the airport", icon: Handshake, ext: true },
  { label: "Airport transfers", note: "Shared or private", icon: Bus, ext: true },
  { label: "Travel insurance", note: "Cover for your trip", icon: ShieldCheck, ext: false },
];

/** Travel services under the booking box: one row of equal tiles, each a round icon with a label on one line. */
export function Services() {
  return (
    <div className={`${wrap} mt-6`}>
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {SERVICES.map(s => (
          <button key={s.label} type="button" onClick={() => toast(`${s.label}`, { description: "Our partner's page opens here in the live site." })}
            className="group h-[112px] px-2 flex flex-col items-center justify-center gap-2.5 bg-white border border-ss-line rounded-xl text-ss-navy transition-all hover:border-ss-navy/40 hover:shadow-[0_8px_20px_rgba(14,59,58,0.10)] hover:-translate-y-0.5">
            <span className="h-11 w-11 rounded-full bg-ss-tint grid place-items-center transition-colors group-hover:bg-ss-navy group-hover:text-white">
              <s.icon className="h-[22px] w-[22px]" strokeWidth={1.5} />
            </span>
            <span className="flex flex-col items-center leading-tight">
              <span className="flex items-center gap-1 text-[13px] font-semibold whitespace-nowrap">{s.label}{s.ext && <ExternalLink className="h-3 w-3 text-ss-muted" />}</span>
              <span className="mt-0.5 text-[11px] text-ss-muted whitespace-nowrap">{s.note}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** A picture per destination; others get one of the general travel pictures. */
const IMG: Record<string, string> = { DXB: dubai, SHJ: dubai, AUH: dubai, DOH: dubai, SIN: singapore, KUL: kl, BKK: bangkok, MLE: male, CXB: coxs };
const SPARE = [beach, flights, travel, male];
const imgFor = (code: string, i: number) => IMG[code] ?? SPARE[i % SPARE.length];
const cityOf = (code: string) => AIRPORTS.find(a => a[1] === code)?.[0] ?? code;

/** "View offers from Dhaka": dark band with a scrolling row of destination cards and two fares on each. */
export function Offers() {
  const [from, setFrom] = useState("DAC");
  const row = useRef<HTMLDivElement>(null);
  const net = useAirports();
  const origins = useMemo(() => (net.data ?? []).filter(a => a.destinations.length > 1).map(a => a.code), [net.data]);
  // Lowest one-way fares from the booking engine, per guest, taxes included.
  const offers = useApi(`offers:${from}`, () => api.offers(from), 600);
  const scroll = (n: number) => row.current?.scrollBy({ left: n * 340, behavior: "smooth" });
  return (
    <section id="offers" className={`${wrap} mt-6`}>
      <div className="bg-white border border-ss-line rounded-sm px-5 pt-5 pb-6">
        <div className="flex items-center gap-4">
          <p className="text-ss-navy text-[26px] font-light">View offers from</p>
          <label className="relative border-b border-ss-navy pr-8">
            <span className="text-ss-navy text-[26px] font-semibold">{AIRPORTS.find(a => a[1] === from)?.[0]}</span>
            <ChevronDown className="absolute right-0 top-1/2 -translate-y-1/2 h-5 w-5 text-ss-navy" />
            <select value={from} onChange={e => setFrom(e.target.value)} aria-label="Offers from" className="absolute inset-0 opacity-0 cursor-pointer">
              {(origins.length ? origins : ["DAC"]).map(c => <option key={c} value={c}>{cityOf(c)}</option>)}
            </select>
          </label>
          <div className="ml-auto flex items-center gap-3 text-ss-navy">
            <button type="button" aria-label="Previous offers" onClick={() => scroll(-1)} className="h-9 w-9 grid place-items-center hover:opacity-75"><ArrowLeft className="h-5 w-5" /></button>
            <button type="button" aria-label="More offers" onClick={() => scroll(1)} className="h-9 w-9 rounded-full border border-ss-navy grid place-items-center hover:bg-ss-navy hover:text-white"><ArrowRight className="h-4 w-4" /></button>
          </div>
        </div>
        <div ref={row} className="mt-4 flex gap-4 overflow-x-auto snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {offers.loading && [0, 1, 2, 3, 4].map(i => <span key={i} className="shrink-0 w-[220px] md:w-[230px] h-[260px] rounded-md bg-[#EEF2F1] animate-pulse" />)}
          {offers.error && <p className="py-16 text-[14px] text-ss-muted">Fares can't be shown right now. You can still search for flights above.</p>}
          {offers.data && !offers.data.offers.length && <p className="py-16 text-[14px] text-ss-muted">No fares on sale from {cityOf(from)} in the coming weeks.</p>}
          {offers.data?.offers.map((o, i) => (
            <button key={o.to} type="button" onClick={() => bookTo(o.to, from)} className="relative shrink-0 snap-start w-[220px] md:w-[230px] h-[260px] rounded-md overflow-hidden text-left group">
              <img src={imgFor(o.to, i)} alt="" className="absolute inset-0 h-full w-full object-cover group-hover:scale-105 transition-transform duration-500" />
              <span className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/45 to-transparent" />
              <span className="absolute left-3 top-3 text-white text-[18px] font-semibold">{cityOf(o.to)}</span>
              <span className="absolute inset-x-3 bottom-3 space-y-1.5 text-[11px] text-white">
                {o.economy != null && <span className="flex justify-between items-center rounded-sm bg-ss-navy/90 px-2.5 py-1.5"><span>Economy from</span><b className="text-[13px] font-semibold">BDT {o.economy.toLocaleString("en-US")}</b></span>}
                {o.business != null && <span className="flex justify-between items-center rounded-sm bg-white/90 text-ss-navy px-2.5 py-1.5"><span>Business from</span><b className="text-[13px] font-semibold">BDT {o.business.toLocaleString("en-US")}</b></span>}
              </span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-[11px] text-ss-muted">Lowest one-way fares per guest over the coming weeks, taxes included. Choose a card to pick your dates.</p>
      </div>
    </section>
  );
}

/** Advert for the Dhaka stopover: hotel, transfers and a city tour added to a flight booking. */
export function StopoverPromo() {
  return (
    <section className={`${wrap} mt-6`}>
      <div className="grid md:grid-cols-[1.1fr_1fr] rounded-xl overflow-hidden border border-ss-line bg-ss-navy text-white">
        <div className="px-7 md:px-10 py-9">
          <p className="text-[12px] font-semibold tracking-[0.2em] text-ss-sky">DHAKA STOPOVER</p>
          <h2 className="mt-3 font-brand text-[32px] md:text-[36px] font-light leading-tight">Stay a little longer in Dhaka</h2>
          <p className="mt-3 text-[15px] text-white/80 max-w-[460px]">Flying through Dhaka? Add up to 7 nights on your way, with a hotel, airport transfers and a half-day city tour, all on one booking.</p>
          <p className="mt-5 grid grid-cols-2 gap-y-2.5 max-w-[360px] text-[14px]">
            {["Hotel with breakfast", "Airport transfers", "Half-day city tour", "One booking"].map(x => <span key={x} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-ss-sky" />{x}</span>)}
          </p>
          <p className="mt-6 text-[14px] text-white/80">From <b className="text-white text-[20px] font-semibold">BDT 6,500</b> per room per night</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("ss-tab", { detail: "packages" }))}
              className="h-11 px-7 rounded-full bg-ss-red text-white text-[14px] font-semibold hover:bg-ss-red-hover shadow-[0_6px_16px_-6px_rgba(227,27,35,0.6)]">Plan a stopover</button>
            <button type="button" onClick={() => toast("Dhaka stopover", { description: "Add the stopover on the trip summary after you choose your flights." })}
              className="h-11 px-7 rounded-full border border-white/50 text-white text-[14px] font-semibold hover:bg-white/10">How it works</button>
          </div>
        </div>
        <div className="relative min-h-[260px]">
          <img src={lounge} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <span className="absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-ss-navy to-transparent hidden md:block" />
        </div>
      </div>
    </section>
  );
}

const CLUB = [
  { title: "Personalised benefits", link: "Explore", to: "/skystar-benefits", img: priority },
  { title: "Earn exclusive rewards", link: "Learn more", to: "/how-to-earn", img: cabin },
  { title: "Lounge access as you climb", link: "See tiers", to: "/tier-benefits", img: lounge },
];

export function Club() {
  return (
    <section className={`${wrap} mt-6`}>
      <div className="bg-white border border-ss-line rounded-sm px-5 md:px-6 pt-8 pb-8">
        <p className="text-ss-navy text-[34px] md:text-[40px] font-light">Life's better as a <span className="text-ss-navy">SkyStar</span> member</p>
        <div className="mt-3 flex items-end">
          <p className="text-ss-muted text-[16px]">Discover the benefits of SkyStar</p>
          <Link to="/join" className="ml-auto text-ss-navy text-[15px] font-medium border-b-2 border-ss-navy pb-0.5 hover:text-ss-navy/70">Join now</Link>
        </div>
        <div className="mt-6 grid md:grid-cols-3 gap-5">
          {CLUB.map(c => (
            <Link key={c.title} to={c.to} className="relative h-[300px] rounded-xl overflow-hidden group">
              <img src={c.img} alt="" className="absolute inset-0 h-full w-full object-cover group-hover:scale-105 transition-transform duration-500" />
              <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
              <span className="absolute left-5 bottom-5 text-white">
                <span className="block text-[19px] font-medium">{c.title}</span>
                <span className="inline-block mt-1.5 text-[15px] border-b-2 border-ss-sky pb-0.5">{c.link}</span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Newsletter() {
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [agree, setAgree] = useState(false);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast.error("Please enter a valid email address.");
    if (!agree) return toast.error("Please tick the box to agree to receive offers.");
    toast.success("You're subscribed", { description: `Offers from ${city ? AIRPORTS.find(a => a[1] === city)?.[0] : "all our airports"} will reach ${email}.` });
    setEmail(""); setAgree(false);
  };
  return (
    <section className={`${wrap} mt-6`}>
      <div className="relative overflow-hidden rounded-2xl bg-white border border-ss-line min-h-[360px] grid md:grid-cols-2">
        <img src={travellers} alt="" className="absolute inset-y-0 left-0 w-full md:w-[60%] h-full object-cover" />
        <span className="absolute inset-0 bg-[linear-gradient(90deg,rgba(255,255,255,0)_25%,rgba(255,255,255,1)_58%)]" />
        <div />
        <form onSubmit={submit} className="relative px-6 md:pr-10 py-10 text-ss-navy">
          <p className="text-[34px] font-light">Never miss an offer</p>
          <p className="mt-3 text-[15px] text-ss-muted">Subscribe and be the first to receive our exclusive offers.</p>
          <div className="mt-6 grid grid-cols-2 bg-white border border-ss-line rounded-sm divide-x divide-ss-line">
            <input value={email} onChange={e => setEmail(e.target.value)} placeholder="Email address" aria-label="Email address" className="h-12 px-3 text-[14px] text-ss-navy outline-none rounded-l-sm" />
            <select value={city} onChange={e => setCity(e.target.value)} aria-label="Preferred city of departure" className={`h-12 px-3 text-[14px] outline-none bg-white rounded-r-sm ${city ? "text-ss-navy" : "text-ss-muted"}`}>
              <option value="">Preferred city of departure</option>
              {AIRPORTS.map(a => <option key={a[1]} value={a[1]}>{a[0]}</option>)}
            </select>
          </div>
          <label className="mt-5 flex gap-3 text-[13px] leading-5 text-ss-navy cursor-pointer">
            <input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#0E3B3A]" />
            <span>I would like to get offers and news from US-Bangla Airlines. I have read and understood the <a href="#" onClick={e => e.preventDefault()} className="underline">privacy notice</a>.</span>
          </label>
          <button type="submit" className="mt-6 h-11 px-8 rounded-full bg-ss-red text-white shadow-[0_6px_16px_-4px_rgba(227,27,35,0.45)] hover:bg-ss-red-hover text-[14px] font-semibold">Subscribe</button>
        </form>
      </div>
    </section>
  );
}

/** A made-up QR pattern so the app panel looks right without linking anywhere. */
function QR() {
  const cells = Array.from({ length: 21 * 21 }, (_, i) => { const x = i % 21, y = Math.floor(i / 21); const finder = (a: number, b: number) => x >= a && x < a + 7 && y >= b && y < b + 7; const f = finder(0, 0) || finder(14, 0) || finder(0, 14);
    if (f) { const lx = x % 7 === x ? x : x - 14, ly = y % 7 === y ? y : y - 14; const ring = Math.max(Math.abs(lx - 3), Math.abs(ly - 3)); return ring !== 2; }
    return ((x * 7 + y * 13 + x * y) % 5) < 2; });
  return <svg viewBox="0 0 21 21" className="h-24 w-24 bg-white p-1.5 rounded" shapeRendering="crispEdges">{cells.map((on, i) => on && <rect key={i} x={i % 21} y={Math.floor(i / 21)} width="1" height="1" fill="#0E3B3A" />)}</svg>;
}

function StoreBadge({ store }: { store: "google" | "apple" }) {
  return (
    <button type="button" onClick={() => toast("The US-Bangla app", { description: `Opens the ${store === "google" ? "Google Play" : "App Store"} page in the live site.` })}
      className="h-11 px-3 rounded-md bg-black text-white flex items-center gap-2 border border-white/30">
      {store === "google" ? <svg viewBox="0 0 24 24" className="h-6 w-6"><path d="M4 3l10 9-10 9z" fill="#34A853" /><path d="M4 3l13 7-3 2z" fill="#4285F4" /><path d="M4 21l13-7-3-2z" fill="#EA4335" /><path d="M17 10l3 2-3 2-3-2z" fill="#FBBC04" /></svg>
        : <svg viewBox="0 0 24 24" className="h-6 w-6" fill="white"><path d="M16.4 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.2-2.8.8-3.5.8s-1.8-.8-3-.8c-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.6 1.3-2.6s-2.5-1-2.5-3.7zM14.1 5.8c.6-.8 1.1-1.8 1-2.8-.9 0-2 .6-2.7 1.4-.6.7-1.1 1.7-1 2.7 1 .1 2-.5 2.7-1.3z" /></svg>}
      <span className="text-left leading-none"><span className="block text-[9px]">{store === "google" ? "GET IT ON" : "Download on the"}</span><span className="block text-[15px] font-semibold">{store === "google" ? "Google Play" : "App Store"}</span></span>
    </button>
  );
}

export function AppPromo() {
  return (
    <section className="mt-6 bg-[#F3F6F5] border-y border-ss-line overflow-hidden">
      <div className={`${wrap} grid md:grid-cols-[1fr_420px] items-center gap-10 py-12 md:py-0 md:h-[300px]`}>
        <div className="flex flex-wrap items-center gap-10">
          <div className="max-w-[360px]">
            <p className="text-[34px] font-light text-ss-navy">The US-Bangla App</p>
            <p className="mt-3 text-[15px] leading-6 text-ss-navy/80">With the US-Bangla app, booking, check-in and your SkyStar card are all in your pocket.</p>
            <div className="mt-6 flex gap-3"><StoreBadge store="google" /><StoreBadge store="apple" /></div>
          </div>
          <QR />
        </div>
        <div className="relative h-[300px] hidden md:block">
          <img src={appImg} alt="" className="absolute right-0 top-0 h-full w-[380px] object-cover [clip-path:polygon(18%_0,100%_0,100%_100%,0_100%)]" />
        </div>
      </div>
    </section>
  );
}

type Msg = { me?: boolean; text: string; at: string };
const REPLIES: [RegExp, string][] = [
  [/status|on time|delay/i, "Please enter your flight number (for example BS 325) and I'll check its status for today."],
  [/bs\s?\d{3}/i, "BS 325, Dhaka 08:45 → Singapore 15:10, is on time today. Gate 6 opens at 07:45. (Sample data)"],
  [/bag/i, "Economy Light includes 20 kg checked baggage, Essential 30 kg and Flex 35 kg. You can add more in 5 kg steps under Add-ons."],
  [/book|manage|change|cancel/i, "You can change or cancel a booking under Manage. Have your 6-letter booking reference and last name ready."],
  [/where|go|winter|suggest|holiday/i, "For December I'd suggest Cox's Bazar for the beach, Malé for island resorts, or Singapore for city lights. Choose a card under 'View offers' to see dates and fares."],
  [/miles|skystar/i, "You earn SkyStar Miles on every US-Bangla flight. Log in to see your balance, or use Cash + Miles at payment to save on your fare."],
  [/feedback/i, "Thank you, we'd love to hear from you. Type your feedback and our team will read it."],
];

/** "Got a question? Chat now" bubble and the chat window it opens. */
export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [hint, setHint] = useState(true);
  const [text, setText] = useState("");
  const now = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const [msgs, setMsgs] = useState<Msg[]>([{ text: "Hello! I'm the US-Bangla virtual assistant. How may I help you?\nYou can type your question or choose an option below.", at: now() }]);
  const box = useRef<HTMLDivElement>(null);
  const send = (t: string) => {
    if (!t.trim()) return;
    const reply = REPLIES.find(([r]) => r.test(t))?.[1] ?? "Thanks for your message. I can help with flight status, baggage, bookings and SkyStar Miles. Type 'menu' to see the options again.";
    setMsgs(m => [...m, { me: true, text: t, at: now() }]);
    setTimeout(() => setMsgs(m => [...m, { text: reply, at: now() }]), 500);
    setText("");
  };
  useEffect(() => {
    const h = (e: Event) => { setOpen(true); setHint(false); const q = (e as CustomEvent<string | undefined>).detail; if (q) setTimeout(() => send(q), 200); };
    window.addEventListener("ss-chat", h);
    return () => window.removeEventListener("ss-chat", h);
  }, []);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" }); }, [msgs, open]);

  return (
    <>
      <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("ss-chat", { detail: "I'd like to give feedback" }))}
        className="fixed right-0 top-1/2 z-40 -translate-y-1/2 bg-white border border-ss-line border-r-0 rounded-l-md px-1.5 py-3 text-[12px] text-ss-navy shadow [writing-mode:vertical-rl] rotate-180 hidden md:block">Feedback</button>
      {!open && (
        <button type="button" onClick={() => { setOpen(true); setHint(false); }} className="fixed right-6 bottom-6 z-40 flex items-center gap-3 rounded-xl border border-ss-line bg-white pl-3 pr-5 py-3 shadow-[0_8px_24px_rgba(14,59,58,0.2)] text-left">
          <span className="h-9 w-9 rounded-full bg-ss-tint grid place-items-center"><MessageSquareText className="h-5 w-5 text-ss-navy" /></span>
          <span><span className="block text-[13px] font-semibold text-ss-navy">Got a question?</span><span className="block text-[12px] text-ss-navy">Chat now</span></span>
          {hint && <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-[#D92D20]" />}
        </button>
      )}
      {open && (
        <div className="fixed right-6 bottom-6 z-50 w-[340px] h-[520px] rounded-xl bg-white shadow-[0_16px_48px_rgba(14,59,58,0.3)] flex flex-col overflow-hidden font-brand">
          <div className="h-14 bg-ss-navy text-white flex items-center gap-3 px-4">
            <Plane className="h-5 w-5 -rotate-45" /><span className="text-[14px] font-medium">Let's Chat</span>
            <button type="button" aria-label="Minimise chat" onClick={() => setOpen(false)} className="ml-auto"><Minus className="h-5 w-5" /></button>
            <button type="button" aria-label="Close chat" onClick={() => setOpen(false)}><X className="h-5 w-5" /></button>
          </div>
          <div ref={box} className="flex-1 overflow-y-auto bg-[#F6F8F8] px-3 py-4 space-y-3">
            {msgs.map((m, i) => (
              <div key={i} className={`flex ${m.me ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[80%] rounded-lg px-3 py-2 text-[13px] leading-5 whitespace-pre-line ${m.me ? "bg-ss-navy text-white" : "bg-white text-ss-navy border border-ss-line"}`}>
                  {m.text}<span className={`block mt-1 text-[10px] ${m.me ? "text-white/60" : "text-ss-muted"}`}>{m.at}</span>
                </div>
              </div>
            ))}
            <div className="flex flex-wrap gap-2 pt-1">
              {["Flight status", "Baggage", "Manage booking", "SkyStar Miles"].map(o => <button key={o} type="button" onClick={() => send(o)} className="rounded-full border border-ss-navy bg-white px-3 py-1 text-[12px] text-ss-navy hover:bg-ss-tint">{o}</button>)}
            </div>
          </div>
          <form onSubmit={e => { e.preventDefault(); send(text); }} className="flex items-center gap-2 border-t border-ss-line px-3 h-14">
            <input value={text} onChange={e => setText(e.target.value)} placeholder="Type a message..." className="flex-1 text-[13px] outline-none" />
            <button type="submit" aria-label="Send" className="h-9 w-9 rounded-full bg-ss-red text-white grid place-items-center hover:bg-ss-red-hover"><Send className="h-4 w-4" /></button>
          </form>
        </div>
      )}
    </>
  );
}
