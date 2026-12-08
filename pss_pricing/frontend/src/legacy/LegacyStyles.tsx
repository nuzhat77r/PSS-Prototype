import { useLayoutEffect, type ComponentType } from 'react'
import bootstrapCss from 'bootstrap/dist/css/bootstrap.min.css?inline'
import themeCss from '@/styles/theme.css?inline'
import layoutCss from '@/styles/layout.css?inline'
import componentsCss from '@/styles/components.css?inline'
import pricingCss from '@/styles/pricing.css?inline'
import salesThemeCss from '@/styles/sales-theme.css?inline'

/**
 * Temporary: screens not yet ported to the v3 design still need Bootstrap and the old stylesheets. They are
 * injected only while such a screen is mounted, so they never touch the ported design screens (Bootstrap's
 * .modal/.btn/.card rules would clash with the prototypes' own classes). Delete with the last legacy screen.
 */
const CSS = [bootstrapCss, themeCss, layoutCss, componentsCss, pricingCss, salesThemeCss].join('\n')
let users = 0
let tag: HTMLStyleElement | null = null

function useLegacyStyles() {
  useLayoutEffect(() => {
    users += 1
    if (!tag) {
      tag = document.createElement('style')
      tag.dataset.legacy = 'pre-v3'
      tag.textContent = CSS
      document.head.appendChild(tag)
    }
    return () => {
      users -= 1
      if (users === 0 && tag) {
        tag.remove()
        tag = null
      }
    }
  }, [])
}

/** Wraps a pre-v3 screen so it renders with its old styling inside the v3 shell. */
export function legacy(Screen: ComponentType): ComponentType {
  function LegacyScreen() {
    useLegacyStyles()
    return (
      <div className="legacy-screen">
        <Screen />
      </div>
    )
  }
  return LegacyScreen
}
