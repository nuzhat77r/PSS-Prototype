import type { AncillaryCategory, AncillaryKind } from '@/api/types'

/** Constants of the Ancillary Management page (from the prototype). */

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

/** Icons of the subcategory chips (food and gift subcategories of the prototype). */
export const SUBCAT_ICONS: Record<string, string> = {
  STD: 'fa-utensils', SPML: 'fa-star', VGML: 'fa-leaf', NVML: 'fa-drumstick-bite', CHML: 'fa-baby', INML: 'fa-baby-carriage', MDML: 'fa-heart-pulse', RLML: 'fa-mosque', DTML: 'fa-apple-whole',
  DUTYFREE: 'fa-tag', CONFECT: 'fa-cookie-bite', PERFUME: 'fa-spray-can-sparkles', FLOWERS: 'fa-seedling', CELEBRATE: 'fa-cake-candles', SOUVENIR: 'fa-plane', BOOKENT: 'fa-book-open', WELLNESS: 'fa-spa',
}

/** "All" chip of a category's subcategory row. */
export const ALL_SUBCAT: Partial<Record<AncillaryKind, { label: string; icon: string }>> = {
  meal: { label: 'All Meals', icon: 'fa-bowl-food' },
  retail: { label: 'All Gifts', icon: 'fa-gift' },
}

/** The prototype's category strip lists these kinds; the others (Wi-Fi, lounge, insurance) only appear under All Services. */
export const HIDDEN_NAV_KINDS: AncillaryKind[] = ['wifi', 'lounge', 'insurance']

/** Short names of the category picker in the Add / Edit modal. */
const PICKER_NAMES: Partial<Record<AncillaryKind, string>> = {
  seat: 'Seat Selection', baggage: 'Prepaid Baggage', meal: 'In-Flight Food', retail: 'Gifts & Retail', priority: 'Priority Services',
}
export const pickerName = (c: AncillaryCategory) => (c.system ? PICKER_NAMES[c.kind] : undefined) ?? c.name

export const BAGGAGE_WEIGHTS = [5, 10, 15, 20, 25]

/** Halal badge: tagged or named Halal, any non-vegetarian meal, and the listed meat dishes. */
const HALAL_FOOD_CODES = ['NVML-BRY', 'NVML-MUT', 'NVML-SND', 'STD-CHK', 'STD-BEF', 'STD-FSH', 'RLML-HLL']
export function isHalalCard(p: { name: string; code: string; tags: string[]; subcategory: string | null }, kind: AncillaryKind) {
  return kind === 'meal' && (p.tags.some((t) => t.toLowerCase() === 'halal') || p.name.toLowerCase().includes('halal') || p.subcategory === 'NVML' || HALAL_FOOD_CODES.includes(p.code))
}

export const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$', BDT: '৳', AED: 'د.إ', SAR: '﷼', KWD: 'd.ك', QAR: '﷼', THB: '฿', MYR: 'RM', INR: '₹', PKR: '₨', GBP: '£', TRY: '₺',
}
