import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { MONTHS, fmtPicked, pad2 } from './constants'

interface Props {
  /** "YYYY-MM-DDTHH:mm" (GMT) or "". */
  value: string
  onChange: (value: string) => void
  /** Reports a validation message (e.g. "Please pick a date"). */
  onError: (message: string) => void
}

const todayGmt = () => new Date().toISOString().slice(0, 10)

/** The prototype's custom GMT date & time picker: calendar, 5-minute time selects, presets and Apply/Clear. */
export function GmtDateTimePicker({ value, onChange, onError }: Props) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState({ y: 0, m: 0 })
  const [date, setDate] = useState<string | null>(null)
  const [time, setTime] = useState({ h: 0, mi: 0 })
  const trigger = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ left: 0, top: 0, width: 304 })

  const openPicker = () => {
    const base = value ? new Date(`${value}:00Z`) : new Date()
    setView({ y: base.getUTCFullYear(), m: base.getUTCMonth() })
    setDate(value ? value.split('T')[0] : null)
    setTime({ h: value ? base.getUTCHours() : 0, mi: value ? base.getUTCMinutes() : 0 })
    setOpen(true)
  }

  useLayoutEffect(() => {
    if (!open || !trigger.current) return
    const w = Math.min(304, window.innerWidth - 16)
    const r = trigger.current.getBoundingClientRect()
    const h = pop.current?.offsetHeight || 420
    const left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8)
    let top = r.bottom + 6
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 6)
    setPos({ left, top, width: w })
  }, [open, view, date, time])

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node
      if (!pop.current?.contains(t) && !trigger.current?.contains(t)) setOpen(false)
    }
    const close = () => setOpen(false)
    document.addEventListener('click', onDoc)
    window.addEventListener('resize', close)
    document.addEventListener('scroll', close, true)
    return () => {
      document.removeEventListener('click', onDoc)
      window.removeEventListener('resize', close)
      document.removeEventListener('scroll', close, true)
    }
  }, [open])

  const setFromDate = (d: Date) => {
    const m = d.getUTCMinutes()
    const rounded = Math.ceil(m / 5) * 5
    const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours() + (rounded >= 60 ? 1 : 0), rounded % 60))
    setDate(x.toISOString().slice(0, 10))
    setTime({ h: x.getUTCHours(), mi: x.getUTCMinutes() })
    setView({ y: x.getUTCFullYear(), m: x.getUTCMonth() })
  }

  const first = new Date(Date.UTC(view.y, view.m, 1)).getUTCDay()
  const dim = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate()
  const prevDim = new Date(Date.UTC(view.y, view.m, 0)).getUTCDate()
  const today = todayGmt()
  const cells = Array.from({ length: 42 }, (_, i) => {
    let day = i - first + 1
    let y = view.y
    let m = view.m
    let out = false
    if (day < 1) {
      out = true
      day = prevDim + day
      m--
      if (m < 0) {
        m = 11
        y--
      }
    } else if (day > dim) {
      out = true
      day -= dim
      m++
      if (m > 11) {
        m = 0
        y++
      }
    }
    return { day, iso: `${y}-${pad2(m + 1)}-${pad2(day)}`, out }
  })
  const summary = date ? fmtPicked(`${date}T${pad2(time.h)}:${pad2(time.mi)}`) : 'No date selected'

  return (
    <div className="dtp">
      <button type="button" ref={trigger} className={`form-input dtp-trigger${value ? '' : ' placeholder'}`} onClick={() => (open ? setOpen(false) : openPicker())}>
        <i className="fas fa-calendar-days" />
        <span>{value ? fmtPicked(value) : 'Select date & time'}</span>
      </button>
      <div ref={pop} className={`dtp-pop${open ? ' open' : ''}`} style={{ left: pos.left, top: pos.top, width: pos.width }} onClick={(e) => e.stopPropagation()}>
        {open && (
          <>
            <div className="dtp-head">
              <button type="button" className="dtp-nav" aria-label="Previous month" onClick={() => setView((v) => (v.m === 0 ? { y: v.y - 1, m: 11 } : { y: v.y, m: v.m - 1 }))}>
                <i className="fas fa-chevron-left" />
              </button>
              <div className="dtp-month">{MONTHS[view.m]} {view.y}</div>
              <button type="button" className="dtp-nav" aria-label="Next month" onClick={() => setView((v) => (v.m === 11 ? { y: v.y + 1, m: 0 } : { y: v.y, m: v.m + 1 }))}>
                <i className="fas fa-chevron-right" />
              </button>
            </div>
            <div className="dtp-grid dtp-wd">{['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => <span key={d}>{d}</span>)}</div>
            <div className="dtp-grid">
              {cells.map((c, i) => (
                <button
                  type="button"
                  key={i}
                  className={['dtp-day', c.out ? 'out' : '', c.iso === today ? 'today' : '', c.iso === date ? 'sel' : ''].join(' ').trim()}
                  disabled={c.iso < today}
                  onClick={() => {
                    setDate(c.iso)
                    const [y, m] = c.iso.split('-')
                    setView({ y: +y, m: +m - 1 })
                  }}
                >
                  {c.day}
                </button>
              ))}
            </div>
            <div className="dtp-time">
              <i className="fas fa-clock" />
              <span>Time (GMT)</span>
              <select value={time.h} onChange={(e) => setTime((t) => ({ ...t, h: +e.target.value }))}>
                {Array.from({ length: 24 }, (_, i) => <option key={i} value={i}>{pad2(i)}</option>)}
              </select>
              <b>:</b>
              <select value={time.mi} onChange={(e) => setTime((t) => ({ ...t, mi: +e.target.value }))}>
                {Array.from({ length: 12 }, (_, i) => <option key={i} value={i * 5}>{pad2(i * 5)}</option>)}
              </select>
            </div>
            <div className="dtp-presets">
              <button type="button" onClick={() => setFromDate(new Date(Date.now() + 3600000))}>In 1 hour</button>
              <button
                type="button"
                onClick={() => {
                  const n = new Date()
                  setFromDate(new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1)))
                }}
              >
                Tomorrow 00:00
              </button>
              <button
                type="button"
                onClick={() => {
                  const n = new Date()
                  setFromDate(new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + ((8 - n.getUTCDay()) % 7 || 7))))
                }}
              >
                Next Monday
              </button>
            </div>
            <div className="dtp-foot">
              <button
                type="button"
                onClick={() => {
                  onChange('')
                  setOpen(false)
                }}
              >
                Clear
              </button>
              <span className="dtp-sum">{summary}</span>
              <button
                type="button"
                className="primary"
                onClick={() => {
                  if (!date) return onError('Please pick a date')
                  onChange(`${date}T${pad2(time.h)}:${pad2(time.mi)}`)
                  setOpen(false)
                }}
              >
                Apply
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
