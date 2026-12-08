import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronRight, ExternalLink, Globe, Menu, Search, User, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import lounge from "@/assets/benefit-lounge.jpg";
import beach from "@/assets/dest-beach.jpg";
import cabin from "@/assets/highlight-experiences.jpg";
import family from "@/assets/benefit-family.jpg";
import logo from "@/assets/usbangla-logo.png";

type L = [label: string, to: string, external?: boolean];
type MenuDef = { key: string; label: string; subs: string[]; title: string; cols: { head: L; items: L[] }[]; promo?: { img: string; title: string; cta: string; to: string } };

/** Mega menus, one per top item, laid out like the mockup: sub-tabs, a title with a close button, then four link columns. */
const MENUS: MenuDef[] = [
  { key: "book", label: "BOOK", subs: ["Book", "About booking online"], title: "Book flights", cols: [
    { head: ["Search for a flight", "/"], items: [["Flight schedules", "/"], ["Featured fares", "/"], ["Special offers", "/"], ["Best fare finder", "/"]] },
    { head: ["Planning your trip", "/"], items: [["Book a hotel", "/", true], ["Tours and activities", "/", true]] },
    { head: ["Travel services", "/"], items: [["Meet & Greet", "/", true], ["Dhaka stopover", "/"]] },
    { head: ["Transportation", "/"], items: [["Airport transfer", "/"], ["Book a car", "/", true], ["Airline partners", "/"]] },
  ], promo: { img: beach, title: "Holiday packages", cta: "Explore packages", to: "/" } },
  { key: "manage", label: "MANAGE", subs: ["Manage", "Before you fly", "Baggage", "Visa and passport"], title: "Manage your booking", cols: [
    { head: ["Retrieve your booking", "/bookings"], items: [["Cancel your booking", "/bookings"], ["Choose your seat", "/bookings"], ["Add extra baggage", "/bookings"]] },
    { head: ["Change your booking", "/bookings"], items: [["Change your flight", "/bookings"], ["Upgrade your flight", "/bookings"], ["Book accessible travel", "/bookings"]] },
    { head: ["Check in online", "/bookings"], items: [["Check-in options", "/bookings"], ["Boarding pass", "/bookings"]] },
    { head: ["Flight status", "/"], items: [["Arrivals", "/"], ["Departures", "/"]] },
  ] },
  { key: "experience", label: "EXPERIENCE", subs: ["Experience", "Cabins", "Dining"], title: "Fly with us", cols: [
    { head: ["Before you fly", "/"], items: [["Baggage allowance", "/"], ["Upgrade your journey", "/"], ["Travelling with children", "/"], ["Special services", "/"]] },
    { head: ["At the airport", "/"], items: [["Dhaka airport guide", "/"], ["Lounges", "/"], ["Checking in", "/"]] },
    { head: ["On board", "/"], items: [["Business class", "/"], ["Economy class", "/"], ["Dining", "/"], ["In-flight entertainment", "/"]] },
  ], promo: { img: cabin, title: "Your preferred seat", cta: "Select seat", to: "/" } },
  { key: "where", label: "WHERE WE FLY", subs: ["Our destinations", "Route map", "Explore"], title: "Destinations", cols: [
    { head: ["Where we fly", "/"], items: [["Bangladesh", "/"], ["South Asia", "/"], ["Middle East", "/"], ["South East Asia", "/"], ["China", "/"]] },
    { head: ["Discover Dhaka", "/"], items: [["Dhaka stopover", "/"], ["Cox's Bazar", "/"]] },
    { head: ["Latest destinations", "/"], items: [["Malé", "/"], ["Guangzhou", "/"], ["Jeddah", "/"]] },
  ] },
  { key: "loyalty", label: "LOYALTY", subs: ["SkyStar", "Tiers and benefits"], title: "SkyStar", cols: [
    { head: ["Discover", "/about-privilege-club"], items: [["About SkyStar", "/about-privilege-club"], ["Member tiers & benefits", "/tier-benefits"], ["Family programme", "/family-programme"], ["SkyStar benefits", "/skystar-benefits"]] },
    { head: ["Collect", "/how-to-earn"], items: [["Earn Miles", "/how-to-earn"], ["Claim missing Miles", "/claim-miles"], ["Miles calculator", "/miles-calculator"], ["Transfer Miles", "/transfer-miles"]] },
    { head: ["Spend", "/how-to-use"], items: [["Spend your Miles", "/how-to-use"], ["Cash + Miles", "/cash-miles"], ["Rewards & vouchers", "/rewards-vouchers"], ["Award flights", "/book-flights"]] },
  ], promo: { img: lounge, title: "Exclusive benefits", cta: "Join SkyStar", to: "/join" } },
  { key: "help", label: "HELP", subs: ["Help", "Contact us"], title: "How can we help?", cols: [
    { head: ["Browse by topic", "/"], items: [["Manage your booking", "/bookings"], ["Baggage", "/"], ["Special assistance", "/"], ["Flight delayed or cancelled", "/"]] },
    { head: ["Loyalty programme", "/about-privilege-club"], items: [["Missing Miles", "/claim-miles"], ["Miles validity", "/miles-validity"]] },
    { head: ["Get in touch", "/"], items: [["Chat with us", "#chat"], ["Call 13605", "/"], ["Email us", "/"]] },
  ], promo: { img: family, title: "Travel advisories", cta: "Read updates", to: "/" } },
];

/** The US-Bangla Airlines logo, in its own colours. */
export function Logo({ className = "h-[46px]" }: { className?: string }) {
  return <Link to="/" className="shrink-0"><img src={logo} alt="US-Bangla Airlines" className={`${className} w-auto`} /></Link>;
}

/** Solid header from the mockup: logo, six upper-case menus that open mega panels, then currency, search and log-in. */
export default function LandingHeader() {
  const { isLoggedIn, user } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const [currency, setCurrency] = useState("BDT");
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const out = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null); };
    document.addEventListener("mousedown", out);
    return () => document.removeEventListener("mousedown", out);
  }, []);
  const menu = MENUS.find(m => m.key === open);
  const go = (to: string) => { setOpen(null); if (to === "#chat") window.dispatchEvent(new CustomEvent("ss-chat")); else nav(to); };

  return (
    <header ref={ref} className="relative z-40 bg-white text-ss-navy border-b border-ss-line font-brand">
      {/* Three columns: the logo on the left, the menus centred on the page, currency, search and log-in on the right. */}
      <div className="max-w-[1248px] mx-auto px-6 h-[72px] grid grid-cols-[1fr_auto_1fr] items-center gap-6">
        <div className="justify-self-start"><Logo className="h-[42px]" /></div>
        <nav className="hidden lg:flex items-stretch self-stretch text-[14px] leading-none font-semibold tracking-[0.02em]">
          {MENUS.map(m => (
            <button key={m.key} type="button" onClick={() => setOpen(o => (o === m.key ? null : m.key))} aria-expanded={open === m.key}
              className={`flex items-center px-3 xl:px-4 border-y-[3px] border-t-transparent whitespace-nowrap transition-colors ${open === m.key ? "border-b-ss-navy text-ss-navy" : "border-b-transparent hover:text-ss-navy/70"}`}>{m.label}</button>
          ))}
        </nav>
        <div className="col-start-3 justify-self-end hidden lg:flex items-center gap-5 text-[13px] leading-none font-semibold whitespace-nowrap">
          <label className="relative flex items-center gap-1.5 cursor-pointer hover:text-ss-navy/70">
            <Globe className="h-[18px] w-[18px]" strokeWidth={1.5} /> {currency}
            <select value={currency} onChange={e => setCurrency(e.target.value)} aria-label="Currency" className="absolute inset-0 opacity-0 cursor-pointer">
              {["BDT", "USD", "AED", "SGD"].map(c => <option key={c}>{c}</option>)}
            </select>
          </label>
          <button type="button" aria-label="Search the site" className="flex items-center hover:text-ss-navy/70"><Search className="h-[18px] w-[18px]" strokeWidth={1.5} /></button>
          <span className="h-6 w-px bg-ss-line" />
          {isLoggedIn
            ? <Link to="/dashboard" className="flex items-center gap-2 hover:text-ss-navy/70"><User className="h-[18px] w-[18px]" strokeWidth={1.5} /> {user?.name}</Link>
            : <Link to="/login" className="flex items-center gap-2 hover:text-ss-navy/70"><User className="h-[18px] w-[18px]" strokeWidth={1.5} /> Log in / Sign up</Link>}
        </div>
        <button type="button" className="lg:hidden col-start-3 justify-self-end" aria-label="Menu" onClick={() => setMobile(o => !o)}>{mobile ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}</button>
      </div>

      {menu && (
        <div className="absolute inset-x-0 top-full bg-white text-ss-navy shadow-[0_16px_32px_rgba(14,59,58,0.18)]">
          <div className="bg-[#F3F6F5] border-b border-ss-line">
            <div className="max-w-[1248px] mx-auto px-6 h-12 flex items-center gap-6 text-[14px]">
              {menu.subs.map((s, i) => <span key={s} className={i === 0 ? "text-ss-navy font-medium border-r border-ss-line pr-6 h-full flex items-center" : "text-ss-navy"}>{s}</span>)}
              <button type="button" onClick={() => { setOpen(null); document.getElementById("quick-book")?.scrollIntoView({ behavior: "smooth", block: "center" }); }}
                className="ml-auto h-9 px-5 rounded-full bg-ss-red text-white text-[13px] font-semibold hover:bg-ss-red-hover">Search flights</button>
            </div>
          </div>
          <div className="max-w-[1248px] mx-auto px-6 pt-6 pb-10">
            <div className="flex items-center border-b border-ss-line pb-4">
              <p className="text-[30px] font-light">{menu.title}<ChevronRight className="inline h-4 w-4 text-ss-muted ml-1" /></p>
              <button type="button" aria-label="Close menu" onClick={() => setOpen(null)} className="ml-auto"><X className="h-6 w-6" /></button>
            </div>
            <div className="mt-6 flex gap-8">
              <div className={`flex-1 grid gap-8 ${menu.cols.length === 4 ? "grid-cols-4" : "grid-cols-3"}`}>
                {menu.cols.map(c => (
                  <div key={c.head[0]}>
                    <button type="button" onClick={() => go(c.head[1])} className="flex items-center gap-1 text-[16px] font-semibold hover:text-ss-navy/70">{c.head[0]} <ChevronRight className="h-4 w-4 text-ss-muted" /></button>
                    <ul className="mt-4 space-y-3.5">
                      {c.items.map(([l, to, ext]) => (
                        <li key={l}><button type="button" onClick={() => go(to)} className="flex items-center gap-1.5 text-[15px] text-ss-navy/90 hover:text-ss-navy/70">{l}{ext && <ExternalLink className="h-3.5 w-3.5" />}<ChevronRight className="h-3.5 w-3.5 text-ss-muted" /></button></li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              {menu.promo && (
                <button type="button" onClick={() => go(menu.promo!.to)} className="relative w-[220px] h-[200px] shrink-0 rounded-lg overflow-hidden text-left text-white">
                  <img src={menu.promo.img} alt="" className="absolute inset-0 h-full w-full object-cover" />
                  <span className="absolute inset-0 bg-gradient-to-t from-ss-navy/85 to-transparent" />
                  <span className="absolute left-4 bottom-4"><span className="block text-[16px] font-medium">{menu.promo.title}</span><span className="block text-[13px] mt-1">{menu.promo.cta} ›</span></span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {mobile && (
        <nav className="lg:hidden bg-white px-6 py-3 space-y-1 border-t border-ss-line">
          {[...MENUS.map(m => ({ label: m.label, to: m.cols[0].head[1] })), { label: "LOG IN", to: "/login" }, { label: "SIGN UP", to: "/join" }].map(n =>
            <Link key={n.label} to={n.to} onClick={() => setMobile(false)} className="block px-2 py-2 rounded hover:bg-ss-tint text-[14px]">{n.label}</Link>)}
        </nav>
      )}
    </header>
  );
}
