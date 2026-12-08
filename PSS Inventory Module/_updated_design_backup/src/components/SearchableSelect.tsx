import { useEffect, useId, useMemo, useRef, useState } from 'react'

export interface SelectOption {
  value: string
  label: string
  /** Secondary text shown muted after the label. */
  hint?: string
  disabled?: boolean
}

interface SearchableSelectProps {
  id?: string
  options: SelectOption[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  invalid?: boolean
  disabled?: boolean
  /** Cap on rendered matches, keeps long catalogues fast. */
  maxResults?: number
}

/** Combobox with type-to-filter, keyboard navigation and ARIA listbox semantics. */
export function SearchableSelect({ id, options, value, onChange, placeholder = 'Select…', invalid, disabled, maxResults = 100 }: SearchableSelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const wrapRef = useRef<HTMLDivElement>(null)
  const listId = useId()
  const selected = options.find((o) => o.value === value)

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = q ? options.filter((o) => `${o.label} ${o.hint ?? ''}`.toLowerCase().includes(q)) : options
    return list.slice(0, maxResults)
  }, [options, query, maxResults])

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  const choose = (o: SelectOption) => {
    if (o.disabled) return
    onChange(o.value)
    setOpen(false)
    setQuery('')
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((a) => Math.min(a + 1, matches.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (open && matches[active]) choose(matches[active])
      else setOpen(true)
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div className={`ss-wrap${open ? ' open' : ''}`} ref={wrapRef}>
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        className={`input-app ss-input${invalid ? ' is-invalid' : ''}`}
        placeholder={selected ? `${selected.label}${selected.hint ? ` — ${selected.hint}` : ''}` : placeholder}
        value={open ? query : selected ? `${selected.label}${selected.hint ? ` — ${selected.hint}` : ''}` : ''}
        onChange={(e) => {
          setQuery(e.target.value)
          setActive(0)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        disabled={disabled}
        autoComplete="off"
      />
      <i className="fa-solid fa-chevron-down ss-caret" aria-hidden />
      {open && (
        <ul className="ss-list" id={listId} role="listbox">
          {matches.length === 0 && <li className="ss-empty">No matches</li>}
          {matches.map((o, i) => (
            <li
              key={o.value}
              role="option"
              aria-selected={o.value === value}
              aria-disabled={o.disabled}
              className={`ss-option${i === active ? ' active' : ''}${o.value === value ? ' selected' : ''}${o.disabled ? ' disabled' : ''}`}
              onMouseDown={(e) => {
                e.preventDefault()
                choose(o)
              }}
              onMouseEnter={() => setActive(i)}
            >
              <strong>{o.label}</strong>
              {o.hint && <span className="ss-hint">{o.hint}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
