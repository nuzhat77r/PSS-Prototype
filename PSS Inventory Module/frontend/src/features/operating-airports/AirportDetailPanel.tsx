import type { ReactNode } from 'react'
import type { OperatingAirport } from '@/api/types'
import { StatusBadge } from '@/components/Badges'
import { formatNumber } from '@/utils/format'

/** "GMT +5:30 Hr." style offset from fractional hours. */
export function formatGmtOffset(hours: number): string {
  const sign = hours < 0 ? '-' : '+'
  const abs = Math.abs(hours)
  const h = Math.floor(abs)
  const m = Math.round((abs - h) * 60)
  return `GMT ${sign}${h}${m ? `:${String(m).padStart(2, '0')}` : ''} Hr.`
}

const long = (iso: string | null) => {
  if (!iso) return 'N/A'
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
}
const num = (v: number | null, suffix: string) => (v === null ? 'N/A' : `${formatNumber(v)}${suffix}`)
const txt = (v: ReactNode) => (v === null || v === undefined || v === '' ? 'N/A' : v)

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`ad-field${wide ? ' wide' : ''}`}>
      <div className="ad-label">{label}</div>
      <div className="ad-value">{children}</div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="ad-section">
      <h3 className="ad-section-title">{title}</h3>
      <div className="ad-grid">{children}</div>
    </section>
  )
}

interface AirportDetailPanelProps {
  airport: OperatingAirport | undefined
  loading: boolean
  error?: Error | null
  onClose: () => void
}

/** "Airport Configuration Details" side panel of the split view. */
export function AirportDetailPanel({ airport: a, loading, error, onClose }: AirportDetailPanelProps) {
  const hasSummer = !!a && a.summerTimeHours > 0
  return (
    <aside className="panel airport-detail" aria-label="Airport details">
      <header className="ad-header">
        <div>
          <h2 className="ad-title">Airport Configuration Details</h2>
          <p className="ad-subtitle">{a ? `Detailed information about ${a.name}` : 'Detailed information about the selected airport'}</p>
        </div>
        <button className="action-btn" onClick={onClose} aria-label="Close details" title="Close">
          <i className="fa-solid fa-xmark" />
        </button>
      </header>

      <div className="ad-body">
        {error ? (
          <div className="state-box error"><i className="fa-solid fa-triangle-exclamation" />{error.message}</div>
        ) : loading || !a ? (
          <div className="skeleton" style={{ height: 320 }} />
        ) : (
          <>
            <div className="ad-summary">
              <div className="ad-code"><i className="fa-solid fa-plane" />{a.iataCode}</div>
              <div>
                <h4>{a.name}</h4>
                <p>{a.category} airport serving {a.city}, {a.country}.</p>
              </div>
            </div>

            <Section title="Destination Airport">
              <Field label="Airport Code">{`${a.iataCode}(${a.countryCode}) / ${a.iataCode}`}</Field>
              <Field label="City">{a.city}</Field>
              <Field label="Country">{a.country}</Field>
              <Field label="Status"><StatusBadge status={a.status} inactiveLabel="Deactivated" /></Field>
            </Section>

            <Section title="Geographic Coordinates">
              <Field label="Latitude">{txt(a.latitude)}</Field>
              <Field label="Longitude">{txt(a.longitude)}</Field>
              <Field label="Altitude">{num(a.altitudeM, ' Meters')}</Field>
              <Field label="Fly Over Altitude">{num(a.flyOverAltitudeFt, ' Feet')}</Field>
              <Field label="Runway Length">{num(a.runwayLengthM, ' meters')}</Field>
              <Field label="Terminal Area">{num(a.terminalAreaSqm, ' sqm')}</Field>
            </Section>

            <Section title="IATA Code & ISO Country Code">
              <Field label="IATA Code">{a.iataCode}</Field>
              <Field label="ISO Country Code">{a.countryCode}</Field>
              <Field label="Currency Country Code">{a.currency}</Field>
              <Field label="IATA Publication Currency">{a.currency}</Field>
              <Field label="Country Code ISO 3166" wide>{a.countryCode}</Field>
            </Section>

            <Section title="Time Zones">
              <Field label="Destination Name">{a.name}</Field>
              <Field label="Destination Code">{txt(a.destinationCode)}</Field>
              <Field label="GMT difference">{formatGmtOffset(a.gmtOffsetHours)}</Field>
              <Field label="Summer time">{hasSummer ? `${a.summerTimeHours} Hr.` : '0 Hr.'}</Field>
              {hasSummer ? (
                <>
                  <Field label="Summer time start date (LT)">{long(a.summerStart)}</Field>
                  <Field label="Summer time end date (LT)">{long(a.summerEnd)}</Field>
                </>
              ) : (
                <div className="ad-note wide">
                  <i className="fa-regular fa-sun" /> No daylight saving time scheduled for this destination
                </div>
              )}
              <div className="ad-tz wide">
                <table className="table-app">
                  <thead>
                    <tr>
                      <th>Time difference GMT</th>
                      <th>Summer time difference</th>
                      <th>Summer time start date (LT)</th>
                      <th>Summer time end date (LT)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>{formatGmtOffset(a.gmtOffsetHours)}</td>
                      <td>{hasSummer ? `${a.summerTimeHours} Hr.` : '0 Hr.'}</td>
                      <td>{hasSummer ? long(a.summerStart) : 'N/A'}</td>
                      <td>{hasSummer ? long(a.summerEnd) : 'N/A'}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </Section>

            <Section title="Additional Information">
              <Field label="ICAO Code">{a.icaoCode || 'N/A'}</Field>
              <Field label="Terminals">{txt(a.terminals)}</Field>
              <Field label="Runways">{txt(a.runways)}</Field>
              <Field label="Daily Flights">{txt(a.avgDailyFlights)}</Field>
              <Field label="Passenger Capacity">{txt(a.passengerCapacity)}</Field>
              <Field label="Last Renovation">{txt(a.lastRenovation)}</Field>
              <Field label="Contact Phone">{txt(a.contactPhone)}</Field>
              <Field label="Website">{txt(a.website)}</Field>
            </Section>
          </>
        )}
      </div>
    </aside>
  )
}
