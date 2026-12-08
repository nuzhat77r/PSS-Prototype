import { useMemo, useState } from 'react'
import { posCurrencies } from '@/api/resources'
import type { PosCurrencyIn, PosCurrencyOut } from '@/api/schema'
import { useReference } from '@/api/inventory'
import { useCurrencyOptions } from '@/api/options'
import { Chips } from '@/components/Badges'
import { CodesInput } from '@/components/CodesInput'
import { ErrorSummary, Field, Select } from '@/components/forms'
import { FormModal } from '@/components/FormModal'
import { ResourcePage } from '@/components/ResourcePage'
import { SearchableSelect, type SelectOption } from '@/components/SearchableSelect'
import { useToast } from '@/components/Toast'
import { useForm } from '@/hooks/useForm'
import { formatDateTime } from '@/utils/format'
import { fromRow } from '@/utils/input'

const DEFAULTS: PosCurrencyIn = { country: '', currencies: [], defaultCurrency: '', status: 'ACTIVE' }

/** POS countries from the Inventory airports (code + country name). */
function useCountryOptions(): SelectOption[] {
  const { data } = useReference()
  return useMemo(() => {
    const m = new Map<string, string>()
    for (const a of data?.airports ?? []) if (a.countryCode && !m.has(a.countryCode)) m.set(a.countryCode, a.country)
    return [...m].sort(([a], [b]) => a.localeCompare(b)).map(([value, hint]) => ({ value, label: value, hint }))
  }, [data])
}

/** Sale currencies allowed per point of sale (country) and the default one. */
export function PosCurrenciesPage() {
  const [editing, setEditing] = useState<{ row?: PosCurrencyOut; key: number } | null>(null)
  const countries = useCountryOptions()
  const name = (c: string) => countries.find((o) => o.value === c)?.hint
  return (
    <>
      <ResourcePage<PosCurrencyOut>
        title="POS Currencies"
        icon="fa-solid fa-store"
        subtitle="Currencies a point of sale may sell in; the default currency is used when the request does not ask for one."
        resource={posCurrencies}
        entity="pos-currency"
        label={(r) => `POS ${r.country}`}
        newLabel="New POS Setting"
        onNew={() => setEditing({ key: Date.now() })}
        onEdit={(row) => setEditing({ row, key: Date.now() })}
        statuses={['ACTIVE', 'INACTIVE']}
        columns={[
          {
            key: 'country',
            header: 'POS Country',
            render: (r) => (
              <>
                <strong>{r.country}</strong>
                {name(r.country) && <span className="text-muted ms-2">{name(r.country)}</span>}
              </>
            ),
          },
          { key: 'currencies', header: 'Allowed Currencies', render: (r) => <Chips items={r.currencies} max={10} /> },
          { key: 'default', header: 'Default Currency', align: 'center', render: (r) => <strong>{r.defaultCurrency}</strong> },
          {
            key: 'mod',
            header: 'Last Modified',
            render: (r) => (
              <div>
                {formatDateTime(r.updatedAt)}
                <div className="small text-muted">{r.updatedBy}</div>
              </div>
            ),
          },
        ]}
      />
      {editing && <PosForm key={editing.key} row={editing.row} countries={countries} onClose={() => setEditing(null)} />}
    </>
  )
}

function PosForm({ row, countries, onClose }: { row?: PosCurrencyOut; countries: SelectOption[]; onClose: () => void }) {
  const f = useForm<PosCurrencyIn>(() => fromRow(DEFAULTS, row))
  const { values: v, set, err } = f
  const save = posCurrencies.useSave()
  const toast = useToast()
  const currencies = useCurrencyOptions().filter((c) => !c.disabled)

  const submit = () =>
    save.mutate(
      { id: row?.id, input: v },
      {
        onSuccess: (s) => {
          toast.success(`POS ${s.country} ${row ? 'updated' : 'created'}`)
          onClose()
        },
        onError: f.apiError,
      },
    )

  const setCurrencies = (list: string[]) => {
    set('currencies', list)
    if (!list.includes(v.defaultCurrency)) set('defaultCurrency', list[0] ?? '')
  }

  return (
    <FormModal title={row ? `Edit POS ${row.country}` : 'New POS Currency Setting'} onClose={onClose} onSubmit={submit} busy={save.isPending}>
      <ErrorSummary errors={f.errors} message={f.message} shown={Object.keys(DEFAULTS)} />
      <div className="field-grid">
        <Field label="POS Country" required error={err('country')} hint="ISO 3166 alpha-2">
          <SearchableSelect options={!v.country || countries.some((c) => c.value === v.country) ? countries : [{ value: v.country, label: v.country }, ...countries]} value={v.country} onChange={(x) => set('country', x)} placeholder="Select country" invalid={!!err('country')} />
        </Field>
        <Field label="Status" error={err('status')}>
          <Select value={v.status} onChange={(x) => set('status', x)} options={['ACTIVE', 'INACTIVE']} />
        </Field>
        <Field label="Allowed Currencies" required error={err('currencies')} className="span-2">
          <CodesInput value={v.currencies} onChange={setCurrencies} options={currencies} allowUnknown={false} placeholder="Type a currency code" invalid={!!err('currencies')} />
        </Field>
        <Field label="Default Currency" required error={err('defaultCurrency')}>
          <Select value={v.defaultCurrency} onChange={(x) => set('defaultCurrency', x)} options={v.currencies} placeholder="-- Select --" invalid={!!err('defaultCurrency')} />
        </Field>
      </div>
    </FormModal>
  )
}
