import { useEffect, useRef, useState } from 'react'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const pad2 = (n: number) => String(n).padStart(2, '0')
const iso = (y: number, m: number, d: number) => `${y}-${pad2(m + 1)}-${pad2(d)}`
const show = (v: string) => (v ? v.split('-').reverse().join('/') : '')

/** The prototype's date-range picker: two read-only boxes that open one calendar popover (start, then end). */
export function DateRangePop({ start, end, onChange }: { start: string; end: string; onChange: (start: string, end: string) => void }) {
  const [open, setOpen] = useState<'start' | 'end' | null>(null)
  const [ym, setYm] = useState({ y: 0, m: 0 })
  const [pos, setPos] = useState({ left: 8, top: 8 })
  const refs = { start: useRef<HTMLInputElement>(null), end: useRef<HTMLInputElement>(null) }
  const pop = useRef<HTMLDivElement>(null)

  const openFor = (key: 'start' | 'end') => {
    const base = (key === 'start' ? start : end) || start
    const d = base ? new Date(`${base}T00:00`) : new Date()
    setYm({ y: d.getFullYear(), m: d.getMonth() })
    const r = refs[key].current!.getBoundingClientRect()
    setPos({ left: Math.max(8, Math.min(r.left, window.innerWidth - 312)), top: r.bottom + 8 })
    setOpen(key)
  }
  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => {
      const t = e.target as HTMLElement
      if (pop.current && !pop.current.contains(t) && !t.closest('.dp-wrap')) setOpen(null)
    }
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null)
    document.addEventListener('mousedown', down)
    document.addEventListener('keydown', key)
    window.addEventListener('resize', () => setOpen(null))
    return () => {
      document.removeEventListener('mousedown', down)
      document.removeEventListener('keydown', key)
    }
  }, [open])
  useEffect(() => {
    if (open && pop.current) {
      const h = pop.current.offsetHeight
      const r = refs[open].current!.getBoundingClientRect()
      if (r.bottom + 8 + h > window.innerHeight) setPos((p) => ({ ...p, top: Math.max(8, r.top - h - 8) }))
    }
  }, [open, ym])

  const pick = (v: string) => {
    if (open === 'start') {
      const nextEnd = v && end && end < v ? '' : end
      onChange(v, nextEnd)
      setOpen(null)
      if (v && !nextEnd) setTimeout(() => openFor('end'), 120)
    } else {
      onChange(start, v)
      setOpen(null)
    }
  }
  const cur = open === 'start' ? start : end
  const now = new Date()
  const today = iso(now.getFullYear(), now.getMonth(), now.getDate())
  const first = new Date(ym.y, ym.m, 1).getDay()
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(ym.y, ym.m, 1 - first + i)
    const v = iso(d.getFullYear(), d.getMonth(), d.getDate())
    const cls = ['dp-day']
    if (d.getMonth() !== ym.m) cls.push('other')
    if (d.getDay() === 5) cls.push('we')
    if (v === today) cls.push('today')
    if (start && end && v > start && v < end) cls.push('range')
    if (v === cur) cls.push('sel')
    if (open === 'end' && start && v < start) cls.push('dis')
    return { v, d: d.getDate(), cls: cls.join(' ') }
  })
  const nav = (n: number) => setYm((s) => { const t = s.y * 12 + s.m + n; return { y: Math.floor(t / 12), m: t % 12 } })
  return (
    <>
      {([['start', 'Start date', start], ['end', 'End date', end]] as const).map(([k, label, val]) => (
        <div className="gen-field" key={k}>
          <label htmlFor={`${k}DateText`}>{label}</label>
          <div className="dp-wrap">
            <input type="text" id={`${k}DateText`} ref={refs[k]} placeholder="dd/mm/yyyy" readOnly autoComplete="off" value={show(val)} onClick={() => openFor(k)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openFor(k) } }} />
            <i className="fa-regular fa-calendar" />
          </div>
        </div>
      ))}
      {open && (
        <div className="dp-pop" ref={pop} style={{ display: 'block', left: pos.left, top: pos.top }}>
          <div className="dp-head">
            <div className="dp-nav"><button type="button" title="Previous year" onClick={() => nav(-12)}><i className="fa-solid fa-angles-left" /></button><button type="button" title="Previous month" onClick={() => nav(-1)}><i className="fa-solid fa-angle-left" /></button></div>
            <div className="dp-title"><b>{MONTHS[ym.m]}</b><span>{ym.y}</span></div>
            <div className="dp-nav"><button type="button" title="Next month" onClick={() => nav(1)}><i className="fa-solid fa-angle-right" /></button><button type="button" title="Next year" onClick={() => nav(12)}><i className="fa-solid fa-angles-right" /></button></div>
          </div>
          <div className="dp-body">
            <div className="dp-week">{['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => <span key={d}>{d}</span>)}</div>
            <div className="dp-grid">{cells.map((c) => <button type="button" key={c.v} className={c.cls} onClick={() => !c.cls.includes('dis') && pick(c.v)}>{c.d}</button>)}</div>
          </div>
          <div className="dp-foot"><button type="button" onClick={() => pick('')}>Clear</button><button type="button" onClick={() => pick(today)}>Today</button></div>
        </div>
      )}
    </>
  )
}
