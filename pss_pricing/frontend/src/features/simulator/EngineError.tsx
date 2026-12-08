import type { ApiError } from '@/api/client'

/** Engine errors (422 `{message, code, reasons}`, 400 INVALID_ITINERARY / field errors). */
export function EngineError({ error }: { error: ApiError }) {
  const b = error.body
  return (
    <section className="panel panel-body mb-3" style={{ borderLeft: '4px solid var(--danger)' }}>
      <h2 className="panel-title">
        <i className="fa-solid fa-circle-exclamation" style={{ color: 'var(--danger)' }} /> {b?.code ?? `Error ${error.status || ''}`}
      </h2>
      <p className="mb-2">{b?.message ?? error.message}</p>
      {b?.errors && (
        <ul className="small mb-2">
          {Object.entries(b.errors).map(([k, v]) => (
            <li key={k}>
              <code>{k}</code>: {v}
            </li>
          ))}
        </ul>
      )}
      {b?.reasons && b.reasons.length > 0 && (
        <table className="tl-table">
          <thead>
            <tr>
              <th>Step</th>
              <th>Category</th>
              <th>Component</th>
              <th>Fare basis</th>
              <th>Reason</th>
            </tr>
          </thead>
          <tbody>
            {b.reasons.map((r, i) => (
              <tr key={i}>
                <td>{r.step}</td>
                <td>{r.category}</td>
                <td>{r.component}</td>
                <td>{r.fareBasis ?? '—'}</td>
                <td>{r.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {b && 'reason' in b && typeof b.reason === 'string' && <p className="small mb-0">Reason: {b.reason}</p>}
    </section>
  )
}
