# PSS Inventory — API Contract (v1)

This is the contract the backend must implement. The frontend already calls
these endpoints; in development they are served by MSW mocks
(`src/mocks/handlers`). Response shapes are the TypeScript types in
[`src/api/types.ts`](src/api/types.ts). That file is the source of truth, and
this document summarises it.

## Conventions

| Topic | Rule |
|---|---|
| Base path | `/api/v1` |
| Format | JSON. Request bodies sent with `Content-Type: application/json` |
| Dates | Date-only values are `YYYY-MM-DD`. Timestamps are ISO 8601 with offset (`2026-09-24T08:10:00Z`) |
| Currency | Amounts are plain numbers in the currency named by the response's `currency` field (BDT today) |
| Date ranges | `from` and `to` query params, both inclusive. When omitted, default to today |
| Pagination | `page` (1-based) and `pageSize` (default 15, max 1000). Response is `{ items, total, page, pageSize }` |
| Empty filters | Omitted or empty query params mean "no filter" |
| Success codes | `200` read/update, `201` create (returns the created entity), `204` delete (no body) |
| Errors | `{ "message": string, "errors"?: { [field]: string } }`. Use `400` for validation, `404` for not found, `409` for uniqueness conflicts |
| Audit | Every create/update/status/delete writes an activity-log entry server-side, attributed to the authenticated user |
| Auth | Not yet wired. Planned: `Authorization: Bearer <token>`, added in `src/api/client.ts` |
| Nested field errors | Keys use dot paths, e.g. `cabins.1.seats`, `timeLimits.gds.0`, `connectionTimes.domIntl` |
| Sorting | Where supported: `sort=<field>&dir=asc\|desc` |

### Standard collection pattern

Unless a section below says otherwise, each master-data collection at `{path}` exposes:

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `{path}` | — | `Paginated<T>` (filters listed per resource) |
| GET | `{path}/:id` | — | `T` |
| POST | `{path}` | `TInput` | `201 T` |
| PUT | `{path}/:id` | `TInput` | `T` |
| PATCH | `{path}/:id/status` | `{ "status": "active" \| "inactive" }` | `T` (only for resources with a `status`) |
| DELETE | `{path}/:id` | — | `204` |

Every record also carries `createdAt`, `updatedAt` and `updatedBy`, which the server maintains.

### Master-data resources

> **Implemented in `../backend`:**
> - Collections: aircraft cabins, aircraft types, aircraft configurations, operating airports (list/get/status), city pairs, RBDs, DCS airports, metropolitan cities and SSR groups.
> - Reference: all three `/reference/*` catalogues.
> - Flight schedules (with flags, split, extend) and dated flights (list, get, edit, sales, lock, cancel, reinstate, PNRs, transfer). See `backend/README.md` → *Schedules and dated flights* for the booking-protection rules (`409`).
> - Offer templates (with allocation, restrictions, duplicate, applicability), background jobs, `GET /dated-flights/:id/offer` and `GET /availability`. See `backend/README.md` → *Offer templates, jobs and RBD availability*.
> - Seat maps (with duplicate, by-registration), seat pricing (drafts, publish), the ancillary catalogue (categories, products, counts) and `/uploads`. Uploaded images are stored by the backend and linked by URL. See `backend/README.md` → *Seat maps, seat pricing and ancillaries*.
> - Connecting flights (with preview) and the timetable (with publications). A duplicate connection (same pair, overlapping dates and days) is `409` here, `400` in the mock. With this, every endpoint in this contract is implemented, and the frontend runs with `VITE_USE_MOCKS=false`.
> - Reservations (backend only, no screen yet): `/holds` (hold, release, confirm) and `/bookings/:pnr` (view, tickets, cancel). Held seats count against availability, so the offer and availability responses add `held` per RBD and cabin. See `backend/README.md` → *Reservations*.
> - `/activity-logs`.
> The backend adds the following rules on top of the mocks':
> - Deleting a cabin that aircraft are configured with, or a tail that operates flights, returns `409`.
> - An aircraft's type, registration and airline can't change after creation (`400`).
> - Only real clashes with existing records return `409`; other validation errors on the same field return `400`.
> - Saving without changes writes no history and keeps `updatedAt`. Lists are newest first.
> - Background jobs really run in the background: a job is `queued`, then `processing` (with `progressPct`), then finished. A job with only skipped flights `succeeded`. Jobs also carry `startedAt`, `finishedAt` and `error`.
> - A tail flying a seat map can't change its cabin seats or be deleted, a cabin used by a seat map can't be deleted, and a product used by seat pricing can't be deleted (`409`/`400` with the reason).
> - A template used by a schedule or applied to flights can't be deleted (`409`). A schedule keeps a template deactivated after it was chosen until its template, aircraft, route or flight number changes.

| Resource | Path | Types | Filters |
|---|---|---|---|
| Aircraft types (passenger weights) | `/aircraft-types` | `AircraftType` / `AircraftTypeInput` | `search` |
| Aircraft configuration (fleet) | `/aircraft-configurations` | `AircraftConfig` / `AircraftConfigInput` | `search`, `status`, `aircraftCode` |
| RBDs | `/rbds` | `Rbd` / `RbdInput` | `search`, `status`, `sort` (`code\|name\|level`), `dir` |
| City pairs | `/city-pairs` | `CityPair` / `CityPairInput` | `origin`, `destination`, `connection`, `market`, `apis`, `levelMin`, `levelMax` |
| DCS airports | `/dcs-airports` | `DcsAirport` / `DcsAirportInput` | `search`, `status`, `externalDcs` |
| Metropolitan cities | `/metro-cities` | `MetroCity` / `MetroCityInput` | `search`, `continent` |
| SSR groups | `/ssr-groups` | `SsrGroup` / `SsrGroupInput` | `search`, `codes` (comma-separated, any match) |
| Flight schedules | `/flight-schedules` | `FlightSchedule` / `FlightScheduleInput` | `flightNumber`, `aircraftRegistration`, `origin`, `destination`, `days` (e.g. `1,3,5`), `from`, `to`, `status`, `salesOpen`, `published` |

**Reference catalogues** (read-only, backend-owned):
- `GET /reference/aircraft-models` returns `AircraftModel[]` (IATA aircraft type codes).
- `GET /reference/apis-profiles` returns `string[]`.
- `GET /reference/ssr-codes` returns `SsrCode[]`.

**Flight schedule operations** (in addition to the standard pattern):

| Method | Path | Body | Returns |
|---|---|---|---|
| PATCH | `/flight-schedules/:id/flags` | `{ flag, value: boolean, remarks: string }` where `flag` is `status`, `salesOpen`, `webCheckin` or `published` (remarks required) | `FlightSchedule` |
| POST | `/flight-schedules/:id/split` | `{ mode: "date", splitDate }` or `{ mode: "days", days: Weekday[] }` | `[original, created]` |
| POST | `/flight-schedules/:id/extend` | `{ endDate, operatingDays }` | `FlightSchedule` (`409` if the extension creates a flight-number clash) |

**Dated flights** are generated from schedules. Each flight's id is `{flightNumber}-{date}`, e.g. `BS101-2026-10-28`.

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/dated-flights` | — | `Paginated<DatedFlight>` (filters below) |
| GET | `/dated-flights/:id` | — | `DatedFlight` |
| PATCH | `/dated-flights/:id` | `{ aircraftRegistration?, legTimes?, remarks }` | `DatedFlight` (this date only) |
| PATCH | `/dated-flights/:id/sales` | `{ salesOpen, remarks }` | `DatedFlight` |
| PATCH | `/dated-flights/:id/lock` | `{ locked, remarks }` | `DatedFlight` |
| POST | `/dated-flights/:id/cancel` | `{ remarks }` | `DatedFlight` (`409` while passengers are booked) |
| POST | `/dated-flights/:id/reinstate` | `{ remarks }` | `DatedFlight` |
| GET | `/dated-flights/:id/pnrs` | — | `Pnr[]` |
| POST | `/dated-flights/:id/transfer` | `{ toFlightId, locators, reason, remarks }` | `{ moved, from, to }` |

**List filters:**
- `from` / `to`: a window of at most 92 days; defaults to today through today + 13.
- `flightNumber`, `aircraftRegistration`, `origin`, `destination`, `days`, `loadFactorMin`, `loadFactorMax`.
- `onlyAvailable`, `onlyOverbooked`, `pendingTicketing`.
- `includeLocked` (default true) and `includeCancelled` (default false).

**Dated-flight rules:**
- Seat counts per cabin: `booked = ticketed + unticketed` (infants excluded) and `available = capacity − booked` (negative means overbooked). `voided` is informational.
- Cabin capacities come from the aircraft's layout in Aircraft Configuration.
- Every change needs `remarks` and writes to the flight's history.
- A **locked** flight rejects edits, sales changes, cancellation and transfers (`409`).
- An aircraft swap is rejected if any cabin's bookings exceed the new aircraft's seats.
- Transfers:
  - The target must fly the same origin → final destination, and can't be locked or cancelled.
  - Seats are checked per cabin. With an "Involuntary downgrade" reason, passengers may be placed in a lower cabin.
  - Both flights' counts update, and both histories record the move.

**Offer templates** (standard pattern at `/offer-templates` for name / category / status; ids are permanent):

| Method | Path | Body | Returns |
|---|---|---|---|
| PUT | `/offer-templates/:id/allocation` | `Allocation` | `OfferTemplate`; also queues a job for each active schedule using it |
| PUT | `/offer-templates/:id/restrictions` | `Restrictions` | `OfferTemplate` |
| POST | `/offer-templates/:id/duplicate` | — | `201 OfferTemplate` (copy, inactive) |
| GET | `/offer-templates/:id/applicability?aircraftCode&route=DAC-CGP&flightNumber` | — | `{ applies, reasons[] }`. Flight numbers are normalized (`BS0901` → `BS901`); `ALL` in a city-pair restriction matches any airport. The schedule editor calls this for the selected template (debounced) and prefers it over its local check. |

Allocation rules (implemented in `src/utils/allocation.ts` and shared by the UI and the mock server):
- **Cabins:** each needs an **active** Aircraft Cabin code, unique within the template, with a capacity of 1–900.
- **Groups:**
  - A group's offer is `%` of its cabin's capacity or a seat count.
  - The **first group in a cabin gets whatever the others leave**, so the groups always add up to capacity; that remainder must stay ≥ 0.
- **RBDs:**
  - Codes must be **active** in RBDs Setup and unique within the template.
  - An RBD's offer is `%` of its group's offer or a seat count.
  - With `NONE` nesting, the group's RBD offers must add up to ≤ group offer + cabin overbook pool.
  - With any other nesting type, each RBD is capped at that same limit individually, and nesting levels must be unique within the group.
- **Pools:** RBD overbook and waitlist offers per cabin must stay within that cabin's overbook and waitlist pools.

Restrictions:
- Aircraft types, city pairs, partners and codeshare types:
  - Entries listed as "unauthorized" are blocked.
  - If any entry is "authorized", only authorized entries are allowed.
  - An empty list allows everything.
- Flight numbers are an allow-list; an empty list allows every flight.

**Schedules ↔ templates:**
- `FlightSchedule.offerTemplateId` must point to an **active** template whose restrictions allow the schedule's aircraft type, route and flight number (`400` with the reasons otherwise).
- `offerOptions.overwriteManualChanges` / `offerOptions.limitToAircraftCapacity` control how the template is applied.
- A job is queued when a schedule's template, options, aircraft, dates or legs change, after a split or extend, and when the template's allocation changes.

**Background jobs:**

| Method | Path | Returns |
|---|---|---|
| GET | `/background-jobs?status&flightNumber&scheduleId` | `Paginated<BackgroundJob>` |
| GET | `/background-jobs/:id` | `BackgroundJob` including per-flight `results` once finished (`{ flightId, outcome, message }`; `message` carries warnings on applied flights and the reason for failed/skipped ones), plus `startedAt`, `finishedAt` and `error` (why the whole job failed/was cancelled; `results` may be empty) |

A job applies the template to every future flight of the schedule:
- A flight is **skipped** if it was cancelled, or edited individually without "overwrite".
- A flight **fails** if the aircraft lacks one of the template's cabins, or has fewer seats than the template needs (unless "limit to capacity" is set, in which case the offer is capped).
- The job's status is `succeeded` (all applied), `partial` (some applied) or `failed` (none applied).

**Per-flight offer:** `GET /dated-flights/:id/offer` returns a `FlightOffer`: the applied template, and per RBD its authorized seats, booked seats and availability. Availability is the smallest of: the RBD's remaining authorisation, its group's remaining seats and its cabin's remaining seats, each including overbooking.

`GET /activity-logs` also accepts `entityId` to get one record's history.

**Availability tracking:** `GET /availability` returns `Paginated<FlightAvailability>`. Each row is one dated flight with a per-RBD availability breakdown, computed the same way as the per-flight offer.
- Filters: `from`, `to`, `origin`, `destination`, `flightNumber`, `cabin`, `rbd`, `status`, `gdsOnly`.
- RBD filters apply before the totals (such as NAVS) are recalculated.
- `gdsOnly` keeps only the RBDs broadcast to the GDS. In the prototype this filter did nothing.

**Connecting flights:** `/connecting-flights` follows the standard pattern with `ConnectingFlight` / `ConnectingFlightInput`.
- Filters: `search`, `origin`, `hub`, `destination`, `published`, `from`, `to`.
- `POST /connecting-flights/preview` takes the input (plus an optional `id` when editing) and returns `{ errors, derived }` without saving. The form uses it for live feedback.
- Derived fields, recomputed by the server on every save: `origin`, `hub`, `destination`, `transitMinutes`, `overnight`, `connectionKind`, `minConnectionMinutes`, `maxConnectionMinutes`, `connectionCount`.
- Rules:
  - Both flights have an active schedule.
  - Segment 2 departs from the airport where segment 1 arrives (the hub), and the journey doesn't return to its origin.
  - Segment 1 operates on every selected date, and segment 2 operates on each connection day (the next day for an overnight connection).
  - The transit time falls within the hub's DCS minimum/maximum connection time for the connection kind (domestic/international in and out). Hubs without a DCS configuration default to 45–1440 min.
  - `firstSegmentFarePct` is a whole number 0–100; segment 2 gets the rest.
  - The same pair can't overlap another record in both dates and weekdays.

**Ancillary catalogue:** two standard collections, plus a counts endpoint and file uploads.

| Resource | Path | Types | Filters |
|---|---|---|---|
| Categories | `/ancillary-categories` | `AncillaryCategory` / `AncillaryCategoryInput` | `status` (sorted by `sortOrder`) |
| Products | `/ancillaries` | `Ancillary` / `AncillaryInput` | `categoryId`, `subcategory`, `status`, `featured`, `search` (name, code, description, tags), `sort` (`name\|price\|updated`; default featured first) |

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/ancillaries/counts` | — | `AncillaryCount[]`: `{ categoryId, total, active, draft, featured }` per category |
| POST | `/uploads` | `multipart/form-data` with `file` (PNG/JPEG/WebP, ≤ 2 MB) | `201 UploadResult { url, bytes, contentType }`. Store the `url` in `Ancillary.imageUrl`. The mock returns a data URL; the backend should store the file and return its URL |

- **Categories:**
  - `code` is a lowercase slug, unique, and can't change after creation.
  - `kind` decides which attributes the category's products have (`seat`, `baggage`, `meal`, `retail`, `priority`, `wifi`, `lounge`, `insurance`, `generic`). It can't change while the category has products.
  - A subcategory that products still use can't be removed.
  - Built-in (`system`) categories can't be deleted, and custom categories can be deleted only when empty (`409`).
- **Products:**
  - `status: inactive` means **Draft**. Drafts get format checks only.
  - Saving as active, or `PATCH /:id/status` to active, also requires:
    - a price, and the subcategory when the category has subcategories;
    - the kind's required attributes, e.g. weight for baggage or meal type for meals;
    - a booking cut-off for baggage, meal, retail and priority products.

    A draft that isn't complete can't be activated (`400` listing what's missing).
  - `code` is unique (`409`). A blank code is generated as `<CAT>-0001`.
  - The server keeps only the `attributes` keys that belong to the category's kind.
  - Field formats:
    - `price` ≥ 0 with at most 2 decimals, in one of the listed currencies;
    - `bookingCutoffHours` 1–720;
    - `applicability.cityPairIds` must be active City Pairs, and empty means every route;
    - priority airports must be active Operating Airports;
    - `tierDiscount` needs both a tier and a 1–100 % discount, or neither;
    - at most 12 tags of up to 24 characters.
  - The rules live in `src/utils/ancillary.ts`, which the form and the mock server share.

**Seat maps:** `/seat-maps` follows the standard pattern with `SeatMap` / `SeatMapInput`.

Filters: `search` (name, model, tail), `aircraftCode`, `registration`, `assigned`.

| Method | Path | Returns |
|---|---|---|
| POST | `/seat-maps/:id/duplicate` | `201 SeatMap`: a copy named “… (copy)”, with no tails |
| GET | `/seat-maps/by-registration/:reg` | The `SeatMap` a tail flies, for booking/DCS (`404` if none) |

- **Model:**
  - A seat map is one layout for one aircraft model, with one or two decks.
  - Positions are keyed `cabinId:rowIndex:column`, so seat states, features, zones, exit rows and the wing survive cabins being added, resized or reordered.
  - Printed row numbers are derived: sequential from the deck's `firstRow`, skipping 13 when `hasRow13` is false.
  - The server drops references that no longer point at the layout, then derives `seatsByCabin` (physical seats, excluding removed seats and lavatories) and `sellableSeats` (those minus blocked seats).
- **Layout rules:**
  - Cabins: active Aircraft Cabin codes, 1–60 rows, a format like `3-3` or `2-4-2` (at most 12 across), and unique column letters (by default A… skipping I).
  - Rows stop at 99, and the upper deck starts after the main deck's last row.
  - A lavatory (`seatStates: lav`) fills a whole seat block in its row.
  - Bassinets only in a cabin's first row; wheelchair-accessible seats only on the aisle. Removed seats and lavatories have no features.
  - Exit rows keep their seats.
  - The wing runs front to back.
  - Facilities (lavatory, galley, closet, door) sit in front of, between or behind cabins, one per side per position.
  - Zones have unique names and a colour, and a seat can be in only one zone.
- **Tails:**
  - `registrations` must be Aircraft Configuration tails of the same model, not assigned to another seat map.
  - Each tail's configured seats per cabin must equal `seatsByCabin` (`400` listing the differences). This keeps booking and DCS on the same seat count.
  - A seat map with tails can't be deleted (`409`), and its model can't change in the editor.
- The rules live in `src/utils/seatMap.ts`, which the editor and the mock server share.

**Seat pricing** (the Seat Selection ancillary, one plan per seat map):

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/seat-pricing` | — | `SeatPricingSummary[]`, one per seat map: rules, priced seats, price range, published version, unpublished changes, issue count |
| GET | `/seat-maps/:id/pricing` | — | `SeatPricing`: `draft`, `published` (or null), `unpublishedChanges`, `issues` |
| PUT | `/seat-maps/:id/pricing` | `SeatPricingPlan` | Saves the draft; returns `SeatPricing` |
| POST | `/seat-maps/:id/pricing/publish` | — | Publishes the draft as the next version. `400` if there are no rules or there are issues; `409` if it's identical to the live version |

- A plan has one currency, an optional route list (City Pair ids; empty means all routes) and rules.
- A rule prices `SEATS` (seat keys) or a `ZONE` of one deck, for a passenger type or for everyone (''), optionally as a Seat Selection product (`ancillaryId`), with remarks shown to the passenger.
- **Price lookup** for passenger type P, in order:
  1. a seat rule for P;
  2. a seat rule for everyone;
  3. a zone rule for P;
  4. a zone rule for everyone.

  Seats with no matching rule cost nothing to choose.
- **Checks:**
  - A seat or zone has at most one price per passenger type.
  - Prices are ≥ 0 with at most 2 decimals.
  - The product must be an active Seat Selection product.
  - Children (CHD) and infants (INF) can't be priced for exit-row seats.
- `issues` lists rules pointing at seats or zones the seat map no longer has. Drafts can be saved with issues, but publishing is refused until they're fixed.
- The rules live in `src/utils/seatPricing.ts`, shared by the pricing screen and the mock server.

**Flight timetable:**

| Method | Path | Query / Body | Returns |
|---|---|---|---|
| GET | `/timetable` | `from`, `to` (default today → +90 days), `type` (`domestic\|international`), `origin`, `destination` | `Timetable`: `routes[]` (each with `entries[]`), `unpublishedSchedules`, `latestPublication`, `changedSincePublication` |
| GET | `/timetable/publications` | — | `TimetablePublication[]`, newest first |
| POST | `/timetable/publications` | `PublishTimetableInput` `{ from, to, note }` | `201 TimetablePublication` |

- Built only from **active, published** schedules that overlap the window. Each entry's validity is clipped to the window.
- A multi-stop flight appears under every leg and under every longer O&D it covers: A-B-C gives A-B, B-C and A-C. `via` lists the intermediate stops. `arrivalDayOffset` includes overnight ground time at stops.
- A route is domestic when both airports are in the same country.
- Publishing:
  - Stores a numbered version with a content fingerprint. `changedSincePublication` is true when the schedules for that version's window no longer produce the same fingerprint.
  - Returns `400` if nothing operates in the period.
  - Returns `409` if the latest version already has the same window and content.

### Server-side rules

**Aircraft types**
- `code` must be in the aircraft-model catalogue and unique (`409`).
- `description` is always taken from the catalogue.
- Each weight must be greater than 0 and at most 200 kg.

**Aircraft configuration**
- `aircraftCode` must be in the catalogue.
- `registration` must look like `S2-AJA` and be unique (`409`).
- `airline` is a 2-character IATA code.
- `totalSeats` 1–900; `jumpSeats` 0–20.
- `cabins[].cabinCode` must be an **active** Aircraft Cabin and unique within the aircraft. When cabins are given, their seats must add up to `totalSeats`.
- `maxWeightKg` cannot exceed `totalAllowedWeightKg`; `alertThresholdPct` is 1–100.
- The UI locks type, registration and airline after creation.

**RBDs**
- `code` is a single letter A–Z and unique (`409`); `level` is 0–200.
- Time limits are stored **per RBD** (the prototype had one global table), as minutes.
- In each channel's bands, `fromMinutes` must be greater than `toMinutes`, `afterBookingMinutes` must be greater than 0, and bands must not overlap.
- The server stores each channel's bands sorted furthest-from-departure first.

**City pairs**
- `origin`, `destination` and optional `connection` must be **active** Operating Airports and all different.
- The route `(origin, connection, destination)` must be unique.
- `market` is derived: Domestic when every airport is in the same country.
- `distanceMiles` is derived: `distanceKm × 0.621371` statute miles. (The prototype used the nautical factor.)
- `level` is 1–999; bands: 1–50 public, 51–85 back office + extranet, 86–99 back office only, 100–149 not for sale, 150+ hidden.
- `mpm` must be at least `tpm`.

**DCS airports**
- `airportCode` must be an Operating Airport and unique: one configuration per airport (`409`).
- `status` is its own field. The prototype stored it inside "Send SSR DOC".
- Type B addresses are 7 alphanumeric characters.
- Check-in/boarding timeline (minutes before departure) must satisfy: check-in opens > check-in closes ≥ boarding starts > boarding ends.
- For each connection type, min ≤ max (0–2880 min).

**Metropolitan cities**
- `code` is 3 letters and unique.
- At least 2 distinct airports, and an airport may belong to only one metro group.
- Members don't have to be Operating Airports.

**SSR groups**
- `name` is unique (case-insensitive).
- At least one code, and every code must be in `/reference/ssr-codes`.

**Flight schedules**
- `flightNumber` = airline code + number (`BS101`). The same number may not operate on the same date in two schedules (overlapping dates **and** shared weekdays).
- `aircraftRegistration` must be an **active** aircraft.
- `endDate ≥ startDate`, and at least one operating day must fall inside the period.
- `operatingDays` are ISO weekdays 1–7.
- Legs:
  - 1–6 legs, all at active Operating Airports.
  - Chained: leg *n+1* origin = leg *n* destination.
  - Arrival after departure (`arrivalDayOffset` 0–2), block time ≤ 20 h, and at least 20 min ground time between legs.
- `ssrLimits`: unique per (SSR, cabin); quantities are whole numbers.
- The server computes `flightCount` and `aircraftType`.
- Split: both parts must keep at least one flight. Extend: `endDate` must be later than the current end date.

---

## Aircraft Cabins

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/aircraft-cabins` | — | `Paginated<AircraftCabin>` |
| GET | `/aircraft-cabins/:id` | — | `AircraftCabin` |
| POST | `/aircraft-cabins` | `AircraftCabinInput` | `201 AircraftCabin` |
| PUT | `/aircraft-cabins/:id` | `AircraftCabinInput` | `AircraftCabin` |
| PATCH | `/aircraft-cabins/:id/status` | `{ "status": "active" \| "inactive" }` | `AircraftCabin` |
| DELETE | `/aircraft-cabins/:id` | — | `204` |

**List filters:** `status`, `name` (case-insensitive contains), `code`, `showBO`, `showFO`, `showAgency` (`yes`/`no`), `page`, `pageSize`.

**Validation:**
- `name` is required.
- `code` must be a single letter A–Z and **unique**. A duplicate returns `409` with `errors.code`.
- `status` must be `active` or `inactive`.
- The three `show*` fields must be `yes` or `no`.

```json
{
  "id": 1, "name": "First Class", "code": "F",
  "showBO": "yes", "showFO": "yes", "showAgency": "no",
  "status": "active",
  "createdAt": "2024-01-10T09:00:00Z", "updatedAt": "2024-03-15T10:30:45Z", "updatedBy": "Admin"
}
```

## Operating Airports

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/operating-airports` | — | `Paginated<OperatingAirport>` |
| GET | `/operating-airports/:id` | — | `OperatingAirport` |
| PATCH | `/operating-airports/:id/status` | `{ "status": "active" \| "inactive" }` | `OperatingAirport` |

**List filters:**
- `search` matches name, IATA code, ICAO code or city (case-insensitive contains).
- `status`, `page`, `pageSize` work as for cabins.

**Data rules:**
- This is the master airport table. Other modules (DCS Airports, City Pairs, Metropolitan City, Connecting Flights) should reference airports by `iataCode` rather than keeping their own lists.
- There is no create or edit endpoint yet; the prototype only supports status changes.
- `gmtOffsetHours` is the standard-time offset and may be fractional (Kathmandu is `5.75`). `summerTimeHours` is `0` when the airport doesn't observe daylight saving; `summerStart`/`summerEnd` are then `null`.
- Unknown attributes (coordinates, runway length and so on) are `null`, never placeholder strings.
- The UI shows `inactive` as "Deactivated".

## Activity Logs

| Method | Path | Query | Returns |
|---|---|---|---|
| GET | `/activity-logs` | `entityType` (e.g. `aircraft-cabin`), `search` | `ActivityLogEntry[]`, newest first |

`action` is one of `create | update | status | delete`. For updates, `details`
is a human-readable diff, e.g. `Name: Economy → Economy Plus; Show BO: No → Yes`.

---

> **Implemented in `../backend` (FastAPI):** Inventory, Sales, Revenue and DCS below. The definitions in these sections are what the backend computes; see `backend/README.md` for details.

## Inventory

| Method | Path | Returns |
|---|---|---|
| GET | `/inventory/kpis` | `InventoryKpis`: `totalInventorySeats`, `activeFlights`, `capacityUsagePct`, `aircraftAvailable`, `lowInventoryAlerts` (routes above 90% load today) |

Today's non-cancelled flights. Capacity usage is booked seats (infants excluded) ÷ capacity, and `aircraftAvailable` counts active aircraft in the fleet.

## Sales

| Method | Path | Query | Returns |
|---|---|---|---|
| GET | `/sales/summary` | `from`, `to` | `SalesSummary`: `bookings`, `seatsSold`, `ticketsIssued`, `cancellations`, `seatsSoldChangePct` |
| GET | `/sales/by-channel` | `from`, `to` | `SalesByChannel[]`: `{ channel, seatsSold, revenue }` |

- Sales count by **booking date**:
  - `bookings` are made in the range;
  - `seatsSold` are the seats (infants excluded) on those bookings that are still active;
  - `ticketsIssued` are tickets issued in the range;
  - `cancellations` are bookings cancelled in the range.
- By channel, revenue is the fares plus ancillaries on those seats. All six channels are returned, highest revenue first.
- `channel` is one of `BO | FO | AGENCY | GDS | WEB | MOBILE`.
- `*ChangePct` compares against the previous period of equal length. For example, `from=2026-09-18&to=2026-09-24` compares to 09-11 … 09-17. Values are rounded to one decimal.

## Revenue

| Method | Path | Query | Returns |
|---|---|---|---|
| GET | `/revenue/summary` | `from`, `to` | `RevenueSummary`: `currency`, `totalRevenue`, `passengerRevenue`, `ancillaryRevenue`, `rask`, `totalRevenueChangePct` |
| GET | `/revenue/trend` | `from`, `to` | `RevenueTrendPoint[]`: one `{ date, revenue, bookings }` per day in range, including zero days |
| GET | `/revenue/by-route` | `from`, `to` | `RouteRevenue[]`: `{ route, origin, destination, flights, capacity, seatsSold, loadFactorPct, revenue }`, sorted by revenue descending |

- Revenue counts by **departure date**: the fares plus ancillaries of active bookings on non-cancelled flights departing in the range.
- In the trend, `bookings` is the bookings made that day.
- `totalRevenue = passengerRevenue + ancillaryRevenue`.
- `rask` = total revenue ÷ available seat-kilometres.

## DCS (Departure Control)

| Method | Path | Query | Returns |
|---|---|---|---|
| GET | `/dcs/summary` | `date` | `DcsSummary`: `flightsScheduled`, `flightsOpenForCheckIn`, `paxBooked`, `paxCheckedIn`, `paxBoarded`, `checkInRatePct`, `onTimePerformancePct` |
| GET | `/dcs/flights` | `date` | `DcsFlight[]` sorted by `std`: `{ flightNumber, origin, destination, std, aircraftReg, gate, status, paxBooked, paxCheckedIn, paxBoarded, capacity }` |

`status` is one of `SCHEDULED | CHECK_IN_OPEN | CHECK_IN_CLOSED | BOARDING | DEPARTED | DELAYED | CANCELLED`.

- **Status:**
  - `CANCELLED` wins, then `DEPARTED` once the departure has happened.
  - Next is `DELAYED`: more than 15 minutes past STD, or a delay is announced and check-in is open.
  - Otherwise status follows the flight's check-in-open, check-in-close and boarding windows (minutes before STD).
- **Counts:** seats (infants excluded) on active bookings; check-ins and boardings count once they've happened.
- The `gate` is null until check-in opens.
- `onTimePerformancePct` is departures within 15 minutes ÷ departures (100 before anything departs).
- `date` is the departure airport's local date; dates are `YYYY-MM-DD`, defaulting to today in the business time zone.
- Invalid dates, `to` before `from`, or ranges over 366 days return `400` with `errors.from`, `errors.to` or `errors.date`.

---

## Adding an endpoint

1. Add the types to `src/api/types.ts` and a function to `src/api/endpoints.ts`.
2. Add an MSW handler in `src/mocks/handlers/` and register it in `handlers/index.ts`.
3. Document it here.
4. The backend implements the same path and shape. Then set `VITE_USE_MOCKS=false`.
