import { useState, type ReactNode } from 'react'
import type { CityPair, CityPairInput, IdDocument } from '@/api/types'
import { useToast } from '@/components/Toast'
import { useAirportOptions } from '@/features/operating-airports/useAirportOptions'
import { fieldErrors } from '@/utils/apiErrors'
import { APIS_PROFILES, CHECK_IN_AREAS, cityPairHooks, ID_DOCUMENTS, KM_TO_MILES, LANGUAGES, routeText } from './cityPairMeta'

interface Props {
  row?: CityPair
  onClose: () => void
}

const blank: CityPairInput = {
  origin: '', connection: null, destination: '',
  departureTerminal: '', connectionTerminal: '', arrivalTerminal: '', checkInArea: '',
  level: 1, distanceKm: 0, mpm: null, tpm: null, ffpMiles: 0, apis: 'Not Activated',
  idCardMandatory: false, displayedIdCard: 'All', dobMandatory: false, nationalityMandatory: false, legUsedForInterline: false,
  commentDisplay: { searchCriteria: true, searchResults: true, eTicket: true }, language: 'English', message: '', status: 'active',
}

/** "Create or modify a city pair" panel (the prototype's form, saved to the API). */
export function CityPairForm({ row, onClose }: Props) {
  const init = row ?? blank
  const [v, setV] = useState<CityPairInput>(() => {
    const { id: _id, market: _m, distanceMiles: _d, createdAt: _c, updatedAt: _u, updatedBy: _b, ...rest } = { ...(init as CityPair) }
    return rest as CityPairInput
  })
  // Numeric fields are edited as text so they can be emptied.
  const [nums, setNums] = useState({
    level: String(init.level),
    distanceKm: init.distanceKm ? String(init.distanceKm) : '',
    mpm: init.mpm?.toString() ?? '',
    tpm: init.tpm?.toString() ?? '',
    ffpMiles: String(init.ffpMiles),
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = cityPairHooks.useSave()
  const toast = useToast()
  const airports = useAirportOptions()

  const set = <K extends keyof CityPairInput>(k: K, val: CityPairInput[K]) => {
    setV((s) => ({ ...s, [k]: val }))
    setErrors((e) => ({ ...e, [k]: '' }))
  }
  const setNum = (k: keyof typeof nums, val: string) => {
    setNums((s) => ({ ...s, [k]: val }))
    setErrors((e) => ({ ...e, [k]: '' }))
  }

  // Airports offered: operating (active) airports, plus the record's current ones even if deactivated since.
  const current = [row?.origin, row?.connection, row?.destination].filter(Boolean) as string[]
  const codes = [...airports.byCode.values()].filter((a) => a.status === 'active' || current.includes(a.iataCode)).sort((a, b) => a.iataCode.localeCompare(b.iataCode))
  const label = (a: { iataCode: string; city: string }) => `${a.iataCode} - ${a.city}`

  const km = parseFloat(nums.distanceKm)
  const miles = Number.isFinite(km) ? String(Math.round(km * KM_TO_MILES)) : ''
  const countries = new Set([v.origin, v.connection, v.destination].filter(Boolean).map((c) => airports.byCode.get(c!)?.countryCode))
  const market = v.origin && v.destination ? (countries.size === 1 ? 'Domestic' : 'International') : row?.market ?? ''

  const submit = () => {
    const local: Record<string, string> = {}
    if (!v.origin) local.origin = 'Departure airport is required'
    if (!v.destination) local.destination = 'Arrival airport is required'
    if (nums.distanceKm === '') local.distanceKm = 'Distance is required'
    if (Object.keys(local).length) {
      setErrors(local)
      return toast.error('Please fill in all required fields')
    }
    const opt = (s: string) => (s.trim() === '' ? null : Number(s))
    const input: CityPairInput = { ...v, level: Number(nums.level), distanceKm: Number(nums.distanceKm), mpm: opt(nums.mpm), tpm: opt(nums.tpm), ffpMiles: Number(nums.ffpMiles || 0) }
    save.mutate(
      { id: row?.id, input },
      {
        onSuccess: (saved) => {
          toast.success(`${routeText(saved)} ${row ? 'updated' : 'created'}`)
          onClose()
        },
        onError: (err) => {
          const fe = fieldErrors(err)
          if (fe) {
            setErrors(fe)
            toast.error(Object.values(fe)[0] || err.message)
          } else toast.error(err.message)
        },
      },
    )
  }

  const err = (k: string) => errors[k] && <div className="ua-err">{errors[k]}</div>
  const airportSelect = (key: 'origin' | 'connection' | 'destination', id: string, required: boolean) => (
    <select className="form-select" id={id} required={required} value={v[key] ?? ''} onChange={(e) => set(key, (e.target.value || (key === 'connection' ? null : '')) as never)}>
      <option value="">Nothing selected</option>
      {codes.map((a) => <option key={a.iataCode} value={a.iataCode}>{label(a)}</option>)}
    </select>
  )
  const row2 = (a: ReactNode, b: ReactNode) => <div className="form-row-compact">{a}{b}</div>
  const terminal = (key: 'departureTerminal' | 'connectionTerminal' | 'arrivalTerminal', id: string, text: string) => (
    <div className="form-field">
      <label htmlFor={id}>{text}</label>
      <input type="text" className="form-control" id={id} placeholder="Optional" value={v[key]} onChange={(e) => set(key, e.target.value)} />
    </div>
  )

  return (
    <div className="form-section" id="formSection">
      <div className="form-header">
        <h3 className="form-title">{row ? 'Edit City Pair' : 'Add New City Pair'}</h3>
        <div className="form-header-actions">
          <button type="button" className="btn btn-outline-custom" style={{ padding: '8px 16px' }} onClick={onClose} disabled={save.isPending}>Cancel</button>
          <button type="button" className="btn btn-primary-custom" style={{ padding: '8px 16px' }} onClick={submit} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save Changes'}</button>
        </div>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); submit() }} noValidate>
        {row2(
          <div className="form-field">
            <label htmlFor="departureAirport">Departure airport *</label>
            {airportSelect('origin', 'departureAirport', true)}
            {err('origin')}
          </div>,
          terminal('departureTerminal', 'departureTerminal', 'Departure terminal'),
        )}
        {row2(
          <div className="form-field">
            <label htmlFor="arrivalAirport">Arrival airport *</label>
            {airportSelect('destination', 'arrivalAirport', true)}
            {err('destination')}
          </div>,
          terminal('arrivalTerminal', 'arrivalTerminal', 'Arrival terminal'),
        )}
        {row2(
          <div className="form-field">
            <label htmlFor="connectingAirport">Connecting airport</label>
            {airportSelect('connection', 'connectingAirport', false)}
            {err('connection')}
          </div>,
          terminal('connectionTerminal', 'connectingTerminal', 'Connecting terminal'),
        )}
        {row2(
          <div className="form-field">
            <label htmlFor="checkinArea">Check-in area</label>
            <select className="form-select" id="checkinArea" value={v.checkInArea} onChange={(e) => set('checkInArea', e.target.value)}>
              <option value="">Nothing selected</option>
              {CHECK_IN_AREAS.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>,
          <div className="form-field">
            <label htmlFor="level">Level</label>
            <input type="number" className="form-control" id="level" placeholder="Enter level (1-999)" min={1} max={999} value={nums.level} onChange={(e) => setNum('level', e.target.value)} />
            {err('level')}
          </div>,
        )}
        {row2(
          <div className="form-field">
            <label htmlFor="distanceKm">Distance (Km) *</label>
            <input type="number" className="form-control" id="distanceKm" placeholder="Enter distance in kilometers" step="0.01" min={0} value={nums.distanceKm} onChange={(e) => setNum('distanceKm', e.target.value)} />
            {err('distanceKm')}
          </div>,
          <div className="form-field">
            <label htmlFor="distanceMiles">Distance (Miles)</label>
            <input type="number" className="form-control" id="distanceMiles" placeholder="Auto-calculated" readOnly value={miles} />
          </div>,
        )}
        {row2(
          <div className="form-field">
            <label htmlFor="mpm">MPM</label>
            <input type="number" className="form-control" id="mpm" placeholder="Enter MPM" step="1" min={0} value={nums.mpm} onChange={(e) => setNum('mpm', e.target.value)} />
            {err('mpm')}
          </div>,
          <div className="form-field">
            <label htmlFor="tpm">TPM</label>
            <input type="number" className="form-control" id="tpm" placeholder="Enter TPM" step="1" min={0} value={nums.tpm} onChange={(e) => setNum('tpm', e.target.value)} />
            {err('tpm')}
          </div>,
        )}
        {row2(
          <div className="form-field">
            <label htmlFor="market">Market *</label>
            {/* Derived by the server from the airports' countries. */}
            <select className="form-select" id="market" value={market} disabled title="Set automatically from the airports' countries" onChange={() => undefined}>
              <option value="">Select Market</option>
              <option value="Domestic">Domestic</option>
              <option value="International">International</option>
            </select>
          </div>,
          <div className="form-field">
            <label htmlFor="apisActivated">APIS Activated *</label>
            <select className="form-select" id="apisActivated" value={v.apis} onChange={(e) => set('apis', e.target.value)}>
              <option value="Not Activated">Not Activated</option>
              {APIS_PROFILES.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
            {err('apis')}
          </div>,
        )}

        <div className="ffp-miles-row">
          <div className="ffp-miles-label">FFP Miles</div>
          <div className="ffp-miles-input">
            <input type="number" className="form-control" id="ffpMiles" placeholder="Enter FFP Miles" step="1" min={0} value={nums.ffpMiles} onChange={(e) => setNum('ffpMiles', e.target.value)} />
            {err('ffpMiles')}
          </div>
        </div>

        <div className="checkbox-group">
          <div className="id-card-row">
            <div className="checkbox-group-title"><i className="fa-solid fa-id-card" /> ID Card Options</div>
            <div className="id-card-options">
              <div className="id-card-checkbox">
                <input type="checkbox" id="idCardMandatory" checked={v.idCardMandatory} onChange={(e) => set('idCardMandatory', e.target.checked)} />
                <label htmlFor="idCardMandatory">ID card mandatory</label>
              </div>
              <div className="id-card-dropdown">
                <label htmlFor="displayedIdCard">Displayed ID card:</label>
                <select id="displayedIdCard" value={v.displayedIdCard} onChange={(e) => set('displayedIdCard', e.target.value as IdDocument)}>
                  {ID_DOCUMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="checkbox-group">
          <div className="passenger-info-group">
            <div className="checkbox-group-title"><i className="fa-solid fa-user" /> Passenger Information</div>
            <div className="passenger-options">
              <div className="passenger-checkbox">
                <input type="checkbox" id="dobMandatory" checked={v.dobMandatory} onChange={(e) => set('dobMandatory', e.target.checked)} />
                <label htmlFor="dobMandatory">Passenger date of birth mandatory</label>
              </div>
              <div className="passenger-checkbox">
                <input type="checkbox" id="nationalityMandatory" checked={v.nationalityMandatory} onChange={(e) => set('nationalityMandatory', e.target.checked)} />
                <label htmlFor="nationalityMandatory">Nationality mandatory</label>
              </div>
            </div>
          </div>
        </div>

        <div className="checkbox-group">
          <div className="interline-group">
            <div className="checkbox-group-title"><i className="fa-solid fa-link" /> Interline Options</div>
            <div className="interline-checkbox">
              <input type="checkbox" id="legUsedForInterline" checked={v.legUsedForInterline} onChange={(e) => set('legUsedForInterline', e.target.checked)} />
              <label htmlFor="legUsedForInterline">Leg used for Interline (SSIM Import)</label>
            </div>
          </div>
        </div>

        <div className="checkbox-group">
          <div className="display-comment-group">
            <div className="checkbox-group-title"><i className="fa-solid fa-eye" /> Display Comment</div>
            <div className="display-comment-options">
              {([['searchCriteria', 'Search criteria'], ['searchResults', 'Search results'], ['eTicket', 'e-Ticket']] as const).map(([k, l]) => (
                <div className="display-comment-checkbox" key={k}>
                  <input type="checkbox" id={`display-${k}`} checked={v.commentDisplay[k]} onChange={(e) => set('commentDisplay', { ...v.commentDisplay, [k]: e.target.checked })} />
                  <label htmlFor={`display-${k}`}>{l}</label>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="checkbox-group">
          <div className="checkbox-group-title"><i className="fa-solid fa-language" /> Language &amp; Message</div>
          <div className="language-group">
            <div className="language-field">
              <label htmlFor="language">Language:</label>
              <select id="language" value={v.language} onChange={(e) => set('language', e.target.value)}>
                {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
            <div className="message-field">
              <label htmlFor="message">Message:</label>
              <textarea id="message" placeholder="Enter message" className="form-control" maxLength={500} value={v.message} onChange={(e) => set('message', e.target.value)} />
              {err('message')}
            </div>
          </div>
        </div>

        <div className="created-info">
          <i className="fa-solid fa-info-circle" />
          <span>
            {row ? `Updated on the ${new Date(row.updatedAt).toLocaleDateString('en-GB')} by ${row.updatedBy}` : `Created on the ${new Date().toLocaleDateString('en-GB')} by Admin User`}
          </span>
        </div>
      </form>
    </div>
  )
}
