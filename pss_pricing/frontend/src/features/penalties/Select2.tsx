import { useEffect, useMemo, useRef, useState } from 'react'
import './select2.css'

export interface Select2Option {
  value: string
  label: string
}

interface BaseProps {
  id: string
  options: Select2Option[]
  placeholder?: string
}
interface SingleProps extends BaseProps {
  multiple?: false
  value: string
  onChange: (v: string) => void
  /** Like select2's minimumResultsForSearch: the dropdown search box shows from this many options on. */
  minimumResultsForSearch?: number
}
interface MultiProps extends BaseProps {
  multiple: true
  value: string[]
  onChange: (v: string[]) => void
  allowClear?: boolean
}

/**
 * The markup select2 4.1.0-rc.0 generates for `$(select).select2(...)` (PenaltySetup.html), rendered by React: the same
 * classes, so select2's stylesheet (select2.css) and the page's overrides style it exactly as in the prototype.
 * The dropdown is rendered inside the container (select2 appends it to <body>) so the page-scoped CSS applies.
 */
export function Select2(props: SingleProps | MultiProps) {
  const { id, options, placeholder } = props
  const [open, setOpen] = useState(false)
  const [focus, setFocus] = useState(false)
  const [term, setTerm] = useState('')
  const [hi, setHi] = useState(0)
  const root = useRef<HTMLSpanElement>(null)
  const search = useRef<HTMLInputElement & HTMLTextAreaElement>(null)

  const selected = props.multiple ? props.value : props.value ? [props.value] : []
  const shown = useMemo(() => {
    const t = term.trim().toLowerCase()
    return t ? options.filter((o) => o.label.toLowerCase().includes(t)) : options
  }, [options, term])

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) {
        setOpen(false)
        setFocus(false)
        setTerm('')
      }
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const openDropdown = () => {
    setOpen(true)
    setFocus(true)
    setHi(Math.max(0, options.findIndex((o) => selected.includes(o.value))))
    setTimeout(() => search.current?.focus(), 0)
  }

  const choose = (v: string) => {
    if (props.multiple) {
      props.onChange(props.value.includes(v) ? props.value.filter((x) => x !== v) : [...props.value, v])
      setTerm('')
      search.current?.focus()
    } else {
      props.onChange(v)
      setOpen(false)
      setTerm('')
    }
  }

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!open) openDropdown()
      else setHi((h) => Math.min(h + 1, shown.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHi((h) => Math.max(h - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (open && shown[hi]) choose(shown[hi].value)
      else openDropdown()
    } else if (e.key === 'Escape') {
      setOpen(false)
    } else if (e.key === 'Backspace' && props.multiple && !term && props.value.length) {
      props.onChange(props.value.slice(0, -1))
    }
  }

  const labelOf = (v: string) => options.find((o) => o.value === v)?.label ?? v
  const cls = `select2 select2-container select2-container--default${open ? ' select2-container--open select2-container--below' : ''}${focus ? ' select2-container--focus' : ''}`
  const showSearch = !props.multiple && options.length >= (props.minimumResultsForSearch ?? 0)

  return (
    <span className={cls} dir="ltr" style={{ width: '100%' }} ref={root} id={`${id}_select2`}>
      <span className="selection">
        {props.multiple ? (
          <span
            className="select2-selection select2-selection--multiple"
            role="combobox"
            aria-haspopup="true"
            aria-expanded={open}
            tabIndex={-1}
            onMouseDown={(e) => {
              if ((e.target as HTMLElement).closest('button')) return
              e.preventDefault()
              if (open) setOpen(false)
              else openDropdown()
            }}
          >
            <ul className="select2-selection__rendered" id={`select2-${id}-container`}>
              {props.value.map((v) => (
                <li key={v} className="select2-selection__choice" title={labelOf(v)}>
                  <button
                    type="button"
                    className="select2-selection__choice__remove"
                    tabIndex={-1}
                    title="Remove item"
                    aria-label="Remove item"
                    onClick={() => props.onChange(props.value.filter((x) => x !== v))}
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                  <span className="select2-selection__choice__display">{labelOf(v)}</span>
                </li>
              ))}
            </ul>
            {props.allowClear && props.value.length > 0 && (
              <button type="button" className="select2-selection__clear" tabIndex={-1} title="Remove all items" onClick={() => props.onChange([])}>
                <span aria-hidden="true">×</span>
              </button>
            )}
            <span className="select2-search select2-search--inline">
              <textarea
                ref={search}
                className="select2-search__field"
                tabIndex={0}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                role="searchbox"
                placeholder={props.value.length ? '' : placeholder}
                style={{ width: props.value.length ? `${Math.max(1, term.length + 1) * 0.75}em` : '100%' }}
                value={term}
                onChange={(e) => {
                  setTerm(e.target.value)
                  setHi(0)
                  if (!open) openDropdown()
                }}
                onFocus={() => setFocus(true)}
                onBlur={() => !open && setFocus(false)}
                onKeyDown={onKey}
              />
            </span>
          </span>
        ) : (
          <span
            className="select2-selection select2-selection--single"
            role="combobox"
            aria-haspopup="true"
            aria-expanded={open}
            tabIndex={0}
            onMouseDown={(e) => {
              e.preventDefault()
              if (open) setOpen(false)
              else openDropdown()
            }}
            onKeyDown={onKey}
            onFocus={() => setFocus(true)}
            onBlur={() => !open && setFocus(false)}
          >
            <span className="select2-selection__rendered" id={`select2-${id}-container`} role="textbox" aria-readonly="true" title={selected[0] ? labelOf(selected[0]) : undefined}>
              {selected[0] ? labelOf(selected[0]) : <span className="select2-selection__placeholder">{placeholder}</span>}
            </span>
            <span className="select2-selection__arrow" role="presentation">
              <b role="presentation" />
            </span>
          </span>
        )}
      </span>
      <span className="dropdown-wrapper" aria-hidden="true" />
      {open && (
        <span className="select2-dropdown select2-dropdown--below" dir="ltr" style={{ width: '100%', position: 'absolute', top: '100%' }}>
          {showSearch && (
            <span className="select2-search select2-search--dropdown">
              <input
                ref={search}
                className="select2-search__field"
                type="search"
                tabIndex={0}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                role="searchbox"
                value={term}
                onChange={(e) => {
                  setTerm(e.target.value)
                  setHi(0)
                }}
                onKeyDown={onKey}
              />
            </span>
          )}
          <span className="select2-results">
            <ul className="select2-results__options" role="listbox" id={`select2-${id}-results`} aria-multiselectable={props.multiple || undefined}>
              {shown.length === 0 && <li className="select2-results__option select2-results__message">No results found</li>}
              {shown.map((o, n) => {
                const sel = selected.includes(o.value)
                return (
                  <li
                    key={o.value}
                    className={`select2-results__option select2-results__option--selectable${sel ? ' select2-results__option--selected' : ''}${n === hi ? ' select2-results__option--highlighted' : ''}`}
                    role="option"
                    aria-selected={sel}
                    onMouseEnter={() => setHi(n)}
                    onMouseDown={(e) => {
                      e.preventDefault()
                      choose(o.value)
                    }}
                  >
                    {o.label}
                  </li>
                )
              })}
            </ul>
          </span>
        </span>
      )}
    </span>
  )
}
