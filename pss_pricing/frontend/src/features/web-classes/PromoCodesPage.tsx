import { useState } from 'react'
import { promoCodes, webClasses } from '@/api/resources'
import { useCurrencyOptions } from '@/api/options'
import type { PromoIn, PromoOut } from '@/api/schema'
import { Chips } from '@/components/Badges'
import { CheckGroup, DateInput, ErrorSummary, Field, NumberInput, Select, TextInput } from '@/components/forms'
import { FormModal } from '@/components/FormModal'
import { ResourcePage, STATUS_FILTER } from '@/components/ResourcePage'
import { useToast } from '@/components/Toast'
import { useForm } from '@/hooks/useForm'
import { CHANNELS } from '@/utils/constants'
import { formatMoney, formatRange } from '@/utils/format'
import { fromRow } from '@/utils/input'

const DEFAULTS: PromoIn = { code: '', description: '', discountMode: 'PERCENTAGE', discountValue: 0, currency: null, channels: [], status: 'ACTIVE', effectiveFrom: null, effectiveTo: null }

/** Web-class promo codes (WebClasses.html "Promotional code"): a discount on the base fare when the request carries promoCode. */
export function PromoCodesPage() {
  const [editing, setEditing] = useState<{ row?: PromoOut; key: number } | null>(null)
  const { data: wcs } = webClasses.useAll()
  return (
    <>
      <ResourcePage<PromoOut>
        title="Promo Codes"
        icon="fa-solid fa-ticket"
        subtitle="Discounts (percentage or fixed amount) on the base fare when a quote or search carries the promo code (SRS step 25)."
        resource={promoCodes}
        entity="promo-code"
        label={(r) => r.code}
        newLabel="New Promo Code"
        onNew={() => setEditing({ key: Date.now() })}
        onEdit={(row) => setEditing({ row, key: Date.now() })}
        filters={[{ key: 'search', label: 'Code', placeholder: 'e.g. WEB10', upper: true }, STATUS_FILTER]}
        columns={[
          { key: 'code', header: 'Code', render: (r) => <strong>{r.code}</strong> },
          { key: 'desc', header: 'Description', render: (r) => r.description || '—' },
          { key: 'disc', header: 'Discount', align: 'right', render: (r) => (r.discountMode === 'PERCENTAGE' ? `${r.discountValue}%` : formatMoney(r.discountValue, r.currency)) },
          { key: 'ch', header: 'Channels', render: (r) => <Chips items={r.channels} empty="All" /> },
          { key: 'wc', header: 'Web classes', render: (r) => <Chips items={(wcs?.items ?? []).filter((w) => w.promoCodes.includes(r.code)).map((w) => w.brandCode)} /> },
          { key: 'valid', header: 'Validity', render: (r) => formatRange(r.effectiveFrom, r.effectiveTo) },
        ]}
      />
      {editing && <PromoForm key={editing.key} row={editing.row} onClose={() => setEditing(null)} />}
    </>
  )
}

function PromoForm({ row, onClose }: { row?: PromoOut; onClose: () => void }) {
  const f = useForm<PromoIn>(() => fromRow(DEFAULTS, row))
  const { values: v, set, err } = f
  const save = promoCodes.useSave()
  const toast = useToast()
  const currencies = useCurrencyOptions()
  const submit = () =>
    save.mutate(
      { id: row?.id, input: { ...v, currency: v.discountMode === 'FIXED_AMOUNT' ? v.currency : null } },
      {
        onSuccess: (s) => {
          toast.success(`Promo code ${s.code} saved`)
          onClose()
        },
        onError: f.apiError,
      },
    )
  return (
    <FormModal title={row ? `Edit Promo Code ${row.code}` : 'New Promo Code'} onClose={onClose} onSubmit={submit} busy={save.isPending}>
      <ErrorSummary errors={f.errors} message={f.message} shown={Object.keys(DEFAULTS)} />
      <div className="field-grid">
        <Field label="Code" required error={err('code')}>
          <TextInput value={v.code} onChange={(x) => set('code', x)} upper maxLength={20} invalid={!!err('code')} />
        </Field>
        <Field label="Status">
          <Select value={v.status} onChange={(x) => set('status', x)} options={['DRAFT', 'ACTIVE', 'INACTIVE']} />
        </Field>
        <Field label="Description" className="span-2">
          <TextInput value={v.description} onChange={(x) => set('description', x)} />
        </Field>
        <Field label="Discount mode">
          <Select value={v.discountMode} onChange={(x) => set('discountMode', x)} options={[{ value: 'PERCENTAGE', label: 'Percentage %' }, { value: 'FIXED_AMOUNT', label: 'Fixed amount' }]} />
        </Field>
        <Field label="Value" required error={err('discountValue')}>
          <NumberInput value={v.discountValue} onChange={(x) => set('discountValue', x ?? 0)} min={0} step="0.01" invalid={!!err('discountValue')} />
        </Field>
        {v.discountMode === 'FIXED_AMOUNT' && (
          <Field label="Currency" required error={err('currency')}>
            <Select value={v.currency ?? ''} onChange={(x) => set('currency', x || null)} options={currencies.map((c) => ({ value: c.value, label: `${c.value} - ${c.hint}` }))} placeholder="Select" invalid={!!err('currency')} />
          </Field>
        )}
        <Field label="Channels" hint="None = every channel" className="span-2">
          <CheckGroup value={v.channels} onChange={(x) => set('channels', x)} options={CHANNELS} />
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
