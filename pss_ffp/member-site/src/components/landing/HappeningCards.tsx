import { useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { SectionHead, wrap } from "./Container";
import plane from "@/assets/earn-flights.jpg";
import cabin from "@/assets/highlight-experiences.jpg";
import male from "@/assets/dest-beach.jpg";
import card from "@/assets/highlight-card.jpg";
import lounge from "@/assets/benefit-lounge.jpg";

const cards = [
  { tag: "FLEXIBILITY", title: "Travel with added flexibility", cta: "Explore options", to: "/how-to-use", image: plane },
  { tag: "BUSINESS CLASS", title: "Business Class, made for you", cta: "Discover Business", to: "/tier-benefits", image: cabin },
  { tag: "NEW ROUTE", title: "Now flying daily to Malé", cta: "Book now", to: "/book-flights", image: male, state: { search: true, from: "Dhaka (DAC)", to: "Malé (MLE)", tripType: "return" } },
  { tag: "PARTNER OFFER", title: "Save up to 10% with Sonali Bank cards", cta: "See offer", to: "/rewards-vouchers", image: card },
  { tag: "LOUNGES", title: "Relax in our lounges before you fly", cta: "Lounge access", to: "/tier-benefits", image: lounge },
];

/** "Go where it's happening": promotion cards in a sideways-scrolling row. */
export default function HappeningCards() {
  const rail = useRef<HTMLDivElement>(null);
  const go = (d: number) => rail.current?.scrollBy({ left: (d * (rail.current.clientWidth + 24)) / 2, behavior: "smooth" });
  const arrow = "w-12 h-12 rounded-full bg-white border flex items-center justify-center transition-colors";
  return (
    <section className="bg-white py-24 font-brand">
      <div className={wrap}>
        <div className="flex items-end justify-between gap-6 mb-10">
          <SectionHead over="WHAT'S NEW" title="Go where it's happening" />
          <div className="hidden md:flex gap-3">
            <button type="button" aria-label="Previous" onClick={() => go(-1)} className={`${arrow} border-ss-line text-ss-muted hover:border-ss-navy hover:text-ss-navy/70`}><ChevronLeft className="h-5 w-5" strokeWidth={1.5} /></button>
            <button type="button" aria-label="Next" onClick={() => go(1)} className={`${arrow} border-ss-navy text-ss-navy hover:bg-ss-navy/90 hover:text-white`}><ChevronRight className="h-5 w-5" strokeWidth={1.5} /></button>
          </div>
        </div>
        <div ref={rail} className="flex gap-6 overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {cards.map(c => (
            <Link key={c.title} to={c.to} state={c.state}
              className="group snap-start shrink-0 w-[80%] sm:w-[calc(50%-12px)] lg:w-[calc(25%-18px)] h-[400px] bg-white rounded-2xl border border-ss-line overflow-hidden flex flex-col hover:shadow-[0_12px_32px_rgba(14,59,58,0.10)] transition-shadow">
              <div className="h-[184px] overflow-hidden shrink-0"><img src={c.image} alt="" className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-700" /></div>
              <div className="p-6 flex flex-col flex-1">
                <p className="text-[12px] font-medium tracking-[0.16em] text-ss-muted">{c.tag}</p>
                <p className="mt-2 text-[22px] leading-[30px] text-ss-navy">{c.title}</p>
                <span className="mt-auto flex items-center gap-2 text-[14px] font-medium text-ss-navy">{c.cta} <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" strokeWidth={1.5} /></span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
