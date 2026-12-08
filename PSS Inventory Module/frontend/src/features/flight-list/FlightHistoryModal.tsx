import { Button, Modal } from 'react-bootstrap'
import type { DatedFlight } from '@/api/types'
import { formatDateTime } from '@/utils/format'
import { routeText, useFlightHistory } from './hooks'

/** Log-type class of a history entry, from its type text. */
function category(type: string): 'create' | 'update' | 'delete' {
  const a = type.toLowerCase()
  if (a.includes('open') || a.includes('creat') || a.includes('add') || a.includes('unlock')) return 'create'
  if (a.includes('close') || a.includes('lock') || a.includes('delet') || a.includes('remov')) return 'delete'
  return 'update'
}
const MAX = 40

/** Per-flight History modal of the Flight List, fed by the flight's real history. */
export function FlightHistoryModal({ flight, onClose }: { flight: DatedFlight | null; onClose: () => void }) {
  const { data, isLoading, error } = useFlightHistory(flight?.id)
  const entries = (data ?? []).slice(0, MAX)
  return (
    <Modal show={flight !== null} onHide={onClose} size="lg" centered className="modal-app">
      <Modal.Header closeButton>
        <Modal.Title>{flight ? `History - ${flight.flightNumber} · ${routeText(flight)}` : 'Flight History'}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <div className="log-list">
          {isLoading && <div className="state-box"><i className="fa-solid fa-spinner fa-spin" />Loading…</div>}
          {error && <div className="state-box error"><i className="fa-solid fa-triangle-exclamation" />{error.message}</div>}
          {flight && !isLoading && !error && entries.length === 0 && <div className="state-box"><i className="fa-regular fa-folder-open" />No history records found.</div>}
          {entries.map((e, i) => (
            <div key={i} className="log-item">
              <div className="log-item-header">
                <span className={`log-type log-type-${category(e.type)}`}>{e.type}</span>
                <span className="log-time">{formatDateTime(e.at)}</span>
              </div>
              <div className="log-details">
                {e.description.split('\n').map((l, k) => <div key={k}>{l}</div>)}
                {flight && <div className="text-muted small">Load factor {flight.loadFactorPct}% · Cap {flight.capacity} · Avail {flight.available}</div>}
              </div>
              <div className="log-user"><i className="fa-solid fa-user" /> {e.by}</div>
            </div>
          ))}
        </div>
      </Modal.Body>
      <Modal.Footer>
        <span className="text-muted small me-auto">{entries.length} entr{entries.length === 1 ? 'y' : 'ies'}</span>
        <Button variant="secondary" onClick={onClose}>Close</Button>
      </Modal.Footer>
    </Modal>
  )
}
