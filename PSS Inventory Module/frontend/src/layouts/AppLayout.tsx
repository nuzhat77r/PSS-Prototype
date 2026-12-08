import { useEffect } from 'react'
import { Outlet, matchPath, useLocation } from 'react-router-dom'
import { ALL_SCREENS } from '@/config/navigation'
import { useLocalStorageState } from '@/hooks/useLocalStorageState'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'

export function AppLayout() {
  const [collapsed, setCollapsed] = useLocalStorageState('sidebarCollapsed', false)

  const { pathname } = useLocation()

  // Page title: "<Screen> | US-Bangla Inventory". Pages that set a more specific title themselves run their effect after this one.
  useEffect(() => {
    const screen = ALL_SCREENS.find((s) => matchPath({ path: s.path, end: true }, pathname))
    document.title = pathname === '/' ? 'Inventory Dashboard | US-Bangla PSS' : `${screen?.title ?? 'Inventory'} | US-Bangla Inventory`
  }, [pathname])

  return (
    <div className={`app-shell${collapsed ? ' sidebar-collapsed' : ''}`}>
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
      <Topbar />
      <main className="main-content">
        <Outlet />
      </main>
    </div>
  )
}
