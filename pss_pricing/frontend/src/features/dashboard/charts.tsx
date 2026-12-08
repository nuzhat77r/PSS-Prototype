/**
 * Small dependency-free SVG charts for the Pricing Dashboard's analytics section.
 * Single-series charts use the theme's primary hue; multi-category charts use the validated categorical
 * order below (never cycled). Every mark has a hover tooltip, and identity is never colour-alone
 * (legends carry names and values).
 */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

/** The container's pixel width, so charts draw at 1:1 (fixed height, normal-size text) on any screen. */
function useWidth(initial: number) {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(initial)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setW(Math.max(240, Math.round(el.getBoundingClientRect().width)))
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

/** Validated categorical order (light surface); slots are assigned in order, never cycled. */
export const SERIES = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948']

type Tip = { x: number; y: number; content: ReactNode } | null

function Tooltip({ tip }: { tip: Tip }) {
  if (!tip) return null
  return <div className="ch-tip" style={{ left: tip.x, top: tip.y }}>{tip.content}</div>
}

/** "nice" upper bound for an axis so gridlines land on round numbers. */
function niceMax(v: number) {
  if (v <= 0) return 1
  const p = 10 ** Math.floor(Math.log10(v))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 4 ? 4 : n <= 6 ? 6 : n <= 8 ? 8 : 10) * p
}

export const compact = (n: number) =>
  n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K` : `${Math.round(n)}`

// ── Column chart (one series) ───────────────────────────────────────────────
export function ColumnChart({
  data, width = 640, height = 220, format = compact, tip, labelEvery = 1, highlightLast = false, onSelect, selected,
}: {
  data: { label: string; value: number }[]
  /** viewBox width: about the panel's pixel width, so tick labels render near their nominal size. */
  width?: number
  height?: number
  format?: (n: number) => string
  tip: (d: { label: string; value: number }) => ReactNode
  labelEvery?: number
  highlightLast?: boolean
  /** click a column: makes the chart a filter */
  onSelect?: (label: string) => void
  /** the column currently used as a filter (others are dimmed) */
  selected?: string | null
}) {
  const [hover, setHover] = useState<Tip>(null)
  const [active, setActive] = useState<number | null>(null)
  const [ref, measured] = useWidth(width)
  const W = measured, H = height, padL = 44, padR = 8, padT = 12, padB = 26
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)))
  const plotW = W - padL - padR, plotH = H - padT - padB
  const step = plotW / Math.max(1, data.length)
  const barW = Math.max(3, Math.min(40, step * 0.72, step - 2)) // ≥2px gap between bars
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max)
  return (
    <div className="ch-wrap" ref={ref} onMouseLeave={() => { setHover(null); setActive(null) }}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="ch-svg" role="img" aria-label={data.map((d) => `${d.label} ${format(d.value)}`).join(', ')}>
        {ticks.map((t) => {
          const y = padT + plotH - (t / max) * plotH
          return (
            <g key={t}>
              <line x1={padL} x2={W - padR} y1={y} y2={y} className={t === 0 ? 'ch-axis' : 'ch-grid'} />
              <text x={padL - 8} y={y + 3.5} className="ch-tick" textAnchor="end">{format(t)}</text>
            </g>
          )
        })}
        {data.map((d, i) => {
          const h = (d.value / max) * plotH
          const x = padL + i * step + (step - barW) / 2
          const y = padT + plotH - h
          const r = Math.min(4, barW / 2, h)
          const hot = active === i || (active === null && highlightLast && i === data.length - 1) || selected === d.label
          const dim = !!selected && selected !== d.label
          return (
            <g key={d.label + i}>
              {h > 0 && (
                <path
                  className={`ch-col${hot ? ' hot' : ''}${dim ? ' dim' : ''}`}
                  d={`M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + barW - r} Q${x + barW},${y} ${x + barW},${y + r} V${y + h} Z`}
                />
              )}
              {/* hit target: the whole column slot */}
              <rect
                x={padL + i * step} y={padT} width={step} height={plotH} fill="transparent"
                style={onSelect ? { cursor: 'pointer' } : undefined}
                onClick={onSelect ? () => onSelect(d.label) : undefined}
                onMouseMove={(e) => {
                  const box = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect()
                  setActive(i)
                  setHover({ x: ((x + barW / 2) / W) * box.width, y: (y / H) * box.height, content: tip(d) })
                }}
              />
              {i % labelEvery === 0 && (
                <text x={x + barW / 2} y={H - 8} className="ch-tick" textAnchor="middle">{d.label}</text>
              )}
            </g>
          )
        })}
      </svg>
      <Tooltip tip={hover} />
    </div>
  )
}

// ── Range chart: min–max band with an average marker, one row per category ──
export function RangeChart({
  rows, format = compact, unit, onSelect, selected,
}: {
  rows: { label: string; min: number; max: number; avg: number; count: number }[]
  format?: (n: number) => string
  unit: string
  onSelect?: (label: string) => void
  selected?: string | null
}) {
  const [hover, setHover] = useState<Tip>(null)
  if (!rows.length) return <div className="db-empty">No fares to compare</div>
  const lo = 0
  const hi = niceMax(Math.max(...rows.map((r) => r.max)))
  const pct = (v: number) => ((v - lo) / (hi - lo)) * 100
  return (
    <div className="ch-wrap" onMouseLeave={() => setHover(null)}>
      <div className="ch-range">
        {rows.map((r) => (
          <div
            key={r.label}
            className={`ch-range-row${onSelect ? ' clickable' : ''}${selected === r.label ? ' on' : ''}${selected && selected !== r.label ? ' dim' : ''}`}
            onClick={onSelect ? () => onSelect(r.label) : undefined}
            onMouseMove={(e) => {
              const wrap = (e.currentTarget.closest('.ch-wrap') as HTMLElement).getBoundingClientRect()
              const track = (e.currentTarget.querySelector('.ch-range-track') as HTMLElement).getBoundingClientRect()
              setHover({
                x: track.left - wrap.left + (track.width * pct(r.avg)) / 100,
                y: track.top - wrap.top - 4,
                content: (
                  <>
                    <strong>{r.label}</strong>
                    <span>Lowest {unit} {format(r.min)}</span>
                    <span>Average {unit} {format(r.avg)}</span>
                    <span>Highest {unit} {format(r.max)}</span>
                    <span className="ch-tip-muted">{r.count} fares</span>
                  </>
                ),
              })
            }}
          >
            <span className="ch-range-label">{r.label}</span>
            <span className="ch-range-track">
              <span className="ch-range-band" style={{ left: `${pct(r.min)}%`, width: `${Math.max(0.8, pct(r.max) - pct(r.min))}%` }} />
              <span className="ch-range-avg" style={{ left: `${pct(r.avg)}%` }} />
            </span>
            <span className="ch-range-val">{format(r.max)}</span>
          </div>
        ))}
        <div className="ch-range-axis">
          <span />
          <span className="ch-range-scale">
            {[0, 0.25, 0.5, 0.75, 1].map((t) => <span key={t} style={{ left: `${t * 100}%` }}>{format(lo + t * (hi - lo))}</span>)}
          </span>
          <span />
        </div>
      </div>
      <div className="ch-legend">
        <span><i className="ch-key-band" /> Lowest → highest one-way fare</span>
        <span><i className="ch-key-avg" /> Average</span>
      </div>
      <Tooltip tip={hover} />
    </div>
  )
}

// ── Donut with a legend that names every slice (values + share) ─────────────
export function Donut({
  data, centerLabel, format = (n: number) => n.toLocaleString('en-US'), detail, onSelect, selected,
}: {
  data: { label: string; value: number }[]
  centerLabel: string
  format?: (n: number) => string
  /** optional second line per legend entry */
  detail?: (label: string) => string
  onSelect?: (label: string) => void
  selected?: string | null
}) {
  const [active, setActive] = useState<number | null>(null)
  const total = data.reduce((s, d) => s + d.value, 0)
  if (!total) return <div className="db-empty">No data</div>
  const R = 70, r = 46, C = 90
  const gap = data.length > 1 ? 0.025 : 0 // radians: the 2px surface gap between slices
  let a0 = -Math.PI / 2
  const arcs = data.map((d, i) => {
    const sweep = (d.value / total) * Math.PI * 2
    const s = a0 + gap / 2, e = a0 + sweep - gap / 2
    a0 += sweep
    const large = e - s > Math.PI ? 1 : 0
    const p = (rad: number, ang: number) => `${C + rad * Math.cos(ang)},${C + rad * Math.sin(ang)}`
    const path = sweep >= Math.PI * 2 - 1e-6
      ? `M${C - R},${C} a${R},${R} 0 1,0 ${2 * R},0 a${R},${R} 0 1,0 ${-2 * R},0 M${C - r},${C} a${r},${r} 0 1,1 ${2 * r},0 a${r},${r} 0 1,1 ${-2 * r},0`
      : `M${p(R, s)} A${R},${R} 0 ${large} 1 ${p(R, e)} L${p(r, e)} A${r},${r} 0 ${large} 0 ${p(r, s)} Z`
    return { d, i, path }
  })
  const sel = selected ? data.findIndex((d) => d.label === selected) : -1
  const focus = active ?? (sel >= 0 ? sel : null)
  const shown = focus === null ? null : data[focus]
  return (
    <div className="ch-donut">
      <svg viewBox="0 0 180 180" className="ch-donut-svg" role="img" aria-label={data.map((d) => `${d.label} ${d.value}`).join(', ')} onMouseLeave={() => setActive(null)}>
        {arcs.map(({ d, i, path }) => (
          <path
            key={d.label} d={path} fill={SERIES[i % SERIES.length]} fillRule="evenodd"
            className={`ch-slice${focus !== null && focus !== i ? ' dim' : ''}`}
            style={onSelect ? { cursor: 'pointer' } : undefined}
            onMouseEnter={() => setActive(i)}
            onClick={onSelect ? () => onSelect(d.label) : undefined}
          >
            <title>{`${d.label}: ${format(d.value)} (${Math.round((d.value / total) * 100)}%)`}</title>
          </path>
        ))}
        <text x={C} y={C - 2} textAnchor="middle" className="ch-donut-num">{format(shown ? shown.value : total)}</text>
        <text x={C} y={C + 15} textAnchor="middle" className="ch-donut-cap">{shown ? shown.label : centerLabel}</text>
      </svg>
      <ul className="ch-donut-legend">
        {data.map((d, i) => (
          <li
            key={d.label} className={`${focus === i ? 'on' : ''}${onSelect ? ' clickable' : ''}`}
            onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}
            onClick={onSelect ? () => onSelect(d.label) : undefined}
          >
            <i style={{ background: SERIES[i % SERIES.length] }} />
            <span className="ch-donut-name">{d.label}{detail && <small>{detail(d.label)}</small>}</span>
            <span className="ch-donut-val">{format(d.value)}</span>
            <span className="ch-donut-pct">{Math.round((d.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
