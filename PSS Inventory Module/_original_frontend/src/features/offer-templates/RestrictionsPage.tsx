import { useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { referenceApi } from '@/api/endpoints'
import type { OfferTemplate, RestrictionStatus, Restrictions } from '@/api/types'
import { PageHeader } from '@/components/PageHeader'
import { SearchableSelect } from '@/components/SearchableSelect'
import { useToast } from '@/components/Toast'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { fieldErrors } from '@/utils/apiErrors'
import { checkApplicability, CITY_PAIR_WILDCARD, CODESHARE_TYPES } from '@/utils/allocation'
import { useSaveRestrictions, useTemplate } from './hooks'
import './offer-templates.css'

export function RestrictionsPage() {
  const { id } = useParams()
  const q = useTemplate(id)
  if (q.isLoading) return <div className="state-box"><i className="fa-solid fa-spinner fa-spin" />Loading template…</div>
  if (q.error || !q.data) return <div className="state-box error"><i className="fa-solid fa-triangle-exclamation" />{q.error?.message ?? 'Template not found'} <Link to="/aircraft/offer-templates">Back to templates</Link></div>
  return <RestrictionsEditor key={q.data.id + q.data.updatedAt} template={q.data} />
}

const flip = (s: RestrictionStatus): RestrictionStatus => (s === 'authorized' ? 'unauthorized' : 'authorized')

function StatusSwitch({ status, onChange }: { status: RestrictionStatus; onChange: () => void }) {
  return (
    <button type="button" className={`status-switch ${status}`} onClick={onChange} title="Click to toggle">
      <i className={`fa-solid ${status === 'authorized' ? 'fa-check' : 'fa-ban'} me-1`} />
      {status === 'authorized' ? 'Authorized' : 'Blocked'}
    </button>
  )
}

function Section({ icon, title, rule, children, count }: { icon: string; title: string; rule: string; children: ReactNode; count: number }) {
  return (
    <section className="panel panel-body">
      <h2 className="panel-title"><i className={icon} /> {title} <span className="panel-title-meta">{count}</span></h2>
      <p className="restr-rule">{rule}</p>
      {children}
    </section>
  )
}

function RestrictionsEditor({ template }: { template: OfferTemplate }) {
  const [r, setR] = useState<Restrictions>(() => structuredClone(template.restrictions))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [draft, setDraft] = useState({ aircraft: '', origin: '', connection: '', destination: '', flight: '', partnerCode: '', partnerName: '' })
  const [check, setCheck] = useState({ aircraftCode: '738', route: 'DAC-CGP', flightNumber: 'BS141' })
  const save = useSaveRestrictions()
  const toast = useToast()
  const airports = useAirportOptions()
  const models = useQuery({ queryKey: ['reference', 'aircraft-models'], queryFn: referenceApi.aircraftModels, staleTime: Infinity })
  const modelName = useMemo(() => new Map((models.data ?? []).map((m) => [m.code, m.description])), [models.data])
  const dirty = JSON.stringify(r) !== JSON.stringify(template.restrictions)
  const update = (next: Restrictions) => {
    setR(next)
    setErrors({})
  }
  const rowErr = (k: string) => errors[k] && <div className="field-error w-100">{errors[k]}</div>
  const result = checkApplicability(r, { aircraftCode: check.aircraftCode.toUpperCase(), route: check.route.toUpperCase().split('-').filter(Boolean), flightNumber: check.flightNumber.toUpperCase().replace(/\s/g, '') })

  const submit = () =>
    save.mutate(
      { id: template.id, restrictions: r },
      {
        onSuccess: () => toast.success(`Restrictions for ${template.name} saved`),
        onError: (e) => {
          const fe = fieldErrors(e)
          if (fe) setErrors(fe)
          else toast.error(e.message)
        },
      },
    )

  const cpText = (c: Restrictions['cityPairs'][number]) => [c.origin, c.connection, c.destination].filter(Boolean).map((x) => (x === CITY_PAIR_WILDCARD ? 'Any' : x)).join(' → ')
  /** "ALL" matches any airport (the backend accepts it in city-pair restrictions). */
  const cityOptions = [{ value: CITY_PAIR_WILDCARD, label: CITY_PAIR_WILDCARD, hint: 'Any airport' }, ...airports.options]
  /** Errors with no row to sit on (e.g. a whole-list message, or a codeshare type the UI doesn't list). */
  const looseErrors = Object.entries(errors).filter(([k, m]) => {
    if (!m) return false
    const cs = /^codeshareTypes\.(\d+)/.exec(k)
    if (cs) return !CODESHARE_TYPES.includes(r.codeshareTypes[Number(cs[1])]?.type as (typeof CODESHARE_TYPES)[number])
    return !/^(aircraftTypes|cityPairs|flightNumbers|partners)\.\d+/.test(k)
  })
  const listRule = 'Blocked entries are never allowed. If any entry is authorized, only authorized ones apply. Empty = everything allowed.'

  return (
    <>
      <PageHeader
        icon="fa-solid fa-ban"
        title="Offer Restrictions"
        subtitle={<><Link to="/aircraft/offer-templates">Offer Templates</Link> / {template.id} {template.name} · <Link to={`/aircraft/offer-templates/${template.id}/settings`}>Settings</Link> · <Link to={`/aircraft/offer-templates/${template.id}/restrictions-log`}>History</Link></>}
        actions={
          <>
            {dirty && <span className="unsaved"><i className="fa-solid fa-circle" /> Unsaved changes</span>}
            <button className="btn-app btn-app-outline" disabled={!dirty || save.isPending} onClick={() => update(structuredClone(template.restrictions))}><i className="fa-solid fa-rotate-left" /> Reset</button>
            <button className="btn-app btn-app-primary" disabled={!dirty || save.isPending} onClick={submit}>{save.isPending ? <i className="fa-solid fa-spinner fa-spin" /> : <i className="fa-solid fa-floppy-disk" />} Save restrictions</button>
          </>
        }
      />

      {looseErrors.length > 0 && (
        <div className="alert alert-danger py-2 small">
          {looseErrors.map(([k, m]) => <div key={k}><i className="fa-solid fa-circle-exclamation me-2" />{m}</div>)}
        </div>
      )}
      <section className="panel panel-body mb-3">
        <h2 className="panel-title"><i className="fa-solid fa-magnifying-glass-chart" /> Check a flight <span className="panel-title-meta">uses the unsaved rules below</span></h2>
        <div className="toolbar">
          <div className="filter-group"><label htmlFor="ck-ac">Aircraft type</label><input id="ck-ac" className="input-app" value={check.aircraftCode} onChange={(e) => setCheck({ ...check, aircraftCode: e.target.value })} placeholder="738" /></div>
          <div className="filter-group"><label htmlFor="ck-route">Route</label><input id="ck-route" className="input-app" value={check.route} onChange={(e) => setCheck({ ...check, route: e.target.value })} placeholder="DAC-CGP-MCT" /></div>
          <div className="filter-group"><label htmlFor="ck-fn">Flight</label><input id="ck-fn" className="input-app" value={check.flightNumber} onChange={(e) => setCheck({ ...check, flightNumber: e.target.value })} placeholder="BS321" /></div>
          <div className={`check-panel grow ${result.applies ? 'text-success' : 'text-danger'}`} role="status">
            {result.applies ? <><i className="fa-solid fa-circle-check me-2" />This template can be applied.</> : <><i className="fa-solid fa-circle-xmark me-2" />Not applicable: {result.reasons.join('; ')}</>}
          </div>
        </div>
      </section>

      <div className="restr-grid">
        <Section icon="fa-solid fa-plane" title="Aircraft types" rule={listRule} count={r.aircraftTypes.length}>
          {r.aircraftTypes.map((x, i) => (
            <div key={x.aircraftCode + i} className={`restr-item flex-wrap${errors[`aircraftTypes.${i}`] ? ' has-error' : ''}`}>
              <strong>{x.aircraftCode}</strong><span className="grow text-muted small">{modelName.get(x.aircraftCode) ?? ''}</span>
              <StatusSwitch status={x.status} onChange={() => update({ ...r, aircraftTypes: r.aircraftTypes.map((y, n) => (n === i ? { ...y, status: flip(y.status) } : y)) })} />
              <button type="button" className="action-btn action-btn-delete" aria-label={`Remove ${x.aircraftCode}`} onClick={() => update({ ...r, aircraftTypes: r.aircraftTypes.filter((_, n) => n !== i) })}><i className="fa-solid fa-xmark" /></button>
              {rowErr(`aircraftTypes.${i}`)}
            </div>
          ))}
          <div className="restr-add">
            <SearchableSelect options={(models.data ?? []).map((m) => ({ value: m.code, label: m.code, hint: m.description, disabled: r.aircraftTypes.some((x) => x.aircraftCode === m.code) }))} value={draft.aircraft} onChange={(v) => setDraft({ ...draft, aircraft: v })} placeholder="Add aircraft type" />
            <button type="button" className="btn-app btn-app-outline btn-sm-app" style={{ flex: '0 0 auto' }} disabled={!draft.aircraft} onClick={() => { update({ ...r, aircraftTypes: [...r.aircraftTypes, { aircraftCode: draft.aircraft, status: 'authorized' }] }); setDraft({ ...draft, aircraft: '' }) }}><i className="fa-solid fa-plus" /> Add</button>
          </div>
        </Section>

        <Section icon="fa-solid fa-route" title="City pairs" rule={listRule} count={r.cityPairs.length}>
          {r.cityPairs.map((c, i) => (
            <div key={cpText(c) + i} className={`restr-item flex-wrap${errors[`cityPairs.${i}`] ? ' has-error' : ''}`}>
              <strong className="grow">{cpText(c)}</strong>
              <StatusSwitch status={c.status} onChange={() => update({ ...r, cityPairs: r.cityPairs.map((y, n) => (n === i ? { ...y, status: flip(y.status) } : y)) })} />
              <button type="button" className="action-btn action-btn-delete" aria-label={`Remove ${cpText(c)}`} onClick={() => update({ ...r, cityPairs: r.cityPairs.filter((_, n) => n !== i) })}><i className="fa-solid fa-xmark" /></button>
              {rowErr(`cityPairs.${i}`)}
            </div>
          ))}
          <div className="restr-add">
            <SearchableSelect options={cityOptions} value={draft.origin} onChange={(v) => setDraft({ ...draft, origin: v })} placeholder="From (or ALL)" />
            <SearchableSelect options={[{ value: '', label: 'Direct' }, ...airports.options]} value={draft.connection} onChange={(v) => setDraft({ ...draft, connection: v })} placeholder="Via (optional)" />
            <SearchableSelect options={cityOptions} value={draft.destination} onChange={(v) => setDraft({ ...draft, destination: v })} placeholder="To (or ALL)" />
            <button
              type="button"
              className="btn-app btn-app-outline btn-sm-app"
              style={{ flex: '0 0 auto' }}
              disabled={!draft.origin || !draft.destination}
              onClick={() => {
                update({ ...r, cityPairs: [...r.cityPairs, { origin: draft.origin, connection: draft.connection || null, destination: draft.destination, status: 'authorized' }] })
                setDraft({ ...draft, origin: '', connection: '', destination: '' })
              }}
            >
              <i className="fa-solid fa-plus" /> Add
            </button>
          </div>
        </Section>

        <Section icon="fa-solid fa-hashtag" title="Flight numbers" rule="Allow-list: if any are listed, only these flights may use the template." count={r.flightNumbers.length}>
          <div className="code-chips mb-2">
            {r.flightNumbers.map((f, i) => (
              <span key={f + i} className={`code-chip${errors[`flightNumbers.${i}`] ? ' over' : ''}`} title={errors[`flightNumbers.${i}`]}>
                {f}
                <button type="button" aria-label={`Remove ${f}`} onClick={() => update({ ...r, flightNumbers: r.flightNumbers.filter((_, n) => n !== i) })}><i className="fa-solid fa-xmark" /></button>
              </span>
            ))}
            {r.flightNumbers.length === 0 && <span className="text-muted small">All flights allowed</span>}
          </div>
          {Object.keys(errors).filter((k) => k.startsWith('flightNumbers.')).map((k) => <div key={k} className="field-error">{errors[k]}</div>)}
          <div className="restr-add">
            <input className="input-app" placeholder="e.g. BS321" value={draft.flight} onChange={(e) => setDraft({ ...draft, flight: e.target.value.toUpperCase().replace(/\s/g, '') })} onKeyDown={(e) => { if (e.key === 'Enter' && draft.flight) { update({ ...r, flightNumbers: [...r.flightNumbers, draft.flight] }); setDraft({ ...draft, flight: '' }) } }} />
            <button type="button" className="btn-app btn-app-outline btn-sm-app" style={{ flex: '0 0 auto' }} disabled={!draft.flight} onClick={() => { update({ ...r, flightNumbers: [...r.flightNumbers, draft.flight] }); setDraft({ ...draft, flight: '' }) }}><i className="fa-solid fa-plus" /> Add</button>
          </div>
        </Section>

        <Section icon="fa-solid fa-handshake" title="Partners" rule={listRule} count={r.partners.length}>
          {r.partners.map((p, i) => (
            <div key={p.airlineCode + i} className={`restr-item flex-wrap${errors[`partners.${i}`] ? ' has-error' : ''}`}>
              <strong>{p.airlineCode}</strong><span className="grow small">{p.name}</span>
              <StatusSwitch status={p.status} onChange={() => update({ ...r, partners: r.partners.map((y, n) => (n === i ? { ...y, status: flip(y.status) } : y)) })} />
              <button type="button" className="action-btn action-btn-delete" aria-label={`Remove ${p.airlineCode}`} onClick={() => update({ ...r, partners: r.partners.filter((_, n) => n !== i) })}><i className="fa-solid fa-xmark" /></button>
              {rowErr(`partners.${i}`)}
            </div>
          ))}
          <div className="restr-add">
            <input className="input-app" style={{ flex: '0 0 80px' }} maxLength={2} placeholder="Code" value={draft.partnerCode} onChange={(e) => setDraft({ ...draft, partnerCode: e.target.value.toUpperCase() })} />
            <input className="input-app" placeholder="Airline name" value={draft.partnerName} onChange={(e) => setDraft({ ...draft, partnerName: e.target.value })} />
            <button type="button" className="btn-app btn-app-outline btn-sm-app" style={{ flex: '0 0 auto' }} disabled={draft.partnerCode.length !== 2} onClick={() => { update({ ...r, partners: [...r.partners, { airlineCode: draft.partnerCode, name: draft.partnerName, status: 'authorized' }] }); setDraft({ ...draft, partnerCode: '', partnerName: '' }) }}><i className="fa-solid fa-plus" /> Add</button>
          </div>
        </Section>

        <Section icon="fa-solid fa-code-branch" title="Codeshare types" rule="Toggle which codeshare arrangements may use this template." count={r.codeshareTypes.length}>
          {CODESHARE_TYPES.map((type) => {
            const entry = r.codeshareTypes.find((c) => c.type === type)
            const errKey = `codeshareTypes.${r.codeshareTypes.findIndex((c) => c.type === type)}`
            return (
              <div key={type} className={`restr-item flex-wrap${entry && errors[errKey] ? ' has-error' : ''}`}>
                <span className="grow">{type}</span>
                {entry ? (
                  <>
                    <StatusSwitch status={entry.status} onChange={() => update({ ...r, codeshareTypes: r.codeshareTypes.map((c) => (c.type === type ? { ...c, status: flip(c.status) } : c)) })} />
                    <button type="button" className="action-btn action-btn-delete" aria-label={`Remove ${type}`} onClick={() => update({ ...r, codeshareTypes: r.codeshareTypes.filter((c) => c.type !== type) })}><i className="fa-solid fa-xmark" /></button>
                  </>
                ) : (
                  <button type="button" className="btn btn-link btn-sm p-0" onClick={() => update({ ...r, codeshareTypes: [...r.codeshareTypes, { type, status: 'authorized' }] })}>Add rule</button>
                )}
                {entry && rowErr(errKey)}
              </div>
            )
          })}
        </Section>
      </div>
    </>
  )
}
