import { useState } from 'react'
import type { CityPair } from '@/api/types'

/** Checklist of city pairs with a filter; an empty selection means every route. */
export function RoutePicker({ pairs, value, onChange, id = 'route-filter' }: { pairs: CityPair[]; value: number[]; onChange: (ids: number[]) => void; id?: string }) {
  const [q, setQ] = useState('')
  const label = (c: CityPair) => [c.origin, c.connection, c.destination].filter(Boolean).join('-')
  const shown = pairs.filter((c) => !q || label(c).includes(q.toUpperCase()) || c.market.toLowerCase().includes(q.toLowerCase()))
  const selected = new Set(value)
  const toggle = (id: number) => onChange(selected.has(id) ? value.filter((x) => x !== id) : [...value, id])
  return (
    <div className="field mb-0">
      <div className="d-flex align-items-center gap-2 mb-1">
        <label htmlFor={id} className="mb-0">Routes</label>
        <span className="small text-muted">{value.length ? `${value.length} selected` : 'All routes'}</span>
        {value.length > 0 && <button type="button" className="btn btn-link btn-sm p-0 ms-auto" onClick={() => onChange([])}>Clear (all routes)</button>}
      </div>
      <input id={id} className="input-app mb-2" placeholder="Filter city pairs, e.g. DAC or International" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="route-picker">
        {shown.map((c) => (
          <label key={c.id} className={`route-option${selected.has(c.id) ? ' on' : ''}`}>
            <input type="checkbox" checked={selected.has(c.id)} onChange={() => toggle(c.id)} />
            <span><strong>{label(c)}</strong><small>{c.market}</small></span>
          </label>
        ))}
        {!shown.length && <div className="text-muted small p-2">No city pairs match</div>}
      </div>
    </div>
  )
}
