# PSS Inventory Module — Project Analysis

**Product**: PSS-Inventory (branded "US-Bangla Inventory"), the **Inventory** module of a larger airline Passenger Service System (PSS) suite. The top bar exposes five sibling modules — Inventory, Pricing, Sales, Post Flight Management, Reports — plus an Administration link to `../../PSS Admin Module/Homepage/Homepage.html`; only **Inventory** is implemented here.

**What this codebase actually is**: a static **front-end prototype**, not a working application. There is no backend, no build system, no package manager, and no shared JS/CSS files — every screen is one self-contained `.html` file (Bootstrap 5 + Font Awesome 6 + vanilla JS, occasionally SheetJS for Excel export or Chart.js for charts, all loaded from CDN). "Business logic" lives entirely in inline `<script>` blocks and operates on mock in-memory or `localStorage`-backed data. Treat everything below as **prototype behavior**, useful for understanding intended workflows and UI rules, not as a spec of a live system.

This document was produced by reading every HTML file in the module in full (37 files, ~110,000 lines total) and is organized to explain, per feature area: its purpose, its UI, the actual business rules enforced in JavaScript, its data shape, how it connects (or fails to connect) to other modules, and known gaps/inconsistencies.

---

## Table of Contents

1. [Architecture & Shared Conventions](#1-architecture--shared-conventions)
2. [Information Architecture (Sidebar Map)](#2-information-architecture-sidebar-map)
3. [Inventory Homepage (Dashboard)](#3-inventory-homepage-dashboard)
4. [Aircraft Manage](#4-aircraft-manage)
   - 4.1 [Aircraft Cabins](#41-aircraft-cabins)
   - 4.2 [Aircraft Types](#42-aircraft-types)
   - 4.3 [Aircraft Configuration](#43-aircraft-configuration)
   - 4.4 [Seat Mapping](#44-seat-mapping)
   - 4.5 [Ancillary & SSR Groups](#45-ancillary--ssr-groups)
   - 4.6 [RBDs Setup](#46-rbds-setup)
   - 4.7 [Offer Templates suite](#47-offer-templates-suite)
5. [Airport Manage](#5-airport-manage)
   - 5.1 [Operating Airports](#51-operating-airports)
   - 5.2 [DCS Airports](#52-dcs-airports)
   - 5.3 [City Pairs (Route)](#53-city-pairs-route)
   - 5.4 [Metropolitan City](#54-metropolitan-city)
6. [Flight Schedule](#6-flight-schedule)
   - 6.1 [Flight Schedules + Add Flight Schedule + Background Job List](#61-flight-schedules--add-flight-schedule--background-job-list)
   - 6.2 [Flight List suite](#62-flight-list-suite)
   - 6.3 [Connecting Flights](#63-connecting-flights)
   - 6.4 [Flight Timetable](#64-flight-timetable)
   - 6.5 [Availabilities Tracking](#65-availabilities-tracking)
7. [Inventory Template (dev scaffold)](#7-inventory-template-dev-scaffold)
8. [Cross-Module Data Flow — What's Real vs. Cosmetic](#8-cross-module-data-flow--whats-real-vs-cosmetic)
9. [Consolidated List of Known Issues & Technical Debt](#9-consolidated-list-of-known-issues--technical-debt)
10. [File Inventory](#10-file-inventory)

---

## 1. Architecture & Shared Conventions

- **Stack**: HTML5 + Bootstrap 5.3 + Font Awesome 6.4 + vanilla ES6 JS. Google Fonts (`Inter`, some drafts use `Playfair Display`/`DM Serif Display`). No framework (React/Vue/etc.), no bundler, no TypeScript.
- **Chrome shared by (almost) every page**:
  - A fixed, collapsible left **sidebar** (`--sidebar-width: 260px`, collapses to 60px), grouped into three `.submodule-header` sections — **Aircraft Manage**, **Airport Manage**, **Flight Schedule** — plus one expandable submenu (Ancillary & SSR Groups). The sidebar brand/logo links to `../Inventory Homepage/Inventory_Homepage.html` from every single page — confirmed as the universal "home" target.
  - A fixed **top bar** with 6 module-switch buttons (Inventory active, Pricing/Sales/Post Flight Management/Reports inert, Administration → `../../PSS Admin Module/Homepage/Homepage.html`).
  - A floating, draggable **"Color Customizer"** theme widget (CSS variable presets + custom pickers, persisted to `localStorage`) — present on virtually every page, pure UI chrome unrelated to business logic.
  - Sidebar-collapsed state persists via `localStorage`.
- **CRUD UI patterns** (inconsistent across modules — at least three distinct patterns are used for "add/edit"):
  - **Modal-based** (Bootstrap modal dialogs) — e.g. Ancillary, SSR Management, Metropolitan City.
  - **Split-view** (table shrinks, a slide-in side panel/form appears) — e.g. Aircraft Types, Aircraft Configuration, RBDs Setup, Connecting Flights, City Pairs.
  - **Full-page wizard** (multi-step, dedicated page) — Add_flight_schedule.html, Edit_flight_list.html.
- **Persistence**: most modules persist their working data set to `localStorage` (often with a versioned key, e.g. `DATA_VERSION`/`STORAGE_KEY_v17`, so the mock data auto-resets when the schema changes during development). Several modules (Aircraft Cabins, SSR Management, City Pairs on load, Metropolitan City's activity log) **do not** persist, or actively wipe storage on every load — edits vanish on refresh. This is called out per-module below.
- **Activity Log / History**: nearly every module has an "Activity Log" or "History" modal. At least **four different visual/CSS implementations** exist across the codebase (a plain list in Aircraft Cabins; a `log-*` gradient/table design in Aircraft Configuration and DCS Airports' older draft; a shared `al-*` "timeline" component used in Aircraft Types, Seat Mapping, Operating Airports, DCS Airports (current), City Pairs, Connecting Flights, Offer Templates family, SSR Management; and a distinct table-based design in Seat_Mapping_v10.html). In most modules these logs are **entirely fabricated** (`Math.random()`-generated entries with canned users like "Admin User"/"John Doe (Operations)") rather than a true audit trail of what the current user actually did in the session — this is called out explicitly wherever confirmed.
- **Export**: mix of CSV, SheetJS-generated `.xlsx`, and non-functional `alert()`-only stubs — inconsistent per module (noted below).
- **No real aircraft/airport/RBD/cabin master data is shared between modules.** Despite the sidebar strongly implying a pipeline (Aircraft Types → Cabins → Configuration → Seat Mapping; Operating Airports → DCS/City Pairs/Metro City; RBDs Setup → Offer Templates/Settings), **every page hardcodes its own independent list** of aircraft types, airports, cabin classes, or RBD codes. Overlaps between modules are coincidental (same real-world IATA codes typed independently) rather than a shared data source or foreign key. This is the single most important architectural fact about the prototype and is detailed per-module and summarized in [Section 8](#8-cross-module-data-flow--whats-real-vs-cosmetic).
- **Numbering/ID conventions**: several modules bake in a fake sequential ID space that assumes a particular seed size (e.g. Offer Templates IDs starting at 101, City Pairs' `nextId` starting at 56 despite only 20 seed rows) — leftover artifacts of iterative mock-data authoring, not meaningful business rules.

---

## 2. Information Architecture (Sidebar Map)

```
PSS-Inventory (logo → Inventory Homepage)
├── Aircraft Manage
│   ├── Aircraft Cabins
│   ├── Aircraft Types
│   ├── Aircraft Configuration
│   ├── Seat Mapping
│   ├── Ancillary & SSR Groups (expandable)
│   │   ├── Ancillary Management
│   │   └── SSR Management
│   ├── RBDs Setup
│   └── Offer Template  (→ Settings, Restrictions, Restrictions Log)
├── Airport Manage
│   ├── Operating Airports
│   ├── DCS Airports
│   ├── City Pairs (Route)
│   └── Metropolitan City
└── Flight Schedule
    ├── Flight Schedules  (→ Add/Edit Flight Schedule → Background Job List)
    ├── Flight Lists  (→ Edit, Transfer Pax, PNRGov, Booking in Progress, RBD Offer)
    ├── Connecting Flights
    ├── Flight Timetable
    └── Availabilities Tracking
```

`Inventory Template/` (not in the sidebar) holds boilerplate starter pages for building new screens.

---

## 3. Inventory Homepage (Dashboard)

**File**: `Inventory Homepage/Inventory_Homepage.html` (2,702 lines). Titled "Inventory Dashboard" — the landing page linked from every sidebar logo, functioning as a KPI/monitoring surface summarizing the whole Inventory module rather than a task screen.

**Layout** (top to bottom):
- Header: live clock, "Live" badge, **Data Filter** dropdown (All Dates/Today/Yesterday/Last 7 Days/This Month/Last Month/This Year/Last Year/Custom Range), notification bell, Export, Refresh.
- Real-time ticker bar (7 items: Departures Today 63, Arrivals Today 58, Seats Sold today 1,364 (auto-increments), Low Inventory Routes 4, Pax Checked-In 847 (auto-increments), Avg Load Factor 74%, last-sync clock).
- 5 animated KPI cards with sparklines: Total Inventory 2,892, Active Flights 127, Capacity Usage 78%, Aircraft Available 18, Low Inventory Alerts 4.
- ~20 dashboard cards: Active Flights Today (tabbed table All/Departing/Arriving/International/Domestic), System Alerts, Load Factor by Route (Chart.js bar chart), RBD Classes, Booking Status donut, Weekly Availability heatmap, extended KPI row (Waitlist/Revenue/Check-in Rate/OTP), Revenue & Booking Trend chart, Recent Activity feed, Waitlist Management table, SSR & Special Services, Ancillary Revenue Today, Active Offer Templates, Seat Map Status, Route Availability (next 7 days), Airport Weather (METAR-style), Schedule Summary, City Pairs Status, Metropolitan Cities, Connecting Flight Inventory, Interline Summary, Monthly KPI Summary.
- Footer: "PSS Inventory Module · US-Bangla Airlines" / "Admin User · Inventory Manager · v2.4.1".

**Business logic — all cosmetic, none of it is real filtering/computation**:
- Data Filter only flashes the ticker's opacity and logs to console; never recomputes any number.
- Flight tab-strip shows/hides pre-authored duplicate table panels rather than deriving from one dataset.
- Two `setInterval` loops fake liveness (Seats Sold +every 8s, Pax Checked-In +every 12s).
- Refresh button just calls `window.location.reload()`.
- Only the **Administration** topbar button actually navigates; Pricing/Sales/Post Flight/Reports are inert.
- A "Booking Trend Chart" `<script>` block is dead code: it's an inline script incorrectly combined with a `src` attribute (browsers ignore inline content when `src` is present), and there's no matching `<canvas>` in the body anyway.

**Draft history** (`draft.html`, `Draft1.html`, `Draft2.html`) — three **divergent** lineages, not one clean progression:
- `draft.html` (1,553 lines): richest alternate exploration — GDS & Channel Distribution card, Fleet Status with real tail numbers/live states, OND Route Performance, Connecting Flights w/ MCT, a Flight Timetable calendar strip, Cabin Class Capacity chart. None of this survived into the final version.
- `Draft1.html` (1,613 lines): the true code ancestor of the final file (same CSS class names, same KPI/ticker numbers, same footer version "v2.4.1") but much leaner — only 7 cards, still carries a "Module Status Overview" tile strip that was later dropped.
- `Draft2.html` (2,240 lines): third naming scheme; introduces clickable KPI cards that open a detail modal, and a module-launcher grid (both dropped in the final version, the launcher's `onclick` handlers were only stubs anyway).
- **Final** builds on Draft1's lineage and adds ~15 more analytics cards not present in any draft.

---

## 4. Aircraft Manage

### 4.1 Aircraft Cabins

**File**: `Aircraft Cabins/Aircraft_cabins.html` (1,272 lines).

**Purpose**: Master dictionary of the airline's cabin *classes* (First/Business/Economy/Premium Economy) and which sales channels (Back Office/Front Office/Agency) each is visible in.

**Features**: search/filter (status, name, code, BO/FO/Agency visibility), paginated table (15/page), Add/Edit modal (3 Yes/No radio groups for channel visibility), View-details modal, Delete-confirm modal, a two-step status-change confirm flow, Activity Log modal, CSV export.

**Rules**:
- Add/Edit requires name, code, status.
- Cabin Code dropdown allows **any letter A–Z** (`for (let i=65;i<=90;i++)`) — no uniqueness enforcement, no auto-link to name.
- Status changes require a second explicit confirm click before the record mutates.
- Every create/update/delete logs an entry, always attributed to hardcoded user "Admin".

**Data model**: `{id, name, code, showBO, showFO, showAgency, status, created, updated, updatedBy}`.

**Quirks**: `nameToCodeMap` is defined but never used (dead code). This is the **only** one of the four Aircraft Manage modules with **no `localStorage` persistence** — all edits vanish on reload.

### 4.2 Aircraft Types

**File**: `Aircraft Types/Aircraft_types.html` (2,124 lines).

**Purpose**: A reference table of real-world aircraft *models* (parsed at runtime from an embedded ~280-line "CODE - Description" string, e.g. `738 - Boeing 737-800`), used solely to hold standard per-passenger weight assumptions (Man/Woman/Child/Infant, kg) for weight-and-balance style math. **Not** a fleet/tail registry.

**Features**: full table ↔ 60/40 split table+form (not a modal), a custom searchable combobox, CSV export, `al-*` timeline Activity Log with filter chips.

**Rules**:
- Add requires an aircraft-type selection + all 4 weights as valid numbers.
- Duplicate guard **on Add only**: blocks if `{code, description}` already exists — but the seed data itself already violates this (three separate `ATT/ATR 72-600` rows with different weights exist).
- Records have **no unique id** — edit/delete match by `code+description`, so true duplicates are indistinguishable.
- Edit logs a diff string per weight field (`Man: 80kg → 82kg`).

**Data model**: `{code, description, manWeight, womanWeight, childWeight, infantWeight}`.

**Quirks**: conceptually should be the master aircraft-type table for Configuration/Seat Mapping, but neither references it; each hardcodes its own separate list with different value slugs (`'738'` here vs `'737-800'` in Aircraft Configuration).

### 4.3 Aircraft Configuration

**File**: `Aircraft Configuration/Aircraft_Configuration.html` (2,287 lines).

**Purpose**: The tail/registration-level record — ties one physical aircraft (e.g. `S2-AGE`) to an aircraft type, operating airline, total/jump seat counts, and active/deactivated status. Sits between the abstract Aircraft Type and the visual Seat Mapping layer.

**Features**: full table ↔ 55/45 split view; dynamic (but non-functional, see below) "Number of Seats Per Cabin" repeatable row group; delete-confirm; a distinctly-styled `log-*` gradient Activity Log; **XLSX export via SheetJS** (the only module in this group producing real `.xlsx` rather than CSV).

**Rules**:
- Add requires aircraft type, aircraft code, registration, airline, status, total seats. Edit disables type/code/registration/airline unconditionally (a tooltip claims this is because "the aircraft type cannot be changed once used on an upcoming flight schedule," but no such check exists in code — it's just always locked in edit mode).
- **The entire "Number of Seats Per Cabin" feature is decorative**: values are validated for completeness in the UI but `saveAircraft()` never reads or persists them.
- Likewise "Modifiable by External System" checkbox and the Total/Max Weight + Alert Threshold fields are captured but never saved.
- Cabin-name dropdown offers a 5th option, "Club Class," not present in Aircraft Cabins' canonical 4-class list.
- `DATA_VERSION='v4'` auto-wipes stored data when bumped (same pattern as Aircraft Types/Seat Mapping).

**Data model**: `{id, type, code, registration, airline, seats, jumpSeats, status}`. Registrations follow the `S2-AG*` pattern (S2 = Bangladesh ICAO prefix).

**Quirks**: seats-per-cabin, external-system flag, and weight/alert fields are all UI-only, never persisted — likely an in-progress feature.

### 4.4 Seat Mapping

**Files**: `Seat Mapping/Seat_Mapping.html` (primary, ~5,400+ lines) and `Seat_Mapping_v10.html` (alternate build).

**Purpose**: The visual seat-map designer — for a given aircraft-type + named seat-map variant + registration, builds the physical layout: cabins, seat format (`3-3`, `2-4-2`), zones, lavatories, boarding/emergency exits, wings, and per-seat equipment flags (VIP, wheelchair, baby-cot, blocked, removed). The most complex module in the project.

**Features**: table (Aircraft Type / Seat Maps / Registration / row-13-availability checkbox) → "Configuration" opens the builder; "View Seat Map" (disabled until saved) opens a read-only render; toolbar with Cabin/Cabin-List/Zones/Wing/Exit/Emergency-Exit tabs, Deck 1/Deck 2 switcher, Drafts button; drag-and-drop tool palette (seat/vip/lav/baby-cot/wheelchair/block/delete) onto single or multi-selected seats (click/shift/ctrl-click/rubber-band select); right-click context menus almost everywhere; CSV export.

**Rules** (most rule-dense module in the project):
- `computeStats()`: `structural = Σ(rowCount − emergencyExitRows) × totalColumns`; `total = structural − lavatorySeats − removedSeats`; `available = total − blockedSeats`.
- `recalcRows()`: any cabin add/edit/delete renumbers **all** rows sequentially from 1 across all cabins, remapping every seatConfig/zone/exit entry — anything that fails to remap is silently dropped.
- Cabin `seatFormat` must match `/^\d+(-\d+)*$/`; `rowTo >= rowFrom` required.
- Emergency Exit: target row must fall inside an existing cabin's range; adding one **deletes all seats in that row**.
- LAV sections: max 2 per cabin slot, 1–10 seats, occupy a full seat-format column-group (last seat visible as `'lav'`, rest hidden as `'lav-occupied'`); deleted as one unit.
- Zones: by row-range (live seat-count preview) or by current multi-selection; name required.
- "View Seat Map" is cleanly gated on whether `_savedConfig` exists.
- Drafts are **global**, not tied to a specific aircraft — any draft can be loaded into any aircraft (deliberate but easy to overlook).

**Base vs. v10 differences** (confirmed via diff):
- v10 disables Save when the layout is empty (`renderSaveBtn`); base file always allows Save (explicit comment: "an emptied/cleared aircraft layout can still be saved").
- v10 drops the VIP tool (6 tools vs base's 7) and the "Export Seat Map" function entirely.
- v10's emergency-exit overlay has `pointer-events:none` and no context menu — **once added, an emergency exit cannot be removed in v10** except by deleting the whole cabin.
- Cosmetic-only diffs: icon art, topbar height, Activity Log design (v10 uses a gradient-header table with avatar chips; base uses the shared `al-*` timeline).

**Data model**: saved config = `{id, createdAt, updatedAt, details, totalSeats, availableSeats, deck1, deck2}`, each deck holding `cabins[]`, `seatConfig{"row-col": state}`, `zones[]`, `emergencyExits[]`, `lavSections[]`, `exitSections[]`, `wings`.

**Quirks**: reuses Aircraft Configuration's Y/J/F/W cabin labels consistently (the strongest cross-module consistency found anywhere), but its own aircraft-type list is a **third**, independent list overlapping only partially with Aircraft Types/Configuration (e.g. `Embraer E195-E2`, `Bombardier CRJ-900` exist only here). Dead `.activity-logs-table` CSS survives unused. Seeded activity logs reference "Emergency Exit Removed" even though no such log entry is ever actually written.

### 4.5 Ancillary & SSR Groups

Two sibling pages plus one superseded draft.

#### Ancillary Management
**File**: `Ancillary & SSR Groups/Ancillary.html` (5,171 lines).

**Purpose**: Product-catalog manager for paid ancillaries (extra baggage, in-flight meals, seat selection, priority services, gifts/retail) **plus** a fully separate seat-map pricing engine that takes over the page when "Seat Selection" is chosen.

**Features**: category pill-nav with live counts (+ ability to add ad-hoc categories, in-memory only), grid/list toggle, search, status filter (Active/Featured); food/gift categories show secondary sub-category chips; per-card toggle Active/Draft, edit, delete, inline image change; Add/Edit modal with category-specific dynamic fields, tag taxonomy, multi-image upload, price+currency, Active/Featured/Allow-Partial-Booking toggles. Seat Selection swaps in an aircraft-type selector, horizontal/vertical seat map, click-to-tooltip pricing, a price-group summary table, and a City-Pairs applicability panel.

**Rules**:
- Category-specific required fields (weight, meal category, gift sub-category, etc.) are shown but **not actually validated** on save — only name+category are enforced.
- "Active" status filter explicitly **excludes** featured items; "Featured" filter shows featured items regardless of underlying status.
- Halal badge is inferred from tag text, name substring, meal-code (`NVML`), or a hardcoded code whitelist.
- Auto-generated SKU when blank: `CAT-XXXX` (last 4 digits of `Date.now()`).
- Seat pricing applies `{price, currency, passengerType, remarks}` to every selected seat; grouped in the summary table by identical price|currency|passengerType; tiers (Free/Low/Mid/High/Premium) are hardcoded BDT thresholds.
- Per-aircraft seat-price caches are kept separate but **never persisted** (lost on refresh), unlike the catalog itself which saves to `localStorage` (`ancillary_pss_data_v17`).

**Data model**: catalog item `{id, cat, name, code, status, featured, tags, desc, specs, image, foodSub?, giftSub?, applicableCityPairs?, passengerType?, tierDiscount?, price?, currency?, bookingPeriod?}` — 80 seed items.

**Quirks**: `wifi`/`insurance`/`lounge` categories have full form definitions and even seed data but are **orphaned** from the category nav/picker (dead categories). ~250 lines of horizontal-fuselage-rendering functions are fully defined but never called. `getSeatTypeInfo()`'s hardcoded exit/business-row assumptions **don't match** the actual rendered B737 map. Import/Export toolbar buttons have no handlers.

#### SSR Management
**File**: `Ancillary & SSR Groups/SSR_Management.html` (2,755 lines).

**Purpose**: "SSR Stock Control" — despite the name, purely a tool for defining **named, reusable groups of SSR codes** (e.g., a "meals" group bundling AVML/HNML/KSML/MOML/BBML). No actual stock/quantity/allocation concept exists anywhere in the code.

**Features**: search by group name + a multi-select SSR-code dropdown, paginated table (colored avatar, name, description, up to 8 code badges + overflow), New/Edit modal, Delete-confirm modal, Activity Log modal.

**Rules**:
- Requires a group name and ≥1 selected SSR code.
- Table defaults to **usage-based ranking** (`sortByUsage`, descending) — but `usage` is static seed data that never reflects real activity; new groups are force-ranked to the top.
- The dedicated "SSR Code(s)" search-bar dropdown is fully wired for UI state but **never actually filters the table** — only the group-name text field does.
- Activity log is entirely synthetic (30 fabricated entries, generated once per session, never reflecting real CRUD).

**Data model**: SSR master list (~63 IATA-style codes: WCHR, MAAS, meal codes AVML/BLML/CHML/..., medical MEDA/MEQT/AOXY/DEAF/DPNA, PETC/AVIH, etc.) + `SsrGroup {id, name, description, usage, codes[]}` — 16 seed groups.

**Quirks**: `UMNIR` appears as the "unaccompanied minor" code — the real IATA code is `UMNR` (likely a typo; `UNZZ` is separately and correctly listed for over-12s). No `localStorage` persistence at all.

#### Draft.html (Ancillary & SSR Groups folder)
Confirmed to be an **earlier iteration of Ancillary.html** (93% line-identical), not related to SSR Management. Differences: an older serif font theme; missing the "Add Category" feature; missing the seat-pricing "Remarks" field; smaller seed set (77 vs 80 items); visible UTF-8 mojibake in seat-tooltip strings (cleaned up in the final); older `STORAGE_KEY='ancillary_pss_data_v6'` vs final's `v17` (implying many undocumented interim versions existed).

### 4.6 RBDs Setup

**File**: `RBDs Setup/RBDs_setup.html` (3,167 lines). (A `Solution Architecture.docx` also lives in this folder but is a binary Word document outside the scope of this code analysis.)

**Purpose**: Master data setup for Reservation Booking Designators (RBDs) — the single-letter fare/booking classes (A–Z) — plus per-distribution-channel (Back Office/Front Office/Extranet Agency/GDS) ticketing/queue time-limit templates and combinability rules.

**Features**: full table ↔ split-view Add/Edit; search (Name/Code/Level), status filter, sortable columns, pagination, Excel export; Add/Edit form (Name, single-letter Code, Level 0–200 with tiered-access tooltip, Broadcast-to-GDS, Status, FFP Class, Max Availability, Combinability Type); "Time Limit Template Configuration" with 4 channel tabs each holding booking-period/time-limit rows, per-channel edit lock, "Copy from Back Office," a reusable named-Template Manager, a Time Limit History modal, and an Activity Log.

**Rules**:
- Code must be a single letter (`/^[A-Za-z]$/`), unique on create.
- Level required, 0–200; tooltip defines access tiers (0–50 public, 51–85 private/vendor, 86–99 company-only, 100+ specific-user).
- Only one channel is editable at a time unless "Global Edit" is toggled.
- "Copy from Back Office" refuses to run if Back Office has no rows.

**Data model**: `{id, name, rbd, level, status, broadcast, ffpClass, maxAvailability, combinability, channelData}` — 26 seed rows (A–Z).

**Quirks**: "Combination Only" is offered in the Combinability dropdown but never referenced by any logic. History modal shows fully hardcoded mock data. **Critically, `Offer Templates/Settings.html` hardcodes its own A–Z `rbdOptions` list rather than reading this module's data** — deactivating or renaming an RBD here has zero effect anywhere else in the system.

### 4.7 Offer Templates suite

Five interlinked files: `Offer_templates.html` (hub), `Settings.html`, `Restrictions.html`, `Restrictions_log.html` (all reached from the hub), and a shared `activityLogData` localStorage key.

#### Offer Templates (hub)
**File**: `Offer Templates/Offer_templates.html` (2,954 lines).

**Purpose**: Master list of named fare/product bundles (e.g. "BS321 INT DAC-CGP-MCT"), fanning out per-row to Settings and Restrictions, and via a History modal to the Restrictions Log.

**Features**: table (ID/Name/Category/Status/Settings/Restrictions/Actions/History), pagination, a "Quick Search & Filters" panel (multi-select City Pairs/Aircraft Types/Code Share Type, Load Factor range, etc.), Add/Edit/Delete/Duplicate modals, Status-change confirm, per-row History modal, global Activity Log.

**Rules**:
- `renumberIds()` runs after **every** add/edit/delete/duplicate: sorts by current id and reassigns sequential ids from 101 — **ids are not stable identifiers**.
- Duplicate: new row = `{...orig, id: nextId, name: orig.name + '-Copy'}`.
- Filters (Aircraft Types/City Pairs/Code Share) are all loose substring heuristics against the template's `name`/`category`, not real joins.
- `DATA_VERSION` guard wipes/reseeds localStorage on schema change.

**Data model**: `{id, name, category, status: active|deactivated}` — 20 seed rows.

**Navigation (confirmed)**: row → `Settings.html?id=&name=&category=&status=` (new tab); row → `Restrictions.html?id=&name=` (new tab); History modal → `Restrictions_log.html?id=&name=` (new tab). Settings and Restrictions never link to each other directly.

**Critical integration bug**: because `Settings.html`/`Restrictions.html` key their own localStorage as `offerTemplate_<id>_*`, and this page's `renumberIds()` constantly reassigns which template owns which id, **a create/delete on this page can silently orphan another template's Settings/Restrictions configuration** (data attaches to whichever template currently holds that numeric id, not to a stable entity).

#### Restrictions
**File**: `Offer Templates/Restrictions.html` (4,009 lines).

**Purpose**: NOT fare-rule restrictions — an **applicability whitelist/blacklist editor** per template: which Aircraft Types, City Pairs, allowed Flight Numbers, Partners, and CodeShare Types the template may apply to.

**Features**: 5 card-list sections each with Add/Clear-All; Authorized/Unauthorized/All status filter (click a card to flip status); a Quick Stats bar (missing CodeShare from its tally — a UI gap); Reset/Save Changes.

**Rules**: aircraft dropdown filters out already-added items; departure/arrival airports must differ; connecting airport must differ from both; Flight Numbers have **no** status field (pure allow-list); data scoped per-template via `offerTemplate_<id>_*` keys, falling back to a shared default set if no template id is present.

**Quirks**: its own aircraft-type list and city-pair display format (`"DAC → CGP"`) don't match Offer_templates.html's independent lists/format (`"DAC - CGP"`).

#### Restrictions Log
**File**: `Offer Templates/Restrictions_log.html` (1,362 lines).

**Purpose**: Read-only audit viewer for a template's lifecycle events (Created/Modified/Activated/Restriction/Deactivated).

**Reality**: `generateRestrictionLogs()` returns **hardcoded** logs only for template ids 101/102/104/105; every other id falls back to a generic canned set. Because `renumberIds()` on the hub page constantly reshuffles which template owns which id, these logs attach to whichever template currently has that id — **entirely decorative, disconnected from the real toggles made in Restrictions.html** (the canned "RESTRICTION" entries reference concepts like blackout dates/SSR limits that don't exist anywhere in the real Restrictions data model).

#### Settings
**File**: `Offer Templates/Settings.html` (4,217 lines).

**Purpose**: The real inventory-allocation engine — per template (or per actual flight, when opened via a Flight Schedule/Flight List "Preview"/"Edit Offers" link), configures **Cabin → Group → RBD** with seat allocation, nesting strategy, overbooking, and waitlist parameters. The closest analog to a genuine PSS class/nesting screen.

**Rules (the most substantive logic in this whole group)**:
- Group offers are capped to the cabin's remaining unassigned capacity; the **first** group under a cabin always absorbs whatever the others don't use, keeping the sum exactly equal to capacity.
- RBD offer input is hard-capped at `group offer + cabin overbook pool − what other RBDs in that group already use`; save is blocked if exceeded.
- RBD overbook offer is similarly capped against the cabin's overbook pool.
- Hierarchical delete protection: cannot delete a Cabin while Groups reference it; cannot delete a Group while RBDs reference it.
- Only one Cabin/Group/RBD row can be in edit mode at a time, page-wide.
- "All Economy" declaration collapses all cabins' capacity into Economy — but its Start/End Date inputs are **never read**, so the claimed "applies for a date range only" behavior doesn't exist; the change is immediate and permanent.

**Reached via**: Offer Templates hub's Settings link, and reused for Flight Schedule/Flight List "Edit Offers"/Preview flows via extra URL params (`fromPreview`, `flightNumber`, `route`, `dateRange`, `operatingDays`, `source`).

**Quirks**: `rbdOptions` (A–Z) and `cabinOptions` (F/J/W/Y) are hardcoded, not read from RBDs Setup/Aircraft Cabins — you can assign a deactivated or nonexistent RBD. Its Activity Log button actually shows the **parent template's** generic log (via the shared `activityLogData` key), not this page's own Cabin/Group/RBD edits, which are **never logged anywhere**.

---

## 5. Airport Manage

### 5.1 Operating Airports

**File**: `Operating Airports/Operating_airports.html` (3,841 lines). No draft variant.

**Purpose**: Master airport reference — identity, geography, timezone/DST, and infrastructure (runways, terminals, hub-for airlines, contact info). Conceptually the canonical airport master, though (per Section 8) nothing else actually reads it.

**Features**: table + status filter, split view with a rich read-only detail panel (coordinates, IATA/ISO country code, timezone/DST section, additional info); status-toggle-only editing (no Add/Edit/Delete of airport records exists at all); Activity Log; XLSX export.

**Rules**: status toggle persists per-airport via `localStorage['airport_status_<id>']`, independent of the rest of the (regenerated-each-load) record. DST section conditionally shows Summer start/end dates or a "no DST" notice.

**Data model**: 14 hand-authored real airports + 40 procedurally generated ones (54 total). Procedural IATA codes are derived naively as `name.split(' ')[0].substring(0,3).toUpperCase()` — e.g. "LONDON HEATHROW" → `"LON"` (real code `LHR`), "NEW YORK JFK" → `"NEW"` (real code `JFK`) — **these are wrong and conflict with the real codes typed independently elsewhere** (City Pairs uses `LHR`/`JFK`/`YYZ` correctly).

**Quirks**: no Add/Edit/Delete UI for airports at all — only a status toggle and read-only view.

### 5.2 DCS Airports

**Files**: `DCS Airports/Dcs_airports.html` (current) and `draft.html` — a full diff shows these are **not** a feature fork; core data/logic is byte-identical between them. The only real difference is the Activity Log/History **UI**: `draft.html` uses an older classic-table modal (with date-range filtering and its own pagination, plus messy duplicate button wiring); the current file replaces both modals with the shared `al-*` timeline component (and drops the date-range filter/pagination in the process).

**Purpose**: Per-airport Departure Control System (check-in) configuration — Type B teletype addressing, check-in/boarding windows, PNL/ADL/PAL/CAL message timing, domestic/international connection-time matrix, baggage/bag-tag handling, go-show policy, external DCS vendor (Altea/Quick DCS), APIS fields. Modeled closely on real airline host-system configuration screens.

**Rules**: **no validation at all** in the save handler beyond numeric coercion — no min≤max check on connection times, no IATA-code format check, no uniqueness check, no email format check.

**Confirmed bug**: the field labeled "Send SSR DOC in PNL/ADL/PRL" (`sendSsrDoc`) is **overloaded** to also represent the airport's Active/Deactivated status — the status filter checks `airport.sendSsrDoc === 'Active'/'Deactivated'`, and toggling the *separate*, correctly-named "Send SSR DOC" checkbox in the edit form actually flips the row's displayed status. This is a genuine data-model bug, not cosmetic.

**Data model**: ~50 fields per record (Type B addressing, timing windows, 4-category connection-time matrix, ~15 operational toggles, APIS fields, bag-tag enum). 24 generated rows (30 minus 6 hardcoded-removed).

**Quirks**: connection-time matrix supports 4 distinct domestic/international combinations but every generated row uses identical `min:30/max:1440` defaults — the differentiation is never exercised by mock data.

### 5.3 City Pairs (Route)

**File**: `City Pairs/City_pairs.html` (3,756 lines). No draft variant.

**Purpose**: Origin–(optional connecting)–destination route records — level-based sales-channel visibility, mileage (TPM/MPM), APIS applicability, and passenger-data requirements per market. A faithful match to the real airline "city pair" concept.

**Rules**:
- `distanceMiles = distanceKm * 0.539957` (km → nautical miles, correct for TPM/MPM convention).
- A tooltip documents 5 sales-visibility level bands (1–50 public, ..., 150+ hidden from Sales/Pricing/Reports) — but the form's Level input is capped `max="110"`, so the documented "150+" band **cannot actually be entered**.
- Save only requires departure/arrival/market/distanceKm/apisActivated — no check that departure≠arrival, no duplicate-route detection, no market/route cross-validation (a Dhaka–Chittagong pair could be marked "International").

**Data model**: 20 seed rows (5 domestic + 15 international); airport dropdown hardcodes 23 real IATA codes independently of Operating Airports.

**Critical bug**: `DOMContentLoaded` **unconditionally clears** `cityPairsData`/`activityLogs`/`nextId` from `localStorage` on every page load (console logs "Using default data" every time) — **all user edits are silently discarded on refresh** despite the save function appearing to work correctly.

### 5.4 Metropolitan City

**Files**: `Metropoliton City/Metropoliton_city.html` (current, larger) and `Draft.html` (older, smaller) — again, diff confirms this is purely an **Activity Log UI upgrade** (plain Bootstrap list → shared `al-*` timeline component); the core table/data/modal logic is identical in both.

**Purpose**: Groups multiple physical airports under one 3-letter metro code (e.g. `LON` → LHR/LGW/STN/LTN/LCY/SEN) — a faithful implementation of the real IATA "metropolitan area code" concept used for fare construction.

**Rules**: Metro Code is chosen from a dropdown that auto-fills read-only City/Region/Continent, then renders a checkbox list of that metro's known airports (all pre-checked). **No uniqueness enforcement** — the same metro code could be added twice. `duplicateMetro()` appends `" copy"` to the code, producing an invalid (non-3-letter) code that isn't re-validated.

**Data model**: `{code, name, region, continent, airports[]}` — 25 seed metro groupings (worldwide generic examples — no US-Bangla airports like DAC/CGP/ZYL appear in any metro grouping here).

**Quirks**: per-row airport "remove" (×) tag is DOM-only cosmetic (never updates the underlying model — reappears on refilter); the "add airport" link is an unimplemented `alert('Demo: ...')` stub; Activity Log is entirely synthetic and disconnected from real CRUD, unlike Operating Airports/DCS Airports/City Pairs where logs at least reflect real actions.

---

## 6. Flight Schedule

### 6.1 Flight Schedules + Add Flight Schedule + Background Job List

**Confirmed navigation chain**: `Flight_schedules.html` → (Add/Edit) → `Add_flight_schedule.html` → (Step 5, "Apply offer template modifications") → `Background job list.html`. **`Flight_timetable.html` is not part of this chain** — it's reached only via the sidebar and uses entirely separate, incompatible mock data.

#### Flight Schedules
**File**: `Flight Schedules/Flight_schedules.html` (2,412 lines).

**Purpose**: Master list of recurring flight schedules (day-of-week frequency patterns, e.g. "BS101, Mo/We/Fr/Su, DAC→CXB, 28-10-2025 to 30-12-2025").

**Features**: rich filter panel (flight number, aircraft type/registration, GMT/LT toggle, day-of-week toggles, sale/publish/publish-status checkboxes); table with 3 independently-toggleable statuses per row (Flight active/inactive, Sales open/close, Web Check-in on/off) plus a separate Publish/Unpublish flag; Activity Logs, per-flight History, Split Schedule, Extend Schedule modals.

**Rules**:
- Each of the 3 statuses requires a confirm modal with remarks before toggling, and is logged.
- **Split Schedule**: splits by date or by day-of-week, requiring ≥1 day on each side of the split; new row is a shallow copy of the original.
- **Extend Schedule**: requires new end date + ≥1 operating day; only mutates `endDate`/`operatingDays` in place — despite UI text claiming "additional flight instances will be created," **no such generation logic exists anywhere**.
- "Only unpublished" filter checkbox is actually implemented as "end date has passed" — unrelated to the real `publishStatus` field of the same name used everywhere else in the UI.
- History/Activity entries are auto-seeded with `Math.random()`-generated fake users/timestamps if none exist — decorative, not derived from real sessions.

**Data model**: `{flightNumber, route, time, aircraftName, aircraftReg, operatingDays[], startDate, endDate, flightStatus, salesStatus, webCheckinStatus, publishStatus}`, persisted to `localStorage['flight_schedules_data']`. 13 hand-authored + 17 generated rows (BS101–BS130).

#### Add Flight Schedule
**File**: `Flight Schedules/Add_flight_schedule.html` (3,793 lines).

**Purpose**: 5-step wizard for creating/editing a schedule's full configuration bundle: Aircraft Type → City Pairs (multi-leg) → Passenger Rules (SSR/Ancillary) → Operational Rules → Offer Setup.

**Rules**:
- **No per-step validation** — the step navigator can jump anywhere regardless of completion.
- `saveFlightSchedule()` validates only 4 things: flight number, aircraft, start/end date, ≥1 operating day. **Steps 2–4's data (extra legs, passenger config, SSR, ancillary services, operational rules, baggage limits) is never validated, and — critically — never actually saved to the persisted schedule object at all.**
- Route/time saved to the schedule come only from the **first** leg (first-DOM-match `querySelector`), defaulting to `"DAC → CXB"` if unset.
- The only concrete "background job" trigger in the entire module is the Step 5 "Apply offer template modifications" button — it stores context in `sessionStorage` and opens `Background job list.html`.
- Offer-template selection per leg is persisted **globally** (not scoped per-schedule) to `localStorage['offerSelections']`, keyed `${dep}-${arr}-leg${n}` — editing one schedule's offers can bleed into another's.

**Terminology mismatch**: the wizard calls this "offer template modification" throughout, but the resulting job's description string in Background Job List says **"Apply nesting template on schedule..."** — inconsistent naming for the same concept across the two pages.

**Data model additions**: `legData[]` (city-pair legs, → `localStorage['cityPairLegsData']`), `offerSelections` (→ `localStorage['offerSelections']`), reads `offerTemplatesData` written by the Offer Templates module (real cross-page integration, with a 15-item hardcoded fallback).

#### Background Job List
**File**: `Flight Schedules/Background job list.html` (1,340 lines).

**Purpose**: A job-queue monitoring view — but scoped in this mock **only** to "apply offer template on schedule X" jobs (not schedule-expansion jobs, contrary to a natural assumption).

**Reality**: always shows exactly **4 hardcoded jobs** (one each: Created/Processing/Succeeded/Failed), regenerated identically on every page load; the schedule label is built from `sessionStorage` values set by Add_flight_schedule.html's flow (or hardcoded fallback text if opened directly). The one "failed" job carries a fabricated but plausible-looking error (`"This offer template cannot be used for this city pair."`). No real status transitions/polling exist. A full stats-summary card row (Total/Failed/Pending/Success) is defined in CSS but **never rendered in the HTML** — dead/abandoned feature. Job IDs render as links but go nowhere (`href="#"`); pagination controls are decorative.

### 6.2 Flight List suite

**Confirmed workflow**: `Flight_list.html` is the entry point — a paginated grid of dated flight departures — with a per-row action-button cluster meant to branch into 5 destinations, though the actual wiring is inconsistent.

**File**: `Flight List/Flight_list.html` (4,639 lines).

**Rules**: `available = capacity - ((booked+ticketed+notTicketed) - voided)`; `loadFactor = round(((booked+ticketed+notTicketed)-voided)/capacity*100)`; locking a flight disables every other action on that row; "pending reservations" filter is approximated as `booked > ticketed`; "overbooked" filter = `available < 0`.

**Action-button destinations (confirmed by code, not assumption)**:
| Button | Destination | Context passed |
|---|---|---|
| Edit | `Edit_flight_list.html` | `localStorage['currentEditFlight']` |
| Transfer Pax | `Transfer_pax.html` | full row via URL query string |
| PNRGov | `PNRGov.html` | **nothing** |
| "RBD Offer" | **`../Offer Templates/Settings.html`** (not `RBD_offer1.html`!) | `fromPreview=true&source=flightList&flightNumber=...` |
| Booking in Progress | `Booking_in_progress.html` | **nothing** |

This means **`RBD_offer1.html` is orphaned** — despite being a fully-built, on-topic Cabin/Group/RBD nesting screen for a flight, no button in the whole module actually links to it (confirmed via full-tree grep).

- **Edit_flight_list.html** (3,867 lines): a 5-step wizard mirroring Add_flight_schedule.html's structure (Flight Settings → City Pairs → Passenger Rules → Operational Rules → Offer Setup) for editing one specific flight. Validates airline code (2 chars), flight number, aircraft, cabin, date range required and start≤end, ≥1 operating day. `saveFlightSchedule()` only logs to console and shows a success modal — **edits are never written back into `flightData`/`localStorage['flightData']`.**
- **Booking_in_progress.html** and **PNRGov.html**: both are **unbuilt placeholders** — confirmed 99.9% byte-identical to each other, containing only the shared chrome and a literal `<!-- REMOVED ALL MAIN CONTENT -->` comment where content should be.
- **RBD_offer1.html** (2,915 lines): three linked CRUD tables — Cabin, Group, RBD — modeling per-flight seat inventory subdivision with overbooking/waitlist/nesting rules (bounds like 0–20 or 0–40 enforced live via a delegated change listener). Fully built but orphaned from navigation (see above). Its "History" and "Export Data" buttons are `alert()`-only stubs; a `generateRandomData()` function is defined but never called.
- **Transfer_pax.html** (2,949 lines): passenger-transfer/re-accommodation workspace. Original Flight pane populated from URL query params; Destination Flight found via a (non-functional — the search fields don't actually filter) static results table; drag-and-drop of PNR blocks (supports multi-select via checkboxes) into a destination drop-zone arms the Transfer button; a Transfer Confirmation modal collects reason codes (Flight cancelled, Involuntary downgrade/reroute, Schedule change, Strike, Weather) but `confirmTransfer()` **only resets UI state — no actual passenger data is moved** (there's no underlying data model to move; it's DOM-only).
- **Draft.html** (in this folder): confirmed to be an earlier save of Transfer_pax.html, lacking URL-parameter integration (hardcodes "BS101" regardless of which flight was clicked) — not linked from anywhere, a leftover.

### 6.3 Connecting Flights

**Files**: `Connecting Flight/Connecting_flights.html` (current, 3,815 lines) and `draft.html` (3,339 lines, earlier build — adds/removes: `Connecting_flights.html` adds a full Activity Logs modal, a derived "complete route" summary, curated realistic routes, named date-range presets with live filtering, and a data-version migration guard, none of which exist in `draft.html`).

**Purpose**: CRUD editor for two-segment connecting-flight pairings (Segment 1 A→B, Segment 2 B→C) with transit time, fare-split percentage, days of operation, and a validity date range.

**Critical gap**: despite the real-world premise (minimum connection time / interline / through-fare rules), **no MCT, interline, or through-fare eligibility logic exists anywhere in the code** — `transitTime` is a free-text field with no relationship checked against anything. `fareAssignment` is a free-text 2-value split never validated to sum to 100%.

**Rules**: required-field-only validation on save (no cross-field checks — segment2's origin isn't verified to equal segment1's destination); date-range filter uses **overlap** semantics; delete is a hard delete with no undo; every save/delete logs to `flightHistory` and (current file only) `activityLogs`, always attributed to "Admin User".

**Data model**: `{id, segments:[{flight,route,time1,time2}×2], transitTime, fareAssignment:[pct,pct], daysPattern:[7 bools], validity:[from,to], published}`. Persisted to `localStorage`.

### 6.4 Flight Timetable

**File**: `Flight Timetable/Flight_timetable.html` (1,788 lines).

**Purpose**: A read-only, publish/export-oriented commercial timetable — 8 separate fixed per-route tables (4 Domestic, 4 International) rather than one unified list.

**Rules**: `isFlightInDateRange` is an **overlap** check, not containment. Flight-type filter (Domestic/International) just shows/hides two pre-populated static containers — not a computed filter over a shared dataset (the two are hard-partitioned separate data objects). **Export to Excel is fully real** (SheetJS, one sheet per route, respects filters). "Publish Timetable" is a no-op stub (`alert`-style success toast only).

**Data model incompatibility (confirmed, not assumed)**: days-of-operation here are `daysPattern: boolean[7]`, vs. `operatingDays: string[]` in Flight_schedules.html/Add_flight_schedule.html — two incompatible representations of the same concept. Flight numbers here use a space (`"BS 350"`) vs. no space (`"BS101"`) elsewhere. Entirely disjoint flight-number ranges from Flight Schedules' data (BS350–BS801 vs BS101–BS130) — **confirms these two "schedule" concepts were built as independent prototypes, not a shared source of truth**, despite the obvious conceptual overlap.

### 6.5 Availabilities Tracking

**File**: `Availabilities Tracking/Availabilities_tracking.html` (2,776 lines).

**Purpose**: Read-only monitoring/search screen for seat availability and RBD status per flight — expandable rows showing aggregate metrics (Capacity/Confirmed/Ticketed/Available/Load) and, per RBD, offer/confirmed/ticketed/available/nesting/offer-template/NAVS detail. Despite the sidebar's chart icon, **there is no chart anywhere** — it's a filterable table.

**Rules**:
- All filters (RBD, cabin, airports, flight number, date range, open-for-sale, GDS-only, nesting group, offer template, days-of-operation) are live/instant.
- Days-of-operation filter genuinely computes the weekday from the flight's date string — one of the few truly computed rules in the file.
- **Status pill is partly fake**: `openForSale===true` → "OPEN"; otherwise the CLOSED vs. DEACTIVATED label is decided by **`flight.id % 2`** — i.e., two of the three displayed statuses are cosmetic, derived from ID parity, not a real DCS/system-closure field.
- "Only GDS RBD" filters on `navs.startsWith('L')`, but **every seeded NAVS value already starts with 'L'** — currently a no-op given the mock data.
- Genuinely reads `localStorage['offerTemplatesData']` written by the Offer Templates module — the one confirmed real cross-module data dependency in this whole area.
- No load-factor/low-inventory alerting exists despite the module's apparent monitoring purpose — colors are fixed CSS classes regardless of value.
- Export Data button is a stub (`alert()` only) — unlike Connecting Flights' fully working CSV export.

**Data model**: `ALL_FLIGHTS[]` — 28 hardcoded flights (BS101–BS147), each with a `rbds[]` breakdown. Oddly, `ticketed > confirmed` in every single row (flight- and RBD-level) — the reverse of normal PSS convention, suggesting mislabeled fields or nonstandard semantics.

**Quirks**: `RBD_TO_CABIN` lookup is defined but never used (dead code); the "Aircraft" filter dropdown is fully rendered but never read in `applyFilters()` — selecting one has zero effect.

---

## 7. Inventory Template (dev scaffold)

**Files**: `Inventory Template/template.html` (1,033/1,108 lines) and `Draft.html` (859/916 lines) — not in the sidebar; these exist purely as **starter boilerplate** for building new module pages: shared sidebar + topbar + Color Customizer widget and nothing else (generic title, no breadcrumb/sample content).

- `template.html` explicitly deletes the main-content area (`<!-- REMOVED ALL MAIN CONTENT -->`, no `<main>` element at all) and uses the canonical CSS variable names matching the shipped pages exactly.
- `Draft.html` retains an empty `<main class="main-content">` and uses renamed CSS variables bridged back to canonical names via an explicit "Canonical sidebar reference variables" comment block — reads as a mid-refactor intermediate step, confirming `template.html` is the later, cleaned-up version.
- Both wire the Administration button and persist sidebar-collapsed state; neither includes the `.page-header` bar pattern used on every real page — that must be copied in separately.

---

## 8. Cross-Module Data Flow — What's Real vs. Cosmetic

**Genuinely working integrations** (confirmed in code, not assumed):
1. **Offer Templates → Add Flight Schedule / Edit Flight List / Settings / Availabilities Tracking**: `localStorage['offerTemplatesData']` written by `Offer_templates.html` is read by all four other pages to populate offer-template dropdowns (with hardcoded fallback lists if absent).
2. **Add Flight Schedule → Background Job List**: the Step 5 "Apply offer template modifications" flow passes flight/date context via `sessionStorage` and opens the job list in a new tab.
3. **Flight List → Edit_flight_list.html**: via `localStorage['currentEditFlight']`.
4. **Flight List → Transfer_pax.html**: via full URL query string (the most complete handoff of any action button).
5. **Offer Templates hub → Settings/Restrictions/Restrictions Log**: via URL query params (`id`, `name`, etc.), each in a new tab.
6. Sidebar brand logo → `Inventory_Homepage.html` from literally every page (confirmed universal).

**Everything else that looks like it should connect, doesn't**:
- Aircraft Types ↛ Aircraft Configuration ↛ Seat Mapping: three independent hardcoded aircraft-type lists with different naming/value slugs for the same real aircraft.
- Aircraft Cabins (Y/J/F/W) is reused *by label only* (not by data reference) in Aircraft Configuration and Seat Mapping's dropdowns; Aircraft Configuration additionally invents an undocumented 5th "Club Class."
- RBDs Setup ↛ Offer Templates/Settings: `Settings.html`'s `rbdOptions` (A–Z) is a separate hardcoded list, not sourced from RBDs Setup's actual configured/active RBDs.
- Operating Airports ↛ DCS Airports / City Pairs / Metropolitan City / Connecting Flights / Availabilities Tracking: every one of these hardcodes its own airport list; overlaps are coincidental typing of the same real IATA codes, and Operating Airports' own procedurally-generated codes are actually *wrong* for several major airports (LON/NEW/TOR instead of LHR/JFK/YYZ) while other modules use the correct codes independently.
- Flight_schedules.html ↛ Flight_timetable.html: confirmed disjoint flight-number ranges and incompatible days-of-week data representations — two unrelated prototypes of the same concept.
- Flight_list.html's "RBD Offer" button ↛ `RBD_offer1.html` (goes to Offer Templates/Settings.html instead) — orphaning a fully-built screen.
- Ancillary.html/SSR_Management.html ↛ RBDs Setup/Flight Schedules/Aircraft modules: fully standalone, own hardcoded reference data throughout.

**General pattern**: whenever two pages need "the same" reference data (aircraft types, airports, cabins, RBDs), the prototype almost always hardcodes it twice, independently, with subtly different formatting or content — this is the single most important thing to understand before treating any of this as a real system: **there is no shared master data layer**, only a shared *visual* language (Bootstrap classes, the `al-*` activity-log component, the split-view CRUD pattern, the Color Customizer).

---

## 9. Consolidated List of Known Issues & Technical Debt

**Data-loss / persistence bugs**
- City Pairs wipes its own `localStorage` on every page load — all user edits are silently discarded despite `saveDataToStorage()` appearing to work.
- Ancillary.html's seat-pricing state is never persisted (lost on refresh) while the rest of the catalog is.
- Edit_flight_list.html's Save button never writes changes back to `flightData`.
- Aircraft Configuration's "seats per cabin," "modifiable by external system," and weight/alert fields are captured in the UI but never saved.
- Add_flight_schedule.html's Passenger Rules/SSR/Ancillary/Operational Rules (Steps 3–4) and baggage limits (Step 1) are entirely lost on save — not part of the persisted schedule object.

**Mislabeled / conflated fields**
- DCS Airports: `sendSsrDoc` field doubles as the Active/Deactivated status — toggling the "Send SSR DOC" checkbox in the edit form changes the row's displayed status.
- Availabilities Tracking: CLOSED vs. DEACTIVATED status label is decided by `flight.id % 2`, not a real field; `ticketed > confirmed` in every seeded row (backwards from normal convention).
- Flight_schedules.html: "only unpublished" filter actually checks whether the end date has passed, unrelated to the `publishStatus` field of the same name used elsewhere on the same page.

**Orphaned / dead code**
- `RBD_offer1.html` is fully built but unreachable from any navigation path.
- Ancillary.html's `wifi`/`insurance`/`lounge` categories and its horizontal-fuselage renderer functions are fully coded but unused.
- Availabilities Tracking's `RBD_TO_CABIN` map and its "Aircraft" filter dropdown are non-functional.
- Aircraft Cabins' `nameToCodeMap` is unused.
- Background Job List's stats-summary cards are styled in CSS but never rendered in HTML.
- Homepage's "Booking Trend Chart" script never executes (inline code invalidated by a co-present `src` attribute) and has no matching `<canvas>`.
- Seat_Mapping_v10.html's emergency-exit overlay has no delete affordance (a regression vs. the base file).

**Broken/incomplete cross-page ID stability**
- Offer Templates' `renumberIds()` reassigns sequential IDs on every mutation, which can silently disconnect a template from its own Settings/Restrictions data (both keyed by the now-reassigned id).
- Restrictions Log's hardcoded per-id logs (only ids 101/102/104/105) are therefore attached to whichever template happens to hold that id at any given time, not a stable entity.

**Fully unimplemented placeholder screens**
- `Flight List/Booking_in_progress.html` and `Flight List/PNRGov.html` are 99.9% identical, content-free stubs.

**Naming/format inconsistencies across otherwise-equivalent concepts**
- Flight number formatting: `"BS101"` (Flight Schedules/Flight List/Availabilities) vs. `"BS 350"` (Flight Timetable) vs. `"BS 101"`-style spacing variants elsewhere.
- Days-of-week representation: `operatingDays: string[]` vs. `daysPattern: boolean[7]`.
- City-pair display format: `"DAC → CGP"` vs. `"DAC - CGP"`.
- At least 4 different Activity Log/History UI implementations across the codebase.
- Export format varies module-to-module: real `.xlsx` (Aircraft Configuration, RBDs Setup, Aircraft Types, Operating Airports, DCS Airports, Flight Timetable), CSV (Ancillary, City Pairs, Connecting Flights, Flight Schedules, Offer Templates family), or a non-functional `alert()` stub (Availabilities Tracking, RBD_offer1, Metropolitan City's "add airport").

**Typos / real-world data accuracy**
- SSR code `UMNIR` should be `UMNR` (real IATA/AIRIMP unaccompanied-minor code).
- Operating Airports' auto-generated IATA codes for multi-word city names are wrong (LON/NEW/TOR instead of LHR/JFK/YYZ).

---

## 10. File Inventory

| Folder | Canonical file(s) | Other files & their relationship |
|---|---|---|
| Aircraft Cabins | `Aircraft_cabins.html` | — |
| Aircraft Types | `Aircraft_types.html` | — |
| Aircraft Configuration | `Aircraft_Configuration.html` | — |
| Seat Mapping | `Seat_Mapping.html` (primary) | `Seat_Mapping_v10.html` — alternate build; missing VIP tool/export/exit-delete, adds Save-button gating |
| Ancillary & SSR Groups | `Ancillary.html`, `SSR_Management.html` | `Draft.html` — earlier iteration of `Ancillary.html` (~93% identical) |
| RBDs Setup | `RBDs_setup.html` | `Solution Architecture.docx` (binary, out of scope) |
| Offer Templates | `Offer_templates.html` (hub), `Settings.html`, `Restrictions.html`, `Restrictions_log.html` | — |
| Operating Airports | `Operating_airports.html` | — |
| DCS Airports | `Dcs_airports.html` | `draft.html` — same data/logic, older Activity-Log UI only |
| City Pairs | `City_pairs.html` | — |
| Metropoliton City | `Metropoliton_city.html` | `Draft.html` — same data/logic, older Activity-Log UI only |
| Flight Schedules | `Flight_schedules.html`, `Add_flight_schedule.html`, `Background job list.html` | — |
| Flight Timetable | `Flight_timetable.html` | — |
| Flight List | `Flight_list.html`, `Edit_flight_list.html`, `RBD_offer1.html`, `Transfer_pax.html` | `Booking_in_progress.html`/`PNRGov.html` — unbuilt near-identical stubs; `Draft.html` — earlier save of `Transfer_pax.html` (no URL-param integration) |
| Connecting Flight | `Connecting_flights.html` | `draft.html` — earlier build (no Activity Log, manual search, restrictive date filter) |
| Availabilities Tracking | `Availabilities_tracking.html` | — |
| Inventory Homepage | `Inventory_Homepage.html` | `draft.html`, `Draft1.html`, `Draft2.html` — three divergent earlier explorations, not one linear chain |
| Inventory Template | `template.html` | `Draft.html` — earlier, mid-refactor version |

---

*Generated by reading all 37 HTML files in this module in full via parallel automated analysis. Line counts and behaviors reflect the code as of the analysis date; treat this as a snapshot, not a live spec.*
