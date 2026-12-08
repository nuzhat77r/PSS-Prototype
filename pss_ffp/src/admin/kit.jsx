// UI kit for the loyalty admin pages — same restrained look as the dashboard (.fdb-*), plus .fx-* pieces.
import { Component, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronUp, ArrowUpDown, Search, X, Download } from "lucide-react";
import { onToast, memberById, TIER_COLOR, adminName } from "./store.js";
import "./admin.css";

// ─── Formatting ────────────────────────────────────────────────────────────────
export const fmt = {
  n: v => (v ?? 0).toLocaleString("en-US"),
  miles: v => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toLocaleString("en-US")}`,
  money: (v, cur = "BDT") => `${cur} ${Math.round(v).toLocaleString("en-US")}`,
  day: iso => iso ? new Date(iso.slice(0, 10) + "T00:00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—",
  dayTime: s => s ? `${fmt.day(s)} · ${s.slice(11, 16)}` : "—",
  month: ym => new Date(ym + "-01T00:00:00").toLocaleDateString("en-GB", { month: "short", year: "numeric" }),
  ago: s => {
    if (!s) return "—";
    const ms = Date.now() - new Date(s.replace(" ", "T")).getTime();
    const h = Math.round(ms / 36e5);
    if (h < 1) return "just now"; if (h < 24) return `${h} h ago`;
    const d = Math.round(h / 24); return d === 1 ? "yesterday" : d < 60 ? `${d} days ago` : fmt.day(s);
  },
  pct: v => `${Math.round(v)}%`,
};

export function downloadCSV(filename, columns, rows) {
  const esc = v => { const s = String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const csv = [columns.map(c => esc(c.label)).join(","), ...rows.map(r => columns.map(c => esc(c.csv ? c.csv(r) : r[c.key])).join(","))].join("\n");
  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ─── Layout ────────────────────────────────────────────────────────────────────
/** A page; `bare` renders it without its header, for use inside another page's tab. */
export const Page = ({ title, sub, actions, children, bare }) => bare ? (
  <div className="fdb fx fx-bare">{actions && <div className="fx-bare-actions">{actions}</div>}{children}</div>
) : (
  <div className="fdb fx">
    <header className="fdb-head">
      <div><h1 className="fdb-title">{title}</h1>{sub && <p className="fdb-sub">{sub}</p>}</div>
      {actions && <div className="fdb-head-actions">{actions}</div>}
    </header>
    {children}
  </div>
);
export const Section = ({ title, aside, children }) => (
  <section className="fdb-section">
    {title && <div className="fdb-section-head"><h2>{title}</h2>{aside && <span>{aside}</span>}</div>}
    {children}
  </section>
);
export const Panel = ({ title, meta, action, children, flush, className = "" }) => (
  <section className={`fdb-panel${flush ? " flush" : ""} ${className}`}>
    {(title || meta || action) && <header className="fdb-panel-head">{title && <h3>{title}</h3>}{meta && <span className="fdb-panel-meta">{meta}</span>}{action}</header>}
    <div className="fdb-panel-body">{children}</div>
  </section>
);
export const Grid = ({ cols = "1-1", children }) => <div className={`fdb-grid fdb-grid-${cols}`}>{children}</div>;
export const Kpis = ({ children }) => <div className="fdb-kpis">{children}</div>;
export const Kpi = ({ label, value, sub, tone, onClick, active }) => {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag type={onClick ? "button" : undefined} className={`fdb-kpi${active ? " fx-kpi-on" : ""}`} onClick={onClick}>
      <div className="fdb-kpi-label">{label}</div>
      <div className="fdb-kpi-value">{value}</div>
      {sub && <div className={`fdb-kpi-note${tone === "warn" ? " warn" : ""}`}>{tone === "warn" && <span className="fdb-dot warn" />}{sub}</div>}
    </Tag>
  );
};

// ─── Controls ──────────────────────────────────────────────────────────────────
export const Btn = ({ children, kind, size, icon: Icon, ...p }) => (
  <button type="button" className={`fdb-btn${kind ? " " + kind : ""}${size === "sm" ? " fx-sm" : ""}`} {...p}>{Icon && <Icon size={size === "sm" ? 13 : 15} />}{children}</button>
);
export const LinkBtn = ({ children, ...p }) => <button type="button" className="fx-link" {...p}>{children}</button>;

export const Toolbar = ({ children, right }) => <div className="fx-toolbar"><div className="fx-toolbar-l">{children}</div>{right && <div className="fx-toolbar-r">{right}</div>}</div>;
export const SearchBox = ({ value, onChange, placeholder = "Search" }) => (
  <label className="fx-search"><Search size={15} />
    <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} />
    {value && <button type="button" aria-label="Clear" onClick={() => onChange("")}><X size={13} /></button>}
  </label>
);
export const FilterSelect = ({ label, value, onChange, options }) => (
  <label className="fx-filter"><span>{label}</span>
    <select value={value} onChange={e => onChange(e.target.value)}>
      <option value="">All</option>
      {options.map(o => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}
    </select>
  </label>
);
export const Segmented = ({ value, onChange, options }) => (
  <div className="fx-seg" role="tablist">
    {options.map(o => { const v = o.value ?? o; return <button key={v} type="button" role="tab" aria-selected={value === v} className={value === v ? "on" : ""} onClick={() => onChange(v)}>{o.label ?? o}{o.count != null && <em>{o.count}</em>}</button>; })}
  </div>
);
export const Tabs = ({ value, onChange, tabs }) => (
  <div className="fx-tabs" role="tablist">
    {tabs.map(t => { const v = t.value ?? t; return <button key={v} type="button" role="tab" aria-selected={value === v} className={value === v ? "on" : ""} onClick={() => onChange(v)}>{t.label ?? t}{t.count != null && <em>{t.count}</em>}</button>; })}
  </div>
);

export const Field = ({ label, hint, children, span }) => (
  <label className={`fx-field${span ? " span" : ""}`}><span className="fx-field-label">{label}</span>{children}{hint && <span className="fx-hint">{hint}</span>}</label>
);
export const Input = p => <input className="fx-input" {...p} />;
export const TextArea = p => <textarea className="fx-input" rows={4} {...p} />;
export const Select = ({ options, placeholder, ...p }) => (
  <select className="fx-input" {...p}>
    {placeholder && <option value="">{placeholder}</option>}
    {options.map(o => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}
  </select>
);
export const Toggle = ({ checked, onChange, label }) => (
  <label className="fx-toggle"><input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} /><span className="fx-toggle-ui" /><span>{label}</span></label>
);

// ─── Display ───────────────────────────────────────────────────────────────────
const TONES = {
  Pending: "amber", Open: "blue", "In progress": "violet", "Waiting on member": "amber", Resolved: "green",
  Approved: "green", Rejected: "red", Posted: "green", Reversed: "gray", Active: "green", Inactive: "gray", Suspended: "red", Disabled: "gray", Dissolved: "gray",
  Issued: "blue", Used: "green", Expired: "gray", Cancelled: "gray", Paid: "green", Sent: "blue", Draft: "gray", Overdue: "red",
  Investigating: "amber", Cleared: "gray", Confirmed: "red", Succeeded: "green", Failed: "red", Running: "blue", Live: "green", Paused: "gray",
  Urgent: "red", High: "amber", Normal: "blue", Low: "gray",
};
export const Pill = ({ children, tone }) => <span className={`fx-pill t-${tone || TONES[children] || "gray"}`}><i />{children}</span>;
export const Tier = ({ tier }) => <span className="fx-tier"><i style={{ background: TIER_COLOR[tier] }} />{tier}</span>;
export const Miles = ({ v }) => <span className={`fx-miles ${v > 0 ? "pos" : v < 0 ? "neg" : ""}`}>{fmt.miles(v)}</span>;
export const Mono = ({ children }) => <span className="fx-mono">{children}</span>;
export const Muted = ({ children }) => <span className="fdb-muted">{children}</span>;

export const MemberCell = ({ id, sub, onOpen }) => {
  const m = memberById(id);
  if (!m) return <Mono>{id}</Mono>;
  return (
    <span className="fdb-person">
      <span className="fdb-avatar">{m.first[0]}{m.last[0]}</span>
      <span><strong>{onOpen ? <LinkBtn onClick={e => { e.stopPropagation(); onOpen(id); }}>{m.first} {m.last}</LinkBtn> : `${m.first} ${m.last}`}</strong><small>{sub ?? `${m.id} · ${m.tier}`}</small></span>
    </span>
  );
};
export const AdminCell = ({ id }) => <span className={id === "SYSTEM" || id === "AUTO" ? "fdb-muted" : ""}>{id === "AUTO" ? "Auto-approved" : adminName(id)}</span>;

export const DefList = ({ items, cols = 2 }) => (
  <dl className="fx-dl" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
    {items.filter(Boolean).map(([k, v, span]) => <div key={k} style={span ? { gridColumn: "1 / -1" } : undefined}><dt>{k}</dt><dd>{v ?? "—"}</dd></div>)}
  </dl>
);
export const Meter = ({ value, max = 100, tone }) => (
  <span className={`fx-meter t-${tone || (value >= 75 ? "red" : value >= 50 ? "amber" : "blue")}`} role="meter" aria-valuenow={value} aria-valuemax={max}>
    <span style={{ width: `${Math.min(100, value / max * 100)}%` }} />
  </span>
);
export const Empty = ({ children = "Nothing here" }) => <div className="fx-empty">{children}</div>;
export const Notice = ({ children, tone = "info" }) => <div className={`fx-notice t-${tone}`}>{children}</div>;

// ─── Data table: sortable, paginated, with optional CSV export ─────────────────
export function DataTable({ columns, rows, rowKey = "id", onRowClick, pageSize = 12, empty = "No records match the filters", initialSort, exportName, selected }) {
  const [sort, setSort] = useState(initialSort || null);
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [rows.length]);
  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find(c => c.key === sort.key);
    const val = col?.sortValue || (r => r[sort.key]);
    return [...rows].sort((a, b) => { const x = val(a), y = val(b); const r = typeof x === "number" && typeof y === "number" ? x - y : String(x ?? "").localeCompare(String(y ?? "")); return sort.dir === "asc" ? r : -r; });
  }, [rows, sort, columns]);
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const cur = Math.min(page, pages);
  const shown = sorted.slice((cur - 1) * pageSize, cur * pageSize);
  const toggle = c => { if (c.sortable === false || !c.key) return; setSort(s => s?.key === c.key ? { key: c.key, dir: s.dir === "asc" ? "desc" : "asc" } : { key: c.key, dir: c.numeric ? "desc" : "asc" }); };

  return (
    <div className="fx-table-wrap">
      <div className="fx-table-scroll">
        <table className="fdb-table fx-table">
          <thead><tr>{columns.map((c, i) => {
            const on = !!sort && !!c.key && sort.key === c.key;
            const sortable = c.key && c.sortable !== false;
            return (
              <th key={i} className={`${c.numeric ? "fdb-right" : ""}${sortable ? " fx-sortable" : ""}`} style={c.width ? { width: c.width } : undefined} onClick={() => toggle(c)} aria-sort={on ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}>
                {c.label}{sortable && c.label && <span className={`fx-sort${on ? " on" : ""}`}>{on ? (sort.dir === "asc" ? <ChevronUp size={12} /> : <ChevronDown size={12} />) : <ArrowUpDown size={11} />}</span>}
              </th>
            );
          })}</tr></thead>
          <tbody>
            {shown.map(r => (
              <tr key={r[rowKey]} className={`${onRowClick ? "fx-click" : ""}${selected === r[rowKey] ? " fx-sel" : ""}`} onClick={onRowClick ? () => onRowClick(r) : undefined}>
                {columns.map((c, i) => <td key={i} className={c.numeric ? "fdb-right fdb-num" : c.className}>{c.render ? c.render(r) : r[c.key]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <Empty>{empty}</Empty>}
      </div>
      {(rows.length > pageSize || exportName) && (
        <footer className="fx-table-foot">
          <span>{rows.length ? `${(cur - 1) * pageSize + 1}–${Math.min(cur * pageSize, rows.length)} of ${fmt.n(rows.length)}` : "0 records"}</span>
          <div className="fx-pager">
            {exportName && <Btn size="sm" icon={Download} onClick={() => downloadCSV(exportName, columns.filter(c => c.label && (c.csv || c.key)), sorted)}>Export CSV</Btn>}
            {pages > 1 && <>
              <Btn size="sm" disabled={cur === 1} onClick={() => setPage(cur - 1)}>Previous</Btn>
              <span>Page {cur} of {pages}</span>
              <Btn size="sm" disabled={cur === pages} onClick={() => setPage(cur + 1)}>Next</Btn>
            </>}
          </div>
        </footer>
      )}
    </div>
  );
}

// ─── Drawer (side sheet for details and forms) ─────────────────────────────────
export function Drawer({ open, title, sub, onClose, children, footer, width = 520 }) {
  useEffect(() => {
    if (!open) return;
    const k = e => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  // Portalled to <body>: the content pane is position:fixed (its own stacking context), which would trap the drawer under the top bar.
  return createPortal(
    <div className="fx-scrim" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <aside className="fx-drawer fdb fx" style={{ width }} role="dialog" aria-modal="true" aria-label={title}>
        <header className="fx-drawer-head">
          <div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>
          <button type="button" className="fx-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </header>
        <div className="fx-drawer-body">{children}</div>
        {footer && <footer className="fx-drawer-foot">{footer}</footer>}
      </aside>
    </div>,
    document.body
  );
}

// ─── Error boundary: a failing page shows a message instead of blanking the app ─
export class PageBoundary extends Component {
  constructor(p) { super(p); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidUpdate(prev) { if (prev.page !== this.props.page && this.state.error) this.setState({ error: null }); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="fdb fx"><div className="fx-notice t-warn" style={{ marginTop: 8 }}>
        <span><strong>This page could not be displayed.</strong> {String(this.state.error.message || this.state.error)}. Other pages still work — pick one from the menu.</span>
      </div></div>
    );
  }
}

// ─── Toast host (render once in the shell) ─────────────────────────────────────
export function ToastHost() {
  const [items, setItems] = useState([]);
  useEffect(() => onToast(t => { setItems(x => [...x, t]); setTimeout(() => setItems(x => x.filter(i => i.key !== t.key)), 3800); }), []);
  return <div className="fx-toasts" aria-live="polite">{items.map(t => <div key={t.key} className={`fx-toast t-${t.tone}`}><i />{t.msg}</div>)}</div>;
}
