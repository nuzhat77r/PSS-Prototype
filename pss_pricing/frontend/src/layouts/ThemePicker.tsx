import { useEffect, useRef, useState } from 'react'

/**
 * The prototype's "🎨 Choose Theme" panel (same themes, storage keys and colour maths), plus "Ocean Blue", the
 * Sales module's default theme, which is the default here (src/design/sales-theme.css).
 */
const THEMES = [
  { id: 'sales', label: 'Ocean Blue', swatch: 'linear-gradient(135deg,#051c33,#0369a1 55%,#06b6d4)' },
  { id: 'default', label: 'Navy', swatch: 'linear-gradient(135deg,#1a5276,#0d3c5a)' },
  { id: 'indigo', label: 'Indigo', swatch: 'linear-gradient(135deg,#1e1b4b,#6366f1)' },
  { id: 'ocean', label: 'Ocean', swatch: 'linear-gradient(135deg,#0c4a6e,#0ea5e9)' },
  { id: 'sky', label: 'Sky', swatch: 'linear-gradient(135deg,#075985,#38bdf8)' },
  { id: 'emerald', label: 'Emerald', swatch: 'linear-gradient(135deg,#064e3b,#10b981)' },
  { id: 'forest', label: 'Forest', swatch: 'linear-gradient(135deg,#022c22,#34d399)' },
  { id: 'mono', label: 'Mono', swatch: 'linear-gradient(135deg,#111827,#6b7280)' },
  { id: 'midnight', label: 'Burgundy', swatch: 'linear-gradient(135deg,#500724,#db2777)' },
  { id: 'amethyst', label: 'Amethyst', swatch: 'linear-gradient(135deg,#5b21b6,#a78bfa)' },
  { id: 'sunrise', label: 'Sunrise', swatch: 'linear-gradient(135deg,#92400e,#eab308)' },
]
const KEY = 'pss_theme_v3'
/** Default: the Sales module's default theme (Ocean Blue), so Pricing looks like Sales out of the box. */
const DEFAULT_THEME = 'sales'

function store(key: string, value?: string): string | null {
  try {
    if (value === undefined) return localStorage.getItem(key)
    localStorage.setItem(key, value)
  } catch {
    /* storage unavailable: the theme still applies for this page view */
  }
  return null
}

function h2r(hex: string): number[] {
  let h = hex.replace('#', '')
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]
  const n = parseInt(h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const toHex = (c: number[]) => '#' + c.map((x) => x.toString(16).padStart(2, '0')).join('')
const darken = (hex: string, a: number) => toHex(h2r(hex).map((c) => Math.max(0, Math.round(c * (1 - a)))))
const lighten = (hex: string, m: number) => toHex(h2r(hex).map((c) => Math.min(255, Math.round(c + (255 - c) * m))))

function setVars(vars: Record<string, string>) {
  const r = document.documentElement
  for (const [k, v] of Object.entries(vars)) r.style.setProperty(k, v)
}

function applyNavVars(p: string, a: string) {
  setVars({
    '--pss-custom-main': p,
    '--pss-custom-dark': darken(p, 0.35),
    '--pss-custom-mid': darken(p, 0.18),
    '--pss-custom-light': lighten(p, 0.88),
    '--pss-custom-rgb': h2r(p).join(', '),
    '--pss-custom-accent': a,
    '--pss-custom-accent-dark': darken(a, 0.2),
  })
  store('pss_custom_nav_p', p)
  store('pss_custom_nav_a', a)
}

function applyBodyVars(p: string, a: string, bg: string) {
  setVars({
    '--pss-custom-body-primary': p,
    '--pss-custom-body-lt': lighten(p, 0.85),
    '--pss-custom-body-bg': bg,
    '--pss-custom-body-rgb': h2r(p).join(', '),
    '--pss-custom-body-accent': a,
    '--pss-custom-body-accent-lt': lighten(a, 0.82),
    '--pss-body-bg': bg,
  })
  store('pss_custom_body_p', p)
  store('pss_custom_body_a', a)
  store('pss_custom_body_bg', bg)
}

/** Applies the saved theme before first paint (called once from main.tsx, like the prototype's inline script). */
export function restoreTheme() {
  const t = store(KEY) || DEFAULT_THEME
  document.documentElement.setAttribute('data-theme', t)
  if (t === 'custom') {
    applyNavVars(store('pss_custom_nav_p') || '#1a5276', store('pss_custom_nav_a') || '#FF9800')
    applyBodyVars(store('pss_custom_body_p') || '#2980b9', store('pss_custom_body_a') || '#e67e22', store('pss_custom_body_bg') || '#f0f7ff')
  }
}

function ColorRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const hex = draft ?? value.toUpperCase()
  return (
    <div className="pss-picker-row">
      <label>{label}</label>
      <input type="color" className="pss-color-input" value={value} onChange={(e) => onChange(e.target.value)} />
      <input
        type="text"
        className="pss-color-hex"
        maxLength={7}
        placeholder={value.toUpperCase()}
        value={hex}
        onChange={(e) => {
          const v = e.target.value.trim()
          if (/^#?[0-9a-fA-F]{6}$/.test(v)) {
            setDraft(null)
            onChange(v.startsWith('#') ? v : '#' + v)
          } else setDraft(e.target.value)
        }}
      />
    </div>
  )
}

export function ThemePicker() {
  const [theme, setTheme] = useState(() => store(KEY) || DEFAULT_THEME)
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'nav' | 'body'>('nav')
  const [navP, setNavP] = useState(() => store('pss_custom_nav_p') || '#1a5276')
  const [navA, setNavA] = useState(() => store('pss_custom_nav_a') || '#FF9800')
  const [bodyP, setBodyP] = useState(() => store('pss_custom_body_p') || '#2980b9')
  const [bodyA, setBodyA] = useState(() => store('pss_custom_body_a') || '#e67e22')
  const [bodyBg, setBodyBg] = useState(() => store('pss_custom_body_bg') || '#f0f7ff')
  const wrap = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [])

  const applyTheme = (id: string, keepOpen = false) => {
    document.documentElement.setAttribute('data-theme', id)
    store(KEY, id)
    setTheme(id)
    if (!keepOpen) setOpen(false)
  }

  const applyNav = () => {
    let bp = bodyP
    let bbg = bodyBg
    if (!store('pss_custom_body_p')) {
      bp = lighten(navP, 0.35)
      bbg = lighten(navP, 0.92)
      setBodyP(bp)
      setBodyBg(bbg)
    }
    applyNavVars(navP, navA)
    applyBodyVars(bp, bodyA, bbg)
    applyTheme('custom')
  }

  const applyBody = () => {
    applyBodyVars(bodyP, bodyA, bodyBg)
    applyNavVars(navP, navA)
    applyTheme('custom')
  }

  const current = THEMES.find((t) => t.id === theme)
  return (
    <div id="pss-theme-wrap" ref={wrap}>
      <button
        id="pss-theme-btn"
        title="Change Theme"
        style={{ background: (current ?? THEMES[0]).swatch }}
        onClick={(e) => {
          e.stopPropagation()
          setOpen((o) => !o)
        }}
      >
        🎨
      </button>
      <div id="pss-theme-panel" className={open ? 'open' : ''}>
        <div id="pss-theme-panel-title">Choose Theme</div>
        <button id="pss-theme-close-btn" onClick={() => setOpen(false)}>
          ✕
        </button>
        <div className="pss-theme-grid" id="pss-swatch-grid">
          {THEMES.map((t) => (
            <button key={t.id} className={`pss-swatch-btn${t.id === theme ? ' active' : ''}`} data-tid={t.id} title={t.label} onClick={() => applyTheme(t.id)}>
              <div
                className="pss-swatch-dot"
                style={{ background: t.swatch, boxShadow: t.id === theme ? '0 0 0 2px #fff, 0 0 0 4px #1e293b' : '0 1px 4px rgba(0,0,0,0.2)' }}
              />
              <span className="pss-swatch-label">{t.label}</span>
            </button>
          ))}
        </div>
        <hr id="pss-picker-divider" />
        <div id="pss-picker-title">Custom Colors</div>
        <div id="pss-picker-section">
          <div className="pss-picker-tab-row">
            <button className={`pss-picker-tab${tab === 'nav' ? ' active' : ''}`} id="pss-tab-nav" onClick={() => setTab('nav')}>
              Nav &amp; Sidebar
            </button>
            <button className={`pss-picker-tab${tab === 'body' ? ' active' : ''}`} id="pss-tab-body" onClick={() => setTab('body')}>
              Body Content
            </button>
          </div>

          <div className={`pss-picker-panel${tab === 'nav' ? ' active' : ''}`} id="pss-panel-nav">
            <div className="pss-custom-preview" id="pss-prev-nav" style={{ background: `linear-gradient(90deg,${navP} 0%,${navA} 100%)` }} />
            <ColorRow label="Primary" value={navP} onChange={setNavP} />
            <ColorRow label="Accent" value={navA} onChange={setNavA} />
            <button className="pss-apply-btn" id="pss-apply-nav" onClick={applyNav}>
              &#9658; Apply Nav Theme
            </button>
          </div>

          <div className={`pss-picker-panel${tab === 'body' ? ' active' : ''}`} id="pss-panel-body">
            <div className="pss-custom-preview" id="pss-prev-body" style={{ background: `linear-gradient(90deg,${bodyP} 0%,${bodyA} 100%)` }} />
            <ColorRow label="Primary" value={bodyP} onChange={setBodyP} />
            <ColorRow label="Accent" value={bodyA} onChange={setBodyA} />
            <ColorRow label="Background" value={bodyBg} onChange={setBodyBg} />
            <button className="pss-apply-btn" id="pss-apply-body" onClick={applyBody}>
              &#9658; Apply Body Colors
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
