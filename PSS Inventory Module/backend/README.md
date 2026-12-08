# PSS Inventory — Backend (FastAPI)

The real API behind the React frontend in `../frontend`. It implements the contract in
[`../frontend/API_CONTRACT.md`](../frontend/API_CONTRACT.md), whose response shapes are
`frontend/src/api/types.ts`.

**Stack:** Python 3.13 · FastAPI · SQLAlchemy 2 · Alembic · Pydantic 2 · SQLite (dev) / PostgreSQL (prod) · pytest

## Status

| Area | Endpoints | State |
|---|---|---|
| Sales | `GET /sales/summary`, `GET /sales/by-channel` | ✅ Served from bookings, tickets and ancillary sales |
| Revenue | `GET /revenue/summary`, `/revenue/trend`, `/revenue/by-route` | ✅ Served from departures, fares, ancillaries and route distances |
| DCS | `GET /dcs/summary`, `GET /dcs/flights` | ✅ Live status from check-in windows, check-in, boarding and departure events |
| Inventory | `GET /inventory/kpis` | ✅ Today's seats, flights, load and fleet |
| Aircraft Cabins | `/aircraft-cabins` (standard collection) | ✅ Unique codes; a cabin used by aircraft can't be deleted |
| Aircraft Types | `/aircraft-types` | ✅ One weight set per catalogue model; description from the catalogue |
| Aircraft Configuration | `/aircraft-configurations` | ✅ The fleet. Cabin seats add up to the total; type, registration and airline are fixed after creation; a tail with flights can't be deleted |
| Operating Airports | `/operating-airports` (list, get, status) | ✅ Seeded reference data; only status is edited |
| City Pairs | `/city-pairs` | ✅ Active airports only, unique routes; market and statute miles derived |
| RBDs | `/rbds` (`?sort=code|name|level&dir=`) | ✅ Unique letter, level 0–200, per-channel ticketing time-limit bands (no overlaps; stored furthest from departure first) |
| DCS Airports | `/dcs-airports` | ✅ One configuration per operating airport; Type B addresses, check-in → boarding timeline, connection times per kind |
| Metropolitan Cities | `/metro-cities` | ✅ 3-letter codes grouping ≥ 2 airports; an airport belongs to one metro |
| SSR Groups | `/ssr-groups` | ✅ Unique names (case-insensitive); codes from the SSR catalogue |
| Reference | `/reference/aircraft-models`, `/reference/apis-profiles`, `/reference/ssr-codes` | ✅ |
| Activity logs | `GET /activity-logs` | ✅ Written by every change above |
| Flight Schedules | `/flight-schedules` (+ `/flags`, `/split`, `/extend`) | ✅ Every change regenerates the schedule's dated flights; changes that would strand bookings are refused |
| Dated flights (Flight List) | `/dated-flights` (+ edit, sales, lock, cancel, reinstate, PNRs, transfer) | ✅ Stored per date with overrides; seat inventory from real bookings |
| Offer Templates | `/offer-templates` (+ `/allocation`, `/restrictions`, `/duplicate`, `/applicability`) | ✅ Seat allocation by cabin → group → RBD, validated as on the Settings screen; restrictions checked when a schedule picks a template |
| Background Jobs | `GET /background-jobs`, `GET /background-jobs/{id}` | ✅ Apply a schedule's template to its flights on a worker thread, with per-flight results |
| RBD Offer and Availability | `GET /dated-flights/{id}/offer`, `GET /availability` | ✅ Seats per RBD from the applied template, the bookings and seat holds; sale status and the GDS availability line |
| Reservations | `/holds` (hold, release, confirm), `/bookings/{pnr}` (view, tickets, cancel, time limit) | ✅ Sells seats against live RBD availability without overselling; ticketing time limits from RBDs Setup. No frontend screen yet |
| Seat Mapping | `/seat-maps` (+ duplicate, by-registration) | ✅ Layout rules as in the editor; derived seat counts; tails must match the layout seat for seat |
| Seat Pricing | `/seat-pricing`, `/seat-maps/{id}/pricing` (+ publish) | ✅ Draft and published versions; zone and seat prices by passenger type |
| Ancillaries | `/ancillary-categories`, `/ancillaries` (+ counts), `/uploads` | ✅ Catalogue with drafts, kind-specific attributes and image uploads |
| Connecting Flights | `/connecting-flights` (+ preview) | ✅ Checked against the schedules and the hub's minimum / maximum connection times; route, transit and dates derived |
| Flight Timetable | `/timetable`, `/timetable/publications` | ✅ Built live from published schedules; versions with a fingerprint that flags later schedule changes |

## Run it

```bash
python -m venv .venv
.venv\Scripts\activate            # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
alembic upgrade head              # create the tables
python -m app.seed                # optional: demo data (the API also seeds an empty database on startup)
uvicorn app.main:app --port 8080 --reload
```

Upgrading an existing database: stop the API, run `alembic upgrade head`, then `python -m app.seed`.
The upgrades add the seeded offer templates, catalogue, seat maps and connections; the reseed applies the templates to the demo flights.

Interactive docs: http://localhost:8080/api/v1/docs · Health: `GET /api/v1/health`

Tests: `pytest`. They use an in-memory database and a frozen clock, and don't touch `pss.db`.

### Use it from the frontend

Every screen is now served by this backend. There are two ways to point the frontend at it:

- **No mocks (recommended):** create `frontend/.env.development.local` containing `VITE_USE_MOCKS=false`, then restart `npm run dev`. All `/api` calls go through the Vite proxy to `VITE_API_PROXY_TARGET` (default `http://localhost:8080`). A crawl of every page in this mode finds no failed calls.
- **Hybrid:** keep the mocks and send chosen areas to the backend with `VITE_REAL_API_PATHS` in `frontend/.env.local`. This is useful to demo a screen offline. The full list:

  ```
  VITE_REAL_API_PATHS=/sales,/revenue,/dcs,/inventory,/aircraft-cabins,/aircraft-types,/aircraft-configurations,/operating-airports,/city-pairs,/rbds,/dcs-airports,/metro-cities,/ssr-groups,/flight-schedules,/dated-flights,/reference/aircraft-models,/reference/apis-profiles,/reference/ssr-codes,/offer-templates,/background-jobs,/availability,/seat-maps,/seat-pricing,/ancillaries,/ancillary-categories,/uploads,/connecting-flights,/timetable
  ```

  Activity logs follow their entity (see `ENTITY_TYPE_OF` in `frontend/src/mocks/browser.ts`). Mocked screens validate against the mocks' own copy of the data, so don't mix the two for related screens.

`.env.development` sets `VITE_USE_MOCKS=true` and outranks `.env.local`. That's why the switch goes in `.env.development.local`, which outranks both.

## Configuration

Environment variables (or a `.env` file; see `.env.example`):

| Variable | Default | Purpose |
|---|---|---|
| `PSS_DATABASE_URL` | `sqlite:///./pss.db` | SQLAlchemy URL. PostgreSQL: `postgresql+psycopg://user:pass@host/db` (install `psycopg[binary]`) |
| `PSS_BUSINESS_TZ` | `Asia/Dhaka` | Time zone for "today" and for bucketing date ranges |
| `PSS_CURRENCY` | `BDT` | Currency reported by revenue endpoints |
| `PSS_CORS_ORIGINS` | `["http://localhost:5173"]` | Origins allowed to call the API directly |
| `PSS_AUTO_SEED` | `true` | Seed demo data into an empty database at startup. **Set `false` for real data** |
| `PSS_DEFAULT_USER` | `Admin User` | Recorded as the user of changes until authentication exists (an `X-User` header overrides it) |
| `PSS_JOBS_INLINE` | `false` | Run background jobs inside the request that queues them instead of on the worker thread |
| `PSS_TICKETING_SWEEP_SECONDS` | `60` | How often unticketed bookings past their ticketing time limit are cancelled (`0` = never) |
| `PSS_UPLOAD_DIR` | `./uploads` | Where uploaded product images are stored |
| `PSS_PUBLIC_URL` | (request host) | Base URL for links to uploaded images, e.g. `https://api.example.com` |

## Master data behaviour

- **Lists:** `page` and `pageSize` (default 15, at most 1,000). Bad values fall back to the defaults. Newest first, except airports, which are sorted by name.
- **Errors:** `400` with field errors, keyed by the contract's camelCase names (nested ones like `cabins.0.seats`). `409` when a record clashes with an existing one, or can't be deleted because it's still in use.
- **History:**
  - Every change writes an activity-log entry. Updates list each changed field as `Label: old → new`, and name any other changed fields.
  - Saving without changes writes nothing and leaves `updatedAt` alone.
  - Users come from an `X-User` header, or `PSS_DEFAULT_USER` ("Admin User") until authentication is added.
- **Seed data:** `app/seed_data/*.json` (airports, city pairs, aircraft models, RBDs, metro cities, SSR codes and groups) are exported from the frontend's mock seed with `node scripts/export_frontend_seed.mjs`, so both sides start identical.

## Schedules and dated flights

- **Validation on create and edit:**
  - **Flight number:** a 2-character airline code with a letter, 1–4 digits and an optional letter. Leading zeros are dropped, so `BS0901` is `BS901`, and the same number can't operate twice on overlapping dates and days.
  - **Route:** legs chain (each leg departs where the last one landed). No airport appears twice. Airports must be active.
  - **Block time:** checked in UTC with each airport's GMT offset and summer time, and must be over 0 and at most 20 hours. A westbound leg like DAC 10:00 → CCU 09:50 is valid.
  - **Aircraft:** active, with a cabin layout. An aircraft **already flying another flight at the same time** is only a **warning**, never a refusal. The same goes for less than 30 minutes (`MIN_TURN_MINUTES`) between landing and the next departure. Every active schedule and per-date swap counts.
    - Create, update, extend, split and reactivation (`/flags`) return the clashes in the response's `warnings` (strings, e.g. `Aircraft S2-AGF is also flying BS901 at 07:00–07:50 on 2026-10-05 and 5 more dates (the flights overlap)`). There is one string per clashing flight, at most 5, then `…and N more clashing flights on S2-AGF`. Extend only checks the added dates. `warnings` is empty on list and get.
    - The warnings are also written to the activity log. They get their own `Warning: …` entry on create or update (not when the save changed nothing), and are added to the entry of an extend, split or reactivation.
  - **Next-day departure:** the first leg can have `departureDayOffset: 1` (0 or 1, default 0; stored only when set). The flight then departs the day after its flight date, SSIM-style. For example, Monday's 21:00 BS141 is moved to 01:00, which is Tuesday.
    - The flight keeps its operating date and its dated-flight code (`BS141-2026-11-02`), so codes stay unique.
    - Its STD/STA, local departure date (`Flight.flight_date`), DCS check-in and boarding windows, block time, aircraft clashes and connections all use the real departure.
    - Only the first leg can have it, because later legs already follow the previous arrival. Errors are keyed `legs.{n}.departureDayOffset`. Per-date retimes (`legTimes`) and split times (`legs[0].departureDayOffset`) take it too. A per-date retime without it departs on the flight date.
    - Departing on a calendar day when another operating flight with the same number departs is only a **warning**: `BS141 of 2026-11-02 now departs DAC on Tue 2026-11-03 at 01:00, the same day as BS141 of 2026-11-03 (21:00) and 1 more date`.
      - There is one string per pair of schedules and times, at most 5, then `…and N more same-day departures of BS141`.
      - The warning is checked on create, update, split, split preview, extend and reactivation, and logged like the aircraft warnings.
    - Two schedules with the same number on overlapping operating dates and days are still refused (`409`).
    - Displays show the time as `01:00 (+1)`. The timetable gives each entry `departureDayOffset`. Sales finds the flight under its local departure date (Tuesday) and books it by its id (the Monday code).
  - **Kept choices:** an aircraft or airport deactivated after it was chosen doesn't block edits; a new choice of an inactive one is refused.
- **Changes with bookings:** these are refused with `409`:
  - changing the schedule's aircraft to one whose cabins can't hold the booked passengers;
  - renaming a flight with bookings or seats on hold.
  - Renaming a flight without bookings renames its dated flights (`BS901-…` → `BS911-…`).
- **Split** at a date, or move weekdays to a new schedule. It can give the new schedule its own times (`legs`), with everything else copied: aircraft, template, flags, connection-time overrides.
  - The new times go through every schedule rule: UTC block time, the template still applying. If the aircraft is busy at those times, that's a warning (`warnings` on the new schedule and in the preview, which stays `ok: true`).
  - The moved flights are re-timed with their check-in and boarding windows (from DCS Airports). Sales closes with check-in, as for any flight.
  - Bookings move with their flights. Flights already flown keep the times they flew. Dates with their own times take the new times, unless `keepDateRetimes`.
  - `POST /flight-schedules/{id}/split/preview` (same body) shows what would happen without doing it:
    - both parts;
    - booked flights and passengers that move;
    - the first new flight's departure and check-in times;
    - connections whose issues change;
    - `errors` that would refuse it;
    - `warnings` that don't refuse it: the aircraft already flying another flight at the new times, or a next-day departure on a day the flight number already departs.
  - Sales picks the new times up in its next search. Its PNRs on re-timed flights get the new times and a "Schedule change" history entry within a minute.
- **Extend** keeps the schedule's days. To fly other days from a date, extend first and then split by days.
- **Offer template jobs** stop, and are marked failed with the reason, if the schedule's template changed, the schedule was deactivated or it was deleted after the job was queued.
- **Summer time** switches at 01:00 UTC on the airport's start and end dates.

- **Dated flights:**
  - A schedule generates one dated flight per operating day. Its id is `BS101-2026-10-28`.
  - Each dated flight has one row per leg (departure). Local times are converted to UTC with the airport's GMT offset and summer-time dates from Operating Airports.
  - Later legs of a multi-leg flight can depart the next day (the frontend's chaining rule).
  - Leg check-in and boarding windows come from the origin's DCS airport configuration. Editing that configuration updates future departures.
- **Per-date changes:** an aircraft swap (bookings must fit per cabin), retimes, sales open/closed and the emergency lock are stored on the dated flight. They survive schedule edits. A retimed date keeps its own times while the schedule's other dates follow schedule changes.
- **Schedule edits:**
  - They regenerate the flights: new dates are created, dropped dates are removed, and times, aircraft and status flow through.
  - Refused with `409`: removing dates that still have active bookings, or changing the airports of booked flights.
  - A schedule with booked flights can't be deleted; deactivate it instead.
  - Splitting moves the existing flights, bookings included, to the new schedule.
  - Deactivating a schedule hides its flights from the Flight List and takes them out of DCS, revenue and inventory figures.
- **Seat inventory** per cabin (a multi-leg flight counts its busiest leg in each cabin):
  - `booked`: seats on active bookings;
  - `ticketed`: booked seats whose ticket has been issued;
  - `voided`: tickets on bookings cancelled since then;
  - `available` = capacity − booked, where capacity comes from the aircraft's cabin layout.

  Cancelling needs an empty flight.
- **Transfers:**
  - Whole PNRs move to another flight with the same origin and final destination.
  - Seats are checked per cabin. An involuntary downgrade can use a lower cabin, where the passengers get that cabin's base RBD.
  - Moved passengers must check in again.
- **Offer templates:** see the next section.

## Offer templates, jobs and RBD availability

- **Templates** (ids 101–120 seeded, new ones continue from 121):
  - `PUT /{id}` edits only name, category and status. Names are unique, ignoring case.
  - The allocation and restrictions have their own endpoints, validated with the same rules and messages as the Settings and Restrictions screens (a port of `frontend/src/utils/allocation.ts`). The activity log records what changed, e.g. "D offer 50% → 60%".
  - A duplicate is created inactive, as “<name> (copy)”.
  - A template used by a schedule, or already applied to flights, can't be deleted; deactivate it instead.
- **Choosing a template on a schedule:** it must exist, be active and be allowed by its restrictions for the schedule's aircraft type, route and flight number.
  - A template deactivated or restricted later doesn't block unrelated edits to the schedule.
  - It's checked again when the template, aircraft, route or flight number changes.
- **Jobs:** one job per schedule applies the template to its flights that haven't departed yet.
  - Jobs are queued by saving a schedule (when the template, its options, the aircraft, dates, days or legs change), by a split (for the new schedule) and by an extend.
  - Changing a template's allocation re-applies it to every active schedule using it.
  - Removing the template from a schedule clears it from the flights not yet departed.
  - Per flight:
    - Cancelled flights are **skipped**, and so are flights edited individually unless `overwriteManualChanges`.
    - A flight **fails** when the aircraft lacks one of the template's cabins, or has fewer seats than the template and `limitToAircraftCapacity` is off.
    - Otherwise the template is **applied**, with each cabin's capacity capped to the aircraft, and those capacities are stored on the flight.
  - A job **succeeds** when nothing failed (skips are fine). It's **partial** when some flights failed and **failed** when none were applied.
  - Jobs run one at a time on an in-process worker thread after the request commits. Progress is saved every 50 flights, and jobs interrupted by a restart run again at startup. `PSS_JOBS_INLINE=true` runs them inside the request instead (the tests do).
- **Seats per RBD**, on each leg, using the capacities stored when the template was applied:
  - `authorized` = the RBD's offer (a % of its group, or a seat count) + its overbook offer;
  - `available` = min(authorized − booked in the RBD, group offer + cabin overbook − booked in the group, cabin capacity + cabin overbook − booked in the cabin).

  A multi-leg flight takes its tightest leg, and `booked` is the busiest leg. Force-closed RBDs offer nothing. Bookings in RBDs outside the template count against their cabin only, and a note says so. Cabin `ignoreForLeg`, RBD `limitToLegAvailability`, waitlists and group transfers are stored but don't change the numbers yet (as in the mocks). An aircraft swapped on one date keeps the capacities from when the template was applied.
- **Availability** (`GET /availability`, at most 31 days, default today → +6):
  - Status is `CANCELLED`, then `SALES_CLOSED` (sales closed or locked), then `SOLD_OUT` (no seats, or every RBD closed), otherwise `OPEN`.
  - `navs` is the GDS line, e.g. `J0 D1 B9`, with seats capped at 9.
  - RBD filters (`rbd`, `cabin`, `group`, `onlyGds`) narrow each flight's RBDs and drop flights left with none.

## RBDs and offer templates: the rules

- **Nesting:** in a group with classical nesting, an RBD's seats are shared with every lower RBD in the group (higher `nestingLevel` number). Selling T reduces T, L and K; selling K reduces only K. A group with nesting `NONE` counts each RBD on its own. Display (`/offer`, `/availability`, NAVS) and selling use the same numbers.
- **Seat limits:** an RBD's seats are capped by its RBDs Setup `maxAvailability` (the most it offers at once), and by the effective aircraft's real cabin seats plus the cabin's overbook pool. A cabin the aircraft doesn't have is closed.
- **Inactive RBDs:** shown closed with 0 seats and left out of NAVS; they can't be sold. An RBD used by templates, bookings or active holds can't be deleted or have its code changed (409); deactivate it instead.
- **Time-limit bands:** per channel they must be contiguous and not overlap, and each band's cut-off before departure must be shorter than the band's end, otherwise tickets would be due at once. A booking's time limit is never at or before its creation: if a band would give that, it gets `now + afterBookingMinutes` (at least 15 minutes), capped at check-in close.
  - `scripts/fix_rbd_time_limits.py [--dry-run]` corrects databases created with the old, invalid seed bands.
- **NAVS** lists only RBDs broadcast to GDS, and shows 0 seats when the flight isn't open for sale.
- **Templates and flights:**
  - Saving a template's allocation re-applies it to the active schedules using it. The response says how many jobs were queued (`jobsQueued`), or why not (`note`, for a deactivated template).
  - Re-applying checks each flight against the template's restrictions with its own aircraft (per-date swaps included). Flights that aren't allowed fail in the job with the reason and keep their current capacities.
  - A flight left with more bookings than its new allocation still gets it, but is reported with a warning ("D: 5 booked, 3 authorized") and the job ends `partial`.
  - A per-date aircraft swap re-applies the template to that flight for the new aircraft, or is refused if the template isn't authorized for its type.
  - A flight whose template differs from its schedule's gets a note in `/offer`.
- **Restrictions:** flight numbers are compared without leading zeros (BS0901 = BS901). A city pair can use `ALL` as origin or destination for "any airport"; an exact pair decides before a wildcard one.

## Reservations: holds, bookings, tickets

The selling side of the inventory. A sale takes three calls:
1. **Hold** the seats (`POST /holds`), which checks availability.
2. **Confirm** the hold with the passengers and fares (`POST /holds/{id}/confirm`), which creates the PNR.
3. **Ticket** the booking (`POST /bookings/{pnr}/tickets`) before its time limit.

```jsonc
// POST /api/v1/holds
{ "channel": "WEB",                       // BO | FO | AGENCY | GDS | WEB | MOBILE
  "ttlMinutes": 15,                       // optional, 1–60 (default 15)
  "segments": [{ "flightId": "BS115-2026-10-01", "rbd": "T", "seats": 2,
                 "origin": "CGP", "destination": "DAC" }] }   // origin/destination default to the whole route
// → 201 { "id": "HXKY5UJQK", "status": "active", "expiresAt": "…", "segments": [ … with cabinCode ] }

// POST /api/v1/holds/HXKY5UJQK/confirm
{ "passengers": [{ "name": "RAHMAN/KARIM", "type": "ADT" }, { "name": "RAHMAN/SADIA", "type": "ADT" }],
  "fares": [{ "ADT": 6500 }],            // per segment; CHD / INF fares when those types travel
  "ticketTimeLimit": "2026-09-30T18:00:00Z" }  // optional: the seller's own time limit instead of RBDs Setup's
// → 201 { "pnr": "3EJ6KR", "status": "booked", "ticketTimeLimit": "…", "totalFare": "13000.00", "segments": […], "passengers": […] }
```

- **Seats** are checked on every leg a segment covers, counting bookings and active holds.
  - A flight with an applied offer template sells by RBD, with the numbers the RBD Offer screen shows. The RBD must be in the template, and its cabin comes from the template.
  - A flight without a template sells by cabin (`cabinCode` is required), up to the aircraft's seats.
  - All segments are held, or none are. A refusal is `409`, e.g. "Only 2 seat(s) left in T on BS115 2026-10-01 CGP-DAC".
- **Selling is closed** (`409`) on cancelled or locked flights, when sales are closed, and once check-in has closed for the segment's first leg.
- **Holds** expire after `ttlMinutes`, at which point their seats return to sale. Nothing needs to clean them up. `DELETE /holds/{id}` releases a hold early.
- **Time limit:** it comes from RBDs Setup unless the confirm call sends `ticketTimeLimit`. `PUT /bookings/{pnr}/ticket-time-limit` `{ "ticketTimeLimit": "…" }` moves it later on, for a booking that isn't ticketed or cancelled. Either way it must be in the future and not after the first departure (`400` otherwise; naive times are UTC). Moves are in the activity log.
- **Confirming:**
  - Names are SURNAME/GIVEN. The passengers who need a seat (not infants) must match the held seats on every segment, and each infant needs an adult.
  - A multi-leg segment's fare is split over its legs by distance.
  - The PNR appears in the Flight List, the analytics and the DCS figures like any other booking.
- **Ticketing time limit:** taken from RBDs Setup for the channel's band: `min(booked + afterBookingMinutes, departure − beforeFlightMinutes)`.
  - Channels map to bands: BO → back office, FO / WEB / MOBILE → front office, AGENCY → extranet agency, GDS → GDS.
  - With no band, the limit is the first departure. A limit that has already passed means the booking must be ticketed at once.
  - Unticketed bookings past their limit are cancelled as of the limit, by a sweep every `PSS_TICKETING_SWEEP_SECONDS` and before every hold or ticketing request. Their seats return to sale.
- **Tickets:** one number per passenger per flight coupon, from 7792500000001 upwards. Cancelling a ticketed booking voids its tickets, which count as `voided` in the Flight List.
- **Cancelling** (`POST /bookings/{pnr}/cancel`, optional `reason`) works until the first flight departs.
- **Concurrency:** availability checks and the writes that follow run under a lock (plus row locks on PostgreSQL), so parallel requests can't oversell the last seat. A test proves it. The lock is per process, so run one API process until PostgreSQL row locking is the only guard (step 6).
- Every booking, ticketing and cancellation is in the activity log (`entityType=booking`, `entityId=<PNR>`).

## Seat maps, seat pricing and ancillaries

The rules are ports of the frontend's `utils/seatMap.ts`, `utils/seatPricing.ts` and `utils/ancillary.ts` (the editors' live checks), with the same messages. The seeded seat maps, pricing plans and all 80 products pass them; a test checks this.

- **Seat maps** (`/seat-maps`, plus `/{id}/duplicate` and `/by-registration/{reg}`):
  - A layout has one or two decks, stored as JSON in the API's shape. Seats are keyed `cabinId:rowIndex:column`, so row renumbering doesn't break references.
  - On save, references to rows or seats the layout no longer has are dropped (states, features, exit rows, the wing, facilities, zones). `seatsByCabin` and `sellableSeats` are then derived.
  - Validation covers formats (`3-3`, `2-4-2`, at most 12 across), rows 1–99 with row 13 optional, bassinets only in a cabin's first row, wheelchair seats on the aisle, and lavatories filling a whole seat block. Zones are named and coloured, and can't overlap.
  - Assigned tails must be the same model, fly no other layout, and have **exactly** the layout's seats per cabin.
  - An assigned seat map can't be deleted. Deleting a seat map also deletes its pricing.
- **Kept in step with Aircraft Configuration** (backend additions):
  - A tail flying a seat map can't change its cabin seats away from the layout, or be deleted.
  - A cabin used by a seat map can't be deleted.
- **Seat pricing** (`/seat-pricing` summaries, and `/seat-maps/{id}/pricing` with `/publish`):
  - Each seat map has a draft and published versions. Prices are set per zone or per seat, optionally for one passenger type, and can be linked to a Seat Selection product.
  - Precedence: seat rules for the passenger type, then seat rules for everyone, then zone rules for the type, then zone rules for everyone. Seats without a rule are free.
  - Children and infants can't be sold exit-row seats.
  - A draft may point at zones or seats the layout has since lost; these are listed as `issues`, and publishing is refused until they're fixed. Publishing unchanged prices is `409`.
- **Ancillary catalogue** (`/ancillary-categories`, `/ancillaries`, `/ancillaries/counts`):
  - Each category has a kind (baggage, meal, seat…), which decides the product attributes kept.
  - Drafts (`inactive`) may be incomplete. Activating one runs the full checks: price, required attributes, subcategory and booking cut-off.
  - A blank code is generated, e.g. `BAG-0001`.
  - A category's code can't change, nor its kind while it has products, nor can it drop subcategories that products use.
  - Built-in categories can't be deleted, and custom ones only when empty.
  - A product used by seat pricing can't be deleted.
- **Uploads** (`POST /uploads`, multipart field `file`):
  - PNG, JPEG or WebP up to 2 MB, checked by file signature as well as declared type.
  - Stored in `PSS_UPLOAD_DIR` and served from `GET /uploads/{name}`. The returned URL uses `PSS_PUBLIC_URL`, or the request's host by default; set `PSS_PUBLIC_URL` behind a proxy.

## Connecting flights and the timetable

- **Connecting flights** (`/connecting-flights`, plus `POST /connecting-flights/preview`, which runs the checks without saving). The rules and messages match the frontend mock:
  - The second flight must depart where the first arrives, and must not return to the origin.
  - Both must operate on every selected date. The second is checked on the connection day, which may be the day after.
  - The time at the hub must be within its minimum and maximum connection time. These come from the hub's DCS configuration for the connection kind (e.g. domestic → international), defaulting to 45–1440 min.
  - The route, transit time, overnight flag, limits and number of dated connections are derived and stored on each save.
  - Defining the same pair for overlapping dates and days is a `409`.
- **Timetable** (`GET /timetable`, default today → +90 days):
  - Built live from active, published schedules, with one entry per leg and per multi-leg origin → destination (e.g. DAC → MCT via CGP). Domestic routes are listed first.
  - `POST /timetable/publications` saves a version with a fingerprint of its content. Publishing identical content again is `409`.
  - `changedSincePublication` flags schedule changes made since the latest version.

## How the numbers are defined

Date ranges are inclusive local days (`from`, `to`; both default to today, at most 366 days).
"Previous period" is the same number of days immediately before (09-18…09-24 → 09-11…09-17).

- **Active booking**: created by now and not cancelled (as of now).
- **Seat**: a passenger other than an infant.
- **Sales** count by **booking date**:
  - `bookings` are made in the range;
  - `seatsSold` are the seats on those bookings that are still active;
  - `ticketsIssued` are tickets issued in the range;
  - `cancellations` are bookings cancelled in the range.

  By channel, revenue is the fares plus ancillaries on those seats. Every channel is listed, highest revenue first.
- **Revenue** counts by **departure date**, so it lines up with capacity:
  - It's the fares plus ancillaries of active bookings on flights departing in the range. Cancelled flights are excluded.
  - `rask` is revenue ÷ (seats × route km) over those flights.
  - In the trend, `bookings` is the bookings made each day.
- **DCS**, for flights departing on `date` (the departure airport's local date):
  - Status is `CANCELLED`, then `DEPARTED` once departed, then `DELAYED` if more than 15 minutes late (or a delay is announced and check-in is open). Otherwise it follows the flight's check-in-open, check-in-close and boarding windows.
  - Passenger counts are seats on active bookings, with check-ins and boardings that have already happened.
  - On-time performance is departures within 15 minutes of STD ÷ departures (100 when nothing has departed yet).
- **Inventory (today)**:
  - capacity and number of non-cancelled flights;
  - capacity usage (booked seats ÷ capacity);
  - active aircraft in the fleet;
  - routes whose flights today are more than 90% full.

Events recorded ahead of time (a check-in scheduled for later today, a planned departure) are ignored until they happen.

## Demo data

`python -m app.seed [--past 30] [--future 45] [--master-only]` replaces all data. It loads the master data (above), then generates a deterministic, realistic operations set on that fleet:

- the 34 frontend schedules, which generate about 4,500 dated flights. The 22 flown by a 737-800 or an ATR carry templates 102 and 107, applied by seed jobs (as in the mocks);
- bookings on the flights from 30 days ago to 45 days ahead: about 22k bookings, 39k passengers and 8k ancillary sales.

Bookings follow a booking curve, so later bookings pay more and use dearer RBDs, within the RBD and group limits of the flight's template, and future flights fill up only with bookings already made. The data also covers:

- channel mix, group sizes, children and infants;
- a few cancellations and late ticketing;
- check-in and boarding within each flight's windows;
- about 12% delayed and 1% cancelled flights.

A shorter `--future` window undercounts recent sales, because many recent bookings are for flights further out.

## Layout

```
app/
  main.py       app factory, CORS, startup (checks tables, optional auto-seed)
  config.py     settings (PSS_* env vars)
  db.py         engine, sessions, UTC timestamp type
  models/       master.py (cabins, aircraft models/types, fleet, airports, city pairs, RBDs,
                DCS airports, metro cities, SSR codes/groups, activity log)
                ops.py (schedules, dated flights and their legs, routes, bookings, passengers, ancillary sales)
                offers.py (offer templates, background jobs), reservations.py (seat holds),
                catalog.py (ancillary categories and products, seat maps, seat pricing)
  crud.py       standard collection routers (list/get/create/update/status/delete + audit)
  audit.py      activity log writer, GET /activity-logs, current user
  resources/    cabins, aircraft types, aircraft, airports, city pairs, RBDs, DCS airports,
                metro cities, SSR groups, schedules, dated flights, offer templates, background jobs,
                availability (RBD offer), reservations (holds, bookings), seat maps and pricing,
                ancillaries and uploads, reference catalogues
  offers/       allocation.py (allocation rules, restrictions), jobs.py (queue + worker), inventory.py (seats per RBD)
  catalog/      seatmap.py, seat_pricing.py, ancillary.py (the editors' rules, ported)
  reservations/ service.py (holds, bookings, ticketing time limits, tickets, the overdue sweep)
  flights/      timing.py (weekdays, leg chaining, local↔UTC, distances), generation.py (schedule → dated flights)
  schemas.py    response models (camelCase, mirroring frontend/src/api/types.ts)
  dates.py      local-day ranges, previous period, validation
  errors.py     contract error shape { message, errors? }
  deps.py       injected db session, clock and query params (tests override the clock)
  routers.py    endpoints
  services/     sales, revenue, dcs, inventory
  seed/         master.py (reference + fleet), offer_templates.py, catalog.py (ancillaries, seat maps, pricing), operations.py (flights, jobs, bookings, DCS events)
  seed_data/    JSON exported from the frontend mocks
alembic/        migrations (alembic revision --autogenerate -m "…" after model changes)
tests/          hand-checked dataset + exact assertions
```
