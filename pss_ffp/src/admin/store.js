// Loyalty admin store: the screens' copy of the FFP API's data (pss_ffp/backend, /api/v1 through the Vite proxy).
// Every collection is loaded from the API on start; every action calls the API, which applies the programme rules
// (ledger, four-eyes approval, audit log) and answers with the records it changed, which are merged in here.
import { useSyncExternalStore } from "react";
import { MEMBERS_DATA as LEGACY_MEMBERS, setHistorySource, setRedeemSource } from "../MemberSearch.jsx";
import { TIERS, TIER_COLORS, LEVELS_DATA } from "../programmeData.js";
import { api, ApiError, session } from "../api.js";

/** The signed-in admin's id (a live binding: set on sign-in). The API checks the four-eyes rule itself. */
export let CURRENT_ADMIN = null;

// ─── Reference data ────────────────────────────────────────────────────────────
export { TIERS };
export const TIER_COLOR = Object.fromEntries(TIERS.map(t => [t, TIER_COLORS[t].border]));
/** Tier bonus % on base miles, as configured on the Tier Levels page (kept up to date from the API). */
export const TIER_BONUS = Object.fromEntries(LEVELS_DATA.map(l => [l.name, parseInt(l.bonus, 10) || 0]));

/** Great-circle miles from Dhaka (approximate). The API uses the same table. */
export const ROUTES = [
  { code: "DAC-CGP", from: "DAC", to: "CGP", miles: 133, zone: "Domestic" },
  { code: "DAC-CXB", from: "DAC", to: "CXB", miles: 191, zone: "Domestic" },
  { code: "DAC-ZYL", from: "DAC", to: "ZYL", miles: 122, zone: "Domestic" },
  { code: "DAC-JSR", from: "DAC", to: "JSR", miles: 102, zone: "Domestic" },
  { code: "DAC-SPD", from: "DAC", to: "SPD", miles: 175, zone: "Domestic" },
  { code: "DAC-CCU", from: "DAC", to: "CCU", miles: 150, zone: "Regional" },
  { code: "DAC-KTM", from: "DAC", to: "KTM", miles: 416, zone: "Regional" },
  { code: "DAC-MAA", from: "DAC", to: "MAA", miles: 852, zone: "Regional" },
  { code: "DAC-BKK", from: "DAC", to: "BKK", miles: 951, zone: "Regional" },
  { code: "DAC-CAN", from: "DAC", to: "CAN", miles: 1475, zone: "Regional" },
  { code: "DAC-MLE", from: "DAC", to: "MLE", miles: 1530, zone: "Regional" },
  { code: "DAC-KUL", from: "DAC", to: "KUL", miles: 1630, zone: "Medium-haul" },
  { code: "DAC-SIN", from: "DAC", to: "SIN", miles: 1795, zone: "Medium-haul" },
  { code: "DAC-MCT", from: "DAC", to: "MCT", miles: 1964, zone: "Medium-haul" },
  { code: "DAC-SHJ", from: "DAC", to: "SHJ", miles: 2190, zone: "Medium-haul" },
  { code: "DAC-DXB", from: "DAC", to: "DXB", miles: 2209, zone: "Medium-haul" },
  { code: "DAC-DOH", from: "DAC", to: "DOH", miles: 2580, zone: "Medium-haul" },
  { code: "DAC-JED", from: "DAC", to: "JED", miles: 3290, zone: "Medium-haul" },
];

const PRICE_PER_MILE = { Banking: 0.9, Hotel: 0.75, Car: 0.7, Telecom: 0.6 };
/** Active partners from the Partners page, with the price per mile used for billing (kept up to date from the API). */
export const PARTNERS = [];

export const PERMISSION_AREAS = ["Members", "Miles & claims", "Adjustments", "Awards & rules", "Partners & billing", "Communications", "Fraud & risk", "Reports", "Users & settings"];
export const PERMISSION_LEVELS = ["None", "View", "Edit", "Approve"];

// ─── Helpers ───────────────────────────────────────────────────────────────────
const pad = n => String(n).padStart(2, "0");
export const isoDay = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => isoDay(new Date());
export const daysFromToday = n => { const d = new Date(); d.setDate(d.getDate() + n); return isoDay(d); };
/** The first day of each of `count` months, ending with the current month (offset 0) or starting with it (ahead). */
export const monthStarts = (count, ahead = false) => Array.from({ length: count }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + (ahead ? i : i - count + 1)); return d; });
export const monthKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
export const monthKeys = count => monthStarts(count).map(monthKey);
export const nowStamp = () => { const d = new Date(); return `${isoDay(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };

/** Miles for one flight segment under the given accrual chart (preview; the API computes the miles it posts). */
export function computeMiles({ route, rbd, tier }, rbds) {
  const r = ROUTES.find(x => x.code === route);
  const c = rbds.find(x => x.rbd === rbd);
  if (!r || !c) return { base: 0, bonus: 0, total: 0, qualifying: 0 };
  const raw = Math.round(r.miles * c.earn / 100);
  const base = c.earn > 0 ? Math.max(raw, c.min) : 0;
  const bonus = Math.round(base * (TIER_BONUS[tier] || 0) / 100);
  const qualifying = Math.round(r.miles * c.qualify / 100);
  return { distance: r.miles, base, bonus, total: base + bonus, qualifying, minApplied: base > raw };
}

// ─── Collections and where they come from ─────────────────────────────────────
const SOURCES = {
  members: "/members", rbds: "/accrual-chart", tx: "/transactions", claims: "/claims", adjustments: "/adjustments", cases: "/cases",
  households: "/households", billing: "/partner-invoices", fraud: "/fraud-alerts", jobs: "/jobs", templates: "/templates",
  admins: "/admin-users", audit: "/audit-log", levels: "/tier-levels", awards: "/awards", redemptionRules: "/redemption-rules",
  partners: "/partners", campaigns: "/campaigns", emds: "/emds", tierChanges: "/tier-changes", tierHistory: "/tier-history",
  settings: "/settings", expiry: "/expiry-policy", roles: "/roles", programmeRules: "/programme-rules",
};
const DOCS = new Set(["settings", "expiry", "roles", "programmeRules"]);
const KEYS = { levels: "name", rbds: "rbd", tierChanges: "rowId", tierHistory: "rowId" };
const APPEND = new Set(["households", "templates", "admins", "levels", "awards", "redemptionRules", "partners", "campaigns", "emds", "tierHistory"]);
/** Page-managed catalogues, written record by record through `useCollection`. */
const CATALOGUE = { levels: "/tier-levels", awards: "/awards", redemptionRules: "/redemption-rules", partners: "/partners", campaigns: "/campaigns", emds: "/emds" };
const keyOf = c => KEYS[c] || "id";

const empty = () => ({
  // signed-out → (sign in) → loading → ready | error
  status: session.token() ? "loading" : "signed-out", error: null, me: null, permissions: {}, signInMessage: "",
  ...Object.fromEntries(Object.keys(SOURCES).map(k => [k, DOCS.has(k) ? {} : []])),
  expiry: { months: 36, mode: "Rolling", graceDays: 30, warnDays: [], exemptTiers: [] },
});

// ─── Store mechanics ───────────────────────────────────────────────────────────
let state = empty();
const listeners = new Set();

function syncShared() {
  // Member Search (and the original pages) read MEMBERS_DATA: keep it in step with the API's members.
  const byId = new Map(state.members.map(m => [m.id, m]));
  LEGACY_MEMBERS.forEach(l => { const m = byId.get(l.id); if (m) Object.assign(l, m); });
  state.members.forEach(m => { if (!LEGACY_MEMBERS.some(l => l.id === m.id)) LEGACY_MEMBERS.push({ ...m }); });
  state.levels.forEach(l => { TIER_BONUS[l.name] = parseInt(l.bonus, 10) || 0; });
  PARTNERS.splice(0, PARTNERS.length, ...state.partners.filter(p => p.status === "Active")
    .map(p => ({ id: p.id, name: p.name, type: p.type, pricePerMile: PRICE_PER_MILE[p.type] ?? 0.75 })));
}
function commit(next) {
  state = { ...state, ...next };
  syncShared();
  listeners.forEach(l => l());
}
const subscribe = l => { listeners.add(l); return () => listeners.delete(l); };
export const getState = () => state;
export function useStore(select) { return useSyncExternalStore(subscribe, () => select(state)); }

/** Merges an API answer's {upsert, remove, set} into the store. */
function merge(changes) {
  if (!changes) return;
  const next = {};
  for (const [c, rows] of Object.entries(changes.upsert || {})) {
    const k = keyOf(c);
    let list = next[c] || state[c] || [];
    for (const r of rows) {
      const i = list.findIndex(x => String(x[k]) === String(r[k]));
      list = i >= 0 ? list.map((x, j) => (j === i ? r : x)) : APPEND.has(c) ? [...list, r] : [r, ...list];
    }
    next[c] = list;
  }
  for (const [c, ids] of Object.entries(changes.remove || {})) {
    const k = keyOf(c);
    next[c] = (next[c] || state[c] || []).filter(x => !ids.includes(String(x[k])));
  }
  Object.assign(next, changes.set || {});
  commit(next);
}

/** Loads every collection from the API (in parallel, like the other PSS modules' screens). */
export async function loadAll({ silent = false } = {}) {
  // silent: refresh in the background (dashboard auto-refresh) without swapping the page for the loading screen.
  if (!silent && state.status !== "loading") commit({ status: "loading", error: null });
  try {
    if (!state.me) {
      const me = await api.get("/auth/me");
      CURRENT_ADMIN = me.admin.id;
      commit({ me: me.admin, permissions: me.permissions });
    }
    const entries = await Promise.all(Object.entries(SOURCES).map(async ([k, path]) => [k, await api.get(path)]));
    commit({ ...Object.fromEntries(entries), status: "ready", error: null });
  } catch (e) {
    if (state.status !== "signed-out") commit({ status: "error", error: e.message });
  }
}

// ─── Sign-in ───────────────────────────────────────────────────────────────────
export async function signIn(login, password) {
  try {
    const r = await api.post("/auth/login", { login, password });
    session.set(r.token);
    CURRENT_ADMIN = r.admin.id;
    commit({ ...empty(), status: "loading", me: r.admin, permissions: r.permissions });
    await loadAll();
    return true;
  } catch (e) {
    commit({ signInMessage: e.message });
    return false;
  }
}
export async function signOut() {
  await api.post("/auth/logout").catch(() => {});
  session.set(null);
  CURRENT_ADMIN = null;
  commit({ ...empty(), status: "signed-out" });
}
session.onSignedOut(message => {
  CURRENT_ADMIN = null;
  commit({ ...empty(), status: "signed-out", signInMessage: message || "Your session has ended; sign in again" });
});

/** Calls the API, merges what changed and shows its message. Errors become a red toast; resolves to `result`. */
async function call(method, path, body, { quiet = false } = {}) { // quiet: no success toast (errors still show)
  try {
    const res = await api.request(method, path, body);
    merge(res?.changes);
    if (res?.message && !quiet) toast(res.message, res.tone === "warn" ? "warn" : "ok");
    return res?.result ?? true;
  } catch (e) {
    toast(e instanceof ApiError ? e.message : `FFP API: ${e.message}`, "err");
    return undefined;
  }
}

// Member Search's "Transaction history" shows the member's lines from this ledger, in its own format.
setHistorySource(id => {
  const rows = state.tx.filter(t => t.member === id);
  const dt = t => ({ date: t.at.slice(0, 10), time: t.at.slice(11, 16) });
  return {
    earnHistory: rows.filter(t => ["Accrual", "Partner", "Bonus"].includes(t.type)).map(t => ({ ...dt(t), type: t.type === "Accrual" ? "Flight Earning" : t.type === "Partner" ? "Partner Earning" : "Bonus", miles: t.miles, flight: t.source.match(/^BS\d+/)?.[0] ?? "N/A", route: t.source, class: t.source.match(/· (\w)$/)?.[1] ?? "N/A", ticket: t.id, pnr: "N/A" })),
    spendHistory: rows.filter(t => t.type === "Redemption").map(t => ({ ...dt(t), type: "Redemption", miles: -t.miles, item: t.source, ref: t.id, pnr: "N/A", ticketNumber: "N/A" })),
    adminHistory: rows.filter(t => ["Adjustment", "Reversal", "Expiry"].includes(t.type)).map(t => ({ ...dt(t), miles: t.miles, reason: t.source, adminId: t.by, adminName: adminName(t.by) })),
  };
});

// ─── Toasts ────────────────────────────────────────────────────────────────────
const toastListeners = new Set();
export function toast(msg, tone = "ok") { toastListeners.forEach(l => l({ msg, tone, key: Date.now() + Math.random() })); }
export const onToast = l => { toastListeners.add(l); return () => toastListeners.delete(l); };

// ─── Lookups ───────────────────────────────────────────────────────────────────
export const memberById = id => state.members.find(m => m.id === id);
export const memberName = id => { const m = memberById(id); return m ? `${m.first} ${m.last}` : id; };
export const adminName = id => id === "SYSTEM" ? "System" : id === "AUTO" ? "Auto-approved" : (state.admins.find(a => a.id === id)?.name ?? id);

// ─── Page-managed catalogues ───────────────────────────────────────────────────
/**
 * `const [awards, setAwards] = useCollection("awards")` — like useState, but the list is the API's: setting a new list
 * sends POST for added records, PUT for changed ones and DELETE for removed ones (the screen updates at once).
 */
export function useCollection(name) {
  const rows = useStore(s => s[name]);
  return [rows, next => saveCollection(name, typeof next === "function" ? next(state[name]) : next)];
}
async function saveCollection(name, next) {
  const path = CATALOGUE[name], k = keyOf(name);
  const before = new Map(state[name].map(r => [String(r[k]), r]));
  const after = new Map(next.map(r => [String(r[k]), r]));
  commit({ [name]: next });
  const calls = [];
  for (const [id, r] of after) {
    const old = before.get(id);
    if (!old) calls.push(() => api.post(path, r));
    else if (JSON.stringify(old) !== JSON.stringify(r)) calls.push(() => api.put(`${path}/${encodeURIComponent(id)}`, r));
  }
  for (const id of before.keys()) if (!after.has(id)) calls.push(() => api.del(`${path}/${encodeURIComponent(id)}`));
  try {
    for (const c of calls) merge((await c())?.changes);
  } catch (e) {
    toast(`Not saved: ${e.message}`, "err");
    commit({ [name]: await api.get(path).catch(() => [...before.values()]) });
  }
}

// ─── Actions ───────────────────────────────────────────────────────────────────
const enc = encodeURIComponent;
export const actions = {
  // Restoring the demo data also resets passwords and sessions, so it signs everyone out.
  async reset() { if (await call("POST", "/reset")) { session.set(null); CURRENT_ADMIN = null; commit({ ...empty(), status: "signed-out", signInMessage: "Demo data restored. Sign in again." }); } },

  // Members
  createMember: m => call("POST", "/members", m),
  setMemberStatus: (id, status, why = "") => call("PUT", `/members/${enc(id)}/status`, { status, reason: why }, { quiet: true }),
  setMemberTier: (id, tier, why) => call("PUT", `/members/${enc(id)}/tier`, { tier, reason: why }, { quiet: true }),
  updateMember: (id, patch) => call("PATCH", `/members/${enc(id)}`, patch),
  /** Use miles: { item, awardId } (award price) or { item, miles }. Resolves to { ref, miles, balance }. */
  redeem: (id, r) => call("POST", `/members/${enc(id)}/redemptions`, r),
  importSalesFlights: () => call("POST", "/accrual/import-sales"),

  // Claims
  createClaim: c => call("POST", "/claims", c),
  approveClaim: (id, o) => call("POST", `/claims/${enc(id)}/approve`, undefined, o),
  rejectClaim: (id, reason, o) => call("POST", `/claims/${enc(id)}/reject`, { reason }, o),

  // Adjustments (maker–checker)
  requestAdjustment: a => call("POST", "/adjustments", a),
  approveAdjustment: (id, o) => call("POST", `/adjustments/${enc(id)}/approve`, undefined, o),
  rejectAdjustment: (id, why, o) => call("POST", `/adjustments/${enc(id)}/reject`, { reason: why }, o),
  reverseTx: id => call("POST", `/transactions/${enc(id)}/reverse`),

  // Service cases
  createCase: c => call("POST", "/cases", c),
  updateCase: (id, patch, note, internal = false) => call("PATCH", `/cases/${enc(id)}`, { ...patch, note: note || "", internal }, { quiet: true }),

  // Households
  createHousehold: (name, head) => call("POST", "/households", { name, head }),
  addToHousehold: (id, member) => call("POST", `/households/${enc(id)}/members`, { member }, { quiet: true }),
  removeFromHousehold: (id, member) => call("DELETE", `/households/${enc(id)}/members/${enc(member)}`, undefined, { quiet: true }),
  dissolveHousehold: id => call("POST", `/households/${enc(id)}/dissolve`),

  // Accrual chart / expiry / settings / programme rules
  saveRbd: (rbd, patch) => call("PATCH", `/accrual-chart/${enc(rbd)}`, patch),
  saveExpiry: p => call("PUT", "/expiry-policy", p),
  saveSettings: p => call("PATCH", "/settings", p),
  publishRules: (section, text) => call("PUT", `/programme-rules/${enc(section)}`, { text }),

  // Partners
  setInvoiceStatus: (id, status) => call("PUT", `/partner-invoices/${enc(id)}/status`, { status }),

  // Fraud
  setFraudStatus: (id, status, suspend = false) => call("PUT", `/fraud-alerts/${enc(id)}/status`, { status, suspendMember: !!suspend }),

  // Jobs: shown as running at once; the API answers when the run has finished.
  runJob(id) {
    commit({ jobs: state.jobs.map(j => (j.id === id ? { ...j, running: true } : j)) });
    return call("POST", `/jobs/${enc(id)}/run`).then(r => {
      if (r === undefined) commit({ jobs: state.jobs.map(j => (j.id === id ? { ...j, running: false } : j)) });
      return r;
    });
  },
  toggleJob: id => call("POST", `/jobs/${enc(id)}/toggle`, undefined, { quiet: true }),

  // Communications
  saveTemplate: t => (state.templates.some(x => x.id === t.id) ? call("PUT", `/templates/${enc(t.id)}`, t) : call("POST", "/templates", t)),

  // Users & roles
  saveAdmin: u => (state.admins.some(x => x.id === u.id) ? call("PUT", `/admin-users/${enc(u.id)}`, u) : call("POST", "/admin-users", u)),
  setPermission: (role, area, level) => call("PUT", `/roles/${enc(role)}/permissions/${area}`, { level }, { quiet: true }),
};

// Member Search's "Use Miles" dialog: the award catalogue and the redeem action.
setRedeemSource({ awards: () => state.awards, redeem: (id, r) => actions.redeem(id, r) });

if (session.token()) loadAll();
