import { lazy, Suspense, type ComponentType, type ReactNode } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { NotFound, RouteError } from './RouteStates'
import { AppLayout } from '@/layouts/AppLayout'
import { LoginPage } from '@/features/login/LoginPage'
import { ROUTE_PAGES, type DesignPage } from '@/design/shell'

/** One lazily loaded screen per prototype page: src/pages/<Page>.tsx (default export). */
const modules = import.meta.glob<{ default: ComponentType }>('../pages/*.tsx')
const screens = new Map<DesignPage, ComponentType>()
function screen(page: DesignPage): ComponentType {
  let c = screens.get(page)
  if (!c) {
    const load = modules[`../pages/${page}.tsx`]
    if (!load) throw new Error(`No screen for prototype ${page} (src/pages/${page}.tsx)`)
    c = lazy(load)
    screens.set(page, c)
  }
  return c
}

const page = (Component: ComponentType): ReactNode => (
  <Suspense fallback={null}>
    <Component />
  </Suspense>
)

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/login" replace /> },
  { path: '/login', element: <LoginPage />, errorElement: <RouteError /> },
  {
    element: <AppLayout />,
    errorElement: <RouteError />,
    children: [
      ...ROUTE_PAGES.filter(([path]) => path !== '/login').map(([path, p]) => ({ path, element: page(screen(p)), errorElement: <RouteError /> })),
      { path: '*', element: <NotFound /> },
    ],
  },
])
