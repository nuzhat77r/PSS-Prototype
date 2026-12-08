import { Fragment, useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { designPageFor, menuPosition, MENU, MODULE_BUTTONS, SHELL_CSS, type MenuGroup } from '@/design/shell'
import { ThemePicker } from './ThemePicker'

const isMobileWidth = () => typeof window !== 'undefined' && window.innerWidth <= 768

/**
 * The prototype shell: `#app_container` > header (module buttons, theme picker), sidebar ("PRICING MODULE"
 * accordion) and `.main_content`, which each screen fills with its prototype's page markup. The container
 * carries `dz-<Page>` so that page's own prototype CSS applies.
 */
export function AppLayout() {
  const { pathname, search } = useLocation()
  const page = designPageFor(pathname) ?? 'ListOfRules'
  // A fare class opened for view/edit highlights List of Fare Class, as CreateNewFareClass.html does.
  const position = page === 'CreateNewFareClass' && new URLSearchParams(search).has('fareClassId') ? menuPosition('/classes/fare-classes') : menuPosition(pathname)
  const [openGroup, setOpenGroup] = useState<MenuGroup['key'] | null>(position.group)
  const [mobile, setMobile] = useState(isMobileWidth)
  const [collapsed, setCollapsed] = useState(isMobileWidth)
  const [mobileOpen, setMobileOpen] = useState(false)

  // Navigating expands the group of the current page (the prototype opens it on load).
  const [seenPath, setSeenPath] = useState(pathname)
  if (seenPath !== pathname) {
    setSeenPath(pathname)
    setOpenGroup(position.group)
    setMobileOpen(false)
  }

  useEffect(() => {
    const onResize = () => {
      const m = isMobileWidth()
      setMobile((prev) => {
        if (prev !== m) {
          setCollapsed(m)
          setMobileOpen(false)
        }
        return m
      })
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const toggleSidebar = () => (mobile ? setMobileOpen((o) => !o) : setCollapsed((c) => !c))
  const toggleIcon = mobile ? (mobileOpen ? 'mdi-close' : 'mdi-menu') : collapsed ? 'mdi-chevron-right' : 'mdi-menu'
  // Fares Setup's prototype names its content area "mainContent" (its page CSS targets that id).
  const plainHeader = page === 'FaresSetup'
  const contentRef = useRef<HTMLDivElement>(null)

  return (
    <div id="app_container" className={`dz-page dz-${SHELL_CSS[page] ?? page}${SHELL_CSS[page] ? ` dz-${page}` : ''}`}>
      <div className="main_header">
        <div className="logo pss-brand">
          <span className="pss-brand-icon">
            <span className="mdi mdi-airplane" />
          </span>
          <span className="pss-brand-text">
            <span className="pss-brand-title">USBA</span>
            <span className="pss-brand-sub">PSS PORTAL</span>
          </span>
        </div>
        {/* Module tabs, centred in the header as in every PSS module (base.css .pss-module-nav). */}
        <nav className="pss-module-nav">
          {MODULE_BUTTONS.map((m) => (
            <button
              key={m.label}
              className={`nav_button${m.active ? ' active' : ''}`}
              onClick={() => {
                if (m.url) window.location.href = m.url
              }}
              title={!m.active && !m.url ? `${m.label} module is not available yet` : undefined}
            >
              <span className={`mdi ${m.icon} nav_icon`} />
              {m.label}
            </button>
          ))}
        </nav>
        <div className="nav_spacer" />
        <ThemePicker />
        <span className="mdi mdi-bell-outline header_icon" />
        <span className="mdi mdi-account-circle-outline header_icon" title={sessionStorage.getItem('pss_user') ?? undefined} />
      </div>

      <div className={`mobile-overlay${mobileOpen ? ' active' : ''}`} id="mobileOverlay" onClick={() => setMobileOpen(false)} />

      <div className={`main_sidebar${collapsed ? ' collapsed' : ''}${mobileOpen ? ' mobile-open' : ''}`} id="main_sidebar">
        {/* The same sidebar header on every page (Fares Setup's prototype had a plain title). */}
        <div className="sidebar_header">
          <div className="sidebar_header_text">
            <span>PRICING MODULE</span>
          </div>
          <button
            className="sidebar_toggle_header"
            id="sidebar_toggle_header"
            onClick={(e) => {
              e.stopPropagation()
              toggleSidebar()
            }}
          >
            <span className={`mdi ${toggleIcon}`} id="sidebar_toggle_icon" />
          </button>
        </div>
        <div className="sidebar_menu">
          <Link to="/dashboard" className={`menu_item${pathname === '/dashboard' ? ' active' : ''}`} id="menu_dashboard" data-title="Dashboard">
            <span className="mdi mdi-view-dashboard-outline menu_icon" />
            <span className="menu_item_text">Dashboard</span>
          </Link>
          {MENU.map((g) => {
            const expanded = openGroup === g.key
            return (
              <Fragment key={g.key}>
                <div
                  className={`menu_item${expanded ? ' active expanded' : ''}`}
                  id={`menu_${g.key}`}
                  data-title={g.title}
                  onClick={(e) => {
                    e.stopPropagation()
                    setOpenGroup(expanded ? null : g.key)
                  }}
                >
                  <span className={`mdi ${g.icon} menu_icon`} />
                  <span className="menu_item_text">{g.title}</span>
                  <span className="mdi mdi-chevron-right menu_expand_icon" />
                </div>
                <div className={`submenu${expanded ? ' expanded' : ''}`} id={`submenu_${g.key}`}>
                  {g.items.map((it) => (
                    <Link
                      key={it.title}
                      to={it.path}
                      className={`submenu_item${position.path === it.path && (it.title !== 'Fares Check' || pathname !== '/fares/view') ? ' active' : ''}`}
                    >
                      {it.title}
                    </Link>
                  ))}
                </div>
              </Fragment>
            )
          })}
        </div>
      </div>

      <div ref={contentRef} className={`main_content${collapsed ? ' collapsed' : ''}`} id={plainHeader ? 'mainContent' : 'main_content'}>
        <Outlet />
      </div>
    </div>
  )
}
