import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ExternalLink, Facebook, Instagram, Linkedin, Twitter, Youtube } from "lucide-react";
import { Logo } from "./LandingHeader";

type L = [label: string, to: string, external?: boolean];
const ROW1: { title: string; links: L[] }[] = [
  { title: "About us", links: [["About us", "/"], ["Careers", "/", true], ["Media centre", "/", true], ["Our planet", "/"], ["Our people", "/"], ["Our communities", "/"]] },
  { title: "Help", links: [["Help and contact", "/"], ["Travel updates", "/"], ["Special assistance", "/"], ["Frequently asked questions", "/"]] },
  { title: "Book", links: [["Book flights", "/"], ["Travel services", "/"], ["Transportation", "/"], ["Planning your trip", "/"]] },
  { title: "Manage", links: [["Check-in", "/bookings"], ["Manage your booking", "/bookings"], ["Chauffeur drive", "/"], ["Flight status", "/"], ["Flight schedule", "/"], ["Calculate baggage allowance", "/"]] },
];
const ROW2: { title: string; links: L[] }[] = [
  { title: "Before you fly", links: [["Baggage", "/"], ["Visa and passport information", "/"], ["Health", "/"], ["Travel information", "/"], ["Dhaka airport", "/"], ["To and from the airport", "/"], ["Rules and notices", "/"]] },
  { title: "Where we fly", links: [["Route map", "/"], ["Bangladesh", "/"], ["South Asia", "/"], ["Middle East", "/"], ["South East Asia", "/"], ["China", "/"], ["Flights to all countries", "/"]] },
  { title: "Experience", links: [["Cabin features", "/"], ["What's on your flight", "/"], ["Inflight entertainment", "/"], ["Dining", "/"], ["Our lounges", "/"], ["Dhaka stopover", "/"]] },
  { title: "Loyalty", links: [["Log in to SkyStar", "/login"], ["Join SkyStar", "/join"], ["Our partners", "/skystar-benefits"], ["Tier benefits", "/tier-benefits"], ["Family programme", "/family-programme"], ["SkyStar programme rules", "/about-privilege-club"]] },
];

function Cols({ cols }: { cols: typeof ROW1 }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-8 py-8 border-b border-ss-line">
      {cols.map(c => (
        <div key={c.title}>
          <p className="text-[16px] font-semibold text-ss-navy">{c.title}</p>
          <ul className="mt-3 space-y-1.5">
            {c.links.map(([l, to, ext]) => <li key={l}><Link to={to} className="inline-flex items-center gap-1.5 text-[13px] text-ss-muted hover:text-ss-navy/70">{l}{ext && <ExternalLink className="h-3 w-3" />}</Link></li>)}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Mega footer from the mockup: two rows of link columns, then subscribe, app and social, then the legal line. */
export default function LandingFooter() {
  const [email, setEmail] = useState("");
  return (
    <footer className="bg-[#F3F6F5] border-t border-ss-line text-ss-navy font-brand">
      <div className="max-w-[1248px] mx-auto px-6 pt-6 pb-8">
        <Cols cols={ROW1} />
        <Cols cols={ROW2} />
        <div className="grid md:grid-cols-3 gap-10 py-8 border-b border-ss-line">
          <div>
            <p className="text-[16px] font-semibold">Subscribe to our special offers</p>
            <p className="mt-2 text-[13px] text-ss-muted">Save with our latest fares and offers.</p>
            <a href="#" onClick={e => e.preventDefault()} className="text-[13px] text-ss-muted underline">Unsubscribe or change your preferences</a>
            <form className="mt-4 flex gap-3" onSubmit={e => { e.preventDefault(); if (/^\S+@\S+\.\S+$/.test(email)) { toast.success("You're subscribed"); setEmail(""); } else toast.error("Please enter a valid email address."); }}>
              <input value={email} onChange={e => setEmail(e.target.value)} placeholder="Email address" aria-label="Email address" className="h-10 flex-1 min-w-0 rounded-sm bg-white border border-ss-line px-3 text-[14px] text-ss-navy outline-none" />
              <button type="submit" className="h-10 px-5 rounded-full bg-ss-red text-white text-[13px] font-semibold hover:bg-ss-red-hover">Subscribe</button>
            </form>
            <p className="mt-4 text-[12px] text-ss-muted">For details on how we use your information, please see our <a href="#" onClick={e => e.preventDefault()} className="underline">privacy policy</a>.</p>
          </div>
          <div>
            <p className="text-[16px] font-semibold">US-Bangla App</p>
            <p className="mt-2 text-[13px] text-ss-muted">Book and manage your flights on the go.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              {[["Download on the", "App Store"], ["GET IT ON", "Google Play"]].map(([a, b]) => (
                <button key={b} type="button" onClick={() => toast("The US-Bangla app", { description: `Opens the ${b} page in the live site.` })} className="h-10 px-3 rounded-md bg-black text-white text-left leading-none">
                  <span className="block text-[9px] text-white/80">{a}</span><span className="block text-[14px] font-semibold">{b}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[16px] font-semibold">Connect with us</p>
            <p className="mt-2 text-[13px] text-ss-muted">Share your US-Bangla experience.</p>
            <div className="mt-4 flex gap-2">
              {[Facebook, Twitter, Linkedin, Youtube, Instagram].map((Icon, i) => (
                <a key={i} href="#" onClick={e => e.preventDefault()} aria-label="Social link" className="h-10 w-10 rounded-sm bg-white border border-ss-line grid place-items-center text-ss-navy hover:bg-ss-navy/90 hover:text-white"><Icon className="h-4 w-4" /></a>
              ))}
            </div>
          </div>
        </div>
        <div className="pt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-[12px] text-ss-muted">
          <Logo className="h-[38px]" />
          <span>© 2026 US-Bangla Airlines. All rights reserved.</span>
          <span className="md:ml-auto flex gap-5"><a href="#" onClick={e => e.preventDefault()} className="hover:text-ss-navy/70">Privacy policy</a><a href="#" onClick={e => e.preventDefault()} className="hover:text-ss-navy/70">Terms and conditions</a><a href="#" onClick={e => e.preventDefault()} className="hover:text-ss-navy/70">Accessibility</a><a href="#" onClick={e => e.preventDefault()} className="hover:text-ss-navy/70">Cookie preferences</a></span>
        </div>
      </div>
    </footer>
  );
}
