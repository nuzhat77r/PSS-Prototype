import type { ReactNode } from 'react'
import type { OperatingAirport } from '@/api/types'
import { StatusBadge } from '@/components/Badges'
import { formatDate, formatNumber } from '@/utils/format'

/** "+5:45" style offset from fractional hours. */
export function formatGmtOffset(hours: number): string {
  const sign = hours < 0 ? '−' : '+'
  const abs = Math.abs(hours)
  const h = Math.floor(abs)
  const m = Math.round((abs - h) * 60)
  return `GMT ${sign}${h}${m ? `:${String(m).padStart(2, '0')}` : ''}`
}

const orDash = (v: ReactNode) => (v === null || v === undefined || v === '' ? <span className="text-muted">—</span> : v)
const withUnit = (v: number | null, unit: string) => (v === null ? null : `${formatNumber(v)} ${unit}`)

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`ad-field${wide ? ' wide' : ''}`}>
      <div className="ad-label">{label}</div>
      <div className="ad-value">{orDash(children)}</div>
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
  onClose: () => void
  onToggleStatus: (airport: OperatingAirport) => void
}

export function AirportDetailPanel({ airport, loading, onClose, onToggleStatus }: AirportDetailPanelProps) {
  const hasDst = !!airport && airport.summerTimeHours > 0

  return (
    <aside className="panel airport-detail" aria-label="Airport details">
      <header className="ad-header">
        <div>
          <h2 className="ad-title">{airport ? airport.name : 'Loading…'}</h2>
          {airport && (
            <p className="ad-subtitle">
              {airport.category} airport serving {airport.city}, {airport.country}
            </p>
          )}
        </div>
        <button className="action-btn" onClick={onClose} aria-label="Close details" title="Close">
          <i className="fa-solid fa-xmark" />
        </button>
      </header>

      <div className="ad-body">
        {loading || !airport ? (
          <div className="skeleton" style={{ height: 320 }} />
        ) : (
          <>
            <Section title="Destination Airport">
              <Field label="Airport Code">{`${airport.iataCode} (${airport.countryCode})`}</Field>
              <Field label="City">{airport.city}</Field>
              <Field label="Country">{airport.country}</Field>
              <Field label="Status">
                <StatusBadge status={airport.status} inactiveLabel="Deactivated" onClick={() => onToggleStatus(airport)} />
              </Field>
            </Section>

            <Section title="Geographic Coordinates">
              <Field label="Latitude">{airport.latitude}</Field>
              <Field label="Longitude">{airport.longitude}</Field>
              <Field label="Altitude">{withUnit(airport.altitudeM, 'm')}</Field>
              <Field label="Fly Over Altitude">{withUnit(airport.flyOverAltitudeFt, 'ft')}</Field>
              <Field label="Runway Length">{withUnit(airport.runwayLengthM, 'm')}</Field>
              <Field label="Terminal Area">{withUnit(airport.terminalAreaSqm, 'sqm')}</Field>
            </Section>

            <Section title="IATA Code & ISO Country Code">
              <Field label="IATA Code">{airport.iataCode}</Field>
              <Field label="ICAO Code">{airport.icaoCode}</Field>
              <Field label="Country Code (ISO 3166)">{airport.countryCode}</Field>
              <Field label="Currency (IATA publication)">{airport.currency}</Field>
            </Section>

            <Section title="Time Zone">
              <Field label="Destination Code">{airport.destinationCode}</Field>
              <Field label="GMT Difference">{formatGmtOffset(airport.gmtOffsetHours)}</Field>
              <Field label="Summer Time">{hasDst ? `+${airport.summerTimeHours} hr` : 'Not observed'}</Field>
              {hasDst ? (
                <>
                  <Field label="Summer Time Start (LT)">{airport.summerStart && formatDate(airport.summerStart)}</Field>
                  <Field label="Summer Time End (LT)">{airport.summerEnd && formatDate(airport.summerEnd)}</Field>
                </>
              ) : (
                <div className="ad-note wide">
                  <i className="fa-regular fa-sun" /> No daylight saving time scheduled for this destination
                </div>
              )}
            </Section>

            <Section title="Additional Information">
              <Field label="Category">{airport.category}</Field>
              <Field label="Hub For">{airport.hubFor.length ? airport.hubFor.join(', ') : null}</Field>
              <Field label="Terminals">{airport.terminals}</Field>
              <Field label="Runways">{airport.runways}</Field>
              <Field label="Avg Daily Flights">{airport.avgDailyFlights}</Field>
              <Field label="Passenger Capacity">{airport.passengerCapacity}</Field>
              <Field label="Last Renovation">{airport.lastRenovation}</Field>
              <Field label="Contact Phone">{airport.contactPhone}</Field>
              <Field label="Website" wide>
                {airport.website && (
                  <a href={`https://${airport.website.replace(/^https?:\/\//, '')}`} target="_blank" rel="noreferrer">
                    {airport.website}
                  </a>
                )}
              </Field>
            </Section>
          </>
        )}
      </div>
    </aside>
  )
}
