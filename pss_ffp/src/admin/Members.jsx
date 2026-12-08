// Service cases (member support desk) and households (family miles pooling).
import { useState } from "react";
import { Plus, Send, UserPlus, Trash2, Info } from "lucide-react";
import { useStore, actions, memberById, memberName, adminName, CURRENT_ADMIN, TIER_COLOR, today } from "./store.js";
import { Page, Section, Panel, Kpis, Kpi, Btn, LinkBtn, Toolbar, SearchBox, FilterSelect, Segmented, Field, Input, Select, TextArea, Toggle, Pill, Tier, Mono, Muted, MemberCell, AdminCell, DefList, DataTable, Drawer, Notice, Empty, fmt } from "./kit.jsx";
import { caseOverdue, memberOptions, SLA_HOURS } from "./Miles.jsx";

const CATEGORIES = ["Missing miles", "Account access", "Redemption", "Tier query", "Profile change", "Complaint"];
const PRIORITIES = ["Urgent", "High", "Normal", "Low"];
const CASE_STATUS = ["Open", "In progress", "Waiting on member", "Resolved"];
const AGENTS = ["ADM003", "ADM006", "ADM009", "ADM002"];

// ─── SERVICE CASES ─────────────────────────────────────────────────────────────
export function ServiceCases({ openMember }) {
  const { cases, members } = useStore(s => s);
  const [tab, setTab] = useState("Active"); const [q, setQ] = useState(""); const [pri, setPri] = useState(""); const [cat, setCat] = useState("");
  const [sel, setSel] = useState(null); const [creating, setCreating] = useState(false);
  const active = cases.filter(c => c.status !== "Resolved");
  const rows = cases.filter(c =>
    (tab === "All" || (tab === "Active" ? c.status !== "Resolved" : tab === "Mine" ? c.assignee === CURRENT_ADMIN && c.status !== "Resolved" : tab === "Unassigned" ? !c.assignee && c.status !== "Resolved" : c.status === tab)) &&
    (!pri || c.priority === pri) && (!cat || c.category === cat) &&
    (!q || [c.id, c.subject, c.member, memberName(c.member)].some(v => v.toLowerCase().includes(q.toLowerCase()))));
  const c = sel && cases.find(x => x.id === sel);

  return (
    <Page title="Service cases" sub="Member requests and complaints, with response targets by priority"
      actions={<Btn kind="primary" icon={Plus} onClick={() => setCreating(true)}>New case</Btn>}>
      <Section>
        <Kpis>
          <Kpi label="Active cases" value={active.length} sub={`${active.filter(x => x.status === "Waiting on member").length} waiting on the member`} active={tab === "Active"} onClick={() => setTab("Active")} />
          <Kpi label="Unassigned" value={active.filter(x => !x.assignee).length} sub="Pick one up" tone={active.some(x => !x.assignee) ? "warn" : undefined} active={tab === "Unassigned"} onClick={() => setTab("Unassigned")} />
          <Kpi label="Past response target" value={active.filter(caseOverdue).length} sub="Urgent 4 h · High 24 h · Normal 72 h" tone={active.some(caseOverdue) ? "warn" : undefined} />
          <Kpi label="Resolved" value={cases.filter(x => x.status === "Resolved").length} sub="All time in this demo" active={tab === "Resolved"} onClick={() => setTab("Resolved")} />
        </Kpis>
      </Section>
      <Section>
        <Toolbar right={<Segmented value={tab} onChange={setTab} options={["Active", "Mine", "Unassigned", "Resolved", "All"]} />}>
          <SearchBox value={q} onChange={setQ} placeholder="Case, subject or member" />
          <FilterSelect label="Priority" value={pri} onChange={setPri} options={PRIORITIES} />
          <FilterSelect label="Category" value={cat} onChange={setCat} options={CATEGORIES} />
        </Toolbar>
        <DataTable rows={rows} onRowClick={r => setSel(r.id)} selected={sel} initialSort={{ key: "updated", dir: "desc" }} exportName={`ffp-cases-${today()}.csv`}
          columns={[
            { key: "id", label: "Case", render: r => <Mono>{r.id}</Mono> },
            { key: "subject", label: "Subject", render: r => <span><strong>{r.subject}</strong><small>{r.category} · {r.channel}</small></span> },
            { key: "member", label: "Member", render: r => <MemberCell id={r.member} />, csv: r => r.member },
            { key: "priority", label: "Priority", sortValue: r => PRIORITIES.indexOf(r.priority), render: r => <Pill>{r.priority}</Pill> },
            { key: "status", label: "Status", render: r => <span><Pill>{r.status}</Pill>{caseOverdue(r) && <small style={{ color: "#b45309" }}>Past target</small>}</span> },
            { key: "assignee", label: "Assignee", render: r => r.assignee ? adminName(r.assignee) : <Muted>Unassigned</Muted> },
            { key: "updated", label: "Updated", render: r => <Muted>{fmt.ago(r.updated)}</Muted> },
          ]} />
      </Section>
      {c && <CaseDrawer c={c} onClose={() => setSel(null)} openMember={openMember} />}
      {creating && <CaseForm members={members} onClose={() => setCreating(false)} onCreated={id => { setCreating(false); setSel(id); }} />}
    </Page>
  );
}

function CaseDrawer({ c, onClose, openMember }) {
  const [text, setText] = useState(""); const [internal, setInternal] = useState(false);
  const send = () => { actions.updateCase(c.id, c.status === "Open" ? { status: "In progress", assignee: c.assignee || CURRENT_ADMIN } : {}, text.trim(), internal); setText(""); };
  return (
    <Drawer open title={c.subject} sub={`${c.id} · opened ${fmt.dayTime(c.opened)} via ${c.channel.toLowerCase()}`} onClose={onClose} width={600}
      footer={<>
        <Toggle checked={internal} onChange={setInternal} label="Internal note" />
        <span style={{ flex: 1 }} />
        <Btn onClick={onClose}>Close</Btn>
        <Btn kind="primary" icon={Send} disabled={!text.trim()} onClick={send}>{internal ? "Add note" : "Send reply"}</Btn>
      </>}>
      <div className="fx-form">
        <Field label="Status"><Select value={c.status} onChange={e => actions.updateCase(c.id, { status: e.target.value })} options={CASE_STATUS} /></Field>
        <Field label="Assignee"><Select value={c.assignee || ""} onChange={e => actions.updateCase(c.id, { assignee: e.target.value || null })} placeholder="Unassigned" options={AGENTS.map(a => ({ value: a, label: adminName(a) }))} /></Field>
        <Field label="Priority" hint={`Response target ${SLA_HOURS[c.priority]} hours`}><Select value={c.priority} onChange={e => actions.updateCase(c.id, { priority: e.target.value })} options={PRIORITIES} /></Field>
        <Field label="Category"><Select value={c.category} onChange={e => actions.updateCase(c.id, { category: e.target.value })} options={CATEGORIES} /></Field>
      </div>
      <DefList items={[["Member", <MemberCell id={c.member} onOpen={openMember} />], ["Balance", `${fmt.n(memberById(c.member)?.miles)} miles`]]} />
      {caseOverdue(c) && <Notice tone="warn"><Info size={15} />This case is past its {SLA_HOURS[c.priority]}-hour response target.</Notice>}
      <div><h4>Conversation</h4>
        <div className="fx-thread">
          {c.thread.map((m, i) => {
            const staff = m.by.startsWith("ADM");
            return (
              <div key={i} className={`fx-msg${staff ? " staff" : ""}${m.internal ? " internal" : ""}`}>
                <header><strong>{staff ? adminName(m.by) : memberName(m.by)}{m.internal ? " · internal note" : ""}</strong><span>{fmt.dayTime(m.at)}</span></header>
                {m.text}
              </div>
            );
          })}
        </div>
      </div>
      <Field label={internal ? "Internal note (not sent to the member)" : "Reply to the member"}><TextArea rows={4} value={text} onChange={e => setText(e.target.value)} /></Field>
    </Drawer>
  );
}

function CaseForm({ members, onClose, onCreated }) {
  const [f, setF] = useState({ member: "", subject: "", category: "Missing miles", priority: "Normal", channel: "Phone", description: "" });
  const set = k => e => setF({ ...f, [k]: e.target.value });
  return (
    <Drawer open title="New service case" onClose={onClose}
      footer={<><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" disabled={!f.member || !f.subject.trim()} onClick={() => actions.createCase({ ...f, subject: f.subject.trim() }).then(id => id && onCreated(id))}>Open case</Btn></>}>
      <div className="fx-form">
        <Field label="Member" span><Select value={f.member} onChange={set("member")} placeholder="Choose a member" options={memberOptions(members)} /></Field>
        <Field label="Subject" span><Input value={f.subject} onChange={set("subject")} /></Field>
        <Field label="Category"><Select value={f.category} onChange={set("category")} options={CATEGORIES} /></Field>
        <Field label="Priority"><Select value={f.priority} onChange={set("priority")} options={PRIORITIES} /></Field>
        <Field label="Channel"><Select value={f.channel} onChange={set("channel")} options={["Phone", "Email", "Web", "Counter"]} /></Field>
        <Field label="Description" span><TextArea value={f.description} onChange={set("description")} /></Field>
      </div>
    </Drawer>
  );
}

// ─── HOUSEHOLDS ────────────────────────────────────────────────────────────────
export function Households({ openMember }) {
  const { households, members, settings } = useStore(s => s);
  const [sel, setSel] = useState(null); const [creating, setCreating] = useState(false); const [showAll, setShowAll] = useState(false);
  const active = households.filter(h => h.status === "Active");
  const rows = showAll ? households : active;
  const pooled = h => h.members.reduce((s, id) => s + (memberById(id)?.miles || 0), 0);
  const h = sel && households.find(x => x.id === sel);
  const inHousehold = new Set(active.flatMap(x => x.members));

  return (
    <Page title="Households" sub={`Members of one household pool their miles for redemptions. Up to ${settings.householdMax} members each.`}
      actions={<Btn kind="primary" icon={Plus} onClick={() => setCreating(true)}>New household</Btn>}>
      <Section>
        <Kpis>
          <Kpi label="Active households" value={active.length} />
          <Kpi label="Members in households" value={inHousehold.size} sub={`${fmt.pct(inHousehold.size / members.length * 100)} of members`} />
          <Kpi label="Pooled miles" value={fmt.n(active.reduce((s, x) => s + pooled(x), 0))} sub="Available to household heads" />
          <Kpi label="Average size" value={(inHousehold.size / Math.max(1, active.length)).toFixed(1)} sub="Members per household" />
        </Kpis>
      </Section>
      <Section>
        <Toolbar right={<Toggle checked={showAll} onChange={setShowAll} label="Show dissolved" />} />
        <DataTable rows={rows} onRowClick={r => setSel(r.id)} selected={sel}
          columns={[
            { key: "id", label: "Household", render: r => <span><strong>{r.name}</strong><small>{r.id}</small></span> },
            { key: "head", label: "Head", render: r => <MemberCell id={r.head} /> },
            { key: "members", label: "Members", sortValue: r => r.members.length, render: r => <span>{r.members.length}<small>{r.members.filter(m => m !== r.head).map(memberName).join(", ") || "—"}</small></span> },
            { key: "created", label: "Created", render: r => fmt.day(r.created) },
            { key: "status", label: "Status", render: r => <Pill>{r.status}</Pill> },
            { key: "pooled", label: "Pooled miles", numeric: true, sortValue: pooled, render: r => fmt.n(pooled(r)) },
          ]} />
      </Section>
      {h && <HouseholdDrawer h={h} members={members} free={members.filter(m => !inHousehold.has(m.id))} pooled={pooled(h)} onClose={() => setSel(null)} openMember={openMember} />}
      {creating && <HouseholdForm free={members.filter(m => !inHousehold.has(m.id))} onClose={() => setCreating(false)} />}
    </Page>
  );
}

function HouseholdDrawer({ h, free, pooled, onClose, openMember }) {
  const [add, setAdd] = useState("");
  const isActive = h.status === "Active";
  return (
    <Drawer open title={h.name} sub={`${h.id} · created ${fmt.day(h.created)}`} onClose={onClose}
      footer={<>{isActive && <Btn kind="danger" icon={Trash2} style={{ marginRight: "auto" }} onClick={() => { actions.dissolveHousehold(h.id); onClose(); }}>Dissolve household</Btn>}<Btn onClick={onClose}>Close</Btn></>}>
      <div className="fx-calc">
        {h.members.map(id => <div key={id}><span style={{ display: "flex", gap: 8, alignItems: "center" }}><span style={{ width: 8, height: 8, borderRadius: 2, background: TIER_COLOR[memberById(id)?.tier] }} />{memberName(id)}{id === h.head && <Muted>· head</Muted>}</span><strong>{fmt.n(memberById(id)?.miles)}</strong></div>)}
        <div className="total"><span>Pooled balance</span><strong>{fmt.n(pooled)}</strong></div>
      </div>
      <Panel title="Members" flush>
        <table className="fdb-table fx-table"><tbody>
          {h.members.map(id => (
            <tr key={id}>
              <td><MemberCell id={id} onOpen={openMember} /></td>
              <td className="fdb-right">{id === h.head ? <Muted>Head of household</Muted> : isActive && <Btn size="sm" kind="danger" onClick={() => actions.removeFromHousehold(h.id, id)}>Remove</Btn>}</td>
            </tr>
          ))}
        </tbody></table>
      </Panel>
      {isActive && (
        <Field label="Add a member" hint="Only members who are not in another household are listed">
          <div style={{ display: "flex", gap: 8 }}>
            <Select value={add} onChange={e => setAdd(e.target.value)} placeholder={free.length ? "Choose a member" : "No members available"} options={memberOptions(free)} />
            <Btn icon={UserPlus} disabled={!add} onClick={() => { actions.addToHousehold(h.id, add); setAdd(""); }}>Add</Btn>
          </div>
        </Field>
      )}
    </Drawer>
  );
}

function HouseholdForm({ free, onClose }) {
  const [head, setHead] = useState(""); const [name, setName] = useState("");
  return (
    <Drawer open title="New household" onClose={onClose}
      footer={<><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" disabled={!head || !name.trim()} onClick={() => { actions.createHousehold(name.trim(), head); onClose(); }}>Create household</Btn></>}>
      <div className="fx-form one">
        <Field label="Head of household"><Select value={head} onChange={e => { setHead(e.target.value); const m = memberById(e.target.value); if (m && !name) setName(`${m.last} household`); }} placeholder="Choose a member" options={memberOptions(free)} /></Field>
        <Field label="Household name"><Input value={name} onChange={e => setName(e.target.value)} /></Field>
      </div>
      {!free.length && <Empty>Every member already belongs to a household.</Empty>}
    </Drawer>
  );
}
