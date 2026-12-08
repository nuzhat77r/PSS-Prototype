import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Mail, MapPin } from "lucide-react";
import { SectionHead, wrap } from "./Container";
import hotels from "@/assets/earn-hotels.jpg";
import trek from "@/assets/benefit-travel.jpg";
import bangkok from "@/assets/dest-bangkok.jpg";
import laptop from "@/assets/hero-claim-miles.jpg";

const PACKAGES = [
  { place: "Cox's Bazar, Bangladesh", title: "Beach holidays by the bay", price: "BDT 18,900", image: hotels },
  { place: "Kathmandu, Nepal", title: "Trekking in the Himalayas", price: "BDT 42,500", image: trek },
  { place: "Bangkok, Thailand", title: "City breaks, up to 20% off", price: "BDT 36,800", image: bangkok },
];

/** Holiday package cards (tinted section), then the "never miss an offer" sign-up card. */
export default function PackagesAndOffers() {
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [agree, setAgree] = useState(false);
  const [done, setDone] = useState(false);
  const input = "h-[52px] flex-1 min-w-[180px] rounded-xl bg-white flex items-center gap-2.5 px-4 text-ss-muted focus-within:ring-2 focus-within:ring-ss-sky";
  return (
    <>
      <section className="bg-ss-tint py-24 font-brand">
        <div className={wrap}>
          <div className="flex flex-wrap items-end justify-between gap-6 mb-10">
            <SectionHead over="US-BANGLA HOLIDAYS" title="Looking for a travel package?" sub="Book your flight and hotel together to save more, and earn SkyStar Miles on both." />
            <Link to="/book-flights" className="flex items-center gap-2 text-[14px] font-medium text-ss-navy hover:text-ss-navy/70">See all packages <ArrowRight className="h-4 w-4" strokeWidth={1.5} /></Link>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {PACKAGES.map(p => (
              <Link key={p.title} to="/book-flights" className="group bg-white rounded-2xl overflow-hidden shadow-[0_8px_24px_rgba(14,59,58,0.06)] hover:shadow-[0_14px_36px_rgba(14,59,58,0.12)] transition-shadow">
                <div className="h-[240px] overflow-hidden"><img src={p.image} alt="" className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-[900ms]" /></div>
                <div className="p-6">
                  <p className="flex items-center gap-1.5 text-[12px] font-medium text-ss-muted"><MapPin className="h-3.5 w-3.5" strokeWidth={1.5} /> {p.place}</p>
                  <p className="mt-2 text-[22px] leading-[30px] text-ss-navy">{p.title}</p>
                  <p className="mt-2 flex items-baseline gap-2 text-[14px] text-ss-muted">From <span className="text-[20px] font-medium text-ss-navy">{p.price}</span> per person · 3 nights</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white py-24 font-brand">
        <div className={wrap}>
          <div className="grid md:grid-cols-[1fr_440px] rounded-3xl overflow-hidden bg-ss-navy text-white">
            <div className="p-8 md:p-16">
              <p className="text-[12px] font-medium tracking-[0.16em] text-white/60">STAY IN THE LOOP</p>
              <p className="mt-4 text-[30px] md:text-[36px] leading-[1.22] font-light">Never miss an offer</p>
              <p className="mt-4 max-w-[520px] text-[16px] leading-6 text-white/80">Be the first to hear about fare sales, new routes and SkyStar bonus offers.</p>
              {done ? (
                <p className="mt-6 rounded-xl bg-white/10 px-5 py-4 text-[14px]">Thank you. We'll send our offers to {email}.</p>
              ) : (
                <form className="mt-6" onSubmit={e => { e.preventDefault(); if (email && agree) setDone(true); }}>
                  <div className="flex flex-wrap gap-3">
                    <label className={input}><Mail className="h-[18px] w-[18px] shrink-0" strokeWidth={1.5} />
                      <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="Email address" className="w-full bg-transparent text-[14px] text-ss-navy outline-none placeholder:text-ss-muted" /></label>
                    <label className={input}><MapPin className="h-[18px] w-[18px] shrink-0" strokeWidth={1.5} />
                      <input value={city} onChange={e => setCity(e.target.value)} placeholder="City of departure" className="w-full bg-transparent text-[14px] text-ss-navy outline-none placeholder:text-ss-muted" /></label>
                    <button type="submit" disabled={!email || !agree} className="h-[52px] px-8 rounded-full bg-ss-navy text-[14px] font-medium hover:bg-ss-sky transition-colors disabled:opacity-60 disabled:hover:bg-ss-navy">Subscribe</button>
                  </div>
                  <label className="mt-4 flex items-start gap-2.5 text-[12px] leading-4 text-white/70 cursor-pointer">
                    <input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} className="mt-px w-4 h-4 shrink-0 accent-[#6CC3AE]" />
                    I agree to receive offers from US-Bangla Airlines and can unsubscribe at any time.
                  </label>
                </form>
              )}
            </div>
            <img src={laptop} alt="" className="hidden md:block w-full h-full object-cover" />
          </div>
        </div>
      </section>
    </>
  );
}
