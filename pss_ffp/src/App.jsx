import { useState, useEffect, useRef, useCallback } from "react";
import { Award, Bell, Briefcase, ChevronsLeft, ChevronsRight, ClipboardList, File, FileText, Building2, History, LayoutDashboard, LineChart, Megaphone, Monitor, Plane, Settings, Tag, Users, ScrollText, Search, ShieldCheck, SlidersHorizontal, UserPlus, TrendingUp, Crown, ArrowUpRight, ArrowDownRight, ChevronRight, Sparkles, Wallet } from "lucide-react";
import { LineChart as TrendChart, ColumnChart, Donut, compact } from "./DashboardCharts.jsx";
import MemberSearchPage, { TransactionHistoryModal as V1TxModal, UseMilesModal as V1MilesModal, MEMBERS_DATA as MS_DATA, TIER_BADGE_STYLE } from "./MemberSearch.jsx";
import { RefreshCw, Download, X, Coins, Gift, Clock, CalendarRange, Activity, CheckCircle2 as AllClear } from "lucide-react";
import { Inbox, ArrowLeftRight, ClipboardCheck, Scale, Ticket, Calculator, Hourglass, Home, Headphones, Receipt, ShieldAlert, Workflow, Mail, FileBarChart, UserCog, Settings2 } from "lucide-react";
import { useStore, actions, useCollection, getState, loadAll, signIn, signOut } from "./admin/store.js";
import { TIERS, TIER_COLORS } from "./programmeData.js";
import { ToastHost, PageBoundary, Tabs as FxTabs } from "./admin/kit.jsx";
import { WorkQueue, ClaimForm, caseOverdue } from "./admin/Miles.jsx";
import { ServiceCases, Households } from "./admin/Members.jsx";
import { EarningRules } from "./admin/Programme.jsx";
import { PartnerBilling, FraudRisk, BatchJobs, Communications } from "./admin/Operations.jsx";
import { Reports, UsersRoles, ProgrammeSettings } from "./admin/Administration.jsx";

// ─── THEME ────────────────────────────────────────────────────────────────────
// The colours of the active theme: the CSS variables of index.css (default theme Ocean Blue, as Sales).
const T = {
  primary:    "var(--primary)",
  secondary:  "var(--primary-mid)",
  accent:     "var(--border-strong)",
  accentMid:  "var(--primary-bright)",
  bg:         "var(--bg-page)",
  bgCard:     "var(--bg-card)",
  border:     "var(--border)",
  text:       "var(--text-main)",
  textMid:    "var(--text-secondary)",
  textLight:  "var(--text-muted)",
  success:    "var(--success)",
  warning:    "var(--warning)",
  danger:     "var(--danger)",
  sidebar:    "var(--primary-dark)",
  sidebarAct: "var(--primary)",
};

/** `color` with a hex alpha suffix (e.g. "18"); for theme colours (CSS variables) the same opacity via color-mix. */
function alpha(color, hex) {
  if (typeof color === "string" && color.startsWith("var(")) return `color-mix(in srgb, ${color} ${Math.round(parseInt(hex, 16) / 2.55)}%, transparent)`;
  return color + hex;
}


// ─── MOCK DATA ────────────────────────────────────────────────────────────────
// Members come from the FFP API; store.js keeps Member Search's MEMBERS_DATA (MS_DATA) in step with it.
const MEMBERS_DATA = MS_DATA;









const nextNum = rows => Math.max(0, ...rows.map(r => +String(r.id).replace(/\D/g, "") || 0)) + 1;
const nextCode = (rows, prefix) => prefix + String(nextNum(rows)).padStart(3, "0");

// ─── SHARED UI COMPONENTS ─────────────────────────────────────────────────────
const Badge = ({ children, color = T.primary, bg }) => (
  <span style={{
    display:"inline-flex", alignItems:"center", padding:"2px 9px",
    borderRadius:20, fontSize:10, fontWeight:700, letterSpacing:"0.05em",
    background: bg || alpha(color,"18"), color, border:`1px solid ${alpha(color,"35")}`,
    textTransform:"uppercase", whiteSpace:"nowrap",
  }}>{children}</span>
);

const TierBadge = ({ tier }) => {
  const c = TIER_COLORS[tier] || TIER_COLORS.Blue;
  return <Badge color={c.text} bg={c.bg}>{tier}</Badge>;
};

const StatusBadge = ({ status }) => {
  const map = {
    Active:   { c:"#16a34a", bg:"#f0fdf4" }, Inactive: { c:"#6b7280", bg:"#f9fafb" },
    Suspended:{ c:"#dc2626", bg:"#fef2f2" }, Open:     { c:"#2563eb", bg:"#eff6ff" },
    Used:     { c:"#16a34a", bg:"#f0fdf4" }, Void:     { c:"#6b7280", bg:"#f9fafb" },
    Upcoming: { c:"#d97706", bg:"#fffbeb" }, Expired:  { c:"#9ca3af", bg:"#f3f4f6" },
  };
  const s = map[status] || { c:"#6b7280", bg:"#f9fafb" };
  return <Badge color={s.c} bg={s.bg}>{status}</Badge>;
};

const Card = ({ children, style = {} }) => (
  <div style={{
    background:"#fff", borderRadius:14, border:`1px solid ${T.border}`,
    boxShadow:"0 2px 14px rgba(0,77,153,0.07)", ...style,
  }}>{children}</div>
);

const Input = ({ label, icon, ...props }) => {
  const [focused, setFocused] = useState(false);
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:5 }}>
      {label && <label style={{ fontSize:11, fontWeight:700, color:T.textMid, letterSpacing:"0.05em", textTransform:"uppercase" }}>{label}</label>}
      <div style={{ position:"relative" }}>
        {icon && <span style={{ position:"absolute", left:10, top:"50%", transform:"translateY(-50%)", fontSize:13, color:T.textLight }}>{icon}</span>}
        <input {...props}
          onFocus={e => { setFocused(true); props.onFocus && props.onFocus(e); }}
          onBlur={e => { setFocused(false); props.onBlur && props.onBlur(e); }}
          style={{
            width:"100%", padding: icon ? "8px 10px 8px 32px" : "8px 10px",
            border:`1.5px solid ${focused ? T.secondary : T.border}`, borderRadius:9,
            fontSize:13, color:T.text, background:"#f7fbff", outline:"none",
            boxSizing:"border-box", fontFamily:"inherit", transition:"border-color 0.15s",
            ...props.style
          }} />
      </div>
    </div>
  );
};

const Select = ({ label, options, ...props }) => (
  <div style={{ display:"flex", flexDirection:"column", gap:5 }}>
    {label && <label style={{ fontSize:11, fontWeight:700, color:T.textMid, letterSpacing:"0.05em", textTransform:"uppercase" }}>{label}</label>}
    <select {...props} style={{
      width:"100%", padding:"8px 10px", border:`1.5px solid ${T.border}`, borderRadius:9,
      fontSize:13, color:T.text, background:"#f7fbff", outline:"none",
      boxSizing:"border-box", fontFamily:"inherit", cursor:"pointer", ...props.style
    }}>
      {options.map(o => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}
    </select>
  </div>
);

const Btn = ({ children, variant="primary", size="md", icon, onClick, style={}, disabled=false }) => {
  const [hov, setHov] = useState(false);
  const v = {
    primary:   { bg: hov?"#003d7a":T.primary,    color:"#fff",      border:"none" },
    secondary: { bg: hov?"#ddeeff":"var(--primary-light)",    color:T.primary,   border:`1.5px solid ${T.border}` },
    danger:    { bg: hov?"#fee2e2":"#fef2f2",    color:"#dc2626",   border:"1.5px solid #fecaca" },
    success:   { bg: hov?"#dcfce7":"#f0fdf4",    color:"#16a34a",   border:"1.5px solid #bbf7d0" },
    ghost:     { bg: hov?"#ddeeff":"transparent", color:T.primary,   border:`1.5px solid ${T.border}` },
    warning:   { bg: hov?"#fef3c7":"#fffbeb",    color:"#d97706",   border:"1.5px solid #fde68a" },
  }[variant] || { bg:T.primary, color:"#fff", border:"none" };
  const sz = { sm:"4px 11px", md:"8px 16px", lg:"11px 22px" }[size];
  return (
    <button onClick={onClick} disabled={disabled}
      onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{
        display:"inline-flex", alignItems:"center", gap:6, padding:sz,
        borderRadius:9, border:v.border, background:v.bg, color:v.color,
        fontSize:size==="sm"?11:13, fontWeight:600, cursor:disabled?"not-allowed":"pointer",
        opacity:disabled?0.5:1, transition:"all 0.15s", fontFamily:"inherit",
        whiteSpace:"nowrap", ...style
      }}>{icon && <span style={{ fontSize:size==="sm"?10:12 }}>{icon}</span>}{children}</button>
  );
};

const Table = ({ columns, data, onRowClick }) => (
  <div style={{ overflowX:"auto" }}>
    <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
      <thead>
        <tr style={{ background:"#f0f7ff" }}>
          {columns.map((c,i) => (
            <th key={i} style={{
              padding:"10px 14px", textAlign:"left", fontWeight:700, fontSize:11,
              color:T.textMid, letterSpacing:"0.06em", textTransform:"uppercase",
              borderBottom:`2px solid ${T.border}`, whiteSpace:"nowrap",
            }}>{c.label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.map((row, i) => (
          <tr key={i} onClick={() => onRowClick && onRowClick(row)}
            style={{ borderBottom:`1px solid var(--bg-page)`, cursor:onRowClick?"pointer":"default" }}
            onMouseEnter={e => { if(onRowClick) e.currentTarget.style.background="#f0f7ff"; }}
            onMouseLeave={e => e.currentTarget.style.background="transparent"}>
            {columns.map((c,j) => (
              <td key={j} style={{ padding:"11px 14px", color:T.text, verticalAlign:"middle" }}>
                {c.render ? c.render(row[c.key], row) : row[c.key]}
              </td>
            ))}
          </tr>
        ))}
        {data.length === 0 && (
          <tr><td colSpan={columns.length} style={{ padding:"48px", textAlign:"center", color:T.textLight, fontStyle:"italic" }}>No records found</td></tr>
        )}
      </tbody>
    </table>
  </div>
);

const Modal = ({ open, onClose, title, children, width=560 }) => {
  if (!open) return null;
  return (
    <div onClick={e => { if(e.target===e.currentTarget) onClose(); }} style={{
      position:"fixed", inset:0, background:"rgba(0,30,80,0.5)", zIndex:1000,
      display:"flex", alignItems:"center", justifyContent:"center", backdropFilter:"blur(4px)",
    }}>
      <div style={{
        background:"#fff", borderRadius:18, width, maxWidth:"95vw", maxHeight:"90vh",
        overflow:"auto", boxShadow:"0 24px 64px rgba(0,77,153,0.28)",
        border:`1px solid ${T.border}`,
      }}>
        <div style={{ padding:"16px 22px", borderBottom:`1px solid ${T.border}`, display:"flex", justifyContent:"space-between", alignItems:"center", background:"linear-gradient(90deg,#e0f0ff,#f0f8ff)", borderRadius:"18px 18px 0 0" }}>
          <h3 style={{ margin:0, fontSize:15, fontWeight:800, color:T.primary }}>{title}</h3>
          <button onClick={onClose} style={{ background:"none", border:"none", cursor:"pointer", fontSize:18, color:T.textLight, lineHeight:1 }}>✕</button>
        </div>
        <div style={{ padding:22 }}>{children}</div>
      </div>
    </div>
  );
};

const StatCard = ({ label, value, icon, color=T.primary, sub, onClick }) => (
  <div onClick={onClick} style={{
    background:"#fff", borderRadius:14, border:`1px solid ${T.border}`,
    boxShadow:"0 2px 12px rgba(0,77,153,0.07)", padding:"16px 20px", flex:1,
    cursor:onClick?"pointer":"default", minWidth:140, transition:"transform 0.15s, box-shadow 0.15s",
  }}
    onMouseEnter={e => { if(onClick){ e.currentTarget.style.transform="translateY(-2px)"; e.currentTarget.style.boxShadow="0 6px 20px rgba(0,77,153,0.13)"; }}}
    onMouseLeave={e => { e.currentTarget.style.transform="none"; e.currentTarget.style.boxShadow="0 2px 12px rgba(0,77,153,0.07)"; }}>
    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
      <div>
        <div style={{ fontSize:11, fontWeight:700, color:T.textLight, textTransform:"uppercase", letterSpacing:"0.06em", marginBottom:5 }}>{label}</div>
        <div style={{ fontSize:24, fontWeight:800, color:T.text, letterSpacing:"-0.02em" }}>{value}</div>
        {sub && <div style={{ fontSize:11, color:T.textLight, marginTop:3 }}>{sub}</div>}
      </div>
      <div style={{ width:40, height:40, borderRadius:12, background:alpha(color,"18"), display:"flex", alignItems:"center", justifyContent:"center", fontSize:18, color, border:`1px solid ${alpha(color,"25")}` }}>{icon}</div>
    </div>
  </div>
);

const SectionHeader = ({ title, subtitle, action }) => (
  <div style={{ marginBottom:20, display:"flex", justifyContent:"space-between", alignItems:"flex-end", flexWrap:"wrap", gap:12 }}>
    <div>
      <h1 style={{ fontSize:21, fontWeight:800, color:T.primary, margin:"0 0 3px" }}>{title}</h1>
      {subtitle && <p style={{ color:T.textMid, fontSize:13, margin:0 }}>{subtitle}</p>}
    </div>
    {action}
  </div>
);

const Tabs = ({ tabs, active, onChange }) => (
  <div style={{ display:"flex", gap:2, marginBottom:16, background:"#e4f0fc", borderRadius:11, padding:4, width:"fit-content", flexWrap:"wrap" }}>
    {tabs.map(t => (
      <button key={t} onClick={() => onChange(t)} style={{
        padding:"6px 14px", borderRadius:9, border:"none", cursor:"pointer", fontSize:12, fontWeight:600,
        textTransform:"capitalize", background:active===t?"#fff":"transparent",
        color:active===t?T.primary:T.textMid,
        boxShadow:active===t?"0 1px 4px rgba(0,77,153,0.13)":"none", transition:"all 0.15s",
      }}>{t}</button>
    ))}
  </div>
);

const Pagination = ({ page, total, perPage, onChange }) => {
  const totalPages = Math.ceil(total / perPage);
  if (totalPages <= 1) return null;
  const start = (page - 1) * perPage + 1;
  const end   = Math.min(page * perPage, total);

  // Smart page numbers: show up to 5 around current, with ellipsis
  const pages = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (page > 3) pages.push("...");
    for (let i = Math.max(2, page-1); i <= Math.min(totalPages-1, page+1); i++) pages.push(i);
    if (page < totalPages - 2) pages.push("...");
    pages.push(totalPages);
  }

  const pgBtn = (n, key) => n === "..." ? (
    <span key={key} style={{ padding:"0 4px", fontSize:13, color:T.textLight }}>...</span>
  ) : (
    <button key={n} onClick={() => onChange(n)} style={{
      width:32, height:32, borderRadius:7, border:`1.5px solid ${n===page?T.primary:T.border}`,
      background:n===page?T.primary:"#fff", color:n===page?"#fff":T.text,
      fontWeight:600, cursor:"pointer", fontSize:12, transition:"all 0.12s",
    }}>{n}</button>
  );

  return (
    <div style={{ padding:"12px 16px", display:"flex", gap:5, justifyContent:"space-between", alignItems:"center", borderTop:`1px solid ${T.border}`, flexWrap:"wrap" }}>
      <span style={{ fontSize:12, color:T.textLight }}>Showing {start}-{end} of {total} records</span>
      <div style={{ display:"flex", gap:5, alignItems:"center" }}>
        <button disabled={page===1} onClick={() => onChange(1)} style={{ padding:"5px 9px", borderRadius:7, border:`1.5px solid ${T.border}`, background:"#fff", cursor:page===1?"not-allowed":"pointer", fontSize:11, color:T.textMid, opacity:page===1?0.4:1 }}>{"<<"}</button>
        <button disabled={page===1} onClick={() => onChange(page-1)} style={{ padding:"5px 11px", borderRadius:7, border:`1.5px solid ${T.border}`, background:"#fff", cursor:page===1?"not-allowed":"pointer", fontSize:12, fontWeight:600, color:T.primary, opacity:page===1?0.4:1 }}>{"< Prev"}</button>
        {pages.map((n, i) => pgBtn(n, i))}
        <button disabled={page===totalPages} onClick={() => onChange(page+1)} style={{ padding:"5px 11px", borderRadius:7, border:`1.5px solid ${T.border}`, background:"#fff", cursor:page===totalPages?"not-allowed":"pointer", fontSize:12, fontWeight:600, color:T.primary, opacity:page===totalPages?0.4:1 }}>{"Next >"}</button>
        <button disabled={page===totalPages} onClick={() => onChange(totalPages)} style={{ padding:"5px 9px", borderRadius:7, border:`1.5px solid ${T.border}`, background:"#fff", cursor:page===totalPages?"not-allowed":"pointer", fontSize:11, color:T.textMid, opacity:page===totalPages?0.4:1 }}>{">>"}</button>
      </div>
      <span style={{ fontSize:12, color:T.textLight }}>Page {page} of {totalPages}</span>
    </div>
  );
};

// ─── CONFIRMATION TOAST ───────────────────────────────────────────────────────
const Toast = ({ msg, type="success" }) => {
  if (!msg) return null;
  return (
    <div style={{
      position:"fixed", bottom:28, right:28, zIndex:2000,
      background:type==="success"?"#16a34a":type==="warning"?"#d97706":"#dc2626",
      color:"#fff", padding:"12px 20px", borderRadius:12, fontSize:13, fontWeight:600,
      boxShadow:"0 8px 24px rgba(0,0,0,0.18)", display:"flex", alignItems:"center", gap:8,
    }}>
      {type==="success"?"✅":type==="warning"?"⚠️":"❌"} {msg}
    </div>
  );
};

// ─── PAGES ────────────────────────────────────────────────────────────────────

// DASHBOARD — styled by the .fdb-* classes at the end of index.css (theme colours via CSS variables).
const fmtMiles = n => n >= 1e6 ? (n/1e6).toFixed(1)+"M" : n >= 1000 ? Math.round(n/1000)+"K" : String(n);
const fmtDay = iso => new Date(iso).toLocaleDateString("en-GB", { day:"2-digit", month:"short", year:"numeric" });

const DbSection = ({ title, aside, children }) => (
  <section className="fdb-section">
    <div className="fdb-section-head"><h2>{title}</h2>{aside && <span>{aside}</span>}</div>
    {children}
  </section>
);

const DbPanel = ({ title, meta, action, children, flush }) => (
  <section className={`fdb-panel${flush ? " flush" : ""}`}>
    <header className="fdb-panel-head">
      <h3>{title}</h3>
      {meta && <span className="fdb-panel-meta">{meta}</span>}
      {action}
    </header>
    <div className="fdb-panel-body">{children}</div>
  </section>
);

/** One cell of a KPI strip; clickable when onClick is given. */
const DbStat = ({ label, value, sub, warn, onClick, icon: Icon }) => {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag type={onClick ? "button" : undefined} className="fdb-kpi" onClick={onClick}>
      {Icon && <span className={`fdb-kpi-icon${warn ? " warn" : ""}`} aria-hidden><Icon size={17} /></span>}
      <div className="fdb-kpi-label">{label}</div>
      <div className="fdb-kpi-value">{value}</div>
      {sub && <div className={`fdb-kpi-note${warn ? " warn" : ""}`}>{warn && <span className="fdb-dot warn" />}{sub}</div>}
      {onClick && <ChevronRight size={16} className="fdb-kpi-go" aria-hidden />}
    </Tag>
  );
};

/** Underlined tab strip with a count per tab (as Inventory's Active Flights tabs). */
const DbTabs = ({ tabs, value, onChange }) => (
  <div className="fdb-tabs" role="tablist">
    {tabs.map(t => (
      <button key={t.key} type="button" role="tab" aria-selected={value === t.key} className={`fdb-tab${value === t.key ? " on" : ""}`} onClick={() => onChange(t.key)}>
        {t.label}<span className="fdb-tab-n">{t.n}</span>
      </button>
    ))}
  </div>
);

const BAND_DEFS = [["< 10K", 0, 10000], ["10–25K", 10000, 25000], ["25–50K", 25000, 50000], ["50–100K", 50000, 100000], ["100K+", 100000, Infinity]];
const AUTO_REFRESH_SECONDS = 60;

const Dashboard = ({ setPage }) => {
  // Filters (header selects, or click a chart / tier row) and the live-refresh state.
  const [period, setPeriod] = useState(12);
  const [tierF, setTierF] = useState(null);
  const [bandF, setBandF] = useState(null);
  const [catF, setCatF] = useState(null);
  const [promoTab, setPromoTab] = useState("All");
  const [moveTab, setMoveTab] = useState("All");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [syncedAt, setSyncedAt] = useState(() => new Date());
  const [now, setNow] = useState(() => new Date());
  const [syncing, setSyncing] = useState(false);
  const claimRows = useStore(s => s.claims), adjRows = useStore(s => s.adjustments), caseRows = useStore(s => s.cases), fraudRows = useStore(s => s.fraud), jobRows = useStore(s => s.jobs);
  const refresh = useCallback(async () => {
    setSyncing(true);
    try { await loadAll({ silent: true }); } finally { setSyncing(false); setSyncedAt(new Date()); }
  }, []);
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => {
    if (!autoRefresh) return undefined;
    const t = setInterval(refresh, AUTO_REFRESH_SECONDS * 1000);
    return () => clearInterval(t);
  }, [autoRefresh, refresh]);
  const nextIn = Math.max(0, AUTO_REFRESH_SECONDS - Math.floor((now - syncedAt) / 1000));
  const pickToggle = (set, cur) => v => set(cur === v ? null : v);

  const members = useStore(s => s.members), emdRows = useStore(s => s.emds), awards = useStore(s => s.awards);
  const partners = useStore(s => s.partners), campaignRows = useStore(s => s.campaigns), tierMoves = useStore(s => s.tierChanges), ledger = useStore(s => s.tx);
  const totalMembers = members.length;
  const activeMembers = members.filter(m => m.status==="Active").length;
  const totalMiles = members.reduce((s,m) => s+m.miles, 0);
  const openEMDs = emdRows.filter(e => e.status==="Issued").length;
  const activeAwards = awards.filter(a => a.status==="Active");
  const totalRedemptions = awards.reduce((s,a) => s+a.redemptions, 0);
  const activePartners = partners.filter(p => p.status==="Active").length;

  const tierDist = TIERS.map(t => {
    const ms = members.filter(m => m.tier===t);
    return { name:t, count:ms.length, miles:ms.reduce((s,m) => s+m.miles, 0), pct: Math.round(ms.length/totalMembers*100) };
  });
  const inBand = m => { const b = bandF && BAND_DEFS.find(x => x[0] === bandF); return !b || (m.miles >= b[1] && m.miles < b[2]); };
  const memberPool = members.filter(m => (!tierF || m.tier === tierF) && inBand(m));
  const memberFiltered = !!(tierF || bandF);
  const topMembers = [...memberPool].sort((a,b) => b.miles-a.miles).slice(0,5);
  const topAwards = [...awards].filter(a => !catF || a.category === catF).sort((a,b) => b.redemptions-a.redemptions).slice(0,6);
  const maxRedemptions = Math.max(1, ...topAwards.map(a => a.redemptions));
  const order = { Active:0, Upcoming:1 };
  const campaignsAll = [...campaignRows].sort((a,b) => (order[a.status] ?? 2) - (order[b.status] ?? 2));
  const promoTabs = [{ key: "All", label: "All", n: campaignsAll.length },
    ...[...new Set(campaignsAll.map(c => c.status))].map(st => ({ key: st, label: st, n: campaignsAll.filter(c => c.status === st).length }))];
  const campaigns = campaignsAll.filter(c => promoTab === "All" || c.status === promoTab);
  const isUp = t => TIERS.indexOf(t.to) > TIERS.indexOf(t.from);
  const movesAll = [...tierMoves].sort((a,b) => b.date.localeCompare(a.date));
  const moveTabs = [{ key: "All", label: "All", n: movesAll.length }, { key: "Upgrades", label: "Upgrades", n: movesAll.filter(isUp).length },
    { key: "Downgrades", label: "Downgrades", n: movesAll.filter(t => !isUp(t)).length }];
  const tierChanges = movesAll.filter(t => moveTab === "All" || (moveTab === "Upgrades") === isUp(t)).slice(0,5);
  // ── Analytics (from the FFP API's data) ──
  // Miles earned and redeemed per month, last 12 months ending this month.
  // The 12 complete months before this one (the current month is still running).
  // The number of months follows the Period filter (6, 12 or 24).
  const monthDates = Array.from({ length: period }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - period + i); return d; });
  const months = monthDates.map((d, i) => d.toLocaleDateString("en-GB", { month: "short" }) + (d.getMonth() === 0 || i === 0 ? ` ${String(d.getFullYear()).slice(2)}` : ""));
  // From the miles ledger: miles earned (flights, partners, bonuses) and redeemed per month.
  const monthKeys12 = monthDates.map(d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  const earned = monthKeys12.map(k => ledger.filter(t => t.at.startsWith(k) && ["Accrual", "Partner", "Bonus"].includes(t.type)).reduce((s, t) => s + t.miles, 0));
  const redeemed = monthKeys12.map(k => ledger.filter(t => t.at.startsWith(k) && t.type === "Redemption").reduce((s, t) => s - t.miles, 0));
  const earned12 = earned.reduce((s, v) => s + v, 0), redeemed12 = redeemed.reduce((s, v) => s + v, 0);
  const burnRate = earned12 ? redeemed12 / earned12 * 100 : 0;
  const bestMonth = earned.indexOf(Math.max(...earned));
  const growth = earned[0] ? (earned[earned.length - 1] / earned[0] - 1) * 100 : 0;
  // Redemptions by award category (from the award catalogue).
  const catMap = {};
  awards.forEach(a => { catMap[a.category] = (catMap[a.category] || 0) + a.redemptions; });
  const byCategory = Object.entries(catMap).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  // Members by miles balance band.
  const bandBase = members.filter(m => !tierF || m.tier === tierF);
  const bands = BAND_DEFS.map(([label, lo, hi]) => ({ label, value: bandBase.filter(m => m.miles >= lo && m.miles < hi).length }));
  // Enrolments per year (from join dates).
  const years = members.map(m => +m.joined.slice(0, 4));
  const enrol = [];
  for (let y = Math.min(...years); y <= Math.max(...years); y++) enrol.push({ label: String(y), value: years.filter(v => v === y).length });

  const today = new Date().toLocaleDateString("en-GB", { weekday:"long", year:"numeric", month:"long", day:"numeric" });
  const maxTier = Math.max(1, ...tierDist.map(x => x.count));
  const quick = [
    { label:"Work queue",       icon:Inbox,             page:"work-queue"       },
    { label:"Search members",   icon:Search,            page:"member-search"    },
    { label:"Approvals",        icon:ClipboardCheck,    page:"work-queue:claims" },
    { label:"Service cases",    icon:Headphones,        page:"cases"            },
    { label:"Earning rules",    icon:Calculator,        page:"earning-rules"    },
    { label:"Awards",           icon:Award,             page:"awards"           },
    { label:"Reports",          icon:FileBarChart,      page:"reports"          },
  ];
  const link = (label, page) => <button type="button" className="fdb-link" onClick={() => setPage(page)}>{label}</button>;

  // Work waiting for the team (as the bell, and Inventory's System Alerts panel).
  const alerts = [
    { label: "Missing-miles claims", n: claimRows.filter(c => c.status === "Pending").length, page: "work-queue:claims", icon: ClipboardCheck },
    { label: "Adjustments awaiting approval", n: adjRows.filter(x => x.status === "Pending").length, page: "work-queue:adjustments", icon: Scale },
    { label: "Service cases past target", n: caseRows.filter(caseOverdue).length, page: "cases", icon: Headphones },
    { label: "Open fraud alerts", n: fraudRows.filter(f => f.status === "Open").length, page: "fraud", icon: ShieldAlert },
    { label: "Failed jobs", n: jobRows.filter(j => j.lastStatus === "Failed").length, page: "jobs", icon: Workflow },
    { label: "Open EMDs", n: openEMDs, page: "emd", icon: Ticket },
  ];
  const alertTotal = alerts.reduce((s, x) => s + x.n, 0);
  const openCases = caseRows.filter(c => c.status !== "Resolved").length;

  // CSV of the members behind the Members section, with its filters applied.
  const exportCsv = () => {
    const esc = v => { const t = v == null ? "" : String(v); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
    const rows = [...memberPool].sort((x, y) => y.miles - x.miles).map(m => [m.id, m.first, m.last, m.tier, m.status, m.miles, m.joined].map(esc).join(","));
    const blob = new Blob([["Member ID,First name,Last name,Tier,Status,Miles,Joined", ...rows].join("\r\n")], { type: "text/csv;charset=utf-8" });
    const el = document.createElement("a");
    el.href = URL.createObjectURL(blob);
    el.download = `ffp-members-${new Date().toISOString().slice(0, 10)}${tierF ? "-" + tierF : ""}${bandF ? "-" + bandF.replace(/[^0-9A-Za-z+]/g, "") : ""}.csv`;
    el.click();
    setTimeout(() => URL.revokeObjectURL(el.href), 1000);
  };

  return (
    <div className="fdb">
      <header className="fdb-head">
        <div>
          <h1 className="fdb-title">Skystar overview</h1>
          <p className="fdb-sub">US-Bangla Airlines frequent flyer programme · {today}</p>
        </div>
        <div className="fdb-head-actions">
          <label className="fdb-filter" title="Months shown in the analytics">
            <CalendarRange size={15} />
            <select id="ffpPeriod" value={period} onChange={e => setPeriod(+e.target.value)} aria-label="Analytics period">
              <option value={6}>Last 6 months</option><option value={12}>Last 12 months</option><option value={24}>Last 24 months</option>
            </select>
          </label>
          <label className="fdb-filter" title="Filter the Members section by tier">
            <Crown size={15} />
            <select id="ffpTier" value={tierF ?? ""} onChange={e => setTierF(e.target.value || null)} aria-label="Filter members by tier">
              <option value="">All tiers</option>
              {TIERS.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
          <button type="button" className="fdb-btn" onClick={exportCsv} disabled={!memberPool.length} title="Download the members shown as CSV"><Download size={15} /> Export</button>
          <button type="button" className="fdb-btn" onClick={refresh} disabled={syncing}><RefreshCw size={15} className={syncing ? "fdb-spin" : ""} /> Refresh</button>
          <button type="button" className="fdb-btn" onClick={() => setPage("create-member")}><UserPlus size={15} /> Enrol member</button>
          <button type="button" className="fdb-btn primary" onClick={() => setPage("member-search")}><Search size={15} /> Find member</button>
        </div>
      </header>

      <div className="fdb-ticker" role="status">
        <button type="button" className="fdb-tick" onClick={() => setPage("member-search")}><Users size={14} />Active members <b>{activeMembers}</b></button>
        <button type="button" className="fdb-tick" onClick={() => setPage("work-queue")}><Inbox size={14} />Work queue <b className={alertTotal ? "warn" : ""}>{alertTotal}</b></button>
        <button type="button" className="fdb-tick" onClick={() => setPage("work-queue:claims")}><ClipboardCheck size={14} />Pending claims <b>{alerts[0].n}</b></button>
        <button type="button" className="fdb-tick" onClick={() => setPage("cases")}><Headphones size={14} />Open cases <b>{openCases}</b></button>
        <button type="button" className="fdb-tick" onClick={() => setPage("fraud")}><ShieldAlert size={14} />Fraud alerts <b className={alerts[3].n ? "warn" : ""}>{alerts[3].n}</b></button>
        <span className="fdb-tick"><Activity size={14} />Burn rate <b>{burnRate.toFixed(0)}%</b></span>
        <span className="fdb-tick"><Clock size={14} />Last sync <b className="fdb-mono">{syncedAt.toLocaleTimeString("en-GB")}</b></span>
        <button type="button" className={`fdb-live${autoRefresh ? " on" : ""}`} onClick={() => setAutoRefresh(v => !v)} title="Switch automatic refresh on or off">
          <span className="fdb-live-dot" />{autoRefresh ? `Auto-refresh ${nextIn}s` : "Auto-refresh off"}
        </button>
      </div>

      <DbSection title="Programme">
        <div className="fdb-kpis">
          <DbStat icon={Users} label="Members" value={totalMembers} sub={`${activeMembers} active · ${totalMembers - activeMembers} inactive`} onClick={() => setPage("member-search")} />
          <DbStat icon={Coins} label="Miles in accounts" value={fmtMiles(totalMiles)} sub={`${fmtMiles(Math.round(totalMiles / totalMembers))} per member on average`} />
          <DbStat icon={Gift} label="Active awards" value={activeAwards.length} sub={`${awards.length} in the catalogue`} onClick={() => setPage("awards")} />
          <DbStat icon={Ticket} label="Open EMDs" value={openEMDs} sub={openEMDs ? "Awaiting action" : "Nothing pending"} warn={openEMDs > 0} onClick={() => setPage("emd")} />
          <DbStat icon={Briefcase} label="Active partners" value={activePartners} sub="Earn and burn" onClick={() => setPage("partners")} />
        </div>
      </DbSection>

      <DbSection title="Analytics" aside={`Last ${period} full months · from the miles ledger · click a chart to filter`}>
        <div className="fdb-grid fdb-grid-3-2">
          <DbPanel title="Miles earned and redeemed" meta="Per month">
            <div className="fdb-figures">
              <div><span>Earned</span><strong>{compact(earned12)}</strong></div>
              <div><span>Redeemed</span><strong>{compact(redeemed12)}</strong></div>
              <div><span>Burn rate</span><strong>{burnRate.toFixed(0)}%</strong></div>
              <div><span>Earn growth</span><strong className={growth >= 0 ? "up" : "down"}>{growth >= 0 ? "+" : "−"}{Math.abs(growth).toFixed(0)}%</strong></div>
            </div>
            <TrendChart labels={months} unit=" mi"
              series={[{ name: "Earned", values: earned }, { name: "Redeemed", values: redeemed }]} />
            <p className="fdb-insight">Best month was <strong>{months[bestMonth]}</strong> with {earned[bestMonth].toLocaleString()} miles earned. The gap between the lines is the growth in outstanding miles.</p>
          </DbPanel>
          <DbPanel title="Redemptions by category" meta={`${totalRedemptions.toLocaleString()} total`}>
            <Donut data={byCategory} centerLabel="redemptions" onSelect={pickToggle(setCatF, catF)} selected={catF} />
            <p className="fdb-insight">
              <strong>{byCategory[0].label}</strong> and <strong>{byCategory[1].label}</strong> account for {Math.round((byCategory[0].value + byCategory[1].value) / totalRedemptions * 100)}% of redemptions.
              {" "}{byCategory[byCategory.length - 1].label} is the least used at {Math.round(byCategory[byCategory.length - 1].value / totalRedemptions * 100)}%.
            </p>
          </DbPanel>
        </div>
        <div className="fdb-grid fdb-grid-1-1">
          <DbPanel title="Members by miles balance" meta={`${bandBase.length} ${tierF ? tierF + " " : ""}members`}>
            <ColumnChart data={bands} integer format={n => String(Math.round(n))} onSelect={pickToggle(setBandF, bandF)} selected={bandF}
              tip={d => <><strong>{d.label} miles</strong><span>{d.value} member{d.value === 1 ? "" : "s"}</span><span className="fch-tip-muted">Click to {bandF === d.label ? "clear" : "filter"} members</span></>} />
          </DbPanel>
          <DbPanel title="Enrolments by year" meta="Current members">
            <ColumnChart data={enrol} integer format={n => String(Math.round(n))}
              tip={d => <><strong>{d.label}</strong><span>{d.value} member{d.value === 1 ? "" : "s"} joined</span></>} />
          </DbPanel>
        </div>
      </DbSection>

      <DbSection title="Members">
        {(memberFiltered || catF) && (
          <div className="fdb-chips">
            <span className="fdb-muted">Filtered by</span>
            {tierF && <button type="button" className="fdb-chip" onClick={() => setTierF(null)}>{tierF} tier<X size={13} /></button>}
            {bandF && <button type="button" className="fdb-chip" onClick={() => setBandF(null)}>{bandF} miles<X size={13} /></button>}
            {catF && <button type="button" className="fdb-chip" onClick={() => setCatF(null)}>{catF} awards<X size={13} /></button>}
            {memberFiltered && <span className="fdb-muted">{memberPool.length} of {totalMembers} members</span>}
            <button type="button" className="fdb-link" onClick={() => { setTierF(null); setBandF(null); setCatF(null); }}>Clear all</button>
          </div>
        )}
        <div className="fdb-grid fdb-grid-3-2">
          <DbPanel title="Tier distribution" meta={`${totalMembers} members · click a tier to filter`}>
            <div className="fdb-tier-strip" role="img" aria-label={tierDist.map(t => `${t.name} ${t.count}`).join(", ")}>
              {tierDist.filter(t => t.count).map(t => (
                <span key={t.name} title={`${t.name}: ${t.count} members (${t.pct}%)`} style={{ flexGrow:t.count, background:TIER_COLORS[t.name].border }} />
              ))}
            </div>
            <div className="fdb-rows">
              <div className="fdb-row fdb-row-head"><span>Tier</span><span>Miles held</span><span>Members</span><span>Share</span></div>
              {tierDist.map(t => (
                <div key={t.name} role="button" tabIndex={0} className={`fdb-row clickable${tierF === t.name ? " on" : ""}${tierF && tierF !== t.name ? " dim" : ""}`}
                  title={`${t.name}: ${t.count} members, ${t.miles.toLocaleString()} miles · click to ${tierF === t.name ? "clear" : "filter"}`}
                  onClick={() => setTierF(tierF === t.name ? null : t.name)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setTierF(tierF === t.name ? null : t.name); } }}>
                  <span className="fdb-row-fill" style={{ width:`${t.count / maxTier * 100}%`, "--c":TIER_COLORS[t.name].border }} />
                  <span className="fdb-row-name"><i style={{ background:TIER_COLORS[t.name].border }} />{t.name}</span>
                  <span className="fdb-muted">{fmtMiles(t.miles)}</span>
                  <span className="fdb-num">{t.count}</span>
                  <span className="fdb-muted">{t.pct}%</span>
                </div>
              ))}
            </div>
          </DbPanel>

          <DbPanel title="Top members by miles" meta={memberFiltered ? [tierF, bandF && `${bandF} mi`].filter(Boolean).join(" · ") : undefined} action={link("View all", "member-search")} flush>
            <table className="fdb-table">
              <tbody>
                {topMembers.length === 0 && <tr><td className="fdb-empty">No members match the filter</td></tr>}
                {topMembers.map((m, i) => (
                  <tr key={m.id}>
                    <td className="fdb-muted fdb-rank">{i + 1}</td>
                    <td>
                      <div className="fdb-person">
                        <span className="fdb-avatar">{m.first[0]}{m.last[0]}</span>
                        <span><strong>{m.first} {m.last}</strong><small>{m.id}</small></span>
                      </div>
                    </td>
                    <td><TierBadge tier={m.tier} /></td>
                    <td className="fdb-right fdb-num">{m.miles.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DbPanel>
        </div>

        <div className="fdb-grid fdb-grid-1-1">
          <DbPanel title="Most redeemed awards" meta={catF ? `${catF} only` : `${totalRedemptions.toLocaleString()} redemptions`}>
            <div className="fdb-rows">
              {topAwards.map(a => (
                <div key={a.id} className="fdb-row fdb-row-award" title={`${a.name}: ${a.redemptions.toLocaleString()} redemptions · ${a.miles.toLocaleString()} miles`}>
                  <span className="fdb-row-fill" style={{ width:`${a.redemptions / maxRedemptions * 100}%` }} />
                  <span className="fdb-row-name">{a.name}<small>{a.category} · {a.miles.toLocaleString()} mi</small></span>
                  <span className="fdb-num">{a.redemptions.toLocaleString()}</span>
                  <span className="fdb-muted">{Math.round(a.redemptions / totalRedemptions * 100)}%</span>
                </div>
              ))}
            </div>
          </DbPanel>

          <DbPanel title="Promotions" action={link("Manage", "campaigns")} flush>
            <DbTabs tabs={promoTabs} value={promoTab} onChange={setPromoTab} />
            <table className="fdb-table">
              <thead><tr><th>Promotion</th><th>Tiers</th><th>Period</th><th>Status</th></tr></thead>
              <tbody>
                {campaigns.map(c => (
                  <tr key={c.id}>
                    <td><strong>{c.name}</strong><small className="fdb-block">{c.desc}</small></td>
                    <td className="fdb-muted">{c.tiers}</td>
                    <td className="fdb-muted fdb-nowrap">{fmtDay(c.startDate)} – {fmtDay(c.endDate)}</td>
                    <td><span className={`fdb-status s-${c.status.toLowerCase()}`}><span className="fdb-dot" />{c.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DbPanel>
        </div>
      </DbSection>

      <DbSection title="Activity">
        <div className="fdb-grid fdb-grid-3-1">
          <DbPanel title="Recent tier changes" action={link("Full history", "tier-history")} flush>
            <DbTabs tabs={moveTabs} value={moveTab} onChange={setMoveTab} />
            <table className="fdb-table">
              <thead><tr><th>Member</th><th>Change</th><th>Reason</th><th>By</th><th className="fdb-right">Date</th></tr></thead>
              <tbody>
                {tierChanges.map((t, i) => {
                  const up = TIERS.indexOf(t.to) > TIERS.indexOf(t.from);
                  return (
                    <tr key={i}>
                      <td><strong>{t.name}</strong><small className="fdb-block">{t.member}</small></td>
                      <td className="fdb-nowrap">
                        <span className={`fdb-delta ${up ? "up" : "down"}`}>{up ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}</span>
                        {t.from} → {t.to}
                      </td>
                      <td className="fdb-muted">{t.reason}</td>
                      <td className="fdb-muted">{t.admin}</td>
                      <td className="fdb-muted fdb-right fdb-nowrap">{fmtDay(t.date)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </DbPanel>

          <div className="fdb-stack">
            <DbPanel title="Needs attention" meta={alertTotal ? `${alertTotal} open` : "All clear"} flush>
              <ul className="fdb-alerts">
                {alerts.filter(x => x.n > 0).map(x => (
                  <li key={x.page}>
                    <button type="button" onClick={() => setPage(x.page)}>
                      <span className="fdb-alert-icon"><x.icon size={15} /></span><span>{x.label}</span><b>{x.n}</b><ChevronRight size={15} className="fdb-chev" />
                    </button>
                  </li>
                ))}
                {alertTotal === 0 && <li className="fdb-alert-clear"><AllClear size={16} /> Nothing waiting for the team</li>}
              </ul>
            </DbPanel>
            <DbPanel title="Shortcuts" flush>
              <ul className="fdb-shortcuts">
                {quick.map(q => (
                  <li key={q.page}>
                    <button type="button" onClick={() => setPage(q.page)}>
                      <q.icon size={16} /><span>{q.label}</span><ChevronRight size={15} className="fdb-chev" />
                    </button>
                  </li>
                ))}
              </ul>
            </DbPanel>
          </div>
        </div>
      </DbSection>
    </div>
  );
};

// ─── TRANSACTION HISTORY MODAL ────────────────────────────────────────────────
const generateMemberHistory = (id) => {
  const seed = (parseInt(id.replace(/\D/g,"")) % 10) || 5;
  return {
    earnHistory: [
      { date:`2025-12-${String(14-(seed%3)).padStart(2,"0")}`, time:"18:00", type:"Flight Earning",   miles:5400+seed*10,  flight:`UB${200+seed}`, route:"LHR→JFK",  class:"Business", ticket:`TKT08115A`,    pnr:`UBR1004` },
      { date:"2025-12-05",                                     time:"10:00", type:"Credit Adjustment",miles:1500,          flight:"N/A",            route:"Missing Miles Claim", class:"N/A", ticket:`TKT08115A`, pnr:`UBR1004` },
      { date:`2025-11-${String(29-(seed%2)).padStart(2,"0")}`, time:"14:30", type:"Partner Bonus",    miles:800+seed*50,   flight:"N/A",            route:"Bank Credit Card", class:"N/A", ticket:"N/A",        pnr:`PNR882${seed}` },
      { date:`2025-11-${String(20-(seed%4)).padStart(2,"0")}`, time:"12:00", type:"Flight Earning",   miles:2000+seed*50,  flight:`UB${500+seed}`,  route:"DAC→DEL",  class:"Economy", ticket:`TKT0811${seed}`, pnr:`UBR${500+seed}` },
    ],
    spendHistory: [
      { date:"2025-11-29", time:"14:30", type:"Redemption", miles:10200+seed*50, item:"Redeemed Flight Ticket",   ref:`RDM102984`,    pnr:`UBR3004`,    ticketNumber:`TKT9004` },
      { date:"2025-08-05", time:"09:00", type:"Redemption", miles:5000,          item:"Lounge Access Voucher",    ref:`RDM0950${seed}`,pnr:"N/A",       ticketNumber:"N/A" },
    ],
    adminHistory: [
      { date:"2025-10-02", time:"11:20", miles:3500+seed*20, reason:"Service Recovery Credit (Delayed Flight)", flight:`UB${400+seed}`, ticket:`TKT09200${seed}`, pnr:`UBR${5000+seed}`, adminId:`ADM00${4+seed%5}`, adminName:"Admin Alpha" },
      { date:"2025-07-15", time:"16:00", miles:-1000,        reason:"Miles Expiry Debit",                       flight:"N/A",           ticket:"N/A",              pnr:"N/A",             adminId:`ADM00${1+seed%3}`, adminName:"Admin Beta" },
    ],
  };
};


// ─── PAGES ───────────────────────────────────────────────────────────────────


const MemberDetails = ({ member, setPage }) => {
  const [tab, setTab] = useState("overview");
  const [milesModal, setMilesModal] = useState(false);
  const [claimOpen, setClaimOpen] = useState(false);
  const [milesForm, setMilesForm] = useState({ amount:"", type:"Credit (Add Miles)", note:"", flight:"" });
  const [memberData, setMemberData] = useState(member);
  const [toast, setToast] = useState(null);
  const [suspendModal, setSuspendModal] = useState(false);
  const [tierModal, setTierModal] = useState(false);
  const [newTier, setNewTier] = useState("");
  const [tierReason, setTierReason] = useState("");

  const showToast = (msg, type="success") => { setToast({ msg, type }); setTimeout(() => setToast(null), 3000); };

  if (!memberData) return (
    <div style={{ textAlign:"center", padding:80 }}>
      <div style={{ fontSize:48, marginBottom:16 }}>🔍</div>
      <p style={{ color:T.textLight }}>No member selected. <button onClick={() => setPage("member-search")} style={{ color:T.primary, background:"none", border:"none", cursor:"pointer", fontWeight:600 }}>Go to Member Search</button></p>
    </div>
  );

  const c = TIER_COLORS[memberData.tier] || TIER_COLORS.Blue;
  const levelRows = useStore(s => s.levels);
  const curLevel = levelRows.find(l => l.name===memberData.tier) || levelRows[0];
  const nextLevel = levelRows[levelRows.findIndex(l=>l.name===memberData.tier)+1];
  const pct = nextLevel ? Math.min(100, Math.round((memberData.miles - curLevel.minMiles)/(curLevel.maxMiles - curLevel.minMiles)*100)) : 100;
  // The member's lines from the shared miles ledger (the same data as the Transactions page), with a running balance.
  const ledger = useStore(s => s.tx);
  const live = useStore(s => s.members.find(m => m.id === memberData.id));
  useEffect(() => { if (live) setMemberData(d => ({ ...d, miles:live.miles, tier:live.tier, status:live.status })); }, [live]);
  const PROFILE_FIELDS = ["first","last","email","phone","dob","nationality","passport"];
  const [profile, setProfile] = useState(() => Object.fromEntries(PROFILE_FIELDS.map(k => [k, (live || member || {})[k] || ""])));
  const PREFS = [["Email Newsletters","Receive program updates via email",true],["SMS Alerts","Flight and miles notifications",true],["Partner Offers","Receive third-party partner offers",false],["Miles Expiry Reminders","Alert before miles expire",true],["Tier Upgrade Notifications","Notify when close to next tier",true],["Promotional Campaigns","Include in promotional campaigns",true]];
  const [prefs, setPrefs] = useState(() => Object.fromEntries(PREFS.map(([label,,def]) => [label, (live?.preferences || {})[label] ?? def])));
  const saveProfile = () => actions.updateMember(memberData.id, profile).then(ok => { if (ok) setMemberData(d => ({ ...d, ...profile })); });
  const savePrefs = () => actions.updateMember(memberData.id, { preferences: prefs });
  const balanceNow = live?.miles ?? memberData.miles;
  const txHistory = (() => {
    let bal = balanceNow;
    return ledger.filter(t => t.member === memberData.id).map(t => {
      const row = { date:t.at.slice(0, 10), type:t.miles > 0 ? "Earn" : t.type === "Redemption" ? "Redeem" : t.type, desc:t.source, ref:t.id, miles:t.miles, balance:bal };
      bal -= t.miles; return row;
    });
  })();

  const tierHistory = useStore(s => s.tierChanges).filter(h => h.member === memberData.id);

  const handleMilesSubmit = () => {
    if (!milesForm.amount) return;
    // Same rules as the Adjustments page: posts to the ledger, or waits for a second approver above the limit.
    actions.requestAdjustment({ member:memberData.id, direction:milesForm.type.includes("Debit") ? "Debit" : "Credit", miles:Math.abs(+milesForm.amount),
      reason:"Correction", note:[milesForm.note, milesForm.flight && `Flight ${milesForm.flight}`].filter(Boolean).join(" · ") || "Added from member details" });
    setMilesModal(false);
    setMilesForm({ amount:"", type:"Credit (Add Miles)", note:"", flight:"" });
  };

  const handleToggleSuspend = () => {
    actions.setMemberStatus(memberData.id, memberData.status==="Suspended"?"Active":"Suspended", "From member details");
    setSuspendModal(false);
    showToast(`Member account ${memberData.status==="Suspended"?"reactivated":"suspended"}`, memberData.status==="Suspended"?"success":"warning");
  };

  const handleTierChange = () => {
    if (!newTier || !tierReason) return;
    actions.setMemberTier(memberData.id, newTier, tierReason);
    setTierModal(false);
    showToast(`Tier changed to ${newTier}`);
  };

  return (
    <div>
      {toast && <Toast msg={toast.msg} type={toast.type} />}

      {/* Breadcrumb */}
      <div style={{ marginBottom:16, display:"flex", alignItems:"center", gap:10 }}>
        <button onClick={() => setPage("member-search")} style={{ background:"var(--primary-light)", border:`1px solid ${T.border}`, borderRadius:8, padding:"6px 14px", cursor:"pointer", color:T.primary, fontSize:13, fontWeight:600 }}>← Back to Search</button>
        <span style={{ color:T.textLight, fontSize:13 }}>/ {memberData.first} {memberData.last} / {memberData.id}</span>
      </div>

      {/* Hero Card */}
      <Card style={{ padding:22, marginBottom:14, background:`linear-gradient(135deg,${c.bg},#fff)`, border:`1.5px solid ${c.border}40` }}>
        <div style={{ display:"flex", gap:18, alignItems:"center", flexWrap:"wrap" }}>
          <div style={{ width:58, height:58, borderRadius:"50%", background:c.border, display:"flex", alignItems:"center", justifyContent:"center", fontSize:20, color:"#fff", fontWeight:800, flexShrink:0 }}>
            {memberData.first[0]}{memberData.last[0]}
          </div>
          <div style={{ flex:1 }}>
            <div style={{ display:"flex", alignItems:"center", gap:9, marginBottom:6, flexWrap:"wrap" }}>
              <span style={{ fontSize:17, fontWeight:800, color:T.text }}>{memberData.first} {memberData.last}</span>
              <TierBadge tier={memberData.tier} />
              <StatusBadge status={memberData.status} />
            </div>
            <div style={{ display:"flex", gap:18, flexWrap:"wrap" }}>
              {[["📧",memberData.email],["📱",memberData.phone],["✈️",memberData.miles.toLocaleString()+" miles"],["🌍",memberData.nationality],["🆔",memberData.id]].map(([ic,val]) => (
                <span key={val} style={{ fontSize:12, color:T.textMid }}>{ic} {val}</span>
              ))}
            </div>
          </div>
          <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
            <Btn icon="➕" onClick={() => setMilesModal(true)}>Add / Use Miles</Btn>
            <Btn variant="secondary" icon="🧾" onClick={() => setClaimOpen(true)}>Missing Miles</Btn>
            <Btn variant="secondary" icon="🔄" onClick={() => setTierModal(true)}>Change Tier</Btn>
            <Btn variant="secondary" icon="✏️">Edit Profile</Btn>
            <Btn variant={memberData.status==="Suspended"?"success":"danger"} icon={memberData.status==="Suspended"?"✅":"⛔"} onClick={() => setSuspendModal(true)}>
              {memberData.status==="Suspended"?"Reactivate":"Suspend"}
            </Btn>
          </div>
        </div>
      </Card>

      {/* Tabs */}
      <Tabs tabs={["overview","transaction history","tier history","contact info","preferences"]} active={tab} onChange={setTab} />

      {tab==="overview" && (
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
          <Card style={{ padding:20 }}>
            <div style={{ fontSize:13, fontWeight:700, color:T.primary, marginBottom:12 }}>Miles Summary</div>
            {[["Current Balance",memberData.miles.toLocaleString()+" miles"],["Earned (YTD)","28,400"],["Redeemed (YTD)","15,000"],["Expiring in 90 days","5,000"],["Lifetime Miles","280,200"]].map(([k,v]) => (
              <div key={k} style={{ display:"flex", justifyContent:"space-between", padding:"7px 0", borderBottom:`1px solid var(--bg-page)` }}>
                <span style={{ color:T.textMid, fontSize:13 }}>{k}</span>
                <span style={{ fontWeight:700, color:T.text, fontSize:13 }}>{v}</span>
              </div>
            ))}
          </Card>
          <Card style={{ padding:20 }}>
            <div style={{ fontSize:13, fontWeight:700, color:T.primary, marginBottom:12 }}>Tier Progress</div>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
              <span style={{ fontSize:12, color:T.textMid }}>Progress to {nextLevel ? nextLevel.name : "Maximum"}</span>
              <span style={{ fontSize:12, fontWeight:700, color:c.text }}>{pct}%</span>
            </div>
            <div style={{ height:10, borderRadius:99, background:"var(--primary-light)", marginBottom:12 }}>
              <div style={{ height:"100%", width:`${pct}%`, background:c.border, borderRadius:99 }} />
            </div>
            {nextLevel && <div style={{ fontSize:12, color:T.textMid, marginBottom:12, textAlign:"center" }}>
              <strong style={{ color:T.primary }}>{(nextLevel.minMiles - memberData.miles).toLocaleString()} miles</strong> more to reach {nextLevel.name}
            </div>}
            {[["Tier",memberData.tier],["Miles Range",`${curLevel.minMiles.toLocaleString()}–${curLevel.maxMiles.toLocaleString()}`],["Bonus Rate",curLevel.bonus],["Lounge",curLevel.lounge?"✅ Yes":"❌ No"],["Free Upgrades/yr",curLevel.upgrades],["Extra Baggage",curLevel.extraBaggage]].map(([k,v]) => (
              <div key={k} style={{ display:"flex", justifyContent:"space-between", padding:"6px 0", borderBottom:`1px solid var(--bg-page)` }}>
                <span style={{ color:T.textMid, fontSize:12 }}>{k}</span>
                <span style={{ fontWeight:600, color:T.text, fontSize:12 }}>{v}</span>
              </div>
            ))}
          </Card>
        </div>
      )}

      {tab==="transaction history" && (
        <Card>
          <div style={{ padding:"12px 16px", borderBottom:`1px solid ${T.border}`, display:"flex", justifyContent:"space-between", alignItems:"center", background:"#f7fbff", borderRadius:"14px 14px 0 0" }}>
            <span style={{ fontSize:13, fontWeight:700, color:T.primary }}>📊 Transaction History</span>
            <div style={{ display:"flex", gap:8 }}>
              <Btn size="sm" variant="ghost" icon="⬇️">Export</Btn>
              <Btn size="sm" onClick={() => setMilesModal(true)}>+ Add / Use Miles</Btn>
            </div>
          </div>
          <Table columns={[
            { key:"date",    label:"Date" },
            { key:"type",    label:"Type",        render:v => <Badge color={v==="Earn"?"#16a34a":v==="Redeem"?"#dc2626":"#d97706"}>{v}</Badge> },
            { key:"desc",    label:"Description" },
            { key:"ref",     label:"Reference",   render:v => <span style={{ fontFamily:"monospace", fontSize:11, color:T.textLight }}>{v}</span> },
            { key:"miles",   label:"Miles",       render:v => <span style={{ fontWeight:700, fontSize:13, color:v>0?"#16a34a":"#dc2626" }}>{v>0?"+":""}{v.toLocaleString()}</span> },
            { key:"balance", label:"Balance",     render:v => v > 0 ? <strong>{v.toLocaleString()}</strong> : "–" },
          ]} data={txHistory} />
        </Card>
      )}

      {tab==="tier history" && (
        <Card>
          <div style={{ padding:"12px 16px", borderBottom:`1px solid ${T.border}`, display:"flex", justifyContent:"space-between", alignItems:"center", background:"#f7fbff", borderRadius:"14px 14px 0 0" }}>
            <span style={{ fontSize:13, fontWeight:700, color:T.primary }}>🏷️ Tier Change History</span>
            <Btn size="sm" variant="secondary" onClick={() => setTierModal(true)}>Change Tier</Btn>
          </div>
          {tierHistory.length === 0 ? (
            <div style={{ padding:"48px", textAlign:"center", color:T.textLight, fontStyle:"italic" }}>No tier changes recorded for this member</div>
          ) : (
            <Table columns={[
              { key:"from",   label:"Previous Tier", render:v => <TierBadge tier={v} /> },
              { key:"to",     label:"New Tier",      render:v => <TierBadge tier={v} /> },
              { key:"date",   label:"Date" },
              { key:"reason", label:"Reason" },
              { key:"admin",  label:"Changed By" },
            ]} data={tierHistory} />
          )}
        </Card>
      )}

      {tab==="contact info" && (
        <Card style={{ padding:24 }}>
          <div style={{ fontSize:13, fontWeight:700, color:T.primary, marginBottom:16 }}>Contact & Personal Information</div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
            {[["first","First Name"],["last","Last Name"],["email","Email Address"],["phone","Phone Number"],["dob","Date of Birth","date"],["nationality","Nationality"],["passport","Passport Number"]].map(([k, label, type]) => (
              <Input key={k} label={label} type={type || "text"} value={profile[k]} onChange={e => setProfile(p => ({ ...p, [k]: e.target.value }))} />
            ))}
          </div>
          <div style={{ marginTop:16, display:"flex", gap:9 }}>
            <Btn icon="💾" onClick={saveProfile}>Save Changes</Btn>
            <Btn variant="secondary" onClick={() => setProfile(Object.fromEntries(PROFILE_FIELDS.map(k => [k, (live || memberData)[k] || ""])))}>Cancel</Btn>
          </div>
        </Card>
      )}

      {tab==="preferences" && (
        <Card style={{ padding:24 }}>
          <div style={{ fontSize:13, fontWeight:700, color:T.primary, marginBottom:16 }}>Communication & Program Preferences</div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
            {PREFS.map(([label,desc,def]) => (
              <label key={label} style={{ display:"flex", alignItems:"flex-start", gap:10, cursor:"pointer", padding:"12px 14px", borderRadius:10, border:`1px solid ${T.border}`, background:"#f7fbff" }}>
                <input type="checkbox" checked={!!prefs[label]} onChange={e => setPrefs(p => ({ ...p, [label]: e.target.checked }))} style={{ marginTop:3 }} />
                <div>
                  <div style={{ fontSize:13, fontWeight:600, color:T.text }}>{label}</div>
                  <div style={{ fontSize:11, color:T.textLight }}>{desc}</div>
                </div>
              </label>
            ))}
          </div>
          <div style={{ marginTop:16 }}>
            <Btn icon="💾" onClick={savePrefs}>Save Preferences</Btn>
          </div>
        </Card>
      )}

      {/* Missing-miles claim: goes to Work Queue → Missing-miles claims for review */}
      {claimOpen && <ClaimForm member={memberData.id} onClose={() => setClaimOpen(false)} />}

      {/* Add / Use Miles Modal */}
      <Modal open={milesModal} onClose={() => setMilesModal(false)} title="Add / Use Miles">
        <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
          <div style={{ padding:"10px 14px", background:"#f0f8ff", borderRadius:10, border:`1px solid ${T.border}`, fontSize:13 }}>
            <strong>{memberData.first} {memberData.last}</strong> · {memberData.id} · Current Balance: <strong style={{ color:T.primary }}>{memberData.miles.toLocaleString()} miles</strong>
          </div>
          <Input label="Miles Amount" icon="✈️" placeholder="e.g. 5000" value={milesForm.amount} onChange={e => setMilesForm({...milesForm,amount:e.target.value})} />
          <Select label="Transaction Type" value={milesForm.type} onChange={e => setMilesForm({...milesForm,type:e.target.value})}
            options={["Credit (Add Miles)","Debit (Remove Miles)","Bonus Miles","Correction","Partner Miles","Promo Miles"]} />
          <Input label="Flight Number (Optional)" icon="✈️" placeholder="e.g. BS401" value={milesForm.flight} onChange={e => setMilesForm({...milesForm,flight:e.target.value})} />
          <Input label="Reference / Note" icon="📝" placeholder="e.g. Flight BS401 correction" value={milesForm.note} onChange={e => setMilesForm({...milesForm,note:e.target.value})} />
          {milesForm.amount && (
            <div style={{ padding:"8px 12px", background:milesForm.type.includes("Debit")?"#fef2f2":"#f0fdf4", borderRadius:9, border:`1px solid ${milesForm.type.includes("Debit")?"#fecaca":"#bbf7d0"}`, fontSize:12 }}>
              New balance will be: <strong>{(memberData.miles + (milesForm.type.includes("Debit") ? -Math.abs(+milesForm.amount) : +milesForm.amount)).toLocaleString()} miles</strong>
            </div>
          )}
          <div style={{ display:"flex", gap:9, marginTop:4 }}>
            <Btn onClick={handleMilesSubmit}>Confirm Transaction</Btn>
            <Btn variant="secondary" onClick={() => setMilesModal(false)}>Cancel</Btn>
          </div>
        </div>
      </Modal>

      {/* Suspend Modal */}
      <Modal open={suspendModal} onClose={() => setSuspendModal(false)} title={memberData.status==="Suspended"?"Reactivate Member":"Suspend Member"} width={440}>
        <div style={{ textAlign:"center", padding:"12px 0" }}>
          <div style={{ fontSize:40, marginBottom:12 }}>{memberData.status==="Suspended"?"✅":"⛔"}</div>
          <p style={{ color:T.textMid, fontSize:14, marginBottom:20 }}>
            Are you sure you want to <strong>{memberData.status==="Suspended"?"reactivate":"suspend"}</strong> <strong>{memberData.first} {memberData.last}</strong>'s account?
          </p>
          <div style={{ display:"flex", gap:9, justifyContent:"center" }}>
            <Btn variant={memberData.status==="Suspended"?"success":"danger"} onClick={handleToggleSuspend}>{memberData.status==="Suspended"?"Yes, Reactivate":"Yes, Suspend"}</Btn>
            <Btn variant="secondary" onClick={() => setSuspendModal(false)}>Cancel</Btn>
          </div>
        </div>
      </Modal>

      {/* Change Tier Modal */}
      <Modal open={tierModal} onClose={() => setTierModal(false)} title="Manual Tier Change" width={440}>
        <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
          <div style={{ padding:"10px 14px", background:"#f0f8ff", borderRadius:10, border:`1px solid ${T.border}`, fontSize:13 }}>
            Current tier: <TierBadge tier={memberData.tier} /> → Change to:
          </div>
          <div>
            <label style={{ fontSize:11, fontWeight:700, color:T.textMid, letterSpacing:"0.05em", textTransform:"uppercase", display:"block", marginBottom:8 }}>New Tier</label>
            <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
              {TIERS.filter(t => t !== memberData.tier).map(t => {
                const tc = TIER_COLORS[t];
                return (
                  <button key={t} onClick={() => setNewTier(t)} style={{
                    padding:"7px 14px", borderRadius:9, border:`2px solid ${newTier===t?tc.border:T.border}`,
                    background:newTier===t?tc.bg:"#fff", color:newTier===t?tc.text:T.textMid,
                    fontWeight:newTier===t?700:500, cursor:"pointer", fontSize:12, transition:"all 0.15s",
                  }}>{t}</button>
                );
              })}
            </div>
          </div>
          <Input label="Reason for Change" icon="📝" placeholder="e.g. Manual adjustment by supervisor"
            value={tierReason} onChange={e => setTierReason(e.target.value)} />
          <div style={{ display:"flex", gap:9 }}>
            <Btn onClick={handleTierChange} disabled={!newTier || !tierReason}>Confirm Change</Btn>
            <Btn variant="secondary" onClick={() => setTierModal(false)}>Cancel</Btn>
          </div>
        </div>
      </Modal>
    </div>
  );
};


const CreateMember = ({ setPage }) => {
  const [f, setF] = useState({ first:"", last:"", email:"", phone:"", dob:"", nationality:"", tier:"Blue", passport:"", gender:"" });
  const [success, setSuccess] = useState(null);
  const [errors, setErrors] = useState({});
  const set = (k,v) => setF(p => ({...p,[k]:v}));

  const validate = () => {
    const e = {};
    if (!f.first) e.first = true;
    if (!f.last)  e.last  = true;
    if (!f.email || !f.email.includes("@")) e.email = true;
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = () => {
    if(validate()) actions.createMember(f).then(m => { if (m) setSuccess(m); });
  };

  if(success) return (
    <Card style={{ padding:48, textAlign:"center", maxWidth:500, margin:"0 auto" }}>
      <div style={{ fontSize:56, marginBottom:16 }}>✅</div>
      <h2 style={{ color:T.primary, marginBottom:8 }}>Member Successfully Created!</h2>
      <div style={{ background:"#f0f8ff", borderRadius:12, padding:16, marginBottom:20, border:`1px solid ${T.border}` }}>
        <div style={{ fontSize:22, fontWeight:800, color:T.primary, fontFamily:"monospace" }}>{success.id}</div>
        <div style={{ fontSize:14, color:T.textMid, marginTop:4 }}>{success.first} {success.last} · <TierBadge tier={success.tier} /></div>
      </div>
      <p style={{ color:T.textMid, marginBottom:24, fontSize:13 }}>Welcome email and membership card dispatched within 24 hours.</p>
      <div style={{ display:"flex", gap:10, justifyContent:"center" }}>
        <Btn onClick={() => { setSuccess(null); setF({ first:"",last:"",email:"",phone:"",dob:"",nationality:"",tier:"Blue",passport:"",gender:"" }); }}>Create Another</Btn>
        <Btn variant="secondary" onClick={() => setPage("member-search")}>Go to Search</Btn>
      </div>
    </Card>
  );

  return (
    <div>
      <SectionHeader title="Create New FFP Member" subtitle="Enroll a new passenger into the Skystar Frequent Flyer Programme" />
      <div style={{ display:"grid", gridTemplateColumns:"2fr 1fr", gap:16, alignItems:"start" }}>
        <Card style={{ padding:24 }}>
          <div style={{ fontSize:13, fontWeight:700, color:T.primary, marginBottom:16 }}>Personal Information</div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
            {[
              ["First Name *","first","👤","First name"],
              ["Last Name *","last","👤","Last name"],
              ["Email Address *","email","📧","email@example.com"],
              ["Phone Number","phone","📱","+880-17X-XXXXXXX"],
            ].map(([label,key,icon,ph]) => (
              <div key={key}>
                <Input label={label} icon={icon} placeholder={ph} value={f[key]} onChange={e => set(key,e.target.value)}
                  style={{ borderColor: errors[key] ? "#dc2626" : undefined }} />
                {errors[key] && <div style={{ fontSize:11, color:"#dc2626", marginTop:3 }}>This field is required</div>}
              </div>
            ))}
            <Input label="Date of Birth" icon="🎂" type="date" value={f.dob} onChange={e => set("dob",e.target.value)} />
            <Select label="Gender" value={f.gender} onChange={e => set("gender",e.target.value)}
              options={[{value:"",label:"Select gender"},{value:"Male",label:"Male"},{value:"Female",label:"Female"},{value:"Other",label:"Other"}]} />
            <Input label="Nationality" icon="🌍" placeholder="e.g. Bangladeshi" value={f.nationality} onChange={e => set("nationality",e.target.value)} />
            <Input label="Passport No." icon="🛂" placeholder="e.g. AB1234567" value={f.passport} onChange={e => set("passport",e.target.value)} />
          </div>

          <div style={{ marginTop:18, paddingTop:16, borderTop:`1px solid ${T.border}` }}>
            <div style={{ fontSize:13, fontWeight:700, color:T.primary, marginBottom:12 }}>Initial Tier Assignment</div>
            <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
              {TIERS.map(t => {
                const tc = TIER_COLORS[t];
                return (
                  <button key={t} onClick={() => set("tier",t)} style={{
                    padding:"8px 16px", borderRadius:10, border:`2px solid ${f.tier===t?tc.border:T.border}`,
                    background:f.tier===t?tc.bg:"#fff", color:f.tier===t?tc.text:T.textMid,
                    fontWeight:f.tier===t?700:500, cursor:"pointer", fontSize:12, transition:"all 0.15s",
                  }}>{t}</button>
                );
              })}
            </div>
          </div>
          <div style={{ marginTop:18, display:"flex", gap:9 }}>
            <Btn icon="✅" onClick={submit}>Create Member</Btn>
            <Btn variant="secondary" onClick={() => setPage("member-search")}>Cancel</Btn>
          </div>
        </Card>

        <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
          <Card style={{ padding:18 }}>
            <div style={{ fontSize:13, fontWeight:700, color:T.primary, marginBottom:12 }}>Enrollment Options</div>
            {[["Welcome Email","Send welcome package to member",true],["Welcome Miles","500 bonus miles on enrollment",true],["Newsletter","Subscribe to program updates",true],["Partner Offers","Share with partner network",false],["SMS Notifications","Enable SMS alerts",true]].map(([label,desc,def]) => (
              <label key={label} style={{ display:"flex", alignItems:"flex-start", gap:9, marginBottom:11, cursor:"pointer" }}>
                <input type="checkbox" defaultChecked={def} style={{ marginTop:2 }} />
                <div>
                  <div style={{ fontSize:12, fontWeight:600, color:T.text }}>{label}</div>
                  <div style={{ fontSize:11, color:T.textLight }}>{desc}</div>
                </div>
              </label>
            ))}
          </Card>
          <Card style={{ padding:14, background:"#f0f8ff" }}>
            <div style={{ fontSize:11, fontWeight:700, color:T.primary, marginBottom:5 }}>ℹ️ AUTO-GENERATION</div>
            <div style={{ fontSize:11, color:T.textMid, lineHeight:1.6 }}>Member ID and loyalty card will be auto-generated. Physical card dispatched within 5–7 business days.</div>
          </Card>
        </div>
      </div>
    </div>
  );
};

// LEVEL CONFIG
const LevelConfig = () => {
  const [levels, setLevels]       = useCollection("levels");
  const [editing, setEditing]     = useState(null);
  const [editData, setEditData]   = useState({});
  const [addModal, setAddModal]   = useState(false);
  const [delModal, setDelModal]   = useState(null);
  const [toast, setToast]         = useState(null);
  const showToast = (msg, type="success") => { setToast({ msg, type }); setTimeout(() => setToast(null), 3500); };

  const BLANK_LEVEL = { name:"", minMiles:0, maxMiles:0, bonus:"0%", lounge:false, priority:false, upgrades:0, extraBaggage:"0kg", companions:0 };
  const [newLevel, setNewLevel]   = useState(BLANK_LEVEL);
  const [newErrors, setNewErrors] = useState({});

  const icons = { Titanium:"💎", Platinum:"🏆", Gold:"⭐", Silver:"🥈", Blue:"🔵" };
  const getIcon  = (name) => icons[name] || "🏅";
  const getColor = (name) => TIER_COLORS[name] || { bg:"#f0f4ff", text:"#4338ca", border:"#6366f1" };

  const saveEdit = () => {
    setLevels(levels.map(lv => lv.name === editing ? editData : lv));
    setEditing(null);
    showToast(`✅ "${editData.name}" tier saved successfully`);
  };

  const validateNew = () => {
    const e = {};
    if (!newLevel.name.trim())          e.name     = "Tier name is required";
    if (levels.find(l => l.name.toLowerCase() === newLevel.name.toLowerCase())) e.name = "Tier name already exists";
    if (!newLevel.minMiles && newLevel.minMiles !== 0) e.minMiles = "Required";
    if (!newLevel.maxMiles)             e.maxMiles = "Required";
    if (+newLevel.maxMiles <= +newLevel.minMiles) e.maxMiles = "Must be greater than Min Miles";
    if (!newLevel.bonus.trim())         e.bonus    = "Required";
    setNewErrors(e);
    return Object.keys(e).length === 0;
  };

  const addLevel = () => {
    if (!validateNew()) return;
    const sorted = [...levels, { ...newLevel, minMiles:+newLevel.minMiles, maxMiles:+newLevel.maxMiles, upgrades:+newLevel.upgrades, companions:+newLevel.companions }]
      .sort((a,b) => a.minMiles - b.minMiles);
    setLevels(sorted);
    setAddModal(false);
    setNewLevel(BLANK_LEVEL);
    setNewErrors({});
    showToast(`✅ New tier "${newLevel.name}" added successfully`);
  };

  const confirmDelete = (name) => {
    setLevels(levels.filter(l => l.name !== name));
    setDelModal(null);
    showToast(`🗑 "${name}" tier deleted`, "warning");
  };

  const inputS = { width:"100%", padding:"8px 10px", border:"1px solid #ced4da", borderRadius:5, fontSize:13, boxSizing:"border-box", fontFamily:"inherit" };
  const labelS = { display:"block", fontSize:11, fontWeight:700, color:T.primary, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:5 };
  const errS   = (k) => newErrors[k] ? <div style={{ fontSize:11, color:"#dc3545", marginTop:2 }}>{newErrors[k]}</div> : null;

  return (
    <div>
      {toast && <Toast msg={toast.msg} type={toast.type} />}

      <div style={{ background:"#fff", borderRadius:15, boxShadow:"0 10px 30px rgba(0,0,0,0.08)", padding:28 }}>

        {/* Page title bar */}
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:22, borderBottom:"1px solid #e9ecef", paddingBottom:16 }}>
          <div>
            <h2 style={{ margin:"0 0 4px", color:"var(--primary)", fontSize:22 }}>⚙️ Level Configuration</h2>
            <p style={{ margin:0, fontSize:13, color:"#6c757d" }}>Configure tier thresholds, mileage bands and member benefits for the Skystar FFP</p>
          </div>
          <div style={{ display:"flex", gap:10 }}>
            <button onClick={() => setAddModal(true)} style={{ padding:"9px 18px", background:"#28a745", color:"#fff", border:"none", borderRadius:6, cursor:"pointer", fontSize:13, fontWeight:700, display:"flex", alignItems:"center", gap:6 }}>
              ➕ Add New Level
            </button>
            <button onClick={() => showToast("✅ All level changes published successfully")} style={{ padding:"9px 18px", background:"var(--primary)", color:"#fff", border:"none", borderRadius:6, cursor:"pointer", fontSize:13, fontWeight:700, display:"flex", alignItems:"center", gap:6 }}>
              📤 Publish Changes
            </button>
          </div>
        </div>

        {/* Summary strip */}
        <div style={{ display:"flex", gap:14, flexWrap:"wrap", marginBottom:20 }}>
          {[
            { label:"Total Tiers",   value:levels.length,                                                  color:"var(--primary-mid)"  },
            { label:"With Lounge",   value:levels.filter(l=>l.lounge).length,                              color:"#28a745"  },
            { label:"With Priority", value:levels.filter(l=>l.priority).length,                            color:"#fd7e14"  },
            { label:"Max Bonus",     value:levels.reduce((mx,l) => parseInt(l.bonus)>mx ? parseInt(l.bonus) : mx,0)+"%", color:"#6f42c1" },
          ].map(s => (
            <div key={s.label} style={{ background:"#f8f9fa", border:`1px solid #e9ecef`, borderLeft:`4px solid ${s.color}`, borderRadius:8, padding:"12px 18px", flex:1, minWidth:140 }}>
              <div style={{ fontSize:11, fontWeight:700, color:"#6c757d", textTransform:"uppercase", marginBottom:4 }}>{s.label}</div>
              <div style={{ fontSize:24, fontWeight:800, color:s.color }}>{s.value}</div>
            </div>
          ))}
        </div>

        {/* Level Cards */}
        <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
          {levels.map((l, idx) => {
            const c = getColor(l.name);
            const isEditing = editing === l.name;
            return (
              <div key={l.name} style={{ background:"#fff", border:`1px solid #e9ecef`, borderLeft:`5px solid ${c.border}`, borderRadius:10, padding:20, boxShadow:"0 2px 8px rgba(0,0,0,0.04)" }}>
                {isEditing ? (
                  /* ── EDIT MODE ── */
                  <div>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
                      <h3 style={{ margin:0, color:"var(--primary)", fontSize:16 }}>✏️ Editing: <span style={{ color:c.text }}>{l.name}</span> Tier</h3>
                      <span style={{ fontSize:11, color:"#6c757d" }}>Changes are not published until you click Publish Changes</span>
                    </div>
                    <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))", gap:14, marginBottom:14 }}>
                      {[["Tier Name","name","text"],["Min Miles","minMiles","number"],["Max Miles","maxMiles","number"],["Bonus Rate","bonus","text"],["Free Upgrades/yr","upgrades","number"],["Extra Baggage","extraBaggage","text"],["Companion Passes","companions","number"]].map(([lbl,key,type]) => (
                        <div key={key}>
                          <label style={labelS}>{lbl}</label>
                          <input type={type} value={editData[key]} onChange={e => setEditData({...editData,[key]:type==="number"?+e.target.value:e.target.value})} style={inputS}
                            onFocus={e=>e.target.style.borderColor="var(--primary-mid)"} onBlur={e=>e.target.style.borderColor="#ced4da"} />
                        </div>
                      ))}
                    </div>
                    <div style={{ display:"flex", gap:20, marginBottom:16 }}>
                      {[["Lounge Access","lounge"],["Priority Check-in","priority"],["Companion Upgrades","companionUpgrades"]].map(([lbl,key]) => (
                        <label key={key} style={{ display:"flex", alignItems:"center", gap:7, fontSize:13, cursor:"pointer", color:"#495057" }}>
                          <input type="checkbox" checked={!!editData[key]} onChange={e => setEditData({...editData,[key]:e.target.checked})} style={{ width:15, height:15 }} />
                          {lbl}
                        </label>
                      ))}
                    </div>
                    <div style={{ display:"flex", gap:10, paddingTop:14, borderTop:"1px solid #e9ecef" }}>
                      <button onClick={saveEdit} style={{ padding:"8px 18px", background:"#28a745", color:"#fff", border:"none", borderRadius:5, cursor:"pointer", fontSize:13, fontWeight:700 }}>💾 Save Changes</button>
                      <button onClick={() => setEditing(null)} style={{ padding:"8px 18px", background:"#f8f9fa", color:"#495057", border:"1px solid #ced4da", borderRadius:5, cursor:"pointer", fontSize:13, fontWeight:600 }}>✕ Cancel</button>
                    </div>
                  </div>
                ) : (
                  /* ── VIEW MODE ── */
                  <div style={{ display:"flex", alignItems:"flex-start", gap:16 }}>
                    <div style={{ width:46, height:46, borderRadius:12, background:c.bg, display:"flex", alignItems:"center", justifyContent:"center", fontSize:22, border:`2px solid ${c.border}40`, flexShrink:0 }}>
                      {getIcon(l.name)}
                    </div>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:8, flexWrap:"wrap" }}>
                        <span style={{ fontSize:16, fontWeight:800, color:c.text }}>{l.name}</span>
                        <span style={{ padding:"2px 10px", borderRadius:20, background:c.bg, color:c.text, fontSize:11, fontWeight:700, border:`1px solid ${c.border}50` }}>{l.bonus} Bonus</span>
                        {l.lounge    && <span style={{ padding:"2px 10px", borderRadius:20, background:"#e0f2fe", color:"#0369a1", fontSize:11, fontWeight:700 }}>🛋 Lounge</span>}
                        {l.priority  && <span style={{ padding:"2px 10px", borderRadius:20, background:"#f0fdf4", color:"#166534", fontSize:11, fontWeight:700 }}>⚡ Priority</span>}
                      </div>
                      <div style={{ display:"flex", gap:28, flexWrap:"wrap" }}>
                        {[
                          ["Miles Range", `${(+l.minMiles).toLocaleString()} - ${(+l.maxMiles).toLocaleString()}`],
                          ["Free Upgrades/yr", l.upgrades],
                          ["Extra Baggage",    l.extraBaggage],
                          ["Companion Passes", l.companions],
                        ].map(([k,v]) => (
                          <div key={k}>
                            <div style={{ fontSize:10, fontWeight:700, color:"#adb5bd", textTransform:"uppercase", letterSpacing:"0.07em", marginBottom:2 }}>{k}</div>
                            <div style={{ fontSize:13, fontWeight:700, color:"#343a40" }}>{v}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div style={{ display:"flex", gap:8, flexShrink:0 }}>
                      <button onClick={() => { setEditing(l.name); setEditData({...l}); }} style={{ padding:"7px 14px", background:"#fff3cd", color:"#856404", border:"1px solid #ffc107", borderRadius:5, cursor:"pointer", fontSize:12, fontWeight:600 }}>✏️ Edit</button>
                      <button onClick={() => setDelModal(l.name)} style={{ padding:"7px 14px", background:"#f8d7da", color:"#721c24", border:"1px solid #f5c2c7", borderRadius:5, cursor:"pointer", fontSize:12, fontWeight:600 }}>🗑 Delete</button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── ADD NEW LEVEL MODAL ── */}
      <Modal open={addModal} onClose={() => { setAddModal(false); setNewLevel(BLANK_LEVEL); setNewErrors({}); }} title="➕ Add New FFP Level" width={600}>
        <div style={{ fontSize:13, color:"#6c757d", marginBottom:18 }}>Define a new membership tier for the Skystar Frequent Flyer Programme.</div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
          <div style={{ gridColumn:"1/-1" }}>
            <label style={labelS}>Tier Name <span style={{ color:"#dc3545" }}>*</span></label>
            <input type="text" placeholder="e.g. Elite, Emerald, Jade..." value={newLevel.name}
              onChange={e=>setNewLevel({...newLevel,name:e.target.value})}
              style={{ ...inputS, borderColor:newErrors.name?"#dc3545":"#ced4da" }}
              onFocus={e=>e.target.style.borderColor="var(--primary-mid)"} onBlur={e=>e.target.style.borderColor=newErrors.name?"#dc3545":"#ced4da"} />
            {errS("name")}
          </div>
          {[["Min Miles *","minMiles","number"],["Max Miles *","maxMiles","number"],["Bonus Rate *","bonus","text"],["Free Upgrades/yr","upgrades","number"],["Extra Baggage","extraBaggage","text"],["Companion Passes","companions","number"]].map(([lbl,key,type]) => (
            <div key={key}>
              <label style={labelS}>{lbl}</label>
              <input type={type} placeholder={key==="bonus"?"e.g. 50%":key==="extraBaggage"?"e.g. 10kg":"0"}
                value={newLevel[key]}
                onChange={e=>setNewLevel({...newLevel,[key]:type==="number"?e.target.value:e.target.value})}
                style={{ ...inputS, borderColor:newErrors[key]?"#dc3545":"#ced4da" }}
                onFocus={e=>e.target.style.borderColor="var(--primary-mid)"} onBlur={e=>e.target.style.borderColor=newErrors[key]?"#dc3545":"#ced4da"} />
              {errS(key)}
            </div>
          ))}
        </div>
        <div style={{ display:"flex", gap:24, margin:"18px 0" }}>
          {[["Lounge Access","lounge"],["Priority Check-in","priority"],["Companion Upgrades","companionUpgrades"]].map(([lbl,key]) => (
            <label key={key} style={{ display:"flex", alignItems:"center", gap:8, fontSize:13, cursor:"pointer", color:"#495057" }}>
              <input type="checkbox" checked={!!newLevel[key]} onChange={e=>setNewLevel({...newLevel,[key]:e.target.checked})} style={{ width:15, height:15 }} />
              {lbl}
            </label>
          ))}
        </div>
        <div style={{ padding:"12px 16px", background:"#fff3cd", borderRadius:8, border:"1px solid #ffc107", fontSize:12, color:"#856404", marginBottom:18 }}>
          ⚠️ The new tier will be automatically sorted by Miles range. Ensure Mile ranges do not overlap with existing tiers.
        </div>
        <div style={{ display:"flex", gap:10 }}>
          <button onClick={addLevel} style={{ padding:"10px 20px", background:"#28a745", color:"#fff", border:"none", borderRadius:6, cursor:"pointer", fontSize:13, fontWeight:700 }}>✅ Create Level</button>
          <button onClick={() => { setAddModal(false); setNewLevel(BLANK_LEVEL); setNewErrors({}); }} style={{ padding:"10px 20px", background:"#f8f9fa", color:"#495057", border:"1px solid #ced4da", borderRadius:6, cursor:"pointer", fontSize:13, fontWeight:600 }}>Cancel</button>
        </div>
      </Modal>

      {/* ── DELETE CONFIRM MODAL ── */}
      <Modal open={!!delModal} onClose={() => setDelModal(null)} title="Delete Tier" width={400}>
        <div style={{ textAlign:"center", padding:"12px 0" }}>
          <div style={{ fontSize:44, marginBottom:12 }}>🗑</div>
          <p style={{ color:"#495057", fontSize:14, marginBottom:8 }}>Are you sure you want to delete the <strong style={{ color:"#dc3545" }}>{delModal}</strong> tier?</p>
          <p style={{ color:"#6c757d", fontSize:12, marginBottom:24 }}>This action cannot be undone. Members currently on this tier may be affected.</p>
          <div style={{ display:"flex", gap:10, justifyContent:"center" }}>
            <button onClick={() => confirmDelete(delModal)} style={{ padding:"9px 20px", background:"#dc3545", color:"#fff", border:"none", borderRadius:6, cursor:"pointer", fontSize:13, fontWeight:700 }}>Yes, Delete</button>
            <button onClick={() => setDelModal(null)} style={{ padding:"9px 20px", background:"#f8f9fa", color:"#495057", border:"1px solid #ced4da", borderRadius:6, cursor:"pointer", fontSize:13, fontWeight:600 }}>Cancel</button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

// AWARD MANAGEMENT -- full functional with pagination + edit
const Awards = () => {

  const [awards, setAwards] = useCollection("awards");
  const [pg, setPg]         = useState(1); const PER = 6;
  const [catFilter, setCat] = useState("");
  const [statusFilter, setSt]= useState("");
  const [search, setSearch] = useState("");
  const [modal, setModal]   = useState(false);
  const [editModal, setEdit]= useState(null);
  const [toast, setToast]   = useState(null);
  const showToast = (msg, type="success") => { setToast({msg,type}); setTimeout(()=>setToast(null),3000); };

  const BLANK = { name:"", miles:"", category:"Flight", validDays:"365", status:"Active", eligibleTiers:[] };
  const [f, setF] = useState(BLANK);

  const CATS = [...new Set(awards.map(a=>a.category))];

  const filtered = awards.filter(a=>
    (!catFilter    || a.category===catFilter) &&
    (!statusFilter || a.status===statusFilter) &&
    (!search       || a.name.toLowerCase().includes(search.toLowerCase()) || a.id.toLowerCase().includes(search.toLowerCase()))
  );
  const paged = filtered.slice((pg-1)*PER, pg*PER);

  const toggle = (id) => { setAwards(awards.map(a=>a.id===id?{...a,status:a.status==="Active"?"Inactive":"Active"}:a)); showToast("Award status updated"); };

  const addAward = () => {
    if (!f.name || !f.miles) return;
    setAwards([{ id:nextCode(awards, "AWD"), ...f, miles:+f.miles, validDays:+f.validDays, redemptions:0, eligibleTiers:f.eligibleTiers.length?f.eligibleTiers:TIERS }, ...awards]);
    setModal(false); setF(BLANK); showToast("Award created");
  };

  const updateAward = () => {
    setAwards(awards.map(a=>a.id===editModal.id?{...a,...f,miles:+f.miles,validDays:+f.validDays,eligibleTiers:f.eligibleTiers.length?f.eligibleTiers:TIERS}:a));
    setEdit(null); setF(BLANK); showToast("Award updated");
  };

  const openEdit = (a) => { setEdit(a); setF({...a}); };

  const CAT_COL = { Flight:"var(--primary)", Upgrade:"#16a34a", Hotel:"#d97706", Car:"#059669", Lounge:"#0ea5e9", Baggage:"#dc2626", Transfer:"#8b5cf6", Service:"#e11d48" };

  const AwardForm = () => (
    <div style={{display:"flex",flexDirection:"column",gap:14}}>
      <Input label="Award Name *" placeholder="e.g. Free Economy Ticket" value={f.name} onChange={e=>setF({...f,name:e.target.value})} />
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
        <Input label="Miles Required *" placeholder="e.g. 25000" value={f.miles} onChange={e=>setF({...f,miles:e.target.value})} />
        <Input label="Valid (days)"     placeholder="e.g. 365"   value={f.validDays} onChange={e=>setF({...f,validDays:e.target.value})} />
        <Select label="Category" value={f.category} onChange={e=>setF({...f,category:e.target.value})} options={["Flight","Upgrade","Hotel","Car","Lounge","Baggage","Transfer","Service","Other"]} />
        <Select label="Status"   value={f.status}   onChange={e=>setF({...f,status:e.target.value})}   options={["Active","Inactive"]} />
      </div>
      <div style={{fontSize:11,fontWeight:700,color:T.textMid,textTransform:"uppercase",letterSpacing:"0.05em"}}>Eligible Tiers</div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        {TIERS.map(t=>{
          const tc=TIER_COLORS[t]; const sel=f.eligibleTiers.includes(t);
          return <button key={t} onClick={()=>setF({...f,eligibleTiers:sel?f.eligibleTiers.filter(x=>x!==t):[...f.eligibleTiers,t]})} style={{padding:"5px 12px",borderRadius:8,border:`1.5px solid ${sel?tc.border:T.border}`,background:sel?tc.bg:"#fff",color:sel?tc.text:T.textLight,fontWeight:sel?700:400,cursor:"pointer",fontSize:12}}>{t}</button>;
        })}
      </div>
    </div>
  );

  return (
    <div>
      {toast && <Toast msg={toast.msg} type={toast.type} />}
      <SectionHeader title="Award Management" subtitle="Manage the reward catalog available for member redemption"
        action={<Btn icon="➕" onClick={()=>{setF(BLANK);setModal(true);}}>New Award</Btn>} />

      <div style={{display:"flex",gap:12,flexWrap:"wrap",marginBottom:16}}>
        {[["Total",awards.length,"🏆","#d97706"],["Active",awards.filter(a=>a.status==="Active").length,"✅","#16a34a"],["Inactive",awards.filter(a=>a.status==="Inactive").length,"⏸","#6b7280"],["Total Redeemed",awards.reduce((s,a)=>s+a.redemptions,0).toLocaleString(),"🎁",T.primary]].map(([l,v,i,c])=>(
          <StatCard key={l} label={l} value={v} icon={i} color={c} />
        ))}
      </div>

      <Card style={{padding:"12px 16px",marginBottom:14}}>
        <div style={{display:"grid",gridTemplateColumns:"2fr 1fr 1fr auto",gap:12,alignItems:"flex-end"}}>
          <Input icon="🔍" placeholder="Search award name or ID..." value={search} onChange={e=>{setSearch(e.target.value);setPg(1);}} />
          <Select label="Category" value={catFilter} onChange={e=>{setCat(e.target.value);setPg(1);}} options={[{value:"",label:"All Categories"},...CATS.map(c=>({value:c,label:c}))]} />
          <Select label="Status"   value={statusFilter} onChange={e=>{setSt(e.target.value);setPg(1);}} options={[{value:"",label:"All Status"},{value:"Active",label:"Active"},{value:"Inactive",label:"Inactive"}]} />
          <Btn variant="secondary" onClick={()=>{setSearch("");setCat("");setSt("");setPg(1);}}>↺</Btn>
        </div>
      </Card>

      <Card>
        <Table columns={[
          { key:"id",       label:"ID",        render:v=><span style={{fontFamily:"monospace",color:T.primary,fontWeight:700,fontSize:11}}>{v}</span> },
          { key:"name",     label:"Award Name" },
          { key:"category", label:"Category",  render:v=><Badge color={CAT_COL[v]||T.primary}>{v}</Badge> },
          { key:"miles",    label:"Miles Req.", render:v=><strong>{v.toLocaleString()}</strong> },
          { key:"validDays",label:"Valid (days)" },
          { key:"eligibleTiers",label:"Tiers", render:v=><span style={{fontSize:11,color:T.textMid}}>{v.join(", ")}</span> },
          { key:"redemptions",label:"Redeemed", render:v=>v.toLocaleString() },
          { key:"status",   label:"Status",    render:v=><StatusBadge status={v} /> },
          { key:"id",       label:"Actions",   render:(v,r)=>(
            <div style={{display:"flex",gap:5}}>
              <Btn size="sm" variant="warning" onClick={()=>openEdit(r)}>Edit</Btn>
              <Btn size="sm" variant={r.status==="Active"?"danger":"success"} onClick={()=>toggle(r.id)}>
                {r.status==="Active"?"Disable":"Enable"}
              </Btn>
            </div>
          )},
        ]} data={paged} />
        <Pagination page={pg} total={filtered.length} perPage={PER} onChange={setPg} />
      </Card>

      <Modal open={modal} onClose={()=>setModal(false)} title="🏆 Create New Award" width={580}>
        <AwardForm />
        <div style={{display:"flex",gap:9,marginTop:16,paddingTop:14,borderTop:"1px solid #e9ecef"}}>
          <Btn onClick={addAward}>Create Award</Btn>
          <Btn variant="secondary" onClick={()=>setModal(false)}>Cancel</Btn>
        </div>
      </Modal>

      <Modal open={!!editModal} onClose={()=>setEdit(null)} title={`✏️ Edit Award -- ${editModal?.id}`} width={580}>
        <AwardForm />
        <div style={{display:"flex",gap:9,marginTop:16,paddingTop:14,borderTop:"1px solid #e9ecef"}}>
          <Btn onClick={updateAward}>Save Changes</Btn>
          <Btn variant="secondary" onClick={()=>setEdit(null)}>Cancel</Btn>
        </div>
      </Modal>
    </div>
  );
};

// REDEMPTION RULES -- full functional with pagination + edit
const RedemptionRules = () => {

  const [rules, setRules]   = useCollection("redemptionRules");
  const [pg, setPg]         = useState(1); const PER = 6;
  const [typeFilter, setType]= useState("");
  const [statusF, setStatusF]= useState("");
  const [search, setSearch] = useState("");
  const [modal, setModal]   = useState(false);
  const [editModal, setEdit]= useState(null);
  const [delModal, setDel]  = useState(null);
  const [toast, setToast]   = useState(null);
  const showToast = (msg, type="success") => { setToast({msg,type}); setTimeout(()=>setToast(null),3000); };

  const BLANK = { name:"", type:"Flight", ratio:"", minMiles:"", expiry:"Never", status:"Active", priority:1, description:"" };
  const [f, setF] = useState(BLANK);

  const TYPES = ["Flight","Hotel","Car","Hybrid","Lounge","Baggage","Service","Transfer"];
  const TYPE_COL = { Flight:"#0ea5e9", Hotel:"#d97706", Car:"#059669", Hybrid:"#8b5cf6", Lounge:"var(--primary)", Baggage:"#dc2626", Service:"#16a34a", Transfer:"#e11d48" };

  const filtered = rules.filter(r=>
    (!typeFilter || r.type===typeFilter) &&
    (!statusF    || r.status===statusF) &&
    (!search     || r.name.toLowerCase().includes(search.toLowerCase()) || r.id.toLowerCase().includes(search.toLowerCase()))
  );
  const paged = filtered.slice((pg-1)*PER, pg*PER);

  const toggle = (id) => { setRules(rules.map(r=>r.id===id?{...r,status:r.status==="Active"?"Inactive":"Active"}:r)); showToast("Rule status updated"); };

  const addRule = () => {
    if (!f.name || !f.ratio) return;
    setRules([...rules, { id:nextCode(rules, "RR"), ...f, minMiles:+f.minMiles }]);
    setModal(false); setF(BLANK); showToast("Redemption rule created");
  };

  const updateRule = () => {
    setRules(rules.map(r=>r.id===editModal.id?{...r,...f,minMiles:+f.minMiles}:r));
    setEdit(null); setF(BLANK); showToast("Rule updated");
  };

  const confirmDel = () => { setRules(rules.filter(r=>r.id!==delModal)); setDel(null); showToast("Rule deleted","warning"); };

  const openEdit = (r) => { setEdit(r); setF({...r}); };

  const inpS = { width:"100%", padding:"8px 10px", border:"1px solid #ced4da", borderRadius:5, fontSize:13, boxSizing:"border-box", fontFamily:"inherit" };
  const lblS = { display:"block", fontWeight:600, color:"var(--primary)", fontSize:12, marginBottom:5, textTransform:"uppercase", letterSpacing:"0.04em" };

  const RuleForm = () => (
    <div style={{display:"flex",flexDirection:"column",gap:14}}>
      <Input label="Rule Name *" placeholder="e.g. Standard Flight Redemption" value={f.name} onChange={e=>setF({...f,name:e.target.value})} />
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
        <div>
          <label style={lblS}>Type *</label>
          <select value={f.type} onChange={e=>setF({...f,type:e.target.value})} style={inpS}>
            {TYPES.map(t=><option key={t}>{t}</option>)}
          </select>
        </div>
        <Input label="Conversion Ratio *" placeholder="e.g. 1 mile = $0.01" value={f.ratio} onChange={e=>setF({...f,ratio:e.target.value})} />
        <Input label="Minimum Miles"  type="number" placeholder="e.g. 5000"  value={f.minMiles}  onChange={e=>setF({...f,minMiles:e.target.value})} />
        <Input label="Expiry Rule"    placeholder="e.g. Never / 12 months"  value={f.expiry}    onChange={e=>setF({...f,expiry:e.target.value})} />
        <Input label="Priority"       type="number" placeholder="1"          value={f.priority}  onChange={e=>setF({...f,priority:+e.target.value})} />
        <div>
          <label style={lblS}>Status</label>
          <select value={f.status} onChange={e=>setF({...f,status:e.target.value})} style={inpS}>
            <option>Active</option><option>Inactive</option>
          </select>
        </div>
      </div>
      <div>
        <label style={lblS}>Description / Notes</label>
        <textarea rows={2} placeholder="Rule details..." value={f.description||""} onChange={e=>setF({...f,description:e.target.value})} style={{...inpS,resize:"vertical"}}
          onFocus={e=>e.target.style.borderColor="var(--primary-mid)"} onBlur={e=>e.target.style.borderColor="#ced4da"} />
      </div>
    </div>
  );

  return (
    <div>
      {toast && <Toast msg={toast.msg} type={toast.type} />}
      <SectionHeader title="Redemption Rules" subtitle="Configure how miles are converted into rewards and benefits"
        action={<Btn icon="➕" onClick={()=>{setF(BLANK);setModal(true);}}>New Rule</Btn>} />

      <div style={{display:"flex",gap:12,flexWrap:"wrap",marginBottom:16}}>
        {[["Total Rules",rules.length,"📋",T.primary],["Active",rules.filter(r=>r.status==="Active").length,"✅","#16a34a"],["Inactive",rules.filter(r=>r.status==="Inactive").length,"⏸","#6b7280"],["Rule Types",[...new Set(rules.map(r=>r.type))].length,"🏷️","#d97706"]].map(([l,v,i,c])=>(
          <StatCard key={l} label={l} value={v} icon={i} color={c} />
        ))}
      </div>

      <Card style={{padding:"12px 16px",marginBottom:14}}>
        <div style={{display:"grid",gridTemplateColumns:"2fr 1fr 1fr auto",gap:12,alignItems:"flex-end"}}>
          <Input icon="🔍" placeholder="Search rule name or ID..." value={search} onChange={e=>{setSearch(e.target.value);setPg(1);}} />
          <Select label="Type"   value={typeFilter} onChange={e=>{setType(e.target.value);setPg(1);}} options={[{value:"",label:"All Types"},...TYPES.map(t=>({value:t,label:t}))]} />
          <Select label="Status" value={statusF}    onChange={e=>{setStatusF(e.target.value);setPg(1);}} options={[{value:"",label:"All Status"},{value:"Active",label:"Active"},{value:"Inactive",label:"Inactive"}]} />
          <Btn variant="secondary" onClick={()=>{setSearch("");setType("");setStatusF("");setPg(1);}}>↺</Btn>
        </div>
      </Card>

      <Card>
        <Table columns={[
          { key:"id",       label:"Rule ID",    render:v=><span style={{fontFamily:"monospace",color:T.primary,fontWeight:700,fontSize:11}}>{v}</span> },
          { key:"name",     label:"Rule Name" },
          { key:"type",     label:"Type",       render:v=><Badge color={TYPE_COL[v]||"#0ea5e9"}>{v}</Badge> },
          { key:"ratio",    label:"Conversion" },
          { key:"minMiles", label:"Min Miles",  render:v=>v.toLocaleString() },
          { key:"expiry",   label:"Expiry" },
          { key:"priority", label:"Priority",  render:v=><strong>P{v}</strong> },
          { key:"status",   label:"Status",    render:v=><StatusBadge status={v} /> },
          { key:"id",       label:"Actions",   render:(v,r)=>(
            <div style={{display:"flex",gap:5}}>
              <Btn size="sm" variant="warning" onClick={()=>openEdit(r)}>Edit</Btn>
              <Btn size="sm" variant={r.status==="Active"?"secondary":"success"} onClick={()=>toggle(r.id)}>{r.status==="Active"?"Disable":"Enable"}</Btn>
              <Btn size="sm" variant="danger" onClick={()=>setDel(r.id)}>Delete</Btn>
            </div>
          )},
        ]} data={paged} />
        <Pagination page={pg} total={filtered.length} perPage={PER} onChange={setPg} />
      </Card>

      <Modal open={modal} onClose={()=>setModal(false)} title="📋 Create Redemption Rule" width={580}>
        <RuleForm />
        <div style={{display:"flex",gap:9,marginTop:16,paddingTop:14,borderTop:"1px solid #e9ecef"}}>
          <Btn onClick={addRule}>Create Rule</Btn>
          <Btn variant="secondary" onClick={()=>setModal(false)}>Cancel</Btn>
        </div>
      </Modal>

      <Modal open={!!editModal} onClose={()=>setEdit(null)} title={`✏️ Edit Rule -- ${editModal?.id}`} width={580}>
        <RuleForm />
        <div style={{display:"flex",gap:9,marginTop:16,paddingTop:14,borderTop:"1px solid #e9ecef"}}>
          <Btn onClick={updateRule}>Save Changes</Btn>
          <Btn variant="secondary" onClick={()=>setEdit(null)}>Cancel</Btn>
        </div>
      </Modal>

      <Modal open={!!delModal} onClose={()=>setDel(null)} title="Delete Rule" width={380}>
        <div style={{textAlign:"center",padding:"12px 0"}}>
          <div style={{fontSize:44,marginBottom:12}}>🗑</div>
          <p style={{color:"#495057",marginBottom:24}}>Delete rule <strong style={{color:"#dc3545"}}>{delModal}</strong>? This cannot be undone.</p>
          <div style={{display:"flex",gap:9,justifyContent:"center"}}>
            <Btn variant="danger" onClick={confirmDel}>Yes, Delete</Btn>
            <Btn variant="secondary" onClick={()=>setDel(null)}>Cancel</Btn>
          </div>
        </div>
      </Modal>
    </div>
  );
};

// EMD MANAGEMENT -- matching EMDManagement.html + CreateEMD.html exactly

const EMDManagement = () => {
  const [emds, setEmds]               = useCollection("emds");
  const [issueModal, setIssueModal]   = useState(false);
  const [editModal, setEditModal]     = useState(null);   // emd object to edit
  const [viewModal, setViewModal]     = useState(null);   // emd object to view
  const [custModal, setCustModal]     = useState(false);  // customer search inside issue form
  const [toast, setToast]             = useState(null);
  const showToast = (msg, type="success") => { setToast({ msg, type }); setTimeout(() => setToast(null), 3500); };

  // Search filters
  const [fEmd,      setFEmd]      = useState("");
  const [fStatus,   setFStatus]   = useState("");
  const [fPassenger,setFPassenger]= useState("");
  const [fPnr,      setFPnr]      = useState("");
  const [filtered,  setFiltered]  = useState(emds);

  // Issue / Edit form
  const BLANK_F = { type:"", points:"", memberId:"", pnr:"", passenger:"", ticketNumber:"", reason:"", validityStart:"", validityEnd:"" };
  const [f, setF]     = useState(BLANK_F);
  const [fErr, setFErr] = useState({});

  // Customer search inside modal
  const [custQ,    setCustQ]    = useState({ name:"", id:"", email:"", phone:"" });
  const [custRes,  setCustRes]  = useState([]);
  const [custShown,setCustShown]= useState(false);

  const performSearch = () => {
    const r = emds.filter(e =>
      (!fEmd      || e.emdNumber.includes(fEmd.toUpperCase()) || e.memberId.includes(fEmd.toUpperCase())) &&
      (!fStatus   || e.status === fStatus) &&
      (!fPassenger|| e.passenger.toLowerCase().includes(fPassenger.toLowerCase())) &&
      (!fPnr      || e.pnr.includes(fPnr.toUpperCase()))
    ).sort((a,b) => new Date(b.issuedDate) - new Date(a.issuedDate));
    setFiltered(r);
  };

  const clearSearch = () => { setFEmd(""); setFStatus(""); setFPassenger(""); setFPnr(""); setFiltered(emds); };

  // Keep filtered in sync when emds change
  const refreshFiltered = (newEmds) => {
    setFiltered([...newEmds].sort((a,b) => new Date(b.issuedDate) - new Date(a.issuedDate)));
  };

  const validateForm = () => {
    const e = {};
    if (!f.type)       e.type       = "Required";
    if (!f.points)     e.points     = "Required";
    if (!f.memberId)   e.memberId   = "Required";
    if (!f.pnr)        e.pnr        = "Required";
    if (!f.passenger)  e.passenger  = "Required";
    setFErr(e);
    return Object.keys(e).length === 0;
  };

  const handleIssue = () => {
    if (!validateForm()) return;
    const newEmd = {
      id: nextNum(emds),
      emdNumber: "EMD-" + new Date().getFullYear() + "-" + String(nextNum(emds)).padStart(6, "0"),
      ...f, points: +f.points, status: "Issued",
      issuedDate: new Date().toISOString().slice(0,10),
    };
    const updated = [newEmd, ...emds];
    setEmds(updated); refreshFiltered(updated);
    setIssueModal(false); setF(BLANK_F); setFErr({});
    showToast(`✅ EMD "${newEmd.emdNumber}" issued for ${newEmd.points.toLocaleString()} points`);
  };

  const handleUpdate = () => {
    if (!validateForm()) return;
    const updated = emds.map(e => e.id === editModal.id ? { ...e, ...f, points:+f.points } : e);
    setEmds(updated); refreshFiltered(updated);
    setEditModal(null); setF(BLANK_F); setFErr({});
    showToast("✅ EMD updated successfully");
  };

  const openEdit = (emd) => {
    setEditModal(emd);
    setF({ type:emd.type, points:emd.points, memberId:emd.memberId, pnr:emd.pnr, passenger:emd.passenger, ticketNumber:emd.ticketNumber||"", reason:emd.reason||"", validityStart:emd.validityStart||"", validityEnd:emd.validityEnd||"" });
    setFErr({});
  };

  const doVoid = (id) => {
    const emd = emds.find(e=>e.id===id);
    if (!window.confirm(`Void EMD "${emd.emdNumber}"? Points will be refunded to member ${emd.memberId}.`)) return;
    const updated = emds.map(e => e.id===id ? {...e, status:"Voided"} : e);
    setEmds(updated); refreshFiltered(updated);
    showToast(`🚫 EMD voided -- ${emd.points.toLocaleString()} pts refunded`, "warning");
  };

  const doRefund = (id) => {
    const emd = emds.find(e=>e.id===id);
    if (!window.confirm(`Refund ${emd.points.toLocaleString()} points for EMD "${emd.emdNumber}"?`)) return;
    const updated = emds.map(e => e.id===id ? {...e, status:"Refunded"} : e);
    setEmds(updated); refreshFiltered(updated);
    showToast(`💰 ${emd.points.toLocaleString()} points refunded to ${emd.memberId}`, "success");
  };

  const doReissue = (id) => {
    const emd = emds.find(e=>e.id===id);
    if (!window.confirm(`Re-issue EMD "${emd.emdNumber}" for ${emd.points.toLocaleString()} points?`)) return;
    const newEmd = { ...emd, id:nextNum(emds), emdNumber:"EMD-"+new Date().getFullYear()+"-"+String(nextNum(emds)).padStart(6,"0"), status:"Issued", issuedDate:new Date().toISOString().slice(0,10) };
    const updated = [newEmd, ...emds];
    setEmds(updated); refreshFiltered(updated);
    showToast(`✅ Re-issued as "${newEmd.emdNumber}"`);
  };

  const performCustSearch = () => {
    const { name, id } = custQ;
    if (!name && !id) { alert("Enter a name or ID to search."); return; }
    const results = MEMBERS_DATA.filter(m =>
      (!name || `${m.first} ${m.last}`.toLowerCase().includes(name.toLowerCase())) &&
      (!id   || m.id.toLowerCase().includes(id.toLowerCase()))
    );
    setCustRes(results); setCustShown(true);
  };

  const selectCust = (m) => {
    setF(prev => ({ ...prev, memberId:m.id, passenger:`${m.first} ${m.last}` }));
    setCustModal(false); setCustQ({ name:"", id:"", email:"", phone:"" }); setCustRes([]); setCustShown(false);
  };

  // Style helpers
  const inpS  = (k) => ({ width:"100%", padding:"9px 10px", border:`1px solid ${fErr[k]?"#dc3545":"#ced4da"}`, borderRadius:4, fontSize:14, boxSizing:"border-box", fontFamily:"inherit" });
  const lblS  = { display:"block", fontWeight:600, color:"var(--primary)", fontSize:13, marginBottom:5 };
  const thS   = { padding:"11px 10px", background:"#f8f9fa", color:"#212529", fontWeight:700, fontSize:12, textAlign:"left", border:"1px solid #dee2e6", whiteSpace:"nowrap" };
  const tdS   = (voided) => ({ padding:"11px 10px", fontSize:13, border:"1px solid #e9ecef", color:voided?"#888":"#343a40", background:voided?"#f8f9fa":"transparent" });
  const errS  = (k) => fErr[k] ? <div style={{ fontSize:11, color:"#dc3545", marginTop:2 }}>{fErr[k]}</div> : null;

  const TYPE_COLORS = {
    "Service Fee":   { bg:"var(--primary-light)", color:"var(--primary-mid)", border:"var(--primary-mid)" },
    "Upgrade Fee":   { bg:"#e9f7ef", color:"#28a745", border:"#28a745" },
    "Baggage Fee":   { bg:"#fde8ea", color:"#dc3545", border:"#dc3545" },
    "Ticket Change": { bg:"#fff8e1", color:"#d97706", border:"#ffc107" },
    "Miscellaneous": { bg:"var(--primary-light)", color:"var(--primary-mid)", border:"var(--primary-mid)" },
  };
  const STATUS_COLORS = {
    Issued:   { bg:"#d4edda", color:"#155724" },
    Used:     { bg:"#cce5ff", color:"#004085" },
    Voided:   { bg:"#f8d7da", color:"#721c24" },
    Refunded: { bg:"#e2e3e5", color:"#383d41" },
    Expired:  { bg:"#fff3cd", color:"#856404" },
  };

  const TypeBadge = ({ type }) => {
    const c = TYPE_COLORS[type] || TYPE_COLORS["Miscellaneous"];
    return <span style={{ padding:"3px 8px", borderRadius:4, fontSize:11, fontWeight:700, textTransform:"uppercase", background:c.bg, color:c.color, border:`1px solid ${c.border}`, whiteSpace:"nowrap" }}>{type}</span>;
  };
  const EmdStatusBadge = ({ status }) => {
    const c = STATUS_COLORS[status] || { bg:"#e2e3e5", color:"#383d41" };
    return <span style={{ padding:"4px 10px", borderRadius:50, fontSize:11, fontWeight:700, background:c.bg, color:c.color, display:"inline-block", whiteSpace:"nowrap" }}>{status}</span>;
  };

  const ActionBtns = ({ emd }) => {
    const btnStyle = (bg, color, border) => ({ padding:"5px 10px", background:bg, color, border:`1px solid ${border||"transparent"}`, borderRadius:50, cursor:"pointer", fontSize:11, fontWeight:600, display:"inline-flex", alignItems:"center", gap:4, whiteSpace:"nowrap" });
    return (
      <div style={{ display:"flex", gap:5, flexWrap:"wrap", justifyContent:"flex-end" }}>
        <button style={btnStyle("#17a2b8","#fff")} onClick={() => setViewModal(emd)} title="View">👁 View</button>
        <button style={btnStyle("#ffc107","#343a40")} onClick={() => openEdit(emd)} title="Edit">✏️ Edit</button>
        {emd.status === "Issued" && <>
          <button style={btnStyle("#dc3545","#fff")} onClick={() => doVoid(emd.id)} title="Void">🚫 Void</button>
          <button style={btnStyle("#17a2b8","#fff")} onClick={() => doRefund(emd.id)} title="Refund">↩ Refund</button>
        </>}
        {emd.status === "Voided" &&
          <button style={btnStyle("#28a745","#fff")} onClick={() => doReissue(emd.id)} title="Re-issue">🔄 Re-issue</button>
        }
      </div>
    );
  };

  const FormBody = () => (
    <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
      {/* Customer Code */}
      <div>
        <label style={lblS}>Customer Code (FFP/ID) <span style={{ color:"#dc3545" }}>*</span></label>
        <div style={{ display:"flex", gap:8 }}>
          <input type="text" placeholder="Enter Member ID e.g. FFP10001" value={f.memberId} onChange={e=>setF({...f,memberId:e.target.value})} style={{ ...inpS("memberId"), flex:1 }}
            onFocus={e=>e.target.style.borderColor="var(--primary-mid)"} onBlur={e=>e.target.style.borderColor=fErr.memberId?"#dc3545":"#ced4da"} />
          <button type="button" onClick={() => setCustModal(true)} style={{ padding:"9px 14px", background:"#498ed3", color:"#fff", border:"none", borderRadius:4, cursor:"pointer", fontWeight:600, fontSize:13 }}>
            ···
          </button>
        </div>
        {errS("memberId")}
        {f.memberId && MEMBERS_DATA.find(m=>m.id===f.memberId) && (
          <div style={{ marginTop:6, padding:"6px 10px", background:"#f0fdf4", border:"1px solid #bbf7d0", borderRadius:5, fontSize:12, color:"#166534" }}>
            ✅ Found: <strong>{MEMBERS_DATA.find(m=>m.id===f.memberId)?.first} {MEMBERS_DATA.find(m=>m.id===f.memberId)?.last}</strong>
          </div>
        )}
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
        <div>
          <label style={lblS}>EMD Type <span style={{ color:"#dc3545" }}>*</span></label>
          <select value={f.type} onChange={e=>setF({...f,type:e.target.value})} style={inpS("type")}
            onFocus={e=>e.target.style.borderColor="var(--primary-mid)"} onBlur={e=>e.target.style.borderColor=fErr.type?"#dc3545":"#ced4da"}>
            <option value="">Select Type...</option>
            {["Service Fee","Upgrade Fee","Baggage Fee","Ticket Change","Miscellaneous"].map(t=><option key={t}>{t}</option>)}
          </select>
          {errS("type")}
        </div>
        <div>
          <label style={lblS}>Points <span style={{ color:"#dc3545" }}>*</span></label>
          <input type="number" placeholder="e.g. 1500" min="0" step="100" value={f.points} onChange={e=>setF({...f,points:e.target.value})} style={inpS("points")}
            onFocus={e=>e.target.style.borderColor="var(--primary-mid)"} onBlur={e=>e.target.style.borderColor=fErr.points?"#dc3545":"#ced4da"} />
          <div style={{ fontSize:11, color:"#6c757d", marginTop:3 }}>Points will be deducted from member's account</div>
          {errS("points")}
        </div>
        <div>
          <label style={lblS}>PNR <span style={{ color:"#dc3545" }}>*</span></label>
          <input type="text" placeholder="e.g. ABC123" value={f.pnr} onChange={e=>setF({...f,pnr:e.target.value})} style={inpS("pnr")}
            onFocus={e=>e.target.style.borderColor="var(--primary-mid)"} onBlur={e=>e.target.style.borderColor=fErr.pnr?"#dc3545":"#ced4da"} />
          {errS("pnr")}
        </div>
        <div>
          <label style={lblS}>Passenger Name <span style={{ color:"#dc3545" }}>*</span></label>
          <input type="text" placeholder="Full name" value={f.passenger} onChange={e=>setF({...f,passenger:e.target.value})} style={inpS("passenger")}
            onFocus={e=>e.target.style.borderColor="var(--primary-mid)"} onBlur={e=>e.target.style.borderColor=fErr.passenger?"#dc3545":"#ced4da"} />
          {errS("passenger")}
        </div>
        <div>
          <label style={lblS}>Ticket Number</label>
          <input type="text" placeholder="e.g. TKT-001" value={f.ticketNumber} onChange={e=>setF({...f,ticketNumber:e.target.value})} style={inpS("ticketNumber")}
            onFocus={e=>e.target.style.borderColor="var(--primary-mid)"} onBlur={e=>e.target.style.borderColor="#ced4da"} />
        </div>
        <div>
          <label style={lblS}>Validity Start</label>
          <input type="date" value={f.validityStart} onChange={e=>setF({...f,validityStart:e.target.value})} style={inpS("validityStart")}
            onFocus={e=>e.target.style.borderColor="var(--primary-mid)"} onBlur={e=>e.target.style.borderColor="#ced4da"} />
        </div>
        <div style={{ gridColumn:"1/-1" }}>
          <label style={lblS}>Validity End</label>
          <input type="date" value={f.validityEnd} onChange={e=>setF({...f,validityEnd:e.target.value})} style={{ ...inpS("validityEnd"), maxWidth:280 }}
            onFocus={e=>e.target.style.borderColor="var(--primary-mid)"} onBlur={e=>e.target.style.borderColor="#ced4da"} />
        </div>
      </div>
      <div>
        <label style={lblS}>Reason for Issuance / Comments</label>
        <textarea placeholder="Enter reason for issuing this EMD..." value={f.reason} onChange={e=>setF({...f,reason:e.target.value})} rows={3}
          style={{ ...inpS("reason"), resize:"vertical" }}
          onFocus={e=>e.target.style.borderColor="var(--primary-mid)"} onBlur={e=>e.target.style.borderColor="#ced4da"} />
      </div>
    </div>
  );

  return (
    <div>
      {toast && <Toast msg={toast.msg} type={toast.type} />}

      <div style={{ background:"#fff", borderRadius:15, boxShadow:"0 10px 30px rgba(0,0,0,0.08)", padding:28 }}>

        {/* Page Title Bar */}
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20, borderBottom:"1px solid #e9ecef", paddingBottom:14 }}>
          <div>
            <h2 style={{ margin:"0 0 2px", color:"var(--primary)", fontSize:22 }}>EMD Management</h2>
            <div style={{ fontSize:12, color:"#6c757d" }}>Last Updated: {new Date().toLocaleDateString()} &nbsp;|&nbsp; Total EMDs: {emds.length} &nbsp;|&nbsp; Active: {emds.filter(e=>e.status==="Issued").length} &nbsp;|&nbsp; Total Points: {emds.filter(e=>e.status==="Issued").reduce((s,e)=>s+e.points,0).toLocaleString()}</div>
          </div>
          <span style={{ padding:"6px 14px", background:"var(--primary-light)", color:"var(--primary-mid)", borderRadius:5, fontSize:13, fontWeight:600, border:"1px solid var(--border-strong)" }}>✅ EMD System Active</span>
        </div>

        {/* Stats Cards */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))", gap:14, marginBottom:20 }}>
          {[
            { label:"Total EMDs",    value:emds.length,                                       sub:"All records",          border:"var(--primary-mid)", icon:"🎫" },
            { label:"Active / Issued",value:emds.filter(e=>e.status==="Issued").length,       sub:"Available for use",    border:"#28a745", icon:"✅" },
            { label:"Total Points",  value:emds.filter(e=>e.status==="Issued").reduce((s,e)=>s+e.points,0).toLocaleString(), sub:"Outstanding points", border:"#ffc107", icon:"⭐" },
            { label:"Expiring Soon", value:emds.filter(e=>e.status==="Expired").length,       sub:"Expired records",      border:"#dc3545", icon:"⏰" },
          ].map(s => (
            <div key={s.label} style={{ background:"#fff", borderRadius:8, padding:"14px 16px", boxShadow:"0 2px 8px rgba(0,0,0,0.07)", borderLeft:`4px solid ${s.border}` }}>
              <h4 style={{ margin:"0 0 6px", color:"var(--primary)", fontSize:13, display:"flex", alignItems:"center", gap:6 }}>{s.icon} {s.label}</h4>
              <div style={{ fontSize:28, fontWeight:700, color:"#343a40", lineHeight:1 }}>{s.value}</div>
              <div style={{ fontSize:12, color:"#6c757d", marginTop:4 }}>{s.sub}</div>
            </div>
          ))}
        </div>

        {/* Search Panel */}
        <div style={{ background:"#f8f9fa", border:"1px solid #e9ecef", borderRadius:8, padding:18, marginBottom:20 }}>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))", gap:14, marginBottom:12 }}>
            {[["EMD Number / Member ID","text",fEmd,setFEmd],["Passenger Name","text",fPassenger,setFPassenger],["PNR","text",fPnr,setFPnr]].map(([lbl,type,val,setter]) => (
              <div key={lbl}>
                <label style={{ display:"block", fontWeight:600, color:"var(--primary)", fontSize:12, marginBottom:5 }}>{lbl}</label>
                <input type={type} placeholder={`Search by ${lbl.split("/")[0].trim().toLowerCase()}`} value={val} onChange={e=>setter(e.target.value)} onKeyDown={e=>e.key==="Enter"&&performSearch()}
                  style={{ width:"100%", padding:"8px 10px", border:"1px solid #ced4da", borderRadius:4, fontSize:13, boxSizing:"border-box" }} />
              </div>
            ))}
            <div>
              <label style={{ display:"block", fontWeight:600, color:"var(--primary)", fontSize:12, marginBottom:5 }}>Status</label>
              <select value={fStatus} onChange={e=>setFStatus(e.target.value)} style={{ width:"100%", padding:"8px 10px", border:"1px solid #ced4da", borderRadius:4, fontSize:13, boxSizing:"border-box" }}>
                <option value="">All Statuses</option>
                {["Issued","Used","Voided","Refunded","Expired"].map(s=><option key={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div style={{ display:"flex", gap:10, flexWrap:"wrap" }}>
            <button onClick={performSearch} style={{ padding:"8px 18px", background:"var(--primary-mid)", color:"#fff", border:"none", borderRadius:50, cursor:"pointer", fontSize:13, fontWeight:600, display:"flex", alignItems:"center", gap:6 }}>🔍 Search</button>
            <button onClick={clearSearch}   style={{ padding:"8px 18px", background:"#6c757d", color:"#fff", border:"none", borderRadius:50, cursor:"pointer", fontSize:13, fontWeight:600, display:"flex", alignItems:"center", gap:6 }}>✕ Clear</button>
            <button onClick={() => { setF(BLANK_F); setFErr({}); setIssueModal(true); }} style={{ padding:"8px 18px", background:"#28a745", color:"#fff", border:"none", borderRadius:50, cursor:"pointer", fontSize:13, fontWeight:700, display:"flex", alignItems:"center", gap:6 }}>➕ Issue New EMD</button>
          </div>
        </div>

        {/* Results Header */}
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
          <h3 style={{ margin:0, color:"var(--primary)", fontSize:18 }}>EMD Records</h3>
          <span style={{ fontSize:13, color:"#6c757d" }}>Showing {filtered.length} EMD{filtered.length!==1?"s":""}</span>
        </div>

        {/* Grid Table */}
        <div style={{ border:"1px solid #dee2e6", borderRadius:8, overflowX:"auto", marginBottom:10 }}>
          <table style={{ width:"100%", borderCollapse:"collapse", minWidth:900 }}>
            <thead>
              <tr>
                {["EMD Number","Type","Points","Status","PNR","Passenger","Issued Date","Actions"].map(h => (
                  <th key={h} style={thS}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={8} style={{ padding:"40px", textAlign:"center", color:"#dc3545", fontWeight:600, fontSize:14 }}>No EMDs found matching the criteria.</td></tr>
              ) : filtered.map((emd, i) => {
                const voided = emd.status==="Voided" || emd.status==="Expired";
                return (
                  <tr key={emd.id} style={{ background:i%2===0?"#fff":"#fcfcfd" }}
                    onMouseEnter={e=>e.currentTarget.style.background="#f0f8ff"}
                    onMouseLeave={e=>e.currentTarget.style.background=i%2===0?"#fff":"#fcfcfd"}>
                    <td style={tdS(voided)}>
                      <div style={{ fontWeight:700, color:"var(--primary)", fontSize:12 }}>{emd.emdNumber}</div>
                      <div style={{ fontSize:11, color:"#6c757d", marginTop:2 }}>Member: {emd.memberId}</div>
                    </td>
                    <td style={tdS(voided)}><TypeBadge type={emd.type} /></td>
                    <td style={{ ...tdS(voided), fontWeight:700, color:"var(--primary)" }}>{emd.points.toLocaleString()} <span style={{ fontSize:11, opacity:0.8 }}>pts</span></td>
                    <td style={tdS(voided)}><EmdStatusBadge status={emd.status} /></td>
                    <td style={tdS(voided)}>{emd.pnr}</td>
                    <td style={tdS(voided)}>{emd.passenger}</td>
                    <td style={tdS(voided)}>{emd.issuedDate}</td>
                    <td style={{ ...tdS(voided), textAlign:"right" }}><ActionBtns emd={emd} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

      </div>

      {/* ── ISSUE NEW EMD MODAL ── */}
      <Modal open={issueModal} onClose={() => { setIssueModal(false); setF(BLANK_F); setFErr({}); }} title="🎫 Issue New EMD" width={700}>
        <FormBody />
        <div style={{ display:"flex", justifyContent:"center", gap:12, marginTop:20, paddingTop:16, borderTop:"1px solid #dee2e6" }}>
          <button onClick={handleIssue} style={{ padding:"11px 28px", background:"#28a745", color:"#fff", border:"none", borderRadius:6, cursor:"pointer", fontSize:15, fontWeight:700 }}>✅ Create EMD</button>
          <button onClick={() => { setIssueModal(false); setF(BLANK_F); setFErr({}); }} style={{ padding:"11px 28px", background:"#ffc107", color:"#343a40", border:"none", borderRadius:6, cursor:"pointer", fontSize:15, fontWeight:700 }}>✕ Cancel</button>
        </div>
      </Modal>

      {/* ── EDIT EMD MODAL ── */}
      <Modal open={!!editModal} onClose={() => { setEditModal(null); setF(BLANK_F); setFErr({}); }} title={`✏️ Edit EMD -- ${editModal?.emdNumber}`} width={700}>
        <FormBody />
        <div style={{ display:"flex", justifyContent:"center", gap:12, marginTop:20, paddingTop:16, borderTop:"1px solid #dee2e6" }}>
          <button onClick={handleUpdate} style={{ padding:"11px 28px", background:"var(--primary-mid)", color:"#fff", border:"none", borderRadius:6, cursor:"pointer", fontSize:15, fontWeight:700 }}>💾 Update EMD</button>
          <button onClick={() => { setEditModal(null); setF(BLANK_F); setFErr({}); }} style={{ padding:"11px 28px", background:"#ffc107", color:"#343a40", border:"none", borderRadius:6, cursor:"pointer", fontSize:15, fontWeight:700 }}>✕ Cancel</button>
        </div>
      </Modal>

      {/* ── VIEW DETAIL MODAL ── */}
      <Modal open={!!viewModal} onClose={() => setViewModal(null)} title={`👁 EMD Details -- ${viewModal?.emdNumber}`} width={520}>
        {viewModal && (
          <div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:0, border:"1px solid #dee2e6", borderRadius:8, overflow:"hidden", marginBottom:16 }}>
              {[["EMD Number",viewModal.emdNumber],["Type",<TypeBadge type={viewModal.type} />],["Points",<strong style={{ color:"var(--primary)" }}>{viewModal.points.toLocaleString()} pts</strong>],["Status",<EmdStatusBadge status={viewModal.status} />],["Member ID",viewModal.memberId],["Passenger",viewModal.passenger],["PNR",viewModal.pnr],["Ticket No.",viewModal.ticketNumber||"--"],["Issued Date",viewModal.issuedDate],["Validity",viewModal.validityStart?`${viewModal.validityStart} → ${viewModal.validityEnd||"--"}`:"--"],["Reason",viewModal.reason||"--","1/-1"]].map(([k,v,col], i) => (
                <div key={k} style={{ padding:"10px 14px", borderBottom:"1px solid #f0f0f0", borderRight:col?"none":i%2===0?"1px solid #dee2e6":"none", gridColumn:col||"auto", background:i%2===0?"#fff":"#fafafa" }}>
                  <div style={{ fontSize:11, fontWeight:700, color:"#6c757d", textTransform:"uppercase", marginBottom:3 }}>{k}</div>
                  <div style={{ fontSize:13, fontWeight:600, color:"#343a40" }}>{v}</div>
                </div>
              ))}
            </div>
            <div style={{ display:"flex", gap:10, justifyContent:"center" }}>
              {viewModal.status==="Issued" && <>
                <button onClick={() => { doVoid(viewModal.id); setViewModal(null); }} style={{ padding:"8px 16px", background:"#dc3545", color:"#fff", border:"none", borderRadius:5, cursor:"pointer", fontSize:13, fontWeight:600 }}>🚫 Void</button>
                <button onClick={() => { doRefund(viewModal.id); setViewModal(null); }} style={{ padding:"8px 16px", background:"#17a2b8", color:"#fff", border:"none", borderRadius:5, cursor:"pointer", fontSize:13, fontWeight:600 }}>↩ Refund</button>
              </>}
              {viewModal.status==="Voided" && <button onClick={() => { doReissue(viewModal.id); setViewModal(null); }} style={{ padding:"8px 16px", background:"#28a745", color:"#fff", border:"none", borderRadius:5, cursor:"pointer", fontSize:13, fontWeight:600 }}>🔄 Re-issue</button>}
              <button onClick={() => setViewModal(null)} style={{ padding:"8px 16px", background:"#f8f9fa", color:"#495057", border:"1px solid #ced4da", borderRadius:5, cursor:"pointer", fontSize:13, fontWeight:600 }}>Close</button>
            </div>
          </div>
        )}
      </Modal>

      {/* ── CUSTOMER SEARCH MODAL (inside Issue/Edit) ── */}
      {custModal && (
        <div onClick={e=>{if(e.target===e.currentTarget)setCustModal(false)}} style={{ position:"fixed", inset:0, background:"rgba(0,30,80,0.5)", zIndex:1100, display:"flex", alignItems:"flex-start", justifyContent:"center", overflowY:"auto", padding:"50px 20px" }}>
          <div style={{ background:"#fff", borderRadius:8, width:"100%", maxWidth:800, boxShadow:"0 10px 40px rgba(0,0,0,0.3)" }}>
            <div style={{ padding:"14px 20px", background:"#498ed3", color:"#fff", borderRadius:"8px 8px 0 0", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
              <h4 style={{ margin:0, fontSize:17 }}>👥 Search Customer / FFP Member</h4>
              <button onClick={() => setCustModal(false)} style={{ background:"none", border:"none", color:"#fff", fontSize:22, cursor:"pointer" }}>×</button>
            </div>
            <div style={{ padding:20 }}>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16, marginBottom:16 }}>
                <div>
                  <label style={{ ...lblS, color:"#343a40" }}>First or Last Name</label>
                  <input type="text" value={custQ.name} onChange={e=>setCustQ({...custQ,name:e.target.value})} style={{ width:"100%", padding:"9px 10px", border:"1px solid #ced4da", borderRadius:4, fontSize:14, boxSizing:"border-box" }} />
                </div>
                <div>
                  <label style={{ ...lblS, color:"#343a40" }}>Client Number (FFP/ID)</label>
                  <input type="text" value={custQ.id} onChange={e=>setCustQ({...custQ,id:e.target.value})} onKeyDown={e=>e.key==="Enter"&&performCustSearch()} style={{ width:"100%", padding:"9px 10px", border:"1px solid #ced4da", borderRadius:4, fontSize:14, boxSizing:"border-box" }} />
                </div>
              </div>
              <div style={{ display:"flex", gap:10, marginBottom:16 }}>
                <button onClick={performCustSearch} style={{ padding:"8px 18px", background:"#498ed3", color:"#fff", border:"none", borderRadius:5, cursor:"pointer", fontSize:13, fontWeight:600 }}>🔍 Search</button>
                <button onClick={() => { setCustQ({ name:"", id:"", email:"", phone:"" }); setCustRes([]); setCustShown(false); }} style={{ padding:"8px 18px", background:"#ffc107", color:"#343a40", border:"none", borderRadius:5, cursor:"pointer", fontSize:13, fontWeight:600 }}>✕ Clear</button>
              </div>
              {custShown && (
                <div style={{ borderTop:"1px solid #e9ecef", paddingTop:14 }}>
                  <h5 style={{ color:"var(--primary)", margin:"0 0 10px" }}>Results: <span style={{ color:"#495057", fontWeight:400 }}>{custRes.length} member(s)</span></h5>
                  {custRes.length === 0 ? (
                    <p style={{ color:"#6c757d", fontStyle:"italic" }}>No members found.</p>
                  ) : (
                    <div style={{ overflowX:"auto" }}>
                      <table style={{ width:"100%", borderCollapse:"collapse" }}>
                        <thead><tr style={{ background:"#f8f9fa" }}>
                          {["ID","First Name","Last Name","DOB","Phone","Action"].map(h => <th key={h} style={{ padding:"9px 10px", fontWeight:700, fontSize:12, color:"#343a40", borderBottom:"2px solid #e9ecef", textAlign:"left" }}>{h}</th>)}
                        </tr></thead>
                        <tbody>
                          {custRes.map(m => (
                            <tr key={m.id} onMouseEnter={e=>e.currentTarget.style.background="#f0f8ff"} onMouseLeave={e=>e.currentTarget.style.background=""}>
                              <td style={{ padding:"9px 10px", borderBottom:"1px solid #e9ecef" }}><span style={{ background:"#498ed3", color:"#fff", padding:"2px 7px", borderRadius:4, fontSize:12, fontWeight:600 }}>{m.id}</span></td>
                              <td style={{ padding:"9px 10px", borderBottom:"1px solid #e9ecef", fontSize:13 }}>{m.first}</td>
                              <td style={{ padding:"9px 10px", borderBottom:"1px solid #e9ecef", fontSize:13 }}>{m.last}</td>
                              <td style={{ padding:"9px 10px", borderBottom:"1px solid #e9ecef", fontSize:13 }}>{m.dob||"--"}</td>
                              <td style={{ padding:"9px 10px", borderBottom:"1px solid #e9ecef", fontSize:13 }}>{m.phone}</td>
                              <td style={{ padding:"9px 10px", borderBottom:"1px solid #e9ecef" }}>
                                <button onClick={() => selectCust(m)} style={{ padding:"5px 12px", background:"#498ed3", color:"#fff", border:"none", borderRadius:4, cursor:"pointer", fontSize:12, fontWeight:600 }}>Select</button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
            <div style={{ padding:"12px 20px", borderTop:"1px solid #e9ecef", background:"#f8f9fa", borderRadius:"0 0 8px 8px", textAlign:"right" }}>
              <button onClick={() => setCustModal(false)} style={{ padding:"8px 18px", background:"#ffc107", color:"#343a40", border:"none", borderRadius:5, cursor:"pointer", fontSize:13, fontWeight:600 }}>✕ Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// TIER STATUS HISTORY -- matching TierStatusHistory.html exactly
const TierHistory = ({ setPage, setSelectedMember }) => {
  const TIER_HISTORY_FULL = useStore(s => s.tierHistory);

  const [q, setQ]               = useState("");
  const [tierFilter, setTierFilter] = useState("");
  const [startDate, setStartDate]   = useState("");
  const [endDate, setEndDate]       = useState("");
  const [results, setResults]       = useState(TIER_HISTORY_FULL);
  const [searched, setSearched]     = useState(false);

  const tierBadgeColors = {
    Platinum: "var(--primary-mid)", Gold:"#eab308", Silver:"#94a3b8", Blue:"#3b82f6", Titanium:"#a855f7", Base:"#6c757d",
  };

  const performSearch = () => {
    const r = TIER_HISTORY_FULL.filter(h => {
      const matchQ    = !q || h.id.toLowerCase().includes(q.toLowerCase()) || h.name.toLowerCase().includes(q.toLowerCase());
      const matchTier = !tierFilter || h.tier === tierFilter;
      const matchFrom = !startDate || h.start >= startDate;
      const matchTo   = !endDate   || (h.end === "Active" ? true : h.end <= endDate);
      return matchQ && matchTier && matchFrom && matchTo;
    });
    setResults(r); setSearched(true);
  };

  const clearSearch = () => { setQ(""); setTierFilter(""); setStartDate(""); setEndDate(""); setResults(TIER_HISTORY_FULL); setSearched(false); };

  const inputStyle = { width:"100%", padding:"7px 10px", border:"1px solid #ced4da", borderRadius:4, fontSize:13, boxSizing:"border-box", fontFamily:"inherit", background:"#fff" };
  const labelStyle = { display:"block", fontWeight:600, color:"#495057", fontSize:12, marginBottom:5 };
  const thStyle    = { padding:"10px 14px", background:"#e9ecef", color:"#343a40", fontWeight:700, fontSize:12, textAlign:"left", border:"1px solid #ced4da" };
  const tdStyle    = { padding:"10px 14px", fontSize:13, border:"1px solid #e9ecef" };

  return (
    <div>
      <div style={{ background:"#fff", borderRadius:15, boxShadow:"0 10px 30px rgba(0,0,0,0.1)", padding:28 }}>

        {/* Page title bar */}
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:18, borderBottom:"1px solid #e9ecef", paddingBottom:14 }}>
          <div>
            <h1 style={{ margin:"0 0 4px", color:"var(--primary)", fontSize:22 }}>FFP Tier Status History</h1>
            <p style={{ margin:0, fontSize:14, color:"#6c757d" }}>Review and audit historical tier movements across all member accounts.</p>
          </div>
          <button style={{ padding:"8px 16px", background:"#28a745", color:"#fff", border:"none", borderRadius:5, cursor:"pointer", fontSize:13, fontWeight:600 }}>
            📥 Export Results
          </button>
        </div>

        {/* Search Panel -- matching HTML search-panel style */}
        <div style={{ background:"#f8f9fa", border:"1px solid #e9ecef", borderRadius:9, padding:18, marginBottom:20 }}>
          <div style={{ display:"grid", gridTemplateColumns:"2fr 1fr 1fr 1fr auto", gap:14, alignItems:"flex-end" }}>
            <div>
              <label style={labelStyle}>FFP ID / Member Name</label>
              <input type="text" placeholder="e.g., FFP10002 or Smith" value={q} onChange={e=>setQ(e.target.value)} style={inputStyle}
                onKeyDown={e=>e.key==="Enter"&&performSearch()}
                onFocus={e=>e.target.style.borderColor="var(--primary-mid)"} onBlur={e=>e.target.style.borderColor="#ced4da"} />
            </div>
            <div>
              <label style={labelStyle}>Tier Level</label>
              <select value={tierFilter} onChange={e=>setTierFilter(e.target.value)} style={inputStyle}>
                <option value="">All Tiers</option>
                {["Blue","Silver","Gold","Platinum","Titanium"].map(t=><option key={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Status Start Date (From)</label>
              <input type="date" value={startDate} onChange={e=>setStartDate(e.target.value)} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Status End Date (To)</label>
              <input type="date" value={endDate} onChange={e=>setEndDate(e.target.value)} style={inputStyle} />
            </div>
            <div style={{ display:"flex", gap:8 }}>
              <button onClick={performSearch} style={{ padding:"8px 14px", background:"var(--primary)", color:"#fff", border:"none", borderRadius:5, cursor:"pointer", fontSize:13, fontWeight:600, whiteSpace:"nowrap" }}>
                🔍 Search
              </button>
              <button onClick={clearSearch} style={{ padding:"8px 14px", background:"#f8f9fa", color:"#495057", border:"1px solid #ced4da", borderRadius:5, cursor:"pointer", fontSize:13, fontWeight:600 }}>
                ↺ Clear
              </button>
            </div>
          </div>
        </div>

        {/* Results Count */}
        <h3 style={{ color:"var(--primary)", fontSize:15, margin:"0 0 10px" }}>
          Search Results <span style={{ fontSize:13, fontWeight:400, color:"#6c757d" }}>(Showing {results.length} Record{results.length!==1?"s":""})</span>
        </h3>

        {/* Results Table -- exact HTML columns */}
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse" }}>
            <thead>
              <tr>
                {["FFP ID","Member Name","Tier Level","Status Start Date","Status End Date","Qualification / Source","Miles / Segments Earned"].map(h=>(
                  <th key={h} style={thStyle}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {results.length === 0 ? (
                <tr><td colSpan={7} style={{ ...tdStyle, textAlign:"center", padding:40, color:"#6c757d", fontStyle:"italic" }}>No records found matching your search criteria.</td></tr>
              ) : results.map((r,i) => (
                <tr key={i} style={{ background:i%2===0?"#fff":"#f8f9fa" }}
                  onMouseEnter={e=>e.currentTarget.style.background="var(--primary-light)"}
                  onMouseLeave={e=>e.currentTarget.style.background=i%2===0?"#fff":"#f8f9fa"}>
                  <td style={tdStyle}>
                    <button onClick={() => { const m=MEMBERS_DATA.find(m=>m.id===r.id); if(m&&setSelectedMember){ setSelectedMember(m); setPage("member-details"); } }}
                      style={{ background:"none", border:"none", color:"var(--primary-mid)", cursor:"pointer", fontSize:13, fontWeight:600, textDecoration:"underline", padding:0, fontFamily:"monospace" }}>
                      {r.id}
                    </button>
                  </td>
                  <td style={tdStyle}>{r.name}</td>
                  <td style={tdStyle}>
                    <span style={{ display:"inline-block", padding:"3px 10px", borderRadius:12, fontSize:11, fontWeight:700, textTransform:"uppercase", color:"#fff", background:tierBadgeColors[r.tier]||"#6c757d" }}>
                      {r.tier}
                    </span>
                  </td>
                  <td style={tdStyle}>{r.start}</td>
                  <td style={{ ...tdStyle, color:r.end==="Active"?"#28a745":"#495057", fontWeight:r.end==="Active"?700:400 }}>{r.end}</td>
                  <td style={tdStyle}>{r.source}</td>
                  <td style={tdStyle}>{r.metrics}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

      </div>
    </div>
  );
};

// PARTNER MANAGEMENT -- full functional prototype
const Partners = () => {

  const [partners, setPartners] = useCollection("partners");
  const [pg, setPg]       = useState(1); const PER = 6;
  const [search, setSearch]   = useState("");
  const [typeFilter, setType] = useState("");
  const [statusFilter, setSt] = useState("");
  const [modal, setModal]     = useState(false);
  const [editModal, setEdit]  = useState(null);
  const [viewModal, setView]  = useState(null);
  const [toast, setToast]     = useState(null);
  const showToast = (msg, type="success") => { setToast({msg,type}); setTimeout(()=>setToast(null),3000); };

  const BLANK = { name:"", type:"Hotel", country:"", earnRate:"", redeemRate:"", status:"Active", since:"", contractStart:"", contractEnd:"", contactName:"", contactEmail:"", notes:"" };
  const [f, setF] = useState(BLANK);

  const filtered = partners.filter(p =>
    (!search     || p.name.toLowerCase().includes(search.toLowerCase()) || p.id.toLowerCase().includes(search.toLowerCase())) &&
    (!typeFilter || p.type === typeFilter) &&
    (!statusFilter || p.status === statusFilter)
  );
  const paged = filtered.slice((pg-1)*PER, pg*PER);

  const toggleStatus = (id) => { setPartners(partners.map(p => p.id===id ? {...p, status:p.status==="Active"?"Inactive":"Active"} : p)); showToast("Partner status updated"); };

  const addPartner = () => {
    if (!f.name) return;
    const np = { id:nextCode(partners, "PRT"), ...f };
    setPartners([np,...partners]); setModal(false); setF(BLANK);
    showToast(`Partner "${np.name}" added`);
  };

  const updatePartner = () => {
    setPartners(partners.map(p => p.id===editModal.id ? {...p,...f} : p));
    setEdit(null); setF(BLANK);
    showToast("Partner updated");
  };

  const openEdit = (p) => { setEdit(p); setF({...p}); };

  const TYPES = ["Airline","Banking","Hotel","Car","Telecom","Retail","Other"];
  const TYPE_COLORS = { Banking:"#0ea5e9", Hotel:"#d97706", Car:"#059669", Telecom:"#8b5cf6", Airline:"var(--primary)", Retail:"#e11d48", Other:"#64748b" };

  const inpS = { width:"100%", padding:"8px 10px", border:"1px solid #ced4da", borderRadius:5, fontSize:13, boxSizing:"border-box", fontFamily:"inherit" };
  const lblS = { display:"block", fontWeight:600, color:"var(--primary)", fontSize:12, marginBottom:5, textTransform:"uppercase", letterSpacing:"0.04em" };

  const PartnerForm = () => (
    <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
        {[["Partner Name *","name","text","e.g. Sonali Bank"],["Country","country","text","e.g. Bangladesh"],["Contact Name","contactName","text","e.g. John Doe"],["Contact Email","contactEmail","email","e.g. contact@partner.com"],["Contract Start","contractStart","date",""],["Contract End","contractEnd","date",""]].map(([lbl,key,type,ph])=>(
          <div key={key}>
            <label style={lblS}>{lbl}</label>
            <input type={type} placeholder={ph} value={f[key]||""} onChange={e=>setF({...f,[key]:e.target.value})} style={inpS}
              onFocus={e=>e.target.style.borderColor="var(--primary-mid)"} onBlur={e=>e.target.style.borderColor="#ced4da"} />
          </div>
        ))}
        <div>
          <label style={lblS}>Partner Type *</label>
          <select value={f.type} onChange={e=>setF({...f,type:e.target.value})} style={inpS}>
            {TYPES.map(t=><option key={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label style={lblS}>Status</label>
          <select value={f.status} onChange={e=>setF({...f,status:e.target.value})} style={inpS}>
            <option>Active</option><option>Inactive</option>
          </select>
        </div>
        <div>
          <label style={lblS}>Earn Rate</label>
          <input placeholder="e.g. 1 mile / BDT 50" value={f.earnRate||""} onChange={e=>setF({...f,earnRate:e.target.value})} style={inpS}
            onFocus={e=>e.target.style.borderColor="var(--primary-mid)"} onBlur={e=>e.target.style.borderColor="#ced4da"} />
        </div>
        <div>
          <label style={lblS}>Redeem Rate</label>
          <input placeholder="e.g. 1000 miles = BDT 200" value={f.redeemRate||""} onChange={e=>setF({...f,redeemRate:e.target.value})} style={inpS}
            onFocus={e=>e.target.style.borderColor="var(--primary-mid)"} onBlur={e=>e.target.style.borderColor="#ced4da"} />
        </div>
      </div>
      <div>
        <label style={lblS}>Notes / Agreement Details</label>
        <textarea rows={3} value={f.notes||""} onChange={e=>setF({...f,notes:e.target.value})} placeholder="Internal notes about this partner..." style={{...inpS, resize:"vertical"}}
          onFocus={e=>e.target.style.borderColor="var(--primary-mid)"} onBlur={e=>e.target.style.borderColor="#ced4da"} />
      </div>
    </div>
  );

  return (
    <div>
      {toast && <Toast msg={toast.msg} type={toast.type} />}
      <SectionHeader title="Partner Management" subtitle="Manage earn & burn partners in the FFP ecosystem"
        action={<Btn icon="➕" onClick={() => { setF(BLANK); setModal(true); }}>Add Partner</Btn>} />

      {/* Stats */}
      <div style={{ display:"flex", gap:12, flexWrap:"wrap", marginBottom:16 }}>
        {[["Total Partners",partners.length,"🤝",T.primary],["Active",partners.filter(p=>p.status==="Active").length,"✅","#16a34a"],["Inactive",partners.filter(p=>p.status==="Inactive").length,"⏸","#6b7280"],["Types",[...new Set(partners.map(p=>p.type))].length,"🏷️","#d97706"]].map(([l,v,i,c])=>(
          <StatCard key={l} label={l} value={v} icon={i} color={c} />
        ))}
      </div>

      {/* Search */}
      <Card style={{ padding:"14px 18px", marginBottom:14 }}>
        <div style={{ display:"grid", gridTemplateColumns:"2fr 1fr 1fr auto", gap:12, alignItems:"flex-end" }}>
          <Input icon="🔍" placeholder="Search partner name or ID..." value={search} onChange={e=>{setSearch(e.target.value);setPg(1);}} />
          <Select label="Type" value={typeFilter} onChange={e=>{setType(e.target.value);setPg(1);}} options={[{value:"",label:"All Types"},...TYPES.map(t=>({value:t,label:t}))]} />
          <Select label="Status" value={statusFilter} onChange={e=>{setSt(e.target.value);setPg(1);}} options={[{value:"",label:"All Status"},{value:"Active",label:"Active"},{value:"Inactive",label:"Inactive"}]} />
          <Btn variant="secondary" onClick={()=>{setSearch("");setType("");setSt("");setPg(1);}}>↺ Clear</Btn>
        </div>
      </Card>

      {/* Table */}
      <Card>
        <Table columns={[
          { key:"id",         label:"ID",          render:v=><span style={{fontFamily:"monospace",color:T.primary,fontWeight:700,fontSize:11}}>{v}</span> },
          { key:"name",       label:"Partner Name" },
          { key:"type",       label:"Type",         render:v=><Badge color={TYPE_COLORS[v]||T.primary}>{v}</Badge> },
          { key:"country",    label:"Country" },
          { key:"earnRate",   label:"Earn Rate" },
          { key:"redeemRate", label:"Redeem Rate" },
          { key:"since",      label:"Since" },
          { key:"status",     label:"Status",       render:v=><StatusBadge status={v} /> },
          { key:"id",         label:"Actions",      render:(v,r)=>(
            <div style={{display:"flex",gap:5}}>
              <Btn size="sm" variant="ghost" onClick={()=>setView(r)}>View</Btn>
              <Btn size="sm" variant="warning" onClick={()=>openEdit(r)}>Edit</Btn>
              <Btn size="sm" variant={r.status==="Active"?"danger":"success"} onClick={()=>toggleStatus(r.id)}>
                {r.status==="Active"?"Deactivate":"Activate"}
              </Btn>
            </div>
          )},
        ]} data={paged} />
        <Pagination page={pg} total={filtered.length} perPage={PER} onChange={p=>{setPg(p);}} />
      </Card>

      {/* Add Modal */}
      <Modal open={modal} onClose={()=>setModal(false)} title="➕ Add New Partner" width={680}>
        <PartnerForm />
        <div style={{display:"flex",gap:10,marginTop:18,paddingTop:14,borderTop:"1px solid #e9ecef"}}>
          <Btn onClick={addPartner}>Add Partner</Btn>
          <Btn variant="secondary" onClick={()=>setModal(false)}>Cancel</Btn>
        </div>
      </Modal>

      {/* Edit Modal */}
      <Modal open={!!editModal} onClose={()=>setEdit(null)} title={`✏️ Edit Partner -- ${editModal?.name}`} width={680}>
        <PartnerForm />
        <div style={{display:"flex",gap:10,marginTop:18,paddingTop:14,borderTop:"1px solid #e9ecef"}}>
          <Btn onClick={updatePartner}>Save Changes</Btn>
          <Btn variant="secondary" onClick={()=>setEdit(null)}>Cancel</Btn>
        </div>
      </Modal>

      {/* View Modal */}
      <Modal open={!!viewModal} onClose={()=>setView(null)} title={`👁 Partner Details -- ${viewModal?.id}`} width={520}>
        {viewModal && (
          <div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:0,border:"1px solid #dee2e6",borderRadius:8,overflow:"hidden",marginBottom:16}}>
              {[["Partner Name",viewModal.name],["Type",<Badge color={TYPE_COLORS[viewModal.type]||T.primary}>{viewModal.type}</Badge>],["Country",viewModal.country],["Status",<StatusBadge status={viewModal.status}/>],["Earn Rate",viewModal.earnRate],["Redeem Rate",viewModal.redeemRate],["Partner Since",viewModal.since],["Contact",viewModal.contactName||"--"],["Email",viewModal.contactEmail||"--"],["Notes",viewModal.notes||"--","1/-1"]].map(([k,v,col],i)=>(
                <div key={k} style={{padding:"10px 14px",borderBottom:"1px solid #f0f0f0",borderRight:col?"none":i%2===0?"1px solid #dee2e6":"none",gridColumn:col||"auto",background:i%2===0?"#fff":"#fafafa"}}>
                  <div style={{fontSize:10,fontWeight:700,color:"#6c757d",textTransform:"uppercase",marginBottom:3}}>{k}</div>
                  <div style={{fontSize:13,fontWeight:600,color:"#343a40"}}>{v}</div>
                </div>
              ))}
            </div>
            <div style={{display:"flex",gap:9}}>
              <Btn onClick={()=>{openEdit(viewModal);setView(null);}}>✏️ Edit</Btn>
              <Btn variant="secondary" onClick={()=>setView(null)}>Close</Btn>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

// PROMOTIONS / CAMPAIGNS -- full functional prototype
const Campaigns = () => {

  const [campaigns, setCampaigns] = useCollection("campaigns");
  const [pg, setPg]         = useState(1); const PER = 5;
  const [viewMode, setView] = useState("cards"); // "cards" | "table"
  const [statusF, setStatusF] = useState("");
  const [typeF, setTypeF]   = useState("");
  const [searchF, setSearchF]= useState("");
  const [modal, setModal]   = useState(false);
  const [editModal, setEdit]= useState(null);
  const [detailModal, setDetail] = useState(null);
  const [toast, setToast]   = useState(null);
  const showToast = (msg, type="success") => { setToast({msg,type}); setTimeout(()=>setToast(null),3000); };

  const BLANK = { name:"", type:"Bonus Miles", startDate:"", endDate:"", tiers:"All", desc:"", status:"Upcoming", targetCount:"", budget:"" };
  const [f, setF] = useState(BLANK);

  const STATUS_COL = { Active:"#16a34a", Upcoming:"#d97706", Expired:"#9ca3af" };
  const TYPE_COL   = { "Bonus Miles":"#6366f1","Double Miles":"#0ea5e9","Triple Miles":"#d97706","Free Award":"#16a34a","Tier Fast-track":"#a855f7","Partner Promo":"#e11d48" };
  const CTYPES     = ["Bonus Miles","Double Miles","Triple Miles","Free Award","Tier Fast-track","Partner Promo"];

  const filtered = campaigns.filter(c=>
    (!statusF || c.status===statusF) &&
    (!typeF   || c.type===typeF)     &&
    (!searchF || c.name.toLowerCase().includes(searchF.toLowerCase()))
  );
  const paged = filtered.slice((pg-1)*PER, pg*PER);

  const addCampaign = () => {
    if (!f.name) return;
    setCampaigns([{ id:nextCode(campaigns, "CAM"), ...f, targetCount:+f.targetCount||5000, redemptions:0, budget:+f.budget||100000 }, ...campaigns]);
    setModal(false); setF(BLANK); showToast("Campaign created successfully");
  };

  const updateCampaign = () => {
    setCampaigns(campaigns.map(c=>c.id===editModal.id?{...c,...f,targetCount:+f.targetCount,budget:+f.budget}:c));
    setEdit(null); setF(BLANK); showToast("Campaign updated");
  };

  const endCampaign = (id) => {
    setCampaigns(campaigns.map(c=>c.id===id?{...c,status:"Expired"}:c));
    showToast("Campaign ended","warning");
  };

  const openEdit = (c) => { setEdit(c); setF({...c}); };

  const inpS = { width:"100%", padding:"8px 10px", border:"1px solid #ced4da", borderRadius:5, fontSize:13, boxSizing:"border-box", fontFamily:"inherit" };
  const lblS = { display:"block", fontWeight:600, color:"var(--primary)", fontSize:12, marginBottom:5, textTransform:"uppercase", letterSpacing:"0.04em" };

  const CampaignForm = () => (
    <div style={{display:"flex",flexDirection:"column",gap:14}}>
      <div>
        <label style={lblS}>Campaign Name *</label>
        <input placeholder="e.g. Summer Bonus Miles" value={f.name} onChange={e=>setF({...f,name:e.target.value})} style={inpS}
          onFocus={e=>e.target.style.borderColor="var(--primary-mid)"} onBlur={e=>e.target.style.borderColor="#ced4da"} />
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
        <div>
          <label style={lblS}>Campaign Type</label>
          <select value={f.type} onChange={e=>setF({...f,type:e.target.value})} style={inpS}>
            {CTYPES.map(t=><option key={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label style={lblS}>Eligible Tiers</label>
          <select value={f.tiers} onChange={e=>setF({...f,tiers:e.target.value})} style={inpS}>
            {["All","Blue","Silver","Gold","Platinum","Titanium","Silver & above","Gold & above"].map(t=><option key={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label style={lblS}>Start Date</label>
          <input type="date" value={f.startDate} onChange={e=>setF({...f,startDate:e.target.value})} style={inpS} />
        </div>
        <div>
          <label style={lblS}>End Date</label>
          <input type="date" value={f.endDate} onChange={e=>setF({...f,endDate:e.target.value})} style={inpS} />
        </div>
        <div>
          <label style={lblS}>Target Members</label>
          <input type="number" placeholder="e.g. 5000" value={f.targetCount} onChange={e=>setF({...f,targetCount:e.target.value})} style={inpS}
            onFocus={e=>e.target.style.borderColor="var(--primary-mid)"} onBlur={e=>e.target.style.borderColor="#ced4da"} />
        </div>
        <div>
          <label style={lblS}>Budget (BDT)</label>
          <input type="number" placeholder="e.g. 500000" value={f.budget} onChange={e=>setF({...f,budget:e.target.value})} style={inpS}
            onFocus={e=>e.target.style.borderColor="var(--primary-mid)"} onBlur={e=>e.target.style.borderColor="#ced4da"} />
        </div>
      </div>
      <div>
        <label style={lblS}>Description</label>
        <textarea rows={3} placeholder="Campaign details..." value={f.desc} onChange={e=>setF({...f,desc:e.target.value})} style={{...inpS,resize:"vertical"}}
          onFocus={e=>e.target.style.borderColor="var(--primary-mid)"} onBlur={e=>e.target.style.borderColor="#ced4da"} />
      </div>
    </div>
  );

  return (
    <div>
      {toast && <Toast msg={toast.msg} type={toast.type} />}
      <SectionHeader title="Promotions Management" subtitle="Create and manage promotional campaigns and bonus offers"
        action={<Btn icon="➕" onClick={()=>{setF(BLANK);setModal(true);}}>New Campaign</Btn>} />

      {/* Stats */}
      <div style={{display:"flex",gap:12,flexWrap:"wrap",marginBottom:16}}>
        {[["Total",campaigns.length,"📣",T.primary],["Active",campaigns.filter(c=>c.status==="Active").length,"🔥","#16a34a"],["Upcoming",campaigns.filter(c=>c.status==="Upcoming").length,"🕐","#d97706"],["Expired",campaigns.filter(c=>c.status==="Expired").length,"📁","#9ca3af"]].map(([l,v,i,c])=>(
          <StatCard key={l} label={l} value={v} icon={i} color={c} onClick={()=>{setStatusF(l==="Total"?"":l);setPg(1);}} />
        ))}
      </div>

      {/* Filters + View Toggle */}
      <Card style={{padding:"12px 16px",marginBottom:14}}>
        <div style={{display:"grid",gridTemplateColumns:"2fr 1fr 1fr auto auto",gap:12,alignItems:"flex-end"}}>
          <Input icon="🔍" placeholder="Search campaigns..." value={searchF} onChange={e=>{setSearchF(e.target.value);setPg(1);}} />
          <Select label="Status" value={statusF} onChange={e=>{setStatusF(e.target.value);setPg(1);}} options={[{value:"",label:"All Statuses"},{value:"Active",label:"Active"},{value:"Upcoming",label:"Upcoming"},{value:"Expired",label:"Expired"}]} />
          <Select label="Type" value={typeF} onChange={e=>{setTypeF(e.target.value);setPg(1);}} options={[{value:"",label:"All Types"},...CTYPES.map(t=>({value:t,label:t}))]} />
          <div style={{display:"flex",gap:6,alignSelf:"flex-end"}}>
            {["cards","table"].map(m=>(
              <button key={m} onClick={()=>setView(m)} style={{padding:"8px 12px",background:viewMode===m?T.primary:"#fff",color:viewMode===m?"#fff":T.textMid,border:`1.5px solid ${viewMode===m?T.primary:T.border}`,borderRadius:8,cursor:"pointer",fontSize:12,fontWeight:600,textTransform:"capitalize"}}>
                {m==="cards"?"🃏 Cards":"📋 Table"}
              </button>
            ))}
          </div>
          <Btn variant="secondary" onClick={()=>{setStatusF("");setTypeF("");setSearchF("");setPg(1);}}>↺</Btn>
        </div>
      </Card>

      {/* Cards View */}
      {viewMode==="cards" && (
        <>
          <div style={{display:"flex",flexDirection:"column",gap:12}}>
            {paged.map(c=>{
              const prog = Math.min(100, Math.round((c.redemptions/c.targetCount)*100));
              return (
                <Card key={c.id} style={{padding:18,borderLeft:`4px solid ${STATUS_COL[c.status]||"#ccc"}`}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:16}}>
                    <div style={{flex:1}}>
                      <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:8,flexWrap:"wrap"}}>
                        <span style={{fontSize:14,fontWeight:700,color:T.text}}>{c.name}</span>
                        <Badge color={TYPE_COL[c.type]||T.primary}>{c.type}</Badge>
                        <StatusBadge status={c.status} />
                        <span style={{fontSize:11,color:T.textLight,fontFamily:"monospace"}}>{c.id}</span>
                      </div>
                      <p style={{fontSize:13,color:T.textMid,margin:"0 0 12px"}}>{c.desc}</p>
                      <div style={{display:"flex",gap:20,flexWrap:"wrap",marginBottom:12}}>
                        {[["📅 Start",c.startDate],["📅 End",c.endDate],["🏷️ Tiers",c.tiers],["💰 Budget",`BDT ${(c.budget||0).toLocaleString()}`]].map(([k,v])=>(
                          <div key={k} style={{fontSize:12,color:T.textMid}}><strong>{k}:</strong> {v}</div>
                        ))}
                      </div>
                      {/* Progress bar */}
                      <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                        <span style={{fontSize:11,color:T.textMid}}>Redemptions: {c.redemptions.toLocaleString()} / {c.targetCount.toLocaleString()}</span>
                        <span style={{fontSize:11,fontWeight:700,color:STATUS_COL[c.status]||T.primary}}>{prog}%</span>
                      </div>
                      <div style={{height:6,borderRadius:99,background:"var(--primary-light)",overflow:"hidden"}}>
                        <div style={{height:"100%",width:`${prog}%`,background:STATUS_COL[c.status]||T.primary,borderRadius:99,transition:"width 0.4s"}} />
                      </div>
                    </div>
                    <div style={{display:"flex",gap:8,flexShrink:0,flexDirection:"column",alignItems:"flex-end"}}>
                      <div style={{display:"flex",gap:8}}>
                        <Btn size="sm" variant="ghost" onClick={()=>setDetail(c)}>👁 View</Btn>
                        <Btn size="sm" variant="warning" onClick={()=>openEdit(c)}>✏️ Edit</Btn>
                      </div>
                      {c.status!=="Expired" && <Btn size="sm" variant="danger" onClick={()=>endCampaign(c.id)}>⛔ End</Btn>}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
          <div style={{marginTop:12}}><Card><Pagination page={pg} total={filtered.length} perPage={PER} onChange={setPg} /></Card></div>
        </>
      )}

      {/* Table View */}
      {viewMode==="table" && (
        <Card>
          <Table columns={[
            { key:"id",   label:"ID",      render:v=><span style={{fontFamily:"monospace",color:T.primary,fontWeight:700,fontSize:11}}>{v}</span> },
            { key:"name", label:"Name" },
            { key:"type", label:"Type",    render:v=><Badge color={TYPE_COL[v]||T.primary}>{v}</Badge> },
            { key:"tiers",label:"Tiers" },
            { key:"startDate",label:"Start" },
            { key:"endDate",  label:"End" },
            { key:"redemptions",label:"Redeemed", render:v=>v.toLocaleString() },
            { key:"status",label:"Status", render:v=><StatusBadge status={v}/> },
            { key:"id",   label:"Actions", render:(v,r)=>(
              <div style={{display:"flex",gap:5}}>
                <Btn size="sm" variant="ghost" onClick={()=>setDetail(r)}>View</Btn>
                <Btn size="sm" variant="warning" onClick={()=>openEdit(r)}>Edit</Btn>
                {r.status!=="Expired" && <Btn size="sm" variant="danger" onClick={()=>endCampaign(r.id)}>End</Btn>}
              </div>
            )},
          ]} data={paged} />
          <Pagination page={pg} total={filtered.length} perPage={PER} onChange={setPg} />
        </Card>
      )}

      {/* Add Modal */}
      <Modal open={modal} onClose={()=>setModal(false)} title="📣 Create New Campaign" width={640}>
        <CampaignForm />
        <div style={{display:"flex",gap:10,marginTop:16,paddingTop:14,borderTop:"1px solid #e9ecef"}}>
          <Btn onClick={addCampaign}>Create Campaign</Btn>
          <Btn variant="secondary" onClick={()=>setModal(false)}>Cancel</Btn>
        </div>
      </Modal>

      {/* Edit Modal */}
      <Modal open={!!editModal} onClose={()=>setEdit(null)} title={`✏️ Edit Campaign -- ${editModal?.name}`} width={640}>
        <CampaignForm />
        <div style={{display:"flex",gap:10,marginTop:16,paddingTop:14,borderTop:"1px solid #e9ecef"}}>
          <Btn onClick={updateCampaign}>Save Changes</Btn>
          <Btn variant="secondary" onClick={()=>setEdit(null)}>Cancel</Btn>
        </div>
      </Modal>

      {/* Detail Modal */}
      <Modal open={!!detailModal} onClose={()=>setDetail(null)} title={`📣 Campaign Details -- ${detailModal?.id}`} width={540}>
        {detailModal && (
          <div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:0,border:"1px solid #dee2e6",borderRadius:8,overflow:"hidden",marginBottom:16}}>
              {[["Name",detailModal.name,"1/-1"],["Type",<Badge color={TYPE_COL[detailModal.type]||T.primary}>{detailModal.type}</Badge>],["Status",<StatusBadge status={detailModal.status}/>],["Eligible Tiers",detailModal.tiers],["Start Date",detailModal.startDate],["End Date",detailModal.endDate],["Target Members",(detailModal.targetCount||0).toLocaleString()],["Redemptions",(detailModal.redemptions||0).toLocaleString()],["Budget",`BDT ${(detailModal.budget||0).toLocaleString()}`],["Description",detailModal.desc,"1/-1"]].map(([k,v,col],i)=>(
                <div key={k} style={{padding:"10px 14px",borderBottom:"1px solid #f0f0f0",borderRight:col?"none":i%2===0?"1px solid #dee2e6":"none",gridColumn:col||"auto",background:i%2===0?"#fff":"#fafafa"}}>
                  <div style={{fontSize:10,fontWeight:700,color:"#6c757d",textTransform:"uppercase",marginBottom:3}}>{k}</div>
                  <div style={{fontSize:13,fontWeight:600,color:"#343a40"}}>{v}</div>
                </div>
              ))}
            </div>
            <Btn variant="secondary" onClick={()=>setDetail(null)}>Close</Btn>
          </div>
        )}
      </Modal>
    </div>
  );
};

// FFP RULES DESIGN -- full editable rules per section
const FFPRulesDesign = () => {
  const published = useStore(s => s.programmeRules);

  const [tab,    setTab]    = useState("earning");
  const [rules,  setRules]  = useState({...published});
  const [saved,  setSaved]  = useState({...published});
  const publish = keys => Promise.all(keys.filter(k => rules[k] !== published[k]).map(k => actions.publishRules(k, rules[k]))).then(() => setSaved({...rules}));
  const [toast,  setToast]  = useState(null);
  const [preview,setPreview]= useState(false);
  const showToast = (msg, type="success") => { setToast({msg,type}); setTimeout(()=>setToast(null),3000); };

  const isDirty = rules[tab] !== saved[tab];

  const TABS = [
    { key:"earning",    label:"✈️ Earning Rules" },
    { key:"redemption", label:"🎁 Redemption Rules" },
    { key:"tier",       label:"⭐ Tier Rules" },
    { key:"partners",   label:"🤝 Partner Rules" },
    { key:"general",    label:"📋 General Terms" },
  ];

  return (
    <div>
      {toast && <Toast msg={toast.msg} type={toast.type} />}
      <SectionHeader title="FFP Programme Rules Design"
        subtitle="Define and publish the official rules for the Skystar Frequent Flyer Programme"
        action={
          <div style={{display:"flex",gap:9}}>
            <Btn icon="📤" onClick={()=>publish(Object.keys(rules))}>Publish All</Btn>
          </div>
        } />

      {/* Tab Nav */}
      <div style={{display:"flex",borderBottom:"2px solid #e9ecef",marginBottom:18,overflowX:"auto",flexWrap:"nowrap"}}>
        {TABS.map(t=>(
          <button key={t.key} onClick={()=>setTab(t.key)} style={{
            padding:"10px 18px", cursor:"pointer", background:"transparent", border:"none",
            color:tab===t.key?"var(--primary-mid)":"#6c757d", fontWeight:600, fontSize:13,
            borderBottom:tab===t.key?"2px solid var(--primary-mid)":"2px solid transparent",
            marginBottom:-2, whiteSpace:"nowrap", position:"relative",
          }}>
            {t.label}
            {rules[t.key]!==saved[t.key] && <span style={{position:"absolute",top:8,right:8,width:6,height:6,borderRadius:"50%",background:"#d97706"}} />}
          </button>
        ))}
      </div>

      <Card style={{padding:24}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
          <div style={{fontSize:14,fontWeight:700,color:T.primary}}>{TABS.find(t=>t.key===tab)?.label} -- Edit Mode</div>
          <div style={{display:"flex",gap:8,alignItems:"center"}}>
            {isDirty && <span style={{fontSize:11,color:"#d97706",fontWeight:600}}>⚠️ Unsaved changes</span>}
            <Btn size="sm" variant="ghost" onClick={()=>setPreview(!preview)}>{preview?"✏️ Edit":"👁️ Preview"}</Btn>
          </div>
        </div>

        {preview ? (
          <div style={{background:"#f7fbff",border:`1px solid ${T.border}`,borderRadius:10,padding:20,minHeight:300}}>
            <pre style={{fontFamily:"inherit",fontSize:13,color:T.text,whiteSpace:"pre-wrap",lineHeight:1.8,margin:0}}>{rules[tab]}</pre>
          </div>
        ) : (
          <textarea
            value={rules[tab]}
            onChange={e=>setRules({...rules,[tab]:e.target.value})}
            style={{width:"100%",minHeight:320,padding:16,border:`1.5px solid ${isDirty?"#d97706":T.border}`,borderRadius:10,fontSize:13,color:T.text,background:"#f7fbff",fontFamily:"'Courier New',monospace",lineHeight:1.8,boxSizing:"border-box",resize:"vertical",outline:"none"}}
          />
        )}

        <div style={{display:"flex",gap:9,marginTop:14}}>
          <Btn icon="💾" onClick={()=>{ setSaved({...saved,[tab]:rules[tab]}); showToast(`${TABS.find(t=>t.key===tab)?.label} saved as draft`); }}>Save Draft</Btn>
          <Btn icon="📤" onClick={()=>publish([tab])}>Publish</Btn>
          <Btn variant="secondary" onClick={()=>setRules({...rules,[tab]:published[tab]})}>Revert to Published</Btn>
        </div>

        {isDirty && (
          <div style={{marginTop:12,padding:"8px 14px",background:"#fffbeb",border:"1px solid #fde68a",borderRadius:8,fontSize:12,color:"#92400e"}}>
            ⚠️ You have unsaved changes to <strong>{TABS.find(t=>t.key===tab)?.label}</strong>. Click "Save Draft" to save or "Publish" to go live.
          </div>
        )}
      </Card>
    </div>
  );
};

// AUDIT LOG -- full paginated version with date filter and detail modal
const AuditLog = () => {
  const liveAudit = useStore(s => s.audit);
  const AUDIT_EXT = liveAudit;

  const [pg, setPg]          = useState(1); const PER = 8;
  const [q, setQ]            = useState("");
  const [actionFilter, setAF]= useState("");
  const [adminFilter, setAdm]= useState("");
  const [dateFrom, setDF]    = useState("");
  const [dateTo, setDT]      = useState("");
  const [detail, setDetail]  = useState(null);

  const ACTION_COL = { "Tier Change":"#d97706","Miles Credit":"#16a34a","Member Created":T.primary,"Auto Tier Up":"#8b5cf6","EMD Void":"#dc2626","Suspend Member":"#dc2626","EMD Issued":"#0ea5e9","Rule Created":"#059669","Partner Added":"#e11d48","Award Updated":"#d97706","Campaign Start":"#22c55e" };
  const actions = [...new Set(AUDIT_EXT.map(a=>a.action))];
  const admins  = [...new Set(AUDIT_EXT.map(a=>a.admin))];

  const filtered = AUDIT_EXT.filter(a=>
    (!q           || a.action.toLowerCase().includes(q.toLowerCase()) || a.target.toLowerCase().includes(q.toLowerCase()) || a.detail.toLowerCase().includes(q.toLowerCase()) || a.admin.toLowerCase().includes(q.toLowerCase())) &&
    (!actionFilter|| a.action===actionFilter) &&
    (!adminFilter || a.admin===adminFilter) &&
    (!dateFrom    || a.timestamp>=dateFrom) &&
    (!dateTo      || a.timestamp<=dateTo+" 23:59:59")
  ).sort((a,b)=>b.timestamp.localeCompare(a.timestamp));

  const paged = filtered.slice((pg-1)*PER, pg*PER);

  return (
    <div>
      <SectionHeader title="Audit Log" subtitle="Complete record of all admin actions and system events"
        action={<Btn variant="ghost" icon="⬇️">Export Log</Btn>} />

      <div style={{display:"flex",gap:12,flexWrap:"wrap",marginBottom:16}}>
        {[["Total Events",AUDIT_EXT.length,"📋",T.primary],["Admin Actions",AUDIT_EXT.filter(a=>a.admin!=="SYSTEM").length,"👤","#0ea5e9"],["System Events",AUDIT_EXT.filter(a=>a.admin==="SYSTEM").length,"⚙️","#8b5cf6"],["Unique Admins",[...new Set(AUDIT_EXT.map(a=>a.admin))].length,"🔑","#16a34a"]].map(([l,v,i,c])=>(
          <StatCard key={l} label={l} value={v} icon={i} color={c} />
        ))}
      </div>

      <Card style={{padding:"14px 16px",marginBottom:14}}>
        <div style={{display:"grid",gridTemplateColumns:"2fr 1fr 1fr 1fr 1fr auto",gap:12,alignItems:"flex-end"}}>
          <Input icon="🔍" placeholder="Search action, target, detail..." value={q} onChange={e=>{setQ(e.target.value);setPg(1);}} />
          <Select label="Action"  value={actionFilter} onChange={e=>{setAF(e.target.value);setPg(1);}} options={[{value:"",label:"All Actions"},...actions.map(a=>({value:a,label:a}))]} />
          <Select label="Admin"   value={adminFilter}  onChange={e=>{setAdm(e.target.value);setPg(1);}} options={[{value:"",label:"All Admins"},...admins.map(a=>({value:a,label:a}))]} />
          <Input label="Date From" type="date" value={dateFrom} onChange={e=>{setDF(e.target.value);setPg(1);}} />
          <Input label="Date To"   type="date" value={dateTo}   onChange={e=>{setDT(e.target.value);setPg(1);}} />
          <Btn variant="secondary" onClick={()=>{setQ("");setAF("");setAdm("");setDF("");setDT("");setPg(1);}}>↺</Btn>
        </div>
      </Card>

      <Card>
        <Table columns={[
          { key:"id",        label:"Log ID",    render:v=><span style={{fontFamily:"monospace",fontSize:11,color:T.textLight}}>{v}</span> },
          { key:"timestamp", label:"Timestamp", render:v=><span style={{fontSize:11,fontFamily:"monospace",whiteSpace:"nowrap"}}>{v}</span> },
          { key:"admin",     label:"Admin",     render:v=><span style={{fontFamily:"monospace",fontSize:12,color:v==="SYSTEM"?"#8b5cf6":T.text,fontWeight:600}}>{v}</span> },
          { key:"action",    label:"Action",    render:v=><Badge color={ACTION_COL[v]||T.primary}>{v}</Badge> },
          { key:"target",    label:"Target",    render:v=><span style={{fontFamily:"monospace",fontSize:12,color:T.primary}}>{v}</span> },
          { key:"detail",    label:"Detail",    render:v=><span style={{fontSize:12}}>{v}</span> },
          { key:"ip",        label:"IP",        render:v=><span style={{fontSize:11,fontFamily:"monospace",color:T.textLight}}>{v}</span> },
          { key:"id",        label:"",          render:(v,r)=><Btn size="sm" variant="ghost" onClick={()=>setDetail(r)}>View</Btn> },
        ]} data={paged} />
        <Pagination page={pg} total={filtered.length} perPage={PER} onChange={setPg} />
      </Card>

      <Modal open={!!detail} onClose={()=>setDetail(null)} title={`📋 Audit Event -- ${detail?.id}`} width={500}>
        {detail && (
          <div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:0,border:"1px solid #dee2e6",borderRadius:8,overflow:"hidden",marginBottom:16}}>
              {[["Log ID",detail.id],["Timestamp",detail.timestamp],["Admin ID",detail.admin],["IP Address",detail.ip],["Action",<Badge color={ACTION_COL[detail.action]||T.primary}>{detail.action}</Badge>],["Target",detail.target],["Detail",detail.detail,"1/-1"]].map(([k,v,col],i)=>(
                <div key={k} style={{padding:"10px 14px",borderBottom:"1px solid #f0f0f0",borderRight:col?"none":i%2===0?"1px solid #dee2e6":"none",gridColumn:col||"auto",background:i%2===0?"#fff":"#fafafa"}}>
                  <div style={{fontSize:10,fontWeight:700,color:"#6c757d",textTransform:"uppercase",marginBottom:3}}>{k}</div>
                  <div style={{fontSize:13,fontWeight:600,color:"#343a40",fontFamily:typeof v==="string"&&(k==="Log ID"||k==="Timestamp"||k==="IP Address"||k==="Target")?"monospace":"inherit"}}>{v}</div>
                </div>
              ))}
            </div>
            <Btn variant="secondary" onClick={()=>setDetail(null)}>Close</Btn>
          </div>
        )}
      </Modal>
    </div>
  );
};

// PARTNERS — the partner list and partner billing are two tabs of one page.
const PartnersPage = ({ tab, setPage }) => (
  <div>
    <div className="fdb fx"><FxTabs value={tab === "billing" ? "billing" : "list"} onChange={t => setPage(t === "list" ? "partners" : "partners:billing")}
      tabs={[{ value:"list", label:"Partners" }, { value:"billing", label:"Billing and invoices" }]} /></div>
    {tab === "billing" ? <PartnerBilling bare /> : <Partners />}
  </div>
);

// ─── NAVIGATION ───────────────────────────────────────────────────────────────
const NAV = [
  { id:"dashboard",        label:"Dashboard",        group:"main" },
  { id:"work-queue",       label:"Work Queue",       group:"main" },
  { id:"member-search",    label:"Member Search",    group:"members" },
  { id:"create-member",    label:"Create Member",    group:"members" },
  { id:"households",       label:"Households",       group:"members" },
  { id:"cases",            label:"Service Cases",    group:"members" },
  { id:"level-config",     label:"Tier Levels",      group:"program" },
  { id:"earning-rules",    label:"Earning Rules",    group:"program" },
  { id:"awards",           label:"Award Management", group:"program" },
  { id:"redemption-rules", label:"Redemption Rules", group:"program" },
  { id:"ffp-rules",        label:"FFP Rules Design", group:"program" },
  { id:"campaigns",        label:"Promotions",       group:"program" },
  { id:"partners",         label:"Partners",         group:"partners" },
  { id:"emd",              label:"EMD Management",   group:"operations" },
  { id:"tier-history",     label:"Tier History",     group:"operations" },
  { id:"communications",   label:"Communications",   group:"operations" },
  { id:"jobs",             label:"Scheduled Jobs",   group:"operations" },
  { id:"fraud",            label:"Fraud & Risk",     group:"operations" },
  { id:"reports",          label:"Reports",          group:"admin" },
  { id:"users",            label:"Users & Roles",    group:"admin" },
  { id:"settings",         label:"Settings",         group:"admin" },
  { id:"audit-log",        label:"Audit Log",        group:"admin" },
];

/** Sidebar icons, in the Sales module's icon set (lucide). */
const NAV_ICONS = {
  "dashboard": LayoutDashboard, "work-queue": Inbox, "member-search": Search, "create-member": UserPlus, "households": Home, "cases": Headphones,
  "awards": Award, "redemption-rules": ClipboardList, "level-config": SlidersHorizontal, "earning-rules": Calculator, "ffp-rules": ScrollText, "campaigns": Megaphone,
  "partners": Building2,
  "emd": FileText, "tier-history": History, "communications": Mail, "jobs": Workflow, "fraud": ShieldAlert,
  "reports": FileBarChart, "users": UserCog, "settings": Settings2, "audit-log": ShieldCheck,
};

/** The PSS module tabs of the top bar (as in the Sales header). localhost is mapped to the host this page was opened on. */
const onThisHost = url => url ? url.replace(/^(https?:\/\/)(localhost|127\.0\.0\.1)(?=[:/]|$)/, `$1${window.location.hostname}`) : undefined;
const ENV = import.meta.env;
/** The modules of the Pricing and Sales top menus combined, with the Pricing menu's icons. */
const MODULE_TABS = [
  { label:"Inventory", icon:Briefcase, url:onThisHost(ENV.VITE_MODULE_URL_INVENTORY ?? "http://localhost:5173") },
  { label:"Pricing",   icon:Tag,       url:onThisHost(ENV.VITE_MODULE_URL_PRICING ?? "http://localhost:5175") },
  { label:"Sales",     icon:LineChart, url:onThisHost(ENV.VITE_MODULE_URL_SALES ?? "http://localhost:5174") },
  { label:"DCS",       icon:Monitor,   url:onThisHost(ENV.VITE_MODULE_URL_DCS) },
  { label:"FFP",       icon:Users,     active:true },
  { label:"Reports",   icon:File,      url:onThisHost(ENV.VITE_MODULE_URL_REPORTS) },
  { label:"Administration", icon:Settings, url:onThisHost(ENV.VITE_MODULE_URL_ADMIN) },
];

const GROUPS = [
  { key:"main",       label:"OVERVIEW"    },
  { key:"members",    label:"MEMBERS"     },
  { key:"program",    label:"PROGRAMME"   },
  { key:"partners",   label:"PARTNERS"    },
  { key:"operations", label:"OPERATIONS"  },
  { key:"admin",      label:"ADMINISTRATION" },
];

// ─── APP SHELL ────────────────────────────────────────────────────────────────

// ─── THEMES ──────────────────────────────────────────────────────────────────────────────
const THEMES = [
  { id:"teal",     label:"Ocean Blue",      swatch:"linear-gradient(135deg,#051c33,#0369a1 55%,#06b6d4)" },
  { id:"indigo",   label:"Midnight Indigo", swatch:"linear-gradient(135deg,#1e1b4b,#6366f1)" },
  { id:"ocean",    label:"Sapphire Ocean",  swatch:"linear-gradient(135deg,#0c4a6e,#0ea5e9)" },
  { id:"sky",      label:"Sky High",        swatch:"linear-gradient(135deg,#075985,#38bdf8)" },
  { id:"emerald",  label:"Emerald",         swatch:"linear-gradient(135deg,#064e3b,#10b981)" },
  { id:"forest",   label:"Lush Forest",     swatch:"linear-gradient(135deg,#022c22,#34d399)" },
  { id:"mono",     label:"Monochrome",      swatch:"linear-gradient(135deg,#111827,#6b7280)" },
  { id:"amethyst", label:"Amethyst",        swatch:"linear-gradient(135deg,#5b21b6,#a78bfa)" },
  { id:"sunrise",  label:"Sunrise",         swatch:"linear-gradient(135deg,#fef9c3,#fde047)" },
  { id:"midnight", label:"Burgundy",        swatch:"linear-gradient(135deg,#500724,#db2777)" },
  { id:"custom",   label:"Custom",          swatch:"linear-gradient(135deg,#334155,#1e293b)" },
];

// ─── COLOR PICKER ROW ─────────────────────────────────────────────────────────
function ColorPickerRow({ label, value, onChange }) {
  const [hex, setHex] = useState(value.toUpperCase());
  useEffect(() => { setHex(value.toUpperCase()); }, [value]);
  function handleColorInput(e) {
    const v = e.target.value;
    onChange(v);
    setHex(v.toUpperCase());
  }
  function handleHexInput(e) {
    const v = e.target.value.trim();
    setHex(v.toUpperCase());
    if (/^#?[0-9a-fA-F]{6}$/.test(v)) {
      const h = v.startsWith("#") ? v : "#"+v;
      onChange(h);
    }
  }
  return (
    <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:7 }}>
      <span style={{ fontSize:11, fontWeight:600, color:"#475569", minWidth:62 }}>{label}</span>
      <input type="color" value={value} onChange={handleColorInput}
        style={{ width:28, height:28, borderRadius:"50%", border:"2px solid #e2e8f0", padding:0, cursor:"pointer", background:"none", overflow:"hidden", flexShrink:0, appearance:"none", WebkitAppearance:"none" }} />
      <input type="text" value={hex} onChange={handleHexInput} maxLength={7}
        style={{ flex:1, fontSize:11, fontFamily:"monospace", border:"1px solid #e2e8f0", borderRadius:5, padding:"4px 6px", color:"#334155", background:"#f8fafc", textTransform:"uppercase", outline:"none", boxSizing:"border-box" }} />
    </div>
  );
}

/** Sign-in for FFP admins (the FFP API checks the password and the role's permissions). */
const SignIn = () => {
  const message = useStore(s => s.signInMessage);
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async e => { e.preventDefault(); setBusy(true); await signIn(login.trim(), password); setBusy(false); };
  const field = { width:"100%", padding:"10px 12px", border:"1px solid #cbd5e1", borderRadius:8, fontSize:14, boxSizing:"border-box", fontFamily:"inherit" };
  return (
    <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:"linear-gradient(135deg,#0b3954 0%,#087e8b 100%)" }}>
      <form onSubmit={submit} style={{ width:360, background:"#fff", borderRadius:14, padding:"32px 30px", boxShadow:"0 20px 50px rgba(0,0,0,0.25)" }}>
        <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:22 }}>
          <div style={{ width:38, height:38, borderRadius:10, background:"#087e8b", color:"#fff", display:"flex", alignItems:"center", justifyContent:"center" }}><Plane size={20} /></div>
          <div><div style={{ fontWeight:800, fontSize:17, color:"#0f172a" }}>Skystar FFP Admin</div><div style={{ fontSize:12, color:"#64748b" }}>US-Bangla Airlines · PSS</div></div>
        </div>
        <div style={{ fontSize:12, fontWeight:600, color:"#334155", marginBottom:6 }}>Admin ID or e-mail</div>
        <input autoFocus value={login} onChange={e => setLogin(e.target.value)} placeholder="e.g. ADM001" style={{ ...field, marginBottom:14 }} />
        <div style={{ fontSize:12, fontWeight:600, color:"#334155", marginBottom:6 }}>Password</div>
        <input type="password" value={password} onChange={e => setPassword(e.target.value)} style={{ ...field, marginBottom:14 }} />
        {message && <div role="alert" style={{ fontSize:13, color:"#b91c1c", background:"#fef2f2", border:"1px solid #fecaca", borderRadius:8, padding:"8px 10px", marginBottom:14 }}>{message}</div>}
        <button type="submit" disabled={busy || !login.trim() || !password} style={{ width:"100%", padding:"11px 0", border:"none", borderRadius:8, background:"#087e8b", color:"#fff", fontWeight:700, fontSize:14, cursor:"pointer", opacity: busy || !login.trim() || !password ? 0.6 : 1 }}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <div style={{ fontSize:11, color:"#94a3b8", marginTop:14, lineHeight:1.5 }}>Demo users: ADM001 (Super admin), ADM002 (Programme manager), ADM003 (Service agent), … · password <code>admin123</code></div>
      </form>
    </div>
  );
};

/** Shown instead of the page while the FFP API's data loads, or when the API can't be reached. */
const ApiWait = ({ status, error }) => (
  <div style={{ maxWidth:520, margin:"80px auto", textAlign:"center", color:"#475569", fontSize:14 }}>
    {status === "error" ? <>
      <div style={{ fontSize:16, fontWeight:700, color:"#b91c1c", marginBottom:8 }}>The FFP API isn't answering</div>
      <div style={{ marginBottom:16 }}>{error}</div>
      <div style={{ marginBottom:16 }}>Start everything with <code>start-all.bat</code> (the FFP API runs on port 8082), then try again.</div>
      <button onClick={loadAll} style={{ padding:"8px 18px", borderRadius:6, border:"1px solid #cbd5e1", background:"#fff", cursor:"pointer", fontWeight:600 }}>Try again</button>
    </> : "Loading programme data…"}
  </div>
);

export default function App() {
  // The page lives in the URL hash (#cases, or #work-queue:claims for a tab), so a refresh keeps it and pages can be linked.
  const validPage = h => NAV.some(n => n.id === h.split(":")[0]);
  const [page, setPageState] = useState(() => validPage(window.location.hash.slice(1)) ? window.location.hash.slice(1) : "dashboard");
  const setPage = p => { setPageState(p); if (p !== "member-details" && window.location.hash !== "#" + p) window.history.pushState(null, "", "#" + p); };
  useEffect(() => {
    const onHash = () => { const h = window.location.hash.slice(1); if (validPage(h)) setPageState(h); };
    window.addEventListener("hashchange", onHash); return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const [selectedMember, setSelectedMember] = useState(null);
  const apiStatus = useStore(s => s.status), apiError = useStore(s => s.error), me = useStore(s => s.me);
  const myName = me?.name || "", myRole = me?.role || "", myInitial = myName.slice(0, 1).toUpperCase();
  const [collapsed, setCollapsed] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem("ffp_theme_v3") || "teal");
  const [themePickerOpen, setThemePickerOpen] = useState(false);
  const [customPickerTab, setCustomPickerTab] = useState("nav");
  const [navPrimary, setNavPrimary]   = useState(() => localStorage.getItem("ffp_custom_nav_p")   || "#1e1b4b");
  const [navAccent,  setNavAccent]    = useState(() => localStorage.getItem("ffp_custom_nav_a")   || "#6366f1");
  const [bodyPrimary,setBodyPrimary]  = useState(() => localStorage.getItem("ffp_custom_body_p")  || "#312e81");
  const [bodyAccent, setBodyAccent]   = useState(() => localStorage.getItem("ffp_custom_body_a")  || "#4338ca");
  const [bodyBg,     setBodyBg]       = useState(() => localStorage.getItem("ffp_custom_body_bg") || "#f5f5ff");
  const contentRef = useRef(null);

  useEffect(() => {
    if (contentRef.current) contentRef.current.scrollTop = 0;
  }, [page]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("ffp_theme_v3", theme);
  }, [theme]);

  // Restore custom theme vars on mount if custom was saved
  useEffect(() => {
    if (theme === "custom") applyCustomVars(navPrimary, navAccent, bodyPrimary, bodyAccent, bodyBg);
  }, []); // eslint-disable-line

  function h2r(hex) {
    hex = hex.replace("#","");
    if (hex.length===3) hex = hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];
    const n = parseInt(hex,16);
    return [(n>>16)&255,(n>>8)&255,n&255];
  }
  function darken(hex,a){ return "#"+h2r(hex).map(c=>Math.max(0,Math.round(c*(1-a))).toString(16).padStart(2,"0")).join(""); }
  function lighten(hex,m){ return "#"+h2r(hex).map(c=>Math.min(255,Math.round(c+(255-c)*m)).toString(16).padStart(2,"0")).join(""); }

  function applyCustomVars(np, na, bp, ba, bg) {
    const r = document.documentElement;
    r.style.setProperty("--ffp-custom-main",  np);
    r.style.setProperty("--ffp-custom-dark",  darken(np,0.35));
    r.style.setProperty("--ffp-custom-mid",   darken(np,0.18));
    r.style.setProperty("--ffp-custom-light", lighten(np,0.88));
    r.style.setProperty("--ffp-custom-rgb",   h2r(np).join(", "));
    r.style.setProperty("--ffp-custom-accent",      na);
    r.style.setProperty("--ffp-custom-accent-dark",  darken(na,0.2));
    r.style.setProperty("--ffp-custom-body-primary", bp);
    r.style.setProperty("--ffp-custom-body-bg",      bg);
    r.style.setProperty("--ffp-custom-body-accent",  ba);
    r.style.setProperty("--ffp-custom-body-accent-lt", lighten(ba,0.82));
  }

  function applyNavTheme(np, na) {
    applyCustomVars(np, na, bodyPrimary, bodyAccent, bodyBg);
    setTheme("custom");
    localStorage.setItem("ffp_custom_nav_p", np);
    localStorage.setItem("ffp_custom_nav_a", na);
  }
  function applyBodyTheme(bp, ba, bg) {
    applyCustomVars(navPrimary, navAccent, bp, ba, bg);
    setTheme("custom");
    localStorage.setItem("ffp_custom_body_p",  bp);
    localStorage.setItem("ffp_custom_body_a",  ba);
    localStorage.setItem("ffp_custom_body_bg", bg);
  }

  const currentTheme = THEMES.find(t => t.id === theme) || THEMES[0];

  // Admin store: open a member from any admin page, and the bell's pending-work counts.
  const openMember = id => { const m = MS_DATA.find(x => x.id === id); if (m) { setSelectedMember(m); setPage("member-details"); } };
  const store = useStore(s => s);
  const [bellOpen, setBellOpen] = useState(false);
  const pendingWork = [
    { label:"Adjustments awaiting approval", n:store.adjustments.filter(a => a.status === "Pending").length, page:"work-queue:adjustments" },
    { label:"Missing-miles claims",          n:store.claims.filter(c => c.status === "Pending").length,     page:"work-queue:claims" },
    { label:"Service cases past target",     n:store.cases.filter(caseOverdue).length,                       page:"cases" },
    { label:"Open fraud alerts",             n:store.fraud.filter(f => f.status === "Open").length,          page:"fraud" },
    { label:"Failed jobs",                   n:store.jobs.filter(j => j.lastStatus === "Failed").length,     page:"jobs" },
  ];
  const pendingTotal = pendingWork.reduce((s, w) => s + w.n, 0);

  const [basePage, pageTab] = page.split(":");
  const pages = {
    dashboard:          <Dashboard setPage={setPage} />,
    "member-search":    <MemberSearchPage setPage={setPage} setSelectedMember={setSelectedMember} />,
    "member-details":   <MemberDetails member={selectedMember} setPage={setPage} />,
    "create-member":    <CreateMember setPage={setPage} />,
    awards:             <Awards />,
    "redemption-rules": <RedemptionRules />,
    "level-config":     <LevelConfig />,
    "ffp-rules":        <FFPRulesDesign />,
    emd:                <EMDManagement />,
    "tier-history":     <TierHistory setPage={setPage} setSelectedMember={setSelectedMember} />,
    partners:           <PartnersPage tab={pageTab} setPage={setPage} />,
    campaigns:          <Campaigns />,
    "audit-log":        <AuditLog />,
    "work-queue":       <WorkQueue setPage={setPage} tab={pageTab || "all"} openMember={openMember} />,
    households:         <Households openMember={openMember} />,
    cases:              <ServiceCases openMember={openMember} />,
    "earning-rules":    <EarningRules openMember={openMember} tab={pageTab || "accrual"} setPage={setPage} />,
    communications:     <Communications />,
    jobs:               <BatchJobs />,
    fraud:              <FraudRisk openMember={openMember} />,
    reports:            <Reports />,
    users:              <UsersRoles />,
    settings:           <ProgrammeSettings />,
  };

  const currentNav = NAV.find(n => n.id === basePage || (n.id === "member-search" && page === "member-details"));

  const drawerWidth = collapsed ? 64 : 216;

  if (apiStatus === "signed-out") return <SignIn />;

  return (
    <div style={{ height:"100vh", background:"var(--bg-page)", overflow:"hidden", fontFamily:"var(--font-sans, 'Segoe UI', system-ui, sans-serif)" }}>
      {/* ── Top header bar (the Sales module's header: a fixed wrapper around .header-dark) ── */}
      <div className="ffp-topbar-wrap">
      <div className="header-dark ffp-topbar">
        {/* Left: logo */}
        <div style={{ display:"flex", alignItems:"center", gap:8, minWidth:0, justifySelf:"start" }}>
          <div style={{ width:28, height:28, borderRadius:8, background:"rgba(255,255,255,0.15)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
            <Plane size={14} color="#fff" fill="#fff" style={{ transform:"rotate(-45deg)" }} />
          </div>
          <div style={{ lineHeight:1.25 }}>
            <div style={{ color:"#fff", fontWeight:700, fontSize:14, letterSpacing:"0.025em" }}>USBA</div>
            <div style={{ color:"rgba(255,255,255,0.5)", fontSize:9, letterSpacing:"0.2em", marginTop:-2 }}>PSS PORTAL</div>
          </div>
        </div>

        {/* Centre: module tabs — the Pricing menu's icon + label, the Sales menu's active pill and glowing bar */}
        <nav className="ffp-module-nav">
          {MODULE_TABS.map(m => {
            const Icon = m.icon;
            return (
              <button key={m.label}
                className={`ffp-module-tab${m.active ? " nav-active-pill active" : ""}`}
                title={!m.active && !m.url ? `${m.label} module is not available yet` : undefined}
                onClick={() => { if (!m.active && m.url) window.location.href = m.url; }}>
                <Icon size={15} strokeWidth={2} />
                <span>{m.label}</span>
                {m.active && <div className="nav-active-bar" />}
              </button>
            );
          })}
        </nav>

        {/* Right: actions */}
        <div style={{ display:"flex", alignItems:"center", gap:4, flexShrink:0 }}>
          <a className="ffp-icon-btn ffp-switch-btn" href="/skystar/index.html" title="Switch to member site (SkyStar)" aria-label="Switch to member site (SkyStar)"><ArrowLeftRight size={15} /></a>
          <button className="ffp-icon-btn" title="Search members" onClick={() => setPage("member-search")}><Search size={15} /></button>
          <div style={{ position:"relative" }}>
            <button className="ffp-icon-btn" title="Work waiting for you" style={{ position:"relative" }} onClick={() => setBellOpen(o => !o)} aria-expanded={bellOpen}>
              <Bell size={15} />
              {pendingTotal > 0 && <span className="fx-bell-count">{pendingTotal > 99 ? "99+" : pendingTotal}</span>}
            </button>
            {bellOpen && (
              <div className="fx-bell-menu" onMouseLeave={() => setBellOpen(false)}>
                <header>Waiting for action</header>
                {pendingWork.filter(w => w.n).map(w => (
                  <button key={w.page} type="button" onClick={() => { setPage(w.page); setBellOpen(false); }}><span>{w.label}</span><b>{w.n}</b></button>
                ))}
                {!pendingTotal && <button type="button" disabled>Nothing waiting</button>}
                <footer><button type="button" onClick={() => { setPage("work-queue"); setBellOpen(false); }}>Open work queue</button></footer>
              </div>
            )}
          </div>
          {/* ── Theme Picker ── */}
          <div style={{ position:"relative" }}>
            <button
              onClick={() => setThemePickerOpen(o => !o)}
              title="Change Theme"
              style={{
                width:32, height:32, borderRadius:"50%", border:"2px solid rgba(255,255,255,0.35)",
                background:currentTheme.swatch, cursor:"pointer",
                boxShadow:"0 2px 8px rgba(0,0,0,0.18)", flexShrink:0,
                display:"flex", alignItems:"center", justifyContent:"center",
              }}
            >
              <span style={{ fontSize:14 }}>🎨</span>
            </button>
            {themePickerOpen && (
              <div style={{
                position:"absolute", right:0, top:40, zIndex:1000,
                background:"#fff", border:`1px solid ${T.border}`,
                borderRadius:14, boxShadow:"0 8px 32px rgba(0,0,0,0.18)",
                padding:"14px 12px 12px", width:230,
              }}>
                {/* Close */}
                <button onClick={() => setThemePickerOpen(false)}
                  style={{ position:"absolute", top:8, right:10, background:"none", border:"none", cursor:"pointer", fontSize:15, color:"#94a3b8", padding:"2px 4px" }}>✕</button>

                {/* Title */}
                <div style={{ fontSize:11, fontWeight:700, color:"#64748b", letterSpacing:"0.08em", textTransform:"uppercase", marginBottom:10 }}>Choose Theme</div>

                {/* Swatches grid */}
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:6 }}>
                  {THEMES.map(t => (
                    <button key={t.id}
                      onClick={() => {
                        if (t.id !== "custom") { setTheme(t.id); setThemePickerOpen(false); }
                        else { setTheme("custom"); applyCustomVars(navPrimary, navAccent, bodyPrimary, bodyAccent, bodyBg); }
                      }}
                      title={t.label}
                      style={{
                        display:"flex", flexDirection:"column", alignItems:"center", gap:5,
                        padding:"8px 4px", borderRadius:10, border:"2px solid",
                        borderColor: theme===t.id ? "#1e293b" : "transparent",
                        background: theme===t.id ? "#f1f5f9" : "transparent",
                        cursor:"pointer", transition:"all 0.15s",
                      }}>
                      <div style={{
                        width:28, height:28, borderRadius:"50%",
                        background: t.id==="custom" ? `linear-gradient(135deg,${navPrimary},${navAccent})` : t.swatch,
                        boxShadow: theme===t.id ? "0 0 0 2px #fff, 0 0 0 4px #1e293b" : "0 1px 4px rgba(0,0,0,0.2)",
                        flexShrink:0, transition:"box-shadow 0.15s",
                      }} />
                      <span style={{ fontSize:9, fontWeight:600, color:"#64748b", textAlign:"center", lineHeight:1.25 }}>{t.label}</span>
                    </button>
                  ))}
                </div>

                {/* Divider */}
                <hr style={{ border:"none", borderTop:"1px solid #e2e8f0", margin:"10px 0 8px" }} />

                {/* Custom Colors section */}
                <div style={{ fontSize:11, fontWeight:700, color:"#64748b", letterSpacing:"0.08em", textTransform:"uppercase", marginBottom:8 }}>Custom Colors</div>

                {/* Tabs */}
                <div style={{ display:"flex", gap:4, marginBottom:8 }}>
                  {["nav","body"].map(tab => (
                    <button key={tab} onClick={() => setCustomPickerTab(tab)}
                      style={{
                        flex:1, padding:"5px 4px", fontSize:10, fontWeight:700,
                        border:"1px solid #e2e8f0", borderRadius:6,
                        background: customPickerTab===tab ? "#1e293b" : "#f8fafc",
                        color: customPickerTab===tab ? "#fff" : "#64748b",
                        cursor:"pointer", textAlign:"center", letterSpacing:"0.03em", transition:"all 0.15s",
                      }}>
                      {tab==="nav" ? "Nav & Sidebar" : "Body Content"}
                    </button>
                  ))}
                </div>

                {/* Nav panel */}
                {customPickerTab === "nav" && (
                  <div>
                    <div style={{ height:22, borderRadius:6, marginBottom:8, background:`linear-gradient(90deg,${navPrimary},${navAccent})`, transition:"background 0.25s" }} />
                    <ColorPickerRow label="Primary" value={navPrimary} onChange={setNavPrimary} />
                    <ColorPickerRow label="Accent"  value={navAccent}  onChange={setNavAccent} />
                    <button onClick={() => applyNavTheme(navPrimary, navAccent)}
                      style={{ width:"100%", padding:"7px", border:"none", borderRadius:7, fontSize:11, fontWeight:700, cursor:"pointer", marginTop:4, color:"#fff", background:"linear-gradient(135deg,#334155,#1e293b)", letterSpacing:"0.03em" }}>
                      ▶ Apply Nav Theme
                    </button>
                  </div>
                )}

                {/* Body panel */}
                {customPickerTab === "body" && (
                  <div>
                    <div style={{ height:22, borderRadius:6, marginBottom:8, background:`linear-gradient(90deg,${bodyPrimary},${bodyAccent})`, transition:"background 0.25s" }} />
                    <ColorPickerRow label="Primary"    value={bodyPrimary} onChange={setBodyPrimary} />
                    <ColorPickerRow label="Accent"     value={bodyAccent}  onChange={setBodyAccent} />
                    <ColorPickerRow label="Background" value={bodyBg}      onChange={setBodyBg} />
                    <button onClick={() => applyBodyTheme(bodyPrimary, bodyAccent, bodyBg)}
                      style={{ width:"100%", padding:"7px", border:"none", borderRadius:7, fontSize:11, fontWeight:700, cursor:"pointer", marginTop:4, color:"#fff", background:"linear-gradient(135deg,#334155,#1e293b)", letterSpacing:"0.03em" }}>
                      ▶ Apply Body Colors
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
          <div style={{ width:1, height:20, background:"rgba(255,255,255,0.15)", margin:"0 4px", flexShrink:0 }} />
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <div style={{ textAlign:"right" }}>
              <div style={{ color:"#fff", fontSize:12, fontWeight:600, lineHeight:1.25 }}>{myName}</div>
              <div style={{ color:"rgba(255,255,255,0.5)", fontSize:10, lineHeight:1.25 }}>{myRole}</div>
            </div>
            <div className="ffp-avatar" title={`${myName} (${me?.id})`}>{myInitial}</div>
            <button onClick={signOut} title="Sign out" style={{ background:"rgba(255,255,255,0.12)", border:"1px solid rgba(255,255,255,0.25)", color:"#fff", borderRadius:6, padding:"4px 9px", fontSize:11, fontWeight:600, cursor:"pointer" }}>Sign out</button>
          </div>
        </div>
      </div>

      </div>

      {/* ── Sidebar drawer (the Sales module's sidebar) ── */}
      <aside className="sidebar-dark ffp-drawer" style={{ width:drawerWidth }}>
        <div style={{ height:44, display:"flex", alignItems:"center", justifyContent:collapsed?"center":"space-between", padding:"0 12px", borderBottom:"1px solid rgba(255,255,255,0.1)", flexShrink:0 }}>
          {!collapsed && <span style={{ fontSize:10, fontWeight:700, color:"rgba(255,255,255,0.4)", textTransform:"uppercase", letterSpacing:"0.18em" }}>FFP Admin</span>}
          <button className="ffp-collapse-btn" onClick={() => setCollapsed(c => !c)} aria-label={collapsed ? "Expand" : "Collapse"}>
            {collapsed ? <ChevronsRight size={15} /> : <ChevronsLeft size={15} />}
          </button>
        </div>

        <nav style={{ flex:1, overflowY:"auto", padding:8, scrollbarWidth:"none" }}>
          {GROUPS.map(g => (
            <div key={g.key} style={{ marginBottom:4 }}>
              {!collapsed && <div className="ffp-nav-group">{g.label}</div>}
              {NAV.filter(n => n.group===g.key).map(item => {
                const active = basePage===item.id || (item.id==="member-search" && page==="member-details");
                const Icon = NAV_ICONS[item.id] || LayoutDashboard;
                return (
                  <button key={item.id} onClick={() => setPage(item.id)}
                    title={collapsed ? item.label : undefined}
                    className={`nav-item${active ? " active" : ""}`}
                    style={{ marginBottom:2, ...(collapsed ? { justifyContent:"center", paddingLeft:0, paddingRight:0 } : {}) }}>
                    <Icon size={15} style={{ flexShrink:0 }} />
                    {!collapsed && <span style={{ flex:1, textAlign:"left", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{item.label}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom: user chip */}
        {!collapsed && (
          <div style={{ padding:12, borderTop:"1px solid rgba(255,255,255,0.1)" }}>
            <div style={{ display:"flex", alignItems:"center", gap:8, background:"rgba(255,255,255,0.08)", borderRadius:8, padding:"10px 12px" }}>
              <div className="ffp-avatar" style={{ width:24, height:24, fontSize:10, boxShadow:"none" }}>{myInitial}</div>
              <div style={{ minWidth:0, flex:1 }}>
                <div style={{ color:"#fff", fontSize:11, fontWeight:600, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis", lineHeight:1.25 }}>{myName}</div>
                <span className="ffp-role-chip">{myRole.toUpperCase()}</span>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* ── Content ── */}
      <div ref={contentRef} style={{ position:"fixed", top:48, left:drawerWidth, right:0, bottom:0, overflowY:"auto", padding:20, transition:"left 0.25s" }}>
        {apiStatus === "ready"
          ? <PageBoundary page={page}>{pages[basePage] || pages["dashboard"]}</PageBoundary>
          : <ApiWait status={apiStatus} error={apiError} />}
      </div>
      <ToastHost />
    </div>
  );
}
