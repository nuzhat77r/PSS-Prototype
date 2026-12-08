import { useNavigate } from 'react-router-dom'
import { designHref } from '@/design/shell'
import { useAirportOptions } from '@/api/inventory'
import { penalties } from '@/api/resources'
import type { PenaltyOut, PenaltySection } from '@/api/schema'
import { Chips } from '@/components/Badges'
import { ResourcePage, STATUS_FILTER } from '@/components/ResourcePage'
import { formatRange } from '@/utils/format'

const SECTIONS = [
  ['reissue', 'Re-Issue'],
  ['refund', 'Refund'],
  ['void', 'Void'],
] as const

function SectionsSummary({ row }: { row: PenaltyOut }) {
  const parts = SECTIONS.filter(([k]) => row[k]).map(([k, label]) => {
    const s = row[k] as unknown as PenaltySection
    return (
      <span key={k} className="code-chip known" title={`${s.name ?? label} · ${s.currency} · first change free ${s.firstChangeFree ?? 'NA'}`}>
        {label} ({s.rows.length})
      </span>
    )
  })
  return parts.length ? <span className="code-chips">{parts}</span> : <span className="text-muted">—</span>
}

/** Penalty rule sets (SRS 2.16) per O&D × fare classes × pax types. */
export function PenaltiesPage() {
  const navigate = useNavigate()
  const airports = [{ value: 'ALL', label: 'ALL', hint: 'Any airport' }, ...useAirportOptions()]
  return (
    <ResourcePage<PenaltyOut>
      title="Penalties Setup"
      icon="fa-solid fa-gavel"
      subtitle="Penalty rules for Re-Issue, Refund and Void transactions, by origin & destination, fare class and passenger type."
      resource={penalties}
      entity="penalty"
      label={(r) => `${r.origin}-${r.destination} ${r.fareClasses.join('/')}`}
      newLabel="New Penalty"
      onNew={() => navigate(designHref('PenaltySetup'))}
      onEdit={(r) => navigate(designHref('PenaltySetup', { id: r.id }))}
      headerActions={
        <>
          <button className="btn-app btn-app-outline" onClick={() => navigate('/penalties/waivers')}>
            <i className="fa-solid fa-hand-holding-heart" /> Waivers
          </button>
          <button className="btn-app btn-app-outline" onClick={() => navigate('/penalties/copy')}>
            <i className="fa-solid fa-copy" /> Copy from Fare Class
          </button>
        </>
      }
      filters={[
        { key: 'origin', label: 'Origin', type: 'select', options: airports, placeholder: 'All origins' },
        { key: 'destination', label: 'Destination', type: 'select', options: airports, placeholder: 'All destinations' },
        STATUS_FILTER,
      ]}
      columns={[
        {
          key: 'od',
          header: 'O&D',
          render: (r) => (
            <strong>
              {r.origin} → {r.destination}
            </strong>
          ),
        },
        { key: 'fc', header: 'Fare Classes', render: (r) => <Chips items={r.fareClasses} max={4} /> },
        { key: 'pax', header: 'Pax Types', render: (r) => <Chips items={r.paxTypes} max={4} /> },
        { key: 'atpco', header: 'ATPCO Ref.', render: (r) => r.atpcoReference || '—' },
        { key: 'sections', header: 'Sections', render: (r) => <SectionsSummary row={r} /> },
        { key: 'dates', header: 'Effective', render: (r) => <span className="small">{formatRange(r.effectiveFrom, r.effectiveTo)}</span> },
      ]}
    />
  )
}
