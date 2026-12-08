import type { Weekday } from '@/api/types'
import { WEEKDAYS } from '@/utils/schedule'

interface DayPickerProps {
  value: Weekday[]
  onChange: (days: Weekday[]) => void
  /** Days that can't be toggled (e.g. not part of the schedule being split). */
  disabledDays?: Weekday[]
  invalid?: boolean
  showBulk?: boolean
  label?: string
}

/** Mo–Su toggle buttons. Values are ISO weekdays (1 = Monday). */
export function DayPicker({ value, onChange, disabledDays = [], invalid, showBulk, label = 'Operating days' }: DayPickerProps) {
  const toggle = (d: Weekday) => onChange(value.includes(d) ? value.filter((x) => x !== d) : ([...value, d].sort() as Weekday[]))
  return (
    <div className={`day-picker${invalid ? ' is-invalid' : ''}`} role="group" aria-label={label}>
      {WEEKDAYS.map((w) => (
        <button
          key={w.day}
          type="button"
          className={`day-btn${value.includes(w.day) ? ' on' : ''}`}
          aria-pressed={value.includes(w.day)}
          title={w.label}
          disabled={disabledDays.includes(w.day)}
          onClick={() => toggle(w.day)}
        >
          {w.short}
        </button>
      ))}
      {showBulk && (
        <>
          <button type="button" className="btn btn-link btn-sm p-0 ms-2" onClick={() => onChange(WEEKDAYS.map((w) => w.day).filter((d) => !disabledDays.includes(d)))}>All</button>
          <button type="button" className="btn btn-link btn-sm p-0 ms-2" onClick={() => onChange([])}>None</button>
        </>
      )}
    </div>
  )
}

/** Read-only Mo–Su strip for tables. */
export function DayStrip({ days }: { days: Weekday[] }) {
  return (
    <span className="day-strip" aria-label={WEEKDAYS.filter((w) => days.includes(w.day)).map((w) => w.label).join(', ')}>
      {WEEKDAYS.map((w) => (
        <span key={w.day} className={days.includes(w.day) ? 'on' : ''}>{w.short[0]}</span>
      ))}
    </span>
  )
}
