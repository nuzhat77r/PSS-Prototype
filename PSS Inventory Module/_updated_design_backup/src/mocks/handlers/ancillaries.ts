import { http, HttpResponse } from 'msw'
import type { Ancillary, AncillaryCategory, AncillaryCategoryInput, AncillaryCount, AncillaryInput, AncillaryKind, ApiErrorBody, UploadResult } from '@/api/types'
import { KIND_FIELDS, KIND_META, formatPrice, pickAttributes, validateAncillary } from '@/utils/ancillary'
import { db, table } from '../db'
import { ANCILLARY_CATEGORY_SEED, ANCILLARY_SEED } from '../seed/ancillaries'
import { cityPairTable } from './cityPairs'
import { createCrudHandlers, diff, matchesSearch, type FieldErrors } from './crud'
import { apiPath } from './util'

const CATEGORY = 'ancillary-category'
const PRODUCT = 'ancillary'
const ts = '2026-02-10T09:00:00Z'
const audit = { createdAt: ts, updatedAt: ts, updatedBy: 'Admin' }
const KINDS = Object.keys(KIND_META) as AncillaryKind[]
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024

const categoryTable = () => table<AncillaryCategory>(CATEGORY, () => ANCILLARY_CATEGORY_SEED.map((c) => ({ ...c, ...audit })))
const productTable = () => table<Ancillary>(PRODUCT, () => ANCILLARY_SEED.map((p) => ({ ...p, ...audit })))
const categoryOf = (id: number) => categoryTable().rows.find((c) => c.id === id)
/** Active products in Seat Selection categories (for seat pricing). */
export const seatProducts = () => productTable().rows.filter((p) => p.status === 'active' && categoryOf(p.categoryId)?.kind === 'seat')
const productsIn = (categoryId: number) => productTable().rows.filter((p) => p.categoryId === categoryId)
const badRequest = (message: string, errors?: FieldErrors) => HttpResponse.json({ message, errors } satisfies ApiErrorBody, { status: 400 })

function context(i: AncillaryInput, others: Ancillary[]) {
  return {
    category: categoryOf(i.categoryId),
    others,
    airports: new Set(db.airports.filter((a) => a.status === 'active').map((a) => a.iataCode)),
    cityPairIds: new Set(cityPairTable().rows.filter((c) => c.status === 'active').map((c) => c.id)),
  }
}

/** A free SKU for the category, e.g. BAG-0007. */
function nextCode(categoryId: number) {
  const prefix = (categoryOf(categoryId)?.code ?? 'ANC').slice(0, 3).toUpperCase()
  const used = new Set(productTable().rows.map((p) => p.code))
  for (let n = 1; ; n++) {
    const code = `${prefix}-${String(n).padStart(4, '0')}`
    if (!used.has(code)) return code
  }
}

function validateCategory(i: AncillaryCategoryInput, others: AncillaryCategory[]): FieldErrors {
  const e: FieldErrors = {}
  if (!/^[a-z][a-z0-9-]{1,23}$/.test(i.code ?? '')) e.code = 'Code: 2–24 lowercase letters, digits or hyphens'
  else if (others.some((o) => o.code === i.code)) e.code = `A category with code “${i.code}” already exists`
  if ((i.name ?? '').length < 2 || i.name.length > 40) e.name = 'Name must be 2–40 characters'
  else if (others.some((o) => o.name.toLowerCase() === i.name.toLowerCase())) e.name = `“${i.name}” already exists`
  if (!/^fa-[a-z0-9-]+$/.test(i.icon ?? '')) e.icon = 'Use a Font Awesome icon name, e.g. fa-couch'
  if (!KINDS.includes(i.kind)) e.kind = 'Select what kind of products this category holds'
  if ((i.groupLabel ?? '').length > 40) e.groupLabel = 'At most 40 characters'
  if ((i.description ?? '').length > 200) e.description = 'At most 200 characters'
  const codes = i.subcategories.map((s) => s.code)
  if (i.subcategories.some((s) => !/^[A-Z0-9]{2,12}$/.test(s.code))) e.subcategories = 'Subcategory codes: 2–12 capital letters or digits'
  else if (i.subcategories.some((s) => !s.label || s.label.length > 40)) e.subcategories = 'Every subcategory needs a label (at most 40 characters)'
  else if (new Set(codes).size !== codes.length) e.subcategories = 'Subcategory codes must be unique'
  if (!Number.isInteger(i.sortOrder) || i.sortOrder < 0 || i.sortOrder > 999) e.sortOrder = 'Order: whole number 0–999'
  return e
}

const labelOf = (p: Ancillary) => `${p.code} ${p.name}`

export const ancillaryHandlers = [
  // Must come before the generic /ancillaries/:id handler.
  http.get(apiPath('/ancillaries/counts'), () => {
    const rows = productTable().rows
    return HttpResponse.json<AncillaryCount[]>(
      categoryTable().rows.map((c) => {
        const mine = rows.filter((p) => p.categoryId === c.id)
        return { categoryId: c.id, total: mine.length, active: mine.filter((p) => p.status === 'active').length, draft: mine.filter((p) => p.status === 'inactive').length, featured: mine.filter((p) => p.featured).length }
      }),
    )
  }),

  // Uploads for product images. A real backend stores the file and returns its URL; the mock returns a data URL.
  http.post(apiPath('/uploads'), async ({ request }) => {
    const form = await request.formData()
    const file = form.get('file')
    if (!(file instanceof File)) return badRequest('Attach a file in the "file" field')
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return badRequest('Only PNG, JPEG or WebP images are accepted')
    if (file.size > MAX_UPLOAD_BYTES) return badRequest('Images must be 2 MB or smaller')
    const bytes = new Uint8Array(await file.arrayBuffer())
    let bin = ''
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    return HttpResponse.json<UploadResult>({ url: `data:${file.type};base64,${btoa(bin)}`, bytes: file.size, contentType: file.type }, { status: 201 })
  }),

  // Category changes that would strand existing products. Returns nothing (falls through) when allowed.
  http.put(apiPath('/ancillary-categories/:id'), async ({ params, request }) => {
    const before = categoryOf(Number(params.id))
    if (!before) return
    const i = (await request.clone().json()) as AncillaryCategoryInput
    const products = productsIn(before.id)
    if (i.code !== before.code) return badRequest('Validation failed', { code: 'The code can’t change after creation' })
    if (products.length && i.kind !== before.kind) return badRequest('Validation failed', { kind: `${products.length} products depend on this kind; move or delete them first` })
    const kept = new Set((i.subcategories ?? []).map((s) => s.code))
    const stranded = before.subcategories.filter((s) => !kept.has(s.code) && products.some((p) => p.subcategory === s.code))
    if (stranded.length) return badRequest('Validation failed', { subcategories: `Still used by products: ${stranded.map((s) => s.label).join(', ')}` })
  }),

  ...createCrudHandlers<AncillaryCategory, AncillaryCategoryInput>({
    path: '/ancillary-categories',
    entityType: CATEGORY,
    seed: () => ANCILLARY_CATEGORY_SEED.map((c) => ({ ...c, ...audit })),
    label: (c) => c.name,
    normalize: (i) => ({
      ...i,
      code: (i.code ?? '').trim().toLowerCase(),
      name: (i.name ?? '').trim(),
      icon: (i.icon ?? '').trim(),
      groupLabel: (i.groupLabel ?? '').trim(),
      description: (i.description ?? '').trim(),
      subcategories: (i.subcategories ?? []).map((s) => ({ code: s.code.trim().toUpperCase(), label: s.label.trim() })),
      sortOrder: Number(i.sortOrder ?? 0),
    }),
    validate: validateCategory,
    conflictFields: ['code', 'name'],
    // System categories stay; they're built in. Custom ones must be empty to delete.
    beforeDelete: (c) => (c.system ? `${c.name} is built in; deactivate it instead` : productsIn(c.id).length ? `${c.name} still has ${productsIn(c.id).length} products` : null),
    filter: (c, q) => !q.get('status') || c.status === q.get('status'),
    sort: (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
    statusLabel: (s) => (s === 'active' ? 'Active' : 'Inactive'),
    describeCreate: (c) => `${KIND_META[c.kind].label} category with ${c.subcategories.length} subcategories`,
    describeUpdate: (b, a) =>
      diff(b, a, [
        { key: 'name', label: 'Name' },
        { key: 'icon', label: 'Icon' },
        { key: 'groupLabel', label: 'Group' },
        { key: 'sortOrder', label: 'Order' },
        { key: 'subcategories', label: 'Subcategories', fmt: (v) => (v as AncillaryCategory['subcategories']).map((s) => s.code).join(', ') || '—' },
      ]),
  }),

  ...createCrudHandlers<Ancillary, AncillaryInput>({
    path: '/ancillaries',
    entityType: PRODUCT,
    seed: () => ANCILLARY_SEED.map((p) => ({ ...p, ...audit })),
    label: labelOf,
    normalize: (i) => {
      const categoryId = Number(i.categoryId)
      const kind = categoryOf(categoryId)?.kind ?? 'generic'
      const seen = new Set<string>()
      const tags = (i.tags ?? []).map((t) => t.trim()).filter((t) => t && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase()))
      return {
        ...i,
        categoryId,
        code: (i.code ?? '').trim().toUpperCase() || nextCode(categoryId),
        name: (i.name ?? '').trim(),
        description: (i.description ?? '').trim(),
        subcategory: i.subcategory || null,
        tags,
        imageUrl: (i.imageUrl ?? '').trim() || null,
        price: i.price === null || i.price === undefined || (i.price as unknown) === '' ? null : Number(i.price),
        bookingCutoffHours: i.bookingCutoffHours === null || i.bookingCutoffHours === undefined || (i.bookingCutoffHours as unknown) === '' ? null : Number(i.bookingCutoffHours),
        attributes: pickAttributes(kind, i.attributes),
        applicability: { cityPairIds: [...new Set((i.applicability?.cityPairIds ?? []).map(Number))], passengerType: i.applicability?.passengerType ?? '' },
        tierDiscount: { tier: i.tierDiscount?.tier ?? '', pct: i.tierDiscount?.pct === null || i.tierDiscount?.pct === undefined ? null : Number(i.tierDiscount.pct) },
        featured: !!i.featured,
        allowPartialBooking: !!i.allowPartialBooking,
      }
    },
    validate: (i, others) => validateAncillary(i, context(i, others)),
    conflictFields: ['code'],
    // Activating a draft runs the completeness checks it skipped.
    beforeStatus: (p, status) => {
      if (status !== 'active') return null
      const errors = validateAncillary({ ...p, status: 'active' }, context(p, productTable().rows.filter((o) => o.id !== p.id)))
      const first = Object.values(errors)
      return first.length ? `Can’t activate ${p.code}: ${first.join('; ')}` : null
    },
    filter: (p, q) => {
      const cat = q.get('categoryId')
      const featured = q.get('featured')
      return (
        (!cat || p.categoryId === Number(cat)) &&
        (!q.get('subcategory') || p.subcategory === q.get('subcategory')) &&
        (!q.get('status') || p.status === q.get('status')) &&
        (!featured || String(p.featured) === featured) &&
        matchesSearch(q, p.name, p.code, p.description, ...p.tags)
      )
    },
    sort: (a, b, q) => {
      const s = q.get('sort')
      if (s === 'price') return (a.price ?? Infinity) - (b.price ?? Infinity) || a.name.localeCompare(b.name)
      if (s === 'updated') return b.updatedAt.localeCompare(a.updatedAt)
      if (s === 'name') return a.name.localeCompare(b.name)
      return Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name)
    },
    statusLabel: (s) => (s === 'active' ? 'Active' : 'Draft'),
    describeCreate: (p) => `${categoryOf(p.categoryId)?.name ?? 'Unknown category'}, ${formatPrice(p.price, p.currency)}${p.status === 'inactive' ? ', saved as draft' : ''}`,
    describeUpdate: (b, a) => {
      const kind = categoryOf(a.categoryId)?.kind ?? 'generic'
      return diff(b, a, [
        { key: 'name', label: 'Name' },
        { key: 'code', label: 'Code' },
        { key: 'categoryId', label: 'Category', fmt: (v) => categoryOf(v as number)?.name ?? String(v) },
        { key: 'price', label: 'Price', fmt: (v) => formatPrice(v as number | null, a.currency) },
        { key: 'currency', label: 'Currency' },
        { key: 'status', label: 'Status', fmt: (v) => (v === 'active' ? 'Active' : 'Draft') },
        { key: 'featured', label: 'Featured', fmt: (v) => (v ? 'Yes' : 'No') },
        { key: 'subcategory', label: 'Subcategory', fmt: (v) => (v as string) || '—' },
        { key: 'bookingCutoffHours', label: 'Booking cut-off (h)', fmt: (v) => (v === null ? '—' : String(v)) },
        { key: 'tags', label: 'Tags', fmt: (v) => (v as string[]).join(', ') || '—' },
        { key: 'imageUrl', label: 'Image', fmt: (v) => (v ? 'set' : 'none') },
        { key: 'attributes', label: 'Details', fmt: (v) => KIND_FIELDS[kind].map((f) => `${f.label}: ${JSON.stringify((v as Record<string, unknown>)[f.key] ?? '')}`).join(', ') },
        { key: 'applicability', label: 'Applicability', fmt: (v) => { const x = v as Ancillary['applicability']; return `${x.cityPairIds.length || 'all'} routes, ${x.passengerType || 'all passengers'}` } },
        { key: 'tierDiscount', label: 'Tier discount', fmt: (v) => { const x = v as Ancillary['tierDiscount']; return x.tier ? `${x.tier} ${x.pct}%` : 'none' } },
      ])
    },
  }),
]
