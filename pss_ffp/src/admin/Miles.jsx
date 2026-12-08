// Work queue: everything waiting for an administrator (handled in place), with the approval lists for missing-miles claims and miles adjustments.
// New claims and adjustments are raised from the member's page (Member details), not from here.
import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Check, X, RotateCcw, ClipboardCheck, Scale, Headphones, ShieldAlert, Workflow, Receipt, CheckCircle2, XCircle, Info, ChevronDown, Loader2, Search, UserCheck, Play, Ban, ArrowRight } from "lucide-react";
import { LineChart } from "../DashboardCharts.jsx";
import { useStore, actions, computeMiles, ROUTES, CURRENT_ADMIN, memberById, memberName, adminName, daysFromToday, today, monthStarts, monthKey, toast } from "./store.js";
import { Page, Section, Panel, Grid, Kpis, Kpi, Btn, LinkBtn, Toolbar, SearchBox, FilterSelect, Segmented, Tabs, Field, Input, Select, TextArea, Pill, Miles as MilesV, Mono, Muted, MemberCell, AdminCell, DefList, DataTable, Drawer, Notice, Meter, fmt } from "./kit.jsx";

const memberOptions = members => members.map(m => ({ value: m.id, label: `${m.first} ${m.last} · ${m.id} · ${m.tier}` }));
const SLA_HOURS = { Urgent: 4, High: 24, Normal: 72, Low: 120 };
export const caseOverdue = c => c.status !== "Resolved" && (Date.now() - new Date(c.opened.replace(" ", "T")).getTime()) / 36e5 > SLA_HOURS[c.priority];

// ─── WORK QUEUE ────────────────────────────────────────────────────────────────
// "Needs action" lists everything waiting for an administrator. Each item can be handled where it is: quick actions
// on the row, details opened in place (eligibility checks, balance after, risk…), several claims/adjustments approved or
// rejected at once, and the keyboard (j/k to move, Enter to open, x to pick, a to approve).
const KINDS = [
  { value: "Approval", label: "Adjustments", icon: Scale },
  { value: "Claim", label: "Claims", icon: ClipboardCheck },
  { value: "Fraud", label: "Fraud", icon: ShieldAlert },
  { value: "Overdue case", label: "Overdue cases", icon: Headphones },
  { value: "Job", label: "Failed jobs", icon: Workflow },
  { value: "Finance", label: "Invoices", icon: Receipt },
];
const KIND_WEIGHT = { Fraud: 3, "Overdue case": 3, Approval: 2, Claim: 2, Job: 1, Finance: 1 };
const SORTS = [{ value: "oldest", label: "Oldest first" }, { value: "newest", label: "Newest first" }, { value: "urgent", label: "Most urgent" }];
const stamp = s => (s.length > 10 ? s : s + " 09:00:00");
const hoursSince = s => (Date.now() - new Date(stamp(s).replace(" ", "T")).getTime()) / 36e5;
const ageTone = h => (h >= 72 ? "red" : h >= 24 ? "amber" : "gray");
const urgency = i => KIND_WEIGHT[i.tag] * 100 + (i.risk >= 75 || i.priority === "Urgent" ? 100 : 0) + Math.min(i.hours / 24, 99);

/** Pass/fail checks for a missing-miles claim (also shown in the Claims drawer). */
function claimChecks(c, { claims, rbds, settings }) {
  const m = memberById(c.member);
  const age = Math.round((new Date(c.submitted) - new Date(c.flown)) / 864e5);
  const rbd = rbds.find(r => r.rbd === c.rbd);
  const dup = claims.some(x => x.id !== c.id && x.member === c.member && x.flight === c.flight && x.flown === c.flown && x.status === "Approved");
  return [
    [age <= settings.claimWindowDays, `Submitted ${age} days after the flight (window ${settings.claimWindowDays} days)`],
    [rbd && rbd.earn > 0, `Class ${c.rbd} ${rbd ? `earns ${rbd.earn}% of distance` : "is not in the accrual chart"}`],
    [!dup, dup ? "This flight was already credited" : "Not credited before"],
    [m?.status === "Active", `Member account is ${m?.status?.toLowerCase()}`],
  ];
}
const Checks = ({ list }) => (
  <div className="fx-calc">{list.map(([ok, text], i) => <div key={i}><span style={{ display: "flex", gap: 8, alignItems: "center" }}>{ok ? <CheckCircle2 size={15} color="#16a34a" /> : <XCircle size={15} color="#dc2626" />}{text}</span><strong>{ok ? "Pass" : "Fail"}</strong></div>)}</div>
);

/** A button that asks for a second click before doing something hard to undo. */
function ConfirmBtn({ children, confirm = "Click again to confirm", onClick, ...p }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), 3000); return () => clearTimeout(t); }, [armed]);
  return <Btn {...p} onClick={e => { e.stopPropagation(); if (armed) { setArmed(false); onClick(); } else setArmed(true); }}>{armed ? confirm : children}</Btn>;
}

export function WorkQueue({ setPage, tab = "all", openMember }) {
  const setTab = t => setPage(t === "all" ? "work-queue" : `work-queue:${t}`);
  const s = useStore(x => x);
  const claims = s.claims.filter(c => c.status === "Pending");
  const adj = s.adjustments.filter(a => a.status === "Pending");
  const cases = s.cases.filter(c => c.status !== "Resolved");
  const overdue = cases.filter(caseOverdue);
  const fraud = s.fraud.filter(f => f.status === "Open" || f.status === "Investigating");
  const failed = s.jobs.filter(j => j.lastStatus === "Failed");
  const overdueInv = s.billing.filter(b => b.status === "Overdue");
  const partnerName = id => s.partners.find(p => p.id === id)?.name || id;

  const all = [
    ...adj.map(a => ({ key: a.id, rec: a, icon: Scale, at: a.requested, title: `${a.direction} ${a.miles.toLocaleString()} miles for ${memberName(a.member)}`, sub: `${a.id} · ${a.reason} · requested by ${adminName(a.requestedBy)}`, tag: "Approval", member: a.member, own: a.requestedBy === CURRENT_ADMIN })),
    ...claims.map(c => ({ key: c.id, rec: c, icon: ClipboardCheck, at: c.submitted, title: `Missing miles: ${c.flight} ${c.route.replace("-", "–")} for ${memberName(c.member)}`, sub: `${c.id} · ${c.miles.toLocaleString()} miles if approved`, tag: "Claim", member: c.member })),
    ...fraud.filter(f => f.status === "Open").map(f => ({ key: f.id, rec: f, icon: ShieldAlert, at: f.raised, title: f.rule, sub: `${f.id} · ${memberName(f.member)} · risk score ${f.score}`, tag: "Fraud", member: f.member, risk: f.score })),
    ...overdue.map(c => ({ key: c.id, rec: c, icon: Headphones, at: c.opened, title: c.subject, sub: `${c.id} · ${c.priority} priority · past its ${SLA_HOURS[c.priority]} h response target${c.assignee ? ` · ${adminName(c.assignee)}` : " · unassigned"}`, tag: "Overdue case", member: c.member, priority: c.priority })),
    ...failed.map(j => ({ key: j.id, rec: j, icon: Workflow, at: j.lastRun, title: `${j.name} failed`, sub: j.error, tag: "Job" })),
    ...overdueInv.map(b => ({ key: b.id, rec: b, icon: Receipt, at: b.month + "-28", title: `Invoice ${b.id} is overdue`, sub: `${partnerName(b.partner)} · ${fmt.money(b.amount)} · ${fmt.month(b.month)}`, tag: "Finance" })),
  ].map(i => ({ ...i, hours: hoursSince(i.at), pickable: i.tag === "Claim" || (i.tag === "Approval" && !i.own) }));

  const [q, setQ] = useState(""); const [kind, setKind] = useState(""); const [sort, setSort] = useState("oldest");
  const [open, setOpen] = useState(null); const [rejecting, setRejecting] = useState(null); const [reason, setReason] = useState("");
  const [focus, setFocus] = useState(0); const [picked, setPicked] = useState(() => new Set()); const [busy, setBusy] = useState(() => new Set());
  const [bulkReason, setBulkReason] = useState(""); const [bulkBusy, setBulkBusy] = useState(false);
  const listRef = useRef(null);

  const needle = q.trim().toLowerCase();
  const items = all
    .filter(i => (!kind || i.tag === kind) && (!needle || [i.title, i.sub, i.key, i.member && memberName(i.member)].some(v => v && v.toLowerCase().includes(needle))))
    .sort(sort === "urgent" ? (a, b) => urgency(b) - urgency(a) : sort === "newest" ? (a, b) => stamp(b.at).localeCompare(stamp(a.at)) : (a, b) => stamp(a.at).localeCompare(stamp(b.at)));
  const pickedItems = items.filter(i => picked.has(i.key));
  const stale = all.filter(i => i.hours >= 72).length;
  const handledToday = s.audit.filter(a => a.admin === CURRENT_ADMIN && (a.timestamp || "").startsWith(today()) && !/^Signed/.test(a.action)).length;

  // Forget picks and open items that have left the queue (handled here, by someone else, or filtered out).
  const keys = items.map(i => i.key).join("|");
  useEffect(() => {
    const live = new Set(items.map(i => i.key));
    setPicked(p => (([...p].every(k => live.has(k))) ? p : new Set([...p].filter(k => live.has(k)))));
    if (open && !live.has(open)) { setOpen(null); setRejecting(null); }
    setFocus(f => Math.min(f, Math.max(0, items.length - 1)));
  }, [keys]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (key, fn) => {
    setBusy(b => new Set(b).add(key));
    try { return await fn(); } finally { setBusy(b => { const n = new Set(b); n.delete(key); return n; }); }
  };
  const toggleOpen = key => { setOpen(o => (o === key ? null : key)); setRejecting(null); setReason(""); };
  const startReject = i => { setOpen(i.key); setRejecting(i.key); setReason(i.tag === "Claim" ? REJECT_REASONS[0] : ""); };
  const approve = i => i.tag === "Claim" ? run(i.key, () => actions.approveClaim(i.key)) : i.tag === "Approval" && !i.own ? run(i.key, () => actions.approveAdjustment(i.key)) : null;
  const reject = (i, why) => run(i.key, () => (i.tag === "Claim" ? actions.rejectClaim(i.key, why) : actions.rejectAdjustment(i.key, why)));
  const togglePick = i => i.pickable && setPicked(p => { const n = new Set(p); n.has(i.key) ? n.delete(i.key) : n.add(i.key); return n; });
  const pickable = items.filter(i => i.pickable);
  const allPicked = pickable.length > 0 && pickable.every(i => picked.has(i.key));

  async function bulk(kindOfAction) {
    setBulkBusy(true);
    let ok = 0;
    for (const i of pickedItems) {
      const r = await run(i.key, () => kindOfAction === "approve"
        ? (i.tag === "Claim" ? actions.approveClaim(i.key, { quiet: true }) : actions.approveAdjustment(i.key, { quiet: true }))
        : (i.tag === "Claim" ? actions.rejectClaim(i.key, bulkReason.trim(), { quiet: true }) : actions.rejectAdjustment(i.key, bulkReason.trim(), { quiet: true })));
      if (r !== undefined) ok++;
    }
    setBulkBusy(false); setPicked(new Set()); setBulkReason("");
    toast(`${ok} of ${pickedItems.length} item${pickedItems.length === 1 ? "" : "s"} ${kindOfAction === "approve" ? "approved" : "rejected"}`, ok === pickedItems.length ? "ok" : "warn");
  }

  // Keyboard: only on the Needs action tab, and not while typing or with a drawer open.
  useEffect(() => {
    if (tab !== "all") return;
    const onKey = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector(".fx-drawer")) return;
      const i = items[focus];
      if (e.key === "j" || e.key === "ArrowDown") setFocus(f => Math.min(f + 1, items.length - 1));
      else if (e.key === "k" || e.key === "ArrowUp") setFocus(f => Math.max(f - 1, 0));
      else if ((e.key === "Enter" || e.key === "o") && i) toggleOpen(i.key);
      else if (e.key === "x" && i) togglePick(i);
      else if (e.key === "a" && i) approve(i);
      else if (e.key === "Escape") { setOpen(null); setRejecting(null); }
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  });
  useEffect(() => { listRef.current?.querySelector(`li[data-i="${focus}"]`)?.scrollIntoView({ block: "nearest" }); }, [focus]);

  const quick = i => {
    const b = busy.has(i.key);
    const stop = fn => e => { e.stopPropagation(); fn(); };
    switch (i.tag) {
      case "Approval": return <>
        <Btn size="sm" icon={X} disabled={b} onClick={stop(() => startReject(i))}>Reject</Btn>
        <Btn size="sm" kind="primary" icon={b ? Loader2 : Check} disabled={b || i.own} title={i.own ? "You made this request: a second administrator must approve it (four-eyes rule)" : undefined} onClick={stop(() => approve(i))}>Approve</Btn>
      </>;
      case "Claim": return <>
        <Btn size="sm" icon={X} disabled={b} onClick={stop(() => startReject(i))}>Reject</Btn>
        <Btn size="sm" kind="primary" icon={b ? Loader2 : Check} disabled={b} onClick={stop(() => approve(i))}>Approve</Btn>
      </>;
      case "Fraud": return <>
        <Btn size="sm" disabled={b} onClick={stop(() => run(i.key, () => actions.setFraudStatus(i.key, "Cleared")))}>Clear</Btn>
        <Btn size="sm" kind="primary" icon={b ? Loader2 : Search} disabled={b} onClick={stop(() => run(i.key, () => actions.setFraudStatus(i.key, "Investigating")))}>Investigate</Btn>
      </>;
      case "Overdue case": return i.rec.assignee === CURRENT_ADMIN
        ? <Btn size="sm" kind="primary" icon={ArrowRight} onClick={stop(() => setPage("cases"))}>Reply</Btn>
        : <Btn size="sm" kind="primary" icon={b ? Loader2 : UserCheck} disabled={b} onClick={stop(() => run(i.key, () => actions.updateCase(i.key, { assignee: CURRENT_ADMIN, status: i.rec.status === "Open" ? "In progress" : i.rec.status }, "Taken from the work queue", true)))}>Take it</Btn>;
      case "Job": return <Btn size="sm" kind="primary" icon={b || i.rec.running ? Loader2 : Play} disabled={b || i.rec.running} onClick={stop(() => run(i.key, () => actions.runJob(i.key)))}>Re-run</Btn>;
      case "Finance": return <Btn size="sm" kind="primary" icon={b ? Loader2 : CheckCircle2} disabled={b} onClick={stop(() => run(i.key, () => actions.setInvoiceStatus(i.key, "Paid")))}>Mark paid</Btn>;
      default: return null;
    }
  };

  const detail = i => {
    const r = i.rec;
    const rejectForm = (rejecting === i.key) && (
      <div className="fx-q-reject">
        {i.tag === "Claim"
          ? <Field label="Rejection reason"><Select value={reason} onChange={e => setReason(e.target.value)} options={REJECT_REASONS} /></Field>
          : <Field label="Rejection reason" hint="Required; the requester sees it"><TextArea rows={2} autoFocus value={reason} onChange={e => setReason(e.target.value)} /></Field>}
        <div className="fx-actions">
          <Btn size="sm" onClick={() => setRejecting(null)}>Cancel</Btn>
          <Btn size="sm" kind="danger" icon={X} disabled={!reason.trim() || busy.has(i.key)} onClick={() => reject(i, reason.trim())}>Reject {i.tag === "Claim" ? "claim" : "request"}</Btn>
        </div>
      </div>
    );
    switch (i.tag) {
      case "Claim": {
        const b = computeMiles({ route: r.route, rbd: r.rbd, tier: memberById(r.member)?.tier }, s.rbds);
        return <>
          <DefList cols={3} items={[["Member", <MemberCell id={r.member} onOpen={openMember} />], ["Flight", `${r.flight} ${r.route.replace("-", "–")} · class ${r.rbd}`], ["Flown", fmt.day(r.flown)], ["Ticket", <Mono>{r.ticket}</Mono>], ["Member note", r.note || "—", true]]} />
          <Grid cols="1-1">
            <div><h4>Eligibility checks</h4><Checks list={claimChecks(r, s)} /></div>
            <div><h4>Miles to credit</h4><div className="fx-calc">
              <div><span>Base miles ({fmt.n(b.distance)} mi, class {r.rbd})</span><strong>{fmt.n(b.base)}</strong></div>
              <div><span>{memberById(r.member)?.tier} tier bonus</span><strong>{fmt.n(b.bonus)}</strong></div>
              <div className="total"><span>Total</span><strong>{fmt.n(b.total)}</strong></div>
            </div></div>
          </Grid>
          {rejectForm}
        </>;
      }
      case "Approval": {
        const bal = memberById(r.member)?.miles ?? 0; const delta = r.direction === "Credit" ? r.miles : -r.miles;
        return <>
          <Grid cols="1-1">
            <DefList items={[["Member", <MemberCell id={r.member} onOpen={openMember} />, true], ["Reason", r.reason], ["Requested by", <AdminCell id={r.requestedBy} />], ["Note", r.note || "—", true]]} />
            <div className="fx-calc">
              <div><span>Current balance</span><strong>{fmt.n(bal)}</strong></div>
              <div><span>{r.direction}</span><strong><MilesV v={delta} /></strong></div>
              <div className="total"><span>Balance after approval</span><strong>{fmt.n(Math.max(0, bal + delta))}</strong></div>
            </div>
          </Grid>
          {i.own && <Notice tone="warn"><Info size={15} />You made this request, so another administrator has to approve it (four-eyes rule).</Notice>}
          {rejectForm}
        </>;
      }
      case "Fraud": return <>
        <p className="fx-q-text">{r.detail}</p>
        <DefList cols={3} items={[["Member", <MemberCell id={r.member} onOpen={openMember} />], ["Risk score", <span className="fx-q-risk"><Meter value={r.score} /><strong>{r.score}</strong></span>], ["Raised", fmt.dayTime(r.raised)]]} />
        <div className="fx-actions">
          <ConfirmBtn size="sm" kind="danger" icon={Ban} confirm="Suspend the member?" onClick={() => run(i.key, () => actions.setFraudStatus(i.key, "Confirmed", true))}>Confirm fraud and suspend</ConfirmBtn>
          <Btn size="sm" onClick={() => setPage("fraud")}>Open in Fraud &amp; risk</Btn>
        </div>
      </>;
      case "Overdue case": return <>
        <DefList cols={3} items={[["Member", <MemberCell id={r.member} onOpen={openMember} />], ["Category", r.category], ["Channel", r.channel], ["Opened", fmt.dayTime(r.opened)], ["Last update", fmt.dayTime(r.updated)], ["Assignee", r.assignee ? adminName(r.assignee) : "Unassigned"]]} />
        <div className="fx-actions">
          <span className="fdb-muted">Priority</span>
          <Segmented value={r.priority} onChange={p => run(i.key, () => actions.updateCase(i.key, { priority: p }))} options={["Low", "Normal", "High", "Urgent"]} />
          <ConfirmBtn size="sm" icon={CheckCircle2} confirm="Mark resolved?" onClick={() => run(i.key, () => actions.updateCase(i.key, { status: "Resolved" }, "Resolved from the work queue", true))}>Resolve</ConfirmBtn>
          <Btn size="sm" onClick={() => setPage("cases")}>Open case</Btn>
        </div>
      </>;
      case "Job": return <>
        <Notice tone="warn"><Info size={15} />{r.error || "The last run failed."}</Notice>
        <DefList cols={3} items={[["Last run", fmt.dayTime(r.lastRun)], ["Schedule", r.schedule || "—"], ["Owner", r.owner || "—"]]} />
        <div className="fx-actions"><Btn size="sm" onClick={() => setPage("jobs")}>Open Batch jobs</Btn></div>
      </>;
      case "Finance": return <>
        <DefList cols={3} items={[["Partner", partnerName(r.partner)], ["Month", fmt.month(r.month)], ["Amount", fmt.money(r.amount)], ["Miles issued", fmt.n(r.milesIssued)], ["Miles redeemed", fmt.n(r.milesRedeemed)]]} />
        <div className="fx-actions"><Btn size="sm" onClick={() => setPage("partners:billing")}>Open billing</Btn></div>
      </>;
      default: return null;
    }
  };

  return (
    <Page title="Work queue" sub="Everything waiting for an administrator">
      <Section>
        <Kpis>
          <Kpi label="Adjustments to approve" value={adj.length} sub="Above the auto-approval limit" onClick={() => setTab("adjustments")} active={tab === "adjustments"} />
          <Kpi label="Missing-miles claims" value={claims.length} sub="Awaiting review" onClick={() => setTab("claims")} active={tab === "claims"} />
          <Kpi label="Open service cases" value={cases.length} sub={overdue.length ? `${overdue.length} past response target` : "All within target"} tone={overdue.length ? "warn" : undefined} onClick={() => setPage("cases")} />
          <Kpi label="Fraud alerts" value={fraud.length} sub={`${fraud.filter(f => f.score >= 75).length} high risk`} tone={fraud.some(f => f.score >= 75) ? "warn" : undefined} onClick={() => setPage("fraud")} />
          <Kpi label="Failed jobs" value={failed.length} sub={failed.length ? "Needs a re-run" : "All succeeded"} tone={failed.length ? "warn" : undefined} onClick={() => setPage("jobs")} />
        </Kpis>
      </Section>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "all", label: "Needs action", count: all.length }, { value: "claims", label: "Missing-miles claims", count: claims.length }, { value: "adjustments", label: "Miles adjustments", count: adj.length }]} />
      {tab === "claims" && <><Notice><Info size={15} />Members' claims arrive here. To log a claim for a member, open them in Member Search and choose Missing miles.</Notice><Claims openMember={openMember} /></>}
      {tab === "adjustments" && <><Notice><Info size={15} />Adjustments made on a member's page with Add / Use Miles. Requests above the auto-approval limit wait here for a second administrator.</Notice><Adjustments openMember={openMember} /></>}
      {tab === "all" && <Section>
        <div className="fx-q-summary">
          <span><strong>{all.length}</strong> waiting</span>
          <span className={stale ? "warn" : ""}><strong>{stale}</strong> older than 3 days</span>
          <span><strong>{handledToday}</strong> handled by you today · <LinkBtn onClick={() => setPage("audit-log")}>audit log</LinkBtn></span>
        </div>
        <Toolbar right={<Segmented value={sort} onChange={setSort} options={SORTS} />}>
          <SearchBox value={q} onChange={setQ} placeholder="Member, reference or text" />
        </Toolbar>
        <div className="fx-chips" role="group" aria-label="Show">
          <button type="button" className={!kind ? "on" : ""} onClick={() => setKind("")}>All <em>{all.length}</em></button>
          {KINDS.map(k => { const n = all.filter(i => i.tag === k.value).length; return (
            <button key={k.value} type="button" className={kind === k.value ? "on" : ""} disabled={!n} onClick={() => setKind(kind === k.value ? "" : k.value)}><k.icon size={13} />{k.label} <em>{n}</em></button>
          ); })}
        </div>

        {pickedItems.length > 0 && (
          <div className="fx-q-bulk" role="region" aria-label="Selected items">
            <strong>{pickedItems.length} selected</strong>
            <input className="fx-input" placeholder="Reason, to reject them" value={bulkReason} onChange={e => setBulkReason(e.target.value)} />
            <Btn size="sm" kind="danger" icon={X} disabled={bulkBusy || !bulkReason.trim()} onClick={() => bulk("reject")}>Reject {pickedItems.length}</Btn>
            <Btn size="sm" kind="primary" icon={bulkBusy ? Loader2 : Check} disabled={bulkBusy} onClick={() => bulk("approve")}>Approve {pickedItems.length}</Btn>
            <LinkBtn onClick={() => setPicked(new Set())}>Clear</LinkBtn>
          </div>
        )}

        <Panel flush>
          {items.length ? <>
            <div className="fx-q-head">
              <label title="Select every claim and adjustment you can approve"><input type="checkbox" checked={allPicked} disabled={!pickable.length} onChange={() => setPicked(allPicked ? new Set() : new Set(pickable.map(i => i.key)))} /> Select all approvable</label>
              <span className="fdb-muted fx-q-keys"><kbd>j</kbd><kbd>k</kbd> move · <kbd>Enter</kbd> details · <kbd>x</kbd> select · <kbd>a</kbd> approve</span>
            </div>
            <ul className="fx-queue fx-q" ref={listRef}>
              {items.map((i, n) => {
                const isOpen = open === i.key;
                return (
                  <li key={i.key} data-i={n} className={`${isOpen ? "open" : ""}${focus === n ? " focus" : ""}${busy.has(i.key) ? " busy" : ""}${picked.has(i.key) ? " picked" : ""}`}>
                    <div className="fx-q-row" onClick={() => { setFocus(n); toggleOpen(i.key); }}>
                      <span className="fx-q-pick" onClick={e => e.stopPropagation()}>
                        {i.pickable ? <input type="checkbox" checked={picked.has(i.key)} onChange={() => togglePick(i)} aria-label={`Select ${i.key}`} /> : null}
                      </span>
                      <span className={`ic k-${i.tag.replace(" ", "-").toLowerCase()}`}><i.icon size={14} /></span>
                      <span className="tx"><strong>{i.title}</strong><span>{i.sub}</span></span>
                      <span className="fx-actions">
                        <span className={`fx-age t-${ageTone(i.hours)}`} title={fmt.dayTime(stamp(i.at))}>{fmt.ago(stamp(i.at))}</span>
                        {quick(i)}
                        <button type="button" className="fx-q-chev" aria-expanded={isOpen} aria-label={isOpen ? "Hide details" : "Show details"} onClick={e => { e.stopPropagation(); setFocus(n); toggleOpen(i.key); }}><ChevronDown size={16} /></button>
                      </span>
                    </div>
                    {isOpen && <div className="fx-q-detail">{detail(i)}</div>}
                  </li>
                );
              })}
            </ul>
          </> : (
            <div className="fx-empty fx-q-clear">
              <CheckCircle2 size={28} color="#16a34a" />
              <strong>{all.length ? "Nothing matches these filters" : "All clear"}</strong>
              <span>{all.length ? <LinkBtn onClick={() => { setQ(""); setKind(""); }}>Show everything</LinkBtn> : "Nothing is waiting for an administrator."}</span>
            </div>
          )}
        </Panel>
      </Section>}
    </Page>
  );
}

// ─── MISSING-MILES CLAIMS ──────────────────────────────────────────────────────
const REJECT_REASONS = ["Flight older than the claim window", "Award or non-eligible fare class", "Name on ticket does not match member", "Already credited", "Ticket not found in the passenger list", "Other"];

export function Claims({ openMember }) {
  const { claims, members, rbds, settings } = useStore(s => s);
  const [tab, setTab] = useState("Pending"); const [q, setQ] = useState(""); const [sel, setSel] = useState(null);
  const [reason, setReason] = useState(REJECT_REASONS[0]);
  const rows = claims.filter(c => (tab === "All" || c.status === tab) && (!q || [c.id, c.flight, c.ticket, c.member, memberName(c.member)].some(v => v.toLowerCase().includes(q.toLowerCase()))));
  const c = sel && claims.find(x => x.id === sel);
  const count = st => claims.filter(x => x.status === st).length;

  const checks = c ? claimChecks(c, { claims, rbds, settings }) : [];
  const breakdown = c && computeMiles({ route: c.route, rbd: c.rbd, tier: memberById(c.member)?.tier }, rbds);

  return (
    <Page bare>
      <Section>
        <Toolbar right={<Segmented value={tab} onChange={setTab} options={["Pending", "Approved", "Rejected", "All"].map(v => ({ value: v, label: v, count: v === "All" ? claims.length : count(v) }))} />}>
          <SearchBox value={q} onChange={setQ} placeholder="Claim, flight, ticket or member" />
        </Toolbar>
        <DataTable rows={rows} onRowClick={r => setSel(r.id)} selected={sel} initialSort={{ key: "submitted", dir: "desc" }} exportName={`ffp-claims-${today()}.csv`}
          columns={[
            { key: "id", label: "Claim", render: r => <Mono>{r.id}</Mono> },
            { key: "member", label: "Member", render: r => <MemberCell id={r.member} />, csv: r => r.member },
            { key: "flight", label: "Flight", render: r => <span><strong>{r.flight}</strong> {r.route.replace("-", "–")}<small>Class {r.rbd} · flown {fmt.day(r.flown)}</small></span> },
            { key: "ticket", label: "Ticket", render: r => <Mono>{r.ticket}</Mono> },
            { key: "submitted", label: "Submitted", render: r => fmt.day(r.submitted) },
            { key: "status", label: "Status", render: r => <Pill>{r.status}</Pill> },
            { key: "miles", label: "Miles", numeric: true, render: r => fmt.n(r.miles) },
          ]} />
      </Section>

      <Drawer open={!!c} onClose={() => setSel(null)} title={`Claim ${c?.id}`} sub={c && `${memberName(c.member)} · submitted ${fmt.day(c.submitted)}`} width={560}
        footer={c && (c.status === "Pending" ? <>
          <Select value={reason} onChange={e => setReason(e.target.value)} options={REJECT_REASONS} style={{ flex: 1, minWidth: 0, marginRight: 8 }} aria-label="Rejection reason" title="Reason, used if you reject" />
          <Btn kind="danger" icon={X} onClick={() => { actions.rejectClaim(c.id, reason); setSel(null); }}>Reject</Btn>
          <Btn kind="primary" icon={Check} onClick={() => { actions.approveClaim(c.id); setSel(null); }}>Approve and credit</Btn>
        </> : <Btn onClick={() => setSel(null)}>Close</Btn>)}>
        {c && <>
          <DefList items={[["Member", <MemberCell id={c.member} onOpen={openMember} />, true], ["Flight", `${c.flight} ${c.route.replace("-", "–")}`], ["Date flown", fmt.day(c.flown)], ["Booking class", c.rbd], ["Ticket number", <Mono>{c.ticket}</Mono>], ["Member note", c.note || "—", true],
            c.status !== "Pending" && ["Decision", <span><Pill>{c.status}</Pill> by {adminName(c.decidedBy)} on {fmt.day(c.decided)}</span>, true], c.reason && ["Reason", c.reason, true]]} />
          <div><h4>Eligibility checks</h4>
            <Checks list={checks} />
          </div>
          <div><h4>Miles to credit</h4>
            <div className="fx-calc">
              <div><span>Distance {c.route.replace("-", "–")}</span><strong>{fmt.n(breakdown.distance)} mi</strong></div>
              <div><span>Base miles for class {c.rbd}{breakdown.minApplied ? " (minimum applied)" : ""}</span><strong>{fmt.n(breakdown.base)}</strong></div>
              <div><span>{memberById(c.member)?.tier} tier bonus</span><strong>{fmt.n(breakdown.bonus)}</strong></div>
              <div className="total"><span>Total</span><strong>{fmt.n(breakdown.total)}</strong></div>
            </div>
          </div>
        </>}
      </Drawer>
    </Page>
  );
}

export function ClaimForm({ member, onClose }) {
  const { members, rbds } = useStore(x => x);
  const [f, setF] = useState({ member: member || "", flight: "BS", route: "DAC-CXB", rbd: "Y", flown: daysFromToday(-7), ticket: "779-", note: "" });
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const m = memberById(f.member);
  const preview = m ? computeMiles({ route: f.route, rbd: f.rbd, tier: m.tier }, rbds) : null;
  const valid = f.member && /^BS\d{2,4}$/.test(f.flight) && /^\d{3}-\d{10}$/.test(f.ticket) && f.flown;
  return (
    <Drawer open title="Log a missing-miles claim" sub="The claim goes to the pending queue for review" onClose={onClose}
      footer={<><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" disabled={!valid} onClick={() => { actions.createClaim({ ...f }); onClose(); }}>Log claim</Btn></>}>
      <div className="fx-form">
        <Field label="Member" span><Select value={f.member} onChange={set("member")} placeholder="Choose a member" options={memberOptions(members)} /></Field>
        <Field label="Flight number" hint="For example BS141"><Input value={f.flight} onChange={e => setF({ ...f, flight: e.target.value.toUpperCase() })} /></Field>
        <Field label="Date flown"><Input type="date" value={f.flown} max={today()} onChange={set("flown")} /></Field>
        <Field label="Route"><Select value={f.route} onChange={set("route")} options={ROUTES.map(r => ({ value: r.code, label: `${r.from}–${r.to} (${r.miles} mi)` }))} /></Field>
        <Field label="Booking class"><Select value={f.rbd} onChange={set("rbd")} options={rbds.map(r => ({ value: r.rbd, label: `${r.rbd} · ${r.family}` }))} /></Field>
        <Field label="Ticket number" hint="13 digits: 779-XXXXXXXXXX" span><Input value={f.ticket} onChange={set("ticket")} /></Field>
        <Field label="Note" span><TextArea value={f.note} onChange={set("note")} rows={3} /></Field>
      </div>
      {preview && <div className="fx-calc"><div><span>Base miles</span><strong>{fmt.n(preview.base)}</strong></div><div><span>{m.tier} tier bonus</span><strong>{fmt.n(preview.bonus)}</strong></div><div className="total"><span>Miles if approved</span><strong>{fmt.n(preview.total)}</strong></div></div>}
    </Drawer>
  );
}

// ─── ADJUSTMENTS (maker–checker) ───────────────────────────────────────────────
const ADJ_REASONS = ["Goodwill", "Service recovery", "Correction", "Fraud recovery", "Migration"];

export function Adjustments({ openMember }) {
  const { adjustments, members, settings } = useStore(s => s);
  const [tab, setTab] = useState("Pending"); const [sel, setSel] = useState(null); const [why, setWhy] = useState("");
  const rows = adjustments.filter(a => tab === "All" || a.status === tab);
  const a = sel && adjustments.find(x => x.id === sel);
  const count = st => adjustments.filter(x => x.status === st).length;

  return (
    <Page bare>
      <Section>
        <Toolbar right={<Segmented value={tab} onChange={setTab} options={["Pending", "Approved", "Rejected", "All"].map(v => ({ value: v, label: v, count: v === "All" ? adjustments.length : count(v) }))} />} />
        <DataTable rows={rows} onRowClick={r => { setSel(r.id); setWhy(""); }} selected={sel} initialSort={{ key: "requested", dir: "desc" }} exportName={`ffp-adjustments-${today()}.csv`}
          columns={[
            { key: "id", label: "Request", render: r => <Mono>{r.id}</Mono> },
            { key: "member", label: "Member", render: r => <MemberCell id={r.member} />, csv: r => r.member },
            { key: "reason", label: "Reason", render: r => <span>{r.reason}<small>{r.note}</small></span> },
            { key: "requestedBy", label: "Requested by", render: r => <span><AdminCell id={r.requestedBy} /><small>{fmt.ago(r.requested)}</small></span> },
            { key: "status", label: "Status", render: r => <span><Pill>{r.status}</Pill>{r.decidedBy && <small>{r.decidedBy === "AUTO" ? "Auto-approved" : adminName(r.decidedBy)}</small>}</span> },
            { key: "miles", label: "Miles", numeric: true, sortValue: r => r.direction === "Credit" ? r.miles : -r.miles, render: r => <MilesV v={r.direction === "Credit" ? r.miles : -r.miles} /> },
          ]} />
      </Section>

      <Drawer open={!!a} onClose={() => setSel(null)} title={`Adjustment ${a?.id}`} sub={a && `${a.direction} for ${memberName(a.member)}`}
        footer={a && (a.status === "Pending" ? <>
          <Btn onClick={() => setSel(null)} style={{ marginRight: "auto" }}>Close</Btn>
          <Btn kind="danger" icon={X} disabled={!why.trim()} onClick={() => { actions.rejectAdjustment(a.id, why.trim()); setSel(null); }}>Reject</Btn>
          <Btn kind="primary" icon={Check} disabled={a.requestedBy === CURRENT_ADMIN} title={a.requestedBy === CURRENT_ADMIN ? "A second administrator must approve your own request" : undefined} onClick={() => { actions.approveAdjustment(a.id); setSel(null); }}>Approve and post</Btn>
        </> : <Btn onClick={() => setSel(null)}>Close</Btn>)}>
        {a && <>
          <div className="fx-calc">
            <div><span>Current balance</span><strong>{fmt.n(memberById(a.member)?.miles)}</strong></div>
            <div><span>{a.direction}</span><strong><MilesV v={a.direction === "Credit" ? a.miles : -a.miles} /></strong></div>
            <div className="total"><span>{a.status === "Pending" ? "Balance after approval" : "Status"}</span><strong>{a.status === "Pending" ? fmt.n(Math.max(0, memberById(a.member)?.miles + (a.direction === "Credit" ? a.miles : -a.miles))) : a.status}</strong></div>
          </div>
          <DefList items={[["Member", <MemberCell id={a.member} onOpen={openMember} />, true], ["Reason", a.reason], ["Requested by", <AdminCell id={a.requestedBy} />], ["Note", a.note, true], ["Requested", fmt.dayTime(a.requested)], a.decided && ["Decided", fmt.dayTime(a.decided)], a.rejection && ["Rejection reason", a.rejection, true]]} />
          {a.status === "Pending" && a.requestedBy === CURRENT_ADMIN && <Notice tone="warn"><Info size={15} />You made this request, so another administrator has to approve it (four-eyes rule).</Notice>}
          {a.status === "Pending" && <Field label="Rejection reason" hint="Required to reject"><TextArea rows={2} value={why} onChange={e => setWhy(e.target.value)} /></Field>}
        </>}
      </Drawer>
    </Page>
  );
}

export { memberOptions, SLA_HOURS };
