import { useState, type KeyboardEvent } from 'react'
import type { SelectOption } from './SearchableSelect'

interface CodesInputProps {
  id?: string
  value: string[]
  onChange: (codes: string[]) => void
  /** Suggestions shown while typing (and on focus). */
  options?: SelectOption[]
  /** When false, only codes from `options` can be added. Default true. */
  allowUnknown?: boolean
  placeholder?: string
  invalid?: boolean
  /** Keep the typed case (default: upper-case codes). */
  keepCase?: boolean
}

/** Chip input for lists of codes (fare classes, airports, PTCs, flight numbers…). Enter or comma adds. */
export function CodesInput({ id, value, onChange, options = [], allowUnknown = true, placeholder = 'Type a code and press Enter', invalid, keepCase }: CodesInputProps) {
  const [text, setText] = useState('')
  const [focused, setFocused] = useState(false)
  const [active, setActive] = useState(0)
  const q = text.trim().toUpperCase()
  const matches = focused
    ? options.filter((o) => !value.includes(o.value) && (!q || o.value.toUpperCase().includes(q) || o.hint?.toUpperCase().includes(q))).slice(0, 8)
    : []

  const add = (code: string) => {
    const c = keepCase ? code.trim() : code.trim().toUpperCase()
    if (!c || value.includes(c)) return
    if (!allowUnknown && !options.some((o) => o.value === c)) return
    onChange([...value, c])
    setText('')
    setActive(0)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(0, Math.min(matches.length - 1, a + (e.key === 'ArrowDown' ? 1 : -1))))
    } else if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      const exact = options.find((o) => o.value.toUpperCase() === q)
      if (exact) add(exact.value)
      else if (matches[active] && (!allowUnknown || !q)) add(matches[active].value)
      else if (allowUnknown && q) add(text)
      else if (matches[active]) add(matches[active].value)
    } else if (e.key === 'Backspace' && !text && value.length) {
      onChange(value.slice(0, -1))
    } else if (e.key === 'Escape') {
      setFocused(false)
    }
  }

  return (
    <div className={`chip-input${invalid ? ' is-invalid' : ''}`}>
      {value.map((c) => (
        <span key={c} className={`code-chip${options.some((o) => o.value === c) ? ' known' : ''}`}>
          {c}
          <button type="button" aria-label={`Remove ${c}`} onClick={() => onChange(value.filter((x) => x !== c))}>
            <i className="fa-solid fa-xmark" />
          </button>
        </span>
      ))}
      <div className="chip-entry">
        <input
          id={id}
          value={text}
          placeholder={value.length ? '' : placeholder}
          onChange={(e) => {
            setText(keepCase ? e.target.value : e.target.value.toUpperCase())
            setActive(0)
          }}
          onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false)
            if (allowUnknown && q) add(text)
          }}
          autoComplete="off"
          style={keepCase ? { textTransform: 'none' } : undefined}
        />
        {matches.length > 0 && (
          <ul className="ss-list chip-suggest">
            {matches.map((m, i) => (
              <li
                key={m.value}
                className={`ss-option${i === active ? ' active' : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault()
                  add(m.value)
                }}
              >
                <strong>{m.label}</strong>
                {m.hint && <span className="ss-hint">{m.hint}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
      {value.length > 1 && (
        <button type="button" className="btn btn-link btn-sm p-0 ms-auto" onClick={() => onChange([])}>
          Clear
        </button>
      )}
    </div>
  )
}
