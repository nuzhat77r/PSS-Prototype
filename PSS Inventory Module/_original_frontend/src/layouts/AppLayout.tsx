import { Outlet } from 'react-router-dom'
import { useLocalStorageState } from '@/hooks/useLocalStorageState'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'

export function AppLayout() {
  const [collapsed, setCollapsed] = useLocalStorageState('sidebarCollapsed', false)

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
