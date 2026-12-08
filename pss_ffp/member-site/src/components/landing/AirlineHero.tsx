import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, Info, Plane, X } from "lucide-react";
import LandingHeader from "./LandingHeader";
import QuickBook from "./QuickBook";
import { wrap } from "./Container";
import { useAuth } from "@/contexts/AuthContext";
import heroImg from "@/assets/hero-buy-miles.jpg";

/** Notice bar, solid header, photo hero with the SkyStar card, and the booking box overlapping the hero's lower edge. */
export default function AirlineHero() {
  const { isLoggedIn } = useAuth();
  const [notice, setNotice] = useState(true);
  const [join, setJoin] = useState(true);
  return (
    <>
      {notice && (
        <div className="bg-white border-b border-ss-line">
          <div className={`${wrap} h-9 flex items-center justify-center gap-2 text-[13px] text-ss-navy relative`}>
            <Info className="h-4 w-4 text-[#C2410C] shrink-0" strokeWidth={1.75} />
            <span className="truncate"><b className="font-semibold text-[#C2410C]">Important:</b> Daily flights from Dhaka to Malé now on sale. Check travel documents before you fly.</span>
            <button type="button" aria-label="Close notice" onClick={() => setNotice(false)} className="absolute right-6 p-1 text-ss-muted hover:text-ss-navy"><X className="h-4 w-4" strokeWidth={1.5} /></button>
          </div>
        </div>
      )}
      <LandingHeader />

      <section className="relative">
        <div className="relative h-[440px] md:h-[500px] overflow-hidden bg-ss-navy">
          <img src={heroImg} alt="" className="absolute inset-0 h-full w-full object-cover object-[50%_40%]" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(14,59,58,0.72)_0%,rgba(14,59,58,0.3)_45%,rgba(14,59,58,0)_75%)]" />
          <div className={`relative ${wrap} pt-[88px] md:pt-[104px] text-white`}>
            <h1 className="font-brand text-[36px] md:text-[48px] leading-[1.22] font-light tracking-[-0.01em] max-w-[560px]">5 must-visit destinations for your winter holiday</h1>
            <button type="button" onClick={() => document.getElementById("offers")?.scrollIntoView({ behavior: "smooth" })}
              className="mt-8 h-14 px-10 rounded-full border-2 border-white text-[15px] font-semibold hover:bg-white hover:text-ss-navy transition-colors">Let's go</button>
          </div>
          {join && !isLoggedIn && (
            <div className="hidden md:block absolute right-[max(24px,calc((100vw-1200px)/2))] top-6 w-[250px] rounded-lg bg-white p-4 text-ss-navy shadow-[0_8px_24px_rgba(0,0,0,0.2)]">
              <button type="button" aria-label="Close" onClick={() => setJoin(false)} className="absolute right-2.5 top-2.5 text-ss-muted hover:text-ss-navy"><X className="h-4 w-4" /></button>
              <p className="flex items-center gap-2 text-[14px] font-semibold"><span className="h-8 w-8 rounded-full border border-ss-line grid place-items-center"><Plane className="h-4 w-4 text-ss-navy -rotate-45" /></span> Join SkyStar</p>
              <ul className="mt-3 space-y-1.5 text-[12px]">
                {["Earn Miles on every booking", "Enjoy award flights & upgrades", "Pay with Cash + Miles & save"].map(t => <li key={t} className="flex gap-2"><Check className="h-3.5 w-3.5 text-ss-navy mt-0.5 shrink-0" />{t}</li>)}
              </ul>
              <Link to="/join" className="mt-4 h-9 rounded-full border border-ss-navy text-ss-navy text-[13px] font-medium grid place-items-center hover:bg-ss-tint">Join now</Link>
            </div>
          )}
        </div>
        <div id="quick-book" className={`relative z-20 ${wrap} -mt-[64px]`}>
          <QuickBook />
        </div>
      </section>
    </>
  );
}
