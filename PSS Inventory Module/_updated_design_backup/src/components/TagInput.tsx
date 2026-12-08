import { useState, type KeyboardEvent } from 'react'

interface TagInputProps {
  id?: string
  value: string[]
  onChange: (tags: string[]) => void
  /** Offered while typing; any other text can still be added. */
  suggestions?: string[]
  max?: number
  maxLength?: number
  placeholder?: string
  invalid?: boolean
}

/** Chip input for free-text keywords (case kept). Enter or comma adds; duplicates are ignored case-insensitively. */
export function TagInput({ id, value, onChange, suggestions = [], max = Infinity, maxLength = 24, placeholder = 'Type a tag and press Enter', invalid }: TagInputProps) {
  const [text, setText] = useState('')
  // -1 = nothing highlighted: Enter adds the text as typed.
  const [active, setActive] = useState(-1)
  const has = (t: string) => value.some((v) => v.toLowerCase() === t.toLowerCase())
  const q = text.trim().toLowerCase()
  const matches = q ? suggestions.filter((s) => !has(s) && s.toLowerCase().includes(q)).slice(0, 6) : []
  const full = value.length >= max

  const add = (tag: string) => {
    const t = tag.trim()
    if (t && !has(t) && !full) onChange([...value, t])
    setText('')
    setActive(-1)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(-1, Math.min(matches.length - 1, a + (e.key === 'ArrowDown' ? 1 : -1))))
    } else if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      // A highlighted suggestion, else an exact suggestion match (for its casing), else the text as typed.
      add(matches[active] ?? matches.find((m) => m.toLowerCase() === q) ?? text)
    } else if (e.key === 'Backspace' && !text && value.length) {
      onChange(value.slice(0, -1))
    }
  }

  return (
    <div className={`chip-input${invalid ? ' is-invalid' : ''}`}>
      {value.map((t) => (
        <span key={t} className="code-chip tag-chip">
          {t}
          <button type="button" aria-label={`Remove ${t}`} onClick={() => onChange(value.filter((x) => x !== t))}>
            <i className="fa-solid fa-xmark" />
          </button>
        </span>
      ))}
      <div className="chip-entry">
        <input
          id={id}
          value={text}
          maxLength={maxLength}
          disabled={full}
          placeholder={full ? `Limit of ${max} reached` : value.length ? '' : placeholder}
          onChange={(e) => {
            setText(e.target.value.replace(',', ''))
            setActive(-1)
          }}
          onKeyDown={onKeyDown}
          onBlur={() => text.trim() && add(text)}
          autoComplete="off"
        />
        {matches.length > 0 && (
          <ul className="ss-list chip-suggest">
            {matches.map((m, i) => (
              <li key={m} className={`ss-option${i === active ? ' active' : ''}`} onMouseDown={(e) => { e.preventDefault(); add(m) }}>
                {m}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
