import { Link } from 'react-router-dom'
import type { ScreenDef } from '@/config/navigation'
import { PageHeader } from '@/components/PageHeader'

/** Shown for screens that are routed but not yet migrated from the HTML prototype. */
export function ModulePlaceholderPage({ screen }: { screen: ScreenDef }) {
  return (
    <>
      <PageHeader icon={screen.icon} title={screen.title} subtitle={screen.description} />
      <section className="panel panel-body" style={{ maxWidth: 720 }}>
        <h2 className="panel-title">
          <i className="fa-solid fa-person-digging" /> Migration pending
        </h2>
        <p className="mb-2">
          This screen is routed in the new React app but has not been ported yet. The original prototype lives at:
        </p>
        <p>
          <code>{screen.legacyFile}</code>
        </p>
        <p className="mb-2">To migrate it:</p>
        <ol className="mb-3">
          <li>Define its data types in <code>src/api/types.ts</code> and endpoints in <code>src/api/endpoints.ts</code>.</li>
          <li>Add MSW mock handlers in <code>src/mocks/handlers/</code> until the backend endpoint exists.</li>
          <li>Build the page under <code>src/features/</code> using the shared components (see Aircraft Cabins as the reference).</li>
          <li>Register it in <code>src/app/routes.tsx</code> for the path <code>{screen.path}</code>.</li>
        </ol>
        <Link to="/aircraft/cabins" className="btn-app btn-app-outline" style={{ textDecoration: 'none' }}>
          <i className="fa-solid fa-chair" /> See the reference module
        </Link>
      </section>
    </>
  )
}
