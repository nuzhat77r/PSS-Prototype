import { crudApi, crudHooks } from './crud'
import type * as S from './schema'

/** One entry per Pricing collection: client + hooks + the history `entity` name. */
export const passengerTypes = crudHooks(crudApi<S.PassengerTypeOut, S.PassengerTypeIn>('/passenger-types'))
export const exchangeRates = crudHooks(crudApi<S.ExchangeRateOut, S.ExchangeRateIn>('/exchange-rates'))
export const currencyRestrictions = crudHooks(crudApi<S.RestrictionOut, S.RestrictionIn>('/currency-restrictions'))
export const posCurrencies = crudHooks(crudApi<S.PosCurrencyOut, S.PosCurrencyIn>('/pos-currencies'))
export const fareSeasons = crudHooks(crudApi<S.SeasonOut, S.SeasonIn>('/fare-seasons'))
export const timeLimitTemplates = crudHooks(crudApi<S.TemplateOut, S.TemplateIn>('/time-limit-templates'), ['/fare-classes'])
export const rules = crudHooks(crudApi<S.RuleOut, S.RuleIn>('/rules'), ['/fare-classes'])
export const fareClasses = crudHooks(crudApi<S.FareClassOut, S.FareClassIn>('/fare-classes'), ['/rules', '/tax-exemptions'])
export const fares = crudHooks(crudApi<S.FareOut, S.FareIn>('/fares'))
export const addOns = crudHooks(crudApi<S.AddOnOut, S.AddOnIn>('/add-ons'))
export const taxes = crudHooks(crudApi<S.TaxOut, S.TaxIn>('/taxes'))
export const penalties = crudHooks(crudApi<S.PenaltyOut, S.PenaltyIn>('/penalties'))
export const penaltyWaivers = crudHooks(crudApi<S.WaiverOut, S.WaiverIn>('/penalty-waivers'))
export const webClasses = crudHooks(crudApi<S.WebClassOut, S.WebClassIn>('/web-classes'))
export const promoCodes = crudHooks(crudApi<S.PromoOut, S.PromoIn>('/promo-codes'), ['/web-classes'])
export const tourCodes = crudHooks(crudApi<S.TourCodeOut, S.TourCodeIn>('/tour-codes'))
export const ancillaries = crudHooks(crudApi<S.AncillaryOut, S.AncillaryIn>('/ancillaries'))
export const otherServices = crudHooks(crudApi<S.OtherServiceOut, S.OtherServiceIn>('/other-services'))

/** History `entity` values written by the API (GET /history?entity=…). */
export const HISTORY_ENTITIES: Record<string, string> = {
  'fare-class': 'Fare classes',
  rule: 'Rules',
  'time-limit-template': 'Time limit templates',
  'web-class': 'Web classes',
  'promo-code': 'Promo codes',
  'fare-season': 'Fare seasons',
  fare: 'Fares',
  'add-on': 'Add-ons',
  tax: 'Taxes',
  'tax-exemption': 'Tax exemptions',
  penalty: 'Penalties',
  'penalty-waiver': 'Penalty waivers',
  'exchange-rate': 'Exchange rates',
  'currency-restriction': 'Currency restrictions',
  'pos-currency': 'POS currencies',
  'passenger-type': 'Passenger types',
  'tour-code': 'Tour codes',
  'ancillary-price': 'Ancillary prices',
  'other-service': 'Other services',
  seed: 'Seed',
}
