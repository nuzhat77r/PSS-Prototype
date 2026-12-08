import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'
import { designHref } from '@/design/shell'
import { errorText, fareClassLabel, useFareClassExemptions, type FareClassExemption } from './taxApi'

/** Exemption of Taxes on Fareclass (ExemptionOfTaxesOnFarebasis.html): flat checkbox list of fare classes, Select / Deselect All, Save. */
export function TaxExemptionPage() {
  const list = useFareClassExemptions()
  return (
    <>
      <div className="page_header">
        <h1 className="page_title">Exemption of Taxes on Fareclass</h1>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link to={designHref('TaxesSetup')} className="back_button">
            <span className="mdi mdi-arrow-left"></span>
            Back to Taxes
          </Link>
        </div>
      </div>
      {list.data ? (
        <ExemptionForm key={list.dataUpdatedAt} classes={list.data} />
      ) : (
        <div className="exemption_container">
          <div className="exemption_header">
            <h2 className="exemption_title">IATA Tax Exemption</h2>
            <div className="exemption_subtitle">{list.isError ? errorText(list.error) : 'Loading…'}</div>
          </div>
        </div>
      )}
    </>
  )
}

function ExemptionForm({ classes }: { classes: FareClassExemption[] }) {
  const qc = useQueryClient()
  const [checked, setChecked] = useState<Record<string, boolean>>(() => Object.fromEntries(classes.map((c) => [c.fareClassCode, c.exempt])))
  const [saving, setSaving] = useState(false)

  const setAll = (on: boolean) => setChecked(Object.fromEntries(classes.map((c) => [c.fareClassCode, on])))

  const saveExemptions = async () => {
    setSaving(true)
    try {
      await api.put('/tax-exemptions', { items: classes.map((c) => ({ fareClassCode: c.fareClassCode, exempt: !!checked[c.fareClassCode] })) })
      const n = classes.filter((c) => checked[c.fareClassCode]).length
      window.alert(`Exemptions saved successfully!\n\nClasses exempted: ${n}`)
      await qc.invalidateQueries({ queryKey: ['tax-exemptions'] })
    } catch (e) {
      window.alert(errorText(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="exemption_container">
      <div className="exemption_header">
        <h2 className="exemption_title">IATA Tax Exemption</h2>
        <div className="exemption_subtitle">Select fare classes to be exempted from taxes</div>
      </div>
      <div className="classes_container">
        <h3 className="classes_title">Class Exemption:</h3>
        <div className="classes_list" id="classes_list">
          {classes.map((c, n) => (
            <div className="class_item" key={c.fareClassCode}>
              <input
                type="checkbox"
                className="class_checkbox"
                id={`class_${n + 1}`}
                checked={!!checked[c.fareClassCode]}
                onChange={(e) => setChecked((s) => ({ ...s, [c.fareClassCode]: e.target.checked }))}
              />
              <label className="class_label" htmlFor={`class_${n + 1}`}>
                {fareClassLabel(c)}
              </label>
            </div>
          ))}
        </div>
      </div>
      <div className="actions_section">
        <button className="select_all_button" id="select_all_btn" onClick={() => setAll(true)}>
          Select All
        </button>
        <button className="deselect_all_button" id="deselect_all_btn" onClick={() => setAll(false)}>
          Deselect All
        </button>
        <button className="save_button" onClick={() => void saveExemptions()} disabled={saving}>
          <span className="mdi mdi-content-save"></span>
          Save
        </button>
      </div>
    </div>
  )
}
