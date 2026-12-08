import type { ReactNode } from 'react'

/** Label + control + inline error/hint, in the Inventory `.field` style. */
export function Field({ label, error, hint, children, required, className = '', htmlFor }: { label: ReactNode; error?: string; hint?: ReactNode; children: ReactNode; required?: boolean; className?: string; htmlFor?: string }) {
  return (
    <div className={`field ${className}`}>
      <label htmlFor={htmlFor}>
        {label}
        {required && <span className="text-danger"> *</span>}
      </label>
      {children}
      {error ? <div className="field-error">{error}</div> : hint ? <div className="field-hint">{hint}</div> : null}
    </div>
  )
}

export function TextInput({ value, onChange, invalid, upper, ...rest }: { value: string | null | undefined; onChange: (v: string) => void; invalid?: boolean; upper?: boolean } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return <input className={`input-app${invalid ? ' is-invalid' : ''}`} value={value ?? ''} onChange={(e) => onChange(upper ? e.target.value.toUpperCase() : e.target.value)} {...rest} />
}

/** Number input that yields null when empty. */
export function NumberInput({ value, onChange, invalid, ...rest }: { value: number | null | undefined; onChange: (v: number | null) => void; invalid?: boolean } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return (
    <input
      type="number"
      className={`input-app${invalid ? ' is-invalid' : ''}`}
      value={value === null || value === undefined || Number.isNaN(value) ? '' : value}
      onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
      {...rest}
    />
  )
}

export function DateInput({ value, onChange, invalid, ...rest }: { value: string | null | undefined; onChange: (v: string | null) => void; invalid?: boolean } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return <input type="date" className={`input-app${invalid ? ' is-invalid' : ''}`} value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} {...rest} />
}

export function Select<T extends string>({ value, onChange, options, invalid, placeholder, ...rest }: { value: T | '' | null | undefined; onChange: (v: T) => void; options: readonly (T | { value: T; label: string })[]; invalid?: boolean; placeholder?: string } & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'value' | 'onChange'>) {
  return (
    <select className={`input-app${invalid ? ' is-invalid' : ''}`} value={value ?? ''} onChange={(e) => onChange(e.target.value as T)} {...rest}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.value
        const l = typeof o === 'string' ? o : o.label
        return (
          <option key={v} value={v}>
            {l}
          </option>
        )
      })}
    </select>
  )
}

export function Check({ checked, onChange, label, hint, disabled, id }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; hint?: ReactNode; disabled?: boolean; id?: string }) {
  return (
    <label className="check-row" htmlFor={id}>
      <input id={id} type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
    </label>
  )
}

/** Checkbox group over a fixed option list (channels, pax types…). */
export function CheckGroup({ value, onChange, options }: { value: string[]; onChange: (v: string[]) => void; options: readonly (string | { value: string; label: string })[] }) {
  return (
    <div className="check-group">
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.value
        const l = typeof o === 'string' ? o : o.label
        return (
          <label key={v} className="check-pill">
            <input type="checkbox" checked={value.includes(v)} onChange={(e) => onChange(e.target.checked ? [...value, v] : value.filter((x) => x !== v))} />
            {l}
          </label>
        )
      })}
    </div>
  )
}

/** Lists every server/field error that the form didn't show inline (or all, when `all`). */
export function ErrorSummary({ errors, message, shown = [] }: { errors: Record<string, string>; message?: string | null; shown?: string[] }) {
  const rest = Object.entries(errors).filter(([k, v]) => v && !shown.includes(k))
  if (!rest.length && !message) return null
  return (
    <div className="alert alert-danger py-2 px-3 small" role="alert">
      {message && <div className="fw-semibold">{message}</div>}
      {rest.length > 0 && (
        <ul className="mb-0 ps-3">
          {rest.map(([k, v]) => (
            <li key={k}>
              <code>{k}</code>: {v}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function Warnings({ warnings }: { warnings?: string[] | null }) {
  if (!warnings?.length) return null
  return (
    <div className="alert alert-warning py-2 px-3 small">
      <i className="fa-solid fa-triangle-exclamation me-2" />
      {warnings.join(' · ')}
    </div>
  )
}

