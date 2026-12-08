import { useMemo, useState } from 'react'
import { useAirportOptions, useRbdOptions } from '@/api/inventory'
import { useCurrencyOptions, useFareClassOptions, usePtcOptions } from '@/api/options'
import { addOns } from '@/api/resources'
import type { AddOnIn, AddOnOut } from '@/api/schema'
import { DateInput, ErrorSummary, Field, NumberInput, Select } from '@/components/forms'
import { FormModal } from '@/components/FormModal'
import { ResourcePage, STATUS_FILTER } from '@/components/ResourcePage'
import { SearchableSelect } from '@/components/SearchableSelect'
import { useToast } from '@/components/Toast'
import { useForm } from '@/hooks/useForm'
import { formatRange } from '@/utils/format'
import { cleanOptional, fromRow } from '@/utils/input'
import { AirportSelect } from './AirportSelect'
import { num, withValue } from './fareUtils'

const DEFAULTS: AddOnIn = {
  point: '',
  gateway: '',
  rbdCode: null,
  fareClassCode: null,
  currency: 'BDT',
  owAmount: 0,
  ptc: 'ADT',
  status: 'ACTIVE',
  effectiveFrom: null,
  effectiveTo: null,
}

/** Add-on amounts from a point to a gateway, used to construct fares (AT-10). */
export function AddOnsPage() {
  const [editing, setEditing] = useState<{ row?: AddOnOut; key: number } | null>(null)
  const airports = useAirportOptions()
  return (
    <>
      <ResourcePage<AddOnOut>
        title="Add-ons"
        icon="fa-solid fa-diagram-project"
        subtitle="A constructed fare = add-on (point to gateway) + the published gateway fare. Constructed fares are used only when no published fare for the market passes (AT-10)."
        resource={addOns}
        entity="add-on"
        label={(r) => `${r.point}→${r.gateway} ${r.currency} ${r.owAmount}`}
        newLabel="New Add-on"
        onNew={() => setEditing({ key: Date.now() })}
        onEdit={(row) => setEditing({ row, key: Date.now() })}
        filters={[
          { key: 'point', label: 'Add-on point', type: 'select', options: airports, placeholder: 'All points' },
          { key: 'gateway', label: 'Gateway', type: 'select', options: airports, placeholder: 'All gateways' },
          STATUS_FILTER,
        ]}
        columns={[
          { key: 'point', header: 'Point', render: (r) => <strong>{r.point}</strong> },
          { key: 'gateway', header: 'Gateway', render: (r) => <strong>{r.gateway}</strong> },
          { key: 'rbd', header: 'RBD', align: 'center', render: (r) => r.rbdCode ?? 'Any' },
          { key: 'fc', header: 'Fare class', render: (r) => r.fareClassCode ?? 'Any' },
          { key: 'ptc', header: 'Pax', align: 'center', render: (r) => r.ptc },
          { key: 'ccy', header: 'Currency', align: 'center', render: (r) => r.currency },
          { key: 'ow', header: 'OW amount', align: 'right', render: (r) => <span className="money">{num(r.owAmount)}</span> },
          { key: 'validity', header: 'Validity', render: (r) => formatRange(r.effectiveFrom, r.effectiveTo) },
        ]}
      />
      {editing && <AddOnForm key={editing.key} row={editing.row} onClose={() => setEditing(null)} />}
    </>
  )
}

function AddOnForm({ row, onClose }: { row?: AddOnOut; onClose: () => void }) {
  const f = useForm<AddOnIn>(() => fromRow(DEFAULTS, row))
  const { values: v, set, err } = f
  const save = addOns.useSave()
  const toast = useToast()
  const rbds = useRbdOptions()
  const fareClasses = useFareClassOptions()
  const currencies = useCurrencyOptions()
  const ptcs = usePtcOptions()
  const rbdOptions = useMemo(() => [{ value: '', label: 'Any RBD' }, ...withValue(rbds, v.rbdCode)], [rbds, v.rbdCode])
  const fcOptions = useMemo(() => [{ value: '', label: 'Any fare class' }, ...withValue(fareClasses, v.fareClassCode)], [fareClasses, v.fareClassCode])

  const submit = () =>
    save.mutate(
      { id: row?.id, input: cleanOptional(v, ['rbdCode', 'fareClassCode']) },
      {
        onSuccess: (saved) => {
          toast.success(`Add-on ${saved.point}→${saved.gateway} ${row ? 'updated' : 'created'}`)
          if (saved.warnings?.length) toast.warning(saved.warnings.join(' · '))
          onClose()
        },
        onError: f.apiError,
      },
    )

  return (
    <FormModal title={row ? `Edit Add-on ${row.point}→${row.gateway}` : 'New Add-on'} onClose={onClose} onSubmit={submit} busy={save.isPending}>
      <ErrorSummary errors={f.errors} message={f.message} shown={Object.keys(DEFAULTS)} />
      <div className="field-grid">
        <Field label="Add-on point" required error={err('point')} hint="e.g. CGP">
          <AirportSelect value={v.point} onChange={(x) => set('point', x)} invalid={!!err('point')} />
        </Field>
        <Field label="Gateway" required error={err('gateway')} hint="The airport with the published fare, e.g. DAC">
          <AirportSelect value={v.gateway} onChange={(x) => set('gateway', x)} invalid={!!err('gateway')} />
        </Field>
        <Field label="RBD" error={err('rbdCode')} hint="Applies to published fares of this RBD (empty = any)">
          <SearchableSelect options={rbdOptions} value={v.rbdCode ?? ''} onChange={(x) => set('rbdCode', x || null)} invalid={!!err('rbdCode')} />
        </Field>
        <Field label="Fare class" error={err('fareClassCode')} hint="…or of this fare class only">
          <SearchableSelect options={fcOptions} value={v.fareClassCode ?? ''} onChange={(x) => set('fareClassCode', x || null)} invalid={!!err('fareClassCode')} />
        </Field>
        <Field label="Currency" required error={err('currency')}>
          <SearchableSelect options={withValue(currencies, v.currency)} value={v.currency} onChange={(x) => set('currency', x)} invalid={!!err('currency')} />
        </Field>
        <Field label="OW amount" required error={err('owAmount')}>
          <NumberInput value={v.owAmount} onChange={(x) => set('owAmount', x ?? 0)} min={0} step="0.01" invalid={!!err('owAmount')} />
        </Field>
        <Field label="Passenger type" error={err('ptc')}>
          <SearchableSelect options={withValue(ptcs, v.ptc)} value={v.ptc} onChange={(x) => set('ptc', x)} invalid={!!err('ptc')} />
        </Field>
        <Field label="Status">
          <Select value={v.status} onChange={(x) => set('status', x)} options={['DRAFT', 'ACTIVE', 'INACTIVE']} />
        </Field>
        <Field label="Effective from" error={err('effectiveFrom')}>
          <DateInput value={v.effectiveFrom} onChange={(x) => set('effectiveFrom', x)} />
        </Field>
        <Field label="Effective to" error={err('effectiveTo')}>
          <DateInput value={v.effectiveTo} onChange={(x) => set('effectiveTo', x)} invalid={!!err('effectiveTo')} />
        </Field>
      </div>
    </FormModal>
  )
}
