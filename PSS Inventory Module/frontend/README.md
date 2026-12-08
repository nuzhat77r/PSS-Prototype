# PSS Inventory — React Frontend

React replacement for the standalone HTML prototypes in the parent folder
(see `../PROJECT_ANALYSIS.md`). The prototypes are left untouched as the
reference for screens that are still being migrated.

**Stack:** Vite · React 19 · TypeScript · React Router 7 · TanStack Query 5 ·
Bootstrap 5 / react-bootstrap · Chart.js · Font Awesome · MSW (API mocks)

## Run it

```bash
npm install
npm run dev      # http://localhost:5173 — API served by in-browser mocks
npm run build    # type-check + production build to dist/
npm run lint
```

## Mocks vs. real backend

Set these in `.env.development`, or override them in `.env.local`:

| Variable | Purpose |
|---|---|
| `VITE_USE_MOCKS` | `true` serves `/api/v1/*` from MSW. `false` sends calls to the backend |
| `VITE_REAL_API_PATHS` | With mocks on, these comma-separated path prefixes go to the real backend instead, e.g. `/sales,/revenue,/dcs,/inventory` (see `backend/README.md` for everything the backend serves). Set it in `.env.local` (mode files override `.env.local`) and restart the dev server |
| `VITE_API_BASE_URL` | API base path (default `/api/v1`) |
| `VITE_API_PROXY_TARGET` | Where the dev server proxies `/api` when mocks are off (default `http://localhost:8080`) |
| `VITE_MODULE_URL_*` | Links for the top-bar Pricing / Sales / Post Flight / Reports / Admin buttons. A blank value disables that button. `.env.development` defaults to Pricing `http://localhost:5175` and Sales `http://localhost:5174`; a `localhost` URL follows the host the page was opened on, so on the LAN (`run_all.py --lan`) the buttons open `http://<this PC>:5175` / `:5174` |

The FastAPI backend in [`../backend`](../backend/README.md) already serves Sales, Revenue, DCS and Inventory, so screens can move over one area at a time.

Mock data persists in `localStorage` (`pss-inventory-mockdb-v1`). Delete that
key to reset it. The contract the backend must implement is in
[API_CONTRACT.md](API_CONTRACT.md).

## Layout

```
src/
  api/          client.ts (fetch wrapper, ApiError) · types.ts (contract) · endpoints.ts
  app/          router.tsx · routes.tsx (registry of migrated screens)
  config/       navigation.ts: every screen, sidebar grouping, legacy source file
  layouts/      AppLayout · Sidebar · Topbar
  components/   PageHeader · DataTable · Pagination · Badges · ConfirmModal · ActivityLogModal · Toast
  features/     dashboard/ · aircraft-cabins/ (reference CRUD module) · placeholder/
  mocks/        MSW worker, handlers, persisted mock db
  styles/       theme.css (design tokens from the prototype) · layout.css · components.css
  utils/        formatting, CSV export, date-range presets
```

## Migration status

| Screen | Status |
|---|---|
| Inventory Dashboard | ✅ Migrated. Now fed by the Sales, Revenue, DCS and Inventory APIs |
| Aircraft Cabins | ✅ Migrated. Reference module: server-side filter/paging, unique-code validation, real audit log |
| Operating Airports | ✅ Migrated. Split view with detail panel, linkable (`?airport=<id>`), status change with audit log |
| Aircraft Types | ✅ Migrated. One weight set per model, picked from the IATA catalogue; duplicates rejected on add **and** edit |
| Aircraft Configuration | ✅ Migrated. Cabin layout now saved and checked against Aircraft Cabins; seats must add up to the total |
| RBDs Setup | ✅ Migrated. Sortable; per-RBD time limits per channel with overlap validation and copy-from-Back-Office |
| City Pairs | ✅ Migrated. Airports come from Operating Airports; market and miles derived; unique routes |
| DCS Airports | ✅ Migrated. One config per airport, real status field, tabbed form, check-in/boarding timeline validation |
| Metropolitan City | ✅ Migrated. ≥2 airports per metro code, an airport in only one metro, operating airports highlighted |
| SSR Management | ✅ Migrated. Codes from a catalogue (UMNIR→UMNR fixed); the code filter now works |
| Flight Schedules (+ Add/Edit wizard) | ✅ Migrated. Legs saved and chained, no double-booked flight numbers, split/extend with previews, remarks on status changes, per-schedule history |
| Flight Lists (+ Transfer Passengers) | ✅ Migrated. Dated flights generated from schedules. Per-cabin counts come from (mock) PNRs. Per-date aircraft swap and retiming with a seat-fit check; lock and sales toggles; cancel only when empty; PNR transfer with a seat check |
| Offer Templates (+ Settings, Restrictions, History) | ✅ Migrated. Stable IDs (the prototype renumbered them, orphaning settings). Cabin → group → RBD allocation with live validation shared with the server. RBDs come from RBDs Setup. Restrictions come with an applicability checker |
| Background Jobs | ✅ Migrated. Real jobs that apply a template to a schedule's flights, with applied / skipped / failed results per flight |
| RBD Offer (per flight) | ✅ Migrated. The applied template's authorized seats vs. bookings per RBD, with nested availability |
| Availabilities Tracking | ✅ Migrated. Dated flights with per-RBD availability from the applied offer. Real status and a working GDS filter |
| Connecting Flights | ✅ Migrated. Hub-matched pairs with live transit vs. DCS minimum-connection-time checks, per-date operation checks, fare split and publish flag |
| Flight Timetable | ✅ Migrated. Built from published schedules, including multi-stop O&Ds and +1 arrivals. Publishing creates a numbered version and flags later schedule changes |
| Ancillary Management (catalogue) | ✅ Migrated. Categories are a managed resource. Details depend on the category, and drafts are checked before they can go live. Also: prices, route and passenger applicability, image upload, grid/list views and CSV export. Seat-selection prices are set per seat map (see Seat Pricing) |
| Seat Mapping (+ editor) | ✅ Migrated. Layouts per aircraft model with cabins, facilities, exit rows, wing, zones and seat features (with placement rules). Seats can be blocked, removed or made a lavatory. The row-13 skip works, and there's an optional upper deck. Tails can be assigned only when their configured seats match |
| Seat Pricing (per seat map) | ✅ Migrated. Prices per seat and per zone, by passenger type, linked to Seat Selection products. Shown as a price heatmap on the seat map. Drafts are saved, and publishing creates versions |
| All other sidebar screens and sub-pages | 🔲 Routed with a placeholder. The sidebar shows a grey dot next to each |

**To migrate a screen:**

1. Add its types and endpoints.
2. Add mock handlers.
3. Build it under `src/features/<name>` with the shared components.
4. Register it in `src/app/routes.tsx` under the path from `config/navigation.ts`.

**Shared building blocks** (use these for new screens): `crudApi`/`crudHooks` in `src/api/crud.ts`, `createCrudHandlers` in `src/mocks/handlers/crud.ts`, `SidePanel`/`SplitLayout`, `SearchableSelect`, `useAirportOptions`, and sortable `DataTable` columns.

**Fixes over the prototype so far:**
- Cabin status badges now open the confirm dialog. In the prototype the click handler never fired.
- Duplicate cabin codes are rejected.
- Activity logs record real actions with field-level diffs.
- Cabin edits survive a page refresh.
- Days of operation use one format everywhere (ISO weekdays 1–7), replacing the prototype's mix of ["Mo",…] and boolean[7].
- The schedule wizard now saves legs, SSR limits, baggage, connection overrides and comments; the prototype saved only 4 fields.
- Flight List shows flights generated from Flight Schedules; the prototype listed 20 random, unrelated flights. It uses one seat formula: booked = ticketed + unticketed, available = capacity − booked.
- Offer template IDs are permanent. The prototype renumbered them after every change, so one template could inherit another's settings.
- Settings only accept RBDs that are active in RBDs Setup; the prototype had a hardcoded A–Z list.
- The Restrictions Log is the real change history; the prototype showed canned entries for four IDs.
- Transfer Passengers actually moves PNRs and updates both flights; the prototype only reset the screen.
- Availability status is real (the prototype derived it from `id % 2`), and the GDS filter now filters.
- Connecting flights are checked: segment 2 must leave from the hub where segment 1 lands, within the hub's minimum connection time, on dates both flights operate. The prototype accepted any two flight numbers.
- The timetable comes from the schedules; the prototype showed 8 hardcoded routes of static rows. "Publish" now stores a version; in the prototype it only showed a toast. Export writes one CSV of what's on screen.
- Ancillaries:
  - Category-specific required fields (weight, meal type, subcategory, booking cut-off…) are checked; the prototype checked only name and category.
  - Categories added in the UI are saved; the prototype kept them in memory only. Wi-Fi, Lounge and Insurance products, which were orphaned, now appear.
  - The Halal badge comes from the "Halal" tag, not guessed from product names.
  - The status filter no longer hides featured items.
  - Import (which did nothing) was removed and Export now works.
- Seat maps:
  - Seat maps belong to the real fleet; the prototype kept its own third aircraft list, with types such as E195-E2 that exist nowhere else. A tail can fly a layout only when its configured seats match.
  - Editing cabins no longer silently drops blocked seats, zones or exits. Positions are stable, and the editor says what it cleared.
  - "Row 13 availability" actually skips row 13 in the numbering.
  - An emergency exit no longer deletes the seats in its row.
  - Exits can be removed.
  - The activity log is real; the prototype seeded fake entries such as "Emergency Exit Removed".
  - Leaving with unsaved changes asks first.
  - Aircraft status and jump seats stay in Aircraft Configuration, where they belong; the prototype duplicated them in the seat map.
  - Global drafts were dropped: edits stay local until you save.
- Seat pricing:
  - Prices are saved and versioned; the prototype kept them in memory and lost them on refresh.
  - Price colours follow the prices in the plan; the prototype used hardcoded BDT tiers.
  - A seat price overrides its zone's price, and prices can differ by passenger type.
  - Children and infants can't be sold exit-row seats.
  - Prices that point at seats or zones since removed from the layout are flagged, and they block publishing until cleared.
- Seed data adds 4 published international schedules, one of them multi-stop (BS321 DAC→CGP→AUH). The prototype's schedules were all single-leg domestic, which left the timetable's international section empty.
- The 40 airports the prototype generated at random now use their real IATA/ICAO codes; it had `LON`/`NEW`/`TOR` instead of LHR/JFK/YYZ. They also have real time zones and 2026 daylight-saving dates. Unknown fields show "—" instead of random values.
