import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { NAV_GROUPS } from '@/config/navigation'
import { isImplemented } from '@/app/routes'

interface SidebarProps {
  collapsed: boolean
  onToggle: () => void
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const { pathname } = useLocation()

  return (
    <nav className={`sidebar${collapsed ? ' collapsed' : ''}`} aria-label="Inventory navigation">
      <div className="sidebar-brand">
        <Link to="/" className="sidebar-brand-link" title="Inventory Dashboard">
          <i className="fa-solid fa-plane-departure" />
          <span className="sidebar-brand-text">PSS-Inventory</span>
        </Link>
        <button className="sidebar-toggle" onClick={onToggle} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          <i className={`fa-solid ${collapsed ? 'fa-chevron-right' : 'fa-chevron-left'}`} />
        </button>
      </div>

      <div className="sidebar-menu">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <div className="submodule-header">{group.title}</div>
            {group.items.map((item) =>
              item.children ? (
                <SubMenu key={item.path} item={item} pathname={pathname} />
              ) : (
                <NavLink key={item.path} to={item.path} className="feature-link" title={item.title}>
                  <i className={item.icon} />
                  <span>{item.title}</span>
                  {!isImplemented(item.path) && <PendingDot />}
                </NavLink>
              ),
            )}
          </div>
        ))}
      </div>
    </nav>
  )
}

function SubMenu({ item, pathname }: { item: (typeof NAV_GROUPS)[number]['items'][number]; pathname: string }) {
  const children = item.children ?? []
  const childActive = children.some((c) => pathname.startsWith(c.path))
  const [open, setOpen] = useState(childActive)

  return (
    <>
      {/* The label opens Ancillary Management; the chevron separately expands the sub-items. */}
      <div className={`feature-link submenu-trigger${childActive ? ' active' : ''}`} aria-expanded={open}>
        <Link className="link-content" to={children[0]?.path ?? item.path} title={item.title}>
          <i className={item.icon} />
          <span>{item.title}</span>
        </Link>
        <button type="button" className="toggle-chevron" aria-label={open ? `Collapse ${item.title}` : `Expand ${item.title}`} onClick={() => setOpen((o) => !o)}>
          <i className={`fa-solid fa-chevron-right toggle-icon${open ? ' expanded' : ''}`} />
        </button>
      </div>
      {open && (
        <div className="submenu-items">
          {children.map((child) => (
            <NavLink key={child.path} to={child.path} className="submenu-item">
              <i className={child.icon} />
              <span>{child.title}</span>
              {!isImplemented(child.path) && <PendingDot />}
            </NavLink>
          ))}
        </div>
      )}
    </>
  )
}

function PendingDot() {
  return <span className="nav-pending-dot" title="Not yet migrated from the HTML prototype" />
}
