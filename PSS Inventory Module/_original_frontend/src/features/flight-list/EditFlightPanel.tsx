import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { aircraftConfigsApi } from '@/api/endpoints'
import type { DatedFlight } from '@/api/types'
import { SearchableSelect } from '@/components/SearchableSelect'
import { SidePanel } from '@/components/SidePanel'
import { useToast } from '@/components/Toast'
import { ApiError } from '@/api/client'
import { fieldErrors } from '@/utils/apiErrors'
import { blockError, formatBlock, TIME_RE, utcBlockMinutes } from '@/utils/schedule'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { dayLabel, routeText, useUpdateFlight } from './hooks'

/** Per-date change: swap aircraft (checked against bookings per cabin) and/or retime legs. */
export function EditFlightPanel({ flight, onClose }: { flight: DatedFlight; onClose: () => void }) {
  const [reg, setReg] = useState(flight.aircraftRegistration)
  // departureDayOffset (first leg only): 1 = departs the day after this flight's date. Always sent, so a next-day
  // departure stays one when only the aircraft changes.
  const [times, setTimes] = useState(flight.legs.map((l) => ({ departureTime: l.departureTime, arrivalTime: l.arrivalTime, arrivalDayOffset: l.arrivalDayOffset, departureDayOffset: l.departureDayOffset || 0 })))
  const [remarks, setRemarks] = useState('')
  // Block time in UTC on this flight's date, as the backend checks it (time zones differ between airports).
  const airports = useAirportOptions()
  const blocks = useMemo(() => {
    const ok = times.every((t) => TIME_RE.test(t.departureTime) && TIME_RE.test(t.arrivalTime))
    return ok ? utcBlockMinutes(flight.legs.map((l, i) => ({ ...l, ...times[i] })), flight.date, (c) => airports.byCode.get(c)) : times.map(() => null)
  }, [times, flight.legs, flight.date, airports.byCode])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const mut = useUpdateFlight()
  const toast = useToast()
  const fleet = useQuery({ queryKey: ['aircraft-config', 'list', { pageSize: 1000 }], queryFn: () => aircraftConfigsApi.list({ pageSize: 1000 }) })

  const options = useMemo(
    () => (fleet.data?.items ?? []).map((a) => ({ value: a.registration, label: a.registration, hint: `${a.aircraftType} · ${a.totalSeats} seats${a.status === 'active' ? '' : ' (deactivated)'}`, disabled: a.status !== 'active' })),
    [fleet.data],
  )
  const target = fleet.data?.items.find((a) => a.registration === reg)
  // Client-side preview of the server's fit check.
  const fit = flight.cabins.map((c) => {
    const cap = target ? (target.cabins.length ? (target.cabins.find((x) => x.cabinCode === c.cabinCode)?.seats ?? 0) : c.cabinCode === 'Y' ? target.totalSeats : 0) : c.capacity
    return { ...c, newCap: cap, ok: c.booked <= cap }
  })

  const submit = () => {
    if (!remarks.trim()) return setErrors({ remarks: 'Remarks are required' })
    mut.mutate(
      { id: flight.id, change: { aircraftRegistration: reg, legTimes: times, remarks } },
      {
        onSuccess: () => {
          toast.success(`${flight.flightNumber} ${flight.date} updated`)
          onClose()
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          if (fe) setErrors(fe)
          else toast.error(e instanceof ApiError ? e.message : String(e))
        },
      },
    )
  }

  return (
    <SidePanel
      title={`Edit ${flight.flightNumber} · ${dayLabel(flight.date)}`}
      subtitle={`${routeText(flight)} · changes apply to this date only`}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="btn-app btn-app-outline" onClick={onClose} disabled={mut.isPending}>Cancel</button>
          <button type="submit" className="btn-app btn-app-primary" disabled={mut.isPending}>{mut.isPending && <i className="fa-solid fa-spinner fa-spin" />} Save</button>
        </>
      }
    >
      <h3 className="form-section-title">Aircraft</h3>
      <div className="field">
        <label htmlFor="ef-ac">Aircraft</label>
        <SearchableSelect id="ef-ac" options={options} value={reg} onChange={(x) => { setReg(x); setErrors((e) => ({ ...e, aircraftRegistration: '' })) }} invalid={!!errors.aircraftRegistration} />
        {errors.aircraftRegistration && <div className="field-error">{errors.aircraftRegistration}</div>}
      </div>
      {reg !== flight.aircraftRegistration && (
        <table className="tl-table mb-3">
          <thead><tr><th>Cabin</th><th>Booked</th><th>Seats now</th><th>Seats on {reg}</th><th /></tr></thead>
          <tbody>
            {fit.map((c) => (
              <tr key={c.cabinCode} className={c.ok ? undefined : 'has-error'}>
                <td><strong>{c.cabinCode}</strong></td><td>{c.booked}</td><td>{c.capacity}</td><td>{c.newCap}</td>
                <td>{c.ok ? <i className="fa-solid fa-check text-success" /> : <span className="text-danger small"><i className="fa-solid fa-triangle-exclamation" /> {c.booked - c.newCap} too many</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h3 className="form-section-title">Times <small>local</small></h3>
      {flight.legs.map((l, i) => {
        const t = times[i]
        const block = blocks[i]
        const problem = blockError(block)
        return (
          <div key={i} className="leg-times">
            <strong>{l.origin} → {l.destination}</strong>
            <input aria-label={`Leg ${i + 1} departure`} type="time" className="input-app" value={t.departureTime} onChange={(e) => setTimes(times.map((x, n) => (n === i ? { ...x, departureTime: e.target.value } : x)))} />
            {i === 0 ? (
              <select aria-label="Leg 1 departure day" className="input-app" title="Departure day (the flight keeps its date)" value={t.departureDayOffset} onChange={(e) => setTimes(times.map((x, n) => (n === i ? { ...x, departureDayOffset: Number(e.target.value) } : x)))}>
                <option value={0}>Same day</option><option value={1}>Next day (+1)</option>
              </select>
            ) : <span className="text-muted small" title="Later legs follow the previous arrival">—</span>}
            <input aria-label={`Leg ${i + 1} arrival`} type="time" className="input-app" value={t.arrivalTime} onChange={(e) => setTimes(times.map((x, n) => (n === i ? { ...x, arrivalTime: e.target.value } : x)))} />
            <select aria-label={`Leg ${i + 1} arrival day`} className="input-app" value={t.arrivalDayOffset} onChange={(e) => setTimes(times.map((x, n) => (n === i ? { ...x, arrivalDayOffset: Number(e.target.value) } : x)))}>
              <option value={0}>+0</option><option value={1}>+1</option><option value={2}>+2</option>
            </select>
            <span className={`small ${problem ? 'text-danger' : 'text-muted'}`} title={problem || 'Block time (UTC)'}>{problem || (block !== null ? formatBlock(block) : '—')}</span>
            {errors[`legTimes.${i}`] && <div className="field-error" style={{ gridColumn: '1 / -1' }}>{errors[`legTimes.${i}`]}</div>}
          </div>
        )
      })}

      <div className="field mt-3">
        <label htmlFor="ef-remarks">Remarks *</label>
        <textarea id="ef-remarks" rows={2} className={`input-app textarea-app${errors.remarks ? ' is-invalid' : ''}`} value={remarks} onChange={(e) => { setRemarks(e.target.value); setErrors((x) => ({ ...x, remarks: '' })) }} placeholder="e.g. Aircraft swap due to AOG" />
        {errors.remarks && <div className="field-error">{errors.remarks}</div>}
      </div>
    </SidePanel>
  )
}
