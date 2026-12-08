# 04 — Taxes & Penalties (SRS 2.12–2.18, applied per 7.4–7.6)

Implementation-ready specification for the Pricing module's **Taxes & Penalties** menu and the tax, penalty, reissue and refund engines that Sales calls.

**Sources and reference conventions**
- `SRS p.N`: PDF page index in `pricing_srs.txt` (`===== PAGE N =====`), not the printed page number. Sections 2.12–2.18 are on pp.104–146. Sections 7.4–7.6 are on pp.206–216. Glossary is on pp.195, 200–203. NFRs are on pp.192–193.
- `Proto <file>`: the HTML mockups in `pricing_design_correct\`. When the prototype and the SRS disagree, the conflict is listed in §5 with a recommendation.
- `INV`: the Inventory backend (`PSS Inventory Module/backend/app`).
- `SALES`: `pss_sales/src`.
- **Normative words.** "Must" means the SRS or the prototype requires it. "Recommended" marks an interpretation that fills a gap. Every one of these is also listed in §5.

Menu path for every screen: **Pricing → Taxes & Penalties → …** (SRS p.105, 114, 118, 122, 126, 135, 141). Single role: **Pricing Admin**. There is no maker-checker workflow (SRS p.193, Assumptions). AF-5 on p.106 still needs a permission check: a user without the permission sees create, edit and delete disabled.

---

## 1. Entities

Common columns on every persisted entity (NFR 3.2, SRS p.192): `id` (PK), `createdAt`, `createdBy`, `updatedAt`, `updatedBy`. Every create, update or delete writes an audit entry. Recommended: reuse INV's `ActivityLog` shape `{entityType, entityId, entityLabel, action: create|update|status|delete, details, user, timestamp}`.

Shared enums (reference data, not hard-coded; see §5 G-20 for the list conflicts):

| Enum | Values | Source |
|---|---|---|
| `PaxType` | `ADT`, `CHD`, `INF` (infant with seat), `INS` (infant without seat). Extensible from the Passenger Types module (2.21) with codes such as `CHI` (child below 5), `HAJ` (Hajj), staff, `OTS`. | SRS p.129; Proto PenaltySetup, PenaltyWaiverSetup, CreateNewTax |
| `JourneyType` | `ONE_WAY`, `ROUND_TRIP`, `MULTI_CITY` (empty means any) | SRS p.112; Proto CreateNewTax `journey_type` |
| `FlightTypeScope` | `ALL` (default), `DIRECT_ONLY`, `CONNECTING_ONLY` | SRS p.112; Proto radio `flight_types`, default `all_flights` |
| `TaxMode` | `VALUE` (fixed), `PERCENTAGE` (of fare). The prototype also has `FORMULA`, which is deferred (G-3). | SRS p.112; Proto sector row |
| `Market` | `DOMESTIC`, `INTERNATIONAL`. Derived from INV `CityPair.market` ("Domestic" / "International"). | INV `models/master.py` |
| `PenaltyKind` | `REISSUE`, `REFUND`, `VOID` | SRS p.126 |
| `PenaltyUnit` | `AMOUNT`, `PERCENTAGE` (of base fare) | SRS p.129; Proto `unitOptions` |
| `TimeUnit` | `DAYS`, `HOURS`, `MINUTES`, `NO_SHOW` | Proto `timeOptions` ("Days","Hours","Minutes","No SHOW") |
| `TimingCondition` (reissue and refund) | `BEFORE_FLIGHT`, `AFTER_FLIGHT`, `SAME_DAY_BY_2359` | Proto `standardConditions` |
| `VoidCondition` | `GT_24H_BEFORE`, `GT_12H_BEFORE`, `GT_6H_BEFORE`, `GT_3H_BEFORE`, `LT_3H_BEFORE`, `NO_SHOW` | Proto `voidConditions` |
| `LegScope` | `FIRST_LEG`, `RETURN_LEG`, `BOTH_LEGS` | SRS p.129 "Flight Condition"; see G-11 |
| `FirstChangeFree` | `NA` (default), `FIRST_LEG`, `RETURN_LEG`, `BOTH_LEGS` | SRS p.127, 129; Proto radio `firstChangeFree`, default `NA` |
| `FfpLevel` | `SILVER`, `GOLD`, `PLATINUM`, `DIAMOND`, `NONE`. Empty means any. | SRS p.139; Proto `ffp_level` |
| `JobStatus` | `PENDING`, `PROCESSING`, `SUCCEEDED`, `FAILED` | SRS p.146 |
| `Currency` | ISO 4217, from the Exchange Rate module (2.19). BDT is the base currency (SRS p.147). | — |

### 1.1 Tax (header): `tax`

SRS p.105–113 (UC-TXM-01). Proto CreateNewTax, EditTaxSetup, TaxesSetup.

| Field | Type | Req | Enum / default | Validation / rule | Ref |
|---|---|---|---|---|---|
| `id` | UUID | sys | — | PK. Tax code is not unique by itself (G-1). | — |
| `taxCode` | string | **Yes** | placeholder "e.g. BD, E5" | Trimmed and uppercased. Recommended pattern `^[A-Z0-9]{2}$` (IATA tax code). Read-only on Edit. | SRS p.111; Proto `tax_code` (Edit: `readonly`) |
| `taxName` | string(100) | **Yes** | placeholder "Enter tax name" | Not blank. | SRS p.111 |
| `includeInRevenue` | bool | No | `false` | Reporting only: the tax counts in revenue reports. | SRS p.111 |
| `refundable` | bool | No | `false` | Refunded on cancellation or refund of an unused coupon (§2.6). | SRS p.111 |
| `applicable` | bool | No | `false` on Create | The "Applicable Tax" flag means the tax is **active**. Inactive taxes are never applied. The list shows them in "Not applicable tax" style. Recommended default `true` (G-2). | SRS p.111; Proto legend |
| `taxForAllLegs` | bool | No | `false` | Applies to every leg rather than only listed sectors. It has exactly one valuation row, with `departure = arrival = ALL`. Blocks leg-specific global modification (2.13). | SRS p.111, 115 |
| `includedInBaseFare` | bool | No | `false` | The tax is embedded in the displayed base fare. It is computed and reported but not added to the total (§2.1, step 7). | SRS p.112 |
| `journeyType` | JourneyType? | No | null ("Nothing selected") meaning any | — | SRS p.112 |
| `authority` | string(100) | No | placeholder "e.g. Civil Aviation" | Free text. | SRS p.112 |
| `flightTypes` | FlightTypeScope | No | `ALL` | Radio. Only one value. | SRS p.112; Proto |
| `international` | bool | No | `false` | Applies to legs where the market is International. | SRS p.112 |
| `domestic` | bool | No | `false` | Applies to Domestic legs. At least one of `international` or `domestic` must be true when `applicable` is true (recommended). | SRS p.112 |
| `definition` | text(2000) | No | placeholder "Enter tax description or legal basis..." | — | SRS p.112 |
| `sectors[]` | TaxSector[] | **Yes** (≥1) | — | See §1.2. | SRS p.112 |
| `exemptions` | TaxExemptionSet | No | all empty | See §1.3. | SRS p.112–113 |
| `exemptibleByFareClass` | bool | No | `true` | Recommended. Lets the fare-class exemption (2.14) apply to this tax. Set it to `false` for carrier-imposed codes such as YQ or YR (G-6). | SRS p.118 |
| `deleted` | bool | sys | `false` | Soft delete. Feeds "View Deleted Taxes History" for each city pair. | Proto TaxesSetup |

### 1.2 Tax sector valuation: `tax_sector` (child of Tax)

"City-Pair Sectors & Tax Valuation" table. One row per (departure, arrival, effective date). Admins add rows with **Add Sector** and remove them with the delete icon.

| Field | Type | Req | Enum / default | Validation / rule | Ref |
|---|---|---|---|---|---|
| `departure` | IATA(3) or `ALL` | **Yes** | "Select" | An active INV airport. `ALL` is allowed only when `taxForAllLegs` is true, or for origin-based taxes (G-4). | SRS p.112 |
| `arrival` | IATA(3) or `ALL` | **Yes** | "Select" | As above. Must differ from `departure` unless one of them is `ALL`. | SRS p.112 |
| `mode` | TaxMode | **Yes** | `VALUE` (first option) | `FORMULA` is rejected until defined (G-3). | SRS p.112; Proto options Value / Percentage / Formula |
| `amount` | decimal(12,2) | **Yes** | placeholder "0.00" | ≥ 0, 2 dp (`step=0.01`). When `mode=PERCENTAGE`, the range is 0–100 (recommended). | SRS p.112 "Numeric (2 dp)" |
| `currency` | Currency | **Yes** when mode is VALUE | first option `BDT` | Ignored for PERCENTAGE: the result takes the fare's currency. Proto options: BDT, USD, EUR, GBP, THB. | SRS p.112 |
| `effectiveDate` | date | **Yes** | — | The row applies from this date (§2.1 date rule). It has no end date: a newer row for the same (tax, departure, arrival) supersedes it. History derives Valid From / To from these rows. | SRS p.112, 105 |

Form hint: "Each sector requires departure, arrival, and amount." The prototype silently drops incomplete rows. The build must reject them instead (§3.1).

### 1.3 Tax exemption settings (embedded in Tax)

Every list is a set of IDs. A non-empty set means "the tax is **not** applied when the transaction's value is in the set". Each "All / None" radio is a select-all or clear-all shortcut and is not stored (G-5).

| Field | Type | Req | Options in proto (source of truth: reference data) | Matched against | Ref |
|---|---|---|---|---|---|
| `exemptPaxTypes[]` | PaxType[] | No | Adult(s), Airline Staff(s), Child(ren), Child(ren) Below 5 years, HAJJ Passenger, Infant(s) | passenger PTC | SRS p.112 |
| `exemptFareBases[]` | fareBasisCode[] | No | e.g. "B - Economy Flex \| CCUCGP SITI OW" (with a Clear button) | the fare basis of the coupon | SRS p.112 |
| `exemptAircraftTypes[]` | aircraftModelCode[] | No | A380-800, B737-800, B737-800 winglets, A300-600F, ATR 72-600, Cessna 172/207 | INV `AircraftType.code` of the operating aircraft | SRS p.112 |
| `exemptChannels[]` | Channel[] | No | Back Office, Front Office, Extranet, GSA | the booking channel | SRS p.113 |
| `exemptPointsOfSale[]` | posId[] | No | GSA Longway Aviation (China), Abacus 1B, AMADEUS 1A, BO-1 Central Reservation, BO-2 Revenue Accounting, BO-3 Revenue Management | the selling office or POS | SRS p.113 |
| `exemptCabins[]` | cabinCode[] | No | Economy, Business, First class, Premium Economy, Premium. The proto lists "First class" twice. | INV `AircraftCabin.code` of the coupon | SRS p.113 |
| `exemptOriginAirports[]` | IATA[] | No | Abu Dhabi, Adelaide, … (with a Clear button) | the departure airport of the **journey** (G-7) | SRS p.113 |

### 1.4 Tax history: `tax_history` (append-only)

SRS p.105: "Valid From/To, Modified By, Modification Date, Tax Code, Airport pair, Amount, Currency, Effective Date".

| Field | Type | Notes |
|---|---|---|
| `taxId`, `taxCode` | — | — |
| `departure`, `arrival` | IATA / ALL | — |
| `amount`, `mode`, `currency`, `effectiveDate` | — | Snapshot of the sector row. |
| `validFrom`, `validTo` | date | `validTo` is set when the row is superseded or deleted. |
| `action` | `CREATE`, `UPDATE`, `DELETE`, `GLOBAL_MOD`, `DUPLICATE` | — |
| `modifiedBy`, `modificationDate` | — | — |
| `jobId` | FK? | Set when the change came from a global modification job. |

### 1.5 Tax global modification job: `tax_global_mod_job`

SRS p.114–117 (UC-TXM-02). Proto TaxesGlobalModification. Runs as a background job (NFR 3.6, SRS p.193).

| Field | Type | Req | Enum / default | Validation / rule | Ref |
|---|---|---|---|---|---|
| `taxCode` | string | **Yes** | placeholder "Enter tax code (e.g. BD, E5)" | Must exist, otherwise "Tax code not found" (AF-1). | SRS p.115–116 |
| `applicableOnAllLegs` | bool | display / toggle | `true` (proto `checked`) | When true, the leg fields are hidden or disabled and the change hits every sector of the code. When the tax itself has `taxForAllLegs`, leg fields are forced off (AF-2). | SRS p.116; Proto |
| `departure` | IATA? | Conditional | "Select Departure Airport" | Required when `applicableOnAllLegs=false`. | SRS p.116 |
| `arrival` | IATA? | Conditional | "Select Arrival Airport" | Same as `departure`. | SRS p.116 |
| `valuationType` | `VALUE` \| `PERCENTAGE` | **Yes** | `VALUE` ("Tax amount in value") | Radio. | SRS p.116 |
| `oldAmount`, `newAmount` | decimal(12,2) | Conditional (VALUE) | placeholder "0.00" | Both required and numeric. | SRS p.116 |
| `oldCurrency`, `newCurrency` | Currency | Conditional (VALUE) | `BDT`. Options: BDT, USD, EUR, THB, AED. | The proto has separate old and new currencies. A currency change is allowed (G-8). | SRS p.116 |
| `oldPercentage`, `newPercentage` | decimal(5,2) | Conditional (PERCENTAGE) | placeholder "0.00" | Both required, numeric, 0–100. | SRS p.117 |
| `status` | JobStatus | sys | `PENDING` | — | NFR 3.6 |
| `affected[]` | {taxId, sectorId, before, after} | sys | — | Filled by Preview and by the run. | SRS p.115 step 10 |
| `updatedCount` | int | sys | — | "System confirms the count of updated records". | SRS p.115 step 13 |

### 1.6 Fare-class tax exemption: `fare_class_tax_exemption`

SRS p.118–121 (UC-TXM-03). Proto ExemptionOfTaxesOnFarebasis ("IATA Tax Exemption — Select fare classes to be exempted from taxes").

| Field | Type | Req | Default | Rule | Ref |
|---|---|---|---|---|---|
| `fareClassCode` | string(8) | **Yes** | — | FK to Fare Class (Classes Management). Labels look like "B - Economy Flex \| BDMV OW", which is the fare basis (G-9). Unique. | SRS p.120 |
| `exempt` | bool | **Yes** | `false` | When checked, IATA taxes are not applied to coupons priced on this fare class. This overrides the sector-level tax configuration. | SRS p.118–120 |

Page actions: **Select All**, **Deselect All**, and **Save**, which persists the whole list in one transaction. Saving with no changes is idempotent and still confirms (AF-2). With no fare classes the page shows an empty list (AF-1).

### 1.7 Tax simulation request (not persisted)

SRS p.122–125 (UC-TXM-04). Proto TaxesSimulation.

| Field | Type | Req | Options / default | Ref |
|---|---|---|---|---|
| `departure` | IATA | **Yes** | "-- Select --"; DAC, CGP, ZYL, JSR | SRS p.124 |
| `arrival` | IATA | **Yes** | SIN, BKK, KUL, DXB, AUH | SRS p.124 |
| `issuingCountry` | ISO-2 | **Yes** | BD, SG, TH, MY | SRS p.124 |
| `paxType` | PaxType | **Yes** | ADT, CHD, INF | SRS p.124 |
| `fareBasis` | fareBasisCode | **Yes** | B, Y, W, C, F, K, L, M, V (proto) | SRS p.124 |
| `tripDate` | date | **Yes** | today | SRS p.124 |
| `currency` | Currency | **Yes** | USD, BDT, SGD, THB, MYR, AED | SRS p.125 |
| `channel` | Channel? | No | Web, GDS, Mobile, Travel Agent, Airport Counter | SRS p.125 |
| `pointOfSale` | ISO-2? | No | BD, SG, TH, MY, AE | SRS p.125 |
| `applyInternational` | bool | No | `true` | SRS p.125 |
| `applyDomestic` | bool | No | `false` | SRS p.125 |

Response: `ow: {lines:[{code, name, rate, amount}], total}`, `rt: {lines, total}`, `grandTotal`, all in `currency`. `rate` shows a percentage for PERCENTAGE taxes and "--" for VALUE taxes.

### 1.8 Penalty rule set: `penalty_rule_set`

SRS p.126–133 (UC-PEN-01). Proto PenaltySetup ("Penalties Setup — Configure penalty rules for Re-Issue, Refund, and Void transactions").

| Field | Type | Req | Default (proto) | Validation / rule | Ref |
|---|---|---|---|---|---|
| `atpcoReference` | string(20) | No | — | Optional ATPCO category reference. The proto button only opens faremanager.atpco.net (G-12). | SRS p.129, NFR 3.7 |
| `origin` | IATA | **Yes** | DAC | An active airport. This is the journey origin (§2.4.1). Proto options: DAC, CGP, ZYL, CXB, JSR, RJH, SPD, BZL. | SRS p.129 |
| `destination` | IATA | **Yes** | CGP | ≠ origin. This is the journey destination or turnaround point. | SRS p.129 |
| `fareClasses[]` | fareClassCode[] | **Yes** (≥1) | [Y, B] | Multi-select with search ("Search and select multiple fare classes"). | SRS p.129 |
| `paxTypes[]` | PaxType[] | **Yes** (≥1) | [ADT, CHD] | Options: ADT, CHD, INF (with seat), INS (without seat). Hint: "Select passenger types (CHD and INF with seat get discounts)". | SRS p.129, NFR 3.3 |
| `effectiveDate` | date | **Yes** | — | Not active before this date (NFR 3.4). | SRS p.129 |
| `expirationDate` | date? | No | — (empty means no expiry) | ≥ `effectiveDate`. Stops applying automatically after this date. | SRS p.129 |
| `reissue` | PenaltySection | — | see below | Requires `name` and `currency`. | SRS p.130–131 |
| `refund` | PenaltySection | — | — | Requires `currency`. | SRS p.132 |
| `void` | PenaltySection | — | — | Requires `currency`. | SRS p.132–133 |
| `status` | `ACTIVE` \| `INACTIVE` | sys | ACTIVE | Recommended, for soft disable. | — |

Fixed rule shown as a page note: **"Infant without seat (INS): No penalty charge applies regardless of settings."** (SRS p.127, step 5). The engine forces the penalty to 0 for INS.

**PenaltySection**

| Field | Type | Req | Default | Rule | Ref |
|---|---|---|---|---|---|
| `name` | string(60) | **Yes** for REISSUE only | "BDT_DOM_Penalty-1" | Reference name. Error: "Please enter a name for Re-Issue penalty". | SRS p.130–131 |
| `currency` | Currency | **Yes** | BDT. Options: BDT, USD, INR, EUR, GBP, AED, SAR. | All amounts in the section use this currency. | SRS p.129, 132, 133 |
| `firstChangeFree` | FirstChangeFree | No (REISSUE only) | `NA` | §2.4.4 | SRS p.127, 129 |
| `rows[]` | PenaltyRow[] | ≥1 (the UI keeps at least one) | one empty row | "Cannot delete the last row." | Proto |

**PenaltyRow**

| Field | Type | Req | Default on Add Row | Validation / rule | Ref |
|---|---|---|---|---|---|
| `whenValue` | int (signed) | **Yes** (unless `timeUnit=NO_SHOW`) | "" | Hours or units before departure when positive, after departure when negative. The proto lets the user type "> 3", "0" or "-1". Store a signed integer; ">" is implied (§2.4.2, G-10). | SRS p.129 "When"; Proto placeholder "e.g. > 3, 0, -1" |
| `timeUnit` | TimeUnit | **Yes** (proto modal `*`) | `HOURS` | `NO_SHOW` marks a no-show row. | SRS p.129 "Time"; Proto |
| `timing` | TimingCondition (REISSUE, REFUND) or VoidCondition (VOID) | **Yes** (proto) | `BEFORE_FLIGHT`, or `GT_24H_BEFORE` for void | Must agree with the sign of `whenValue`: BEFORE ⇒ ≥0, AFTER ⇒ <0. | Proto "Flight Condition" column |
| `legScope` | LegScope | No | `BOTH_LEGS` | The SRS calls this "Flight Condition" (First / Return / Both Leg). Kept as a separate field (G-11). | SRS p.129 |
| `unit` | PenaltyUnit | **Yes** | `AMOUNT` | PERCENTAGE means a percentage of base fare. | SRS p.129 |
| `amountAdt` | decimal | No (proto modal `*`) | "" | ≥ 0. The proto uses an integer step of 1. PERCENTAGE ⇒ ≤ 100. | SRS p.129 |
| `amountChd` | decimal | No | auto-set to round(ADT × 0.75) when CHD is selected, editable | ≥ 0. | Proto `applyDiscounts` |
| `amountInf` | decimal | No | auto-set to round(ADT × 0.5) when INF is selected, otherwise 0 | ≥ 0. Applies to INF with seat. INS is always 0. | SRS p.129; Proto |
| `sequence` | int | sys | — | Display order. Evaluation does not depend on order (§2.4.2). | — |

Proto seed rows (reissue, BDT): >3 Days 1500/1125/0 · >24 Hours 2000/1500/0 · >6 Hours 2500/1875/0 · 0 Minutes Before Flight 25%/19%/0 · −1 Minutes After Flight 50%/38%/0. Refund rows are the same with 1800, 2200 and 2500. Void row: ">24 Hours Before Departure", Amount 0/0/0.

### 1.9 Penalty waiver rule: `penalty_waiver_rule`

SRS p.135–140 (UC-PEN-02). Proto PenaltyWaiverSetup. One row per (fareBasis × leg × paxType) combination. Saving from multi-selects creates the cartesian product and skips combinations that already exist (proto).

| Field | Type | Req | Default | Validation / rule | Ref |
|---|---|---|---|---|---|
| `fareBasis` | fareBasisCode | **Yes** | — | Chosen from the "Fare Basis" multi-select, which has a search box and Clear. | SRS p.138 |
| `leg` | {origin, destination} | **Yes** | — | An O&D pair (glossary "Leg", p.195). From the "Legs" multi-select. | SRS p.138 |
| `paxType` | PaxType | **Yes** | — | From the "Passenger Types" multi-select. | SRS p.138 |
| `transactionFrom`, `transactionTo` | date? | No | — | The date of the modification or refund transaction. | SRS p.139 |
| `transactionInclusive` | bool | No | `true` | When true, the boundary dates are included. When false, the range is exclusive. | SRS p.139 |
| `travelFrom`, `travelTo` | date? | No | — | Departure date of the original flight coupon. | SRS p.139 |
| `travelInclusive` | bool | No | `true` | Proto only. | Proto `travel_include` |
| `bookingFrom`, `bookingTo` | date? | No | — | PNR creation date. | SRS p.139 |
| `bookingInclusive` | bool | No | `true` | Proto only. | Proto `booking_include` |
| `flightPeriodFrom`, `flightPeriodTo` | date? | No | — | "Waiver applies only to flights within this period" (G-14). | SRS p.139 |
| `bookingPeriodFrom`, `bookingPeriodTo` | date? | No | — | "Additional booking period filter" (G-14). | SRS p.139 |
| `eligibleFlightNumbers` | string(500) | No | placeholder "e.g., 100-110, 200A, 1100, 6000-6999" | Parsed into tokens: `\d+-\d+` is a numeric range (from ≤ to). `[0-9]{1,4}[A-Z]?` is an exact value. Otherwise: invalid. | SRS p.139 |
| `ffpLevel` | FfpLevel? | No | "Choose option" (null means any) | — | SRS p.139 |
| `waiveModification` | bool | **≥1 of the two** | `true` | — | SRS p.139–140 |
| `waiveRefund` | bool | **≥1 of the two** | `true` | AF-2: block save if neither is set. | SRS p.140 |
| `reason` | string(200) | No | — | Recommended addition for audit (G-15). | — |

All date pairs must satisfy from ≤ to when both are present (recommended).

### 1.10 Penalty copy job: `penalty_copy_job`

SRS p.141–146 (UC-PEN-03). Proto PenaltyCopy. Background job (NFR 3.6).

| Field | Type | Req | Default | Rule | Ref |
|---|---|---|---|---|---|
| `sourceFareBases[]` | fareBasisCode[] | **Yes** (≥1) | — | The SRS uses dual list panels. The proto uses a single dropdown (G-16). | SRS p.142, 145 |
| `targetFareBases[]` | fareBasisCode[] | **Yes** (≥1) | — | Must not intersect the sources. | SRS p.146; Proto error |
| `removeExisting` | bool | No | `false` | When true, the job deletes every existing penalty on the targets before copying. When false, it merges. | SRS p.146 |
| `status` | JobStatus | sys | PENDING | Pending, Processing, Succeeded, Failed. Retry is allowed when Failed. | SRS p.142, 146 |
| `description` | string | sys | "Copy penalty: {src} → {n} fare bases" | — | Proto |
| `createdAt`, `startedAt`, `finishedAt`, `durationText` | — | sys | — | Shown as Creation Date (GMT), Start Processing, End Processing, Duration "mm:ss". | Proto job detail |
| `log[]`, `errorMessage` | — | sys | — | Shown in the "Background Job Details" modal. | SRS p.142 |

Job list filters: `status` (All / Succeeded / Failed) and `creationDate`. Actions: Refresh and View Details. Empty state: "No Background Jobs Found / No penalty copy jobs have been created yet."

### 1.11 Ticket-side snapshot (written at issuance, owned by Sales and the Ticket store)

These fields are needed by §2.4–2.6. Tax lines are snapshotted onto each coupon so that a refund or reissue later uses what was **paid**, not current configuration.

| Field | Where | Notes |
|---|---|---|
| `coupon.taxes[]` | per passenger per segment | `{taxId, code, name, amount, currency, refundable, includedInBaseFare, includeInRevenue}` |
| `coupon.baseFare`, `coupon.surcharges{YQ,YR,Q}` | per passenger per segment | — |
| `ticket.penaltyRuleSetId` and version, plus a resolved `penaltySnapshot` | per passenger per fare component | Follows the existing SALES principle: "the fare rule captured on the ORIGINAL booking wins" (cartHelpers.js `getSegmentPenalty`). |
| `ticket.changeCount{FIRST_LEG, RETURN_LEG}` | per passenger | Used for First Change Free. |
| `ticket.issueDate`, `ticket.validityEnd` | — | Validity is 365 days by default (SRS p.202). |

---

## 2. Calculation logic

### 2.0 Shared helpers

```text
legMarket(leg)          = INV.CityPair(origin, dest).market            // "Domestic" | "International"
                          ?? (country(origin) == country(dest) ? DOMESTIC : INTERNATIONAL)
country(airport)        = INV.Airport.country_code
journeyType(itin)       = Pricing step 7 (SRS p.208): OW | RT | CT/OJ → MULTI_CITY
isConnecting(coupon)    = coupon is followed or preceded within the same journey by another
                          coupon with a Transfer (<24h, SRS p.203) at the joining point
isDirect(coupon)        = NOT isConnecting(coupon)  // a single flight coupon, even with stops (SRS p.203)
convert(amt, from, to, date) = Exchange Rate module (2.19), BSR / ROE in effect on `date`
round2(x)               = half-up to 2 dp. Final display rounding per currency
                          (BDT 0 dp in SALES CURRENCY_CONFIG)
```

### 2.1 Which taxes apply, and how much (per passenger, per coupon)

The pricing workflow computes taxes at step 28, after fare selection (step 26) and discounts (steps 22–25), and before the total at step 27 (SRS p.209). Implement taxes **before** the total even though the table lists them after it.

```text
function quoteTaxes(itin, pax, ctx):            // ctx = {channel, pos, issuingCountry, saleDate, ticketCurrency}
  out = []
  jt  = journeyType(itin)
  firstTravelDate = itin.coupons[0].departureDate
  for coupon in itin.coupons:                    // one coupon = one leg flown by this passenger
    if pax.type == INS and taxConfig.applyToINS == false: continue  // see G-17; default: INS is still taxed as INF
    fc = coupon.fareClass                        // fare basis
    if FareClassTaxExemption[fc].exempt == true:
        exemptByFareClass = true                 // 2.14 overrides the sector config
    for tax in Tax where applicable == true and deleted == false:
      if exemptByFareClass and tax.exemptibleByFareClass: continue
      // ---- applicability ----
      if tax.journeyType != null and tax.journeyType != jt:                    continue
      if tax.flightTypes == DIRECT_ONLY     and not isDirect(coupon):          continue
      if tax.flightTypes == CONNECTING_ONLY and not isConnecting(coupon):      continue
      m = legMarket(coupon)
      if not ((m == INTERNATIONAL and tax.international) or (m == DOMESTIC and tax.domestic)): continue
      row = selectSectorRow(tax, coupon.origin, coupon.destination, firstTravelDate)
      if row == null: continue
      // ---- exemptions (any hit ⇒ skip) ----
      if pax.type           in tax.exemptions.exemptPaxTypes:       continue
      if fc                 in tax.exemptions.exemptFareBases:      continue
      if coupon.aircraftType in tax.exemptions.exemptAircraftTypes: continue
      if ctx.channel        in tax.exemptions.exemptChannels:       continue
      if ctx.pos            in tax.exemptions.exemptPointsOfSale:   continue
      if coupon.cabinCode   in tax.exemptions.exemptCabins:         continue
      if itin.origin        in tax.exemptions.exemptOriginAirports: continue   // journey origin (G-7)
      // ---- valuation ----
      if row.mode == VALUE:
          amt = convert(row.amount, row.currency, ctx.ticketCurrency, ctx.saleDate)
      else if row.mode == PERCENTAGE:
          base = coupon.netBaseFare               // the fare for this coupon after discounts (steps 22–26),
                                                  // excluding YQ/YR/Q surcharges and other taxes (G-18)
          amt  = tax.includedInBaseFare
                   ? base * row.amount / (100 + row.amount)     // extract the embedded share
                   : base * row.amount / 100
      amt = round2(amt)
      // no cap or minimum is defined in the SRS (G-19)
      out.append({couponId, paxId, taxId, code, name, amount: amt, currency: ctx.ticketCurrency,
                  rate: row.mode == PERCENTAGE ? row.amount : null,
                  refundable: tax.refundable, includedInBaseFare: tax.includedInBaseFare,
                  includeInRevenue: tax.includeInRevenue})
  return out

function selectSectorRow(tax, dep, arr, date):
  candidates = tax.sectors where (s.departure == dep or s.departure == ALL)
                             and (s.arrival   == arr or s.arrival   == ALL)
                             and s.effectiveDate <= date
  // the most specific match wins: exact/exact > exact/ALL > ALL/exact > ALL/ALL;
  // then the latest effectiveDate
  return maxBy(candidates, (specificity, effectiveDate))
```

Application basis:
- **Per sector (leg/coupon), per passenger.** This is the SRS model: "Taxes are configured per city-pair sector" (p.105).
- A round trip has two coupons. Each matches its own directional sector row: DAC→BKK and BKK→DAC are separate rows.
- `taxForAllLegs` taxes have one ALL/ALL row and apply to every qualifying coupon.
- There is no SRS concept for a once-per-journey tax (G-19).

Total for the ticket (step 27): `total = Σ coupon.netBaseFare + Σ surcharges + Σ taxes where includedInBaseFare == false`. Taxes with `includedInBaseFare == true` are reported in the tax breakdown but are already inside the fare.

### 2.2 Fare-class exemption (2.14)

This is already applied in §2.1: if `FareClassTaxExemption[coupon.fareClass].exempt`, every tax with `exemptibleByFareClass = true` is skipped for that coupon. It **overrides** sector configuration (SRS p.118, glossary p.195). The fare-class flag outranks the per-tax `exemptFareBases` list. Both lead to the same outcome, so their order does not matter.

### 2.3 Tax simulation (2.15)

The simulation has no side effects (post-condition "No data changes occur", SRS p.123).

```text
function simulate(req):
  validate required fields (§3.4)
  owFare = Fares.lookup(req.fareBasis, req.departure→req.arrival, req.paxType, OW, req.tripDate)
  rtFare = Fares.lookup(req.fareBasis, req.departure→req.arrival, req.paxType, RT, req.tripDate) / 2   // ½ RT per component
  ctx = {channel: req.channel, pos: req.pointOfSale ?? req.issuingCountry,
         issuingCountry: req.issuingCountry, saleDate: today, ticketCurrency: req.currency}
  marketFilter = {INTERNATIONAL: req.applyInternational, DOMESTIC: req.applyDomestic}
  // OW section: the one-way journey dep→arr
  ow = quoteTaxes(itin([dep→arr], jt=OW, date=tripDate, fare=owFare), pax(req.paxType), ctx)
  // RT section: the extra taxes of the return leg (arr→dep) when the journey is priced as RT (G-21)
  rt = quoteTaxes(itin([arr→dep], jt=RT, date=tripDate, fare=rtFare), pax(req.paxType), ctx)
  drop lines whose leg market is not enabled in marketFilter
  return {ow: lines(ow), owTotal: Σow, rt: lines(rt), rtTotal: Σrt, grandTotal: Σow + Σrt}
  // with no lines: totals "0.00 {cur}", table text "No data available"
```

The prototype's sample data supports this reading of "RT":
- The OW section lists Bangladesh departure taxes: UT, BD, E5, OW, P7, P8.
- The RT section lists Singapore-origin taxes: OP, L7, SG.

If no fare exists for a fare basis, percentage taxes are shown with amount `0.00` and a warning "No fare found for fare basis; percentage taxes not computed" (recommended).

### 2.4 Penalties: change (reissue), refund, void, no-show

#### 2.4.1 Selecting the rule set

```text
function findRuleSet(ticket, fareComponent, pax, kind):
  // The snapshot taken at issuance wins (SALES principle + SRS "applied within effective dates")
  if ticket.penaltySnapshot[fareComponent][pax] exists: return it
  rs = PenaltyRuleSet where status == ACTIVE
        and origin == journey.origin and destination == journey.turnaround   // RT is keyed by its outbound O&D
        and fareComponent.fareClass in fareClasses
        and pax.type in paxTypes
        and effectiveDate <= ticket.issueDate
        and (expirationDate == null or ticket.issueDate <= expirationDate)
  if several match (overlap was confirmed past the warning, AF-2):
      pick the one with the latest effectiveDate, then the latest createdAt
  return rs   // null ⇒ NO_RULE (see 2.4.6)
```

#### 2.4.2 Selecting the row (timing bands)

```text
mbd = minutes between the transaction time and the scheduled departure of the affected coupon (UTC, INV)
      positive = before departure, negative = after departure
rowMinutes(r) = r.whenValue × {DAYS:1440, HOURS:60, MINUTES:1}[r.timeUnit]

function selectRow(section, coupon, txnTime, isNoShow, legScopeNeeded):
  rows = section.rows filtered to (r.legScope == BOTH_LEGS or r.legScope == legScopeNeeded)
  if isNoShow:
      r = rows where timeUnit == NO_SHOW (or void timing == NO_SHOW)
      if r: return r
      // otherwise fall through to the after-departure rows
  if mbd < 0:                                          // departed
      cands = rows where timing == AFTER_FLIGHT and (-mbd) >= |rowMinutes(r)|
      return argmax(cands, |rowMinutes|)               // the furthest-after band reached
  if sameLocalDate(txnTime, coupon.departureLocal) and exists row with timing SAME_DAY_BY_2359:
      return that row
  cands = rows where timing == BEFORE_FLIGHT and mbd > rowMinutes(r)
  return argmax(cands, rowMinutes)                     // the strictest band still satisfied
```

Worked example with the prototype's reissue rows:
- 2 days before departure: the ">24 Hours" row applies, so 2,000 BDT for ADT.
- 3 hours before departure: the "0" row applies, so 25%.
- After departure: the "−1 After" row applies, so 50%.

For the void timing conditions (`GT_24H_BEFORE` and so on), map each to `BEFORE_FLIGHT` with thresholds of 1440, 720, 360 and 180 minutes. `LT_3H_BEFORE` applies when 0 < mbd ≤ 180.

#### 2.4.3 Amount

```text
function penaltyAmount(row, section, pax, affectedCoupons, ticketCurrency, txnDate):
  if pax.type == INS: return 0                           // SRS p.127
  v = {ADT: row.amountAdt, CHD: row.amountChd, INF: row.amountInf}[paxTypeBucket(pax.type)] ?? 0
  // paxTypeBucket maps extended PTCs to ADT/CHD/INF through Passenger Types "Regroupment code" (2.21)
  if row.unit == AMOUNT:
      return round2(convert(v, section.currency, ticketCurrency, txnDate))
  else:  // PERCENTAGE of base fare
      return round2(Σ affectedCoupons.netBaseFare × v / 100)   // excluding taxes and surcharges
```

The base for a percentage is the base fare of the coupons being changed or refunded, for that passenger.

Charging granularity: **once per passenger, per fare component, per transaction**.
- A `BOTH_LEGS` row is charged once even if both legs change.
- If both legs change and separate `FIRST_LEG` and `RETURN_LEG` rows exist, they are summed.

#### 2.4.4 First Change Free (reissue only)

```text
if kind == REISSUE and section.firstChangeFree != NA:
   for each leg L being changed (FIRST_LEG = outbound, RETURN_LEG = inbound):
     if firstChangeFree in {L, BOTH_LEGS} and ticket.changeCount[L] == 0:
        penalty for L = 0          // the fare difference and additional taxes are still collected
   after the reissue is issued: changeCount[L] += 1 for every changed leg
```

#### 2.4.5 Waivers

```text
function findWaiver(pax, coupon, ticket, kind, txnDate, newFlight?):
  for w in PenaltyWaiverRule where w.fareBasis == coupon.fareClass
                                 and w.leg == (coupon.fareComponentOrigin, coupon.fareComponentDest)
                                 and w.paxType == pax.type:
    if kind == REISSUE and not w.waiveModification: continue
    if kind == REFUND  and not w.waiveRefund:       continue
    if not inRange(txnDate,               w.transactionFrom, w.transactionTo, w.transactionInclusive): continue
    if not inRange(coupon.departureDate,  w.travelFrom,      w.travelTo,      w.travelInclusive):      continue
    if not inRange(ticket.pnrCreatedDate, w.bookingFrom,     w.bookingTo,     w.bookingInclusive):     continue
    if not inRange(coupon.departureDate,  w.flightPeriodFrom,  w.flightPeriodTo,  true): continue  // G-14
    if not inRange(ticket.pnrCreatedDate, w.bookingPeriodFrom, w.bookingPeriodTo, true): continue // G-14
    if w.eligibleFlightNumbers and not flightMatches(coupon.flightNumber, w.eligibleFlightNumbers): continue
    if w.ffpLevel != null and not ffpMatches(pax.ffpTier, w.ffpLevel): continue   // NONE ⇒ no tier
    return w
  return null
inRange(d, from, to, incl) = (from == null or (incl ? d >= from : d > from))
                         and (to   == null or (incl ? d <= to   : d < to))
flightMatches(fn, spec) = digits(fn) after stripping the carrier code and leading zeros (INV rule: BS0901 == BS901)
                          matches an exact token or falls in a numeric range
```

A waiver sets the **penalty** to 0 for that passenger and coupon. It never waives the fare difference or the taxes. VOID is not waivable: the SRS offers only Modification and Refund.

#### 2.4.6 Result shape and no-rule policy

The `evaluatePenalty` result has this shape:

```text
{kind, paxId, fareComponent, ruleSetId, rowId, currency, amount, basis: AMOUNT|PERCENTAGE, rate?,
 waived: bool, waiverId?, firstChangeFree: bool, noRule: bool, permitted: bool}
```

When `findRuleSet` returns null, set `noRule = true`. Recommended policy: `permitted = false` for REFUND and REISSUE, with a "requires supervisor override" flag. The policy is configurable (G-13).

### 2.5 Reissue amounts (7.5)

The reprice runs pricing steps 1–14 for the new itinerary, then steps 15–29 for fare, surcharges and taxes (SRS p.212–213).

```text
function quoteReissue(ticket, newItin, txnTime):
  per passenger p:
    old = ticket coupons of p (all coupons for an unused ticket; full original journey for a partially used one)
    new = reprice(newItin, p)                          // fare, surcharges, taxes via quoteTaxes()
    usedState = any coupon of p FLOWN ? PARTIALLY_USED : UNUSED

    // ---- fare ----
    if usedState == UNUSED:                                            // 7.5.2 step 4–5
        fareAdd = max(0, new.fare + new.surcharges − (old.fare + old.surcharges))
    else:                                                              // 7.5.3 step 5–6
        // compare the full original journey with the new full journey; take HALF of the difference
        fareAdd = max(0, (new.fullJourneyFare − old.fullJourneyFare) / 2)   // G-22
    residual = (new < old) ? old − new : 0      // SRS silent; default: forfeited, no refund (G-23)

    // ---- taxes, by tax code ----
    taxAdd = 0 ; taxCredit = 0
    for code in union(old.taxes.codes, new.taxes.codes):
        d = Σnew[code] − Σold[code where coupon not FLOWN]
        if d > 0: taxAdd += d                                          // "record additional taxes in the Tax Box"
        if d < 0 and tax(code).refundable: taxCredit += −d             // G-23
    // ---- penalty ----
    pen = Σ over changed fare components: penalty(REISSUE) after FCF (2.4.4) and waiver (2.4.5)

    p.additionalCollection = fareAdd + taxAdd + pen − taxCredit (floored at 0; any remainder ⇒ credit)
  output per passenger: {fareAdd, taxAdd, taxCredit, penalty, residual, totalDue,
                         printFare: "{cur} {fareAdd}A", taxBox: taxAdd lines, mcd: penalty}
  side effects on issue (not quote):
    original coupons → EXCHANGED; new ticket.exchangeBox = original ticket number;
    new ticket.fareCalcLine = original primary fare calc line (retained);
    validity = UNUSED ? reissueDate + 365d : remaining-journey fare validity;
    Sales Report rows: Reissue Charges = pen, Additional collection = fareAdd, Taxes = taxAdd (SRS p.212–213, 220–221)
```

### 2.6 Refund amounts (7.6)

```text
function quoteRefund(ticket, couponIdsToRefund, txnTime, isNoShow):
  per passenger p:
    coupons = selected unused coupons of p
    flown   = coupons of p with status FLOWN
    if flown is empty:                                                  // 7.6.2 full refund of an unused ticket
        fareRefundable = Σ coupons.netBaseFare + Σ coupons.surcharges
    else:                                                               // 7.6.3 partial refund
        owHist = Fares.oneWayHistorical(flown O&D, p.type, flown coupon RBD/fare basis, asOf = ticket.issueDate)
                 ?? Σ flown.netBaseFare                                 // fallback: prorated paid fare (G-24)
        fareRefundable = max(0, ticket.totalFarePaid(p) − owHist)
    pen = penalty(REFUND, timing from the first refunded coupon, isNoShow) after waiver   // 2.4
    pen = min(pen, fareRefundable)                                      // the penalty never eats taxes (matches SALES)
    taxRefund = Σ coupons.taxes where refundable == true                // non-refundable taxes are retained
    // taxes of FLOWN coupons are never refunded
    refund = fareRefundable − pen + taxRefund
  output per passenger and per coupon: {baseFare, surcharges, owHistoricalFare?, penalty, taxRefund[], taxRetained[], refund}
  side effects on refund: refunded coupons → REFUNDED, flown coupons stay FLOWN; MCD as receipt;
                          Sales Report: Refund Amount, Charges = pen (SRS p.215–216)

function quoteVoid(ticket, txnTime):
  // all coupons; void penalty from the VOID section (usually 0); every tax is returned in full
  refund = totalPaid − penalty(VOID); coupons → VOID
```

**No-show** is a refund (or reissue) with `isNoShow = true`. A passenger is a no-show when the coupon departure has passed and the coupon status is not CHECKED_IN, BOARDED or FLOWN (DCS). The engine selects the `NO_SHOW` row first, then falls back to the after-departure rows (§2.4.2). The no-show coupon's refundable taxes, such as departure taxes, are refunded because the passenger never travelled.

---

## 3. Processes and validations

Every message below is quoted exactly as it appears in the SRS or prototype, including any typo. The API returns these strings as field errors (`400 {field: message}`), following the INV convention, and `409` for duplicates and conflicts.

### 3.1 Taxes Setup (UC-TXM-01, SRS p.105–106)

**Search.** Departure Airport, Arrival Airport and First Travel Date are required. Tax Code is optional and matches code *or* name case-insensitively (proto).
- AF-1: highlight the missing fields and block the search.
- Results show Tax Name (link to Edit), Tax Code, Departure, Arrival, Value ("500 BDT" or "30 %"), International ✓, Domestic ✓, and History.
- Row style follows the legend "Applicable tax" / "Not applicable tax". Here "applicable" means `applicable == true` and a sector row is in effect on the date.
- AF-2: no matches show "No records found."
- The counter reads "Showing {n} taxes". **Show More Data** loads the next page.
- The page links to "History of taxes deleted on this city pair" (**View Deleted Taxes History**).

**History.** The modal shows Valid From/To, Modified By, Modification Date, Tax Code, Airport pair, Amount, Currency and Effective Date.

**Create.** Fill General Info, then Sectors (one or more), then Exemptions, then **Save Tax**. The page header reads "Fields with * are required. Define sectors below with their own tax valuation."

**Edit.** Same form, plus the header "Tax Code: {code} | Last Modified: {ts}" and **Back to List**. Tax Code is read-only. **Save Changes** saves. Every change writes `tax_history` rows.

**Duplicate.** Confirm "Duplicate tax "{name}" ({code})?" (Edit page), then "Tax duplicated! You are now editing the duplicate." Create form variant: "Fill Tax Code and Name first" / "Duplicate tax {code}?". The new record must pass the AF-4 check.

**Delete.** "Are you sure you want to delete tax "{name}" ({code})?" leads to a soft delete, then "Tax deleted successfully!". With no code: "No tax to delete". The deletion is recorded in history.

**Cancel.** Discards changes and returns to the list.

Save validations:

| # | Rule | Message |
|---|---|---|
| T1 | Tax Code and Tax Name required | "Tax Code and Tax Name are required." |
| T2 | At least one sector; every sector has departure, arrival and amount | "Each sector requires departure, arrival, and amount." |
| T3 | Amount numeric with ≤ 2 dp, ≥ 0. PERCENTAGE ≤ 100. | AF-3: block save. Recommended message: "Amount must be a number with up to 2 decimals." |
| T4 | Currency required when mode is VALUE. Effective Date required. | AF-3 |
| T5 | `departure ≠ arrival` (unless ALL) | recommended "Departure and arrival must differ." |
| T6 | Duplicate configuration (AF-4): same `taxCode` + same (departure, arrival) + same `effectiveDate`, where the non-exempt passenger-type sets overlap, among non-deleted taxes | "Tax configuration already exists for this sector and effective date." (recommended wording, 409) |
| T7 | `taxForAllLegs` ⇒ exactly one sector row, ALL/ALL | recommended |
| T8 | `mode == FORMULA` | recommended "Formula valuation is not supported yet." |

Success: `Tax "{name}" ({code}) saved with {n} sector(s).`, then a redirect to the list.

### 3.2 Taxes Global Modification (UC-TXM-02, SRS p.114–117)

Process:
1. Enter Tax Code. The lookup button runs a search.
2. The warning appears.
3. Optionally choose a leg.
4. Choose the valuation type.
5. Enter old and new values.
6. **Preview** lists the affected records with before and after values.
7. **Update** asks: "Are you sure you want to update this tax globally? This action cannot be undone."
8. A background job is queued: "Tax modification has been submitted. The update will be processed shortly."
9. The job finishes by reporting the number of records updated.

Warning text (always shown when "Tax applicable on all legs" is unchecked): **"If the current amount is applicable on all legs, the update cannot be done on a specific leg, a new tax needs to be created for this leg."** (proto). The SRS wording on p.115 is "If the tax is applicable on all legs, the update cannot be done on a specific leg — a new tax must be created for that leg."

Matching set: sectors of non-deleted taxes where `taxCode` matches, plus `(departure, arrival)` when a leg is chosen, and `mode == valuationType`. Each sector uses the current row (the latest effectiveDate ≤ today).

Applying the change: recommended, **versioned**. Insert a new sector row with `effectiveDate = today` and the new amount and currency, so already-ticketed coupons keep their snapshot. Close the old row in history with `action = GLOBAL_MOD` (G-8).

| # | Rule | Message |
|---|---|---|
| G1 | Tax code required (Search) | "Please enter a tax code to search." |
| G2 | Tax code required (Preview / Update) | "Please enter a tax code." |
| G3 | Tax code not found | SRS: "Tax code not found". Proto: "No tax found with code: {code}" |
| G4 | Leg mode: departure required | "Please select a departure airport." |
| G5 | Leg mode: arrival required | "Please select an arrival airport." |
| G6 | Value mode: both amounts present | "Please enter both old and new tax amounts." |
| G7 | Value mode: numeric | "Tax amounts must be numeric values." |
| G8 | Percentage mode: both present | "Please enter both old and new tax percentages." |
| G9 | Percentage mode: numeric | "Tax percentages must be numeric values." |
| G10 | AF-2: the tax has `taxForAllLegs` and a leg is chosen | Show the warning above and disable the leg fields. The server rejects the request with 400. |
| G11 | AF-3: old value ≠ current value on one or more matched sectors | A mismatch warning listing those sectors. Update requires explicit confirmation. Mismatched sectors are **excluded** from the update (recommended). |

Search found: "Found tax: {name}\nCode: {code}\nAmount: {amount}" (or "Percentage: {pct}"). The search pre-fills the valuation type and the old value.

### 3.3 Exemption of Taxes on Fare Class (UC-TXM-03, SRS p.118–121)

Process: list every fare class with its checkbox, offer Select All / Deselect All, then **Save** in a single transaction.

Success message: "Exemptions saved successfully!\n\nClasses exempted: {n}".

AF-1: with no fare classes the list is empty. AF-2: saving without changes still confirms.

Audit: one entry per changed fare class.

### 3.4 Taxes Simulation (UC-TXM-04, SRS p.122–125)

Required: departure, arrival, issuing country, passenger type, fare basis, trip date, currency. Each missing field is outlined in red and shows its own inline error (AF-1):

"Please select departure airport" · "Please select arrival airport" · "Please select issuing country" · "Please select passenger type" · "Please select fare basis" · "Please select trip date" · "Please select currency".

**Clear Search** resets the form: dates empty, International checked, Domestic unchecked. It also resets the tables to "No data available. Please run a search." and the totals to "0.00 USD".

The OW and RT table column header reads "Code Taxe" in the proto. Use "Code".

### 3.5 Penalty Setup (UC-PEN-01, SRS p.126–133)

Process:
1. Basic Details.
2. INS note.
3. Re-Issue section (Name, Currency, rows, First Change Free).
4. Refund section.
5. Void section.
6. **Save Penalties**.

Row actions: Add Penalty Row, Edit (modal "Edit Penalty Row", where every field is `*`), Delete. The first row has no Delete button.

**Clear** asks "Are you sure you want to clear all penalty data?" and then shows "All penalty data cleared!". It resets: effective date today, expiry today + 1 year, one empty row per section, FCF = NA.

Footer note: "Important: Penalty rules will be applied based on the timing relative to flight departure. Negative values in 'When' field indicate penalties after flight departure. Ensure all amounts are in the selected currency."

| # | Rule | Message |
|---|---|---|
| P1 | Origin and Destination required | "Please select Origin and Destination" |
| P2 | ≥ 1 Fare Class | "Please select at least one Fare Class" |
| P3 | ≥ 1 Passenger Type (NFR 3.3) | "Please select at least one Passenger Type" |
| P4 | Effective Date required | "Please select Effective Date" |
| P5 | Re-Issue Name required | "Please enter a name for Re-Issue penalty" |
| P6 | Delete the last row of a section | "Cannot delete the last row." |
| P7 | AF-2: overlapping effective ranges for the same origin, destination, any shared fare class and any shared pax type | Conflict warning, recommended wording "A penalty already exists for {O}-{D}/{class}/{pax} overlapping {dates}." Saving requires confirmation. Precedence follows §2.4.1. |
| P8 | Row: `whenValue` integer, required unless NO_SHOW. `timing` agrees with the sign. Amounts ≥ 0. PERCENTAGE ≤ 100. | recommended "Invalid penalty row {n}: …" |
| P9 | `expirationDate ≥ effectiveDate` | recommended |
| P10 | Two rows in one section with the same (timing, whenValue, timeUnit, legScope) | recommended "Duplicate timing band." |

Success: "Penalties saved successfully!\n\nOrigin: …\nDestination: …\nFare Classes: …\nPassenger Types: …".

Persistence: one `penalty_rule_set` row holding the three sections.

### 3.6 Penalty Waiver Setup (UC-PEN-02, SRS p.135–140)

**Search.**
- Multi-select Fare Basis, Legs and Passenger Types. Each has a search box, a selected count and Clear.
- With nothing selected the search loads every rule (AF-1). Otherwise a rule matches when its value is in each non-empty selection.
- The summary reads "Search Query: Q Fare Basis: … | Legs: … | Pax Types: …", then "Found {n} waiver rules", then "{k} potential new waiver combinations".
- Feedback: "Search performed. Showing {n} waiver rules."
- No results: SRS "No waiver rules found". Proto: "No waiver rules found for the selected parameters / Try selecting different parameters or create a new waiver rule".
- Paging: "Showing {a}-{b} of {n} waiver rules", "Page {p} / {t}", Previous / Next.

**Add Waiver Rule** is enabled only when at least one item is selected in each of the three lists (proto). The form header "ADD PENALTY WAIVER RULE" is followed by a "Selected Parameters" summary, then VALIDITY PERIODS (LT), ADDITIONAL CONDITIONS and TRANSACTION TYPE(S).

**Save** creates one rule per combination that does not already exist, then shows "{n} new waiver rules added successfully!".

**Edit** (pencil icon) uses the header "EDIT PENALTY WAIVER RULE" and the line "Editing existing rule: {fareBasis}, {leg}, {paxType}". It then shows "Waiver rule updated successfully!".

**Cancel** asks "Are you sure you want to cancel? All unsaved changes will be lost."

**Delete** (single rule, SRS p.140) and **Delete All** both need confirmation. Delete All removes every rule currently displayed (SRS p.139). The proto's message "Are you sure you want to delete all passenger types?" is wrong; use "Delete all {n} displayed waiver rules?".

Results columns: Fare basis, Leg, Pax. type, Validity period, Flight period, Booking period, Eligible flight number(s), FFP level, Modification penalty (✓/✗), Refund penalty (✓/✗), Actions.

| # | Rule | Message |
|---|---|---|
| W1 | AF-2: at least one transaction type | Block save and highlight the field. Recommended wording "Select at least one transaction type." |
| W2 | from ≤ to for every date pair | recommended "'{field} from' must be on or before 'to'." |
| W3 | Flight number syntax and range order | Hint: "Enter flight numbers separated by commas, ranges with hyphen (e.g., 100-110)". Recommended error "Invalid flight number or range: {token}". |
| W4 | Duplicate combination on create | Silently skipped (proto) and reported in the count. |

### 3.7 Copy Penalty from Fare Class (UC-PEN-03, SRS p.141–146)

Process:
1. Choose sources from Unselected Fare Bases, moving them to Selected. A filter box and Clear Source Selection are available.
2. Choose destinations the same way, with Clear Destination Selection.
3. Optionally tick **Remove all existing penalties on destination fare basis before copying**.
4. Click **Proceed**. The system creates the job and shows "Penalty copy job started! Redirecting to background jobs...", then the Background Job List.
5. Monitor the job with Refresh, the filters and the Details modal. **View Background Jobs** opens the list at any time, and **Back to Copy Penalty** returns.

Job algorithm:

```text
PROCESSING:
  if removeExisting: for t in targets: remove t from fareClasses of every rule set; delete rule sets left empty
  for s in sources, for rs in PenaltyRuleSet where s in rs.fareClasses:
     for t in targets:
        clone = deepCopy(rs) with fareClasses = [t], new id, atpcoReference kept
        if an identical rule set already covers t (same O/D, pax, dates, sections): log "skipped duplicate"; continue
        if it overlaps (P7): log a warning and still insert
        insert clone; log "copied rs#{id} → {t}"
  SUCCEEDED with counts; on any exception: FAILED + errorMessage, the transaction rolls back
  Retry (AF-3) re-runs the same parameters as a new attempt on the same job id
```

| # | Rule | Message |
|---|---|---|
| C1 | No source (AF-1: Proceed disabled) | "Please select source fare basis." |
| C2 | No destination (AF-2: Proceed disabled) | "Please select at least one destination fare basis." |
| C3 | A target is also a source | "Destination cannot include source fare basis." |

---

## 4. Integration points

### 4.1 Read from Inventory (`/api/v1`, INV README)

| Need | INV source | Used for |
|---|---|---|
| Airports: IATA, `country_code`, `currency`, `gmt_offset_hours`, summer time, status | `GET /operating-airports` (`Airport`) | Airport dropdowns in every screen. Domestic or international fallback. Local "same day by 23:59". Default tax currency. Exempt origin airports. |
| City pairs: `origin`, `connection`, `destination`, `market` (Domestic / International) | `GET /city-pairs` (`CityPair`) | Leg market for the tax `international`/`domestic` flags. Legs list in Waiver Setup. |
| RBDs (`code`, `status`) | `GET /rbds` | The booking class behind each fare class. Exempt-by-class. |
| Cabins (`AircraftCabin.code`, name) | `GET /aircraft-cabins` | The tax "Exempted Cabins" list (replaces the proto's hard-coded and duplicated list). |
| Aircraft types (`AircraftType.code` → catalogue model) | `GET /aircraft-types`, `/reference/aircraft-models` | The tax "Exempt Aircraft Type" list. Operating type of a coupon via the dated flight. |
| Dated flights: flight number, legs, departure UTC, aircraft (swaps included) | `GET /dated-flights` | Penalty timing (mbd), waiver flight-number matching, aircraft-type exemption, direct vs connecting. |
| Connecting flights | `/connecting-flights` | `isConnecting` for the Flight Types scope. |
| Background job pattern (`queued, processing, succeeded, partial, failed`) | `models/offers.py BackgroundJob` | Reuse the worker and status model for Tax Global Mod and Penalty Copy. Map queued → PENDING. |
| Activity log | `GET /activity-logs` | One audit model across modules. |
| Bookings and coupons (status, PNR created date) | `/bookings/{pnr}` | Inputs for refund, reissue and no-show. |

Pricing does **not** write to Inventory.

### 4.2 Provided to Sales (proposed Pricing API, `/api/v1/pricing`)

| Endpoint | Request (essentials) | Response | Replaces in SALES |
|---|---|---|---|
| `POST /taxes/quote` | `{journeyType, channel, pointOfSale, issuingCountry, saleDate, currency, segments:[{segmentId, origin, destination, flightNumber, departureUtc, cabinCode, rbd, fareBasis, aircraftType, connecting}], passengers:[{paxId, type}], baseFares:{[paxId]:{[segmentId]: netBaseFare}}}` | `{perPassenger:[{paxId, segments:[{segmentId, taxes:[{code, name, amount, currency, rate, refundable, includedInBaseFare}], taxTotal}]}], grandTotal}` | `TAX_RATE = 0.12` and `getRbdPricing().tax` in `utils/routePricing.js`, and the per-pax flat `pricing.tax × paxCount` in the One-way, Round-trip and Multi-city selection screens. |
| `GET /fare-rules?fareBasis&origin&destination&paxType&date` | — | `{reissue:{rows}, refund:{rows}, void:{rows}, firstChangeFree, lines:[…]}`, where the lines are human text generated from the rows, e.g. "Before 24 hour(s) of departure: BDT 2,000". | `getFareRuleLines()` and the static `FARE_RULE_LINES_BY_CLASS`. Keep `getBaggageAllowanceKg` sourced elsewhere, because baggage comes from Fares. |
| `POST /penalties/evaluate` | `{kind: REISSUE\|REFUND\|VOID, ticketNumber or snapshot, paxId, couponIds, txnTime, noShow}` | §2.4.6 result | `getSegmentPenalty()` (cartHelpers.js and BookingManagement.jsx), including the dummy fallback of 2,500 BDT or 50 USD. |
| `POST /reissue/quote` | `{ticket snapshot, newItinerary, txnTime}` | §2.5 output per passenger | `reissueFareSummary` in BookingManagement.jsx (`fareDifference = max(0, new − old)` and a flat penalty). |
| `POST /refund/quote` | `{ticket snapshot, couponIds, txnTime, noShow}` | §2.6 output per passenger and per coupon | The fare and penalty part of `computeRefundForCoupons()`. Sales keeps the ancillary, EMD and SSR totals it already adds. |

Data contract changes in Sales:
- **`fareBreakdown.segments[].passengers[]`** currently holds `{passengerId, name, type, fare, tax}`. Keep `tax` as the sum, so the existing readers (`getFareTaxBreakdown`, `computeRefundForCoupons`, `BookingManagement`) keep working. Add:
  - `taxes[]` (the §1.11 tax lines);
  - `surcharges`;
  - `fareBasis`.
- **`pnrData.fareRules.segments[]`** is read today by `getSegmentPenalty` as `{segmentId, penaltyType: amount|percent, penaltyValue}` but nothing writes it. At ticketing, write `{segmentId, ruleSetId, version, snapshot}` from `GET /fare-rules`. Sales then always calls `/penalties/evaluate` with that snapshot, which keeps "original policy wins".
- **Passenger type mapping.** Sales uses `Adult`, `Child` and `Infant`. Map them to ADT, CHD and INF for taxes. For penalties, map a Sales `Infant` with no seat to **INS**, which carries no penalty. Sales infants are lap infants unless a seat flag is added.
- **Reissue in Sales** adds `penalty` and `fareDifference` to the cart. It must also add `taxAdd`, and post the penalty as an EMD or MCD. Keep `totalPayable = fareAdd + taxAdd + penalty − taxCredit`.
- The SRS assumption on p.193 says "The Sales/IBE flow must not be modified … unless explicitly requested". This integration is that explicit request and should be recorded as such.

---

## 5. Gaps, ambiguities and recommended interpretations

| ID | Topic | Issue | Recommendation |
|---|---|---|---|
| G-1 | Tax code uniqueness | The SRS (p.111) says "Unique tax code identifier". Proto data has E5 for "Value Added TAX" and "Value Added TAX (INF)", and UT for "Travel TAX" and "Travel TAX for Child". | Use a surrogate `id`. `taxCode` is the IATA code and is **not unique**. Uniqueness is enforced by the AF-4 duplicate rule (T6). Pax-specific variants are modelled with `exemptPaxTypes`. |
| G-2 | "Applicable Tax" checkbox | Defaults to unchecked on Create, which would create an inactive tax. | Treat it as the active flag. Default it to checked. |
| G-3 | Tax Mode "Formula" | In the proto only. Not defined anywhere. | Exclude from v1. Reject it server-side (T8). |
| G-4 | Wildcard airports | The proto YR row has departure Dhaka and an empty arrival. "Tax for all legs" also implies wildcards. | Support `ALL` on either side, with specificity precedence (§2.1). |
| G-5 | "All / None" radios in Exemption Settings | Create defaults the pax radio to "All" with no boxes ticked. That is contradictory if "All" were stored. | Treat the radios as UI shortcuts only. The stored value is the explicit set. |
| G-6 | What "IATA taxes" means in 2.14 | Not defined. | Every tax in Taxes Setup is an IATA tax unless `exemptibleByFareClass=false`. Use that flag for carrier charges such as YR "Airlines Issuance Tax". |
| G-7 | "Exempt Origin Airport" vs the sector departure | Unclear whether it means the leg origin or the journey origin. | Use the **journey origin** (the leg departure is already covered by the sector rows). Confirm with the business. |
| G-8 | Global modification: overwrite or version; currency change | The SRS says "applies the change". The proto allows the currency to change. | Version it: new row effective today, old row closed in history. Allow the currency change. The old value and old currency must both match the current row. |
| G-9 | Fare class vs fare basis vs RBD | Penalty Setup lists letters (Y, B, M…). The Exemption page and the Copy page list fare basis codes (BDMV OW, DDOMO). The glossary (p.203) treats Fare Class = Fare Basis. | Key penalties, waivers, exemptions and copies by **fare basis code** from Classes Management. In Penalty Setup, display "code - description". |
| G-10 | Penalty "When" / "Time" | The SRS says "When numeric hours ±, Time numeric". The proto has "When" as text with an operator ("> 3") and "Time" as a unit dropdown. | Store a signed integer `whenValue` and an enum `timeUnit`. The ">" operator is implied (§2.4.2). Reject any other operator. |
| G-11 | "Flight Condition" | The SRS gives First / Return / Both Leg. The proto gives Before Flight / After Flight / Same Day By 23:59 (void: >24h…No Show). | Keep both: `timing` (proto) and `legScope` (SRS, default BOTH_LEGS). |
| G-12 | ATPCo Reference | The SRS has an optional text field. The proto has only a link button. | Provide the text field plus the link. It is exported by Generate ATPCO (2.22). |
| G-13 | No matching penalty rule | Not specified. Sales uses a dummy of 2,500 BDT or 50 USD. | Return `noRule=true, permitted=false`. Sales requires an override. No silent default. |
| G-14 | Waiver "Travel date" vs "Flight period" and "Booking date" vs "Booking period" | These look like duplicates. Only the transaction, travel and booking ranges have an Include toggle. | Store all of them. Flight period tests the original coupon's flight date. Booking period tests the PNR creation date. All are AND-ed. Confirm whether the flight period should test the *new* flight on a modification. |
| G-15 | Waiver "reasons" and "approval" | The SRS has no reason field and no approval workflow (single role, p.193). | Add an optional `reason`. No approval in v1. |
| G-16 | Copy sources | The SRS allows multiple sources (dual list). The proto has one dropdown. The proto job filter lacks "Failed". | Follow the SRS: multiple sources, and the status filter offers All, Succeeded and Failed. |
| G-17 | Taxes for INS (lap infants) | The penalty rule exempts INS. Taxes are silent. | Tax INS as INF unless the tax exempts Infant(s). This is the common practice (the "VAT (INF)" sample exists). |
| G-18 | Base for percentage taxes and penalties | "Percentage of fare" or "of base fare". Unclear whether discounts and YQ/YR are included. | Use the net base fare after discounts, excluding surcharges and taxes, for the coupons concerned. |
| G-19 | Caps, minimums, per-journey taxes, VAT on penalties | None are specified. | None in v1. If needed, add `chargeBasis: PER_LEG \| PER_JOURNEY` and `cap` later. |
| G-20 | Inconsistent reference lists | Channels: tax exemptions use BO, FO, Extranet and GSA, while simulation uses Web, GDS, Mobile, Agent and Airport. POS: offices or GDS versus countries. Currencies differ on every screen. | Use one shared Channel, POS and Currency reference. The simulation's "Point of Sales" is a country: resolve it to the POS set, or use `issuingCountry` when it is empty. |
| G-21 | Meaning of simulation "RT taxes" | The SRS says "breakdown for the round-trip total" and Total = OW + RT. | RT = the taxes on the return leg arr→dep, so Total = the full round-trip tax (consistent with the proto sample). |
| G-22 | Partial-use reissue "½ of the difference" | Literal in the SRS (p.213) and unusual. | Implement it literally behind the config `partialReissueFareDiffFactor = 0.5`. Confirm with Revenue Accounting. |
| G-23 | Downward reissue (new < old) and negative tax differences | Not specified. Sales floors at 0. | Fare residual is forfeited (configurable to an EMD credit). Negative differences on refundable taxes are credited. |
| G-24 | "One-Way Historical Fare" | Not defined precisely. | The published OW fare for the flown O&D, same pax type and booking class, in effect on the original issue date. Fall back to the prorated paid fare. |
| G-25 | Which date selects the version | Tax search uses "First Travel Date". The penalty rule is "within effective dates". | Tax rows are chosen by the first travel date of the ticket. Penalty rule sets are chosen by the ticket issue date and snapshotted. |
| G-26 | Void window | The SRS says "typically within 24 hours of booking", but the proto conditions are relative to departure. | Allow a void only on the issue date (before the sales report closes) **and** use the void row matched by time to departure. |
| G-27 | Pricing workflow order | Step 27 (Total) is listed before step 28 (Tax). | Compute taxes and surcharges before the total. |
| G-28 | Tax code format | The proto has codes such as "THB E7" and "THB G8". | The code is `E7`. "THB" is the currency. Enforce `^[A-Z0-9]{2}$`. |
| G-29 | Proto auto-discounts CHD 75% and INF 50% | Not in the SRS. | Keep them as editable UI defaults only. The server stores what was entered. |
