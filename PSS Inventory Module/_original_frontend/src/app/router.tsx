import { lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter, Link, useRouteError } from 'react-router-dom'
import { ALL_SCREENS } from '@/config/navigation'
import { ModulePlaceholderPage } from '@/features/placeholder/ModulePlaceholderPage'
import { AppLayout } from '@/layouts/AppLayout'
import { SCREEN_COMPONENTS } from './routes'

const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })))

const page = (node: ReactNode) => (
  <Suspense fallback={<div className="state-box"><i className="fa-solid fa-spinner fa-spin" />Loading…</div>}>{node}</Suspense>
)

function RouteError() {
  const error = useRouteError() as Error | undefined
  return (
    <div className="state-box error">
      <i className="fa-solid fa-triangle-exclamation" />
      Something went wrong{error?.message ? `: ${error.message}` : ''}.
    </div>
  )
}

function NotFound() {
  return (
    <div className="state-box">
      <i className="fa-solid fa-compass" />
      Page not found. <Link to="/">Back to dashboard</Link>
    </div>
  )
}

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: page(<DashboardPage />) },
      ...ALL_SCREENS.map((screen) => {
        const Component = SCREEN_COMPONENTS[screen.path]
        return {
          path: screen.path,
          element: Component ? page(<Component />) : <ModulePlaceholderPage screen={screen} />,
          errorElement: <RouteError />,
        }
      }),
      { path: '*', element: <NotFound /> },
    ],
  },
])
