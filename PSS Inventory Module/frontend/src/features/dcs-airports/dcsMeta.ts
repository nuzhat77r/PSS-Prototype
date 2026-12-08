import { dcsAirportsApi } from '@/api/endpoints'
import { crudHooks } from '@/api/crud'
import type { ConnectionKind, DcsAirport, DcsAirportFilters, DcsAirportInput, ExternalDcs } from '@/api/types'

export const DCS_ENTITY = 'dcs-airport'
export const dcsHooks = crudHooks<DcsAirport, DcsAirportInput, DcsAirportFilters>(DCS_ENTITY, dcsAirportsApi)

export const EXTERNAL_DCS_LABEL: Record<ExternalDcs, string> = { NONE: 'None (internal)', ALTEA: 'Altea', QUICK_DCS: 'Quick DCS' }

export const CONNECTION_LABEL: Record<ConnectionKind, string> = {
  domDom: 'Domestic → Domestic',
  intlDom: 'International → Domestic',
  domIntl: 'Domestic → International',
  intlIntl: 'International → International',
}

export const DEFAULT_DCS: DcsAirportInput = {
  airportCode: '', status: 'active', externalDcs: 'NONE', showInAgency: false,
  typeBAddress1: '', typeBAddress2: '', typeBAddressMan: '', email: '',
  pnlTimeLimitMin: 1440, adlTimeLimitMin: 30, multipleAdl: false, autoReloadPnl: false, pnlCapitalLetters: true,
  orderByClassOfService: false, allowSpaceInNames: false, sendSsrDoc: true, priorityToMvt: true,
  palTimeLimitMin: 0, calTimeLimitMin: 0, palTypeBAddress1: '', palTypeBAddress2: '', palTypeBAddressMan: '', palEmail: '',
  startCheckinMin: 180, endCheckinMin: 60, startBoardingMin: 45, endBoardingMin: 15, airportControlTimeMin: 200,
  departureTerminal: '', arrivalTerminal: '', classicBoarding: true, barcodeReader: true, realWeight: false, allowGoShow: false, goShowLimitDays: 180,
  connectionTimes: { domDom: { min: 30, max: 1440 }, intlDom: { min: 60, max: 1440 }, domIntl: { min: 90, max: 1440 }, intlIntl: { min: 60, max: 1440 } },
  bagTag: 'automated', groupCheckin: false, samePnrOnly: false, authorizeThroughCheckin: false, specialBaggageCounter: false, groupBaggagePooling: false, excessBaggagePayment: true,
  apisContactName: '', apisPhone: '', apisEmail: '',
  salesClosingBoMin: 2, salesClosingExtranetMin: 2, salesClosingWebMin: 2, salesClosingGdsMin: 2,
}
