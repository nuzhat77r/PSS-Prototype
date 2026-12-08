import { useState } from 'react'
import { fareSeasons } from '@/api/resources'
import type { SeasonIn, SeasonOut } from '@/api/schema'
import { DateInput, ErrorSummary, Field, Select, TextInput } from '@/components/forms'
import { FormModal } from '@/components/FormModal'
import { ACTIVE_FILTER, ResourcePage } from '@/components/ResourcePage'
import { useToast } from '@/components/Toast'
import { useForm } from '@/hooks/useForm'
import { formatDate } from '@/utils/format'
import { fromRow } from '@/utils/input'

const DEFAULTS: SeasonIn = { code: '', name: '', startDate: '', endDate: '', status: 'ACTIVE' }

const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000) + 1

/** Fare seasons (periods) referenced by fares; a fare without season applies all year. */
export function SeasonsPage() {
  const [editing, setEditing] = useState<{ row?: SeasonOut; key: number } | null>(null)
  return (
    <>
      <ResourcePage<SeasonOut>
        title="Fare Seasons"
        icon="fa-solid fa-calendar-days"
        subtitle="Periods used by fares (e.g. IATA summer / winter schedules). A fare with no season applies all year; a season with fares cannot be deleted."
        resource={fareSeasons}
        entity="fare-season"
        label={(r) => `${r.code} ${r.name}`}
        newLabel="New Season"
        onNew={() => setEditing({ key: Date.now() })}
        onEdit={(row) => setEditing({ row, key: Date.now() })}
        statuses={['ACTIVE', 'INACTIVE']}
        filters={[{ key: 'search', label: 'Search', placeholder: 'Season name' }, ACTIVE_FILTER]}
        columns={[
          { key: 'code', header: 'Code', render: (r) => <strong>{r.code}</strong> },
          { key: 'name', header: 'Name', render: (r) => r.name },
          { key: 'start', header: 'Season start', render: (r) => formatDate(r.startDate) },
          { key: 'end', header: 'Season end', render: (r) => formatDate(r.endDate) },
          { key: 'days', header: 'Days', align: 'right', render: (r) => days(r.startDate, r.endDate) },
        ]}
      />
      {editing && <SeasonForm key={editing.key} row={editing.row} onClose={() => setEditing(null)} />}
    </>
  )
}

function SeasonForm({ row, onClose }: { row?: SeasonOut; onClose: () => void }) {
  const f = useForm<SeasonIn>(() => fromRow(DEFAULTS, row))
  const { values: v, set, err } = f
  const save = fareSeasons.useSave()
  const toast = useToast()

  const submit = () =>
    save.mutate(
      { id: row?.id, input: v },
      {
        onSuccess: (saved) => {
          toast.success(`Season ${saved.code} ${row ? 'updated' : 'created'}`)
          onClose()
        },
        onError: f.apiError,
      },
    )

  return (
    <FormModal title={row ? `Edit Season ${row.code}` : 'New Season'} onClose={onClose} onSubmit={submit} busy={save.isPending}>
      <ErrorSummary errors={f.errors} message={f.message} shown={Object.keys(DEFAULTS)} />
      <div className="field-grid">
        <Field label="Code" required error={err('code')} hint="Letters, digits, - and _ (max 20)">
          <TextInput value={v.code} onChange={(x) => set('code', x)} upper maxLength={20} placeholder="e.g. S26" invalid={!!err('code')} />
        </Field>
        <Field label="Name" required error={err('name')}>
          <TextInput value={v.name} onChange={(x) => set('name', x)} maxLength={60} placeholder="e.g. SUMMER 2026" invalid={!!err('name')} />
        </Field>
        <Field label="Season start" required error={err('startDate')}>
          <DateInput value={v.startDate} onChange={(x) => set('startDate', x ?? '')} invalid={!!err('startDate')} />
        </Field>
        <Field label="Season end" required error={err('endDate')}>
          <DateInput value={v.endDate} onChange={(x) => set('endDate', x ?? '')} invalid={!!err('endDate')} />
        </Field>
        <Field label="Status" error={err('status')}>
          <Select value={v.status} onChange={(x) => set('status', x)} options={['ACTIVE', 'INACTIVE']} />
        </Field>
      </div>
    </FormModal>
  )
}
