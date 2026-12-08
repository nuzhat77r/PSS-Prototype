import type { ReactNode } from 'react'
import type { OperatingAirport } from '@/api/types'
import { formatNumber } from '@/utils/format'

/** "GMT +5:30 Hr." style offset from fractional hours (the prototype's wording). */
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

function Row({ a, b }: { a: [string, ReactNode]; b: [string, ReactNode] }) {
  return (
    <div className="detail-row">
      <div className="detail-item">
        <div className="detail-label">{a[0]}</div>
        <div className="detail-value-box">{a[1]}</div>
      </div>
      <div className="detail-item">
        <div className="detail-label">{b[0]}</div>
        <div className="detail-value-box">{b[1]}</div>
      </div>
    </div>
  )
}

const statusBadge = (a: OperatingAirport) => <span className={`status-badge ${a.status === 'active' ? 'status-active' : 'status-deactivated'}`}>{a.status === 'active' ? 'Active' : 'Deactivated'}</span>

/** The "Airport Configuration Details" body of the split view. */
export function AirportDetails({ airport: a }: { airport: OperatingAirport }) {
  const hasSummer = a.summerTimeHours > 0
  const summerText = `${a.summerTimeHours} Hr.`
  const gmt = formatGmtOffset(a.gmtOffsetHours)
  const iata = `${a.iataCode}(${a.countryCode})`
  return (
    <>
      <div className="info-card">
        <div className="ic-code"><i className="fa-solid fa-plane" />{a.iataCode}</div>
        <div className="ic-body">
          <h4>{a.name}</h4>
          <p>{a.category} airport serving {a.city}, {a.country}.</p>
          <div className="ic-tags">
            <span><i className="fa-solid fa-location-dot" />{a.city}, {a.country}</span>
            <span><i className="fa-solid fa-layer-group" />{a.category}</span>
            <span className={a.status === 'active' ? 'ic-ok' : 'ic-off'}><i className="fa-solid fa-circle" />{a.status === 'active' ? 'Active' : 'Deactivated'}</span>
          </div>
        </div>
      </div>

      <div className="detail-section">
        <h3 className="section-title">Destination Airport</h3>
        <Row a={['Airport Code', `${iata} / ${a.iataCode}`]} b={['City', a.city]} />
        <Row a={['Country', a.country]} b={['Status', statusBadge(a)]} />
      </div>

      <div className="section-divider" />

      <div className="detail-section">
        <h3 className="section-title">Geographic Coordinates</h3>
        <Row a={['Latitude', txt(a.latitude)]} b={['Longitude', txt(a.longitude)]} />
        <Row a={['Altitude', num(a.altitudeM, ' Meters')]} b={['Fly Over Altitude', num(a.flyOverAltitudeFt, ' Feet')]} />
        <Row a={['Runway Length', num(a.runwayLengthM, ' meters')]} b={['Terminal Area', num(a.terminalAreaSqm, ' sqm')]} />
      </div>

      <div className="section-divider" />

      <div className="detail-section">
        <h3 className="section-title">IATA Code &amp; ISO Country Code</h3>
        <Row a={['IATA Code', a.iataCode]} b={['ISO Country Code', a.countryCode]} />
        <Row a={['Currency Country Code', a.currency]} b={['IATA Publication Currency', a.currency]} />
        <div className="detail-row-single">
          <div className="detail-item-single">
            <div className="detail-label-single">Country Code ISO 3166</div>
            <div className="detail-value-box-single">{a.countryCode}</div>
          </div>
        </div>
      </div>

      <div className="section-divider" />

      <div className="detail-section">
        <h3 className="section-title">Time Zones</h3>
        <Row a={['Destination Name', a.name]} b={['Destination Code', txt(a.destinationCode)]} />
        <Row a={['GMT difference', gmt]} b={['Summer time', hasSummer ? summerText : '0 Hr.']} />
        {hasSummer ? (
          <Row a={['Summer time start date (LT)', long(a.summerStart)]} b={['Summer time end date (LT)', long(a.summerEnd)]} />
        ) : (
          <div className="no-daylight-box">
            <div className="no-daylight-text">No daylight saving time scheduled for this destination</div>
          </div>
        )}
        <div style={{ marginTop: 20 }}>
          <table className="timezone-table">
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
                <td>{gmt}</td>
                <td>{hasSummer ? summerText : '0 Hr.'}</td>
                <td>{hasSummer ? long(a.summerStart) : 'N/A'}</td>
                <td>{hasSummer ? long(a.summerEnd) : 'N/A'}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="section-divider" />

      <div className="detail-section">
        <h3 className="section-title">Additional Information</h3>
        <Row a={['ICAO Code', a.icaoCode || 'N/A']} b={['Terminals', txt(a.terminals)]} />
        <Row a={['Runways', txt(a.runways)]} b={['Daily Flights', txt(a.avgDailyFlights)]} />
        <Row a={['Passenger Capacity', txt(a.passengerCapacity)]} b={['Last Renovation', txt(a.lastRenovation)]} />
        <Row a={['Contact Phone', txt(a.contactPhone)]} b={['Website', txt(a.website)]} />
      </div>
    </>
  )
}
