import { useEffect, useState } from "react";
import { Loader2, Star } from "lucide-react";
import { api, ApiError, Member, SESSION_KEY } from "./api";

/**
 * The signed-in SkyStar member on the website: a session from the booking API (number + last name), kept for the
 * browser tab. Reward (miles) bookings need it; the balance shown is refreshed from the loyalty system.
 */
export type MemberSession = { token: string; member: Member };

export const getSession = (): MemberSession | null => {
  try { const v = sessionStorage.getItem(SESSION_KEY); return v ? JSON.parse(v) : null; } catch { return null; }
};

export function setSession(x: MemberSession | null) {
  try { if (x) sessionStorage.setItem(SESSION_KEY, JSON.stringify(x)); else sessionStorage.removeItem(SESSION_KEY); } catch { /* storage blocked */ }
  window.dispatchEvent(new Event("ss-member"));
}

/** The signed-in member, updated when someone signs in or out anywhere on the page. */
export function useMember() {
  const [s, setS] = useState(getSession);
  useEffect(() => {
    const h = () => setS(getSession());
    window.addEventListener("ss-member", h);
    return () => window.removeEventListener("ss-member", h);
  }, []);
  return s;
}

export async function signInMember(number: string, lastName: string) {
  const r = await api.signIn(number.trim().toUpperCase(), lastName.trim());
  setSession({ token: r.token, member: r.member });
  return r.member;
}

/** Fetch the balance again (after a booking, or when a page opens). A session that has ended is dropped. */
export async function refreshMember() {
  const s = getSession();
  if (!s) return null;
  try {
    const r = await api.me();
    setSession({ ...s, member: r.member });
    return r.member;
  } catch (e) {
    if ((e as ApiError).status === 401) setSession(null);
    return null;
  }
}

export const isSkyStarNumber = (v: string) => /^[A-Za-z]{3}\d{3,8}$/.test(v.trim());

/** Compact sign-in: SkyStar number and last name. */
export function MemberSignIn({ title = "Sign in to SkyStar to book with miles", note, onDone, compact }: { title?: string; note?: string; onDone?: (m: Member) => void; compact?: boolean }) {
  const [number, setNumber] = useState("");
  const [last, setLast] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSkyStarNumber(number) || !last.trim()) return setError("Enter your SkyStar number (e.g. FFP10009) and your last name.");
    setBusy(true); setError("");
    try { onDone?.(await signInMember(number, last)); } catch (err) { setError((err as ApiError).message); } finally { setBusy(false); }
  };
  const field = "h-11 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 text-[14px] text-[#1F2933] outline-none focus:border-[#1F2933] placeholder:text-[#9CA3AF]";
  return (
    <form onSubmit={submit} className={compact ? "" : "bg-white border border-ss-line rounded-xl p-5"}>
      <p className="flex items-center gap-2 text-[15px] font-semibold text-[#1F2933]"><Star className="h-4 w-4 text-ss-navy" /> {title}</p>
      {note && <p className="mt-1 text-[12px] text-[#6B7280]">{note}</p>}
      <div className="mt-3 grid sm:grid-cols-[1fr_1fr_auto] gap-3">
        <input className={field} value={number} onChange={e => setNumber(e.target.value.toUpperCase())} placeholder="SkyStar number" aria-label="SkyStar number" autoComplete="username" />
        <input className={field} value={last} onChange={e => setLast(e.target.value)} placeholder="Last name" aria-label="Last name" autoComplete="family-name" />
        <button disabled={busy} className="h-11 px-7 rounded-lg border border-[#1F2933] bg-white text-[#1F2933] text-[14px] font-semibold hover:bg-[#1F2933] hover:text-white transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Sign in
        </button>
      </div>
      {error && <p className="mt-2 text-[12px] text-ss-red">{error}</p>}
    </form>
  );
}
