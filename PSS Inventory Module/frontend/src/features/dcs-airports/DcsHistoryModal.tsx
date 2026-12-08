import type { DcsAirport } from '@/api/types'
import { AirportActivityLog } from '@/features/operating-airports/AirportActivityLog'
import { DCS_ENTITY } from './dcsMeta'

/** "Airport History": the change log of one DCS configuration, fed by the activity log. */
export function DcsHistoryModal({ row, name, onClose }: { row: DcsAirport | null; name: string; onClose: () => void }) {
  return (
    <AirportActivityLog
      show={row !== null}
      onHide={onClose}
      entityType={DCS_ENTITY}
      entityId={row?.id}
      title={row ? `History - ${row.airportCode}` : 'History'}
      subtitle={row ? `Showing history for ${name} (${row.airportCode})` : ''}
      tabs={[]}
      compact
      badges={{ create: 'CREATED', update: 'UPDATED', status: 'UPDATED', delete: 'DELETED' }}
      exportFileName="History"
      emptyText="No history found"
    />
  )
}
