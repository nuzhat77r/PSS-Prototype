// Partner billing, fraud & risk, scheduled jobs and member communications.
import { useState } from "react";
import { Send, CheckCircle2, Play, Pause, Plus, Save, Info, Mail, Smartphone, BellRing, Loader2 } from "lucide-react";
import { ColumnChart } from "../DashboardCharts.jsx";
import { useStore, actions, toast, PARTNERS, memberById, memberName, adminName, today } from "./store.js";
import { Page, Section, Panel, Grid, Kpis, Kpi, Btn, Toolbar, SearchBox, FilterSelect, Segmented, Field, Input, Select, TextArea, Toggle, Pill, Mono, Muted, MemberCell, AdminCell, DefList, DataTable, Drawer, Notice, Meter, Miles as MilesV, fmt } from "./kit.jsx";

const partnerName = id => PARTNERS.find(p => p.id === id)?.name ?? id;

// ─── PARTNER BILLING ───────────────────────────────────────────────────────────
export function PartnerBilling({ bare }) {
  const billing = useStore(s => s.billing);
  const [partner, setPartner] = useState(""); const [status, setStatus] = useState("");
  const rows = billing.filter(b => (!partner || b.partner === partner) && (!status || b.status === status));
  const months = [...new Set(billing.map(b => b.month))].sort();
  const outstanding = billing.filter(b => b.status === "Sent" || b.status === "Overdue");
  const overdue = billing.filter(b => b.status === "Overdue");
  const byMonth = months.map(m => ({ label: fmt.month(m).split(" ")[0], value: billing.filter(b => b.month === m && (!partner || b.partner === partner)).reduce((s, b) => s + b.amount, 0) }));
  const byPartner = PARTNERS.map(p => ({ ...p, miles: billing.filter(b => b.partner === p.id).reduce((s, b) => s + b.milesIssued, 0), amount: billing.filter(b => b.partner === p.id).reduce((s, b) => s + b.amount, 0) })).sort((a, b) => b.amount - a.amount);
  const maxAmt = Math.max(...byPartner.map(p => p.amount));

  return (
    <Page bare={bare} title="Partner billing" sub="Partners buy miles to award their customers; the airline invoices them monthly">
      <Section>
        <Kpis>
          <Kpi label="Miles sold, 6 months" value={fmt.n(billing.reduce((s, b) => s + b.milesIssued, 0))} sub={`${PARTNERS.length} partners`} />
          <Kpi label="Billed, 6 months" value={fmt.money(billing.filter(b => b.status !== "Draft").reduce((s, b) => s + b.amount, 0))} sub="Excluding drafts" />
          <Kpi label="Outstanding" value={fmt.money(outstanding.reduce((s, b) => s + b.amount, 0))} sub={`${outstanding.length} invoices sent, not paid`} onClick={() => setStatus("Sent")} active={status === "Sent"} />
          <Kpi label="Overdue" value={overdue.length} sub={fmt.money(overdue.reduce((s, b) => s + b.amount, 0))} tone={overdue.length ? "warn" : undefined} onClick={() => setStatus("Overdue")} active={status === "Overdue"} />
          <Kpi label="Drafts to send" value={billing.filter(b => b.status === "Draft").length} sub="Current month" onClick={() => setStatus("Draft")} active={status === "Draft"} />
        </Kpis>
      </Section>
      <Section title="Revenue">
        <Grid cols="3-2">
          <Panel title="Billed per month" meta={partner ? partnerName(partner) : "All partners"}><ColumnChart data={byMonth} height={220} tip={d => <><strong>{d.label}</strong><span>{fmt.money(d.value)}</span></>} /></Panel>
          <Panel title="By partner" meta="6 months">
            <div className="fdb-rows">
              <div className="fdb-row fdb-row-head" style={{ gridTemplateColumns: "minmax(0,1fr) 90px 110px" }}><span>Partner</span><span>Miles</span><span>Billed</span></div>
              {byPartner.map(p => (
                <button key={p.id} type="button" className="fdb-row" style={{ gridTemplateColumns: "minmax(0,1fr) 90px 110px", border: "none", background: "none", font: "inherit", cursor: "pointer", width: "100%" }} onClick={() => setPartner(partner === p.id ? "" : p.id)} title="Filter the invoices">
                  <span className="fdb-row-fill" style={{ width: `${p.amount / maxAmt * 100}%` }} />
                  <span className="fdb-row-name" style={{ fontWeight: partner === p.id ? 600 : 400, whiteSpace: "nowrap" }} title={p.type}>{p.name}</span>
                  <span className="fdb-muted">{fmt.n(p.miles)}</span>
                  <span className="fdb-num">{fmt.money(p.amount)}</span>
                </button>
              ))}
            </div>
          </Panel>
        </Grid>
      </Section>
      <Section title="Invoices">
        <Toolbar>
          <FilterSelect label="Partner" value={partner} onChange={setPartner} options={PARTNERS.map(p => ({ value: p.id, label: p.name }))} />
          <FilterSelect label="Status" value={status} onChange={setStatus} options={["Draft", "Sent", "Paid", "Overdue"]} />
        </Toolbar>
        <DataTable rows={rows} initialSort={{ key: "month", dir: "desc" }} exportName={`ffp-partner-invoices-${today()}.csv`}
          columns={[
            { key: "id", label: "Invoice", render: r => <Mono>{r.id}</Mono> },
            { key: "partner", label: "Partner", render: r => partnerName(r.partner), csv: r => partnerName(r.partner) },
            { key: "month", label: "Period", render: r => fmt.month(r.month) },
            { key: "milesIssued", label: "Miles sold", numeric: true, render: r => fmt.n(r.milesIssued) },
            { key: "milesRedeemed", label: "Redeemed at partner", numeric: true, render: r => r.milesRedeemed ? fmt.n(r.milesRedeemed) : <Muted>—</Muted> },
            { key: "amount", label: "Amount", numeric: true, render: r => fmt.money(r.amount) },
            { key: "status", label: "Status", render: r => <Pill>{r.status}</Pill> },
            { label: "", sortable: false, render: r => <span className="fx-actions">
              {r.status === "Draft" && <Btn size="sm" icon={Send} onClick={() => actions.setInvoiceStatus(r.id, "Sent")}>Send</Btn>}
              {(r.status === "Sent" || r.status === "Overdue") && <Btn size="sm" icon={CheckCircle2} onClick={() => actions.setInvoiceStatus(r.id, "Paid")}>Mark paid</Btn>}
            </span> },
          ]} />
      </Section>
    </Page>
  );
}

// ─── FRAUD & RISK ──────────────────────────────────────────────────────────────
const RULES = [
  ["Redemption soon after a large adjustment", "Award redeemed within 7 days of a credit above 10,000 miles", 80],
  ["Several accounts share one passport", "Same passport or national ID on more than one account", 75],
  ["Log-in from a new country, then redemption", "Redemption within 24 h of a first log-in from a new country", 60],
  ["Claims velocity", "More than 3 missing-miles claims in 30 days", 55],
  ["Partner accrual spike", "Partner miles above 5× the member's 6-month average", 50],
  ["Award issued to a third party", "Award beneficiary not in the member's household or nominee list", 40],
];
export function FraudRisk({ openMember }) {
  const { fraud, tx } = useStore(s => s);
  const [tab, setTab] = useState("Active"); const [sel, setSel] = useState(null); const [rules, setRules] = useState(() => RULES.map(() => true));
  const rows = fraud.filter(f => tab === "All" || (tab === "Active" ? f.status === "Open" || f.status === "Investigating" : f.status === tab));
  const f = sel && fraud.find(x => x.id === sel);
  const open = fraud.filter(x => x.status === "Open" || x.status === "Investigating");
  return (
    <Page title="Fraud and risk" sub="Alerts raised by the detection rules, scored 0–100">
      <Section>
        <Kpis>
          <Kpi label="Open alerts" value={fraud.filter(x => x.status === "Open").length} sub="Not picked up" tone={fraud.some(x => x.status === "Open") ? "warn" : undefined} />
          <Kpi label="Under investigation" value={fraud.filter(x => x.status === "Investigating").length} />
          <Kpi label="High risk" value={open.filter(x => x.score >= 75).length} sub="Score 75 or more" />
          <Kpi label="Confirmed fraud" value={fraud.filter(x => x.status === "Confirmed").length} sub="Accounts suspended" />
          <Kpi label="Rules active" value={rules.filter(Boolean).length} sub={`of ${RULES.length}`} />
        </Kpis>
      </Section>
      <Section title="Alerts">
        <Toolbar right={<Segmented value={tab} onChange={setTab} options={["Active", "Cleared", "Confirmed", "All"]} />} />
        <DataTable rows={rows} onRowClick={r => setSel(r.id)} selected={sel} initialSort={{ key: "score", dir: "desc" }}
          columns={[
            { key: "id", label: "Alert", render: r => <Mono>{r.id}</Mono> },
            { key: "rule", label: "Rule", render: r => <span><strong>{r.rule}</strong><small>{r.detail}</small></span> },
            { key: "member", label: "Member", render: r => <MemberCell id={r.member} /> },
            { key: "score", label: "Score", numeric: true, render: r => <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}><Meter value={r.score} />{r.score}</span> },
            { key: "status", label: "Status", render: r => <Pill>{r.status}</Pill> },
            { key: "raised", label: "Raised", render: r => <Muted>{fmt.ago(r.raised)}</Muted> },
          ]} />
      </Section>
      <Section title="Detection rules">
        <Panel flush>
          <table className="fdb-table fx-table"><thead><tr><th>Rule</th><th>Condition</th><th className="fdb-right">Base score</th><th className="fdb-right">Active</th></tr></thead>
            <tbody>{RULES.map(([name, cond, score], i) => (
              <tr key={name}><td><strong>{name}</strong></td><td>{cond}</td><td className="fdb-right fdb-num">{score}</td>
                <td className="fdb-right"><Toggle checked={rules[i]} onChange={v => { setRules(r => r.map((x, j) => j === i ? v : x)); toast(`Rule "${name}" ${v ? "enabled" : "disabled"}`, v ? "ok" : "warn"); }} label="" /></td></tr>
            ))}</tbody>
          </table>
        </Panel>
      </Section>

      <Drawer open={!!f} onClose={() => setSel(null)} title={f?.rule} sub={f && `${f.id} · raised ${fmt.dayTime(f.raised)}`} width={580}
        footer={f && (f.status === "Open" || f.status === "Investigating" ? <>
          {f.status === "Open" && <Btn style={{ marginRight: "auto" }} onClick={() => actions.setFraudStatus(f.id, "Investigating")}>Start investigating</Btn>}
          <Btn onClick={() => { actions.setFraudStatus(f.id, "Cleared"); setSel(null); }}>Clear — not fraud</Btn>
          <Btn kind="danger" onClick={() => { actions.setFraudStatus(f.id, "Confirmed", true); setSel(null); }}>Confirm and suspend</Btn>
        </> : <Btn onClick={() => setSel(null)}>Close</Btn>)}>
        {f && <>
          <div className="fx-calc"><div className="total"><span>Risk score</span><strong style={{ display: "inline-flex", gap: 10, alignItems: "center" }}><Meter value={f.score} />{f.score}</strong></div></div>
          <DefList items={[["Member", <MemberCell id={f.member} onOpen={openMember} />], ["Account status", <Pill>{memberById(f.member)?.status}</Pill>], ["What happened", f.detail, true], ["Status", <Pill>{f.status}</Pill>], ["Owner", f.owner ? adminName(f.owner) : "Unassigned"]]} />
          <Panel title="Recent transactions" meta={memberName(f.member)} flush>
            <DataTable rows={tx.filter(t => t.member === f.member).slice(0, 6)} pageSize={6}
              columns={[{ key: "at", label: "Date", render: r => fmt.day(r.at) }, { key: "source", label: "Description" }, { key: "miles", label: "Miles", numeric: true, render: r => <MilesV v={r.miles} /> }]} />
          </Panel>
          {(f.status === "Open" || f.status === "Investigating") && <Notice tone="warn"><Info size={15} />Confirming suspends the member's account, so they cannot earn or redeem until an agent reinstates it.</Notice>}
        </>}
      </Drawer>
    </Page>
  );
}

// ─── BATCH JOBS ────────────────────────────────────────────────────────────────
export function BatchJobs() {
  const jobs = useStore(s => s.jobs);
  const failed = jobs.filter(j => j.lastStatus === "Failed");
  return (
    <Page title="Scheduled jobs" sub="Background processes that post miles, review tiers, expire miles and send statements">
      <Section>
        <Kpis>
          <Kpi label="Jobs" value={jobs.length} sub={`${jobs.filter(j => j.enabled).length} enabled`} />
          <Kpi label="Failed last run" value={failed.length} sub={failed.map(j => j.name).join(", ") || "None"} tone={failed.length ? "warn" : undefined} />
          <Kpi label="Running now" value={jobs.filter(j => j.running).length} />
          <Kpi label="Records last run" value={fmt.n(jobs.reduce((s, j) => s + j.records, 0))} sub="All jobs" />
        </Kpis>
      </Section>
      <Section>
        {failed.map(j => <Notice key={j.id} tone="warn"><Info size={15} /><span><strong>{j.name}</strong> failed at {fmt.dayTime(j.lastRun)}: {j.error}. Run it again once the cause is fixed.</span></Notice>)}
        <DataTable rows={jobs} pageSize={20}
          columns={[
            { key: "name", label: "Job", render: r => <span><strong>{r.name}</strong><small>{r.schedule}</small></span> },
            { key: "lastStatus", label: "Last run", render: r => r.running ? <Pill tone="blue">Running</Pill> : <span title={r.lastSummary || ""}><Pill>{r.lastStatus}</Pill><small>{fmt.ago(r.lastRun)}{r.lastSummary ? ` · ${r.lastSummary}` : ""}</small></span> },
            { key: "dur", label: "Duration", numeric: true, render: r => r.dur >= 60 ? `${Math.floor(r.dur / 60)} min ${r.dur % 60} s` : `${r.dur} s` },
            { key: "records", label: "Records", numeric: true, render: r => fmt.n(r.records) },
            { key: "enabled", label: "Schedule", render: r => <Pill tone={r.enabled ? "green" : "gray"}>{r.enabled ? "Live" : "Paused"}</Pill> },
            { label: "", sortable: false, render: r => <span className="fx-actions">
              <Btn size="sm" icon={r.enabled ? Pause : Play} onClick={() => actions.toggleJob(r.id)}>{r.enabled ? "Pause" : "Resume"}</Btn>
              <Btn size="sm" kind="primary" icon={r.running ? Loader2 : Play} disabled={r.running} onClick={() => actions.runJob(r.id)}>{r.running ? "Running…" : "Run now"}</Btn>
            </span> },
          ]} />
      </Section>
    </Page>
  );
}

// ─── COMMUNICATIONS ────────────────────────────────────────────────────────────
const CH_ICON = { Email: Mail, SMS: Smartphone, Push: BellRing };
const TRIGGERS = ["Enrolment", "Tier upgrade", "Tier review in 60 days", "Miles expiry warning", "Monthly statement", "Award issued", "Claim submitted", "Account security", "Member birthday", "Manual campaign"];
const PLACEHOLDERS = ["{{first_name}}", "{{last_name}}", "{{member_id}}", "{{tier}}", "{{miles_balance}}", "{{expiring_miles}}"];

export function Communications() {
  const { templates, members } = useStore(s => s);
  const [channel, setChannel] = useState(""); const [q, setQ] = useState(""); const [edit, setEdit] = useState(null);
  const rows = templates.filter(t => (!channel || t.channel === channel) && (!q || t.name.toLowerCase().includes(q.toLowerCase()) || t.trigger.toLowerCase().includes(q.toLowerCase())));
  const emails = templates.filter(t => t.openRate != null);
  return (
    <Page title="Communications" sub="Automatic e-mails, SMS and push messages sent to members"
      actions={<Btn kind="primary" icon={Plus} onClick={() => setEdit({ name: "", channel: "Email", trigger: "Manual campaign", status: "Draft", subject: "", body: "Dear {{first_name}},\n\n" })}>New template</Btn>}>
      <Section>
        <Kpis>
          <Kpi label="Live templates" value={templates.filter(t => t.status === "Live").length} sub={`${templates.length} in total`} />
          <Kpi label="Messages sent, 30 days" value={fmt.n(templates.reduce((s, t) => s + t.sent30, 0))} />
          <Kpi label="Average open rate" value={fmt.pct(emails.reduce((s, t) => s + t.openRate, 0) / Math.max(1, emails.length))} sub="E-mail and push" />
          {["Email", "SMS"].map(c => <Kpi key={c} label={c === "Email" ? "E-mail" : c} value={templates.filter(t => t.channel === c).length} sub="Templates" onClick={() => setChannel(channel === c ? "" : c)} active={channel === c} />)}
        </Kpis>
      </Section>
      <Section>
        <Toolbar>
          <SearchBox value={q} onChange={setQ} placeholder="Template or trigger" />
          <FilterSelect label="Channel" value={channel} onChange={setChannel} options={["Email", "SMS", "Push"]} />
        </Toolbar>
        <DataTable rows={rows} onRowClick={r => setEdit(r)}
          columns={[
            { key: "name", label: "Template", render: r => { const I = CH_ICON[r.channel]; return <span style={{ display: "flex", gap: 10, alignItems: "center" }}><I size={15} color="#6b7280" /><span><strong>{r.name}</strong><small>{r.id}</small></span></span>; } },
            { key: "channel", label: "Channel" },
            { key: "trigger", label: "Sent when" },
            { key: "sent30", label: "Sent, 30 days", numeric: true, render: r => fmt.n(r.sent30) },
            { key: "openRate", label: "Open rate", numeric: true, sortValue: r => r.openRate ?? -1, render: r => r.openRate != null ? fmt.pct(r.openRate) : <Muted>—</Muted> },
            { key: "status", label: "Status", render: r => <Pill>{r.status}</Pill> },
          ]} />
      </Section>
      {edit && <TemplateDrawer t={edit} sample={members[0]} onClose={() => setEdit(null)} />}
    </Page>
  );
}

function TemplateDrawer({ t, sample, onClose }) {
  const [f, setF] = useState(t);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const fill = s => s.replace(/{{first_name}}/g, sample.first).replace(/{{last_name}}/g, sample.last).replace(/{{member_id}}/g, sample.id).replace(/{{tier}}/g, sample.tier).replace(/{{miles_balance}}/g, fmt.n(sample.miles)).replace(/{{expiring_miles}}/g, "2,400");
  const smsLen = f.channel === "SMS" ? fill(f.body).length : 0;
  return (
    <Drawer open title={t.id ? f.name || "Template" : "New template"} sub={t.id} onClose={onClose} width={640}
      footer={<>
        <Btn icon={Send} style={{ marginRight: "auto" }} onClick={() => toast(`Test ${f.channel === "Email" ? "e-mail" : f.channel} sent to the admin inbox`)}>Send test</Btn>
        <Btn onClick={onClose}>Cancel</Btn>
        <Btn kind="primary" icon={Save} disabled={!f.name.trim() || !f.body.trim()} onClick={() => { actions.saveTemplate(f); onClose(); }}>Save</Btn>
      </>}>
      <div className="fx-form">
        <Field label="Name" span><Input value={f.name} onChange={set("name")} /></Field>
        <Field label="Channel"><Select value={f.channel} onChange={set("channel")} options={["Email", "SMS", "Push"]} /></Field>
        <Field label="Sent when"><Select value={f.trigger} onChange={set("trigger")} options={TRIGGERS.includes(f.trigger) ? TRIGGERS : [f.trigger, ...TRIGGERS]} /></Field>
        {f.channel === "Email" && <Field label="Subject" span><Input value={f.subject} onChange={set("subject")} /></Field>}
        <Field label="Message" span hint={f.channel === "SMS" ? `${smsLen} characters · ${Math.max(1, Math.ceil(smsLen / 160))} SMS` : `Placeholders: ${PLACEHOLDERS.join("  ")}`}><TextArea rows={8} value={f.body} onChange={set("body")} /></Field>
        <Field label="Status" span><Toggle checked={f.status === "Live"} onChange={v => setF({ ...f, status: v ? "Live" : "Draft" })} label={f.status === "Live" ? "Live — sent automatically" : "Draft — not sent"} /></Field>
      </div>
      <div><h4>Preview for {sample.first} {sample.last}</h4>
        <div className="fx-msg staff">{f.channel === "Email" && <header><strong>{fill(f.subject || "(no subject)")}</strong></header>}{fill(f.body)}</div>
      </div>
    </Drawer>
  );
}
