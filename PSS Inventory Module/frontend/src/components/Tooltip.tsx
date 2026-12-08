import { cloneElement, isValidElement, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import './tooltip.css'

export interface TooltipProps {
  /** Tooltip content. */
  content: ReactNode
  /** Preferred side; flips to the opposite side when there is no room. Default 'top'. */
  placement?: 'top' | 'bottom'
  /** Trigger element. Omit to render the default "i" info icon (see InfoTip). */
  children?: ReactElement
  /** Max width of the bubble in px. Default 260. */
  maxWidth?: number
}

const GAP = 8
const MARGIN = 8

/**
 * Tooltip anchored to its trigger. Rendered in a portal on document.body, positioned from the
 * trigger's getBoundingClientRect, clamped to the viewport; shown on hover and keyboard focus.
 * Not clipped by overflow of tables/panels.
 */
export function Tooltip({ content, placement = 'top', children, maxWidth = 260 }: TooltipProps) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<{ left: number; top: number; side: 'top' | 'bottom'; arrow: number } | null>(null)
  const triggerRef = useRef<HTMLElement | null>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const id = useId()

  const place = useCallback(() => {
    const t = triggerRef.current
    const tip = tipRef.current
    if (!t || !tip) return
    const r = t.getBoundingClientRect()
    const w = tip.offsetWidth
    const h = tip.offsetHeight
    let side = placement
    if (side === 'top' && r.top - GAP - h < MARGIN) side = 'bottom'
    else if (side === 'bottom' && r.bottom + GAP + h > window.innerHeight - MARGIN) side = 'top'
    const center = r.left + r.width / 2
    const left = Math.max(MARGIN, Math.min(center - w / 2, window.innerWidth - w - MARGIN))
    const top = side === 'top' ? r.top - GAP - h : r.bottom + GAP
    setPos({ left, top, side, arrow: Math.max(10, Math.min(center - left, w - 10)) })
  }, [placement])

  useLayoutEffect(() => {
    if (open) place()
    else setPos(null)
  }, [open, place, content])

  useEffect(() => {
    if (!open) return
    const close = () => setOpen(false)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [open])

  const handlers = {
    onMouseEnter: () => setOpen(true),
    onMouseLeave: () => setOpen(false),
    onFocus: () => setOpen(true),
    onBlur: () => setOpen(false),
  }
  const setRef = (el: HTMLElement | null) => { triggerRef.current = el }

  const trigger = isValidElement(children) ? (
    cloneElement(children as ReactElement<Record<string, unknown>>, { ref: setRef, 'aria-describedby': open ? id : undefined, ...handlers })
  ) : (
    <span ref={setRef} className="info-tip" tabIndex={0} role="img" aria-label="More information" aria-describedby={open ? id : undefined} {...handlers}>
      <i className="fa-solid fa-circle-info" aria-hidden="true" />
    </span>
  )

  return (
    <>
      {trigger}
      {open &&
        createPortal(
          <div
            ref={tipRef}
            id={id}
            role="tooltip"
            className={`app-tooltip${pos ? ` side-${pos.side}` : ''}`}
            style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, maxWidth, visibility: pos ? 'visible' : 'hidden', ['--arrow-x' as string]: `${pos?.arrow ?? 10}px` }}
          >
            {content}
          </div>,
          document.body,
        )}
    </>
  )
}

/** Small "i" icon with a tooltip: <InfoTip text="..." />. */
export function InfoTip({ text, placement }: { text: ReactNode; placement?: 'top' | 'bottom' }) {
  return <Tooltip content={text} placement={placement} />
}
