import { useState, type KeyboardEvent } from 'react'
import type { SelectOption } from './SearchableSelect'

interface CodeListInputProps {
  id?: string
  value: string[]
  onChange: (codes: string[]) => void
  /** Suggestions shown while typing; codes outside the list are still allowed. */
  suggestions?: SelectOption[]
  /** Marks chips whose code is in this set (e.g. "is an operating airport"). */
  known?: Set<string>
  knownTitle?: string
  maxLength?: number
  placeholder?: string
  invalid?: boolean
  /** When false, only codes from `suggestions` can be added. Default true. */
  allowUnknown?: boolean
}

/** Chip input for short uppercase codes (IATA airports, SSR codes…). Enter, comma or space adds. */
export function CodeListInput({ id, value, onChange, suggestions = [], known, knownTitle, maxLength = 3, placeholder = 'Type a code and press Enter', invalid, allowUnknown = true }: CodeListInputProps) {
  const [text, setText] = useState('')
  const [active, setActive] = useState(0)
  const q = text.trim().toUpperCase()
  const matches = q ? suggestions.filter((s) => !value.includes(s.value) && (s.value.startsWith(q) || s.hint?.toUpperCase().includes(q))).slice(0, 6) : []

  const add = (code: string) => {
    const c = code.trim().toUpperCase()
    if (c && !value.includes(c)) onChange([...value, c])
    setText('')
    setActive(0)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(0, Math.min(matches.length - 1, a + (e.key === 'ArrowDown' ? 1 : -1))))
    } else if (e.key === 'Enter' || e.key === ',' || e.key === ' ') {
      e.preventDefault()
      // Free-form lists add a complete code as typed; otherwise take the highlighted suggestion.
      if (allowUnknown && q.length === maxLength && active === 0) add(q)
      else if (matches[active]) add(matches[active].value)
    } else if (e.key === 'Backspace' && !text && value.length) {
      onChange(value.slice(0, -1))
    }
  }

  return (
    <div className={`chip-input${invalid ? ' is-invalid' : ''}`}>
      {value.map((c) => (
        <span key={c} className={`code-chip${known?.has(c) ? ' known' : ''}`} title={known?.has(c) ? knownTitle : undefined}>
          {known?.has(c) && <i className="fa-solid fa-check" />}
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
          maxLength={maxLength}
          placeholder={value.length ? '' : placeholder}
          onChange={(e) => {
            setText(e.target.value.toUpperCase())
            setActive(0)
          }}
          onKeyDown={onKeyDown}
          onBlur={() => allowUnknown && q.length === maxLength && add(q)}
          autoComplete="off"
        />
        {matches.length > 0 && (
          <ul className="ss-list chip-suggest">
            {matches.map((m, i) => (
              <li key={m.value} className={`ss-option${i === active ? ' active' : ''}`} onMouseDown={(e) => { e.preventDefault(); add(m.value) }}>
                <strong>{m.value}</strong>
                {m.hint && <span className="ss-hint">{m.hint}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
