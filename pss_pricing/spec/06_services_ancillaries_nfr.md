# 06 — Other Services (EMD), Ancillaries, Tour Code, Non-Functional Requirements, Navigation, Roles

**Sources**
- SRS v1.4: PDF pages 175–196, with cross-references to pp. 12–14 (§1.1–1.4) and pp. 205–209 (§7.3.4 discount rules, §7.4 pricing steps). `p.N` below means the PDF page index (the `===== PAGE N =====` marker), which is also the page printed in the SRS footer.
- Prototypes in `pricing_design_correct/`: `OthersServices.html`, `Ancillaries.html`, `AncillarySetup.html`, `CreateNewAncillary.html` (this is actually the **View Ancillary** page), `TourCode.html`, `TourCodeCreate.html`, `Login.html`.
- Existing code:
  - Inventory: `PSS Inventory Module/backend/app/models/catalog.py`, `app/resources/ancillaries.py`, `app/catalog/ancillary.py`, `app/models/master.py` (ActivityLog, SsrCode), `app/models/offers.py` (BackgroundJob), `README.md`.
  - Sales: `pss_sales/backend/app/inventory.py` (`ancillary_catalog`), `src/BookingManagement.jsx`, `SRS_Booking_Management.md`.

**Conventions**
- Types are logical: `string(n)`, `decimal(12,2)`, `int`, `bool`, `date`, `time`, `timestamptz` (UTC), `enum`, `ref→Entity`, `list<…>`.
- "Req" means required on save. **(proto)** marks something only the prototype shows. **(rec)** marks a recommendation that fills an SRS gap.

---

## 0. Common columns (apply to every entity in this file)

Every pricing record carries these columns. They implement §3.2 and §3.4 (p.192–193).

| Field | Type | Req | Default | Rule |
|---|---|---|---|---|
| `id` | uuid / bigint | sys | generated | immutable |
| `version` | int | sys | 1 | Incremented on every published change. The version history is a separate immutable table `<entity>_version` (see §4.2). |
| `row_version` | int | sys | 0 | Optimistic lock. A request must send `If-Match`; if it is stale, the server returns `409`. |
| `lifecycle` | enum `DRAFT`, `PUBLISHED`, `ARCHIVED` | sys | `DRAFT` (ancillary price sets); `PUBLISHED` (simple masters) | (rec) Follows the prototype's "Save Draft" / "Save & Publish" buttons (AncillarySetup.html). |
| `effective_from` | timestamptz | Y | now (UTC) | (rec) Required on every pricing record (§3.4). |
| `effective_to` | timestamptz | N | null (open-ended) | Must be greater than `effective_from`. The interval is half-open: `[from, to)`. |
| `status` | enum `ACTIVE`, `INACTIVE` | Y | `ACTIVE` | This is the manual switch. |
| `effective_status` | enum `INACTIVE`, `SCHEDULED`, `ACTIVE`, `EXPIRED` | derived | — | Computed at read time: `INACTIVE` if `status=INACTIVE`; otherwise `SCHEDULED` if now < from, `EXPIRED` if now ≥ to, else `ACTIVE`. It is never stored as the source of truth. |
| `created_at` / `created_by` | timestamptz / string(80) | sys | — | Audit columns. |
| `updated_at` / `updated_by` | timestamptz / string(80) | sys | — | Audit columns. |
| `published_at` / `published_by` | timestamptz / string(80) | sys | null | Audit columns. |

---

## 1. Entities

### 1.1 Other Service (EMD-based service), §2.24, UC-OTH-04 (p.175–179)

**Purpose.** EMD (Electronic Miscellaneous Document) services and fees that are *not* catalogue products. The prototype seed shows what these are:
- Ticket payment, Penalty, Refund, Exchanged, Commission, Discount, Cancel operation: amount usually set at transaction time.
- Membership card: 25.00 fixed.
- Baggage fee: 50.00, SSR "BAGGAGE".
- Seat selection: 15.00, SSR "SEAT".

The SRS adds "special assistance, priority services, non-standard ancillaries" (p.176).

**Entity `other_service`**

| Field | Type | Req | Enum / values | Default | Validation / business rule | Ref |
|---|---|---|---|---|---|---|
| `service_name` | string(80), translatable | Y | — | — | Unique, case-insensitive and trimmed, across all services in the default language. A duplicate returns `409` "Service name already used" (AF-1). | p.177 step 8, p.178 |
| `position` | enum | Y | `STANDARD`, `CUSTOM` | `CUSTOM` for new records | (rec) `STANDARD` means system-seeded (Ticket payment, Penalty, Refund, Exchanged, Commission, Discount, Cancel operation). These can be edited and deactivated, but not deleted or renamed. `CUSTOM` means admin-created. | p.178 |
| `type` | enum | Y | `FO_BO_EXTRANET`, `FO`, `BO`, `EXTRANET` | `FO_BO_EXTRANET` | This duplicates `channels`; see Gap G1. (rec) Derive `type` from `channels` server-side and reject mismatches. | p.178 |
| `channels` | set<enum> | Y (≥1) | `FO`, `BO`, `EXTRANET` | all three (proto default: all checked) | Must contain at least one value; if empty, save is blocked (AF-2). | p.177 AF-2, p.178 |
| `linked_ssr` | string(4) | N | IATA SSR code | null | Matches `^[A-Z]{4}$`. (rec) Validate against Inventory `GET /reference/ssr-codes`. If the code is unknown, warn but do not block, because the SRS examples `BAGT`/`SEAT` and the prototype values `BAGGAGE`/`SEAT` are not in Inventory's 67-code catalogue. | p.178 |
| `unit_of_service` | enum | Y | `PERCENTAGE`, `FIXED_AMOUNT`; (proto) also `SERVICE_UNIT` | (proto) `SERVICE_UNIT` | `PERCENTAGE`: `base_fare` is a % (0 < v ≤ 100) of the reference amount (Gap G2). `FIXED_AMOUNT`: amount in `currency`. `SERVICE_UNIT` (rec): the amount is entered at issuance, so `base_fare` and `taxes` must be null. | p.178 radio |
| `exchangeable` | bool | Y | Yes / No | Yes | Copied to the EMD coupon; drives exchange eligibility in Sales. | p.179 |
| `refundable` | bool | Y | Yes / No | Yes | Copied to the EMD coupon; drives refund eligibility in Sales. | p.179 |
| `base_fare` | decimal(12,2) | N | — | null | ≥ 0, at most 2 decimals. Required when `unit_of_service=FIXED_AMOUNT` (rec). | p.179 |
| `taxes` | decimal(12,2) | N | — | null | ≥ 0. Not allowed when the unit is `PERCENTAGE` (rec). | p.179 |
| `fare_incl_tax` | decimal(12,2) | derived | — | — | `base_fare + taxes`, server-computed and read-only. The prototype makes it an editable input; ignore client values. | p.179 |
| `currency` | char(3) ISO 4217 | Y if FIXED (rec) | Pricing currency list | airline base currency (BDT) | Missing from the SRS (Gap G3). | — |
| `rfic` / `emd_subcode` / `emd_type` | char(1) / char(3) / enum `EMD_S`, `EMD_A` | N (rec) | — | — | Needed to issue an EMD. Ancillaries show "SubCode - EmdType"; Other Services do not (Gap G4). | — |
| `translations` | list<{lang, name, description}> | N | languages in §4.5 | — | One row per language. Search by `Language` uses these rows. | p.177, p.178, p.193 |
| + common columns (§0) | | | | | Other Services become *date-scoped*, which the SRS does not state (rec). | |

**Screens and operations (p.177–179 and proto)**
- **Search filters:**
  - Language: English, French, Spanish, Arabic.
  - Channel: All, FO, BO, Extranet.
  - Unit of Service: Percentage, Fixed Amount.
  - Designation: a text "containing" match on name or code.
  - Position: All, Standard, Custom.
  - Type: FO/BO/Extranet, FO, BO, Extranet.
  - Buttons: Search, Clear, Export.
- **List columns:** Name, Position, Type, Channel, Linked SSR, Exchangeable, Refundable, Base fare, Taxes, Fare incl. Tax, History ("View (n)"), Actions (View, Edit). Rows per page: 10/25/50/100. The proto adds 100; the SRS elsewhere says 10/25/50.
- **Operations:** New (modal "New Service"), Edit ("Update Service"), View (read-only), History (modal: date, action, user), Export.
- **No delete in the SRS** (rec): deactivate instead. `STANDARD` services can never be deleted.
- **Post-condition:** "Available for booking in applicable channels". Sales and Back Office read only `PUBLISHED`, `ACTIVE` services filtered by channel.

### 1.2 Ancillary pricing, §2.25, UC-ANC-01 (p.179–184)

The SRS and prototypes describe three layers:
1. **List-level commercial attributes** (Ancillaries.html).
2. **The View page**, with display, pricing, configuration and authorization blocks (CreateNewAncillary.html = "View Ancillary").
3. **The Pricing Setup**, with five tabs (AncillarySetup.html).

The ownership split with Inventory is in §2. Pricing owns the entities below. Every one references an Inventory product by `inventory_ancillary_id` (plus a denormalised `inventory_code` such as `BAG-0001`).

#### 1.2.1 `ancillary_commercial_profile` (one per Inventory product)

| Field | Type | Req | Enum / values | Default | Validation / rule | Ref |
|---|---|---|---|---|---|---|
| `inventory_ancillary_id` | ref→Inventory `ancillaries.id` | Y | — | — | Unique. The product must exist. If the product is inactive in Inventory, the profile is not sellable. | §2 |
| `position` | int | N | — | null (null = not displayed / unordered) | 1–999 and unique among active profiles (rec). Sets the display order in the booking engine. Editable inline in the list (proto edits only this). | p.183 |
| `type` | enum | Y | `STANDARD`, `PREMIUM`, `SPECIAL`, `MEDICAL`, `BAGGAGE`, `SEAT`; (proto) also `SERVICE` | `STANDARD` | A commercial classification, separate from Inventory `category.kind`. | p.181, p.182 |
| `channel_scope` | enum (SRS) → set<enum> (rec) | Y | `BO`, `BO_QDCS`, `GDS`, `WEB`, `MOBILE`, `ALL`; (proto) also `WEB_MOBILE` | `ALL` | (rec) Store a set of {`BO`, `QDCS`, `GDS`, `WEB`, `MOBILE`, `EXTRANET`} and render the combined labels. | p.181, p.182 |
| `linked_ssr` | string(4) | N | — | null | Must exist in Inventory `ssr_codes` (rec). The SRS filter lists WCHR, OTHS, STCR, WCHS, BAGT, SEAT; only WCHR and OTHS exist in Inventory today (Gap G5). | p.182 |
| `emd_subcode` | char(3) | Y for EMD-issued | e.g. `0LH`, `0BG`, `0BO` | — | Matches `^[0-9A-Z]{3}$`. Shown as "SubCode - EmdType", e.g. `0BG-A`. | p.183 |
| `emd_type` | enum | Y | `A` (EMD-A, associated), `S` (EMD-S, standalone) | `A` | — | p.183 |
| `rfic` | char(1) | N (rec) | IATA RFIC A–G | derived from `type` | — | — |
| `exchangeable` | bool | Y | — | false | Displayed as "Exch." / "Not Exch.". | p.183 |
| `refundable` | bool | Y | — | false | Displayed as "Ref." / "Not Ref.". | p.183 |
| `ffp_miles` | int | N | — | 0 | ≥ 0. Miles awarded on purchase. | proto View page |
| `commission_mode` | enum | N | `NONE`, `PERCENTAGE`, `FIXED` | `NONE` | (proto) shows "No Commission". If the mode is not `NONE`, `commission_value` is required and must be > 0. | proto |
| `unit_of_service` | enum | N | `PER_PERSON`, `PER_SEGMENT`, `PER_JOURNEY`, `PER_KG`, `PER_ITEM` | `PER_PERSON` | Same list as Pricing Unit (§1.2.3). Merge the two (Gap G6). | proto |
| `time_limit_minutes` | int | N | — | null = no limit | ≥ 1. A payment/issuance time limit for the EMD. It is not Inventory's booking cut-off. | proto |
| `display_in_eticket` | bool | N | — | false | — | proto |
| `display_config` | object | N | `{internet, mandatory_internet, backoffice, mandatory_backoffice, extranet, mandatory_extranet, webcheckin, qdcs}` bools | backoffice=true, qdcs=true, others false | `mandatory_x` requires `x`. Mandatory means it is auto-added to the cart in that channel. | proto View page |
| `designation` / `description` | translatable (lang, text) | Y default lang | — | from Inventory name/description | Per-language display text. The View page shows "Language: English". | proto |
| + common columns | | | | | | |

**Authorizations** (View page sections "City pairs", "Fare Basis", "Point of sale", "Customers"; p.181 step 12). These are four child tables with the same shape, `{profile_id, dimension, value, mode}`:

| Dimension | Value source | Semantics |
|---|---|---|
| `CITY_PAIR` | Inventory `city_pairs.id` (labels look like "DAC → DXB") | An empty authorized list means all city pairs. |
| `FARE_BASIS` | Pricing fare classes (§2.1/2.2) | An empty list means all. |
| `POINT_OF_SALE` | POS reference (country/city/office) | An empty list means all. |
| `CUSTOMER` | Sales agencies / corporates (`/agencies`, `/corporates`) | Flag `available_all_agencies` (default true: "Available for selected agencies as well as front office and back office"). |

The UI is a dual list (Authorized / Unauthorized with "Authorize Selected", "Unauthorize Selected", Clear). Store only the authorized set; "unauthorized" is the complement.

#### 1.2.2 List page (Ancillaries.html; p.181–183)

- **Filters:**
  - Type: Standard, Premium, Special, Medical, Baggage, Seat (+Service in proto).
  - Status: Active, Inactive.
  - Channel: BO, BO/QDCS, GDS, Web, Mobile, All.
  - SSR Code: WCHR, OTHS, STCR, WCHS, BAGT, SEAT.
  - Include Deactivated (toggle).
  - Free text (proto): name, subcode or SSR.
  - Buttons: Search, Clear.
- **Columns:** Position (editable), Name (a link that opens the View/Setup), SubCode-EmdType, Status, Type, Channel, Linked SSR, Exchangeable, Refundable, Base Fare, Taxes, Fare incl. Tax, History (field-level: date, field, old → new, by), Actions (Edit).
- **Inline edit:** the SRS says Base Fare and Taxes are editable inline (p.183); the proto only edits Position. (rec) Inline editing covers Position plus the base ADT price and its taxes on the current published price set.
  - Saving creates a new price-set version and publishes it immediately, after confirmation.
  - It writes one history entry per changed field.
  - Buttons: Save Values, Cancel.
- **Missing pages:** links go to `ViewAncillary.html` and `EditAncillary.html`, neither of which exists; `CreateNewAncillary.html` is the View page. There is no create-ancillary form; the "New Ancillary" button points to the View page. See §2: products are created in Inventory, and Pricing only creates the profile and prices.

#### 1.2.3 `ancillary_price_set` (the versioned pricing header; AncillarySetup.html "Pricing Configuration")

| Field | Type | Req | Enum / values | Default | Validation / rule | Ref |
|---|---|---|---|---|---|---|
| `profile_id` | ref | Y | — | — | — | — |
| `active` | bool | Y | — | true | proto toggle `ancActive` | proto |
| `currency` | char(3) | Y | USD, BDT, EUR, GBP, AED, MYR, QAR, OMR (proto) | BDT (rec; proto shows USD first) | Must be in the Pricing currency list (§2.19 Exchange Rate). | proto |
| `pricing_unit` | enum | Y | `PER_SEGMENT`, `PER_JOURNEY`, `PER_KG`, `PER_ITEM`, `PER_PASSENGER` | `PER_PASSENGER` | `PER_KG` requires an Inventory baggage product with `weightKg` set. | proto |
| `tax_handling` | enum | Y | `INCLUSIVE`, `EXCLUSIVE`, `EXEMPT` | `EXCLUSIVE` | `EXEMPT` means taxes = 0. `INCLUSIVE` means the price contains the tax and taxes are a breakdown only. | proto |
| `sales_channels` | set<enum> | N | `WEB_B2C`, `MOBILE`, `GDS`, `AIRPORT_COUNTER`, `CALL_CENTER`, `TRAVEL_AGENT_B2B` | all | Must be a subset of the profile's `channel_scope` (rec; the two vocabularies differ, see Gap G7). | proto |
| `booking_classes` | set<ref→fare class> | N | e.g. Y, B, M, H, C, J | all | Fare basis / RBD restriction. | proto |
| `combination_rule` | enum | N | `COMBINABLE`, `STANDALONE`, `CUSTOM` | `COMBINABLE` | `CUSTOM` requires `notes` (rec). | proto |
| `max_qty_per_booking` | int | N | — | 5 | 1–99. Must not exceed Inventory `attributes.maxPieces × pax` for baggage (rec). | proto |
| `notes` | text(1000) | N | — | — | — | proto |
| `valid_from` / `valid_to` | date | Y | — | — | from ≤ to. These map to `effective_from/to` (§0), with sale-date semantics (Gap G8). | p.181 tab, proto |
| `lifecycle`, `version` | §0 | | | | Buttons: Discard / Save Draft / Save & Publish. The History tab lists versions (v1, v2, v3…) with Changed By, Date & Time, Adult Price, Child Price, Valid From, Valid To, Status (Active/Expired), View. | proto |

**Child: `ancillary_base_price`** (Base Pricing tab: "default price across all routes")

| Field | Type | Req | Rule |
|---|---|---|---|
| `pax_type` | ref→Pricing Passenger Type (§2.21) | Y | Unique per set. Proto rows: Adult, Child, Infant, Staff. |
| `base_price` | decimal(12,2) | Y | ≥ 0 |
| `min_price` | decimal(12,2) | N | ≤ `base_price` |
| `max_price` | decimal(12,2) | N | ≥ `base_price`. (rec) Every derived price (route, season, pax rule) for this pax type must lie in [min, max]; otherwise save is blocked with a field error. |
| `discount_pct` | decimal(5,2) | N | 0–100, default 0 |
| `final_price` | derived | — | `base_price × (1 − discount_pct/100)`, read-only |

**Child: `ancillary_route_price`** (Route Pricing tab: overrides base for an O&D)

| Field | Type | Req | Rule |
|---|---|---|---|
| `origin`, `destination` | char(3) IATA | Y | Must be an active Inventory airport or city pair (rec); origin ≠ destination. |
| `direction` | enum `ONE_WAY`, `ROUND_TRIP`, `BOTH` | Y | default `BOTH` |
| `adult_price` | decimal | Y | ≥ 0 |
| `child_price` | decimal | N | ≥ 0. Null means apply the Pax Type rule. |
| `currency` | char(3) | Y | The proto allows a per-row currency (USD/BDT/AED/MYR). |
| `priority` | int ≥ 1 | Y | Lowest number wins when several rows match. (O, D, direction) is unique per set. |

**Child: `ancillary_pax_rule`** (Pax Type Pricing tab)

| Field | Type | Req | Rule |
|---|---|---|---|
| `pax_type` | ref | Y | unique per set |
| `price_type` | enum `FIXED_AMOUNT`, `PCT_OF_BASE`, `PCT_OF_ADULT` | Y | — |
| `value` | decimal | Y | Fixed ≥ 0; percentage 0–100 (proto: Child 60 % of Adult, Infant 0 = free, Staff 50 % of Adult). |
| `override` | bool | Y | If true, this rule replaces the Base-tab row for that pax type. If false, it is used only when there is no base row or route price for the pax type. |

**Child: `ancillary_season`** (Validity & Seasons tab: "seasonal prices override the base price during the period")

| Field | Type | Req | Rule |
|---|---|---|---|
| `label` | string(40) | Y | e.g. "Eid Season", "Winter Promo" |
| `date_from`, `date_to` | date | Y | Must lie inside the set's `valid_from..valid_to`. **No overlap** with another season in the same set for the same route/pax scope (AF-2: the SRS says "conflict warning"; (rec) a warning on draft and a block on publish). |
| `modifier_type` | enum `SURCHARGE`, `DISCOUNT`, `FIXED` | Y | — |
| `modifier_value` | decimal | Y | A % for SURCHARGE and DISCOUNT (0–100 for discount). It is ignored for FIXED. |
| `adult_price`, `child_price` | decimal | Y only if FIXED | For SURCHARGE and DISCOUNT these are derived and displayed (proto: Winter Promo −20 % → 25.00 → 20.00 ✓, 15.00 → 12.00 ✓). |

**Price resolution (rec; the SRS gives no precedence):** for (product, pax type, O&D, direction, travel date, sale date, channel, fare basis, POS, customer):
1. Select the published price set where `valid_from ≤ sale date < valid_to`, `active`, and the request's channel, fare basis and authorizations match. If none matches, the item is **unpriced and not sellable**.
2. Start from `ancillary_base_price[pax].final_price`. If there is none, apply `ancillary_pax_rule[pax]`.
3. If a route row matches (lowest priority wins), replace with its `adult_price`, or its `child_price` for CHD. Other pax types follow their pax rule relative to the route's adult price.
4. If a season matches the **travel date** (Gap G8), apply its modifier.
5. Validate the result against [min, max], round to the currency's minor unit, then compute taxes per `tax_handling`.
6. Multiply by quantity and `pricing_unit` (per kg × kg, per segment × segments).

The response carries the `price_set_id` and `version` for the quote lock (§4.1).

**Summary cards** (p.183): Total Ancillaries, Priced (profiles that have an active published price set), Unpriced, Active Routes (distinct O&D that have an active route price).
**Setup filters** (p.183–184):
- Ancillary name/code (text).
- Category: Baggage, Seat Selection, Meals (& Beverages), Priority Services, Travel Assistance, On-board (Services).
- Pricing Status: All, Priced, Unpriced.
- Route.
**Buttons:** New Price Record (creates a new draft price set), Price History.

### 1.3 Tour Code, §2.26, UC-OTH-05 (p.185–192)

**Entity `tour_code`**

| § | Field | Type | Req | Enum / values | Default | Validation / rule | Ref |
|---|---|---|---|---|---|---|---|
| S1 | `code` | string(20) | Y | — | — | Unique, case-insensitive, stored upper-case. `^[A-Z0-9]{2,20}$` (rec; samples USB10, WELCOME5, BSLOYAL). A duplicate returns `409` (AF-1). | p.187, p.190 |
| S1 | `status` | enum | Y | `ACTIVE`, `INACTIVE` | `ACTIVE` | The list shows Active / Inactive / **Expired** (derived from `effective_status`). | p.190 |
| S2 | `discount_mode` | enum | Y | `PERCENTAGE`, `FIXED_AMOUNT` | `PERCENTAGE` | — | p.190 |
| S2 | `discount_value` | decimal(12,2) | Y | — | — (proto 0.00) | > 0 (AF-2). For PERCENTAGE, ≤ 100 (rec). | p.187, p.190 |
| S2 | `discount_currency` | char(3) | Y if FIXED (rec) | — | BDT | Missing from the SRS (Gap G9). | — |
| S2 | `discount_base` | enum | N (rec) | `BASE_FARE`, `BASE_FARE_PLUS_YQYR` | `BASE_FARE` | The discount never applies to government taxes (rec). | — |
| S3 | `prevent_ffp_miles` | bool | N | — | false | If true, the PNR carries a no-accrual flag to FFP. | p.190 |
| S3 | `all_coupons_eligible` | bool | N | — | false | If true, the discount applies only when every flight coupon on the ticket matches the code's criteria. | p.190 |
| S3 | `first_coupon_only` | bool | N | — | false | If true, the discount applies to the fare component of coupon 1 only. It is mutually compatible with `all_coupons_eligible`. | p.191 |
| S3 | `booking_only` | bool | N | — | false | Applies only at initial booking; it cannot be added during modification or reissue. | p.191 |
| S3 | `group_pnr` | bool | N | — | false | Applicable to group PNRs. (rec) If false, group PNRs are rejected. | p.191 |
| S3 | `automatic` | bool | N | — | false | Auto-applied to eligible **end customers** (FO/web) without being typed. (rec) If several automatic codes match, the highest discount wins; ties go to the earliest created. | p.191 |
| S3 | `trip_type` | enum | N | `ONE_WAY`, `ROUND_TRIP`, `BOTH` | `BOTH` (proto "-- Select --" = null = both) | — | p.191 |
| S3 | `min_pax`, `max_pax` | int | N | — | 0 (= no limit) | ≥ 0. If both are > 0, min ≤ max. Counts seat-occupying passengers (rec: exclude INF). | p.191 |
| S3 | `flight_scope` + `flight_numbers` | enum `ALL`, `SPECIFIC` + list<string> | N | — | `ALL` | If SPECIFIC, the list must be non-empty; each entry matches `^[A-Z0-9]{2}\d{1,4}$` (e.g. BG123), comma-separated in the UI. | p.191 |
| S3 | `first_airport_scope` + `first_airports` | enum `ALL`, `SPECIFIC` + list<char(3)> | N | — | `ALL` | Must be active Inventory airports. The SRS says "first departure airport" and the proto says "first airport of the coupon"; (rec) use the ticket's first coupon origin. | p.191 |
| S4 | `usage_count` | int | sys | — | 0 | Read-only. Incremented atomically at ticket issuance and decremented on void or full refund (rec). | p.186, p.191 |
| S4 | `usage_limit_enabled` + `max_usage` | bool + int | N | — | false / null | If enabled, `max_usage` ≥ 1 and ≥ the current `usage_count`. At the limit, the code is rejected with "Tour code usage limit reached". | p.191 |
| S5 | `booking_date_from` / `booking_date_to` | date (GMT) | **Y** | — | — | from ≤ to (AF-3). These map to `effective_from = from 00:00Z` and `effective_to = to + 1 day 00:00Z`. "Expiry On (GMT)" in the list is `to` + `time_to`. | p.187, p.191 |
| S5 | `time_from` / `time_to` | time (GMT) | N | — | 00:00 / 23:59 | A daily window within the booking dates (rec: an *intra-day* window applied every day, not just the start and end of the range). | p.191 |
| S6 | `extranet_authorized` | bool | N | — | false | (proto) "Authorize Extranet agencies and Corporates". | proto |
| S6 | `agencies` | list<ref→Sales agency/corporate> | N | — | [] | Multi-select. Empty plus `extranet_authorized=false` means the code is not usable in Extranet. | p.191 |
| S6 | `commission_on_discounted_fare` | bool | N | — | false | If true, agency commission is computed on the post-discount fare; otherwise on the pre-discount fare. | p.191 |
| S7 | `points_of_sale` | list<ref→POS> | N | proto: DAC, CGP, ZYL, JSR, SPD, CXB, BZL, RJH | [] = all | Dual list. | p.191 |
| S8 | `passenger_types` | list<ref→Passenger Type> | N | proto: ADT, CHD, INF, SRC, STU, MIL, GRP | [] = all | The discount applies only to these pax types; other passengers on the PNR pay the normal fare. | p.191 |
| S9 | `fare_basis` | list<ref→fare class> | N | — | [] = all | — | p.191 |
| S10 | `segments` | list<{origin, destination}> | N | — | [] = all | The SRS says "define segment restrictions"; the proto uses a dual list of O&D pairs. | p.187, p.192 |
| S11 | `comment` | text(1000) | N | — | — | Internal only; never shown to channels. | p.192 |
| list | `distribution_channel` | set<enum> | **(rec) Y** | `ALL`, `GDS`, `WEB`, `MOBILE`, `AGENCY` | `ALL` | It is in the list and the filter (p.190) but **missing from the form**; the proto hard-codes "All" (Gap G10). | p.190 |
| + common columns | | | | | | | |

**List** (TourCode.html, p.190):
- **Filters:** Tour code (text), Distribution channel, Deactivated/Expired (checkbox, which includes them), Used (checkbox: only codes with `usage_count > 0`). Buttons: Search, Reset, New.
- **Columns:** Tour code, Discount (%), Status, Distribution channel, Expiry on (GMT), History link, Actions (Edit; the proto also has **Delete**, which the SRS does not mention. (rec) Allow delete only when `usage_count = 0`; otherwise deactivate.)
- **"Discount (%)" column:** for FIXED codes, render the amount and currency (Gap G9).

**`tour_code_usage`** (Usage History dialog; the proto shows "Booked on 2026-01-15 by REF: BS123")

| Field | Type | Rule |
|---|---|---|
| `tour_code_id` | ref | — |
| `pnr`, `ticket_number` | string | from Sales |
| `channel`, `agency_id`, `user` | — | — |
| `applied_at` | timestamptz | — |
| `discount_amount`, `currency` | decimal | — |
| `event` | enum `APPLIED`, `ISSUED`, `VOIDED`, `REFUNDED` | Only `ISSUED` net of `VOIDED`/`REFUNDED` counts toward `usage_count`. |

---

## 2. Ancillaries overlap: Inventory catalogue vs Pricing ancillaries

### 2.1 Field-by-field comparison

| Concept | Inventory today (`ancillaries` / `ancillary_categories`) | Pricing SRS / prototypes | Verdict |
|---|---|---|---|
| Identity / code | `code` SKU, unique, `^[A-Z0-9][A-Z0-9-]{1,19}$`, auto `BAG-0001` | Setup list codes `BAG-10`, `SEAT-WIN` (same style); list shows EMD subcode `0BG-A` | **Inventory** owns the SKU. Pricing references it. |
| Name / description / image / tags | `name` (2–80, unique in category), `description` ≤ 500, `image_url`, `tags` | Designation and Description per **language** | **Inventory** owns the canonical text and image. **Pricing** (or a shared i18n service) owns translations (Gap G11). |
| Category / kind / subcategory | 8 categories: seat, baggage, meal, retail, priority, wifi, lounge, insurance; kind-specific `attributes` (weightKg, mealType…) | Category filter: Baggage, Seat Selection, Meals, Priority, Travel Assistance, On-board | **Inventory**. Pricing reads its categories (Travel Assistance and On-board are missing in Inventory; add them there). |
| Commercial "Type" | — | Standard, Premium, Special, Medical, Baggage, Seat, (Service) | **Pricing** (`commercial_profile.type`). |
| Status | `active` / `inactive` (= Draft); activation runs completeness checks | Active / Inactive + Include Deactivated | **Both, ANDed:** sellable only if the Inventory product is active **and** the Pricing profile is active **and** a published price set is in effect. |
| Price | single `price` decimal(12,2), nullable | Base / Route / Pax / Season price model with min/max/discount, versions, draft/publish | **Pricing**. Inventory `price` becomes a read-only *reference/list price* (deprecated). |
| Currency | `currency` (BDT, USD, AED, SAR, KWD, QAR, THB, MYR, INR, PKR, GBP, TRY) | currency per price set or route row (USD, BDT, EUR, GBP, AED, MYR, QAR, OMR) | **Pricing**. The two lists must be unified (Gap G12). |
| Taxes / tax handling | — | Taxes, Fare incl. Tax, Inclusive/Exclusive/Exempt | **Pricing** (it also owns Taxes Setup, §2.12). |
| City-pair applicability | `applicability.cityPairIds` (empty = all), enforced by Sales | City-pair authorizations + Route Pricing overrides | **Pricing** owns the commercial route scope. Inventory keeps `cityPairIds` only as an *operational* restriction (e.g. lounge exists only at DAC). Effective scope = intersection. |
| Passenger type applicability | `applicability.passengerType` (one of ADT/CHD/INF/HAJ/MLD) | Pax Type Pricing (Adult/Child/Infant/Staff), price per type, "free" via 0 | **Pricing**. Inventory `passengerType` is kept only for operational eligibility (e.g. UMNR is for CHD only). |
| Booking cut-off | `booking_cutoff_hours` 1–720, enforced in Sales | "Time limit (minutes)" (EMD time limit), validity dates | **Inventory** keeps the cut-off (an operational sales close). Pricing's time limit is the EMD payment limit; it is a different concept. |
| Loyalty tier discount | `tier_discount {tier, pct}` (Silver/Gold/Platinum/Titanium); not applied by Sales | — (Pax Type / discount %) | **Move to Pricing** as a discount rule; deprecate it in Inventory. |
| Featured / partial booking | `featured`, `allow_partial_booking` | Position (display order) | Inventory keeps `featured`. **Pricing** `position` drives channel ordering (Sales currently sorts bookable → featured → name). |
| SSR link | none on products (SSR codes are a separate reference catalogue, 67 codes) | Linked SSR (WCHR, OTHS, BAGT…) | **Pricing profile**, validated against the Inventory SSR catalogue. |
| EMD subcode / type / RFIC, exchangeable, refundable, FFP miles, commission | none | yes | **Pricing**. |
| Channel display / mandatory flags; Fare-basis, POS, Customer authorizations | none | yes | **Pricing**. |
| Seat pricing | `seat_pricing` per seat map, draft + published, zone/seat rules per pax type, linked to a Seat Selection product | "Seat" type / Seat Selection category in Setup | **Inventory** keeps seat-level pricing in phase 1, because it is coupled to the seat-map geometry. A Pricing price set for a `kind=seat` product acts only as a fallback, when no seat-map rule exists. Revisit later (Gap G13). |
| Audit | ActivityLog (create/update/status/delete, "Label: old → new", `X-User`) | Field-level history + versioned price history | Same pattern. Pricing adds immutable versions. |
| Availability / stock | Inventory is the source (seats, capacity) | not in SRS | **Inventory**. |

### 2.2 Recommendation: Inventory owns the product, Pricing owns the price

**Inventory remains the owner of the ancillary product catalogue and availability.** That covers identity/SKU, category and kind attributes, media, operational status, booking cut-off, operational applicability, stock and seat maps.

**Pricing owns everything commercial.** That covers price sets (base/route/pax/season), taxes, currency, discounts, validity, EMD attributes, exchange/refund flags, commission, FFP miles, channel display, authorizations, position, and publish/versioning.

**Justification**
1. Inventory already has a validated catalogue with 80 products and 8 categories that Sales consumes. Pricing has no product create screen (there is no `CreateNewAncillary` form, only a View page), so the SRS itself assumes products exist.
2. Every SRS ancillary requirement is about *pricing* ("configure pricing for each ancillary", p.180). Keeping prices in two places would break the cross-channel consistency NFR (§3.1).
3. §1.3 (p.13) says channels consume Pricing's published data. The price must therefore come from Pricing.

**How they connect**
- **Product sync (Inventory → Pricing):**
  - Pricing reads `GET /ancillary-categories` and `GET /ancillaries?pageSize=1000`, cached for 60 s, plus a webhook/outbox event `inventory.ancillary.changed`.
  - The first time Pricing sees a product, it auto-creates an empty `commercial_profile`, which counts as *Unpriced* in the summary cards.
  - A product deleted in Inventory archives the profile. (rec) Inventory's delete guard must also call Pricing: block the delete while a published price set exists (same pattern as `used_by_seat_pricing`).
- **Pricing read API (channels → Pricing):** `POST /pricing/ancillaries/quote` with `{origin, destination, direction, travelDate, saleDate, channel, paxTypes[], fareBasis[], pos, customerId, items[{inventoryCode, qty}]}`. It returns per item and pax type: `{price, taxes, total, currency, priceSetId, version, emdSubcode, emdType, rfic, exchangeable, refundable, ssr, position, mandatory}`, or `{bookable:false, reason:"Unpriced"|"Not authorized for channel"…}`.
- **Sales change:** `pss_sales/backend/app/inventory.py::ancillary_catalog` keeps Inventory as the source of items and of the cut-off, route and pax eligibility checks. It then calls the Pricing quote API and replaces `price` and `currency`, adding the EMD and refund flags and `position`. During migration, a feature flag `PRICING_ANCILLARIES_ENABLED`, when false, falls back to the Inventory `price`.
  - Constraint §4 (p.193): "Sales/IBE flow must not be modified unless explicitly requested". This is an integration-layer change in the Sales backend, not a UI flow change, but it needs explicit sign-off (Gap G14).
- **Inventory change:** mark `price`, `currency` and `tier_discount` as deprecated and read-only once Pricing is live. One-time migration: create a published price set per product with `base_price[ADT] = price`, `currency = currency`, `valid_from = today`, open-ended.

---

## 3. Tour codes in pricing and how Sales applies them

### 3.1 What a tour code is

The SRS gives three descriptions:
- "Promotional pricing identifiers that grant discounts to specific booking channels, agencies, or passenger groups" (p.186).
- "A promotional code used by passengers at booking to receive a discount" (glossary, p.195).
- The pricing procedure: step 23 "Tour Code Validation: Verify mandatory Tour Code requirements" and §7.3.4 "Other Discounts — tour, promotional, corporate" (p.205–209).

It does three things:
1. **Fare adjustment.** It applies a % or fixed discount on the fare. It is evaluated after eligibility and construction (steps 1–22) and before agent discount (24), other discounts (25), fare selection (26) and totals (27–29).
2. **Corporate / agency deal.** It can be restricted to authorized Extranet agencies and corporates (S6), POS (S7), pax types (S8), fare basis (S9), segments (S10), flights and first airport (S3).
3. **Commission and loyalty effects.** `commission_on_discounted_fare` changes the commission base. `prevent_ffp_miles` suppresses accrual.

It is *not* a private fare by itself, although Sales' SRS treats Tour Code as "private fare validation, hidden for AGENCY unless IT/AT fare" (Gap G15).

### 3.2 Application at booking (Sales)

Current Sales state:
- A free-text "Promo" input in `AvailabilityOptions.jsx`.
- `promoCode` and `tourCode` on the PNR.
- A "Tour code discount" totals line, always 0 because `discount: 0` is hard-coded in `BookingManagement.jsx`.
- `TOUR`/`TOURCODE` lines on the printed e-ticket.
- A Tour Code field on Issue Ticket (`SRS_Booking_Management.md` #7) and on Reissue (#12).

Inventory has no tour-code concept.

**Pricing endpoints (rec)**

| Endpoint | Purpose |
|---|---|
| `POST /pricing/tour-codes/validate` | Request: `{code?, channel, agencyId?, corporateId?, pos, saleDateTime(UTC), isGroupPnr, isInitialBooking, tripType, pax[{type}], coupons[{seq, flightNo, origin, destination, fareBasis, baseFare, currency}]}`. Response: `{valid, reasons[], tourCodeId, version, discountByPax[{paxRef, couponSeq, amount}], totalDiscount, preventFfp, commissionBase:"DISCOUNTED"|"GROSS"}`. With `code` absent, it evaluates **automatic** codes (FO end customers only). |
| `POST /pricing/tour-codes/{id}/usage` | Events `APPLIED`, `ISSUED`, `VOIDED`, `REFUNDED`, with `{pnr, ticketNumber, …}`, idempotent on `(pnr, ticketNumber, event)`. `ISSUED` performs the atomic `UPDATE … SET usage_count = usage_count + 1 WHERE usage_count < max_usage`; on 0 rows it returns `409 LIMIT_REACHED`. |

**Validation order (all must pass)**
1. Code exists, `status=ACTIVE`, and `effective_status=ACTIVE`: sale datetime is within the booking dates and within the daily GMT time range.
2. The channel is in `distribution_channel`; agency/corporate authorized if the channel is Extranet or Agency; POS is in the list.
3. Group PNR flag; `booking_only` against the modify/reissue context.
4. Trip type; pax count within min/max; usage limit not reached.
5. Coupon filters: flight numbers, first airport, segments, fare basis. If `all_coupons_eligible`, every coupon must match; otherwise the discount applies to matching coupons only. With `first_coupon_only`, only coupon 1 is discounted.
6. Pax types: discount only for listed types.

**Discount computation:**
- PERCENTAGE: `round(base × v/100)` per eligible pax and coupon.
- FIXED: `v` converted at the Pricing exchange rate (§2.19) into the fare currency and spread across eligible coupons. Cap it so the fare is never < 0.
- Taxes are recomputed on the discounted base where taxes are percentage-based (§2.12 Taxes Setup).

**Sales flow**
1. **Search/quote:** the user enters the code, or an automatic code is applied, and Sales calls `validate`. Sales shows the discount on the "Tour code discount" line and stores `{tourCodeId, version, code}` on the PNR fare breakdown.
2. **Ticket issuance:** Sales re-validates, because the validity window or usage limit may have changed. It then posts `ISSUED`, writes the code in the ticket's Tour Code box, and sets the FFP no-accrual flag if `preventFfp`. It applies `commissionBase` to the commission calculation.
3. **Void or full refund:** Sales posts `VOIDED` or `REFUNDED`, which releases the usage. Partial refunds keep the usage.
4. **Reissue:** `booking_only` codes cannot be newly added. An existing code is kept unless overridden by "Tour Code (New)".

---

## 4. Non-functional requirements as engineering requirements

### 4.1 Cross-channel publish consistency (§3.1, p.192; §5, p.194)

| ID | Requirement |
|---|---|
| NFR-PUB-1 | **One read path.** IBE/Web, Mobile, Back Office, Extranet/Agency, GDS adapter and DCS read prices *only* through the Pricing Read API (`/pricing/...quote`, `/pricing/published/...`). No channel keeps its own price tables. Channel differences are allowed only through explicit channel-scoped fields (channels, `sales_channels`, `display_config`, web classes). |
| NFR-PUB-2 | **Draft vs published.** Edits go to `DRAFT`. The Read API serves only `PUBLISHED` records whose `effective_status=ACTIVE`. Publishing is an atomic transaction that swaps the published version and increments a global, monotonic `pricing_snapshot_version`. |
| NFR-PUB-3 | **Propagation.** The publish transaction writes an outbox event `pricing.published {entity, id, version, snapshotVersion}`. Consumers invalidate caches keyed by `snapshotVersion`. **Max staleness: 60 s** (rec; matches Sales' existing `REFERENCE_SECONDS = 60`). The SRS gives no number. |
| NFR-PUB-4 | **Quote lock.** Every quote returns `{entity, id, version}`. Sales stores it on the PNR. At issuance, if the version has changed, Sales must either re-quote or honour the quoted price within a configurable hold (default 30 min, per the Sales SRS "Re-price if stored fare older than 30 minutes"). |
| NFR-PUB-5 | **Idempotent publish.** Publishing unchanged content returns `409 NO_CHANGES` (same as Inventory seat pricing and timetable). |
| NFR-PUB-6 | **Consistency test.** An automated contract test quotes the same context through every channel identifier and asserts identical amounts, except where a channel-scoped rule applies. |
| NFR-PUB-7 | **One-way.** Channels never write back (§4, p.194). The only exception is tour-code usage events, which are an append-only counter and do not change pricing configuration. |

### 4.2 Audit and traceability (§3.2, p.192; §1.1 "keep records of changes")

| ID | Requirement |
|---|---|
| NFR-AUD-1 | Every create, update, status change, publish, delete, inline edit and bulk job item writes an `activity_log` row: `{entity_type, entity_id, entity_label, action, field_changes[{field, label, old, new}], user, timestamp(UTC), source:UI|API|JOB, job_id?, correlation_id}`. Reuse Inventory's `ActivityLog` shape and "Label: old → new" formatting. |
| NFR-AUD-2 | Saving with no changes writes nothing and leaves `updated_at` unchanged (as in Inventory). |
| NFR-AUD-3 | **Versions.** A published change creates an immutable row in `<entity>_version`: a full JSON snapshot plus `version`, `published_by`, `published_at`. The History tabs and modals (Other Services "View (n)", Ancillary list history, Pricing Setup History tab v1/v2/v3, Tour Code usage) read from the log and version tables. "View" on a version shows the snapshot read-only. |
| NFR-AUD-4 | The user comes from the authenticated principal (§6), never from the client body. The interim fallback is an `X-User` header, as in Inventory. |
| NFR-AUD-5 | Logs are append-only: no update or delete API. Retention ≥ 7 years (rec, financial records). Logs are exportable (CSV/XLSX) with the list Export buttons. |
| NFR-AUD-6 | SRS §3.2 names fare, tax, penalty and exchange rate. This spec extends the requirement to Other Services, Ancillary pricing and Tour Codes (all have History in the SRS or prototypes). |

### 4.3 Date-scoped activation (§3.4, p.193)

| ID | Requirement |
|---|---|
| NFR-DATE-1 | Every pricing record has `effective_from` (required) and `effective_to` (optional), stored in UTC as the half-open interval `[from, to)`. Date-only UI fields map to 00:00:00Z of `from` and 00:00:00Z of the day after `to`. Tour code dates are explicitly GMT. |
| NFR-DATE-2 | Activation and expiry are computed **at read time** from the request's reference time (sale datetime, and travel date for seasons). A record must never apply before `from` or after `to`, even if a scheduler is down. No manual deactivation is needed. |
| NFR-DATE-3 | A nightly job (00:05 UTC) refreshes materialised `effective_status` for list filtering ("Expired" status, "Deactivated/Expired" filter) and emits `pricing.expired` and `pricing.activated` events. It is an optimisation only. |
| NFR-DATE-4 | **Overlaps.** For the same natural key (ancillary price set: product + scope; season: set + route/pax; route price: O, D, direction), published intervals must not overlap. Draft save shows a warning (AF-2, p.181); publish is blocked with `409 OVERLAP`, listing the conflicting ids. |
| NFR-DATE-5 | **Future scheduling.** A record may be published with `effective_from` in the future (status `SCHEDULED`). This generalises Exchange Rate's Schedule function. |
| NFR-DATE-6 | `effective_to` may be shortened on a published record; doing so creates a new version. A past `effective_from` cannot be changed once the record has been used: ancillary sold or tour code `usage_count > 0`. |

### 4.4 Field-level validation (§3.3, p.192)

| ID | Requirement |
|---|---|
| NFR-VAL-1 | **Server-side validation is authoritative.** It mirrors the field tables in §1. The client repeats the same rules for live feedback (Inventory's pattern: shared rule module, same messages). |
| NFR-VAL-2 | Error contract (Inventory convention): `400 {errors: {"camelCaseField" or "nested.path.0.field": "message"}}`; `409` for uniqueness, overlap, in-use or stale `row_version`. The UI highlights fields and blocks save (AF-1, p.181). |
| NFR-VAL-3 | Drafts may be incomplete. **Publish runs the full rule set**, which is when required fields are enforced for ancillary price sets (Inventory's "activate runs completeness checks" pattern). Simple masters (Other Service, Tour Code) validate fully on save. |
| NFR-VAL-4 | **Reference checks:** SSR against Inventory `ssr_codes`; airports and city pairs against Inventory active lists; pax types against Pricing §2.21; fare basis against §2.1; currency against §2.19; agencies against Sales. Unknown references return `400`, except SSR, which returns a warning (G5). |
| NFR-VAL-5 | Money: decimal(12,2), ≥ 0, rounded half-up to the currency's minor unit. Percent: 0–100 with 2 decimals. Server-computed fields (Fare incl. Tax, Final Price, Calculated Price) ignore client input. |

### 4.5 Multi-language (§3.5, p.193)

| ID | Requirement |
|---|---|
| NFR-I18N-1 | A language reference table `{code, name, rtl, active}` seeded with `en`, `bn`, `ar` (rtl), `fr`, `es`. `en` is the default and the fallback. |
| NFR-I18N-2 | **Translatable fields:** Other Service `service_name` and `description`; ancillary profile `designation` and `description`; Web Class heading (§2.6); Passenger Type description (§2.21). These are stored in `<entity>_translation(entity_id, lang, field, text)`, with a unique key on (entity_id, lang, field). |
| NFR-I18N-3 | The default-language text is required. Other languages are optional and fall back to `en`. Uniqueness of Service Name is enforced per language. |
| NFR-I18N-4 | The Read API takes `Accept-Language` or `?lang=` and returns the resolved text plus `lang`. The admin UI itself stays English (rec; the SRS does not require a localized admin UI). |
| NFR-I18N-5 | Codes (SSR, EMD subcode, tour code, fare basis) are never translated. |

### 4.6 Background jobs for bulk operations (§3.6, p.193)

| ID | Requirement |
|---|---|
| NFR-JOB-1 | **Jobs run asynchronously:** Fares Global Modification, Taxes Global Modification, Copy Penalty from Fare Class, ATPCO generation/export, list exports over 5,000 rows (rec), and ancillary bulk inline saves over 50 rows (rec). The request returns `202 {jobId}` immediately. |
| NFR-JOB-2 | Job model, reusing Inventory's `BackgroundJob` shape generalised by `type`: `{id, type, params(JSON), status: QUEUED/RUNNING/SUCCEEDED/PARTIAL/FAILED/CANCELLED, progress_pct, total, processed, failed, results[{key, outcome, message}], created_by, created_at, started_at, finished_at}`. |
| NFR-JOB-3 | Progress is persisted every N items (Inventory uses 50). Interrupted jobs resume at startup. Each item is applied in its own transaction and writes its own audit row with `job_id`. |
| NFR-JOB-4 | **Outcomes:** `SUCCEEDED` if nothing failed, `PARTIAL` if some items failed, `FAILED` if none were applied (Inventory semantics). |
| NFR-JOB-5 | A "Background Jobs" queue UI lists jobs with status, progress, and per-item results, with download of the results file. |
| NFR-JOB-6 | Jobs touching the same target set are serialised: a second job on the same fare class or tax gets `409`, or is queued behind the first. |
| NFR-JOB-7 | Jobs produce `DRAFT` changes or publish according to a `publishOnComplete` parameter. Either way there is a single `pricing.published` event at the end, not one per item. |

### 4.7 Performance

The SRS states **no performance targets** (Gap G16). Recommended targets:

| ID | Target |
|---|---|
| PERF-1 | Read/quote API p95 ≤ 300 ms and p99 ≤ 800 ms for one itinerary with ≤ 9 pax and ≤ 20 ancillary items. Tour-code validate p95 ≤ 200 ms. |
| PERF-2 | Admin list/search p95 ≤ 1 s for 10k rows (server-side paging; page sizes 10/25/50/100). |
| PERF-3 | Publish propagation to all channels ≤ 60 s (NFR-PUB-3). |
| PERF-4 | Bulk job throughput ≥ 1,000 fare rows/min, with progress visible within 5 s of start. |
| PERF-5 | Availability 99.9 % for the Read API. The admin UI can be lower (99.5 %). |

### 4.8 Other NFRs present in pp.192–196

| ID | Requirement |
|---|---|
| NFR-ATPCO | (§3.7) ATPCO and GDS output conforms to ATPCO category-based fare filing, including ATPCO reference numbers from Penalty Setup. This is out of scope for this file except that ancillary EMD subcodes and RFICs should use IATA values so they can later be filed as ATPCO Optional Services (S5/S7) (rec). |
| Browsers | (§4, p.194) Not yet specified. The prototype assumes Chrome is recommended and Firefox, Edge and Safari are supported. Confirm this as a requirement. |
| External interfaces | (§5, p.194) IBE/Web (fares, web classes, ancillaries); GDS (fares, rules, ATPCO filings); BO, Extranet and Agency (scoped by Distribution Channel on Rules, Time Limits, Other Services, Tour Code); DCS (fares plus ancillary/service data for check-in); ATPCO. |
| Constraint | (§4, p.193) The Sales/IBE flow must not be modified unless explicitly requested. Downstream channels are consumers only. |

---

## 5. Pricing UI menu tree (from the prototypes' sidebar)

The header module bar is: **Inventory | Pricing (active) | Sales | DCS | FFP | Reports | Administration**, plus bell and account icons. The sidebar title is "PRICING MODULE" (collapsible).

```
PRICING MODULE
├── Classes Management
│   ├── List of Rules                       → ListOfRules.html
│   ├── Create Rules                        → RulesManagement.html*  (file is CreateRules.html)
│   ├── List of Fare Class                  → FareClassList.html / ListOfFareClass.html (both exist)
│   ├── Create New Fare Class               → CreateNewFareClass.html
│   ├── Time Limit Management               → TimeLimitManagement.html
│   └── Web Classes                         → WebClasses.html
├── Fares Management
│   ├── Fares Setup  (label varies: "Fare Class List"/"Fare Setup")  → FaresSetup.html
│   ├── View Fares                          → ViewFares.html
│   ├── Export Fares                        → FaresExport.html*  (file is ExportFares.html)
│   ├── Fares Global Modification           → FaresGlobalModification.html
│   ├── Fares Check                         → FaresCheck.html*   (no file)
│   └── [Fares Duplication]                 → FaresDuplication.html* (only in 3 prototypes; no file, no SRS use case)
├── Taxes & Penalties
│   ├── Taxes Setup                         → TaxesSetup.html  (+ CreateNewTax.html, EditTaxSetup.html)
│   ├── Taxes Global Modification           → TaxesGlobalModification.html
│   ├── Exemption of Taxes on Fareclass     → ExemptionOfTaxesOnFarebasis.html
│   ├── Taxes Simulation                    → TaxesSimulation.html
│   ├── Penalty Setup                       → PenaltySetup.html
│   ├── Penalty Waiver Setup                → PenaltyWaiverSetup.html
│   └── Copy Penalty from Fare Class        → CopyPenaltyFromFareClass.html* (file is PenaltyCopy.html)
└── Other Settings
    ├── Exchange Rate                       → ExchangeRate.html
    ├── Currency Conversion Restrictions    → CurrencyConversionRestrictions.html
    ├── Passenger Types                     → PassengerTypes.html
    ├── Generate ATPCO                      → GenerateATPCO.html
    ├── ATPCO Export                        → ATPCOExport.html
    ├── Other Services                      → OtherServices.html* (file is OthersServices.html)
    ├── Ancillaries                         → Ancillaries.html
    │     ├── (page) Ancillary Pricing Setup → AncillarySetup.html (sidebar label in that file only)
    │     └── (page) View Ancillary          → CreateNewAncillary.html; Edit → EditAncillary.html* (no file)
    └── Tour Code                           → TourCode.html
          └── (page) Tour Code Creation/Edit → TourCodeCreate.html[?edit=true]
```
`*` marks a broken link in the prototypes.

**Recommended production routes**
- `/pricing/classes/{rules, rules/new, fare-classes, fare-classes/new, time-limits, web-classes}`
- `/pricing/fares/{setup, view, export, global-modification, check, duplication}`
- `/pricing/taxes-penalties/{taxes, taxes/global-modification, tax-exemptions, tax-simulation, penalties, penalty-waivers, penalty-copy}`
- `/pricing/settings/{exchange-rates, currency-restrictions, passenger-types, atpco/generate, atpco/export, other-services, ancillaries, ancillaries/:id, ancillaries/:id/pricing, tour-codes, tour-codes/new, tour-codes/:id}`
- `/pricing/jobs`: the Background Jobs queue, needed by §3.6 but absent from the sidebar (Gap G17).

The grouping discrepancy is resolved in favour of the prototypes: the SRS §1.4 lists a fifth group, "Other Services (Ancillaries, Tour Code)", while use-case triggers say "Pricing → Other Settings → Ancillaries/Tour Code". The prototypes put Other Services, Ancillaries and Tour Code under **Other Settings**, in **four groups**.

---

## 6. Roles and authentication

**What the SRS says**
- §1.3 (p.13) and §4 (p.193): **one actor, Pricing Admin**, with full access to every function. There is no maker-checker, approval workflow or sub-roles.
- Downstream channels (IBE, Agents/GDS/BO/Extranet, DCS, ATPCO) are **read-only consumers**.

**What the Login prototype implies** (`Login.html`)
- Username and password form; "Sign in" button; error "Please fill in both fields" / "Incorrect username or password".
- Hard-coded demo credentials: `admin/admin123`, `user/pass`, `agent/agent2025`, `pricing/rules`.
- It sets `sessionStorage.pss_authenticated=true` and `pss_user` (cleared when the tab closes) and redirects to `ListOfRules.html`, the de-facto landing page.
- **No other page checks the flag**: there is no route guard, no roles, no logout, no password policy, MFA, lockout or SSO.
- The usernames hint at roles (admin, pricing, agent), but the prototype does not differentiate them.
- The header shows module tabs for Inventory, Sales, DCS, FFP, Reports and Administration, which implies **one PSS-wide identity across modules**.

**Recommendation (rec)**
- **Authentication:**
  - Shared PSS identity provider (OIDC/JWT) used by Inventory, Sales and Pricing.
  - Server-side sessions or short-lived access tokens: 15 min, with refresh tokens and a 30-min idle timeout.
  - Every route is guarded.
  - Lockout after 5 failed attempts.
  - Passwords hashed with argon2/bcrypt.
  - Remove the demo credentials.
- **Authorization:**
  - Ship with role `PRICING_ADMIN` (all Pricing functions), as the SRS mandates.
  - Model permissions per screen and action (`pricing.<area>.<view|edit|publish|delete|export|job>`) so that sub-roles can be added later without code changes:
    - `PRICING_VIEWER`: read-only, e.g. Revenue Management.
    - `PRICING_PUBLISHER`, for an optional maker-checker setup.
  - Feature flag `PRICING_MAKER_CHECKER=false` (the SRS has none).
- **Machine clients:**
  - Sales, IBE, DCS and GDS adapters use service credentials (client-credentials grant) with read scopes `pricing.read` and `pricing.quote`.
  - `pricing.tourcode.usage` is the only write scope (usage events).
- **Sales role mapping:** Sales has ADMIN, SALES, AGENCY and CORPORATE (`src/utils/auth.js`). Tour Code entry is hidden for AGENCY unless an IT/AT fare is in use (Sales SRS). Pricing does not enforce this; it validates agency authorization on the code itself.
- The audit user (`updated_by`, `activity_log.user`) is taken from the token subject (NFR-AUD-4).

---

## 7. Gaps and ambiguities, with recommended interpretation

| # | Gap / ambiguity | Recommended interpretation |
|---|---|---|
| G1 | Other Services has both **Type** (single: FO/BO/Extranet, FO, BO, Extranet) and **Channel** (multi: FO, BO, Extranet). They are redundant. | Treat `channels` as authoritative and derive `type`. Keep Type only as a filter. |
| G2 | Other Services `PERCENTAGE` unit: a percentage of what? | % of the related ticket's base fare (Penalty, Commission, Discount). Store `percentage_base` = `BASE_FARE` (default) or `TOTAL_FARE`. |
| G3 | Other Services has no currency field. | Add `currency` (required for FIXED; default BDT). |
| G4 | Other Services are "EMD-based" but have no RFIC, EMD subcode or EMD type, while Ancillaries do. | Add `rfic`, `emd_subcode` and `emd_type` (optional, needed for EMD issuance). Long term, consider a shared `emd_service` base for both. |
| G5 | SSR examples (BAGT, SEAT, STCR, WCHS; prototype BAGGAGE) are not IATA 4-letter codes present in Inventory's SSR catalogue. The prototype even uses the 7-letter "BAGGAGE". | Validate against Inventory `ssr_codes` and warn (not block) on unknown codes. Ask Inventory to add STCR and WCHS (both are real IATA codes). Replace BAGT/SEAT with XBAG/ASVC/RQST. |
| G6 | "Unit of service" (View page) vs "Pricing Unit" (Setup) vs "Service unit" (Other Services option). | Use one enum, `pricing_unit`, on the price set. Treat Other Services' `SERVICE_UNIT` as "amount entered at issuance". |
| G7 | Channel vocabularies differ by screen: Other Services FO/BO/Extranet; Ancillary list BO, BO/QDCS, GDS, Web, Mobile, All (+Web/Mobile); Setup Web B2C, Mobile App, GDS, Airport Counter, Call Center, Travel Agent B2B; Tour Code All, GDS, Web, Mobile, Agency; §5 adds Airport Counter. | Use one canonical `channel` reference table (WEB, MOBILE, BO, EXTRANET, AGENCY, GDS, AIRPORT_COUNTER, CALL_CENTER, QDCS/DCS) with display aliases (FO = WEB+MOBILE). Every screen stores canonical codes. |
| G8 | Ancillary "Validity & Seasons": is validity on sale date or travel date? | The price-set `valid_from/to` uses the **sale date**; seasons use the **travel (flight) date**. Make this explicit in the UI labels. |
| G9 | Tour code list column "Discount (%)" assumes percentage, but FIXED mode exists, with no currency. | Add `discount_currency`; render "BDT 500" for FIXED. |
| G10 | Tour code Distribution Channel is listed and filtered but missing from the creation form; the prototype hard-codes "All". | Add a required multi-select to S1, defaulting to All. |
| G11 | Ancillary Designation and Description per language vs Inventory's single-language name and description. | Inventory keeps the canonical (en) text. Pricing stores translations keyed by `inventory_ancillary_id`. |
| G12 | Currency lists differ between Inventory (BDT, USD, AED, SAR, KWD, QAR, THB, MYR, INR, PKR, GBP, TRY) and Pricing proto (adds EUR, OMR). | Use a single currency reference owned by Pricing Exchange Rate (§2.19). Inventory validates against it. |
| G13 | Seat pricing exists in Inventory (per seat map, draft/publish), and Pricing also lists Seat ancillaries. | Phase 1: Inventory seat-map pricing wins for seat-specific prices; a Pricing seat price set is the fallback per product. Decide in phase 2 whether to migrate. |
| G14 | §4 says Sales/IBE flow must not be modified, but channels must show Pricing's prices (§1.3, §3.1). | Change only Sales' backend integration (`ancillary_catalog`, tour-code validation, PNR fare breakdown), behind feature flags. Get explicit sign-off. |
| G15 | Sales treats Tour Code as private-fare (IT/AT) validation; Pricing treats it as a promo discount. Sales also has a separate "Promo" field. | One concept: the Sales "Promo" input and the "Tour Code" field both call Pricing `tour-codes/validate`. IT/AT private-fare tour codes (ticket box only, no discount) can be modelled as discount mode `NONE`. Add that enum value only if the business confirms. |
| G16 | No performance targets are stated. | Adopt PERF-1…5 (§4.7) pending stakeholder confirmation. |
| G17 | §3.6 refers to a "Background Jobs queue", but there is no menu entry or prototype for it. | Add `Other Settings → Background Jobs` (or a header icon) with list and detail views. |
| G18 | The language lists conflict. §3.5 says Bengali is supported "across all three" screens, but the Other Services filter lists English, French, Spanish, Arabic (no Bengali). | Support en, bn, ar, fr and es on all translatable entities. |
| G19 | Inline editing: the SRS says Base Fare and Taxes are editable inline (p.183); the prototype edits Position only. | Allow Position, base ADT price and taxes. Each save creates a new published price-set version (with confirmation) and field-level history. |
| G20 | No ancillary create or edit form exists (`CreateNewAncillary.html` is a View page; `EditAncillary.html` and `ViewAncillary.html` are missing). | Products are created in Inventory. Pricing provides "Edit Commercial Profile" (the View page fields made editable) and the Pricing Setup. |
| G21 | Ancillary min/max price semantics are undefined. | Min and max are guard rails: any derived price for that pax type outside [min, max] blocks publish. |
| G22 | Season rows show both prices and a modifier. | For SURCHARGE and DISCOUNT the modifier is the input (a percentage) and prices are derived. Prices are input only for FIXED. The prototype's Eid child price of 28 is inconsistent with +60 % of 15 (which is 24); this confirms the prices are display values. |
| G23 | Tour code delete exists in the prototype but not in the SRS. Delete is also absent for Other Services. | Allow delete only for never-used records; otherwise deactivate. `STANDARD` Other Services are never deleted. |
| G24 | Tour code "Time Range (GMT)": a daily window or the endpoints of the range? | A daily window, applied each day within the booking dates. If `time_to < time_from`, the window crosses midnight. |
| G25 | Usage counting moment is unspecified (booking vs ticketing). | Count at **ticket issuance**, released on void or full refund. `APPLIED` is logged at booking for history only. |
| G26 | Multiple tour codes per PNR, and stacking with agent or other discounts (§7.3.4 steps 23–25). | One tour code per PNR. The tour code is applied first, then agent discount on the discounted fare (unless the fare rule forbids combination). Other discounts are not stacked unless configured. |
| G27 | Other Services have no date fields, yet §3.4 asks for date-scoped activation "on every pricing record" (per this brief). | Add `effective_from/to` to Other Services and Ancillary profiles via the common columns (§0). |
| G28 | Passenger-type vocabularies differ: Inventory (ADT, CHD, INF, HAJ, MLD), Ancillary Setup (Adult, Child, Infant, Staff), Tour Code (ADT, CHD, INF, SRC, STU, MIL, GRP). | The Pricing Passenger Types master (§2.21) is the single source. Inventory and Sales map to it. |
| G29 | Menu path: the SRS §1.4 has a fifth group "Other Services", the use cases say "Other Settings", and the prototypes use four groups. | Follow the prototypes (§5). |
| G30 | Login has no role differentiation, no route guards or logout, and lands on List of Rules. | Follow §6: SSO/JWT, all routes guarded, landing page configurable (default: List of Rules). |
