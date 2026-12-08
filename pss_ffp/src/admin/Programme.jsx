// Earning rules: one page with two tabs — the accrual chart (with calculator) and the miles-expiry policy.
import { useMemo, useState } from "react";
import { Save, Bell, Info } from "lucide-react";
import { ColumnChart } from "../DashboardCharts.jsx";
import { useStore, actions, toast, computeMiles, monthStarts, ROUTES, TIERS, TIER_BONUS } from "./store.js";
import { Page, Tabs, Section, Panel, Grid, Kpis, Kpi, Btn, Toolbar, Segmented, Field, Input, Select, Toggle, Pill, Tier, Mono, Muted, MemberCell, DataTable, Notice, fmt } from "./kit.jsx";

// ─── ACCRUAL RULES ─────────────────────────────────────────────────────────────
export function EarningRules({ openMember, tab = "accrual", setPage }) {
  return (
    <Page title="Earning rules" sub="How members earn miles and when unused miles expire. Tier bonuses are set on Tier Levels.">
      <Tabs value={tab} onChange={t => setPage(t === "accrual" ? "earning-rules" : `earning-rules:${t}`)} tabs={[{ value: "accrual", label: "Accrual chart" }, { value: "expiry", label: "Miles expiry" }]} />
      {tab === "expiry" ? <ExpiryPolicy openMember={openMember} /> : <AccrualRules />}
    </Page>
  );
}

function AccrualRules() {
  const rbds = useStore(s => s.rbds);
  const [edit, setEdit] = useState({});
  const [calc, setCalc] = useState({ route: "DAC-DXB", rbd: "Y", tier: "Gold", rt: true });
  const [zone, setZone] = useState("All");
  const dirty = Object.keys(edit).length > 0;
  const val = (r, k) => edit[r.rbd]?.[k] ?? r[k];
  const change = (r, k, v) => setEdit(e => ({ ...e, [r.rbd]: { ...e[r.rbd], [k]: Math.max(0, Math.min(500, parseInt(v, 10) || 0)) } }));
  const save = () => { Object.entries(edit).forEach(([rbd, patch]) => actions.saveRbd(rbd, patch)); setEdit({}); };
  const res = computeMiles(calc, rbds);
  const legs = calc.rt ? 2 : 1;
  const routes = ROUTES.filter(r => zone === "All" || r.zone === zone);

  return (
    <Page bare
      actions={<>{dirty && <Btn onClick={() => setEdit({})}>Discard</Btn>}<Btn kind="primary" icon={Save} disabled={!dirty} onClick={save}>Save changes</Btn></>}>
      <Section>
        <Kpis>
          <Kpi label="Fare classes" value={rbds.length} sub={`${rbds.filter(r => r.earn > 0).length} earn miles`} />
          <Kpi label="Highest earn rate" value={`${Math.max(...rbds.map(r => r.earn))}%`} sub={`Class ${rbds.reduce((a, b) => b.earn > a.earn ? b : a).rbd}`} />
          <Kpi label="Routes" value={ROUTES.length} sub={`${ROUTES.filter(r => r.zone === "Domestic").length} domestic`} />
          <Kpi label="Zones" value={new Set(ROUTES.map(r => r.zone)).size} sub="Domestic, regional, medium-haul" />
        </Kpis>
      </Section>
      <Section title="Earn chart" aside={dirty ? `${Object.keys(edit).length} classes changed — not saved yet` : "Edit a value, then save"}>
        <Grid cols="3-2">
          <Panel flush>
            <div className="fx-table-scroll">
              <table className="fdb-table fx-table">
                <thead><tr><th>Class</th><th>Cabin</th><th>Fare family</th><th className="fdb-right">Earn % of distance</th><th className="fdb-right">Tier-qualifying %</th><th className="fdb-right">Minimum miles</th></tr></thead>
                <tbody>
                  {rbds.map(r => (
                    <tr key={r.rbd} className={edit[r.rbd] ? "fx-sel" : ""}>
                      <td><strong>{r.rbd}</strong></td>
                      <td>{r.cabin}</td>
                      <td className="fdb-nowrap">{r.family}</td>
                      {["earn", "qualify", "min"].map(k => (
                        <td key={k} className="fdb-right"><input className="fx-input fx-cell" type="number" min="0" step={k === "min" ? 50 : 5} value={val(r, k)} onChange={e => change(r, k, e.target.value)} aria-label={`${k} for class ${r.rbd}`} /></td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
          <Panel title="Miles calculator" meta="Uses the saved chart">
            <div className="fx-form">
              <Field label="Route" span><Select value={calc.route} onChange={e => setCalc({ ...calc, route: e.target.value })} options={ROUTES.map(r => ({ value: r.code, label: `${r.from}–${r.to} · ${r.miles} mi · ${r.zone}` }))} /></Field>
              <Field label="Booking class"><Select value={calc.rbd} onChange={e => setCalc({ ...calc, rbd: e.target.value })} options={rbds.map(r => ({ value: r.rbd, label: `${r.rbd} · ${r.family}` }))} /></Field>
              <Field label="Member tier" hint="Tier bonus is set on Tier Levels"><Select value={calc.tier} onChange={e => setCalc({ ...calc, tier: e.target.value })} options={TIERS} /></Field>
              <Field label="Journey" span><Toggle checked={calc.rt} onChange={rt => setCalc({ ...calc, rt })} label="Return trip (two segments)" /></Field>
            </div>
            <div className="fx-calc" style={{ marginTop: 16 }}>
              <div><span>Distance per segment</span><strong>{fmt.n(res.distance)} mi</strong></div>
              <div><span>Base miles{res.minApplied ? " (minimum applied)" : ""}</span><strong>{fmt.n(res.base)}</strong></div>
              <div><span>{calc.tier} bonus +{TIER_BONUS[calc.tier]}%</span><strong>{fmt.n(res.bonus)}</strong></div>
              <div><span>Tier-qualifying miles</span><strong>{fmt.n(res.qualifying * legs)}</strong></div>
              <div className="total"><span>Award miles{calc.rt ? " (return)" : ""}</span><strong>{fmt.n(res.total * legs)}</strong></div>
            </div>
          </Panel>
        </Grid>
      </Section>
      <Section title="Routes and distances">
        <Toolbar><Segmented value={zone} onChange={setZone} options={["All", "Domestic", "Regional", "Medium-haul"].map(z => ({ value: z, label: z, count: z === "All" ? ROUTES.length : ROUTES.filter(r => r.zone === z).length }))} /></Toolbar>
        <DataTable rows={routes} rowKey="code" pageSize={20} initialSort={{ key: "miles", dir: "asc" }}
          columns={[
            { key: "code", label: "Route", render: r => <strong>{r.from}–{r.to}</strong> },
            { key: "zone", label: "Zone" },
            { key: "miles", label: "Distance (mi)", numeric: true, render: r => fmt.n(r.miles) },
            { label: "Economy Y earns", numeric: true, sortable: false, render: r => fmt.n(computeMiles({ route: r.code, rbd: "Y", tier: "Blue" }, rbds).base) },
            { label: "Economy Q earns", numeric: true, sortable: false, render: r => fmt.n(computeMiles({ route: r.code, rbd: "Q", tier: "Blue" }, rbds).base) },
            { label: "Business J earns", numeric: true, sortable: false, render: r => fmt.n(computeMiles({ route: r.code, rbd: "J", tier: "Blue" }, rbds).base) },
          ]} />
      </Section>
    </Page>
  );
}

// ─── EXPIRY POLICY ─────────────────────────────────────────────────────────────
/** A stable pseudo-random share per member and month, so the forecast does not jump between renders. */
const share = (id, i) => {
  let h = 2166136261;
  for (const ch of `${id}|${i}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
};

function ExpiryPolicy({ openMember }) {
  const { expiry, members } = useStore(s => s);
  const [p, setP] = useState(expiry);
  const dirty = JSON.stringify(p) !== JSON.stringify(expiry);
  const exempt = new Set(p.exemptTiers);

  const months = monthStarts(12, true);
  const atRisk = useMemo(() => members.filter(m => !exempt.has(m.tier) && m.status !== "Suspended").map(m => {
    const perMonth = months.map((_, i) => share(m.id, i) > 0.72 ? Math.round(m.miles * (0.04 + share(m.id, i + 20) * 0.12) / 100) * 100 * (36 / p.months) : 0);
    const firstIdx = perMonth.findIndex(v => v > 0);
    return { ...m, perMonth, next: firstIdx >= 0 ? perMonth[firstIdx] : 0, when: firstIdx, total: perMonth.reduce((a, b) => a + b, 0) };
  }), [members, p.months, p.exemptTiers.join()]);
  const forecast = months.map((d, i) => ({ label: d.toLocaleDateString("en-GB", { month: "short" }), value: Math.round(atRisk.reduce((s, m) => s + m.perMonth[i], 0)) }));
  const in90 = atRisk.filter(m => m.when >= 0 && m.when <= 2);
  const year = forecast.reduce((s, f) => s + f.value, 0);
  const toggleTier = t => setP({ ...p, exemptTiers: exempt.has(t) ? p.exemptTiers.filter(x => x !== t) : [...p.exemptTiers, t] });

  return (
    <Page bare
      actions={<>{dirty && <Btn onClick={() => setP(expiry)}>Discard</Btn>}<Btn kind="primary" icon={Save} disabled={!dirty} onClick={() => actions.saveExpiry(p)}>Save policy</Btn></>}>
      <Section>
        <Kpis>
          <Kpi label="Expiry period" value={`${p.months} months`} sub={p.mode === "Rolling" ? "Reset by any activity" : "From the date earned"} />
          <Kpi label="Expiring next 90 days" value={fmt.n(forecast.slice(0, 3).reduce((s, f) => s + f.value, 0))} sub={`${in90.length} members affected`} tone={in90.length ? "warn" : undefined} />
          <Kpi label="Expiring next 12 months" value={fmt.n(year)} sub="Projected" />
          <Kpi label="Exempt tiers" value={p.exemptTiers.length} sub={p.exemptTiers.join(", ") || "None"} />
        </Kpis>
      </Section>
      <Section title="Policy">
        <Grid cols="1-1">
          <Panel title="Rule">
            <div className="fx-form">
              <Field label="Miles expire after" hint="Months"><Select value={p.months} onChange={e => setP({ ...p, months: +e.target.value })} options={[12, 18, 24, 36, 48, 60].map(v => ({ value: v, label: `${v} months` }))} /></Field>
              <Field label="Method"><Select value={p.mode} onChange={e => setP({ ...p, mode: e.target.value })} options={[{ value: "Rolling", label: "Rolling — any activity resets the clock" }, { value: "Fixed", label: "Fixed — each mile expires on its own date" }]} /></Field>
              <Field label="Grace period" hint="Days after expiry when an agent can still reinstate miles"><Input type="number" min="0" value={p.graceDays} onChange={e => setP({ ...p, graceDays: Math.max(0, +e.target.value || 0) })} /></Field>
              <Field label="Warning e-mails" hint="Days before expiry, comma separated"><Input value={p.warnDays.join(", ")} onChange={e => setP({ ...p, warnDays: e.target.value.split(",").map(x => parseInt(x, 10)).filter(x => x > 0) })} /></Field>
            </div>
          </Panel>
          <Panel title="Tiers that never expire" meta="Status members keep their miles">
            <div style={{ display: "grid", gap: 12 }}>
              {TIERS.map(t => <Toggle key={t} checked={exempt.has(t)} onChange={() => toggleTier(t)} label={<Tier tier={t} />} />)}
            </div>
            <p className="fdb-insight">{dirty ? "The forecast below already reflects your unsaved changes." : "Changing the period or the exempt tiers updates the forecast below."}</p>
          </Panel>
        </Grid>
      </Section>
      <Section title="Expiry forecast" aside="Next 12 months · projected">
        <Grid cols="3-2">
          <Panel title="Miles expiring per month"><ColumnChart data={forecast} height={230} tip={d => <><strong>{d.label}</strong><span>{fmt.n(d.value)} miles</span></>} /></Panel>
          <Panel title={`Expiring within 90 days · ${in90.length} members`} flush
            action={in90.length > 0 && <Btn size="sm" icon={Bell} onClick={() => toast(`Expiry reminder queued for ${in90.length} members`)}>Send reminder</Btn>}>
            <DataTable rows={in90} pageSize={6}
              columns={[
                { key: "id", label: "Member", render: r => <MemberCell id={r.id} onOpen={openMember} /> },
                { key: "when", label: "Month", render: r => months[r.when].toLocaleDateString("en-GB", { month: "short", year: "numeric" }) },
                { key: "next", label: "Miles", numeric: true, render: r => fmt.n(r.next) },
              ]} />
          </Panel>
        </Grid>
      </Section>
    </Page>
  );
}
