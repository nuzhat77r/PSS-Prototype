import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'

/**
 * A tooltip that stays open while the pointer is on the icon OR the tooltip itself (a short close delay
 * bridges the gap); also opens on click / keyboard focus and closes on Esc / outside click.
 * `side` tooltips are fixed-positioned beside the icon, as in the prototype.
 */
export function useStableTooltip(side = false) {
  const [active, setActive] = useState(false)
  const [pos, setPos] = useState<CSSProperties>({})
  const icon = useRef<HTMLElement | null>(null)
  const tip = useRef<HTMLDivElement | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const place = useCallback(() => {
    if (!side || !icon.current || !tip.current) return
    const r = icon.current.getBoundingClientRect(), w = tip.current.offsetWidth, h = tip.current.offsetHeight, m = 12
    let left = r.right + m
    if (left + w > window.innerWidth - m) left = r.left - w - m
    if (left < m) left = Math.max(m, window.innerWidth - w - m)
    const top = Math.min(Math.max(r.top - 8, m), Math.max(m, window.innerHeight - h - m))
    setPos({ left, top })
  }, [side])

  const open = () => { window.clearTimeout(timer.current); setActive(true) }
  const close = useCallback(() => { window.clearTimeout(timer.current); setActive(false) }, [])
  const closeSoon = () => { window.clearTimeout(timer.current); timer.current = window.setTimeout(close, 200) }

  useLayoutEffect(() => { if (active) place() }, [active, place])
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('click', close)
    document.addEventListener('keydown', onKey)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      document.removeEventListener('click', close)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [active, close, place])

  return {
    active,
    iconProps: {
      ref: (el: HTMLElement | null) => { icon.current = el },
      tabIndex: 0,
      onMouseEnter: open,
      onMouseLeave: closeSoon,
      onFocus: open,
      onBlur: closeSoon,
      onClick: (e: MouseEvent) => { e.stopPropagation(); active ? close() : open() },
    },
    tipProps: {
      ref: (el: HTMLDivElement | null) => { tip.current = el },
      style: side ? pos : undefined,
      onMouseEnter: open,
      onMouseLeave: closeSoon,
      onClick: (e: MouseEvent) => e.stopPropagation(),
    },
  }
}

export function LevelGuide() {
  return (
    <>
      <div className="tooltip-header"><i className="fas fa-tag" /> RBD Level Guide</div>
      <div className="tooltip-body">
        <div className="tooltip-section">
          <div className="tooltip-section-title">Pricing &amp; Accessibility</div>
          <div className="tooltip-grid">
            <div className="tooltip-grid-item"><span className="tooltip-label">0 – 50</span><span className="tooltip-value">Public classes (BO, FO, Extranet)</span></div>
            <div className="tooltip-grid-item"><span className="tooltip-label">51 – 85</span><span className="tooltip-value">Private for vendors (BO, EA)</span></div>
            <div className="tooltip-grid-item"><span className="tooltip-label">86 – 99</span><span className="tooltip-value">Private for company only (BO)</span></div>
            <div className="tooltip-grid-item"><span className="tooltip-label">100+</span><span className="tooltip-value">Private for specific users</span></div>
          </div>
        </div>
        <div className="tooltip-note"><strong><i className="fas fa-star" /> RBD (GDS):</strong> Level 1 = first position, level 2 = second, etc.</div>
      </div>
    </>
  )
}
