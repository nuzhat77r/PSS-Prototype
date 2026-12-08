import { useState } from 'react'
import type { AncillaryConfigRow } from '@/api/types'

const CABINS = ['First Class', 'Business Class', 'Economy', 'Premium Economy', 'All Cabins'] as const

/** The prototype's ancillary catalogue for a flight: [category, icon, [product, cabin, price, active][]]. */
const CATALOGUE: [string, string, [string, (typeof CABINS)[number], number, boolean][]][] = [
  ['Seat Selection', 'fa-chair', [
    ['Standard Seat', 'Economy', 500, true], ['Extra Legroom Seat', 'Premium Economy', 1500, true], ['Window Seat', 'Economy', 800, false],
    ['Aisle Seat', 'Business Class', 800, false], ['Bulkhead Seat', 'First Class', 1200, false],
  ]],
  ['Additional Prepaid Baggage', 'fa-suitcase-rolling', [
    ['5 kg Extra Baggage', 'Economy', 1000, true], ['10 kg Extra Baggage', 'Economy', 1800, true], ['15 kg Extra Baggage', 'Business Class', 2500, false],
    ['20 kg Extra Baggage', 'First Class', 3200, false], ['Sports Equipment', 'All Cabins', 2000, false],
  ]],
  ['In-Flight Food', 'fa-utensils', [
    ['Meal Upgrade', 'Business Class', 700, true], ['Vegetarian Meal', 'Economy', 600, true], ['Child Meal', 'All Cabins', 500, false],
    ['Diabetic Meal', 'Premium Economy', 600, false], ['Snack Pack', 'Economy', 300, false],
  ]],
  ['Gifts & Retails', 'fa-gift', [
    ['Duty-Free Perfume', 'Business Class', 1500, true], ['Souvenir Gift Box', 'Economy', 800, true], ['Duty-Free Electronics', 'First Class', 3000, false],
    ['Chocolates & Sweets', 'All Cabins', 400, false], ['Clothing & Accessories', 'Premium Economy', 1200, false],
  ]],
  ['Priority Services', 'fa-star', [
    ['Priority Boarding', 'Economy', 500, true], ['Priority Check-in', 'Business Class', 400, true], ['Fast Track Security', 'First Class', 600, true],
    ['Lounge Access', 'Economy', 1500, false], ['Priority Baggage Handling', 'All Cabins', 700, false],
  ]],
]

export const defaultAncillary = (): AncillaryConfigRow[] => CATALOGUE.flatMap(([category, , products]) => products.map(([product, cabin, price, active]) => ({ category, product, cabin, price, active })))

/** Ancillary Services of the schedule's Passenger Rules step: collapsible categories with cabin, price and an on/off switch per product. */
export function AncillaryEditor({ value, onChange }: { value: AncillaryConfigRow[]; onChange: (rows: AncillaryConfigRow[]) => void }) {
  const [open, setOpen] = useState<Set<string>>(new Set())
  const rows = value.length ? value : defaultAncillary()
  const patch = (category: string, product: string, p: Partial<AncillaryConfigRow>) => onChange(rows.map((r) => (r.category === category && r.product === product ? { ...r, ...p } : r)))
  const toggle = (c: string) => setOpen((s) => { const t = new Set(s); if (t.has(c)) t.delete(c); else t.add(c); return t })
  return (
    <>
      <h3 className="step-subtitle" style={{ marginTop: 22 }}>Ancillary Services</h3>
      <p style={{ fontSize: '12.5px', color: '#666', marginBottom: 14 }}>Activate which ancillary services and products will be available for this flight.</p>
      <div id="ancillaryServicesContainer">
        {CATALOGUE.map(([category, icon]) => {
          const list = rows.filter((r) => r.category === category)
          const all = list.length > 0 && list.every((r) => r.active)
          return (
            <div className={`ancillary-category${open.has(category) ? ' open' : ''}`} key={category}>
              <div className="ancillary-category-header" onClick={() => toggle(category)}>
                <div className="ancillary-category-left">
                  <span className="ancillary-toggle-icon"><i className="fa-solid fa-chevron-down" /></span>
                  <i className={`fa-solid ${icon} ancillary-cat-icon`} />
                  <span className="ancillary-cat-name">{category}</span>
                </div>
                <label className="ancillary-master-toggle" onClick={(e) => e.stopPropagation()}>
                  <input type="checkbox" className="ancillary-master-cb" checked={all} onChange={(e) => onChange(rows.map((r) => (r.category === category ? { ...r, active: e.target.checked } : r)))} />
                  <span className="ancillary-toggle-label">Enable All</span>
                </label>
              </div>
              <div className="ancillary-products-panel">
                <table className="ancillary-product-table">
                  <thead><tr><th>Product</th><th>Cabin</th><th>Price (BDT)</th><th>Active</th></tr></thead>
                  <tbody>
                    {list.map((r) => (
                      <tr key={r.product}>
                        <td>{r.product}</td>
                        <td>
                          <select className="form-control anc-cabin-sel" value={r.cabin} onChange={(e) => patch(category, r.product, { cabin: e.target.value })}>
                            {CABINS.map((c) => <option key={c} value={c}>{c}</option>)}
                          </select>
                        </td>
                        <td><input type="number" className="form-control" min={0} value={r.price} onChange={(e) => patch(category, r.product, { price: Number(e.target.value) })} /></td>
                        <td><label className="anc-switch"><input type="checkbox" checked={r.active} onChange={(e) => patch(category, r.product, { active: e.target.checked })} /><span className="anc-slider" /></label></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}
