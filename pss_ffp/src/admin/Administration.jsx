// Reports, admin users & roles, programme settings.
import { useMemo, useState } from "react";
import { ArrowLeftRight, Download, Eye, Plus, Save, RotateCcw, Info, Coins, LineChart as LineIcon, Layers, Receipt, Hourglass, Users, ShieldCheck, ScrollText } from "lucide-react";
import { useStore, getState, actions, monthKeys, TIERS, PARTNERS, PERMISSION_AREAS, PERMISSION_LEVELS, CURRENT_ADMIN, memberName, adminName, today } from "./store.js";
import { Page, Section, Panel, Grid, Kpis, Kpi, Btn, Toolbar, Tabs, Field, Input, Select, Toggle, Pill, Tier, Mono, Muted, AdminCell, DataTable, Drawer, Notice, downloadCSV, fmt } from "./kit.jsx";

// ─── REPORTS ───────────────────────────────────────────────────────────────────
export function Reports() {
  const s = useStore(x => x);
  const [open, setOpen] = useState(null);
  const value = s.settings.mileValue, keep = 1 - s.settings.breakage / 100;
  const outstanding = s.members.reduce((a, m) => a + m.miles, 0);

  const reports = useMemo(() => {
    const sumBy = (k, f) => s.tx.filter(t => t.at.startsWith(k) && f(t)).reduce((a, t) => a + t.miles, 0);
    return [
      { id: "liability", icon: Coins, name: "Miles liability", desc: "Outstanding miles by tier, valued at the mile value and adjusted for expected breakage. For the finance close.",
        columns: [{ key: "tier", label: "Tier" }, { key: "members", label: "Members", numeric: true }, { key: "miles", label: "Outstanding miles", numeric: true, render: r => fmt.n(r.miles) }, { key: "gross", label: `Gross value (${s.settings.currency})`, numeric: true, render: r => fmt.n(r.gross) }, { key: "net", label: `After ${s.settings.breakage}% breakage`, numeric: true, render: r => fmt.n(r.net) }],
        rows: TIERS.map(t => { const ms = s.members.filter(m => m.tier === t); const miles = ms.reduce((a, m) => a + m.miles, 0); return { id: t, tier: t, members: ms.length, miles, gross: Math.round(miles * value), net: Math.round(miles * value * keep) }; }) },
      { id: "activity", icon: LineIcon, name: "Accrual and redemption", desc: "Miles earned, redeemed and expired per month over the last 12 months.",
        columns: [{ key: "month", label: "Month", render: r => fmt.month(r.month) }, { key: "earned", label: "Earned", numeric: true, render: r => fmt.n(r.earned) }, { key: "redeemed", label: "Redeemed", numeric: true, render: r => fmt.n(r.redeemed) }, { key: "expired", label: "Expired", numeric: true, render: r => fmt.n(r.expired) }, { key: "net", label: "Net", numeric: true, render: r => fmt.miles(r.net) }],
        rows: monthKeys(12).map(k => { const earned = sumBy(k, t => t.miles > 0), redeemed = -sumBy(k, t => t.type === "Redemption"), expired = -sumBy(k, t => t.type === "Expiry"); return { id: k, month: k, earned, redeemed, expired, net: earned - redeemed - expired }; }) },
      { id: "tiers", icon: Layers, name: "Tier distribution", desc: "Members and average balance per tier, with account status.",
        columns: [{ key: "tier", label: "Tier" }, { key: "active", label: "Active", numeric: true }, { key: "other", label: "Inactive or suspended", numeric: true }, { key: "avg", label: "Average balance", numeric: true, render: r => fmt.n(r.avg) }],
        rows: TIERS.map(t => { const ms = s.members.filter(m => m.tier === t); return { id: t, tier: t, active: ms.filter(m => m.status === "Active").length, other: ms.filter(m => m.status !== "Active").length, avg: Math.round(ms.reduce((a, m) => a + m.miles, 0) / Math.max(1, ms.length)) }; }) },
      { id: "partners", icon: Receipt, name: "Partner statement", desc: "Miles sold and amounts billed per partner, with what is still unpaid.",
        columns: [{ key: "name", label: "Partner" }, { key: "miles", label: "Miles sold", numeric: true, render: r => fmt.n(r.miles) }, { key: "billed", label: "Billed", numeric: true, render: r => fmt.n(r.billed) }, { key: "unpaid", label: "Unpaid", numeric: true, render: r => fmt.n(r.unpaid) }],
        rows: PARTNERS.map(p => { const b = s.billing.filter(x => x.partner === p.id); return { id: p.id, name: p.name, miles: b.reduce((a, x) => a + x.milesIssued, 0), billed: b.filter(x => x.status !== "Draft").reduce((a, x) => a + x.amount, 0), unpaid: b.filter(x => x.status === "Sent" || x.status === "Overdue").reduce((a, x) => a + x.amount, 0) }; }) },
      { id: "claims", icon: Hourglass, name: "Claims and adjustments", desc: "Every missing-miles claim and manual adjustment, with who decided it.",
        columns: [{ key: "id", label: "Reference" }, { key: "kind", label: "Kind" }, { key: "member", label: "Member", render: r => memberName(r.member) }, { key: "miles", label: "Miles", numeric: true, render: r => fmt.miles(r.miles) }, { key: "status", label: "Status" }, { key: "by", label: "Decided by", render: r => r.by ? adminName(r.by) : "—" }],
        rows: [...s.claims.map(c => ({ id: c.id, kind: "Claim", member: c.member, miles: c.miles, status: c.status, by: c.decidedBy })), ...s.adjustments.map(a => ({ id: a.id, kind: "Adjustment", member: a.member, miles: a.direction === "Credit" ? a.miles : -a.miles, status: a.status, by: a.decidedBy === "AUTO" ? null : a.decidedBy }))] },
      { id: "transactions", icon: ArrowLeftRight, name: "Miles transactions", desc: "Every ledger line for the last 12 months: earned, redeemed, expired and adjusted. Per-member history is in Member Search.",
        columns: [{ key: "at", label: "Date" }, { key: "id", label: "Transaction" }, { key: "member", label: "Member", render: r => memberName(r.member) }, { key: "type", label: "Type" }, { key: "source", label: "Description" }, { key: "miles", label: "Miles", numeric: true, render: r => fmt.miles(r.miles) }],
        rows: s.tx },
      { id: "members", icon: Users, name: "Member list", desc: "All members with tier, balance and status, for CRM or a mailing.",
        columns: [{ key: "id", label: "Member" }, { key: "name", label: "Name" }, { key: "email", label: "E-mail" }, { key: "tier", label: "Tier" }, { key: "miles", label: "Balance", numeric: true, render: r => fmt.n(r.miles) }, { key: "status", label: "Status" }],
        rows: s.members.map(m => ({ ...m, name: `${m.first} ${m.last}` })) },
    ];
  }, [s, value, keep]);
  const r = open && reports.find(x => x.id === open);

  return (
    <Page title="Reports" sub="Programme reports to preview and download as CSV">
      <Section>
        <Kpis>
          <Kpi label="Outstanding miles" value={fmt.n(outstanding)} sub={`${s.members.length} member accounts`} />
          <Kpi label="Liability, gross" value={fmt.money(outstanding * value, s.settings.currency)} sub={`${value} ${s.settings.currency} per mile`} />
          <Kpi label="Liability after breakage" value={fmt.money(outstanding * value * keep, s.settings.currency)} sub={`${s.settings.breakage}% expected never to be redeemed`} />
          <Kpi label="Redemption ratio" value={fmt.pct(-s.tx.filter(t => t.type === "Redemption").reduce((a, t) => a + t.miles, 0) / Math.max(1, s.tx.filter(t => t.miles > 0).reduce((a, t) => a + t.miles, 0)) * 100)} sub="Redeemed ÷ earned, 12 months" />
        </Kpis>
      </Section>
      <Section title="Available reports">
        <div className="fx-cards">
          {reports.map(x => (
            <article key={x.id} className="fx-card">
              <h3><x.icon size={16} />{x.name}</h3>
              <p>{x.desc}</p>
              <footer><Muted>{x.rows.length} rows</Muted><span className="fx-actions">
                <Btn size="sm" icon={Eye} onClick={() => setOpen(x.id)}>Preview</Btn>
                <Btn size="sm" icon={Download} disabled={!x.rows.length} onClick={() => downloadCSV(`ffp-${x.id}-${today()}.csv`, x.columns, x.rows)}>CSV</Btn>
              </span></footer>
            </article>
          ))}
        </div>
      </Section>
      <Drawer open={!!r} onClose={() => setOpen(null)} title={r?.name} sub={r?.desc} width={760}
        footer={r && <><Btn onClick={() => setOpen(null)}>Close</Btn><Btn kind="primary" icon={Download} disabled={!r.rows.length} onClick={() => downloadCSV(`ffp-${r.id}-${today()}.csv`, r.columns, r.rows)}>Download CSV</Btn></>}>
        {r && <DataTable rows={r.rows} columns={r.columns.map(c => c.key === "tier" ? { ...c, render: x => <Tier tier={x.tier} /> } : c)} pageSize={14} />}
      </Drawer>
    </Page>
  );
}

// ─── USERS & ROLES ─────────────────────────────────────────────────────────────
export function UsersRoles() {
  const { admins, roles } = useStore(s => s);
  const [tab, setTab] = useState("users"); const [edit, setEdit] = useState(null);
  const roleNames = Object.keys(roles);
  return (
    <Page title="Users and roles" sub="Who can use the FFP back office, and what each role may do"
      actions={tab === "users" && <Btn kind="primary" icon={Plus} onClick={() => setEdit({ name: "", email: "", role: "Service agent", status: "Active", mfa: true })}>Add user</Btn>}>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "users", label: "Users", count: admins.length }, { value: "roles", label: "Roles and permissions", count: roleNames.length }]} />
      {tab === "users" ? <>
        <Kpis>
          <Kpi label="Active users" value={admins.filter(a => a.status === "Active").length} sub={`${admins.length} accounts`} />
          <Kpi label="Without two-factor sign-in" value={admins.filter(a => !a.mfa && a.status === "Active").length} sub="Should be zero" tone={admins.some(a => !a.mfa && a.status === "Active") ? "warn" : undefined} />
          <Kpi label="Can approve adjustments" value={admins.filter(a => a.status === "Active" && roles[a.role]?.[2] === 3).length} sub="Second approvers" />
          <Kpi label="Not signed in for 30 days" value={admins.filter(a => a.status === "Active" && (!a.lastLogin || a.lastLogin < new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10))).length} />
        </Kpis>
        <Section>
          <DataTable rows={admins} onRowClick={r => setEdit(r)} pageSize={20}
            columns={[
              { key: "name", label: "User", render: r => <span className="fdb-person"><span className="fdb-avatar">{r.name.split(" ").map(w => w[0]).join("").slice(0, 2)}</span><span><strong>{r.name}{r.id === CURRENT_ADMIN && <Muted> · you</Muted>}</strong><small>{r.email}</small></span></span> },
              { key: "id", label: "ID", render: r => <Mono>{r.id}</Mono> },
              { key: "role", label: "Role" },
              { key: "mfa", label: "Two-factor", render: r => <Pill tone={r.mfa ? "green" : "amber"}>{r.mfa ? "On" : "Off"}</Pill> },
              { key: "lastLogin", label: "Last sign-in", render: r => <Muted>{fmt.ago(r.lastLogin)}</Muted> },
              { key: "status", label: "Status", render: r => <Pill>{r.status}</Pill> },
            ]} />
        </Section>
      </> : (
        <Section>
          <Notice><Info size={15} />View: can see. Edit: can create and change. Approve: can also approve other people's requests. Super admin is fixed.</Notice>
          <Panel flush>
            <div className="fx-table-scroll">
              <table className="fdb-table fx-table fx-matrix">
                <thead><tr><th>Area</th>{roleNames.map(r => <th key={r}>{r}<small style={{ fontWeight: 400 }}>{admins.filter(a => a.role === r).length} users</small></th>)}</tr></thead>
                <tbody>{PERMISSION_AREAS.map((area, i) => (
                  <tr key={area}><td><strong>{area}</strong></td>
                    {roleNames.map(r => (
                      <td key={r}><select className={`fx-level l${roles[r][i]}`} value={roles[r][i]} disabled={r === "Super admin"} onChange={e => actions.setPermission(r, i, +e.target.value)} aria-label={`${r}: ${area}`}>
                        {PERMISSION_LEVELS.map((l, j) => <option key={l} value={j}>{l}</option>)}
                      </select></td>
                    ))}
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </Panel>
        </Section>
      )}
      {edit && <UserDrawer u={edit} roles={roleNames} onClose={() => setEdit(null)} />}
    </Page>
  );
}
function UserDrawer({ u, roles, onClose }) {
  const [f, setF] = useState(u);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const [password, setPassword] = useState("");
  const valid = f.name.trim() && /^\S+@\S+\.\S+$/.test(f.email) && (u.id ? !password || password.length >= 6 : password.length >= 6);
  const self = u.id === CURRENT_ADMIN;
  return (
    <Drawer open title={u.id ? u.name : "Add user"} sub={u.id ? `${u.id} · last sign-in ${fmt.ago(u.lastLogin)}` : "Give them a first password; they can change it later"} onClose={onClose}
      footer={<><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" icon={Save} disabled={!valid} onClick={() => actions.saveAdmin({ ...f, name: f.name.trim(), ...(password ? { password } : {}) }).then(ok => ok && onClose())}>Save</Btn></>}>
      <div className="fx-form">
        <Field label="Full name" span><Input value={f.name} onChange={set("name")} /></Field>
        <Field label="Work e-mail" span><Input type="email" value={f.email} onChange={set("email")} /></Field>
        <Field label="Role"><Select value={f.role} disabled={self} onChange={set("role")} options={roles} /></Field>
        <Field label="Status"><Select value={f.status} disabled={self} onChange={set("status")} options={["Active", "Disabled"]} /></Field>
        <Field label={u.id ? "New password" : "Password"} span hint={u.id ? "Leave empty to keep the current password" : "At least 6 characters"}>
          <Input type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /></Field>
        <Field label="Security" span><Toggle checked={f.mfa} onChange={v => setF({ ...f, mfa: v })} label="Require two-factor sign-in" /></Field>
      </div>
      {self && <Notice><Info size={15} />You cannot change your own role or disable your own account.</Notice>}
    </Drawer>
  );
}

// ─── SETTINGS ──────────────────────────────────────────────────────────────────
export function ProgrammeSettings() {
  const settings = useStore(s => s.settings);
  const [f, setF] = useState(settings);
  const dirty = JSON.stringify(f) !== JSON.stringify(settings);
  const txt = k => e => setF({ ...f, [k]: e.target.value });
  const num = k => e => setF({ ...f, [k]: e.target.value === "" ? "" : Number(e.target.value) });
  const save = () => { const clean = Object.fromEntries(Object.entries(f).filter(([k, v]) => v !== settings[k]).map(([k, v]) => [k, v === "" ? settings[k] : v])); actions.saveSettings(clean); setF({ ...settings, ...clean }); };

  return (
    <Page title="Programme settings" sub="Rules and values used across the FFP back office"
      actions={<>{dirty && <Btn onClick={() => setF(settings)}>Discard</Btn>}<Btn kind="primary" icon={Save} disabled={!dirty} onClick={save}>Save settings</Btn></>}>
      <Section title="Programme">
        <Panel><div className="fx-form">
          <Field label="Programme name"><Input value={f.programme} onChange={txt("programme")} /></Field>
          <Field label="Airline"><Input value={f.airline} onChange={txt("airline")} /></Field>
          <Field label="Reporting currency"><Select value={f.currency} onChange={txt("currency")} options={["BDT", "USD", "EUR"]} /></Field>
          <Field label="Member support e-mail"><Input type="email" value={f.supportEmail} onChange={txt("supportEmail")} /></Field>
        </div></Panel>
      </Section>
      <Section title="Finance">
        <Panel><div className="fx-form">
          <Field label={`Value of one mile (${f.currency})`} hint="Used to value the miles liability"><Input type="number" step="0.01" min="0" value={f.mileValue} onChange={num("mileValue")} /></Field>
          <Field label="Expected breakage (%)" hint="Share of miles expected never to be redeemed"><Input type="number" min="0" max="100" value={f.breakage} onChange={num("breakage")} /></Field>
        </div></Panel>
      </Section>
      <Section title="Rules">
        <Panel><div className="fx-form">
          <Field label="Auto-approval limit (miles)" hint="Adjustments above this need a second administrator"><Input type="number" min="0" step="500" value={f.autoApproveLimit} onChange={num("autoApproveLimit")} /></Field>
          <Field label="Claim window (days)" hint="How long after a flight a member can claim missing miles"><Input type="number" min="1" value={f.claimWindowDays} onChange={num("claimWindowDays")} /></Field>
          <Field label="Redemptions per member per day"><Input type="number" min="1" value={f.maxRedemptionsPerDay} onChange={num("maxRedemptionsPerDay")} /></Field>
          <Field label="Maximum household size"><Input type="number" min="2" max="12" value={f.householdMax} onChange={num("householdMax")} /></Field>
          <Field label="Statement day of month"><Input type="number" min="1" max="28" value={f.statementDay} onChange={num("statementDay")} /></Field>
        </div></Panel>
      </Section>
      <Section title="Demo data">
        <Panel>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
            <p style={{ margin: 0, fontSize: 13, color: "var(--ink-2)", maxWidth: 640 }}>Claims, adjustments, cases and settings are saved in this browser. Restoring puts every admin page back to its starting data and clears this session's audit entries.</p>
            <Btn kind="danger" icon={RotateCcw} onClick={() => { if (window.confirm("Restore all demo data? Changes made in the admin pages will be lost.")) { actions.reset().then(() => setF(getState().settings)); } }}>Restore demo data</Btn>
          </div>
        </Panel>
      </Section>
    </Page>
  );
}
