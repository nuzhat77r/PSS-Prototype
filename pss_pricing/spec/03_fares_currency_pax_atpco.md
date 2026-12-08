# 03 — Fares, Currency, Passenger Types, ATPCO

**Scope:** SRS 2.7 Fares Setup, 2.8 View Fares, 2.9 Export Fares, 2.10 Fares Global Modification, 2.11 Fares Check, 2.19 Exchange Rate, 2.20 Currency Conversion Restrictions, 2.21 Passenger Types, 2.22 Generate ATPCO, 2.23 ATPCO Export. It also covers the glossary and rules in 7.2 and 7.3.1–7.3.4, and the worked examples in 7.7.

**Conventions**
- **SRS page refs:** `p.N` is the **PDF page index**, not the printed page number.
- **Prototype refs:** `[P:File]` is the static mockup in `pricing_design_correct/`.
- **Types:**
  - `money` = DECIMAL(14,2), held in the record's own currency;
  - `rate` = DECIMAL(18,6);
  - `pct` = DECIMAL(7,2);
  - dates are ISO `YYYY-MM-DD`, and datetimes are UTC.
- **Recommendation tags:** **[REC]** marks a recommendation that isn't stated in the SRS or prototype. **[GAP]** links to section 6.
- **Out of scope:** Fare Class, Rules, Taxes and Penalties are specified elsewhere. This document only references them. The FKs used here are `FareClass.id`, `Rule.passengerTypeConfig`, and the Taxes and Penalty modules.

---

## 1. Entities

### 1.1 FareSeason (supporting entity) [GAP-1]
Every fare row belongs to a season, which the SRS calls "Period". Scope (p.10) lists a "Fare Seasons" sub-module, but the SRS has no section for it. Its fields are inferred from the season lists in [P:FaresGlobalModification] and [P:ViewFares], and from "Winter 2025-26: Active Fares" in [P:FaresSetup].

| Field | Type | Req | Enum / Default | Validation | Ref |
|---|---|---|---|---|---|
| id | int PK | Y | auto | | |
| name | string(60) | Y | e.g. "SUMMER SEASON 2024" | unique, case-insensitive | p.87, [P:FaresGlobalModification] |
| startDate | date | Y | | | p.87 "Season Start" |
| endDate | date | Y | | ≥ startDate | p.87 "Season End" |
| status | enum | Y | ACTIVE / INACTIVE; default ACTIVE | | [REC] |
| createdAt/By, updatedAt/By | audit | Y | | | |

- **Meaning:** a season is the **travel-date** window of a fare (IATA schedule seasons, e.g. 31/03–26/10) [REC, GAP-2].
- **Active season for a route:** the season that contains today's date (p.78 step 7).
- **Overlaps:** seasons may overlap (the sample "SEASON FOR PSS" sits inside WINTER 2025-26).

### 1.2 Fare (a fare row)
A fare row is one row of the Fares Setup table. It is unique per route, fare class, season, currency, passenger type and validity window.

Refs: p.78–82, [P:FaresSetup], and the View Fares columns on p.84 and p.87–88.

| Field | Type | Req | Enum / Default | Validation | Ref |
|---|---|---|---|---|---|
| id | int PK | Y | auto | | |
| fareClassId | FK FareClass | Y | | Fare class must be ACTIVE when saving (Fares Check rule FC-05) | p.81 "Fare Class – Active fare classes for the selected route" |
| seasonId | FK FareSeason | Y | defaults to the route's active season | | p.78 step 7, p.82 |
| origin | char(3) IATA | Y | the leg's departure airport | Must be an ACTIVE Inventory operating airport | p.81 "Departure Airport" / "Leg" |
| destination | char(3) IATA | Y | the leg's arrival airport | ≠ origin; must be an ACTIVE Inventory airport | p.81 |
| (leg) | derived `"{origin}-{destination}"` | — | the direction of the route ("outbound or reverse") | Prototype: text matching `^[A-Z]{3}-[A-Z]{3}$`, else "Please enter a valid leg" | p.81, [P:FaresSetup] |
| currency | char(3) | Y | an ACTIVE `Currency.code`, or `NR` (Not Rated). Prototype list: INR, USD, BDT, NR; default INR | | p.81 |
| passengerTypeId | FK PassengerType | Y | Prototype list: AD, CH, INF; default AD | Must be ACTIVE | p.81 |
| owAmount | money | Y | | > 0 (error AF-2) | p.81, p.79 AF-2, p.78 step 17 |
| rtAmount | money | N | auto = OW × RT coefficient when "Apply RT coefficient" is on | ≥ 0; **0 or null = no RT fare filed** [REC] | p.81, p.79 AF-3 |
| yq | money | N | | ≥ 0 | p.81 "Fuel surcharge" |
| yr | money | N | | ≥ 0 | p.81 "Carrier-imposed surcharge" |
| baggageUnit | enum | N | KG / PC; default KG [REC] | | p.87 "Type of Baggage: Weight / Piece" |
| baggageAllowance | decimal(6,1) | N | in kg, or pieces when PC | ≥ 0 | p.81 "Weight Allowance", p.98 |
| excessPerKg | money | N | | ≥ 0 | p.81 "Excess/Kg" |
| gdsOwAmount | money | N | **null = use owAmount** [REC] | ≥ 0 | p.81 |
| gdsRtAmount | money | N | null = use rtAmount | ≥ 0 | p.81 |
| gdsYq | money | N | null = use yq | ≥ 0 | p.82 |
| gdsYr | money | N | null = use yr | ≥ 0 | p.82 |
| ffpMilesOw | int | N | defaults to Inventory `cityPair.ffpMiles` [REC] | ≥ 0 | p.98 (set only through Global Modification) |
| ffpMilesRt | int | N | defaults to 2 × ffpMilesOw [REC] | ≥ 0 | p.98 |
| couponsOw | smallint | N | 0 = derive: 1 if direct, or the number of legs in the city pair [REC, GAP-9] | ≥ 0 | p.84, p.88 |
| couponsRt | smallint | N | 0 = derive: 2 × couponsOw | ≥ 0 | p.88 |
| effectiveDate | date | N | null = "immediate effect" | ≤ discontinueDate | p.81 |
| discontinueDate | date | N | null = "no end date" | | p.81 |
| derivedFromFareId | FK Fare | N | [REC, GAP-7]. Used by "Update derived fares" | must not be self or cyclic | p.99 |
| derivationPct | pct | N | [REC] the derived fare = parent × pct / 100 | 0–1000 | |
| status | enum | Y | ACTIVE / INACTIVE; default ACTIVE [REC] | | |
| createdAt/By, updatedAt/By, version | audit | Y | | optimistic lock | |

**Uniqueness and overlap**
- Two fare rows conflict when all of these hold:
  - they share the key (fareClassId, origin, destination, currency, passengerTypeId);
  - their seasons' date ranges overlap;
  - their [effectiveDate, discontinueDate] ranges overlap, with null treated as ±∞.
- Saving a conflicting row is blocked (p.101 rule 3) [REC: the SRS key leaves out the season; see GAP-3].

**Value parsing:** the prototype shows grouped numbers like `"3 125"`. Store numbers only, strip whitespace and separators on input, and render with thousands grouping.

### 1.3 FareHistory
Required by p.94 ("Modification logged in fare history") [REC structure].

| Field | Type | Req | Notes |
|---|---|---|---|
| id | int PK | Y | |
| fareId | FK Fare | Y | Kept after the fare is deleted (soft reference) |
| action | enum | Y | CREATE, UPDATE, DELETE, GLOBAL_MODIFY, DERIVED_UPDATE, DUPLICATE_OPPOSITE |
| batchId | uuid | N | Groups one Save All or one Global Modification run |
| before / after | JSON | N | The changed fields only |
| user, timestamp | | Y | |

### 1.4 Currency (Exchange Rate)
Refs: p.147–154, [P:ExchangeRate].

| Field | Type | Req | Enum / Default | Validation | Ref |
|---|---|---|---|---|---|
| code | char(3) PK | Y | ISO 4217, uppercase | exactly 3 letters ("Currency code must be 3 characters."); unique ("Currency code {code} already exists."); read-only on edit | p.154, [P:ExchangeRate] |
| name | string(60) | Y | | not blank | p.154 |
| rate | rate | Y if ACTIVE | **units of this currency per 1 BDT**. Samples: USD 0.009091, INR 0.719705, AED 0.029981, BDT 1.000000 | > 0 (p.148 AF-2, p.154); input step 0.000001 | p.153 "Rate: current exchange rate against base currency (BDT)", [P:ExchangeRate] |
| status | enum | Y | ACTIVE / INACTIVE; default ACTIVE | An INACTIVE currency may have an empty rate (sample CAD) | p.154 |
| decimals | smallint | Y | [REC, GAP-11] BDT 0, INR 0, USD/EUR/GBP/AED 2 | 0–3 | Sales `CURRENCY_CONFIG.decimals` |
| roundingUnit | decimal(10,4) | Y | [REC] default 10^-decimals; BDT 1 | > 0 | |
| roundingMode | enum | Y | [REC] HALF_UP (default), UP, DOWN | | |
| isBase | bool | Y | true only for BDT | BDT's rate is fixed at 1 and can't be edited, deactivated or deleted [REC] | p.147 precondition "BDT as base" |
| lastModified, modifiedBy | audit | Y | | | p.153 |

The list screen has these controls:
- search by free text (code, name or rate), Currency, and Status;
- rows per page of 10, 25 or 50, default 25;
- an Export button that produces CSV.

### 1.5 ExchangeRateHistory
Refs: p.148 step 9, p.154, [P:ExchangeRate].

| Field | Type | Req | Enum | Ref |
|---|---|---|---|---|
| id | PK | Y | | |
| currencyCode | FK | Y | | |
| changedAt | datetime UTC | Y | shown as "Date & Time" | p.154 |
| oldRate / newRate | rate | Y | oldRate is null for a new currency | p.154 |
| changeType | enum | Y | MANUAL_UPDATE, SCHEDULED_UPDATE, STATUS_CHANGE, SYSTEM_AUTO_UPDATE, BULK_IMPORT (prototype list) | p.154 "Manual update or scheduled" |
| effectiveAt | datetime UTC | Y | | p.154 |
| modifiedBy | string | Y | | |
| status | enum | Y | APPLIED, PENDING, CANCELLED, FAILED | [P:ExchangeRate] |

### 1.6 ScheduledRate (ROE Schedule)
Refs: p.148 step 10, p.154, [P:ExchangeRate] "Currency Rate Auto Update Setup".

| Field | Type | Req | Default | Validation | Ref |
|---|---|---|---|---|---|
| id | PK | Y | | | |
| currencyCode | FK | Y | | not BDT [REC] | |
| newRate | rate | Y | | > 0 | p.154 |
| effectiveDate | date (GMT) | Y | | combined with the time, must be in the future ("Effective date must be in the future.") | p.154 |
| effectiveTime | time (GMT) | Y (SRS) | 00:00 (prototype) | | p.154 |
| status | enum | Y | PENDING | PENDING → APPLIED, or PENDING → CANCELLED | [P:ExchangeRate] |
| createdOn/By, modifiedOn/By | audit | Y | | | |

- **Uniqueness [REC]:** only one PENDING row per (currencyCode, effective datetime).
- **Apply job [REC]:** runs every minute. For each PENDING row whose time has arrived, it:
  1. sets `Currency.rate = newRate`;
  2. writes a history entry with type SCHEDULED_UPDATE and status APPLIED;
  3. marks the row APPLIED.

### 1.7 CurrencyConversionRestriction
Refs: p.157–158, [P:CurrencyConversionRestrictions].

| Field | Type | Req | Default | Validation | Ref |
|---|---|---|---|---|---|
| sourceCurrency | FK Currency | Y | | | p.158 |
| destinationCurrency | FK Currency (NUC allowed) | Y | | ≠ source | p.158 |
| restricted | bool | Y | false (= Allowed) | see the BDT rule in 3.8 | p.158 |
| updatedAt/By | audit | Y | | | |

- **Primary key:** (sourceCurrency, destinationCurrency).
- **Direction:** pairs are directional. AED→BDT and BDT→AED are separate rows; in the sample, AED→BDT is restricted and BDT→AED is allowed.
- **Matrix upkeep [REC]:** the matrix holds a row for every ordered pair of currencies. Creating a currency inserts its pairs as Allowed.
- **Screen:** a currency search, a Filter / "Select All" control, a page size of 10, and a "Page X of Y" indicator.

### 1.8 PassengerType
Refs: p.160–167, [P:PassengerTypes], and the glossary on p.201–202.

| Field | Type | Req | Enum / Default | Validation | Ref |
|---|---|---|---|---|---|
| id | int PK | Y | auto (the prototype shows -1 until saved) | read-only | p.165 |
| company | string | N | "US Bangla", read-only | | p.165 |
| language | enum | Y | English, Bengali, Arabic; default English | "Language is required" | p.166 |
| iataCode | char(3) | Y | e.g. ADT, CHD, INF, STU, SNR, MIL | Exactly 3 characters ("IATA Code must be exactly 3 characters"); stored uppercase; unique (p.161). The prototype checks uniqueness per language — see GAP-13 | p.166 |
| designation | string(40) | Y | e.g. "Adult" | "Designation is required" | p.166 (the SRS example "Mr., Ms." conflicts — GAP-14) |
| description | string(80) | N | the label in the list | | p.165 |
| type | enum | Y | PASSENGER, INFANT, CHILD, STUDENT, SENIOR, MILITARY, CORPORATE | "Passenger Type is required" | p.166 |
| ticketCount | smallint | N | 1 | 1–10 | p.166 |
| displayFrontOffice | bool | N | false | | p.166 "Display in IBE" |
| displayBackOfficeDefault | bool | N | false | | p.166 |
| displayExtranet | bool | N | false | | p.166 |
| title | enum | N | Mr., Ms., Mrs., Dr., Prof., None; default Mr. | | p.166 |
| exportToAtpco | bool | N | true | | p.166 |
| minAge | smallint | N | null | 0–120 | p.166 |
| maxAge | smallint | N | null | 0–120; ≥ minAge [REC] | p.166 |
| birthDateRequired | bool | N | false | | p.166 |
| includeByDefault | bool | N | true | | p.166 "Include in fare calculations by default" |
| pricePercentage | pct | N | 100 | 0–1000, step 0.01 (p.161 AF-2: out of range is a validation error) | p.166 "% of adult base fare" |
| seatsOccupied | smallint | N | 1 | 0–10; 0 = lap infant | p.166 |
| regroupmentCode | enum | N | AD, CH, INF, STU, SNR, MIL, COR; default AD | | p.167 (weight-and-balance reports) |
| ssrCode | FK SsrCode | N | null. Prototype list: WCHR, WCHS, WCHC, MEDA, CHML, VGML, BLND, KSML, MOML. SRS examples: WCHR, UMNR | must exist in Inventory `/reference/ssr-codes` [REC] | p.167 |
| note | text | N | | | prototype only |
| mileageAccrualPct | pct | N | 100 | 0–1000 | prototype only |
| webCheckinEligible | bool | N | false | | prototype only |
| gdsEligible | bool | N | false | | prototype only |
| status | enum | Y | ACTIVE / INACTIVE; default ACTIVE | changed with a confirm step | p.165, [P:PassengerTypes] |
| lastModified, modifiedBy | audit | Y | | | |

- **Documents:** the SRS defines only `birthDateRequired` and `ssrCode` [GAP-15]. Section 5.2 derives the documents required at booking.
- **Search:** Language, Type and Status filters; rows per page of 10, 25 or 50; Export to CSV.

**Seed data.** The first table comes from the prototype samples and the glossary on p.201–202.

| iataCode | type | minAge–maxAge | pricePercentage | seatsOccupied | regroupment | birthDateRequired |
|---|---|---|---|---|---|---|
| ADT | PASSENGER | 12–120 | 100 | 1 | AD | false |
| CHD | CHILD | 2–11 | 75 | 1 | CH | true |
| INF | INFANT | 0–1 | 10 | 0 | INF | true |
| STU | STUDENT | 12–25 | 85 | 1 | STU | — |
| SNR | SENIOR | 60–120 | 90 | 1 | SNR | — |
| MIL | MILITARY | 18–60 | 80 | 1 | MIL | — |

The prototypes also list these types, which exist in the legacy data. Seed them as INACTIVE until Pricing confirms them:
- Airline Staff;
- Unaccompanied Minor;
- Infant with seat (seats = 1);
- Child below 5 years;
- HAJJ Passenger;
- Maldivian National Adult, Child and Infant;
- Stretcher;
- Passenger occupying two seats (seats = 2).

### 1.9 GlobalModificationRun [REC structure]
Refs: p.93–99, [P:FaresGlobalModification].

| Field | Type | Req | Enum / Default | Validation | Ref |
|---|---|---|---|---|---|
| id | uuid | Y | | | |
| currency | FK Currency | Y | | ACTIVE | p.98 |
| baggageAllowance | decimal | N | empty = keep the existing value | ≥ 0 | p.98 (the prototype accepts text like "2 pieces / 30kg" — see GAP-10) |
| excessBaggageFeePerKg | money | N | | ≥ 0 | p.98 |
| fareMode | enum | N | SET / ADJUST | needed when any fare field is filled | p.98 "Modify Base Fare" radio |
| owFare, rtFare, gdsOwFare, gdsRtFare | adjustment | N | | see the grammar below | p.98 |
| ffpMilesOw, ffpMilesRt | int | N | always SET | ≥ 0 | p.98 |
| taxMode | enum | N | SET / ADJUST | | p.99 "Modify Tax Amount" radio |
| yq, yr, gdsYq, gdsYr | adjustment | N | | | p.99 |
| createIfNotExist | bool | N | **true** (checked in the prototype) | | p.99 |
| updateDerivedFares | bool | N | **true** (checked in the prototype) | | p.99 |
| fareClassIds[] | FK[] | Y | ≥ 1 | | p.99 "FAREBASIS" |
| seasonIds[] | FK[] | Y | ≥ 1 | | p.99 |
| legs[] | (origin, destination)[] | Y | ≥ 1; listed from Inventory City Pairs | | p.99 "LEGS (City Pairs)" |
| passengerTypeIds[] | FK[] | Y | ≥ 1 | | p.99 |
| result | JSON | Y | {matched, modified, created, skipped:[{key, reason}], derivedUpdated} | | p.94 step 14 |
| user, startedAt, finishedAt | | Y | | | |

**Adjustment grammar:**
- In SET mode, a value is a number ≥ 0.
- In ADJUST mode, a value matches `^[+-]\d+(\.\d+)?%?$`. Examples: `+500`, `-10%`.
- An empty field means "unchanged".

### 1.10 FareCheckRun / FareCheckResult [REC structure]
Refs: p.101–103.

| FareCheckRun field | Type | Req | Notes |
|---|---|---|---|
| id | uuid | Y | |
| filters | JSON | N | fareClassIds[] (multi), seasonId, origin, destination, passengerTypeId. All filters are optional (p.103) |
| counts | JSON | Y | {checked, pass, warning, error} |
| user, runAt | | Y | Errors are logged (p.101 post-condition) |

| FareCheckResult field | Type | Notes |
|---|---|---|
| runId, fareId | FK | |
| status | enum | PASS (green), WARNING (orange), ERROR (red) — p.103 |
| fareBasis, route, passengerType | display | p.103 |
| issues[] | [{ruleCode, severity, message}] | empty when PASS |
| fixLink | url | Fares Setup opened at the fare's fareClass, season and route (p.101 step 8) |

### 1.11 ExportFile (shared by Export Fares, Generate ATPCO and ATPCO Export) [REC to unify]

| Field | Type | Req | Enum / Default | Ref |
|---|---|---|---|---|
| id | uuid | Y | | |
| kind | enum | Y | FARE_EXPORT, ATPCO_GENERATION, ATPCO_EXPORT | |
| fileName | string | Y | See the naming patterns below | [P:ExportFares], [P:GenerateATPCO], [P:ATPCOExport] |
| format | enum | Y | CSV/XLSX (fare export) or XLS(X)/TXT (ATPCO) | p.84, p.168, p.172 |
| parameters | JSON | Y | the filters used (see section 4) | |
| status | enum | Y | QUEUED, RUNNING, SUCCEEDED, EMPTY, FAILED, CANCELLED | p.90 AF-2/AF-3, p.169 AF-2, p.173 AF-2 |
| rowCount | int | N | | |
| sizeBytes | bigint | N | | p.92 "Size (byte)", p.175 |
| storageKey | string | N | | |
| errorMessage | text | N | | p.90 AF-3 "logs the failure" |
| createdAt, createdBy | | Y | shown as "Date of Creation" | p.92, p.175 |
| deletedAt/By | | N | Delete is permanent; keep this audit row only [REC] | p.92, p.173 |

File names:
- Fare export: `fare_export_YYYYMMDD_HHMMSS.dat` in the prototype. [REC] Use `.csv` instead.
- ATPCO Export: `{PublishATPCO | dupPublishATPCO}-{Period_Name}-[{DEP-…}-{ARR-…}]-{epochMs}.xls`.
- Generate ATPCO: `ATPCO_Fares_{DEP}_{YYYYMMDD}.xlsx`, `ATPCO_Taxes_{DEP}_{YYYYMMDD}.xlsx`, and `ATPCO_Rules_{DEP}_{YYYYMMDD}.txt`.

### 1.12 AtpcoGeneration (staging set for Generate ATPCO)
Refs: p.168–170, [P:GenerateATPCO]. In the prototype, "Fares to Generate", "Generate", "Fares Generated" and "Cancel Generated Fares" act on a staged set before the XLS export.

| Field | Type | Req | Enum / Default | Validation | Ref |
|---|---|---|---|---|---|
| id | uuid | Y | | | |
| period | enum | Y | CURRENT_MONTH (default), NEXT_MONTH, Q1–Q4 {year}, CUSTOM | | p.170 |
| periodFrom / periodTo | date | Y if CUSTOM | derived for the other options | from ≤ to | p.170 |
| fareClassIds[] | FK[] | N | empty or ALL = every fare class | | p.170 (sample codes Y, J, W, S, M, PROMO, CORP, STUDENT) |
| departureAirport | char(3) | Y | prototype list: DAC, CGP, CXB, ZYL, JSR, RJH, SPD (default DAC) | | p.169–170 |
| arrivalAirport | char(3) or ALL | Y | default ALL | | p.170 |
| status | enum | Y | PREVIEWED, GENERATED, CANCELLED, EXPORTED | | [P:GenerateATPCO] |
| fareSnapshot | JSON / child rows | Y | the fare rows frozen when generated | | |
| fareCount | int | Y | | | toast "{count} fares found for generation" |
| generatedOn | datetime | Y | | | p.170 "Generated On" |
| files[] | FK ExportFile | N | | | |

---

## 2. Fare lookup and calculation

### 2.1 Inputs and outputs of the pricing engine

```
QuoteRequest {
  quoteDateTime (UTC, default now)            -- sale date for effective/discontinue and the exchange rate
  channel: FRONT_OFFICE | BACK_OFFICE | EXTRANET | AGENCY | GDS
  pointOfSaleCountry? (ISO-2)                 -- defaults to the first origin airport's countryCode
  saleCurrency?                               -- defaults to the currency of the point-of-sale airport
  journeyType?: OW | RT | MULTI_CITY          -- a hint from Sales; the engine re-checks it
  segments[]: { segmentId, origin, destination, departureDate (local), flightNumber,
                rbd (single letter), inventoryFlightId, direction: OUT | IN | n }
  passengers[]: { passengerId, ptc (ADT/CHD/INF/...) , dateOfBirth? }
}
QuoteResponse — see section 5.3
```

### 2.2 Journey type (SRS p.208 step 7, glossary p.201)
```
classify(segments):
  dirs = group segments by direction (or split where an arrival city = the next departure city with ground time > 24h)
  if len(dirs) == 1:                                  -> OW
  if len(dirs) == 2 and dirs[0].origin == dirs[1].destination
                    and dirs[0].destination == dirs[1].origin  -> RT
  if len(dirs) == 2 and (dirs[0].origin == dirs[1].destination or dirs[0].destination == dirs[1].origin) -> OPEN_JAW  [phase 2]
  else                                                -> MULTI_CITY (each direction priced as OW)
```

### 2.3 Fare components (fare selection 7.3.1; construction 7.3.3)
```
components(direction):
  # Through fare first (7.3.3 "Through Fare takes precedence")
  if a fare exists for (direction.origin, direction.finalDestination):   -> one component covering every segment of the direction
  else:                                                                  -> one component per segment (sector fares)
  # Mixed RBDs in a through fare (7.7.1.5): if the segments have different RBDs, use sector fares.
```
Add-on and constructed fares, HIP and mileage (MPM/TPM) checks, and Q surcharges belong to phase 2. They need routing and add-on data that these screens don't capture.

### 2.4 Candidate fare rows
```
findRows(o, d, rbd, ptc, travelDate, saleDate, channel):
  fcs = FareClass where rbd == rbd and status == ACTIVE            -- Fare Class spec; RBD = Inventory rbds.code
        and journeyTypeCompatible(fc, journeyType)                 -- GAP-5: a fare basis "...OW" or "...RT"
  rows = Fare where origin == o and destination == d               -- directional; no automatic reverse
         and fareClassId in fcs and status == ACTIVE
         and season.startDate <= travelDate <= season.endDate      -- travel (season) validity
         and (effectiveDate is null or effectiveDate <= saleDate)   -- sale validity (GAP-2)
         and (discontinueDate is null or saleDate <= discontinueDate)
         and currency != 'NR'                                      -- Not Rated = not sellable (GAP-8)
  rows = rows passing the Rule eligibility checks (7.3.2, p.207–209: day/time, sales and travel restrictions, PTC, stays, blackouts)
  return rows grouped by fareClass
```
- **Choosing a fare class:** when several eligible fare classes share the RBD, choose the one with the **lowest converted total** for the ADT passenger. If two are equal, prefer the lower `FareClass.level`, then the alphabetic code [REC].
- **Travel date:**
  - for OW and sector components, the component's first departure date;
  - for each RT half, the half's own departure date [REC, GAP-6].
- **Sale date:** `quoteDateTime`, converted to the date in the point of sale's time zone.

### 2.5 Amount per journey type (OW, RT, half RT)
For each row, and for each passenger after section 2.7, the base amounts are:
```
amt(row, field) = (channel == GDS and row.gds<field> is not null) ? row.gds<field> : row.<field>   -- fields: ow, rt, yq, yr

OW component:     fare = amt(row, ow)

RT pricing unit (DAC-CGP-DAC, 7.7.2.1):
   both halves use rows filed FROM the journey origin (o = journey origin, d = turnaround),
   each with its own segment RBD and travel date:
   halfRT(row) = amt(row, rt) > 0 ? amt(row, rt) / 2
                                  : amt(row, ow)          -- glossary p.200: an OW fare may be treated as ½RT
   fareOut = halfRT(rowOut); fareIn = halfRT(rowIn)       -- same class ⇒ fareOut + fareIn = RT
   YQ/YR per half: amt(row, rt) > 0 ? amt(row, yq) (per coupon) : amt(row, yq)   [REC: YQ/YR are filed per one-way coupon]

MULTI_CITY: each direction is priced as OW.
OPEN_JAW (phase 2): each half = ½RT of its own O&D filed from the journey origin market (7.7.2.3–7.7.2.4).
```

**RT coefficient (Fares Setup, p.78 step 8, p.81, AF-3)**
```
onOwChange(row): if applyRtCoefficient: row.rtAmount = round(row.owAmount * rtCoefficient, currency)
rtCoefficient = 2.0 by default (the prototype label is "Apply RT coefficient (2.0)")
```
- **Override:** the SRS (AF-3) says the admin can override the calculated RT. The prototype makes RT read-only while the coefficient is on. **[REC] Follow the SRS:** keep the field editable and show a "manually overridden" marker.
- **Coefficient source [REC]:** read `rtCoefficient` from the Rule's Passenger Type configuration. That column is "Round trip coef. (% 2×one-way)", default 100%, so `coefficient = 2 × pct / 100`. Fall back to 2.0. The View Fares samples have RT = 1.8 × OW, which matches pct = 90 (GAP-4).

### 2.6 Currency selection, conversion and restrictions

**Rate semantics.** Rates are stored as units of the currency per 1 BDT. The glossary's BSR example, "USD 1.00 = BDT 122.73", uses the inverse form; show it on screen as `1 {CUR} = 1/rate BDT`.
```
rateAt(cur, at) = rate in force at `at`     -- Currency.rate, plus the APPLIED history/schedule entries ≤ at
convert(amount, from, to, at):
  if from == to: return amount
  if restricted(from, to): raise CONVERSION_RESTRICTED(from, to)   -- p.157: blocked from all fare calculations
  rf = rateAt(from, at); rt = rateAt(to, at)
  if rf is null or rt is null or either currency is INACTIVE: raise RATE_UNAVAILABLE
  return amount / rf * rt                   -- BDT pivot, kept at full Decimal precision. The pivot is
                                            -- arithmetic only, so (from→BDT) and (BDT→to) restrictions aren't checked [REC]
```

**Which filed currency to use** (from 7.7.1.3 and 7.7.1.5: a CCU–DAC INR fare plus a DAC–JED USD fare, converted to INR for sale in India):
```
pickRow(rowsOfChosenFareClass, saleCurrency, componentOrigin):
  for cur in [saleCurrency, airport(componentOrigin).currency, 'USD', 'BDT']:     -- [REC] configurable order
     row = rows.find(currency == cur)
     if row and (cur == saleCurrency or not restricted(cur, saleCurrency)): return row
  raise NO_CONVERTIBLE_FARE
```
- **Sale currency:** the requested currency (the Sales currency selector). The default is the currency of the point of sale's country, from Inventory `airport.currency` (glossary: "Equivalent Fare Paid … currency of the country of ticket issuance").
- **Rate timing:** the rate is taken at `quoteDateTime`, and the quote records the rate it used. A ticket issued later is re-quoted if the rate has changed since [REC, GAP-12]. p.148: "Fare calculations use the updated rates from the next calculation cycle".

**Rounding [REC; the SRS only fixes NUC and taxes at 2 decimals, p.199 and p.105]**
1. Compute in the filed currency at full precision.
2. Apply the passenger-type percentages (section 2.7).
3. Convert to the sale currency.
4. Round each fare, YQ and YR value with `round(x, saleCurrency.roundingUnit, roundingMode)` for each passenger and component.
5. Totals are sums of the rounded values. Never round a total again.
6. When a component is prorated to segments (section 5.3), round each share to the currency unit and give the remainder to the last segment. This matches Inventory `prorate()`.

### 2.7 Passenger-type pricing (7.3.4, p.166, Rule PTC config p.39)
```
paxFare(rowsByPtc, ptc, fareClass):
  if rowsByPtc[ptc] exists:                         -- an explicit row (Fares Setup allows AD/CH/INF rows)
      return rowsByPtc[ptc] amounts as filed
  adt = rowsByPtc['ADT'] or fail NO_ADULT_FARE
  cfg = fareClass.rule.passengerTypes[ptc]          -- Rule "% of base price", "% of YQ/YR", "RT coef", enabled flag
  if cfg exists and not cfg.enabled: ineligible(ptc)
  pct    = cfg?.basePricePct ?? PassengerType(ptc).pricePercentage ?? 100
  yqyrPct= cfg?.yqYrPct      ?? 100
  return { ow: adt.ow*pct/100, rt: adt.rt*pct/100, yq: adt.yq*yqyrPct/100, yr: adt.yr*yqyrPct/100 }
```

**Precedence:**
1. an explicit fare row for the passenger type;
2. the Rule's passenger-type percentage;
3. `PassengerType.pricePercentage`.

Sample values from the prototypes:

| Source | CHD | INF |
|---|---|---|
| PassengerType | 75% | 10% |
| Rule | 75% | 25% base, 0% YQ/YR |
| Sales today | 80% | 10% |

**Passenger classification (glossary p.201–202):**
- Age is measured in completed years on the **first departure date** of the journey.
- ADT is 12 or older, CHD is 2–11, and INF is under 2.
- When `birthDateRequired` is set or a DOB is supplied, `minAge ≤ age ≤ maxAge` must hold. Otherwise return the error PTC_AGE_MISMATCH.
- The user picks the type in Sales. Age only validates the choice, because types such as STU and MIL overlap ADT ages.

**Seats:**
- A passenger with `seatsOccupied = 0` (INF) does not take a seat.
- The INF count must be ≤ the ADT count. Inventory already enforces both rules ("Each infant travels on an adult's lap").
- `seatsOccupied = 2` asks Inventory for 2 seats [REC].

**Other discounts:** agent, promo and corporate discounts (7.3.4) come after this step. They are specified with Rules and Tour Codes, not here.

### 2.8 Global modification algorithm (p.94, p.98–99)
```
apply(run):
  require len(fareClassIds), len(seasonIds), len(legs), len(passengerTypeIds) >= 1       -- AF-1
  require at least one value field is non-empty                                           -- AF-2 (warning that blocks)
  for (fc, s, leg, ptc) in product(fareClassIds, seasonIds, legs, passengerTypeIds):
     rows = Fare where key == (fc, leg, ptc) and seasonId == s and currency == run.currency
     if rows empty:
        if not run.createIfNotExist: skip(reason="no fare")                               -- AF-3
        elif run.fareMode != SET or run.owFare empty: skip(reason="cannot create without SET OW")   [REC]
        else rows = [new Fare(fc, s, leg, ptc, run.currency)]
     for row in rows:
        for f in [ow, rt, gdsOw, gdsRt]: row.f = mod(row.f, run.f, run.fareMode)
        for f in [yq, yr, gdsYq, gdsYr]: row.f = mod(row.f, run.f, run.taxMode)
        if run.baggageAllowance set: row.baggageAllowance = it; same for excessPerKg, ffpMilesOw/Rt
        if row.owAmount <= 0 or any field < 0: skip(row, "result ≤ 0")                   [REC]
        else save; history(GLOBAL_MODIFY, batch=run.id)
        if run.updateDerivedFares:
           for child in Fare where derivedFromFareId == row.id (recursive, cycle-safe):
              child.amounts = round(row.amounts * child.derivationPct/100); history(DERIVED_UPDATE)
  mod(old, v, SET)    = v
  mod(old, v, ADJUST) = v endsWith '%' ? old*(1+num(v)/100) : old + num(v)      -- old null ⇒ skip that field
  all results rounded to the currency's rounding unit
  the whole run is one transaction; return {matched, modified, created, skipped[], derivedUpdated}  -- p.94 step 14
```
- **Preview Selections (p.99):** shows the counts per component. Its prototype alert reads `Selected: Farebasis:n, Seasons:n, Legs:n, Passengers:n`.
- **[REC] Dry run:** the preview should also run the algorithm without saving and report how many rows would change.

### 2.9 Fares Check rules (p.101, p.102)

| Code | Severity | Rule | Message [REC wording] |
|---|---|---|---|
| FC-01 | ERROR | `owAmount` is missing or ≤ 0 | "OW amount must be greater than zero" |
| FC-01b | WARNING | `rtAmount` is 0 or null [REC: RT 0 means "not filed", so it's a warning rather than an error] | "No RT fare filed (½RT will use OW)" |
| FC-02 | ERROR | `effectiveDate` > `discontinueDate`. The SRS says the effective date "must be before", but same-day validity is allowed [REC] | "Effective date is after discontinue date" |
| FC-03 | ERROR | overlap on the same (route, fare class, currency, PTC) with overlapping season and validity ranges (1.2) | "Overlaps fare #{id} ({from}–{to})" |
| FC-04 | ERROR | a mandatory field is missing: fareClass, season, origin, destination, currency, PTC or OW | "Missing mandatory field: {field}" |
| FC-05 | ERROR | the fare class is INACTIVE | "Fare class {code} is not active" |
| FC-06 [REC] | ERROR | the currency is INACTIVE or has no rate | "Currency {cur} inactive or has no rate" |
| FC-07 [REC] | WARNING | the currency is NR | "Not rated — fare will not be sold" |
| FC-08 [REC] | ERROR | the PTC is inactive, or an airport is inactive in Inventory | "{entity} inactive" |
| FC-09 [REC] | WARNING | no Inventory City Pair exists for the O&D | "No city pair {o}-{d} in Inventory" |
| FC-10 [REC] | WARNING | RT < OW, or RT > 2 × OW | "RT amount outside OW…2×OW" |
| FC-11 [REC] | WARNING | the fare class is broadcast to GDS and the GDS OW amount is null | "GDS fare not set; direct fare will be used" |

The status shown for a fare is the worst severity among its issues.

---

## 3. Processes and validations (with every stated message)

### 3.1 Fares Setup (UC-FAR-01, p.78–82)
1. Select the Departure and the Destination airport. The options are Inventory airports, shown as "IATA – City, Country".
   - If either is missing, the Fare Class selector doesn't load (AF-1).
   - Prototype message: "Please select both departure and destination airports first".
2. Select the Fare Class. The list holds the ACTIVE fare classes [REC: those whose RBD exists in Inventory].
3. The system loads the active season and shows "{Season}: Active Fares" [REC: add a Season selector, GAP-1].
4. Optionally tick "Apply RT coefficient". In the prototype it is checked by default.
5. Use **Add Row** to open a modal:
   - **Leg** — pre-filled with `DEP-DEST`, and can be reversed. If invalid: "Please enter a valid leg".
   - **Currency** and **Passenger Type**, both required.
   - **Effective** and **Discontinue** dates, both optional. The hints read "Leave empty for immediate effect" and "Leave empty for no end date".
   - On success: "New fare added with optional date fields".
6. Edit the row cells in the table.
7. Use **Duplicate on Opposite Leg** to copy rows to the reverse leg with the same dates.
   - The SRS says it copies **all** current rows. The prototype instead requires exactly one selected row ("Please select exactly one fare to duplicate"). **[REC] Copy the selected rows, or all rows when none are selected.**
   - Message "Invalid leg format".
   - When a row already exists, confirm "Fare for {leg} already exists. Replace?".
   - On success: "Duplicated to {leg} with same date validity".
8. Use **Delete Selected** to remove rows.
   - With nothing selected: "No rows selected".
   - Confirm "Delete {n} fare(s)?", then "{n} fare(s) deleted".
   - Deleting a single row: confirm "Delete this fare?", then "Fare deleted".
9. Use **Save All Changes**. Validation (p.78 step 17):
   - OW > 0;
   - currency and passenger type selected;
   - plus the overlap check (FC-03) and the date order check (FC-02) [REC].

   A zero or empty OW highlights the field and blocks the save (AF-2). Success message: "{n} fare(s) saved with effective/discontinue dates".
   **Save semantics [REC]:** the save is transactional and replaces the whole set for (fareClass, season, origin↔destination). Rows missing from the set are deleted, and FareHistory records every change.
10. **Back to Fare Class List** returns without saving. [REC] Ask for confirmation if there are unsaved changes.

### 3.2 View Fares (UC-FAR-02, p.83–88)
- **Filters**, all optional:
  - Period: one season, shown as "dd/mm/yyyy – dd/mm/yyyy : Name";
  - Passenger Type;
  - Fare Basis: fare classes shown as "RBD – Description | Code";
  - Type of Baggage: Weight / Piece;
  - Departure and Arrival: searchable;
  - Currency: "All currency" or a code;
  - Display GDS fares: a checkbox that adds the GDS columns;
  - Results per page: a number, default 1000, range 1–10000.
- **Note** shown above the filters: "* Please fill in at least one filter to speed up the search." If no filter is set, all fares are returned (AF-1). [REC] Return them server-side, paginated.
- **Columns:** Period, Season Start, Season End, Departure, Arrival, Fare Basis, Passenger, Currency, OW, RT, Coupons OW, Coupons RT, Weight, Actions.
- **Pagination:** rows per page of 10, 25, 50 or 100 (default 25); "Showing {a} to {b} of {n} fares"; "Page {x} of {y}"; Prev/Next.
- **Empty states:**
  - initial: "No fares loaded — Apply your search filters above and click Search to view fares.";
  - no result: "No fares found — Try adjusting your search filters." (AF-2).
- **Exports:** .xlsx and .pdf of the current results, with all pages for the filter [REC].
- **Penalties panel**, read-only and owned by the Penalty spec:
  - columns: Class, Flight, Pass. Type, Seasons/Periods, Validity Period, Modification Penalty Type, Modif. Penalties, Refund Penalty Type, Refund Penalties, Currency, Application Type;
  - empty state: "No penalty rules defined for this fare.";
  - buttons: Export PDF and Close.
- **No writes** happen on this screen (post-condition).

### 3.3 Export Fares (UC-FAR-03, p.89–92)
- **Filters**, all multi-select: Period, Fare basis, Passenger type, Departure airport, Arrival airport.
- **Create:**
  - at least one parameter is required: "system prompts to select at least one parameter" (AF-1). [REC] Text: "Select at least one export parameter.";
  - the export runs as a background job with a progress indicator;
  - on success: "Export created successfully".
- **Outcomes:**
  - no matching fares: an empty file plus a notice (AF-2) [REC] "No fares match the selected parameters; an empty file was created.";
  - failure: an error message, and the failure is logged (AF-3).
- **Previously created files:** Date of Creation, Size (byte), Download, and Action (Delete).
  - Download: "Downloaded {name}".
  - Delete: confirm "Delete this exported file?", then "File {name} deleted".
  - Empty list: "No exported files — Click "Create" to generate a new fare export."
- **Reset** clears the filters: "Parameters reset". Files persist until the admin deletes them.

### 3.4 Fares Global Modification (UC-FAR-04, p.93–99)
The algorithm is in section 2.8.
- **Hint shown on the form:** "Please enter the new values. If you do not wish to update all the info, leave the fields empty."
- **Validation:**
  - Currency is required;
  - with no components selected, Apply is disabled and a prompt is shown (AF-1). Prototype: "Please select at least one item";
  - with no values entered, a warning is shown (AF-2). [REC] "Enter at least one value to modify.";
  - with "Create … if they do not exist" unchecked, combinations without a fare are skipped (AF-3).
- **Messages:**
  - success: "Global modification applied successfully!" plus the count (step 14). [REC] "{modified} fares modified, {created} created, {skipped} skipped.";
  - after Reset: "All selections reset".
- **Component pickers:** each list has a Select All checkbox and a selected-count badge.
  - FAREBASIS lists codes such as B2CCUO and B2CCUR.
  - SEASON lists name and period.
  - LEGS lists Inventory city pairs, such as "AUH - DAC".
  - PASSENGER TYPES lists code and description.

### 3.5 Fares Check (UC-FAR-05, p.100–103)
- **Filters**, all optional: Fare Basis (multi), Season, Departure, Arrival, Passenger Type.
- **Run Check** applies section 2.9.
- **Messages:**
  - no matches: "No fares to check" (AF-1);
  - everything passes: "All fares passed validation successfully" (AF-2).
- **Fixing:** clicking an error row opens Fares Setup at that fare. Re-running the check confirms the fix.

### 3.6 Exchange Rate (UC-OTH-01, p.147–154)

**New Currency** asks for Code, Name, Rate and Status. Messages:
- "Please fill in all required fields."
- "Currency code must be 3 characters."
- "Currency code {code} already exists." (AF-1)
- A rate ≤ 0 blocks the save (AF-2). [REC] Message: "Exchange rate must be greater than zero."
- On success: "Currency {code} has been added successfully."

**Edit** keeps the code read-only and allows changes to Name, Rate and Status. On success: "Currency {code} has been updated." The change is written to history with type MANUAL_UPDATE.

**Status toggle:**
- Confirm "Are you sure you want to {activate|deactivate} {code}?"
- Then "Currency {code} has been {activated|deactivated}."
- The change is written to history with type STATUS_CHANGE.
- [REC] BDT can't be deactivated. Deactivating a currency that active fares use gives a warning.

**History dialog:**
- Columns: Date & Time, Old Rate, New Rate, Change Type, Effective Date, Modified By, Status.
- Footer: "Total Records: n".

**Schedule (ROE Schedule Update):**
- The header shows Base Currency "BDT - Bangladeshi Taka", Sale Currency, Current Rate and Last Updated.
- **Add Rate** asks for New Rate*, Effective Date (GMT)* and Effective Time (GMT). Messages:
  - missing values: "Please fill in both rate and effective date.";
  - past date: "Effective date must be in the future.";
  - on success: "Scheduled rate added successfully."
- **Delete a scheduled rate:**
  - confirm "Are you sure you want to delete the scheduled rate {rate} effective from {date}?";
  - then "Scheduled rate deleted successfully."
- **Scheduled Rates table:** Rate, Effective Date (GMT), Created On, Created By, Status, Actions. The empty state reads "No scheduled rates found. Add a new scheduled rate using the form above."
- **Save All Changes:** "All schedule changes saved successfully."

**Export:** "Data exported successfully as CSV file."

### 3.7 Currency Conversion Restrictions (UC-OTH-02, p.155–158)
- **Matrix:** one row per ordered pair, showing "(CODE) Name" for each side and a Restricted checkbox.
- **Navigation:** Search, then Filter / Select All. Pages have 10 rows and Previous/Next controls.
- **Save:** on success, "Currency conversion restrictions saved successfully!" The prototype also auto-saves when the user leaves the page. **[REC] Only an explicit Save persists changes; warn about unsaved changes on leave.**
- **AF-1 [REC rule]** — the save is blocked when either of these holds:
  - every pair BDT→X (X active) is restricted;
  - every pair X→BDT is restricted.

  Recommended message: "BDT conversions cannot be fully restricted."
- **AF-2 [REC rule]** — the system warns before saving when a newly restricted pair (S→D) is in use. In use means some ACTIVE fare filed in S belongs to a market whose airport currency is D. Recommended message: "{S}→{D} is used by {n} active fares. Restricting it will block their pricing in {D}. Continue?"
- **Effect:** the pricing engine raises CONVERSION_RESTRICTED (section 2.6).

### 3.8 Passenger Types (UC-OTH-03, p.159–167)

**Search:**
- filters: free text, Language, Type, Status;
- after a search: toast "{n} passenger types found";
- after Clear: "All filters have been cleared".

**Save validation:**
- IATA code is 3 characters and unique (AF-1). Prototype messages: "IATA Code must be exactly 3 characters" and `IATA Code "{code}" already exists for {language} language`.
- "Designation is required"
- "Language is required"
- "Passenger Type is required"
- % of base price is a number from 0 to 1000 (AF-2). [REC] Message: "% of base price must be between 0 and 1000."
- [REC] "Max age must be ≥ min age."

**Success messages:**
- "Passenger type created successfully!"
- "Passenger type updated successfully!"

**Delete:**
- Confirm "Are you sure you want to delete passenger type "{designation}" ({code})? This action cannot be undone."
- Then `Passenger type "{designation}" deleted successfully`.
- **[REC]** Block the delete with a 409 if fares, rule configurations, tax exemptions or PNRs reference the type, and suggest deactivating it instead.

**Status change:**
- Confirm `Are you sure you want to change the status of "{designation}" ({code}) from {old} to {new}?`
- Then `Passenger type "{designation}" is now {new}`.

**Other actions:**
- History shows "Created/Modified: {date} by {user}".
- Export shows "Data exported successfully as CSV file".
- The form footer has Add Another, Save, New, History and Delete.

### 3.9 Generate ATPCO (UC-ATP-01, p.167–170)
1. **Fares to Generate** previews the count.
   - If Period or Departure is missing: "Please select Period and Airport of Departure".
   - Otherwise: "{count} fares found for generation".
2. **Generate** stages the fares and builds the files.
   - With no fares: "No fares found for selected criteria" (AF-1).
   - On success: "ATPCO files generated successfully!", with "Generated on {timestamp}".
3. **Fares Generated** shows the staged set. If nothing has been generated yet: "No fares have been generated yet".
4. **Cancel Generated Fares** asks "Are you sure you want to cancel all generated fares? This action cannot be undone.", then "Generated fares cancelled successfully!". Per AF-2, Cancel during generation stops the job.
5. **ATPCO XLS File Export** downloads the file.
   - Before generation: "Please generate ATPCO files first before exporting".
   - On success: "ATPCO XLS files exported successfully!", then "Downloading {filename}...".

### 3.10 ATPCO Export (UC-ATP-02, p.171–175)
- **Parameters:**
  - Period* (a season or Custom);
  - Departure and Arrival multi-selects, each with search, Select All and Clear All;
  - Include published fares, default checked;
  - an Export Summary, which reads "No parameters selected" when empty.
- **Create:**
  - Create is disabled until parameters are set (AF-1). Prototype: "Please select a period for the export.";
  - with no airports selected, confirm "No airports selected. Export will include all airports. Continue?";
  - while running, show "ATPCO Export in Progress — Please wait while the ATPCO export file is being generated... This may take a few moments depending on the amount of data.";
  - on success: "ATPCO export file created successfully! File: {name} Size: {size} Added to the list.";
  - on failure: show an error and don't add a file entry (AF-2).
- **Files table:** #, File name, Date of creation, Size (byte), Download, Action. Rows per page are 10, 25 or 50.
- **Delete:** confirm "Are you sure you want to delete this ATPCO export file? This action cannot be undone.", then "File deleted successfully."
- **Other buttons:** Refresh and Clear Parameters.

---

## 4. Export and ATPCO

### 4.1 What is produced

| Feature | SRS format | Prototype | Content |
|---|---|---|---|
| View Fares export | .xlsx, .pdf (p.84) | buttons | The results grid as displayed, plus the GDS columns when that option is ticked |
| View Fares penalties | PDF (p.84) | button | The penalty panel |
| Export Fares | unspecified "downloadable fare data file" (p.89) | `.dat` | All fare rows for the filters |
| Generate ATPCO | XLS (p.168) | 2 × .xlsx (Fares, Taxes) + 1 × .txt (Rules) | Fares for the period and airports |
| ATPCO Export | (implied XLS) | `.xls`, named Publish / dupPublish | Fares for the season and airports. "Include published fares" adds active published fares; the prototype names the file `dupPublishATPCO` when unchecked |
| Exchange Rate list, Passenger Types list | Export (p.153, p.165) | CSV | The grid columns |

**Recommended Export Fares columns** (CSV, UTF-8, ISO dates, `.` as the decimal separator):
`season, seasonStart, seasonEnd, origin, destination, fareClassCode, rbd, cabin, passengerType, currency, ow, rt, yq, yr, gdsOw, gdsRt, gdsYq, gdsYr, baggageUnit, baggageAllowance, excessPerKg, ffpMilesOw, ffpMilesRt, couponsOw, couponsRt, effectiveDate, discontinueDate, status, updatedAt, updatedBy`.
[REC] Use the same columns for a future Import Fares feature, so that export and import round-trip.

**Recommended ATPCO "Fares" sheet** (one row per fare, OW/RT indicator). Confirm with the airline's ATPCO filing agent.

| Column | Source |
|---|---|
| Carrier | `BS` (fare class carrier) |
| Origin, Destination | Fare.origin / destination |
| Fare Class | FareClass.code |
| OW/RT Indicator | 1 = one way (owAmount), 2 = round trip (rtAmount > 0). One row per filed amount |
| Currency, Amount | Fare.currency / amount |
| Passenger Type | PassengerType.iataCode (only when `exportToAtpco` is true) |
| Rule | FareClass.ruleCode |
| Routing | `00000` (any routing) until routings exist |
| Footnote | blank |
| Effective / Discontinue | max(effectiveDate, periodFrom) / min(discontinueDate, periodTo) |
| Travel season | season start/end |
| RBD, Cabin | FareClass |

- **Taxes sheet:** YQ and YR per fare row (YQ = fuel, YR = carrier-imposed).
- **Rules .txt:** a text dump of the rule categories for each fare class. The prototype shows this file, but the SRS doesn't.

### 4.2 Now vs later

| Implement now | Later |
|---|---|
| ExportFile entity plus a background-job runner (reuse the Inventory `background-jobs` pattern), list, download, delete | True ATPCO electronic filing: Record 1/2/3 and category data, footnotes, routing numbers, tariff numbers, and transmission to ATPCO or a filing agent |
| Export Fares → CSV; View Fares → XLSX/PDF | Generate ATPCO "Rules" text file and the Taxes sheet beyond YQ/YR |
| ATPCO Export → one XLSX "Fares" sheet (4.1) with the Publish/dupPublish naming | Generate ATPCO's preview → stage → cancel workflow (keep the API shape, but implement it as a single job first) |
| Passenger-type `exportToAtpco` filter | NUC/IROE conversion for international fare construction (NUC appears in the restriction matrix) |
| | Import of fares from CSV/ATPCO |

---

## 5. Integration points

### 5.1 Inventory (reference data, read-only from Pricing)

| Pricing need | Inventory source | Rule |
|---|---|---|
| Airport pickers (Fares Setup, View/Export Fares, Fares Check, ATPCO) | `GET /operating-airports` → iataCode, name, city, country, countryCode, currency, status | ACTIVE only for new data; label "IATA – City, Country" |
| Currency of a market (default sale currency, filed-currency preference) | `airport.currency` (ISO 4217) | Every airport currency must exist as a Currency. **Fares Check, and a startup check, warn on missing currencies** [REC] |
| Domestic / International | `cityPair.market` (Domestic/International) | Used by Taxes and for display. Point of sale vs ticketing (SITI/SOTO) is decided by country codes |
| Legs list (Global Modification "LEGS (City Pairs)") | `GET /city-pairs` → origin, connection, destination, market, distanceKm, mpm, tpm, ffpMiles | A fare O&D = (origin, destination). A city pair with a `connection` means its coupon count is 2 |
| FFP miles default | `cityPair.ffpMiles` | Fare.ffpMilesOw default |
| Mileage checks (phase 2) | `cityPair.mpm/tpm` | 7.3.3 Mileage Check |
| Fare class RBD | `GET /rbds` → code (1 letter), name, level, status, broadcastToGds | FareClass.rbd must be an ACTIVE RBD. A fare class broadcast to GDS should have GDS amounts (FC-11) |
| SSR codes for PassengerType | `GET /reference/ssr-codes` | |
| Documents at booking | `cityPair.dobMandatory`, `idCardMandatory`, `nationalityMandatory`, `apis` | See 5.2 |
| Proration to legs | the same rule as Inventory `reservations.service.prorate` (by distanceKm, the last leg absorbs rounding) | Pricing prorates to segments; Inventory prorates segments to legs |
| Selling | `POST /holds/{id}/confirm` takes `fares[]` with one `{ADT, CHD, INF}` per segment and a booking `currency` | Sales sends Pricing's per-segment fare + tax, unchanged (backend `booking_sync._fares`) |

**Consistency checks [REC]:**
- When an Inventory airport or RBD is deactivated, the fares that use it fail FC-08 and aren't sold.
- Pricing caches the reference lists with a short TTL and re-checks them on every save.

### 5.2 Passenger documents (derived) [REC, GAP-15]
```
requiredDocs(pax, itinerary) =
   { DOB          if PassengerType.birthDateRequired or any cityPair.dobMandatory }
 ∪ { NATIONALITY  if any cityPair.nationalityMandatory }
 ∪ { ID_CARD      if any cityPair.idCardMandatory }
 ∪ { PASSPORT/APIS if itinerary is International (cityPair.market) or cityPair.apis requires it }
 ∪ { SSR(ptc.ssrCode) auto-added to the PNR, e.g. UMNR, CHML }
```
Sales today gates passport and visa on `isInternationalItinerary`. Keep that check, but source it from `cityPair.market`.

### 5.3 Sales: fare quote API (replaces the dummy formula)

`POST /pricing/quote` (request as in 2.1). Response:
```json
{
  "quoteId": "uuid", "quotedAt": "...Z", "currency": "BDT", "journeyType": "RT",
  "rates": [{"from":"USD","to":"BDT","rate":"110.000000","asOf":"...Z"}],
  "fareComponents": [{ "componentId":"FC1", "origin":"DAC", "destination":"CGP", "segmentIds":["S1"],
       "fareClassCode":"BDCN2RT", "rbd":"A", "fareId":123, "seasonId":7, "pricingType":"HALF_RT",
       "filedCurrency":"BDT", "couponCount":1 }],
  "segments": [{ "segmentId":"S1", "route":"DAC - CGP",
       "passengers":[{ "passengerId":"P1", "type":"Adult", "ptc":"ADT",
           "fare": 9900, "yq": 0, "yr": 0, "tax": 0, "taxes":[], "fareBasis":"BDCN2RT",
           "baggage": {"unit":"KG","allowance":30,"excessPerKg":350}, "ffpMiles": 150 }]}],
  "totals": { "fare": 19800, "tax": 0, "grand": 19800 },
  "errors": []
}
```

**How the response maps onto PNR `fareBreakdown` (Sales):**
- `fareBreakdown = {currency, segments:[{segmentId, route, passengers:[{passengerId, name, type, fare, tax}]}]}` keeps its current shape.
- `fare` = this segment's prorated share of the base fare.
- `tax` = yq + yr + the government taxes from the Taxes module.
- The optional extras (fareBasis, fareId, quoteId, ptc, baggage, ffpMiles, rates) can be added without breaking `BookingManagement` or `booking_sync`.
- Sales `type` values (Adult/Child/Infant) map to ADT/CHD/INF. The backend's `PAX_TYPE` map already does this.

**Replacing code in `pss_sales`:**
- **`src/utils/routePricing.js`:**
  - Drop `getRbdPricing`, `FARE_TIERS`, `ROUTE_DISTANCE_KM` and `RBD_CLASS_MULTIPLIER`, and the constants `TAX_RATE` (0.12), `CHILD_FARE_RATIO` (0.80), `INFANT_FARE_RATIO` (0.10) and `EARLY_BOOKING_DISCOUNT_RATE` (0.03).
  - Replace them with a `quote()` call per itinerary from OneWay/RoundTrip/MultiCity FlightSelection (normal and agency), CartPage and the PassengerDetails screens.
  - Day-price strips and lowest-fare calendars call `GET /pricing/lowest?origin&destination&from&to&rbd?&currency`. That endpoint returns the lowest ADT OW fare per date [REC].
- **`getBaggageAllowanceKg` and `getFareRuleLines`:** take baggage from the quote's `baggage`. Rule text comes from the Rules/Penalty specs.
- **`CURRENCY_CONFIG`:** replace it with `GET /pricing/currencies` → `[{code, name, rate (units per BDT), decimals, roundingUnit, status}]`. **Note that the meaning is inverted:** today `USD.rate = 110` means BDT per USD, while Pricing stores 0.009091 USD per BDT.
  - `formatPrice(amount, currency)` then only formats an amount that is already in the sale currency. It must not divide BDT amounts.
- **Other hard-coded rates to remove:**
  - `utils/baggageOffers.js`, which uses `CURRENCY_CONFIG.USD.rate`;
  - `components/IssueModal.jsx`, which hard-codes 120 BDT/USD and the rate "0.008333". Use `/pricing/convert`, or the rate snapshot from the quote.
- **Currency selector** (`AvailabilityOptions`: BDT, USD, EUR, GBP): list the ACTIVE currencies whose conversion from the filed currencies isn't restricted. The chosen currency becomes `saleCurrency`, and the quote and PNR are stored in it.
- **Existing bug:** `OneWayPassengerDetails` (and the RoundTrip and MultiCity equivalents) set `fareBreakdown.currency = currencyCode` while the amounts are in BDT. With the quote API the amounts are in `quote.currency`, which fixes this.
- **Ticketing:** re-quote with `quoteId` at issuance. If the price changed (because of a fare, rate or validity change), show both amounts and ask the user to confirm [REC].

### 5.4 Pricing API surface (for this area) [REC]

| Endpoint | Purpose |
|---|---|
| `GET/POST/PUT/DELETE /fare-seasons` | Seasons |
| `GET /fares?…filters…&page&size` | View Fares |
| `PUT /fares/sets/{fareClassId}/{seasonId}/{origin}-{destination}` | Save All for one direction. The client sends one set per direction |
| `POST /fares/duplicate-opposite` | Duplicate on Opposite Leg |
| `POST /fares/global-modifications` (+ `?dryRun=true`) / `GET /fares/global-modifications/{id}` | Global modification run and preview |
| `POST /fares/checks` / `GET /fares/checks/{id}` | Fares Check |
| `POST /exports` (kind, parameters) / `GET /exports?kind=` / `GET /exports/{id}/file` / `DELETE /exports/{id}` | Export Fares and ATPCO |
| `POST /atpco/generations` (preview), `POST /atpco/generations/{id}/generate`, `DELETE /atpco/generations/{id}` (cancel) | Generate ATPCO |
| `GET/POST/PUT /currencies`, `GET /currencies/{code}/history`, `GET/POST/DELETE /currencies/{code}/scheduled-rates` | Exchange rates |
| `GET/PUT /currency-restrictions` (bulk) | Restriction matrix |
| `GET/POST/PUT/DELETE /passenger-types`, `PATCH …/{id}/status` | Passenger types |
| `POST /pricing/quote`, `GET /pricing/lowest`, `GET /pricing/currencies`, `POST /pricing/convert` | Sales-facing |

**Error contract:** follow the Inventory pattern of a 400 with a `{field: message}` map, and a 409 for duplicates or for entities that are in use.

---

## 6. Gaps and ambiguities

| # | Issue | Recommended interpretation |
|---|---|---|
| GAP-1 | "Fare Seasons" is in scope (p.10), but no SRS section defines seasons. Fares Setup has no season picker and silently uses the "active season" (p.78 step 7), so fares for a future season can't be entered. | Add the FareSeason entity and CRUD (1.1). Add a Season selector to Fares Setup that defaults to the active season. |
| GAP-2 | The SRS doesn't say whether effective/discontinue dates are sale dates or travel dates. The brief asks for "sale dates". | Season = travel-date window. Fare effective/discontinue = sale (ticketing) date window. The Rule's Sales and Travel Restriction categories add further limits. |
| GAP-3 | The overlap key in p.101 (route-class-currency-pax) leaves out the season. Read literally, rows with empty dates in two seasons would always overlap. | A conflict needs the same key, overlapping seasons **and** overlapping validity ranges. |
| GAP-4 | The RT coefficient is fixed at 2.0 on screen (p.81), but the Rule has a "Round trip coef. %" (p.39) and the View Fares samples use RT = 1.8 × OW. The prototype also makes RT read-only, which contradicts AF-3 ("Admin can override"). | coefficient = 2 × rule RT coef % / 100, defaulting to 2.0. RT stays editable, with an override marker. |
| GAP-5 | Fare basis codes encode the journey type ("…OW" / "…RT", e.g. B2CCUO / B2CCUR, "BDCN 2 RT"), yet every row holds both OW and RT amounts. | Add `journeyType` (OW / RT / BOTH, default BOTH) to FareClass (Fare Class spec). Lookup uses an OW fare class's OW amount and an RT fare class's RT amount. If no RT is filed, ½RT falls back to OW (glossary p.200). |
| GAP-6 | The season used for RT halves is undefined. | Each half uses the season of its own travel date. Make this configurable later (whole pricing unit on outbound date). |
| GAP-7 | "Update derived fares" (p.99) and the fare class "Derived Fare" checkbox (p.27) don't name a parent or a formula. | Add `Fare.derivedFromFareId` and `derivationPct`. A global modification of the parent re-computes its children. |
| GAP-8 | The currency "NR – Not Rated" is undefined. | NR rows are placeholders. They are shown, but never priced or exported, and Fares Check gives a WARNING. |
| GAP-9 | Coupons OW/RT have no definition and are 0 in every sample. | 0 means derive: number of flight coupons, i.e. legs (1, or 2 with a connection); RT = 2 × OW. A stored value overrides. |
| GAP-10 | Baggage: the SRS gives a numeric kg value, the prototype accepts "2 pieces / 30kg", and View Fares filters by Weight/Piece. | Store `baggageUnit` (KG/PC) and a numeric `baggageAllowance`. |
| GAP-11 | The SRS has no rounding rules for fares or conversions (only NUC and taxes at 2 decimals). | Store decimals, rounding unit and mode per currency (BDT unit 1, INR 1, USD/EUR/GBP/AED 0.01, HALF_UP). Round each passenger and component after conversion (2.6). Confirm whether BDT fares should round to 10, as Sales does today. |
| GAP-12 | Rate timing is vague ("from the next calculation cycle"), and the glossary mixes IATA ROE/BSR concepts with a single admin rate. | Use one rate table (the admin rate, applied as BSR) taken at quote time and stored as a snapshot in the quote. Re-quote at ticketing. IROE/NUC belongs to phase 2. |
| GAP-13 | Passenger type uniqueness: the SRS requires a globally unique code, the prototype checks it per language, and the samples repeat ADT/CHD across languages. | Store one PassengerType per code (unique), with a `translations[language] = {description, designation}` table. The language filter searches translations. |
| GAP-14 | "Designation" is described as "Short label (e.g., Mr., Ms.)" (p.166), but the prototype treats it as "Adult/Child/Infant", and Title separately covers Mr./Ms. | Designation = the passenger-type label; Title = the default salutation. |
| GAP-15 | Passenger type "documents" aren't specified beyond "Birth Date Required" and the SSR code. | Derive the required documents (5.2) from the passenger type plus the Inventory city pair flags. Add `requiredDocuments[]` later if Pricing confirms it. |
| GAP-16 | The CCR rule "BDT conversions cannot be fully restricted" is undefined, and the sample has AED→BDT restricted. | Block a save that restricts **all** BDT→X pairs or **all** X→BDT pairs. Individual BDT pairs may be restricted. |
| GAP-17 | Restrictions vs the BDT pivot: does X→Y also check X→BDT and BDT→Y? | No. Only the direct pair is checked; the pivot is arithmetic. Display-only conversion (showing a price in another currency without selling in it) isn't a "fare calculation" and ignores restrictions. |
| GAP-18 | The SRS gives no filed-currency preference when a route has rows in several currencies (7.7 implies sale-country currency, else convert). | Order of preference: sale currency → component-origin airport currency → USD → BDT. Make it configurable. |
| GAP-19 | GDS amounts: an empty value and 0 are indistinguishable in the prototype. | Null means "fall back to the direct amount". An explicit 0 is a real 0 (it is flagged by FC-01 only for OW). |
| GAP-20 | Passenger-type percentage precedence is unstated: the PassengerType has 75% / 10% while the Rule's PTC table has 75% / 25%. | Precedence: explicit fare row → Rule PTC % → PassengerType %. |
| GAP-21 | Duplicate on Opposite Leg: the SRS copies all rows, the prototype copies exactly one selected row. | Copy the selected rows, or all rows when none are selected. Confirm before replacing existing rows. |
| GAP-22 | Export Fares format is unspecified (the prototype uses `.dat`). Generate ATPCO says XLS while its prototype shows XLSX + TXT. ATPCO Export's "Include published fares" has no definition for the unchecked case. | Export Fares → CSV. ATPCO → XLSX "Fares" sheet (+ Taxes). Unchecked = only fares changed since the last export ("dup" = delta) — **confirm with Pricing**. |
| GAP-23 | ATPCO airport lists are hard-coded (DAC, CGP, CXB, ZYL, JSR, RJH, SPD), and Generate ATPCO allows a single departure while ATPCO Export allows several. | Source both lists from Inventory operating airports. Allow multi-select in both screens, and keep the single-value UI on Generate ATPCO if the users want it. |
| GAP-24 | Fares Global Modification asks for a currency, but the prototype field is free text ("US Dollar"). | Use a dropdown of ACTIVE currency codes. |
| GAP-25 | Fares Setup currency and passenger-type options are hard-coded (INR, USD, BDT, NR; AD, CH, INF), and its codes AD/CH differ from the IATA ADT/CHD. | Load the options from active Currencies (+ NR) and active PassengerTypes. Use the IATA code as the key, and treat AD/CH/INF as the regroupment code shown on screen. |
| GAP-26 | Fares Check status uses ERROR/WARNING, but the SRS gives no rule list beyond 5 items. | Use the rule table in 2.9. The rules tagged [REC] are optional extras. |
