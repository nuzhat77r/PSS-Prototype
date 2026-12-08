import type { Ancillary, AncillaryAttributes, AncillaryCategory, AncillaryInput, AncillaryKind, LoyaltyTier, PassengerTypeCode } from '@/api/types'

// Ancillary catalogue rules, shared by the product form and the mock server.

type Option<V extends string = string> = { value: V; label: string }

export const CURRENCIES: Option[] = [
  { value: 'BDT', label: 'BDT – Bangladeshi Taka' },
  { value: 'USD', label: 'USD – US Dollar' },
  { value: 'AED', label: 'AED – UAE Dirham' },
  { value: 'SAR', label: 'SAR – Saudi Riyal' },
  { value: 'KWD', label: 'KWD – Kuwaiti Dinar' },
  { value: 'QAR', label: 'QAR – Qatari Riyal' },
  { value: 'THB', label: 'THB – Thai Baht' },
  { value: 'MYR', label: 'MYR – Malaysian Ringgit' },
  { value: 'INR', label: 'INR – Indian Rupee' },
  { value: 'PKR', label: 'PKR – Pakistani Rupee' },
  { value: 'GBP', label: 'GBP – British Pound' },
  { value: 'TRY', label: 'TRY – Turkish Lira' },
]
const CURRENCY_CODES = new Set(CURRENCIES.map((c) => c.value))

export const PASSENGER_TYPES: Option<PassengerTypeCode>[] = [
  { value: 'ADT', label: 'Adult' },
  { value: 'CHD', label: 'Child' },
  { value: 'INF', label: 'Infant' },
  { value: 'HAJ', label: 'Hajj passenger' },
  { value: 'MLD', label: 'Maldivian citizen' },
]

export const LOYALTY_TIERS: LoyaltyTier[] = ['Silver', 'Gold', 'Platinum', 'Titanium']

/** Suggested tags, grouped. Tags are free keywords; these are only suggestions. */
export const TAG_SUGGESTIONS: Record<string, string[]> = {
  General: ['Popular', 'Best Value', 'New', 'Seasonal', 'Exclusive', 'Bundle'],
  'Passenger type': ['Economy', 'Business', 'First Class', 'Children', 'Infant', 'Family'],
  Route: ['Domestic', 'International', 'Short Haul', 'Long Haul'],
  'Diet / allergen': ['Halal', 'Kosher', 'Vegetarian', 'Vegan', 'Gluten-Free', 'Dairy-Free', 'Low Sodium', 'Low Fat', 'Low Sugar', 'High Protein'],
  Comfort: ['Legroom', 'Window', 'Quiet', 'Aisle', 'Sleep', 'Wellness'],
  Retail: ['Duty-Free', 'Luxury', 'Branded', 'Gift', 'Artisan', 'Souvenir'],
}
export const MAX_TAGS = 12

export interface AttributeField {
  key: keyof AncillaryAttributes
  label: string
  type: 'select' | 'int' | 'text' | 'airports'
  options?: Option[]
  /** Needed before the product can be active. */
  required?: boolean
  min?: number
  max?: number
  unit?: string
  icon: string
}

const opts = (...pairs: [string, string][]): Option[] => pairs.map(([value, label]) => ({ value, label }))

export const KIND_FIELDS: Record<AncillaryKind, AttributeField[]> = {
  baggage: [
    { key: 'weightKg', label: 'Weight', type: 'int', required: true, min: 1, max: 50, unit: 'kg', icon: 'fa-weight-hanging' },
    { key: 'maxPieces', label: 'Max pieces per passenger', type: 'int', min: 1, max: 5, icon: 'fa-suitcase' },
    { key: 'routeType', label: 'Route type', type: 'select', options: opts(['ALL', 'All routes'], ['DOMESTIC', 'Domestic'], ['INTERNATIONAL', 'International']), icon: 'fa-plane' },
  ],
  meal: [
    { key: 'mealType', label: 'Meal type', type: 'select', required: true, options: opts(['HOT', 'Hot meal'], ['COLD', 'Cold meal'], ['SNACK', 'Snack'], ['BEVERAGE', 'Beverage']), icon: 'fa-fire' },
    { key: 'allergens', label: 'Allergens', type: 'text', icon: 'fa-triangle-exclamation' },
    { key: 'calories', label: 'Calories', type: 'int', min: 0, max: 3000, unit: 'kcal', icon: 'fa-bolt' },
  ],
  retail: [{ key: 'deliveryType', label: 'Delivery', type: 'select', required: true, options: opts(['ONBOARD', 'Onboard delivery'], ['PRE_ORDER', 'Pre-order'], ['COUNTER', 'Counter pick-up']), icon: 'fa-box' }],
  priority: [
    {
      key: 'serviceType',
      label: 'Service type',
      type: 'select',
      required: true,
      options: opts(['CHECK_IN', 'Priority check-in'], ['BOARDING', 'Priority boarding'], ['FAST_TRACK_IMMIGRATION', 'Fast-track immigration'], ['FAST_TRACK_SECURITY', 'Fast-track security'], ['BUNDLE', 'Full bundle']),
      icon: 'fa-crown',
    },
    { key: 'airports', label: 'Airports (empty = all)', type: 'airports', icon: 'fa-location-dot' },
  ],
  wifi: [
    { key: 'wifiDuration', label: 'Duration', type: 'select', required: true, options: opts(['ONE_HOUR', '1 hour'], ['THREE_HOURS', '3 hours'], ['FULL_FLIGHT', 'Full flight']), icon: 'fa-clock' },
    { key: 'dataLimit', label: 'Data limit', type: 'text', icon: 'fa-database' },
    { key: 'speedTier', label: 'Speed tier', type: 'select', options: opts(['BASIC', 'Basic browsing'], ['STANDARD', 'Standard'], ['PREMIUM', 'Premium / streaming']), icon: 'fa-gauge-high' },
  ],
  lounge: [
    { key: 'loungeClass', label: 'Lounge class', type: 'select', required: true, options: opts(['ECONOMY', 'Economy lounge'], ['BUSINESS', 'Business lounge'], ['FIRST', 'First class'], ['VIP', 'VIP exclusive']), icon: 'fa-martini-glass' },
    { key: 'accessDuration', label: 'Access', type: 'select', options: opts(['THREE_HOURS', 'Up to 3 hours'], ['UNTIL_DEPARTURE', 'Until departure'], ['FULL_DAY', 'Full day']), icon: 'fa-clock' },
  ],
  insurance: [
    { key: 'coverageType', label: 'Coverage', type: 'select', required: true, options: opts(['BASIC', 'Basic'], ['STANDARD', 'Standard'], ['COMPREHENSIVE', 'Comprehensive'], ['PREMIUM', 'Premium']), icon: 'fa-shield-halved' },
    { key: 'coverageScope', label: 'Scope', type: 'select', options: opts(['DOMESTIC', 'Domestic'], ['REGIONAL', 'Regional'], ['WORLDWIDE', 'Worldwide']), icon: 'fa-earth-asia' },
  ],
  seat: [
    {
      key: 'seatType',
      label: 'Seat type',
      type: 'select',
      required: true,
      options: opts(['EXTRA_LEGROOM', 'Extra legroom'], ['QUIET_ZONE', 'Quiet zone'], ['WINDOW', 'Window'], ['AISLE', 'Aisle'], ['FRONT', 'Front of cabin'], ['PREFERRED', 'Preferred']),
      icon: 'fa-chair',
    },
  ],
  generic: [],
}

export const KIND_META: Record<AncillaryKind, { label: string; needsCutoff: boolean }> = {
  seat: { label: 'Seat selection', needsCutoff: false },
  baggage: { label: 'Baggage', needsCutoff: true },
  meal: { label: 'Meals', needsCutoff: true },
  retail: { label: 'Retail / gifts', needsCutoff: true },
  priority: { label: 'Priority services', needsCutoff: true },
  wifi: { label: 'Wi-Fi', needsCutoff: false },
  lounge: { label: 'Lounge', needsCutoff: false },
  insurance: { label: 'Insurance', needsCutoff: false },
  generic: { label: 'Other', needsCutoff: false },
}

export const CODE_RE = /^[A-Z0-9][A-Z0-9-]{1,19}$/
const URL_RE = /^(https?:\/\/\S+|data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+)$/
const isInt = (v: unknown) => typeof v === 'number' && Number.isInteger(v)

/** Keeps only the attribute keys that belong to `kind`, with blanks as null/''. */
export function pickAttributes(kind: AncillaryKind, attrs: AncillaryAttributes | undefined): AncillaryAttributes {
  const out: Record<string, unknown> = {}
  for (const f of KIND_FIELDS[kind]) {
    const v = attrs?.[f.key]
    if (f.type === 'int') out[f.key] = v === '' || v === undefined || v === null ? null : v
    else if (f.type === 'airports') out[f.key] = Array.isArray(v) ? [...new Set((v as string[]).map((c) => c.trim().toUpperCase()).filter(Boolean))] : []
    else if (f.type === 'text') out[f.key] = typeof v === 'string' ? v.trim() : ''
    else out[f.key] = v ?? ''
  }
  return out as AncillaryAttributes
}

export interface AncillaryContext {
  category: AncillaryCategory | undefined
  /** Other products (excluding the one being edited). */
  others: Pick<Ancillary, 'code' | 'name' | 'categoryId'>[]
  airports: Set<string>
  cityPairIds: Set<number>
}

/** Format checks always; completeness checks (price, required attributes) only when `status` is active. */
export function validateAncillary(i: AncillaryInput, ctx: AncillaryContext): Record<string, string> {
  const e: Record<string, string> = {}
  const cat = ctx.category
  const complete = i.status === 'active'
  if (!cat) e.categoryId = 'Select a category'
  else if (complete && cat.status !== 'active') e.categoryId = `${cat.name} is inactive, so products in it can only be drafts`

  const name = (i.name ?? '').trim()
  if (name.length < 2 || name.length > 80) e.name = 'Name must be 2–80 characters'
  else if (ctx.others.some((o) => o.categoryId === i.categoryId && o.name.trim().toLowerCase() === name.toLowerCase())) e.name = `“${name}” already exists in this category`

  if (!CODE_RE.test(i.code ?? '')) e.code = 'Code: 2–20 capital letters, digits or hyphens, starting with a letter or digit'
  else if (ctx.others.some((o) => o.code === i.code)) e.code = `${i.code} is already used by another product`

  if ((i.description ?? '').length > 500) e.description = 'Keep the description under 500 characters'
  if (i.tags.length > MAX_TAGS) e.tags = `At most ${MAX_TAGS} tags`
  else if (i.tags.some((t) => !t || t.length > 24)) e.tags = 'Tags must be 1–24 characters'
  if (i.imageUrl && !URL_RE.test(i.imageUrl)) e.imageUrl = 'Image must be an http(s) URL or an uploaded PNG/JPEG/WebP'

  if (i.price !== null && !(typeof i.price === 'number' && i.price >= 0 && i.price <= 10_000_000 && Math.round(i.price * 100) === i.price * 100)) e.price = 'Price must be 0 or more, with at most 2 decimals'
  else if (complete && i.price === null) e.price = 'Set a price before activating'
  if (!CURRENCY_CODES.has(i.currency)) e.currency = 'Select a currency'

  if (cat) {
    const subs = cat.subcategories.map((s) => s.code)
    if (i.subcategory && !subs.includes(i.subcategory)) e.subcategory = `Not a subcategory of ${cat.name}`
    else if (complete && subs.length && !i.subcategory) e.subcategory = 'Select a subcategory'
    if (!subs.length && i.subcategory) e.subcategory = `${cat.name} has no subcategories`

    for (const f of KIND_FIELDS[cat.kind]) {
      const v = i.attributes?.[f.key]
      const key = `attributes.${f.key}`
      const empty = v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)
      if (empty) {
        if (complete && f.required) e[key] = `${f.label} is required`
        continue
      }
      if (f.type === 'int' && (!isInt(v) || (v as number) < (f.min ?? 0) || (v as number) > (f.max ?? Infinity))) e[key] = `${f.label}: whole number ${f.min ?? 0}–${f.max}`
      else if (f.type === 'select' && !f.options!.some((o) => o.value === v)) e[key] = `Select a ${f.label.toLowerCase()}`
      else if (f.type === 'text' && (v as string).length > 80) e[key] = `${f.label}: at most 80 characters`
      else if (f.type === 'airports') {
        const unknown = (v as string[]).filter((c) => !ctx.airports.has(c))
        if (unknown.length) e[key] = `Not active Operating Airports: ${unknown.join(', ')}`
      }
    }
    if (i.bookingCutoffHours !== null && (!isInt(i.bookingCutoffHours) || i.bookingCutoffHours < 1 || i.bookingCutoffHours > 720)) e.bookingCutoffHours = 'Whole hours, 1–720'
    else if (complete && KIND_META[cat.kind].needsCutoff && i.bookingCutoffHours === null) e.bookingCutoffHours = 'Set how many hours before departure it can still be booked'
  }

  const unknownPairs = i.applicability.cityPairIds.filter((id) => !ctx.cityPairIds.has(id))
  if (unknownPairs.length) e['applicability.cityPairIds'] = `${unknownPairs.length} selected route${unknownPairs.length > 1 ? 's are' : ' is'} no longer an active city pair`
  if (i.applicability.passengerType && !PASSENGER_TYPES.some((p) => p.value === i.applicability.passengerType)) e['applicability.passengerType'] = 'Select a passenger type'

  const { tier, pct } = i.tierDiscount
  if (tier && !LOYALTY_TIERS.includes(tier)) e['tierDiscount.tier'] = 'Select a tier'
  else if (tier && pct === null) e['tierDiscount.pct'] = 'Enter the discount for this tier'
  else if (!tier && pct !== null) e['tierDiscount.tier'] = 'Pick the tier the discount is for'
  else if (pct !== null && (!isInt(pct) || pct < 1 || pct > 100)) e['tierDiscount.pct'] = 'Whole percentage, 1–100'
  return e
}

/** Short attribute chips for cards, e.g. "10 kg", "Hot meal". */
export function specChips(kind: AncillaryKind, attrs: AncillaryAttributes): { icon: string; text: string }[] {
  const chips: { icon: string; text: string }[] = []
  for (const f of KIND_FIELDS[kind]) {
    const v = attrs[f.key]
    if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) continue
    const text = f.type === 'select' ? f.options!.find((o) => o.value === v)?.label ?? String(v) : f.type === 'airports' ? (v as string[]).join(', ') : f.unit ? `${v} ${f.unit}` : f.key === 'maxPieces' ? `${v} piece${v === 1 ? '' : 's'}` : String(v)
    chips.push({ icon: f.icon, text })
  }
  return chips
}

export const isHalal = (a: Pick<Ancillary, 'tags'>) => a.tags.some((t) => t.toLowerCase() === 'halal')

export function formatPrice(price: number | null, currency: string) {
  if (price === null) return 'No price'
  if (price === 0) return 'Free'
  return `${currency} ${price.toLocaleString(undefined, { minimumFractionDigits: price % 1 ? 2 : 0, maximumFractionDigits: 2 })}`
}
