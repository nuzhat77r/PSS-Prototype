import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { cabinsApi, rbdsApi } from '@/api/endpoints'
import type { Allocation, AllocationCabin, AllocationGroup, AllocationRbd, NestingType, OfferMode, OfferTemplate } from '@/api/types'
import { PageHeader } from '@/components/PageHeader'
import { useToast } from '@/components/Toast'
import { fieldErrors } from '@/utils/apiErrors'
import { groupOffer, groupsOf, NESTING_LABEL, rbdOffer, rbdsOf, validateAllocation } from '@/utils/allocation'
import { useSaveAllocation, useTemplate } from './hooks'
import './offer-templates.css'

export function OfferSettingsPage() {
  const { id } = useParams()
  const q = useTemplate(id)
  if (q.isLoading) return <div className="state-box"><i className="fa-solid fa-spinner fa-spin" />Loading template…</div>
  if (q.error || !q.data) return <div className="state-box error"><i className="fa-solid fa-triangle-exclamation" />{q.error?.message ?? 'Template not found'} <Link to="/aircraft/offer-templates">Back to templates</Link></div>
  return <SettingsEditor key={q.data.id + q.data.updatedAt} template={q.data} />
}

const num = (s: string) => (s.trim() === '' ? NaN : Number(s))
const show = (n: number) => (Number.isNaN(n) ? '' : String(n))
/** Background Jobs page, unfiltered. */
const ALL_JOBS_PATH = '/flights/schedules/jobs'

/** Next `${cabin}-${n}` not used by ANY group (keys must be unique across cabins, even after a cabin is renamed). */
function nextGroupKey(groups: Pick<AllocationGroup, 'key' | 'cabinCode'>[], cabin: string): string {
  const used = new Set(groups.map((g) => g.key))
  let n = groups.filter((g) => g.cabinCode === cabin).length + 1
  while (used.has(`${cabin}-${n}`)) n++
  return `${cabin}-${n}`
}

function SettingsEditor({ template }: { template: OfferTemplate }) {
  const [a, setA] = useState<Allocation>(() => structuredClone(template.allocation))
  const [cabin, setCabin] = useState(template.allocation.cabins[0]?.cabinCode ?? '')
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({})
  const save = useSaveAllocation()
  const toast = useToast()
  const navigate = useNavigate()
  const cabinsQ = useQuery({ queryKey: ['aircraft-cabins', 'list', { status: 'active', pageSize: 1000 }], queryFn: () => cabinsApi.list({ status: 'active', pageSize: 1000 }) })
  const rbdsQ = useQuery({ queryKey: ['rbd', 'list', { status: 'active', pageSize: 1000 }], queryFn: () => rbdsApi.list({ status: 'active', pageSize: 1000 }) })
  const activeCabins = useMemo(() => new Set((cabinsQ.data?.items ?? []).map((c) => c.code)), [cabinsQ.data])
  const activeRbds = useMemo(() => new Set((rbdsQ.data?.items ?? []).map((r) => r.code)), [rbdsQ.data])
  const loaded = !!cabinsQ.data && !!rbdsQ.data
  const refProblem = cabinsQ.error || rbdsQ.error
    ? `Couldn’t load ${cabinsQ.error ? 'cabins' : 'RBDs'} to check the settings: ${(cabinsQ.error ?? rbdsQ.error)!.message}`
    : !loaded
      ? 'Loading cabins and RBDs to check the settings…'
      : null

  const errors = useMemo(() => (loaded ? { ...validateAllocation(a, activeCabins, activeRbds), ...serverErrors } : {}), [a, activeCabins, activeRbds, loaded, serverErrors])
  const errorCount = Object.keys(errors).length
  const dirty = JSON.stringify(a) !== JSON.stringify(template.allocation)
  const update = (next: Allocation) => {
    setA(next)
    setServerErrors({})
  }

  const setCabinRow = (i: number, patch: Partial<AllocationCabin>) => {
    const old = a.cabins[i].cabinCode
    const next = { ...a, cabins: a.cabins.map((c, n) => (n === i ? { ...c, ...patch } : c)) }
    // Renaming a cabin carries its groups with it.
    if (patch.cabinCode && patch.cabinCode !== old) next.groups = next.groups.map((g) => (g.cabinCode === old ? { ...g, cabinCode: patch.cabinCode! } : g))
    update(next)
    if (patch.cabinCode && cabin === old) setCabin(patch.cabinCode)
  }
  const addCabin = () => {
    const free = [...activeCabins].find((c) => !a.cabins.some((x) => x.cabinCode === c)) ?? ''
    update({ ...a, cabins: [...a.cabins, { cabinCode: free, capacity: NaN, ignoreForLeg: false, overbookSeats: 0, waitlistSeats: 0 }] })
    setCabin(free)
  }
  const setGroup = (key: string, patch: Partial<AllocationGroup>) => update({ ...a, groups: a.groups.map((g) => (g.key === key ? { ...g, ...patch } : g)) })
  const addGroup = () => {
    update({ ...a, groups: [...a.groups, { key: nextGroupKey(a.groups, cabin), cabinCode: cabin, name: '', mode: 'PERCENT', value: 0, nestingType: 'CLASSICAL', transferSeats: 0, transferMinutes: 0, transferAvailable: false }] })
  }
  const setRbd = (idx: number, patch: Partial<AllocationRbd>) => update({ ...a, rbds: a.rbds.map((r, n) => (n === idx ? { ...r, ...patch } : r)) })
  const addRbd = (groupKey: string) => {
    const free = (rbdsQ.data?.items ?? []).map((r) => r.code).find((c) => !a.rbds.some((x) => x.rbdCode === c)) ?? ''
    const level = Math.max(0, ...rbdsOf(a, groupKey).map((r) => r.nestingLevel)) + 1
    update({ ...a, rbds: [...a.rbds, { rbdCode: free, groupKey, nestingLevel: level, mode: 'PERCENT', value: 100, limitToLegAvailability: true, forceClosing: false, overbookOffer: 0, waitlistOffer: 0 }] })
  }

  const submit = () =>
    save.mutate(
      { id: template.id, allocation: a },
      {
        onSuccess: (saved) => {
          // The backend says how many schedules it queued a re-apply job for, or why it didn't (deactivated template).
          const count = saved.jobsQueued ?? 0
          if (saved.note) toast.error(`Settings for ${template.name} saved. ${saved.note}`)
          else if (count === 0) toast.success(`Settings for ${template.name} saved. No active schedule uses it, so no flights were updated.`)
          else
            toast.success(
              `Settings for ${template.name} saved. ${count} schedule${count > 1 ? 's' : ''} using it ${count > 1 ? 'are' : 'is'} being updated.`,
              { label: 'View jobs', onClick: () => navigate(ALL_JOBS_PATH) },
            )
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          if (fe) setServerErrors(fe)
          else toast.error(e.message)
        },
      },
    )

  const cls = (k: string, extra = '') => `input-app input-sm ${extra}${errors[k] ? ' is-invalid' : ''}`
  const cabinGroups = groupsOf(a, cabin)
  const current = a.cabins.find((c) => c.cabinCode === cabin)

  return (
    <>
      <PageHeader
        icon="fa-solid fa-sliders"
        title="Offer Settings"
        subtitle={<><Link to="/aircraft/offer-templates">Offer Templates</Link> / {template.id} {template.name} · <Link to={`/aircraft/offer-templates/${template.id}/restrictions`}>Restrictions</Link></>}
        actions={
          <>
            {dirty && <span className="unsaved"><i className="fa-solid fa-circle" /> Unsaved changes</span>}
            <button className="btn-app btn-app-outline" disabled={!dirty || save.isPending} onClick={() => update(structuredClone(template.allocation))}><i className="fa-solid fa-rotate-left" /> Reset</button>
            <button className="btn-app btn-app-primary" disabled={!dirty || errorCount > 0 || !!refProblem || save.isPending} onClick={submit} title={refProblem ?? (errorCount ? `${errorCount} problems to fix` : undefined)}>
              {save.isPending ? <i className="fa-solid fa-spinner fa-spin" /> : <i className="fa-solid fa-floppy-disk" />} Save settings
            </button>
          </>
        }
      />
      {refProblem && (
        <div className={`alert ${cabinsQ.error || rbdsQ.error ? 'alert-danger' : 'alert-info'} py-2 small`}>
          <i className={`fa-solid ${cabinsQ.error || rbdsQ.error ? 'fa-triangle-exclamation' : 'fa-spinner fa-spin'} me-2`} />{refProblem} Saving is disabled until then.
          {(cabinsQ.error || rbdsQ.error) && <button type="button" className="btn btn-link btn-sm p-0 ms-2 align-baseline" onClick={() => { cabinsQ.refetch(); rbdsQ.refetch() }}>Retry</button>}
        </div>
      )}
      {errorCount > 0 && <div className="alert alert-warning py-2 small"><i className="fa-solid fa-triangle-exclamation me-2" />{errorCount} problem{errorCount > 1 ? 's' : ''} to fix before saving. They’re highlighted below.
          {/* Errors not tied to a cabin/group/RBD row (e.g. a top-level "allocation" message) have no field to sit next to. */}
          {Object.entries(errors).filter(([k]) => !/^(cabins|groups|rbds)\.\d+\./.test(k)).map(([k, m]) => <div key={k} className="mt-1">{m}</div>)}
        </div>}

      {/* ---- Cabins ---- */}
      <section className="panel panel-body mb-3">
        <h2 className="panel-title"><i className="fa-solid fa-couch" /> Cabins <span className="panel-title-meta">Capacity and overbook / waitlist pools per cabin</span></h2>
        <div className="table-scroll">
          <table className="tl-table alloc-table">
            <thead>
              <tr><th>Cabin</th><th>Capacity</th><th>Overbook pool</th><th>Waitlist</th><th>Ignore for leg</th><th>Group split</th><th /></tr>
            </thead>
            <tbody>
              {a.cabins.length === 0 && <tr><td colSpan={7} className="tl-empty">No cabins yet. Add one to start.</td></tr>}
              {a.cabins.map((c, i) => {
                const gs = groupsOf(a, c.cabinCode)
                return [
                  <tr key={i} className={`${cabin === c.cabinCode ? 'row-selected' : ''}`} onClick={() => setCabin(c.cabinCode)}>
                    <td>
                      <select aria-label="Cabin" className={cls(`cabins.${i}.cabinCode`)} value={c.cabinCode} onChange={(e) => setCabinRow(i, { cabinCode: e.target.value })}>
                        {!activeCabins.has(c.cabinCode) && <option value={c.cabinCode}>{c.cabinCode || 'Select'}</option>}
                        {(cabinsQ.data?.items ?? []).map((x) => <option key={x.code} value={x.code} disabled={a.cabins.some((y, n) => n !== i && y.cabinCode === x.code)}>{x.code} - {x.name}</option>)}
                      </select>
                    </td>
                    <td><input aria-label="Capacity" type="number" min="1" className={cls(`cabins.${i}.capacity`)} value={show(c.capacity)} onChange={(e) => setCabinRow(i, { capacity: num(e.target.value) })} /></td>
                    <td><input aria-label="Overbook pool" type="number" min="0" className={cls(`cabins.${i}.overbookSeats`)} value={show(c.overbookSeats)} onChange={(e) => setCabinRow(i, { overbookSeats: num(e.target.value) })} /></td>
                    <td><input aria-label="Waitlist" type="number" min="0" className={cls(`cabins.${i}.waitlistSeats`)} value={show(c.waitlistSeats)} onChange={(e) => setCabinRow(i, { waitlistSeats: num(e.target.value) })} /></td>
                    <td className="text-center"><input aria-label="Ignore for leg" type="checkbox" checked={c.ignoreForLeg} onChange={(e) => setCabinRow(i, { ignoreForLeg: e.target.checked })} /></td>
                    <td><SplitBar allocation={a} cabinCode={c.cabinCode} /></td>
                    <td>
                      <button type="button" className="action-btn action-btn-delete" disabled={gs.length > 0} title={gs.length ? 'Delete its groups first' : 'Remove cabin'} onClick={(e) => { e.stopPropagation(); update({ ...a, cabins: a.cabins.filter((_, n) => n !== i) }) }}>
                        <i className="fa-solid fa-trash" />
                      </button>
                    </td>
                  </tr>,
                  ['cabinCode', 'capacity', 'overbookSeats', 'waitlistSeats'].some((f) => errors[`cabins.${i}.${f}`]) && (
                    <tr key={`${i}-e`} className="tl-err-row"><td colSpan={7}>{['cabinCode', 'capacity', 'overbookSeats', 'waitlistSeats'].map((f) => errors[`cabins.${i}.${f}`]).filter(Boolean).join(' · ')}</td></tr>
                  ),
                ]
              })}
            </tbody>
          </table>
        </div>
        <button type="button" className="btn-app btn-app-outline btn-sm-app mt-2" onClick={addCabin} disabled={!loaded || a.cabins.length >= activeCabins.size}><i className="fa-solid fa-plus" /> Add cabin</button>
      </section>

      {/* ---- Groups + RBDs for the selected cabin ---- */}
      {current && (
        <section className="panel panel-body">
          <div className="tl-tabs mb-3" role="tablist">
            {a.cabins.map((c) => (
              <button key={c.cabinCode} type="button" role="tab" aria-selected={c.cabinCode === cabin} className={`tl-tab${c.cabinCode === cabin ? ' active' : ''}${Object.keys(errors).some((k) => k.startsWith('groups.') || k.startsWith('rbds.')) && groupsOf(a, c.cabinCode).some((g) => Object.keys(errors).some((k) => k.startsWith(`groups.${a.groups.indexOf(g)}.`) || a.rbds.some((r, ri) => r.groupKey === g.key && k.startsWith(`rbds.${ri}.`)))) ? ' has-error' : ''}`} onClick={() => setCabin(c.cabinCode)}>
                Cabin {c.cabinCode}<span className="tl-count">{Number.isNaN(c.capacity) ? '—' : c.capacity}</span>
              </button>
            ))}
          </div>

          <h2 className="panel-title"><i className="fa-solid fa-layer-group" /> Groups in {cabin} <span className="panel-title-meta">The first group gets whatever the others leave</span></h2>
          {cabinGroups.length === 0 && <p className="field-hint">No groups yet: this cabin isn’t offered for sale.</p>}
          {cabinGroups.map((g, gi) => {
            const idx = a.groups.indexOf(g)
            const first = gi === 0
            const members = a.rbds.map((r, ri) => ({ r, ri })).filter((x) => x.r.groupKey === g.key)
            const offer = groupOffer(a, g)
            return (
              <div key={g.key} className={`group-card${Object.keys(errors).some((k) => k.startsWith(`groups.${idx}.`)) ? ' has-error' : ''}`}>
                <div className="group-head">
                  <span className="group-num">G{gi + 1}</span>
                  <input aria-label="Group name" className={cls(`groups.${idx}.name`, 'grow')} placeholder="Group name, e.g. Saver" value={g.name} onChange={(e) => setGroup(g.key, { name: e.target.value })} />
                  {first ? (
                    <span className="remainder" title="First group absorbs remaining capacity">Remainder</span>
                  ) : (
                    <>
                      <input aria-label="Group offer value" type="number" min="0" className={cls(`groups.${idx}.value`, 'w-80')} value={show(g.value)} onChange={(e) => setGroup(g.key, { value: num(e.target.value) })} />
                      <select aria-label="Mode" className="input-app input-sm w-70" value={g.mode} onChange={(e) => setGroup(g.key, { mode: e.target.value as OfferMode })}><option value="PERCENT">%</option><option value="SEATS">#</option></select>
                    </>
                  )}
                  <span className={`offer${offer < 0 ? ' neg' : ''}`}>{offer} seats</span>
                  <select aria-label="Nesting type" className="input-app input-sm w-150" value={g.nestingType} onChange={(e) => setGroup(g.key, { nestingType: e.target.value as NestingType })}>
                    {Object.entries(NESTING_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                  <button type="button" className="action-btn action-btn-delete" disabled={members.length > 0} title={members.length ? 'Delete its RBDs first' : 'Remove group'} onClick={() => update({ ...a, groups: a.groups.filter((x) => x.key !== g.key) })}><i className="fa-solid fa-trash" /></button>
                </div>
                <div className="group-transfer">
                  <label>Transfer <input aria-label="Transfer seats" type="number" min="0" className="input-app input-sm w-70" value={show(g.transferSeats)} onChange={(e) => setGroup(g.key, { transferSeats: num(e.target.value) })} /> seats</label>
                  <label>after <input aria-label="Transfer minutes" type="number" min="0" className="input-app input-sm w-70" value={show(g.transferMinutes)} onChange={(e) => setGroup(g.key, { transferMinutes: num(e.target.value) })} /> min before departure</label>
                  <label className="check-row mb-0"><input type="checkbox" checked={g.transferAvailable} onChange={(e) => setGroup(g.key, { transferAvailable: e.target.checked })} /><span>Transfer available seats</span></label>
                </div>
                {/* Every groups.N.* error (name, value, transfer, cabinCode, key…), so a disabled Save always shows why. */}
                {Object.entries(errors).filter(([k]) => k.startsWith(`groups.${idx}.`)).map(([k, m]) => <div key={k} className="field-error">{k.endsWith('.key') ? `Group ${g.key || '(no key)'}: ${m}` : m}</div>)}

                <table className="tl-table alloc-table rbd-table">
                  <thead>
                    <tr><th>RBD</th><th>{g.nestingType === 'NONE' ? 'Order' : 'Nesting'}</th><th>Offer</th><th>Seats</th><th>Overbook</th><th>Waitlist</th><th title="Limit to leg availability">Leg limit</th><th>Force close</th><th /></tr>
                  </thead>
                  <tbody>
                    {members.length === 0 && <tr><td colSpan={9} className="tl-empty">No RBDs: this group can’t be sold.</td></tr>}
                    {members.map(({ r, ri }) => {
                      const rowErr = ['rbdCode', 'nestingLevel', 'value', 'overbookOffer', 'waitlistOffer', 'groupKey'].map((f) => errors[`rbds.${ri}.${f}`]).filter(Boolean)
                      return [
                        <tr key={ri} className={rowErr.length ? 'has-error' : undefined}>
                          <td>
                            <select aria-label="RBD" className={cls(`rbds.${ri}.rbdCode`, 'w-110')} value={r.rbdCode} onChange={(e) => setRbd(ri, { rbdCode: e.target.value })}>
                              {!activeRbds.has(r.rbdCode) && <option value={r.rbdCode}>{r.rbdCode || '—'} (inactive)</option>}
                              {(rbdsQ.data?.items ?? []).map((x) => <option key={x.code} value={x.code} disabled={a.rbds.some((y, n) => n !== ri && y.rbdCode === x.code)}>{x.code} · {x.name}</option>)}
                            </select>
                          </td>
                          <td><input aria-label="Nesting level" type="number" min="1" className={cls(`rbds.${ri}.nestingLevel`, 'w-60')} value={show(r.nestingLevel)} onChange={(e) => setRbd(ri, { nestingLevel: num(e.target.value) })} /></td>
                          <td className="text-nowrap">
                            <input aria-label="Offer value" type="number" min="0" className={cls(`rbds.${ri}.value`, 'w-70')} value={show(r.value)} onChange={(e) => setRbd(ri, { value: num(e.target.value) })} />
                            <select aria-label="Offer mode" className="input-app input-sm w-60 ms-1" value={r.mode} onChange={(e) => setRbd(ri, { mode: e.target.value as OfferMode })}><option value="PERCENT">%</option><option value="SEATS">#</option></select>
                          </td>
                          <td><strong>{rbdOffer(a, r)}</strong></td>
                          <td><input aria-label="Overbook offer" type="number" min="0" className={cls(`rbds.${ri}.overbookOffer`, 'w-60')} value={show(r.overbookOffer)} onChange={(e) => setRbd(ri, { overbookOffer: num(e.target.value) })} /></td>
                          <td><input aria-label="Waitlist offer" type="number" min="0" className={cls(`rbds.${ri}.waitlistOffer`, 'w-60')} value={show(r.waitlistOffer)} onChange={(e) => setRbd(ri, { waitlistOffer: num(e.target.value) })} /></td>
                          <td className="text-center"><input aria-label="Limit to leg availability" type="checkbox" checked={r.limitToLegAvailability} onChange={(e) => setRbd(ri, { limitToLegAvailability: e.target.checked })} /></td>
                          <td className="text-center"><input aria-label="Force closing" type="checkbox" checked={r.forceClosing} onChange={(e) => setRbd(ri, { forceClosing: e.target.checked })} /></td>
                          <td><button type="button" className="action-btn action-btn-delete" title="Remove RBD" onClick={() => update({ ...a, rbds: a.rbds.filter((_, n) => n !== ri) })}><i className="fa-solid fa-trash" /></button></td>
                        </tr>,
                        rowErr.length > 0 && <tr key={`${ri}-e`} className="tl-err-row"><td colSpan={9}><i className="fa-solid fa-circle-exclamation" /> {rowErr.join(' · ')}</td></tr>,
                      ]
                    })}
                  </tbody>
                </table>
                <button type="button" className="btn-app btn-app-outline btn-sm-app mt-2" onClick={() => addRbd(g.key)} disabled={!loaded}><i className="fa-solid fa-plus" /> Add RBD to {g.name || `G${gi + 1}`}</button>
              </div>
            )
          })}
          <button type="button" className="btn-app btn-app-outline btn-sm-app" onClick={addGroup} disabled={Number.isNaN(current.capacity)}><i className="fa-solid fa-plus" /> Add group to {cabin}</button>
        </section>
      )}
    </>
  )
}

/** Stacked bar of how a cabin's capacity splits across its groups. */
function SplitBar({ allocation, cabinCode }: { allocation: Allocation; cabinCode: string }) {
  const cabin = allocation.cabins.find((c) => c.cabinCode === cabinCode)
  const gs = groupsOf(allocation, cabinCode)
  if (!cabin || Number.isNaN(cabin.capacity) || !gs.length) return <span className="text-muted small">—</span>
  const parts = gs.map((g) => ({ g, seats: groupOffer(allocation, g) }))
  const title = parts.map((p) => `${p.g.name || p.g.key}: ${p.seats}`).join(' · ')
  return (
    <div className="split-bar" title={title} aria-label={title}>
      {parts.map((p, i) => <span key={p.g.key} className={`s${i % 4}${p.seats < 0 ? ' neg' : ''}`} style={{ flex: Math.max(p.seats, 0) || 0.001 }} />)}
    </div>
  )
}
