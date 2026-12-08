import { useState } from "react";
import { Link } from "react-router-dom";
import { SectionHead, wrap } from "./Container";
import balloons from "@/assets/hero-transfer-miles.jpg";
import family from "@/assets/hero-family.jpg";
import cabin from "@/assets/highlight-experiences.jpg";

const TABS = [
  { tab: "Earn bonus miles", over: "LIMITED-TIME OFFER", title: "Enjoy up to 2,000 bonus SkyStar Miles",
    text: "Join with enrolment code SKYWINTER26 by 31 December 2026 and travel by 30 June 2027 to collect your bonus.",
    cta: "Join SkyStar", to: "/join", more: "/how-to-earn", image: balloons },
  { tab: "Family pooling", over: "FAMILY PROGRAMME", title: "Pool miles with your family",
    text: "Combine miles with up to eight family members and reach your reward flights together, sooner.",
    cta: "Create a family account", to: "/family-programme", more: "/family-programme", image: family },
  { tab: "Upgrade to Business", over: "SPEND MILES", title: "Upgrade to Business with miles",
    text: "Use your SkyStar Miles to move up to Business Class, with lounge access and extra baggage.",
    cta: "See upgrade options", to: "/how-to-use", more: "/tier-benefits", image: cabin },
];

/** SkyStar promotions: a segmented control above a rounded photo banner. */
export default function PromoTabs() {
  const [i, setI] = useState(0);
  const t = TABS[i];
  return (
    <section className="bg-white py-24 font-brand">
      <div className={`${wrap} flex flex-col items-center`}>
        <SectionHead over="SKYSTAR" title="Make every journey more rewarding" center />
        <div role="tablist" className="mt-8 p-1 rounded-full bg-ss-tint flex flex-wrap justify-center gap-1">
          {TABS.map((x, k) => (
            <button key={x.tab} type="button" role="tab" aria-selected={k === i} onClick={() => setI(k)}
              className={`h-11 px-6 rounded-full text-[14px] font-medium transition-all ${k === i ? "bg-white text-ss-navy shadow-[0_2px_8px_rgba(14,59,58,0.08)]" : "text-ss-muted hover:text-ss-navy"}`}>
              {x.tab}
            </button>
          ))}
        </div>
        <div className="mt-8 relative w-full h-[440px] md:h-[480px] rounded-3xl overflow-hidden">
          <img key={t.image} src={t.image} alt="" className="absolute inset-0 w-full h-full object-cover animate-fade-in" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(14,59,58,0.88)_0%,rgba(14,59,58,0.55)_45%,rgba(14,59,58,0)_75%)]" />
          <div key={i} className="relative h-full flex flex-col justify-center px-8 md:px-16 max-w-[560px] text-white animate-fade-in">
            <p className="text-[12px] font-medium tracking-[0.16em] text-white/75">{t.over}</p>
            <p className="mt-4 text-[30px] md:text-[36px] leading-[1.22] font-light">{t.title}</p>
            <p className="mt-4 max-w-[420px] text-[16px] leading-6 text-white/85">{t.text}</p>
            <div className="mt-6 flex flex-wrap gap-4">
              <Link to={t.to} className="h-12 px-8 rounded-full bg-white text-ss-navy text-[14px] font-medium flex items-center hover:bg-ss-tint transition-colors">{t.cta}</Link>
              <Link to={t.more} className="h-12 px-8 rounded-full border border-white text-white text-[14px] font-medium flex items-center hover:bg-white hover:text-ss-navy transition-colors">How it works</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
