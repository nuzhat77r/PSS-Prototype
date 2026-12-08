import { useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { Navigate, useNavigate } from "react-router-dom";
import { Baby, ChevronDown, CircleX, DoorOpen } from "lucide-react";
import IbeLayout from "../IbeLayout";
import { useBooking, legsOf, seatedPax } from "../BookingContext";
import { Seat, SeatType, city, family, fmtDate, money } from "../data";
import { api, useApi } from "../api";

const COLOURS: Record<SeatType, string> = { preferred: "bg-[#FFDDA6] hover:brightness-95", standard: "bg-[#8FD0CC] hover:brightness-95", extra: "bg-[#EE8B68] hover:brightness-95", business: "bg-[#B5DCD2] hover:brightness-95" };
const NAMES: Record<SeatType, string> = { preferred: "Preferred", standard: "Standard", extra: "Extra Legroom", business: "Business" };

export default function Seats() {
  const { s, set } = useBooking();
  const nav = useNavigate();
  const legs = legsOf(s);
  const [legIdx, setLegIdx] = useState(0);
  const [active, setActive] = useState(0);
  const [details, setDetails] = useState(false);
  const [legend, setLegend] = useState(false);
  const leg = legs[legIdx];
  // Seats are chosen on the first flight of each journey; the API knows the cabin layout, what's taken and the price on this fare.
  const seg = leg?.p.flight.segments?.[0];
  const map = useApi(seg ? `seats:${seg.inventoryFlightId}:${leg.p.fare}` : null, () => api.seatMap(seg!.inventoryFlightId, seg!.aircraft || leg.p.flight.aircraft, leg.p.fare), 20);
  const seats = useMemo(() => map.data?.seats ?? [], [map.data]);
  const L = useMemo(() => ({ groups: map.data?.groups ?? [], exit: map.data?.exit ?? [], rows: [...new Set(seats.map(x => x.row))] }), [map.data, seats]);
  if (!s.out || !s.pax.length) return <Navigate to="/flights/passengers" replace />;

  const people = seatedPax(s);
  const chosen = s.seats[leg.key] ?? {};
  const owner = Object.entries(chosen).reduce<Record<string, number>>((m, [i, v]) => ({ ...m, [v.id]: +i }), {});
  const types = (["preferred", "standard", "extra", "business"] as SeatType[]).filter(t => seats.some(x => x.type === t));
  const upTo = (t: SeatType) => Math.max(0, ...seats.filter(x => x.type === t).map(x => x.price));

  const pick = (seat: Seat) => {
    const cur = { ...chosen };
    const who = owner[seat.id];
    if (who !== undefined) delete cur[who];
    else {
      cur[people[active].i] = { id: seat.id, price: seat.price };
      const nxt = people.findIndex((x, k) => k > active && !cur[x.i]);
      if (nxt >= 0) setActive(nxt);
    }
    set({ seats: { ...s.seats, [leg.key]: cur } });
  };
  const next = () => { if (legIdx < legs.length - 1) { setLegIdx(legIdx + 1); setActive(0); window.scrollTo({ top: 0, behavior: "smooth" }); } else nav("/flights/extras"); };
  const legTotal = Object.values(chosen).reduce((t, x) => t + x.price, 0);

  return (
    <IbeLayout step={2}>
      <div className="max-w-[1248px] mx-auto px-6 pt-8">
        <div className="mx-auto max-w-[680px] bg-white rounded-md shadow-[0_8px_32px_rgba(14,59,58,0.18)] overflow-hidden">
          <div className="px-5 pt-4 pb-3 shadow-[0_4px_8px_rgba(14,59,58,0.06)] relative z-10">
            <div className="flex items-center">
              <p className="text-[15px]">Select seats</p>
              <button type="button" aria-label="Close" onClick={() => nav("/flights/extras")} className="ml-auto text-ss-navy"><CircleX className="h-5 w-5" strokeWidth={1.5} /></button>
            </div>
            <div className="mt-3 flex justify-around text-center text-[11px]">
              {types.map(t => <div key={t}><span className={`mx-auto block h-6 w-6 rounded ${COLOURS[t].split(" ")[0]}`} /><p className="mt-1">{NAMES[t]}</p><p className="text-ss-muted">{upTo(t) ? `Up to ${money(upTo(t))}` : "Free of charge"}</p></div>)}
            </div>
            <div className="mt-4 flex justify-center gap-4">
              <label className="relative">
                <select value={legIdx} onChange={e => { setLegIdx(+e.target.value); setActive(0); }} className="appearance-none h-10 pl-8 pr-10 rounded-full border border-ss-line bg-white shadow-[0_2px_6px_rgba(14,59,58,0.12)] text-[13px] font-medium outline-none">
                  {legs.map((l, i) => <option key={l.key} value={i}>{l.p.flight.from} - {l.p.flight.to}</option>)}
                </select>
                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 pointer-events-none" />
              </label>
              <button type="button" onClick={() => setDetails(d => !d)} className={`h-10 px-10 rounded-full border border-ss-line text-[13px] font-medium ${details ? "bg-ss-tint" : "bg-white"}`}>DETAILS</button>
            </div>
            {details && <p className="mt-3 text-center text-[12px] text-ss-muted">{leg.p.flight.no} · {city(leg.p.flight.from)} {leg.p.flight.dep} → {city(leg.p.flight.to)} {leg.p.flight.arr} · {fmtDate(leg.date)} · {leg.p.flight.aircraft} · {family(leg.p.fare).seat}</p>}
            <button type="button" onClick={() => setLegend(v => !v)} className="mt-3 mx-auto flex flex-col items-center text-[11px] text-ss-muted">Show legend <ChevronDown className={`h-4 w-4 transition-transform ${legend ? "rotate-180" : ""}`} /></button>
            {legend && (
              <div className="mt-2 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[11px]">
                <span className="flex items-center gap-1.5"><span className="h-4 w-4 rounded bg-[#E6E8E8]" /> Occupied</span>
                <span className="flex items-center gap-1.5"><span className="h-4 w-4 rounded bg-ss-navy" /> Your selection</span>
                <span className="flex items-center gap-1.5"><Baby className="h-4 w-4" /> Bassinet position</span>
                <span className="flex items-center gap-1.5"><DoorOpen className="h-4 w-4" /> Exit row</span>
              </div>
            )}
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {people.map((x, k) => (
                <button key={x.i} type="button" onClick={() => setActive(k)}
                  className={`h-8 pl-1 pr-3 rounded-full border text-[12px] flex items-center gap-1.5 ${k === active ? "border-ss-navy bg-ss-navy text-white" : "border-ss-line bg-white"}`}>
                  <span className={`h-6 w-6 rounded-full grid place-items-center text-[11px] font-semibold ${k === active ? "bg-white text-ss-navy" : "bg-ss-tint"}`}>{x.i + 1}</span>
                  {x.p.first} {x.p.last} · <b className="font-semibold">{chosen[x.i]?.id ?? "—"}</b>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-[#F3F4F4] px-4 py-5 max-h-[620px] overflow-y-auto">
            {map.loading && <p className="py-16 flex items-center justify-center gap-2 text-[13px] text-ss-muted"><Loader2 className="h-4 w-4 animate-spin" /> Loading the seat map…</p>}
            {map.error && <p className="py-16 text-center text-[13px] text-ss-muted">{map.error.message}</p>}
            {map.data && <div className="mx-auto w-fit bg-white px-5 py-4 border-x-[10px] border-[#E3E6E5]">
              <div className="flex items-center gap-2 mb-3 text-[11px] text-ss-muted">
                {L.groups.map((g, gi) => (
                  <div key={gi} className="flex items-center gap-2">
                    {gi > 0 && <span className="w-9" />}
                    {g.map(c => <span key={c} className="w-9 text-center">{c}</span>)}
                  </div>
                ))}
              </div>
              {L.rows.map(r => (
                <div key={r}>
                  {L.exit.includes(r) && <p className="flex justify-between text-[10px] text-ss-muted -mx-2 mb-1"><span>◂ EXIT</span><span>EXIT ▸</span></p>}
                  <div className="flex items-center gap-2 mb-2">
                    {L.groups.map((g, gi) => (
                      <div key={gi} className="flex items-center gap-2">
                        {gi > 0 && <span className="w-9 text-center text-[11px] text-ss-muted">{r}</span>}
                        {g.map(c => {
                          const seat = seats.find(x => x.row === r && x.col === c);
                          if (!seat) return <span key={c} className="h-9 w-9" />;
                          const who = owner[seat.id];
                          if (seat.bassinet) return <span key={c} title="Bassinet position" className="h-9 w-9 rounded bg-[#E6E8E8] grid place-items-center"><Baby className="h-4 w-4 text-ss-navy" /></span>;
                          return (
                            <button key={c} type="button" disabled={seat.taken && who === undefined} onClick={() => pick(seat)}
                              title={`${seat.id} · ${NAMES[seat.type]} · ${seat.price ? money(seat.price) : "Free"}`}
                              className={`h-9 w-9 rounded text-[11px] font-semibold transition ${who !== undefined ? "bg-ss-navy text-white" : seat.taken ? "bg-[#E6E8E8] cursor-not-allowed" : COLOURS[seat.type]}`}>
                              {who !== undefined ? who + 1 : ""}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>}
          </div>

          <div className="px-5 py-4 flex items-center gap-3 border-t border-ss-line">
            <p className="text-[12px] text-ss-muted">{Object.keys(chosen).length} of {people.length} seated · {legTotal ? money(legTotal) : "Free of charge"}</p>
            <button type="button" onClick={() => nav("/flights/extras")} className="ml-auto h-10 px-6 rounded-full border border-ss-line text-[13px] shadow-[0_2px_6px_rgba(14,59,58,0.1)] hover:bg-ss-tint">Close</button>
            <button type="button" onClick={next} className="h-10 px-6 rounded-full bg-ss-red text-white shadow-[0_6px_16px_-4px_rgba(227,27,35,0.45)] hover:bg-ss-red-hover text-[13px] font-semibold">{legIdx < legs.length - 1 ? "Next segment" : "Continue"}</button>
          </div>
        </div>
      </div>
    </IbeLayout>
  );
}
