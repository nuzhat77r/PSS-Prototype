import { useState } from 'react'
import { useFaresDuplicate } from '@/api/ops'
import { useFareClassOptions, useSeasonOptions } from '@/api/options'
import { fares } from '@/api/resources'
import type { DuplicateIn, DuplicateOut, FareOut } from '@/api/schema'
import { StatusBadge } from '@/components/Badges'
import { DataTable } from '@/components/DataTable'
import { ErrorSummary, Field } from '@/components/forms'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SearchableSelect } from '@/components/SearchableSelect'
import { useToast } from '@/components/Toast'
import { useForm } from '@/hooks/useForm'
import { AirportSelect } from './AirportSelect'
import { num, skippedText, useSeasonLabel } from './fareUtils'

type Scope = 'OD' | 'IDS'
const PAGE_SIZE = 20

/** Copy fares to the opposite direction (OPPOSITE) or to another season (COPY); clashing copies are skipped. */
export function FaresDuplicationPage() {
  const f = useForm<DuplicateIn>({ fareIds: [], origin: '', destination: '', mode: 'OPPOSITE', targetSeasonCode: null })
  const { values: v, set, err } = f
  const [scope, setScope] = useState<Scope>('OD')
  const [search, setSearch] = useState({ origin: '', destination: '', fareClassCode: '' })
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<DuplicateOut | null>(null)
  const dup = useFaresDuplicate()
  const toast = useToast()
  const fareClasses = useFareClassOptions()
  const seasons = useSeasonOptions()
  const seasonLabel = useSeasonLabel()
  const list = fares.useList({ ...search, page, pageSize: PAGE_SIZE }, scope === 'IDS')

  const setFilter = (k: keyof typeof search, x: string) => {
    setSearch((s) => ({ ...s, [k]: x }))
    setPage(1)
  }
  const toggle = (id: number, on: boolean) => set('fareIds', on ? [...v.fareIds, id] : v.fareIds.filter((x) => x !== id))
  const pageRows = list.data?.items ?? []
  const allOnPage = pageRows.length > 0 && pageRows.every((r) => v.fareIds.includes(r.id))

  const submit = () => {
    const body: DuplicateIn =
      scope === 'OD'
        ? { fareIds: [], origin: v.origin || null, destination: v.destination || null, mode: v.mode, targetSeasonCode: v.mode === 'COPY' ? v.targetSeasonCode : null }
        : { fareIds: v.fareIds, mode: v.mode, targetSeasonCode: v.mode === 'COPY' ? v.targetSeasonCode : null }
    if (scope === 'IDS' && !v.fareIds.length) {
      f.setErrors({ fareIds: 'Tick at least one fare' })
      return
    }
    dup.mutate(body, {
      onSuccess: (res) => {
        setResult(res)
        f.setErrors({})
        f.setMessage(null)
        toast.success(`${res.created.length} fare(s) created, ${res.skipped.length} skipped`)
      },
      onError: f.apiError,
    })
  }

  return (
    <>
      <PageHeader icon="fa-solid fa-clone" title="Fares Duplication" subtitle="Copy fares to the opposite direction (same season) or to another season (same route). Copies whose key would overlap an existing fare are skipped." />

      <section className="panel panel-body mb-3">
        <h2 className="panel-title">
          <i className="fa-solid fa-gear" /> Duplication
        </h2>
        <ErrorSummary errors={f.errors} message={f.message} shown={['origin', 'destination', 'targetSeasonCode', 'fareIds']} />
        <div className="field-grid three">
          <Field label="Mode" required>
            <div className="d-flex flex-column gap-1">
              <label className="check-row">
                <input type="radio" name="mode" checked={v.mode === 'OPPOSITE'} onChange={() => set('mode', 'OPPOSITE')} />
                <span>OPPOSITE: same fare in the reverse direction</span>
              </label>
              <label className="check-row">
                <input type="radio" name="mode" checked={v.mode === 'COPY'} onChange={() => set('mode', 'COPY')} />
                <span>COPY: same route to a target season</span>
              </label>
            </div>
          </Field>
          <Field label="Target season" required={v.mode === 'COPY'} error={err('targetSeasonCode')}>
            <SearchableSelect options={seasons} value={v.targetSeasonCode ?? ''} onChange={(x) => set('targetSeasonCode', x || null)} disabled={v.mode !== 'COPY'} invalid={!!err('targetSeasonCode')} placeholder="Select season…" />
          </Field>
          <Field label="Fares to copy">
            <div className="d-flex flex-column gap-1">
              <label className="check-row">
                <input type="radio" name="scope" checked={scope === 'OD'} onChange={() => setScope('OD')} />
                <span>Every fare of an O&amp;D</span>
              </label>
              <label className="check-row">
                <input type="radio" name="scope" checked={scope === 'IDS'} onChange={() => setScope('IDS')} />
                <span>Chosen fares ({v.fareIds.length} ticked)</span>
              </label>
            </div>
          </Field>
          {scope === 'OD' && (
            <>
              <Field label="Departure airport" required error={err('origin') ?? err('fareIds')}>
                <AirportSelect value={v.origin ?? ''} onChange={(x) => set('origin', x)} invalid={!!(err('origin') ?? err('fareIds'))} />
              </Field>
              <Field label="Arrival airport" required error={err('destination')}>
                <AirportSelect value={v.destination ?? ''} onChange={(x) => set('destination', x)} invalid={!!err('destination')} />
              </Field>
            </>
          )}
        </div>
        {scope === 'IDS' && err('fareIds') && <div className="field-error">{err('fareIds')}</div>}
        <div className="d-flex mt-3">
          <button type="button" className="btn-app btn-app-primary ms-auto" disabled={dup.isPending} onClick={submit}>
            {dup.isPending ? <i className="fa-solid fa-spinner fa-spin" /> : <i className="fa-solid fa-clone" />} Duplicate
          </button>
        </div>
      </section>

      {result && (
        <section className="panel panel-body mb-3">
          <h2 className="panel-title">
            <i className="fa-solid fa-square-poll-horizontal" /> Result
            <button type="button" className="btn btn-link btn-sm ms-auto p-0" onClick={() => setResult(null)}>
              Dismiss
            </button>
          </h2>
          <p className="mb-1">
            <strong>{result.created.length}</strong> fare(s) created{result.created.length > 0 && <>: #{result.created.join(', #')}</>}
          </p>
          <p className="mb-1">
            <strong>{result.skipped.length}</strong> skipped
          </p>
          {result.skipped.length > 0 && (
            <ul className="small mb-0 ps-3">
              {result.skipped.map((s, i) => (
                <li key={i}>{skippedText(s)}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {scope === 'IDS' && (
        <>
          <section className="panel panel-body search-panel">
            <h2 className="panel-title">
              <i className="fa-solid fa-magnifying-glass" /> Find fares
              {v.fareIds.length > 0 && (
                <button type="button" className="btn btn-link btn-sm ms-auto p-0" onClick={() => set('fareIds', [])}>
                  Untick all
                </button>
              )}
            </h2>
            <div className="field-grid three">
              <Field label="Departure airport">
                <AirportSelect value={search.origin} onChange={(x) => setFilter('origin', x)} allowEmpty="Any departure" placeholder="Any departure" />
              </Field>
              <Field label="Arrival airport">
                <AirportSelect value={search.destination} onChange={(x) => setFilter('destination', x)} allowEmpty="Any arrival" placeholder="Any arrival" />
              </Field>
              <Field label="Fare class">
                <SearchableSelect options={[{ value: '', label: 'All fare classes' }, ...fareClasses]} value={search.fareClassCode} onChange={(x) => setFilter('fareClassCode', x)} />
              </Field>
            </div>
          </section>
          <DataTable<FareOut>
            rows={pageRows}
            rowKey={(r) => r.id}
            loading={list.isFetching}
            error={list.error}
            isRowSelected={(r) => v.fareIds.includes(r.id)}
            columns={[
              {
                key: 'sel',
                header: '',
                width: '40px',
                render: (r) => <input type="checkbox" aria-label={`Select fare ${r.id}`} checked={v.fareIds.includes(r.id)} onChange={(e) => toggle(r.id, e.target.checked)} />,
              },
              { key: 'id', header: '#', render: (r) => r.id },
              { key: 'leg', header: 'Leg', render: (r) => <strong>{`${r.origin}-${r.destination}`}</strong> },
              { key: 'fc', header: 'Fare class', render: (r) => r.fareClassCode },
              { key: 'season', header: 'Season', render: (r) => seasonLabel(r.seasonCode) },
              { key: 'ptc', header: 'Pax', align: 'center', render: (r) => r.ptc },
              { key: 'ccy', header: 'Currency', align: 'center', render: (r) => r.currency },
              { key: 'ow', header: 'OW', align: 'right', render: (r) => num(r.owAmount) },
              { key: 'rt', header: 'RT', align: 'right', render: (r) => num(r.rtAmount) },
              { key: 'status', header: 'Status', align: 'center', render: (r) => <StatusBadge status={r.status} /> },
            ]}
            footer={
              <div className="d-flex align-items-center gap-3">
                <label className="check-row mb-0">
                  <input
                    type="checkbox"
                    checked={allOnPage}
                    onChange={(e) => set('fareIds', e.target.checked ? [...new Set([...v.fareIds, ...pageRows.map((r) => r.id)])] : v.fareIds.filter((id) => !pageRows.some((r) => r.id === id)))}
                  />
                  <span>Tick this page</span>
                </label>
                <div className="flex-grow-1">
                  <Pagination page={page} pageSize={PAGE_SIZE} total={list.data?.total ?? 0} onPageChange={setPage} />
                </div>
              </div>
            }
          />
        </>
      )}
    </>
  )
}
