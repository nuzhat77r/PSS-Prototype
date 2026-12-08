import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Building2, ChevronDown, CircleHelp, CreditCard, Loader2, Smartphone, Star, Ticket } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import IbeLayout, { input, lbl } from "../IbeLayout";
import { toast } from "sonner";
import { useBooking, totals, tripBody, priceKey, offerOf, miles, priceText } from "../BookingContext";
import { MemberSignIn, refreshMember, useMember } from "../member";
import { api, ApiError } from "../api";
import { CURRENCIES, family } from "../data";

const METHODS = [
  { key: "card", name: "Credit / Debit Card", note: "Discount might apply", icon: CreditCard },
  { key: "bkash", name: "bKash", note: "BDT 200.00 Discount", icon: Smartphone },
  { key: "nagad", name: "Nagad", note: "BDT 200.00 Discount", icon: Smartphone },
  { key: "bank", name: "Internet Banking", note: "City Bank, BRAC Bank, EBL and more", icon: Building2 },
  { key: "miles", name: "SkyStar Miles", note: "Pay with miles, or miles plus cash", icon: Star },
  { key: "voucher", name: "Voucher", note: "Use a US-Bangla travel voucher", icon: Ticket },
];
const DISCOUNT: Record<string, number> = { bkash: 200, nagad: 200 };

export default function Payment() {
  const { s, set } = useBooking();
  const { isLoggedIn } = useAuth();
  const nav = useNavigate();
  const award = s.search.miles;
  const member = useMember()?.member;
  const [method, setMethod] = useState(!award && s.search.miles ? "miles" : "");
  const [cur, setCur] = useState(s.currency);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cardNo, setCardNo] = useState("");
  const [voucher, setVoucher] = useState("");
  const [showPrice, setShowPrice] = useState(false);
  if (!s.out || !s.pax.length) return <Navigate to="/flights/passengers" replace />;
  const t = totals(s);
  const c = CURRENCIES.find(x => x.code === cur)!;
  // Once booked, the booking's price is the one to pay (the server worked it out); before that, the live quote.
  const held = s.held && s.held.key === priceKey(s) ? s.held : null;
  const amount = (held ? held.total : t.total) - (DISCOUNT[method] ?? 0);
  const fmt = (n: number) => `${c.code} ${(n * c.rate).toLocaleString("en-US", { minimumFractionDigits: c.code === "BDT" ? 0 : 2, maximumFractionDigits: c.code === "BDT" ? 0 : 2 })}`;
  const short = award && member ? Math.max(0, t.miles - member.miles) : 0;
  const ready = (!award || (!!member && !short)) && agree && !!method && (method !== "card" || cardNo.replace(/\s/g, "").length >= 12) && (method !== "miles" || isLoggedIn) && (method !== "voucher" || voucher.trim().length >= 6);
  const pay = async () => {
    setBusy(true);
    try {
      // 1. Book: a real PNR in Sales, held for 30 minutes while the payment goes through.
      let booking = held;
      if (!booking) {
        const c = s.contact;
        const r = await api.book({ ...tripBody(s, true), contact: { email: c.email.trim(), code: c.code, phone: c.phone.replace(/[^0-9 -]/g, "").trim(), join: c.join } });
        booking = { pnr: r.pnr, key: priceKey(s), total: r.quote.total };
        set({ held: booking, quote: r.quote, quoteKey: priceKey(s) });
        if (r.quote.priceChanged) { toast.warning("The fare changed while you were booking", { description: "Please check the new total and pay again." }); setBusy(false); return; }
      }
      // 2. Pay and ticket. Card numbers go to the payment service only.
      const due = booking.total - (DISCOUNT[method] ?? 0);
      const done = await api.pay(booking.pnr, { lastName: s.pax[0].last.trim(), method, amount: due, cardNumber: method === "card" ? cardNo : undefined,
        voucher: method === "voucher" ? voucher : undefined, memberNumber: method === "miles" ? s.pax[0].ffp : undefined, displayCurrency: cur });
      set({ pnr: done.pnr, tickets: done.tickets, payMethod: method, currency: cur, held: null, enrolled: typeof done.enrolled === "string" ? done.enrolled : null,
        paidMiles: done.payment?.miles ? { miles: done.payment.miles, ref: done.payment.milesRef ?? "", balance: done.payment.milesBalance ?? 0 } : null });
      if (award) refreshMember();
      setCardNo("");
      nav("/flights/confirmation");
    } catch (e) {
      const err = e as ApiError;
      if (err.code === "PRICE_CHANGED" && s.held) {
        const now = Number(err.body?.amount ?? 0) + (DISCOUNT[method] ?? 0);
        set({ held: { ...s.held, total: now } });
        toast.warning(err.message);
      } else if (err.code === "FARE_GONE") { toast.error(err.message); set({ held: null }); nav("/flights/select"); }
      else if (err.code === "SEAT_TAKEN") { toast.error(err.message); set({ held: null }); nav("/flights/seats"); }
      else if (err.code === "FFP") { toast.error(err.message); nav("/flights/passengers"); }
      else if (err.code === "MILES" || err.code === "SIGN_IN") { toast.error(err.message); refreshMember(); }
      else toast.error(err.message || "The payment didn't go through. Please try again.");
    } finally { setBusy(false); }
  };

  return (
    <IbeLayout step={4}>
      <div className="max-w-[880px] mx-auto px-6 pt-10">
        <h1 className="font-brand text-[34px] font-semibold">Select your payment method</h1>

        <h2 className="font-brand mt-8 text-[22px] font-semibold">Change Currency</h2>
        <label className="relative mt-2 block max-w-[420px] border border-ss-line bg-white px-3 pt-1.5 pb-1">
          <span className="block text-[10px] text-ss-muted">Currency</span>
          <select value={cur} onChange={e => setCur(e.target.value)} className="appearance-none w-full bg-transparent text-[14px] outline-none h-6">{CURRENCIES.map(x => <option key={x.code} value={x.code}>{x.name}</option>)}</select>
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none" />
        </label>

        {award && (
          <>
            <h2 className="font-brand mt-8 text-[22px] font-semibold">Pay the fare with SkyStar Miles</h2>
            {!member
              ? <div className="mt-4"><MemberSignIn title="Sign in to SkyStar to use your miles" /></div>
              : <div className={`mt-4 bg-white border ${short ? "border-ss-red" : "border-ss-navy"}`}>
                  <div className="grid sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-ss-line">
                    <div className="px-5 py-4"><p className="text-[12px] text-ss-muted">Miles for the fare</p><p className="text-[22px] font-semibold">{miles(t.miles)}</p></div>
                    <div className="px-5 py-4"><p className="text-[12px] text-ss-muted">Your balance ({member.number})</p><p className="text-[22px] font-semibold">{miles(member.miles)}</p></div>
                    <div className="px-5 py-4"><p className="text-[12px] text-ss-muted">Balance after this booking</p><p className={`text-[22px] font-semibold ${short ? "text-ss-red" : ""}`}>{short ? `${miles(short)} short` : miles(member.miles - t.miles)}</p></div>
                  </div>
                  <p className="border-t border-ss-line px-5 py-3 text-[12px] text-ss-muted bg-[#F6F8F7]">
                    {short
                      ? <>You need {miles(short)} more for this trip. <button type="button" className="text-ss-navy font-semibold underline" onClick={() => set({ search: { ...s.search, miles: false }, quote: null, quoteKey: "", held: null })}>Pay the fare in cash instead</button></>
                      : <>The miles are taken from your SkyStar account when you pay. Reward fares don't earn miles. Taxes, fees and extras are paid below.</>}
                  </p>
                </div>}
          </>
        )}

        <h2 className="font-brand mt-8 text-[22px] font-semibold">{award ? "Pay taxes, fees and extras" : "Payment methods"}</h2>
        <div className="mt-4 space-y-4">
          {METHODS.filter(m => !award || m.key !== "miles").map(m => {
            const on = method === m.key;
            return (
              <div key={m.key} className={`bg-white border ${on ? "border-ss-navy" : "border-ss-line"}`}>
                <label className="flex items-center gap-3 px-4 py-4 cursor-pointer">
                  <input type="radio" name="pay" checked={on} onChange={() => setMethod(m.key)} className="h-5 w-5 accent-[#0E3B3A]" />
                  <span className="flex-1"><span className="block text-[14px] text-ss-muted">{m.name}</span><span className="block text-[11px] mt-0.5">{m.note}</span></span>
                  <span className="h-9 w-12 rounded bg-ss-tint grid place-items-center"><m.icon className="h-5 w-5 text-ss-navy" /></span>
                </label>
                {on && (
                  <div className="border-t border-ss-line px-4 py-4 bg-[#F6F8F7]">
                    {m.key === "card" && (
                      <div className="grid md:grid-cols-2 gap-3">
                        <div className="md:col-span-2"><span className={lbl}>Card number</span><input inputMode="numeric" className={input} value={cardNo} placeholder="0000 0000 0000 0000" onChange={e => setCardNo(e.target.value.replace(/\D/g, "").slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 "))} /></div>
                        <div className="md:col-span-2"><span className={lbl}>Name on card</span><input className={input} defaultValue={`${s.pax[0].first} ${s.pax[0].last}`.toUpperCase()} /></div>
                        <div><span className={lbl}>Expiry date</span><input className={input} placeholder="MM / YY" /></div>
                        <div><span className={lbl}>Security code</span><input className={input} placeholder="CVV" maxLength={4} /></div>
                        <p className="md:col-span-2 text-[11px] text-ss-muted">Test payments: no card is charged. Any 12 or more digits are approved; 4000 0000 0000 0002 is declined.</p>
                      </div>
                    )}
                    {(m.key === "bkash" || m.key === "nagad") && <p className="text-[13px]">You'll be taken to {m.name} to approve {fmt(amount)}. BDT 200 is taken off your total.</p>}
                    {m.key === "bank" && <div><span className={lbl}>Choose your bank</span><select className={input}>{["City Bank", "BRAC Bank", "Eastern Bank", "Dutch-Bangla Bank", "Standard Chartered"].map(b => <option key={b}>{b}</option>)}</select></div>}
                    {m.key === "miles" && (isLoggedIn
                      ? <p className="text-[13px]"><b className="text-ss-navy text-[18px] font-semibold">{t.milesNeeded.toLocaleString()} miles</b> will be taken from your SkyStar account. Taxes are included.</p>
                      : <p className="text-[13px]">Please <a href="#/login" className="text-ss-navy font-medium">log in to SkyStar</a> to pay with miles.</p>)}
                    {m.key === "voucher" && <div className="max-w-[320px]"><span className={lbl}>Voucher code</span><input className={input} value={voucher} onChange={e => setVoucher(e.target.value.toUpperCase())} placeholder="e.g. USB-123456" /></div>}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <h2 className="font-brand mt-10 text-[22px] font-semibold">Terms and conditions</h2>
        <label className="mt-3 flex items-start gap-3 text-[12px] text-ss-muted cursor-pointer">
          <input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#0E3B3A]" />
          <span>I have read and accepted the <span className="text-ss-navy">General Conditions of Carriage</span>, the <span className="text-ss-navy">fare conditions</span>, the <span className="text-ss-navy">seat reservation terms</span>, the <span className="text-ss-navy">additional baggage terms</span>, the information on <span className="text-ss-navy">dangerous and forbidden goods</span> and the <span className="text-ss-navy">privacy policy</span>.<br />The fare is only valid if all flights are flown in the booked order. Otherwise the fare will be recalculated on the actual routing.</span>
        </label>

        <div className="mt-8 text-right">
          {award && <p className="text-[17px]">Fare: <b className="text-[24px] font-semibold">{miles(t.miles)}</b> <span className="text-ss-muted">+</span></p>}
          <p className="text-[17px]">{award ? "Taxes, fees and extras" : "Total price"}: {c.code} <b className="text-[24px] font-semibold">{(amount * c.rate).toLocaleString("en-US", { minimumFractionDigits: c.code === "BDT" ? 0 : 2, maximumFractionDigits: c.code === "BDT" ? 0 : 2 })}</b></p>
          <p className="mt-1 text-[11px]">{s.search.trip === "return" ? "Round trip" : "One-way"} price for all passengers (incl. taxes, fees and surcharges). <button type="button" onClick={() => setShowPrice(v => !v)} className="text-ss-navy">Show price details ▸</button></p>
          {showPrice && (
            <div className="mt-2 ml-auto max-w-[340px] text-[12px] space-y-1 text-left bg-white border border-ss-line p-3">
              {award && <p className="flex justify-between"><span className="text-ss-muted">Fare, paid with miles</span><span>{miles(t.miles)}</span></p>}
              {[["Fare", award ? 0 : t.fare], ["Taxes, fees and charges", t.taxes], ["Stopover", t.stopover], ["Seats", t.seats], ["Extra baggage", t.bags], ["Sports equipment", t.sports], ["Carbon contribution", t.carbon], ["Promo discount", -t.discount], ["Payment discount", -(DISCOUNT[method] ?? 0)]]
                .filter(([, v]) => v).map(([k, v]) => <p key={k as string} className="flex justify-between"><span className="text-ss-muted">{k}</span><span>{fmt(v as number)}</span></p>)}
            </div>
          )}
          <p className="mt-1.5 text-[11px] text-ss-navy">Review conditions ▸</p>
          <p className="mt-1.5 text-[11px] text-ss-navy">Detailed baggage policy ▸ <span className="text-ss-muted">({[s.out, s.back].filter(Boolean).map(p => (offerOf(p!)?.baggageKg ? `${offerOf(p!)!.baggageKg}kg check-in` : family(p!.fare).bagShort)).join(" / ")})</span></p>
        </div>

        <div className="mt-6 flex items-center justify-between">
          <button type="button" onClick={() => nav("/flights/extras")} className="h-12 w-52 bg-[#5A716C] text-white text-[15px] font-semibold hover:bg-ss-navy">Back</button>
          <button type="button" disabled={!ready || busy} onClick={pay} className="h-12 w-52 rounded-full bg-ss-red text-white shadow-[0_6px_16px_-4px_rgba(227,27,35,0.45)] hover:bg-ss-red-hover text-[15px] font-semibold disabled:opacity-40 inline-flex items-center justify-center gap-2">
            {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Processing</> : "Pay Now"}
          </button>
        </div>

        <div className="mt-14 pt-8 border-t border-ss-line grid md:grid-cols-2 gap-8 text-[12px]">
          <div><p className="flex items-center gap-2 font-semibold text-[13px]"><CircleHelp className="h-4 w-4" /> Do you need help with booking online?</p><p className="mt-2 pl-6">Our service centre is here to help you with your booking, 24 hours a day.</p><p className="mt-2 pl-6 text-ss-navy">Contact US-Bangla ▸</p></div>
          <div><p className="flex items-center gap-2 font-semibold text-[13px]"><CreditCard className="h-4 w-4" /> How can I pay?</p><p className="mt-2 pl-6">We accept cards, mobile wallets, internet banking, vouchers and SkyStar Miles.</p><p className="mt-2 pl-6 text-ss-navy">Show payment options ▸</p></div>
        </div>
      </div>
    </IbeLayout>
  );
}
