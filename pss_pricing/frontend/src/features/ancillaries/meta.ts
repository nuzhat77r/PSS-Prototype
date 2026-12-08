/** Fixed enumerations of Ancillaries.html (labels, icons, sub-categories, tag groups, currency symbols). */

export type DesignCat = 'seat' | 'baggage' | 'food' | 'gift' | 'priority'

export const CAT_META: Record<string, { label: string; icon: string; eyebrow: string; sub: string }> = {
  seat: { label: 'Seat Selection', icon: 'fa-chair', eyebrow: 'Seating Options', sub: 'Preferred seats with extra comfort and legroom' },
  baggage: { label: 'Additional Prepaid Baggage', icon: 'fa-suitcase-rolling', eyebrow: 'Baggage Services', sub: 'Extra weight allowances per passenger, per route' },
  food: { label: 'In-Flight Food', icon: 'fa-utensils', eyebrow: 'Catering Services', sub: 'Pre-order meals and beverages for your journey' },
  gift: { label: 'Gifts & Retail', icon: 'fa-gift', eyebrow: 'Sky Retail', sub: 'Curated gifts, duty-free and in-flight retail' },
  priority: { label: 'Priority Services', icon: 'fa-crown', eyebrow: 'Priority & Fast-Track', sub: 'Skip queues at check-in, boarding & immigration' },
}

/** Category tabs (design order). */
export const CAT_TABS: { cat: 'all' | DesignCat; label: string; icon: string }[] = [
  { cat: 'all', label: 'All Services', icon: 'fa-grid-2' },
  { cat: 'seat', label: 'Seat Selection', icon: 'fa-chair' },
  { cat: 'baggage', label: 'Additional Prepaid Baggage', icon: 'fa-suitcase-rolling' },
  { cat: 'food', label: 'In-Flight Food', icon: 'fa-utensils' },
  { cat: 'gift', label: 'Gifts & Retail', icon: 'fa-gift' },
  { cat: 'priority', label: 'Priority Services', icon: 'fa-crown' },
]

/** Modal category picker. */
export const MODAL_CATS: { cat: DesignCat; name: string; icon: string }[] = [
  { cat: 'seat', name: 'Seat Selection', icon: 'fa-chair' },
  { cat: 'baggage', name: 'Prepaid Baggage', icon: 'fa-suitcase-rolling' },
  { cat: 'food', name: 'In-Flight Food', icon: 'fa-utensils' },
  { cat: 'gift', name: 'Gifts & Retail', icon: 'fa-gift' },
  { cat: 'priority', name: 'Priority Services', icon: 'fa-crown' },
]

/** Inventory category `kind` → the design's category code. */
export const KIND_TO_CAT: Record<string, string> = { seat: 'seat', baggage: 'baggage', meal: 'food', meals: 'food', retail: 'gift', gift: 'gift', priority: 'priority' }

export const FOOD_SUBCATS = [
  { code: 'ALL', label: 'All Meals', icon: 'fa-bowl-food' },
  { code: 'STD', label: 'Standard Meal', icon: 'fa-utensils' },
  { code: 'SPML', label: 'Special Meal', icon: 'fa-star' },
  { code: 'VGML', label: 'Vegetarian', icon: 'fa-leaf' },
  { code: 'NVML', label: 'Non-Vegetarian', icon: 'fa-drumstick-bite' },
  { code: 'CHML', label: 'Child Meal', icon: 'fa-baby' },
  { code: 'INML', label: 'Infant Meal', icon: 'fa-baby-carriage' },
  { code: 'MDML', label: 'Medical Meal', icon: 'fa-heart-pulse' },
  { code: 'RLML', label: 'Religious Meal', icon: 'fa-mosque' },
  { code: 'DTML', label: 'Diet Meal', icon: 'fa-apple-whole' },
]

export const GIFT_SUBCATS = [
  { code: 'ALL', label: 'All Gifts', icon: 'fa-gift' },
  { code: 'DUTYFREE', label: 'Duty-Free', icon: 'fa-tag' },
  { code: 'CONFECT', label: 'Chocolates & Sweets', icon: 'fa-cookie-bite' },
  { code: 'PERFUME', label: 'Perfumes', icon: 'fa-spray-can-sparkles' },
  { code: 'FLOWERS', label: 'Flowers', icon: 'fa-seedling' },
  { code: 'CELEBRATE', label: 'Celebrations', icon: 'fa-cake-candles' },
  { code: 'SOUVENIR', label: 'Souvenirs', icon: 'fa-plane' },
  { code: 'BOOKENT', label: 'Books & Entertainment', icon: 'fa-book-open' },
  { code: 'WELLNESS', label: 'Wellness & Comfort', icon: 'fa-spa' },
]

export const TAG_OPTIONS: Record<string, string[]> = {
  General: ['Popular', 'Best Value', 'New', 'Seasonal', 'Exclusive', 'Bundle', 'Featured'],
  'Passenger Type': ['Economy', 'Business', 'First Class', 'Children', 'Infant', 'Family'],
  Route: ['Domestic', 'International', 'All Routes', 'Short Haul', 'Long Haul'],
  'Meal Type': ['Hot Meal', 'Cold Meal', 'Snack', 'Breakfast', 'Beverage'],
  'Diet / Allergen': ['Halal', 'Kosher', 'Vegetarian', 'Vegan', 'Gluten-Free', 'Dairy-Free', 'Low Sodium', 'Low Fat', 'Low Sugar', 'High Protein'],
  'Meal Code': ['STD', 'SPML', 'VGML', 'NVML', 'CHML', 'INML', 'MDML', 'RLML', 'DTML'],
  Baggage: ['Economy', 'International', '5kg', '10kg', '20kg', '25kg'],
  Comfort: ['Legroom', 'Window', 'Quiet', 'Aisle', 'Sleep', 'Wellness'],
  Service: ['Wi-Fi', 'Priority', 'Fast Track', 'Boarding', 'Check-in', 'Immigration'],
  Retail: ['Duty-Free', 'Luxury', 'Branded', 'Gift', 'Artisan', 'Souvenir'],
}

export const TIERS = ['Silver', 'Gold', 'Platinum', 'Titanium']

/** Card price symbols (design CURRENCIES; unknown currencies fall back to "$" as in the design). */
export const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$', BDT: '৳', AED: 'د.إ', SAR: '﷼', KWD: 'd.ك', QAR: '﷼', THB: '฿', MYR: 'RM', INR: '₹', PKR: '₨', GBP: '£', TRY: '₺',
}

/** Seat-map price labels (design CURR_SYMBOLS). */
export const CURR_SYMBOLS: Record<string, string> = { BDT: '৳', USD: '$', AED: 'AED ', MYR: 'RM ' }

export function getTier(price: number) {
  if (price === 0) return { cls: 'tier_free', label: 'Free', labelBg: '#dcfce7', labelCol: '#166534' }
  if (price < 500) return { cls: 'tier_low', label: 'Low', labelBg: '#dbeafe', labelCol: '#1d4ed8' }
  if (price < 1500) return { cls: 'tier_mid', label: 'Mid', labelBg: '#fef9c3', labelCol: '#854d0e' }
  if (price < 3000) return { cls: 'tier_high', label: 'High', labelBg: '#ffedd5', labelCol: '#c2410c' }
  return { cls: 'tier_prem', label: 'Premium', labelBg: '#f5f3ff', labelCol: '#6d28d9' }
}

export function formatPriceLabel(price: number, currency: string) {
  const sym = CURR_SYMBOLS[currency] || ''
  if (price === 0) return '0'
  return price >= 1000 ? sym + (price / 1000).toFixed(price % 1000 === 0 ? 0 : 1) + 'k' : sym + price
}

/** Inventory attribute codes → the design's option texts (catalogue fields are shown read-only). */
export const ATTR_TEXT: Record<string, Record<string, string>> = {
  routeType: { ALL: 'All Routes', DOMESTIC: 'Domestic', INTERNATIONAL: 'International' },
  mealType: { HOT: 'Hot Meal', COLD: 'Cold Meal', SNACK: 'Snack', BEVERAGE: 'Beverage' },
  deliveryType: { ONBOARD: 'Onboard Delivery', PRE_ORDER: 'Pre-order', PREORDER: 'Pre-order', COUNTER: 'Counter Pick-up', COUNTER_PICKUP: 'Counter Pick-up' },
  serviceType: { CHECK_IN: 'Priority Check-in', BOARDING: 'Priority Boarding', FAST_TRACK_IMMIGRATION: 'Fast-Track Immigration', FAST_TRACK_SECURITY: 'Fast-Track Security', BUNDLE: 'Full Bundle' },
  wifiDuration: { ONE_HOUR: '1 Hour', THREE_HOURS: '3 Hours', FULL_FLIGHT: 'Full Flight' },
  speedTier: { BASIC: 'Basic Browsing', STANDARD: 'Standard', PREMIUM: 'Premium / Streaming' },
  coverageType: { BASIC: 'Basic', STANDARD: 'Standard', COMPREHENSIVE: 'Comprehensive', PREMIUM: 'Premium' },
  coverageScope: { DOMESTIC: 'Domestic', REGIONAL: 'Regional', WORLDWIDE: 'Worldwide' },
  loungeClass: { ECONOMY: 'Economy Lounge', BUSINESS: 'Business Lounge', FIRST: 'First Class', VIP: 'VIP Exclusive' },
  accessDuration: { THREE_HOURS: 'Up to 3 Hours', UNTIL_DEPARTURE: 'Until Departure', FULL_DAY: 'Full Day' },
}

export const attrText = (key: string, v: unknown) => (v === null || v === undefined || v === '' ? '' : (ATTR_TEXT[key]?.[String(v)] ?? String(v)))
