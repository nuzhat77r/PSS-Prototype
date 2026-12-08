# PSS Pricing UI

React screens for the Pricing module (`../backend`, the Pricing API). Follows the 33 HTML prototypes in
`../../pricing_design_correct/` (fields, labels, menu tree of spec/06 §5) with the Inventory frontend's look, so both
modules feel like one product.

**Stack** (same versions as the Inventory frontend): Vite · React 19 · TypeScript · React Router 7 · TanStack Query 5 ·
Bootstrap 5 / react-bootstrap · Font Awesome · Inter. No mocks: every screen talks to the real Pricing API.

## Run

```powershell
cd pss_pricing\frontend
npm install
npm run dev        # http://localhost:5175 (port fixed, strictPort; listens on 127.0.0.1)
npm run build      # tsc -b + production build to dist/
npm run typecheck  # tsc -b --noEmit
npm run lint       # oxlint
npm run preview    # serves dist/ on 5175 with the same proxies
```

Needs the Pricing API on `http://127.0.0.1:8081` (see `../backend/README.md`); Inventory on `:8080` is optional.

| Variable (`.env.development`, override in `.env.local`) | Default | Purpose |
|---|---|---|
| `VITE_PRICING_API_URL` | `http://127.0.0.1:8081/api/v1` | Pricing API base. Its CORS allows `http://localhost:5175`; open the UI on **localhost**, or set this to `/pricing-api` to go through the Vite proxy (target `VITE_PRICING_PROXY_TARGET`, default `http://127.0.0.1:8081`) |
| `VITE_INVENTORY_API_URL` | `/inventory-api` | Inventory reference data through the Vite proxy (target `VITE_INVENTORY_PROXY_TARGET`, default `http://127.0.0.1:8080`); Inventory's CORS only allows its own UI |
| `VITE_PRICING_USER` | `Admin User` | Sent as `X-User` on every call (recorded in history) |
| `VITE_MODULE_URL_*` | Inventory :5173, Sales :5174 | Top-bar module buttons (blank disables) |

Inventory reference data (RBDs, airports, city pairs, ancillary/SSR catalogue) is read live when Inventory answers,
else from `src/reference/inventorySnapshot.json` (a reduced copy of the backend's bundled snapshot); the top bar shows
"Inventory live" or "Inventory snapshot", and the Pricing API status and `pricingDataVersion`.

## Screens

| Menu | Route | Prototype | API |
|---|---|---|---|
| Overview | `/` | | health, counts, recent jobs and history |
| **Pricing Simulator** | `/simulator` | | `POST /quote`, `POST /shop`: route/date/time/flight/RBD per segment (OW, RT, multi-city), pax counts, channel, POS, currency, tour/promo code, sale time, fallback switch. Shows fare calc line, totals per PTC, per passenger (taxes, surcharges, discounts), per coupon, pricing units/components, penalties, rules, web class, baggage, time limits, "Indicative fare" fallback badge with reasons, warnings, trace (filterable), raw JSON; engine errors with code and reasons |
| List of Rules / Create Rules | `/classes/rules`, `/new`, `/:id` | ListOfRules, CreateRules | `/rules`, per-category `PUT/DELETE /rules/{code}/categories/{cat}`; category forms are generated from `GET /rules/categories` (JSON Schema) |
| List of Fare Class / Create New Fare Class | `/classes/fare-classes`, `/new` (several rows sharing a rule), `/:id` | ListOfFareClass, CreateNewFareClass | `/fare-classes` (RBD dropdown from Inventory RBDs), `GET /fare-classes/usage?rbd=` |
| Time Limit Management | `/classes/time-limits` | TimeLimitManagement | `/time-limit-templates` (per-channel bands), assign a template to fare classes |
| Web Classes / Promo Codes | `/classes/web-classes`, `/classes/promo-codes` | WebClasses | `/web-classes`, `/promo-codes` |
| Fare Seasons | `/fares/seasons` | | `/fare-seasons` |
| Fares Setup | `/fares/setup` | FaresSetup | `/fares` grid per market, `POST /fares/duplicate` (opposite leg) |
| View Fares | `/fares/view` | ViewFares | `/fares` search (GDS columns toggle, penalties per fare) |
| Export Fares | `/fares/export` | ExportFares | not available in this phase (CSV export on every list) |
| Fares Global Modification | `/fares/global-modification` | FaresGlobalModification | `POST /fares/global-modification` (job, live status) |
| Fares Check / Duplication | `/fares/check`, `/fares/duplication` | | `POST /fares/check` (incl. fallback-priced routes), `POST /fares/duplicate` |
| Add-ons | `/fares/add-ons` | | `/add-ons` |
| Taxes Setup | `/taxes`, `/taxes/new`, `/taxes/:id/edit` | TaxesSetup, CreateNewTax, EditTaxSetup | `/taxes` (sectors, exemptions, duplicate) |
| Taxes Global Modification | `/taxes/global-modification` | TaxesGlobalModification | `POST /taxes/global-modification` (job) with preview |
| Exemption of Taxes on Fareclass | `/taxes/exemptions` | ExemptionOfTaxesOnFarebasis | `GET/PUT /tax-exemptions` |
| Taxes Simulation | `/taxes/simulation` | TaxesSimulation | `POST /taxes/simulate` |
| Penalty Setup | `/penalties`, `/new`, `/:id/edit` | PenaltySetup | `/penalties` (re-issue / refund / void rows) |
| Penalty Waiver Setup | `/penalties/waivers` | PenaltyWaiverSetup | `/penalty-waivers` |
| Copy Penalty from Fare Class | `/penalties/copy` | PenaltyCopy | `POST /penalties/copy` (job) + job list |
| Exchange Rate | `/settings/exchange-rates` | ExchangeRate | `/exchange-rates`, `/{ccy}/history`, `/{ccy}/schedule` |
| Currency Conversion Restrictions | `/settings/currency-restrictions` | CurrencyConversionRestrictions | `/currency-restrictions` |
| POS Currencies | `/settings/pos-currencies` | | `/pos-currencies` |
| Passenger Types | `/settings/passenger-types` | PassengerTypes | `/passenger-types` |
| Generate ATPCO / ATPCO Export | `/settings/atpco/generate`, `/export` | GenerateATPCO, ATPCOExport | prototype layout, "not available in this phase" |
| Other Services | `/settings/other-services` | OthersServices | `/other-services` |
| Ancillaries | `/settings/ancillaries`, `/new`, `/:id/edit` | Ancillaries, AncillarySetup, CreateNewAncillary | `/ancillaries` (codes picked from the Inventory catalogue; unpriced codes listed) |
| Tour Code | `/settings/tour-codes`, `/new`, `/:id/edit` | TourCode, TourCodeCreate | `/tour-codes` |
| Background Jobs | `/jobs` | | `/jobs`, `/jobs/{id}`, retry |
| History | `/history` | | `/history` with before/after diffs |

Every collection screen has list + filters + paging, create/edit, status change (`PATCH /status`), delete, history
(per record and per entity) and CSV export. Validation errors (`{message, errors: {"dotted.path": msg}}`) are shown on
the fields, plus a summary; save warnings (e.g. "Inventory unreachable: RBD not validated") appear as toasts.

## Layout

```
src/
  api/          client.ts (fetch, X-User, safe JSON, ApiError), schema.ts (types generated from the API OpenAPI),
                crud.ts + resources.ts (hooks per collection), ops.ts (engine, jobs, history, special endpoints),
                options.ts (dropdowns), inventory.ts (reference data + snapshot fallback)
  components/   ResourcePage (generic list), FormModal/EditorShell, forms, CodesInput, HistoryView, JobPanel, StatusModal,
                DataTable, Pagination, Toast, SearchableSelect… (several copied from the Inventory frontend)
  features/     one folder per menu area
  layouts/      AppLayout, Sidebar (prototype menu tree), Topbar (module bar + API / Inventory status)
  styles/       Inventory theme/layout/components + pricing.css
```

`src/api/schema.ts` is generated from `GET /api/v1/openapi.json` by `scripts/gen_schema.py` (usage in its header); regenerate it when the API changes.
