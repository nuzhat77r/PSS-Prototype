import { Link, Navigate } from "react-router-dom";
import { Check, Download, Mail, Printer, Star } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import IbeLayout, { card, btnPrimary, btnGhost } from "../IbeLayout";
import { useBooking, totals, miles } from "../BookingContext";
import { allMeals, money } from "../data";
import { LegRow } from "./Summary";

export default function Confirmation() {
  const { s } = useBooking();
  const { isLoggedIn } = useAuth();
  if (!s.pnr || !s.out) return <Navigate to="/" replace />;
  const t = totals(s);
  const legs = [{ key: "out", p: s.out, label: "Departing", date: s.search.depart }, ...(s.back ? [{ key: "back", p: s.back, label: "Returning", date: s.search.ret }] : [])];
  return (
    <IbeLayout step={-1} panel="none">
      <section className="bg-[linear-gradient(135deg,#0F4C4A_0%,#14665F_55%,#1F8A7A_100%)] text-white">
        <div className="max-w-[1248px] mx-auto px-6 py-14 flex flex-wrap items-center gap-8">
          <span className="h-16 w-16 rounded-full bg-white/15 grid place-items-center"><Check className="h-8 w-8 text-[#A8E8D6]" strokeWidth={2.5} /></span>
          <div className="flex-1 min-w-[260px]">
            <p className="text-[12px] font-medium tracking-[0.16em] text-white/70">BOOKING CONFIRMED</p>
            <h1 className="font-brand mt-2 text-[32px] md:text-[40px] font-light leading-tight">Thank you, {s.pax[0]?.first}. You're all set.</h1>
            <p className="mt-2 text-[15px] text-white/80 flex items-center gap-2"><Mail className="h-4 w-4" /> Your e-ticket is on its way to {s.contact.email}</p>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/15 px-8 py-5 text-center">
            <p className="text-[12px] tracking-[0.16em] text-white/70">BOOKING REFERENCE</p>
            <p className="mt-1 text-[36px] font-medium tracking-[0.2em]">{s.pnr}</p>
          </div>
        </div>
      </section>

      <div className="max-w-[1248px] mx-auto px-6 pt-10 grid lg:grid-cols-[1fr_360px] gap-8 items-start">
        <div className="space-y-6">
          {legs.map(l => <div key={l.key}><p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-ss-navy">{l.label}</p><LegRow p={l.p} date={l.date} /></div>)}
          <div className={`${card} p-6`}>
            <p className="text-[20px] font-light">Passengers</p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-[14px]">
                <thead><tr className="text-left text-[12px] uppercase tracking-[0.08em] text-ss-muted"><th className="py-2 font-medium">Name</th>{legs.map(l => <th key={l.key} className="py-2 font-medium">Seat {l.p.flight.from}–{l.p.flight.to}</th>)}<th className="py-2 font-medium">Meals</th><th className="py-2 font-medium">SkyStar</th><th className="py-2 font-medium">E-ticket</th></tr></thead>
                <tbody>{s.pax.map((p, i) => (
                  <tr key={i} className="border-t border-ss-line">
                    <td className="py-3">{p.title} {p.first} {p.last}<span className="block text-[12px] text-ss-muted">{p.type}</span></td>
                    {legs.map(l => <td key={l.key} className="py-3">{s.seats[l.key]?.[i]?.id ?? (p.type === "Infant" ? "Lap" : "At check-in")}</td>)}
                    <td className="py-3">{p.type === "Infant" ? "—" : legs.map(l => { const m = s.extras.meals[`${l.key}-${i}`]; return m?.order === "now" ? [m.first, m.second].map(k => allMeals.find(x => x.key === k)?.name).filter(Boolean).join(" + ") : ""; }).filter(Boolean).join(" / ") || "Chef's choice on board"}</td>
                    <td className="py-3">{p.ffp || "—"}</td>
                    <td className="py-3 font-mono text-[13px]">{s.tickets[i] ?? "—"}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </div>
        </div>
        <aside className="space-y-4 lg:sticky lg:top-[100px]">
          <div className={`${card} p-6`}>
            <p className="text-[13px] text-ss-muted">Amount paid</p>
            {s.paidMiles && <p className="text-[28px] font-medium">{miles(s.paidMiles.miles)} <span className="text-ss-muted text-[18px]">+</span></p>}
            <p className="text-[28px] font-medium">{s.payMethod === "miles" ? `${t.milesNeeded.toLocaleString()} miles` : money(t.total - (({ bkash: 200, nagad: 200 } as Record<string, number>)[s.payMethod] ?? 0))}</p>
            {s.paidMiles
              ? <p className="mt-4 rounded-xl bg-ss-tint px-4 py-3 text-[14px] flex gap-2"><Star className="h-4 w-4 text-ss-navy shrink-0 mt-0.5" /><span>{miles(s.paidMiles.miles)} redeemed from your SkyStar account (reference {s.paidMiles.ref}). Your balance is now <b>{miles(s.paidMiles.balance)}</b>.</span></p>
              : <p className="mt-4 rounded-xl bg-ss-tint px-4 py-3 text-[14px] flex gap-2"><Star className="h-4 w-4 text-ss-navy shrink-0 mt-0.5" /> {t.milesEarned.toLocaleString()} SkyStar Miles will be added after you fly</p>}
            {s.enrolled && <p className="mt-3 rounded-xl border border-ss-line px-4 py-3 text-[14px]">Welcome to SkyStar! Your membership number is <b>{s.enrolled}</b>. It's on your booking, so these miles are yours.</p>}
            <div className="mt-5 grid gap-2">
              <button type="button" onClick={() => window.print()} className={btnGhost}><Printer className="h-4 w-4" /> Print itinerary</button>
              <button type="button" onClick={() => window.print()} className={btnGhost}><Download className="h-4 w-4" /> Download e-ticket</button>
              {isLoggedIn ? <Link to="/bookings" className={btnPrimary}>Go to My bookings</Link> : <Link to="/join" className={btnPrimary}>Join SkyStar and claim miles</Link>}
            </div>
          </div>
          <div className={`${card} p-6 text-[14px]`}>
            <p className="font-medium">What's next</p>
            <ul className="mt-3 space-y-2 text-ss-muted">
              <li>Online check-in opens 48 hours before departure.</li>
              <li>Arrive at the airport 3 hours before international flights.</li>
              <li>Change seats or add baggage any time from Manage booking.</li>
            </ul>
            <Link to="/" className="mt-4 inline-block font-medium text-ss-navy">Back to home</Link>
          </div>
        </aside>
      </div>
    </IbeLayout>
  );
}
