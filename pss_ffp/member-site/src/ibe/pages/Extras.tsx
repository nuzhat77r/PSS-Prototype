import { Link, Navigate, useNavigate } from "react-router-dom";
import { Armchair, CircleAlert, Leaf, Luggage, Minus, Plane, Plus } from "lucide-react";
import sportsImg from "@/assets/benefit-travel.jpg";
import mealImg from "@/assets/meal-splash.jpg";
import wheelImg from "@/assets/benefit-priority.jpg";
import IbeLayout, { StepNav, btnOutline } from "../IbeLayout";
import { useBooking, legsOf, seatedPax, totals } from "../BookingContext";
import { BAG_STEP, allMeals, money } from "../data";

const panel = "bg-white rounded-md shadow-[0_2px_10px_rgba(14,59,58,0.12)] p-6";
const H = ({ icon: Icon, children }: { icon: typeof Plane; children: React.ReactNode }) => (
  <h2 className="font-brand flex items-center gap-3 text-[16px] font-normal"><span className="h-7 w-7 rounded-full border border-ss-navy grid place-items-center"><Icon className="h-4 w-4" strokeWidth={1.5} /></span>{children}</h2>
);

export default function Extras() {
  const { s, set } = useBooking();
  const nav = useNavigate();
  if (!s.out || !s.pax.length) return <Navigate to="/flights/passengers" replace />;
  const legs = legsOf(s);
  const people = seatedPax(s);
  const ex = s.extras;
  const t = totals(s);
  const bagFor = (kg: number) => s.prices?.bags.find(b => b.kg === kg)?.price ?? 0;
  const sportsPrice = s.prices?.sports ?? 0;
  const setBag = (k: string, kg: number) => set({ extras: { ...ex, bags: { ...ex.bags, [k]: Math.max(0, Math.min(30, kg)) } } });
  const seatCount = Object.values(s.seats).reduce((n, l) => n + Object.keys(l).length, 0);
  const mealCount = Object.values(ex.meals).filter(m => m.order === "now" && (m.first || m.second)).length;

  return (
    <IbeLayout step={3}>
      <div className="max-w-[880px] mx-auto px-6 pt-8 space-y-6">
        <div className={panel}>
          <H icon={Armchair}>Select seats</H>
          <p className="mt-4 text-[13px] text-ss-muted">{seatCount ? `${seatCount} seat${seatCount > 1 ? "s" : ""} selected · ${t.seats ? money(t.seats) : "Free of charge"}` : "Select your seats now and save time at the airport"}</p>
          {seatCount > 0 && <p className="mt-1 text-[13px]">{legs.map(l => `${l.p.flight.from}-${l.p.flight.to}: ${Object.values(s.seats[l.key] ?? {}).map(x => x.id).join(", ") || "—"}`).join("   ·   ")}</p>}
          <Link to="/flights/seats" className={`${btnOutline} mt-4 border-ss-line text-ss-navy`}>{seatCount ? "Change seats" : "Select seats"}</Link>
        </div>

        <div className={panel}>
          <H icon={Luggage}>Extra baggage</H>
          <p className="mt-4 text-[13px] text-ss-muted">Save up to 20% on extra baggage when you buy it now instead of at the airport.</p>
          <p className="mt-2 text-[12px] text-ss-muted flex items-center gap-1.5"><CircleAlert className="h-4 w-4 text-[#D92D20]" /> Note: extra baggage can be added in steps of {BAG_STEP} kg, up to 30 kg per passenger per flight.</p>
          {legs.map(l => (
            <div key={l.key} className="mt-5">
              <div className="flex items-center gap-3">
                <span className="text-[18px] font-medium">{l.p.flight.from}</span>
                <span className="flex-1 h-px bg-ss-line relative"><Plane className="absolute left-0 -top-[7px] h-3.5 w-3.5 rotate-45 text-ss-navy" /></span>
                <span className="text-[18px] font-medium">{l.p.flight.to}</span>
              </div>
              <p className="text-right text-[12px] text-ss-muted">{s.prices ? <>From {money(bagFor(BAG_STEP))} / {BAG_STEP} kg</> : "Loading prices…"}</p>
              <div className="mt-2 grid sm:grid-cols-2 gap-4">
                {people.map(({ p, i }) => {
                  const k = `${l.key}-${i}`, kg = ex.bags[k] ?? 0;
                  return (
                    <div key={k}>
                      <p className="text-[13px] text-ss-muted mb-1.5">{p.first} {p.last}</p>
                      <div className="flex items-center w-[170px] h-11 rounded-full border border-ss-line">
                        <button type="button" aria-label="Less" disabled={!kg} onClick={() => setBag(k, kg - BAG_STEP)} className="w-12 grid place-items-center text-ss-navy disabled:text-ss-line"><Minus className="h-4 w-4" /></button>
                        <span className="flex-1 text-center text-[18px]">{kg}<span className="text-[12px] text-ss-muted"> kg</span></span>
                        <button type="button" aria-label="More" disabled={kg >= 30} onClick={() => setBag(k, kg + BAG_STEP)} className="w-12 grid place-items-center text-ss-navy disabled:text-ss-line"><Plus className="h-4 w-4" /></button>
                      </div>
                      {kg > 0 && <p className="mt-1 text-[12px] text-ss-muted">{money(bagFor(kg))}</p>}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className={panel}>
          <H icon={Leaf}>Address your carbon footprint</H>
          <p className="mt-4 text-[13px] text-ss-muted">Contribute to a portfolio of verified climate projects in Bangladesh that reduce or remove carbon emissions. Your contribution supports reductions equal to your estimated footprint. <span className="text-ss-navy">Learn more.</span></p>
          <p className="mt-4 text-[13px]">Estimated CO2e emissions for this itinerary: <b className="font-semibold">{t.co2} t</b></p>
          <p className="text-[13px]">Contribution for all passengers: <b className="font-semibold">{money(t.carbonCost)}</b></p>
          <label className="mt-4 flex items-center gap-2 text-[13px] cursor-pointer"><input type="checkbox" checked={ex.carbon} onChange={e => set({ extras: { ...ex, carbon: e.target.checked } })} className="h-4 w-4 accent-[#0E3B3A]" /> Yes, address my emissions for {money(t.carbonCost)}</label>
          <p className="mt-4 text-[12px] text-ss-muted">By purchasing, you agree to the programme's <span className="text-ss-navy">terms and conditions</span>. Contributions are non-refundable.</p>
        </div>

        <div className="space-y-3">
          {[
            { img: sportsImg, title: "SPORTS EQUIPMENT", text: "Fly hassle-free with your golf clubs, bicycle or diving gear. Items over 158 cm or 32 kg must travel as cargo.", price: ex.sports ? `${ex.sports} item${ex.sports > 1 ? "s" : ""} · ${money(ex.sports * sportsPrice)}` : `From ${money(sportsPrice)}`,
              action: <div className="flex items-center gap-2"><button type="button" disabled={!ex.sports} onClick={() => set({ extras: { ...ex, sports: ex.sports - 1 } })} className="h-8 w-8 border border-ss-line rounded disabled:opacity-40"><Minus className="h-3.5 w-3.5 mx-auto" /></button><button type="button" onClick={() => set({ extras: { ...ex, sports: ex.sports + 1 } })} className={btnOutline}>Book Service</button></div> },
            { img: mealImg, title: "MEALS", text: "Choose your in-flight meal before you fly, including Bangladeshi, Asian and Western dishes and menus available only on pre-order.", price: mealCount ? `${mealCount} meal choice${mealCount > 1 ? "s" : ""} saved` : "Complimentary",
              action: <button type="button" onClick={() => nav("/flights/meals")} className={btnOutline}>{mealCount ? "Change Meal" : "Choose Meal"}</button> },
            { img: wheelImg, title: "WHEELCHAIR ASSISTANCE", text: "Our team can meet you at check-in and help you to your seat and on arrival. For other needs, such as oxygen or a stretcher, please contact our customer support.", price: ex.wheelchair.length ? `Requested for ${ex.wheelchair.map(i => s.pax[i]?.first).join(", ")}` : "Complimentary",
              action: <select value="" onChange={e => { const i = +e.target.value; set({ extras: { ...ex, wheelchair: ex.wheelchair.includes(i) ? ex.wheelchair.filter(x => x !== i) : [...ex.wheelchair, i] } }); }} className="h-9 rounded-full border border-ss-navy/25 text-ss-navy text-[13px] font-medium px-4 bg-white hover:border-ss-navy/60">
                <option value="" disabled>Request Service</option>{people.map(({ p, i }) => <option key={i} value={i}>{ex.wheelchair.includes(i) ? "✓ " : ""}{p.first} {p.last}</option>)}
              </select> },
          ].map(x => (
            <div key={x.title} className="bg-white grid sm:grid-cols-[180px_1fr] shadow-[0_1px_4px_rgba(14,59,58,0.08)]">
              <img src={x.img} alt="" className="h-full min-h-[130px] w-full object-cover" />
              <div className="p-4 flex flex-col">
                <p className="text-[12px] font-bold tracking-[0.04em]">{x.title}</p>
                <p className="mt-1 text-[12px] text-ss-muted">{x.text}</p>
                <p className="mt-1 text-[12px] text-ss-navy font-medium">{x.price}</p>
                <div className="mt-auto pt-3 border-t border-ss-line flex justify-end">{x.action}</div>
              </div>
            </div>
          ))}
        </div>

        <StepNav back={() => nav("/flights/seats")} next={() => nav("/flights/payment")} />
        {mealCount > 0 && <p className="text-[12px] text-ss-muted">Meals: {Object.entries(ex.meals).filter(([, m]) => m.order === "now").map(([k, m]) => `${s.pax[+k.split("-")[1]]?.first} (${k.startsWith("out") ? "out" : "return"}): ${[m.first, m.second].map(x => allMeals.find(y => y.key === x)?.name).filter(Boolean).join(" + ")}`).join("; ")}</p>}
      </div>
    </IbeLayout>
  );
}
