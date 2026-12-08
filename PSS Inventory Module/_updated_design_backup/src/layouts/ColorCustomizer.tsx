import { useEffect, useRef, useState } from 'react'

/**
 * Theme colour customizer (the prototype's shared "THEME" tab + side panel): presets and per-colour
 * pickers that rewrite the CSS variables on <html>. The choice is kept in localStorage under the same
 * keys as the prototype (colorPreferences, colorCustomizerTogglePos). The THEME tab can be dragged;
 * it docks to the left/right edge or floats where it is dropped.
 */

const PREFS_KEY = 'colorPreferences'
const POS_KEY = 'colorCustomizerTogglePos'
const DOCK_PX = 40

type PrefKey = 'sidebar' | 'headerHL' | 'hoverBorder' | 'primary' | 'primaryLight' | 'tableHeader' | 'success' | 'warning' | 'danger' | 'bgBody' | 'daySelected'
type Prefs = Record<PrefKey, string>

// name -> [swatch title, sidebar, headerHL, primary, primaryLight, hoverBorder, tableHeader]
const PRESETS: Record<string, [string, string, string, string, string, string, string]> = {
  navy: ['Navy Blue (Default)', '#00275e', '#1A3C7A', '#00275e', '#1A3C7A', '#d32f2f', '#00275e'],
  teal: ['Teal', '#0d4d4d', '#0d6e6e', '#0d6e6e', '#0d9488', '#f59e0b', '#0d4d4d'],
  slate: ['Dark Slate', '#0f172a', '#1e293b', '#1e293b', '#334155', '#3b82f6', '#0f172a'],
  emerald: ['Emerald', '#052e16', '#065f46', '#065f46', '#047857', '#f59e0b', '#052e16'],
  crimson: ['Crimson', '#450a0a', '#7f1d1d', '#7f1d1d', '#991b1b', '#f59e0b', '#450a0a'],
  purple: ['Purple', '#2e1065', '#4c1d95', '#4c1d95', '#5b21b6', '#f59e0b', '#2e1065'],
  indigo: ['Indigo', '#1e1b4b', '#312e81', '#312e81', '#3730a3', '#f59e0b', '#1e1b4b'],
  orange: ['Burnt Orange', '#431407', '#7c2d12', '#7c2d12', '#9a3412', '#3b82f6', '#431407'],
  rose: ['Rose', '#4c0519', '#9f1239', '#9f1239', '#be123c', '#f59e0b', '#4c0519'],
}

const themeOf = ([, sidebar, headerHL, primary, primaryLight, hoverBorder, tableHeader]: (typeof PRESETS)[string]): Partial<Prefs> => ({
  sidebar, headerHL, primary, primaryLight, hoverBorder, tableHeader, daySelected: primary,
})

const DEFAULTS: Prefs = { ...(themeOf(PRESETS.navy) as Prefs), daySelected: '#00275e', success: '#10b981', warning: '#f59e0b', danger: '#ef4444', bgBody: '#f4f7fa' }

// section -> [pref key, label, CSS variable]
const SECTIONS: Record<string, [PrefKey, string, string][]> = {
  Sidebar: [['sidebar', 'Sidebar Background', '--sidebar-bg'], ['headerHL', 'Header Highlight', '--header-highlight-bg'], ['hoverBorder', 'Hover Border', '--hover-border']],
  'Primary Brand': [['primary', 'Primary Color', '--primary'], ['primaryLight', 'Primary Light', '--primary-light'], ['tableHeader', 'Table Header', '--table-header']],
  'Status Colors': [['success', 'Success', '--success'], ['warning', 'Warning', '--warning'], ['danger', 'Danger', '--danger']],
  'Page & Content': [['bgBody', 'Page Background', '--bg-body'], ['daySelected', 'Day Box Selected', '--day-box-selected']],
}
const FIELDS = Object.values(SECTIONS).flat()

function applyPrefs(p: Partial<Prefs>) {
  const root = document.documentElement
  for (const [key, , cssVar] of FIELDS) if (p[key]) root.style.setProperty(cssVar, p[key]!)
  if (p.tableHeader) {
    root.style.setProperty('--table-header-end', p.primary || p.tableHeader)
    root.classList.add('cc-table-header')
  }
}

function loadPrefs(): Partial<Prefs> | null {
  try {
    const raw = localStorage.getItem(PREFS_KEY)
    return raw ? (JSON.parse(raw) as Partial<Prefs>) : null
  } catch {
    return null
  }
}

interface TogglePos { mode: 'left' | 'right' | 'floating'; top: number; left?: number }

const clamp = (v: number, max: number) => Math.max(0, Math.min(Number.isFinite(v) ? v : 0, Math.max(0, max)))
const modeFor = (left: number, width: number): TogglePos['mode'] => (left <= DOCK_PX ? 'left' : window.innerWidth - (left + width) <= DOCK_PX ? 'right' : 'floating')

function validPos(p: unknown): p is TogglePos {
  const q = p as TogglePos | null
  return !!q && ['left', 'right', 'floating'].includes(q.mode) && Number.isFinite(q.top) && (q.mode !== 'floating' || Number.isFinite(q.left))
}

export function ColorCustomizer() {
  const [open, setOpen] = useState(false)
  const [prefs, setPrefs] = useState<Prefs>(() => ({ ...DEFAULTS, ...(loadPrefs() ?? {}) }))
  const [activePreset, setActivePreset] = useState<string | null>(() => (loadPrefs() ? null : 'navy'))
  const [mode, setMode] = useState<TogglePos['mode']>('right')
  const btnRef = useRef<HTMLButtonElement>(null)
  const drag = useRef({ active: false, moved: false, startX: 0, startY: 0, startLeft: 0, startTop: 0 })

  // Apply the saved colours on load.
  useEffect(() => {
    const saved = loadPrefs()
    if (saved) applyPrefs(saved)
  }, [])

  // Restore the THEME tab position.
  useEffect(() => {
    const btn = btnRef.current
    if (!btn) return
    try {
      const raw = localStorage.getItem(POS_KEY)
      if (!raw) return
      const pos: unknown = JSON.parse(raw)
      if (validPos(pos)) place(btn, pos, setMode)
      else localStorage.removeItem(POS_KEY)
    } catch {
      /* storage unavailable */
    }
  }, [])

  // Keep the tab on screen when the window shrinks.
  useEffect(() => {
    const onResize = () => {
      const btn = btnRef.current
      if (!btn || !btn.style.top) return
      const r = btn.getBoundingClientRect()
      place(btn, { mode: modeFor(r.left, r.width), top: r.top, left: r.left }, setMode)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const setPref = (key: PrefKey, value: string) => {
    const next = { ...prefs, [key]: value }
    setPrefs(next)
    setActivePreset(null)
    applyPrefs(next)
  }

  const choosePreset = (name: string) => {
    const theme = { ...prefs, ...themeOf(PRESETS[name]) } as Prefs
    setPrefs(theme)
    setActivePreset(name)
    applyPrefs(theme)
  }

  const save = () => {
    applyPrefs(prefs)
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
    } catch {
      /* ignore */
    }
    setOpen(false)
  }

  const reset = () => {
    try {
      localStorage.removeItem(PREFS_KEY)
    } catch {
      /* ignore */
    }
    setPrefs(DEFAULTS)
    setActivePreset('navy')
    applyPrefs(DEFAULTS)
  }

  const onMouseDown = (e: React.MouseEvent<HTMLButtonElement>) => {
    const btn = btnRef.current
    if (!btn) return
    const r = btn.getBoundingClientRect()
    drag.current = { active: true, moved: false, startX: e.clientX, startY: e.clientY, startLeft: r.left, startTop: r.top }
    Object.assign(btn.style, { left: `${r.left}px`, right: 'auto', top: `${r.top}px`, transform: 'none', transition: 'none', cursor: 'grabbing' })
    document.body.style.userSelect = 'none'
    e.preventDefault()

    const onMove = (ev: MouseEvent) => {
      const d = drag.current
      if (!d.active) return
      const dx = ev.clientX - d.startX
      const dy = ev.clientY - d.startY
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) d.moved = true
      const left = clamp(d.startLeft + dx, window.innerWidth - btn.offsetWidth)
      btn.style.left = `${left}px`
      btn.style.top = `${clamp(d.startTop + dy, window.innerHeight - btn.offsetHeight)}px`
      setMode(modeFor(left, btn.offsetWidth)) // live preview of where it will snap
    }
    const onUp = () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
      const d = drag.current
      if (!d.active) return
      d.active = false
      btn.style.transition = ''
      btn.style.cursor = 'grab'
      document.body.style.userSelect = ''
      if (d.moved) {
        const rr = btn.getBoundingClientRect()
        const pos: TogglePos = { mode: modeFor(rr.left, rr.width), top: rr.top, left: rr.left }
        place(btn, pos, setMode)
        try {
          localStorage.setItem(POS_KEY, JSON.stringify(pos))
        } catch {
          /* ignore */
        }
      }
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }

  const onClick = () => {
    if (drag.current.moved) {
      drag.current.moved = false
      return
    }
    setOpen((o) => !o)
  }

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        id="customizerToggleBtn"
        className={`color-customizer-toggle${mode === 'left' ? ' docked-left' : ''}${mode === 'floating' ? ' floating' : ''}`}
        title="Customize Theme"
        onMouseDown={onMouseDown}
        onClick={onClick}
      >
        <i className="fa-solid fa-palette" />
        THEME
      </button>

      <div className={`color-customizer-panel${open ? ' open' : ''}`} id="customizerPanel" aria-hidden={!open}>
        <div className="customizer-header">
          <h6><i className="fa-solid fa-palette" /> Color Customizer</h6>
          <button type="button" className="customizer-close" onClick={() => setOpen(false)} aria-label="Close"><i className="fa-solid fa-xmark" /></button>
        </div>
        <div className="customizer-body">
          <div className="customizer-section">
            <div className="customizer-section-title">Theme Presets</div>
            <div className="preset-swatches">
              {Object.entries(PRESETS).map(([key, p]) => (
                <div key={key} className={`preset-swatch${activePreset === key ? ' active' : ''}`} style={{ background: p[1] }} title={p[0]} onClick={() => choosePreset(key)} />
              ))}
            </div>
          </div>
          {Object.entries(SECTIONS).map(([title, rows]) => (
            <div className="customizer-section" key={title}>
              <div className="customizer-section-title">{title}</div>
              {rows.map(([key, label]) => (
                <div className="color-row" key={key}>
                  <label htmlFor={`cc-${key}`}>{label}</label>
                  <input type="color" id={`cc-${key}`} value={prefs[key]} onChange={(e) => setPref(key, e.target.value)} />
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="customizer-footer">
          <button type="button" className="customizer-btn reset" onClick={reset}><i className="fa-solid fa-rotate-left" /> Reset</button>
          <button type="button" className="customizer-btn apply" onClick={save}><i className="fa-solid fa-check" /> Apply &amp; Save</button>
        </div>
      </div>
    </>
  )
}

function place(btn: HTMLButtonElement, pos: TogglePos, setMode: (m: TogglePos['mode']) => void) {
  setMode(pos.mode)
  btn.style.transform = 'none'
  btn.style.top = `${clamp(pos.top, window.innerHeight - btn.offsetHeight)}px`
  btn.style.left = pos.mode === 'left' ? '0px' : pos.mode === 'right' ? 'auto' : `${clamp(pos.left ?? 0, window.innerWidth - btn.offsetWidth)}px`
  btn.style.right = pos.mode === 'right' ? '0px' : 'auto'
}
