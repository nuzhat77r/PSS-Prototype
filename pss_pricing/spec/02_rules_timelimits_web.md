# 02 — Fare Rules, Time Limit Management, Web Classes

Scope: SRS §2.3 Create Rules, §2.4 List of Rules, §2.5 Time Limit Management, §2.6 Web Classes (PDF pages 36–77), checked against §7.3/§7.4 Pricing Business Rules and Workflow (PDF pp.204–209).

Sources and how they're cited:
- **SRS** = `pricing_srs.txt`, cited as `p.N` (the PDF page index; in this range it equals the printed page number).
- **Proto-CR** = `CreateRules.html`. It is the fuller prototype (all categories, defaults, validation).
- **Proto-CR1** = `CreateRules1.html` ("Rules Management"). It is a later redesign of some category forms (Min/Max Stay, Time Limit, Sales Restriction, Travel Restriction).
- **Proto-LR** = `ListOfRules.html`, **Proto-TLM** = `TimeLimitManagement.html`, **Proto-WC** = `WebClasses.html`.
- **ERD** = `Pricing Diagrams_Class Management/ERD of Fare Management.png`.
- **DFD / PFD / UCD / AD** = the Classes Management DFD, process-flow, use-case and activity diagram PDFs/PNGs in the same folder.
- **INV** = PSS Inventory backend (`app/resources/rbds.py`, `app/reservations/service.py`, `app/models/*`, README).
- **SAL** = pss_sales (`backend/app/booking_sync.py`, `src/BookingManagement.jsx`, `src/utils/cartHelpers.js`).

Conventions used throughout:
- Durations are stored as **integer minutes**. The UI's value + unit is converted on save (Minutes ×1, Hours ×60, Days ×1440), and the original unit is kept for display.
- Datetimes are stored in UTC. "Local" means the airport's local time, computed from INV `airports.gmt_offset_hours` / `summer_*`.
- Lists the prototypes enter as comma-separated text (flight numbers, classes, airlines) are stored as **arrays**, normalised to uppercase and trimmed. Flight numbers are compared the way INV does: carrier prefix optional, leading zeros ignored (BS0901 = BS901).

---

## 1. Entities

### 1.1 `FareRule` (rule set, keyed by Carrier + Rule Code)

A rule set is a named bundle of category configurations. Fare classes (fare bases) point to it by `ruleCode` (SRS p.16, p.26; glossary p.195: "Rule Code — A unique code identifying a set of fare rules. Example: BD02").

| Field | Type | Req | Default | Validation / notes | Source |
|---|---|---|---|---|---|
| id | UUID | – | gen | | ERD style |
| carrier | string(2–3), IATA airline code | Y | – (proto prefills `BS`) | Required. Message: **"Carrier is required"** (inline `Carrier is required` + toast). Must be a configured carrier. | p.54, Proto-CR |
| ruleCode | string | Y | – (proto prefills `BD02`) | Required. Message: **"Rule code is required"**. Unique per carrier (see §5.1). Recommended format `^[A-Z0-9-]{1,20}$`, uppercased. Proto-LR samples look like `RULE-ECO-FLX-001`; the glossary example is `BD02`. | p.54, Proto-CR, Proto-LR |
| description | string(≤255) | N | "" | Placeholder: "Enter rule description (optional)". | p.54 |
| name | string(≤120) | Y* | = description, else ruleCode | *The list shows "Rule Name", but no create field exists. Add it (see Gap G1). | p.58, Proto-LR |
| fareType | enum `Economy`,`Business`,`First`,`Promo`,`Corporate` | N | null | List filter only today. Add to the form (G1). | Proto-LR |
| ruleType | enum `Booking`,`Ticketing`,`Penalty`,`Discount`,`Advance`,`Minimum` | N | null | List labels: Booking Rules, Ticketing Rules, Penalty Rules, Discount Rules, Advance Purchase, Minimum Stay. Classification only. | Proto-LR |
| priority | enum `high`,`medium`,`low` | N | `medium` | Sort weight high=3 > medium=2 > low=1. Also used as the engine tie-break (§2.0). | Proto-LR |
| status | enum `active`,`inactive`,`draft` | Y | `draft` on first save without activation, else `active` | See §5.4. | Proto-LR |
| selectedCategories | set<CategoryId> | Y (≥1) | {} | Message: **"Please select at least one rule category"**. | Proto-CR |
| categories | map<CategoryId, CategoryConfig> | – | {} | One config per selected category. Shapes are in §1.2. | Proto-CR/CR1 |
| version | int | – | 1 | Incremented on every save of an active rule. Priced offers and PNR snapshots record `{ruleCode, version}` (§6.3). | recommendation |
| createdAt / createdBy / modifiedAt / modifiedBy | datetime / user | – | auto | "records modified date" (p.36). Every change is traceable (NFR 3.2, p.192). | p.36, p.58, p.192 |

**Category catalogue** (Proto-CR `ruleCategories`; the `required` flags come from the prototype, because the SRS only says "mandatory categories", p.39):

| CategoryId | Card name | Card description | Required | Workflow step(s) (§7.4, p.207–209) |
|---|---|---|---|---|
| `eligibility` | Eligibility (SRS: "Passenger Type & Eligibility") | Passenger type eligibility and pricing | **Yes** | 12 PTC validation, 18 accompanied travel (extension), 22 child discount, 17/29 YQ/YR share |
| `day_time` | Day & Time | Day and time restrictions | **Yes** | 6 |
| `seasonality` | Advance Seasonality Setup | Seasonal and promotional pricing | **Yes** | 6 |
| `flight_application` | Flight Application | Flight number restrictions | No | 2, 3 |
| `min_max_stay` | Min & Max Stay | Minimum and maximum stay requirements | **Yes** | 13, 14 |
| `stopover` | Stopover | Stopover restrictions and charges | No | 8, 17/29 (Q surcharge) |
| `transfer` | Transfer | Transfer rules between flights | No | 8 |
| `combinations` | Combinations | Fare combinability rules | No | 15 |
| `blackouts` | Blackouts | Blackout dates and restrictions | No | 16 |
| `time_limit_management` | Time Limit Management | Booking periods and validity intervals | No | 11 (booking window), post-selection ticketing time limit |
| `sales_restriction` | Sales Restriction | Booking periods and validity intervals | No | 11 |
| `travel_restriction` | Travel Restriction | Operation periods and flight schedules | No | 13 |
| `point_of_sales` | Point of Sales | Sales channel restrictions and filters | No | 9, 11 |
| `tickets` | Tickets | Ticket quantity, pricing, and display rules | No | 26/27 display, PNR size check |
| `ffp` | FFP | Frequent Flyer Program mileage accrual | No | post-pricing output |
| `additional_rules` | Additional Rules | Additional fare rules and options | No | 7 journey type, 13 (Sunday rule) |
| `ticket_endorsement` | Ticket Endorsement | Ticket endorsements and restrictions | No | ticketing output; gates reroute (Sales) |
| `interline` | Interline | Interline agreements and partnerships | No | 15 (carrier combination), ticketing/validating carrier |

Workflow steps with **no category in this area**: 1, 4, 5 (city pair / O&D come from the fare record); 10 (RBD ↔ fare basis, on the fare class); 19–20 (change/refund penalty, owned by Penalty Setup); 21 (HIP/mileage); 23–25 (tour code / agent / other discounts); 28–30. Step 18 (Accompanied travel) has no category at all. See G6.

### 1.2 Category configuration shapes

The field names below are the canonical API names. Prototype ids are given where they differ.

#### 1.2.1 `eligibility` — Passenger Type & Eligibility (p.39, p.54; Proto-CR)
`{ passengerTypes: PassengerTypeRule[] }`

| Field | Type | Req | Default | Validation | Source |
|---|---|---|---|---|---|
| ptc | string(3) code | Y | – | Built-ins: `ADT` (adult), `CHD` (child), `INF` (infant), `INS` (infant with seat), `EXS` (passenger occupying two seats; see G7). Custom codes: uppercased, unique within the rule. Messages: **"Please fill in all required fields"** (CR1: "Please fill all required fields"), **"Passenger code already exists"**. | p.54, Proto-CR |
| name | string | Y | built-in label: "Adult(s)", "Child(ren)", "Infant(s)", "Infant(s) with seat", "Passenger occupying two seats" | Custom placeholder: "e.g., Senior Citizen, Student" (code placeholder "e.g., SRC, STU"). | Proto-CR |
| selected | bool | – | ADT `true`; others `false` until configured; custom `true` | ADT is always shown. A row that isn't selected has its inputs disabled and the type is **not eligible**. Info note: "Select 'Yes' to include passenger type in fare calculations." | Proto-CR |
| basePercent | number 0–500 | Y | ADT 100, CHD 75, INF 25, INS 75, EXS 200, custom 100 | 0 ≤ x ≤ 500 | Proto-CR |
| yqyrPercent (`tax_*`) | number 0–500 | Y | ADT 100, CHD 100, INF 0, INS 100, EXS 200, custom 100 | 0–500 | Proto-CR |
| roundTripCoef (`coef_*`) | number 0–500 | Y | 100 for all | Label "Round trip coef. (% 2*one-way)": RT fare = 2 × OW × coef / 100. | Proto-CR |
| effectiveDate | date | N | null | ≤ discontinueDate | p.54 (missing in proto) |
| discontinueDate | date | N | null | ≥ effectiveDate | p.54 |
| accompaniedBy (extension) | {ptcs: string[], minRatio?: number} | N | INF/INS: `{ptcs:[ADT], minRatio:1}` | See G6. | p.200 "Accompanied Travel", INV "each infant needs an adult" |

The "Add New Passenger Type" modal has: Passenger Type Name*, Passenger Code*, % of base price* (100), % of YQ/YR* (100), Round trip coef.* (100), each min 0 / max 500. Success: **`New passenger type "{name}" added successfully`** (CR1: `New passenger type "{name}" added`). The prototype's Edit button is a placeholder ("Edit functionality for passenger type: {type}").

#### 1.2.2 `day_time` — Day & Time (p.39; Proto-CR)
`{ days: Weekday[], timeWindows: {earliest: "HH:MM", latest: "HH:MM"}[] }`

| Field | Type | Default | Validation |
|---|---|---|---|
| days (`dayMon`…`daySun`) | set Mon–Sun | all 7 checked | ≥1 day |
| timeWindows | list | 1 row. Proto default is **14:01–02:59**; "Add Time Restriction" adds 00:00–23:59 (see G9) | HH:MM. `earliest > latest` means the window crosses midnight. 0 rows = all day. |

#### 1.2.3 `seasonality` — Advance Seasonality Setup (p.39; Proto-CR)
`{ periods: {startDate, endDate, seasonType}[] }`

| Field | Type | Default | Validation |
|---|---|---|---|
| startDate | date | 2026-01-01 | Required. ≤ endDate |
| endDate | date | 2026-06-30 | Required |
| seasonType | enum `seasonal`,`promotional`,`holiday` | `seasonal` | labels Seasonal / Promotional / Holiday |

Validation: ≥1 period, and periods of the same type must not overlap (recommended).

#### 1.2.4 `flight_application` — Flight Application (p.39; Proto-CR)
| Field | Type | Default | Validation |
|---|---|---|---|
| filterType (`flightFilterType`) | enum `eligible` ("Eligible Flights"), `exclude` ("Excluded Flights"), `all` ("All Flights") | `eligible` | |
| flightNumbers | string[] | [] | Required (≥1) when filterType ≠ `all`. Each matches `^([A-Z0-9]{2})?\d{1,4}[A-Z]?$`. Placeholder "Enter flight numbers separated by commas". |

#### 1.2.5 `min_max_stay` — Min & Max Stay (p.39; Proto-CR; Proto-CR1)
Proto-CR is a simple grid with columns Operation Period / Operating Days / Time Restrictions (min/max) / FN 1 / FN 2. Proto-CR1 shows an ATPCO-style record with columns LOC, Zone 1, LOC 2, Zone 2, Family, Type×3, Day, Year, General, ALT General Rule, Tariff, Rule, RTG, GFS FAN, FN 1, FN 2, Sequence (default 5000000), plus the text "TRAVEL FROM LAST STOPOVER MUST COMMENCE NO LATER THAN 12 MONTHS AFTER DEPARTURE FROM FARE ORIGIN" and Find or Create / Browse / Previous / Next. **Build the Proto-CR shape.** Keep the CR1 extra columns as optional ATPCO export metadata (see G10).

`{ rows: StayRow[] }`

| Field | Type | Default | Validation |
|---|---|---|---|
| periodFrom / periodTo | month-day (`DDMMM`, recurring yearly) or full date | `20JAN` / `31DEC` (proto string "20JAN-31DEC") | Required. Parsed from the "From - To" text. |
| operatingDays | enum `Daily`,`Weekdays`(Mon–Fri),`Weekends`(Sat–Sun),`Custom` (+ `customDays` set) | `Daily` | Custom requires ≥1 day |
| minStayDays | int ≥0 | 0 | from "Min/Max" "0/365" |
| maxStayDays | int ≥ minStayDays, ≤ 365 | 365 | 365 = ticket validity (p.202) |
| fn1, fn2 | string (footnote codes) | "0" | Informational / ATPCO footnotes. No evaluation logic. |
| sequence (CR1) | int | 5000000 | ATPCO export only |

#### 1.2.6 `stopover` — Stopover (p.39; Proto-CR)
| Field | Type | Default | Validation |
|---|---|---|---|
| minStopovers | int ≥0 | 0 | ≤ maxStopovers |
| maxStopovers | int ≥0 | 2 | |
| firstStopoverCharge | decimal ≥0 | 0 | |
| stopoverCurrency | ISO-4217 | `USD` (options USD, EUR, GBP, BDT; CR1 has no GBP) | Should come from the currency master |
| additionalStopoverCharge (extension) | decimal ≥0 | = firstStopoverCharge | G11 |

#### 1.2.7 `transfer` — Transfer (p.39; Proto-CR)
| Field | Type | Default | Validation |
|---|---|---|---|
| allowDirect (`transferDirect`) | bool | true | label "Direct Transfer" |
| allowMultiLeg (`transferMultiLeg`) | bool | false | "Multi-leg Transfer" |
| allowConnecting (`transferConnecting`) | bool | false | "Connecting Transfer" |
| maxTransfers | int ≥0 | 2 | |
| arrivalFlights | string[] | [] | Label "Define Arrival Flight", hint "Enter flight numbers separated by commas", placeholder "e.g., BS101, BS102, BS103". Same flight number format as §1.2.4. |

#### 1.2.8 `combinations` — Combinations (p.39; Proto-CR)
| Field | Type | Default | Validation |
|---|---|---|---|
| combinability | enum `fully_combinable`,`partially_combinable`,`non_combinable` | `fully_combinable` | |
| combinableClasses | string[] (fare class / RBD codes) | [] | Placeholder "e.g., B, C, D, E". Required when `partially_combinable`. |
| nonCombinableClasses | string[] | [] | Placeholder "e.g., F, J, P". Must not intersect combinableClasses. |
| geoScope (extension) | {locations, zones, cities, airports}[] | [] | The SRS text asks for "location, zone, city, airport combination rules" (p.39), but no prototype field exists. See G12. |

#### 1.2.9 `blackouts` — Blackouts (p.39 "date ranges"; Proto-CR single range)
`{ periods: {startDate, endDate, type}[] }`. Make it a list, as the SRS says "ranges" (plural).

| Field | Type | Default | Validation |
|---|---|---|---|
| startDate / endDate | date | empty | Both required, start ≤ end |
| type | enum `RI` (Restricted), `BO` (Blackout), `HO` (Holiday), `PS` (Peak Season) | `RI` | CR1 has no `PS` |

#### 1.2.10 `time_limit_management` (rule-level time limit) (p.39 "from/to units, before/after flight"; Proto-CR; Proto-CR1)
The two prototypes differ:
- Proto-CR, "Time Limit Management per class / Booking period before flight": Booking Window Start (days) = 1000, Booking Window End (days) = 30, Ticketing Time Limit (hours) = 2, plus channel checkboxes Back Office, Front Office, Extranet Agency, GDS (all unchecked by default).
- Proto-CR1: the same band table as the TLM screen (§1.3), with the text "Rules will apply to selected Fare Basis and PRBD combinations".

**Canonical shape (supports both):**
```
{ bookingWindow: { startMinutesBeforeDeparture: int (default 1000 d), endMinutesBeforeDeparture: int (default 30 d) },  // advance-purchase / sale window
  bands: TimeLimitBand[]   // §1.3.2, the default bands for every fare class using this rule; may be empty
}
```
Proto-CR's single-value form maps to bands as follows: for each checked channel, one band `{from: bookingWindow.start, to: bookingWindow.end, afterBooking: ticketingLimit×60, beforeFlight: 0}`.

Validation:
- start > end ≥ 0.
- Band validation as in §1.3.2.

#### 1.2.11 `sales_restriction` — Sales Restriction (Proto-CR "Booking periods"; Proto-CR1)
`{ periods: SalesPeriod[], bookingHours?: {start:"HH:MM", end:"HH:MM"}, applyLocalTime: bool }`

| Field | Type | Default | Validation | Source |
|---|---|---|---|---|
| periods[].startDate | date (+ startTime, CR1) | 2026-01-20 (00:00) | required | CR, CR1 |
| periods[].endDate | date (+ endTime, CR1) | 2026-12-31 (23:59) | ≥ start | CR, CR1 |
| periods[].advanceBookingDays | int ≥0 | 0 | CR only. Advance purchase. | CR |
| bookingHours.start / end | time | 00:00 / 23:59 | "Booking Start Time"/"Booking End Time". Crosses midnight if start > end. | CR |
| applyLocalTime | bool | false | "Apply Local Time" | CR |

The rows are added with the "Add More" button.

#### 1.2.12 `travel_restriction` — Travel Restriction / Operation Periods (Proto-CR single row; Proto-CR1 multiple rows "Add More Row")
`{ periods: {effectiveFrom, effectiveTo, days: Weekday[], earliestDeparture:"HH:MM", latestDeparture:"HH:MM"}[] }`

Defaults: 2026-01-20 → 2026-12-31, all days, 00:00–23:59.

Validation:
- from ≤ to.
- ≥1 day.

Note that Proto-CR's collector reads the wrong inputs (`querySelector('input[type="date"]:first-child')`), so the backend must not rely on the prototype's payload.

#### 1.2.13 `point_of_sales` — Point of Sales (Proto-CR; Proto-CR1 has no filterType)
| Field | Type | Default | Validation |
|---|---|---|---|
| filterType | enum `eligible`,`excluded`,`all` | `eligible` | |
| countries | ISO-3166 alpha-2[] | [] | placeholder "e.g., US, BD" |
| cities | IATA city/metro code[] | [] | "e.g., NYC, DAC" (INV `metro_cities`, `airports.city`) |
| airports | IATA airport[] | [] | "e.g., JFK, DAC" (INV `airports`) |
| zones | string[] | [] | "e.g., Zone1". Zone master is not defined (G13). |
| areas | string[] | [] | "e.g., North America" |
| onlyCashCustomers | bool | false | "Only for cash down customers" |
| paymentWithECoupons | bool | false | "Payment with e-coupons" |
| exceptionValue (`exceptionField`) | int ≥0, step 1 | null | "(Numeric only)". Meaning undefined (G14). |

Validation: when filterType ≠ `all`, at least one location list must be non-empty.

#### 1.2.14 `tickets` — Tickets
| Field | Type | Default | Validation |
|---|---|---|---|
| ticketType | enum `eticket` ("E-ticket only"), `paper` ("Paper ticket"), `both` | `eticket` | |
| maxTicketsPerPnr | int 1–99 | 9 | |
| priceDisplay | enum `inclusive` ("Inclusive of taxes"), `exclusive` ("Exclusive of taxes"), `separate` ("Show taxes separately") | `inclusive` | CR1 has no `separate` |
| receiptRequired | enum `no`,`yes`,`optional` | `no` | CR1 has no `optional` |

#### 1.2.15 `ffp` — FFP
| Field | Type | Default | Validation |
|---|---|---|---|
| mileageAccrualRatePct | int 0–1000 | 100 | |
| businessClassMultiplier | decimal ≥0, step 0.1 | 1.5 | |
| firstClassMultiplier | decimal ≥0, step 0.1 | 2.0 | |

#### 1.2.16 `additional_rules` — Additional Rules
| Field | Type | Default |
|---|---|---|
| oneWayAllowed | bool | true |
| openJawAllowed | bool | false |
| allowMulticity | bool | false |
| openJawType | enum `single`,`double` (radio) | `single` |
| sundayRule | bool | true |
| cancelReturnIfNoShow | bool | true |

Validation: openJawType is relevant only when openJawAllowed is set.

#### 1.2.17 `ticket_endorsement`
| Field | Type | Default | Validation |
|---|---|---|---|
| endorsementText | string (≤ 147 chars, the IATA endorsement box) | "Non Endorsable / Non Re-Routable / Valid on BS" | |
| rerouting | enum `allowed`,`not_allowed`,`with_restrictions` | `not_allowed` | |

#### 1.2.18 `interline`
| Field | Type | Default | Validation |
|---|---|---|---|
| interlineAllowed | enum `yes`,`no`,`restricted` | `yes` | |
| partnerAirlines | airline code[] | [] | Required if `restricted`. Placeholder "e.g., AA, BA, LH". |
| ticketIssuance | enum `own_carrier` ("Own Carrier Only"), `any_partner`, `specified_partners` | `own_carrier` | |
| issuingAirlines | airline code[] | [] | Required if `specified_partners` |
| allowInterlineBsp | bool | true | |
| allowInterlineArc | bool | true | |

Info note: "Configure interline agreements with partner airlines. These settings control which airlines can issue tickets and handle settlements."

### 1.3 Time Limit Management (screen §2.5, p.62–69; Proto-TLM; ERD; DFD/PFD/UCD/AD)

#### 1.3.1 Scope selection (screen filters, p.62)
| Field | Type | Req | Notes |
|---|---|---|---|
| fareBasisIds | multi-select of fare classes/fare bases, with "Select All Fare Basis" | N | Option label format: `"{RBD} - {fare family name} \| {fare basis code} {OW/RT}"`, e.g. "B - Economy Flex \| BDMV OW". Display: "Select Fare Basis…" / "{n} Fare Basis selected" / "All Fare Basis selected". |
| prbdCodes | multi-select of RBD letters, with "Select All PRBD" | N | e.g. "B - Economy Flex". The source is INV RBDs (DFD "External: Inventory PRBD"). |
| channel | enum `all` (All Channels), `backoffice`, `frontoffice`, `extranet` (Extranet Agency), `gds` | N | SRS lists "Extranet, Agency" (G16). `all` writes the rows to all four channels. |
| Current Selection Summary | display | – | "Fare Basis ({n} selected):" and "PRBD ({n} selected):" chips with remove. Empty: **"No items selected. Please select Fare Basis and/or PRBD above."** |

#### 1.3.2 `TimeLimitBand` (rule row; same semantics as INV RBD bands)
| Field | Type | Req | Default (Add Rule) | Validation | Source |
|---|---|---|---|---|---|
| id | UUID | – | | | |
| scope | {fareBasisId?, prbdCode?, ruleId?} | Y | from selection | Exactly one scope tuple per stored row (see §1.3.3). | p.66 step 13 |
| channel | enum `backOffice`,`frontOffice`,`extranetAgency`,`gds` | Y | from filter | INV `CHANNELS` | INV rbds.py |
| fromMinutes (FROM value + unit) | int ≥0 | Y | "" + Days | Units Minutes/Hours/Days (Proto-TLM lists Days, Hours, Minutes). **fromMinutes > toMinutes**: "From" is further from departure (G15). | p.62, INV |
| toMinutes (TO value + unit) | int ≥0 | Y | "" + Days | | |
| afterBookingMinutes (AFTER BOOKING) | int >0 | Y | "" | SRS: "Hours/days after booking that rule becomes effective". The prototype stores free text such as "24 Hours", so store value + unit. Must be > 0 (INV). | p.62, INV |
| beforeFlightMinutes (BEFORE FLIGHT) | int ≥0 | Y | "" | Must be < toMinutes, or exactly 0 when toMinutes = 0 (INV rule) | p.62, INV |
| status | enum `active`,`inactive` | Y | `active` | Inactive bands are ignored by the evaluator | p.62 |
| templateId | UUID nullable | N | null | Provenance when loaded from a template (ERD `TIME_LIMIT_FOR_FB.template_id`) | ERD |

**Validation, per scope + channel, over the active rows.** These are INV's rules, and the messages are reused verbatim:
1. All values are whole numbers ≥ 0 → "All values must be whole numbers ≥ 0".
2. From/To required → **"Rule {i}: From and To values are required"** (Proto-TLM, shown as "Please fix the following errors:\n\n…").
3. FROM must be further from departure than TO → SRS AF-2 says "If FROM value is greater than TO value, system shows a validation error". Recommended message: `"From" must be further from departure than "To"` (INV); see G15.
4. After booking > 0 → `"After booking" must be greater than 0`.
5. Cut-off inside the band: `Cut-off before departure ({d}) must be shorter than this band's end ({d}), or tickets would be due at once`. When to = 0: `Cut-off before departure ({d}) must be 0 in the band that ends at departure, or tickets would be due at once`.
6. No overlap: `Overlaps the {from – to} band`.
7. Contiguous: `Leaves a gap after the {from – to} band: bands must be contiguous, so "From" should be {d}`.

Prototype seed rows (Proto-TLM / CR1), which also make a good default template:

| FROM | TO | AFTER BOOKING | BEFORE FLIGHT | STATUS |
|---|---|---|---|---|
| 1000 d | 30 d | 24 h | 48 h | active |
| 30 d | 14 d | 12 h | 24 h | active |
| 14 d | 7 d | 6 h | 12 h | active |
| 7 d | 3 d | 3 h | 6 h | inactive |
| 3 d | 0 d | 1 h | 3 h | active |

Note: under INV rule 5 the last row (to = 0, before flight = 3 h) fails ("must be 0 in the band that ends at departure"). The prototype data is illustrative only.

#### 1.3.3 Storage / ERD reconciliation
- The ERD `TIME_LIMIT_FOR_FB(fare_basis_id, template_id?, booking_before_flight_mins, ticketing_bo_mins, ticketing_fo_mins, ticketing_extranet_mins, ticketing_gds_mins)` is a **flattened single-band** form: one booking cut-off plus one "ticketing before flight" value per channel. The UCD names them "Ticketing Before Flight – BO/FO/Extranet/GDS".
- The SRS/prototype band table is a strict superset of it.
- **Recommendation: store bands (`TIME_LIMIT_BAND` rows keyed by scope + channel).** Expose the ERD shape as a derived/"simple mode" view: `booking_before_flight_mins` = the smallest `toMinutes` across bands (the booking cut-off), and `ticketing_{ch}_mins` = the `beforeFlightMinutes` of the band containing that cut-off for that channel.
- A simple-mode save writes one band per channel: `{from: <rule bookingWindow.start or 1 440 000>, to: booking_before_flight_mins, afterBooking: <= from>, beforeFlight: ticketing_{ch}_mins}`. Here afterBooking = "no after-booking limit", i.e. a large value such as `from`.
- Scope tuple: `(fareBasisId, prbdCode)` with either side nullable, but not both. Saving with FB set {F} × PRBD set {P} writes rows for every (f, p) pair. FB only writes (f, null); PRBD only writes (null, p) ("Saves rules for all selected Fare Basis / PRBD combinations", p.66 step 13).

#### 1.3.4 `TimeLimitTemplate` (p.63, p.69; ERD `TIME_LIMIT_TEMPLATE`)
| Field | Type | Req | Notes |
|---|---|---|---|
| id | UUID | | |
| name | string(≤80), unique | Y | "Template Name" |
| description | string | N | |
| bands | TimeLimitBand[] without scope (channel kept) | Y (≥1) | Same validation as §1.3.2. ERD flat fields are derived as in §1.3.3. |
| rulesCount | int (derived) | – | "RULES COUNT" |
| lastUpdated (`updated_at`) | datetime | – | "LAST UPDATED" |
| createdAt | datetime | – | |

Templates tab: columns TEMPLATE NAME, DESCRIPTION, RULES COUNT, LAST UPDATED, ACTIONS (View / Edit / Delete). Buttons: "Create New Template", "Load Selected Template". Template search filters (DFD/AD): name, fare basis (the templates that are linked to that fare basis via `templateId`).

### 1.4 Web Class (§2.6, p.71–77; Proto-WC; ERD `WEB_CLASS`, `WEB_CLASS__FARE_BASIS_CLASS`, `WEB_CLASS__PROMO`, `PROMOTIONAL_CODE`)

#### 1.4.1 `WebClass`
| Field | Type | Req | Default | Validation / notes | Source |
|---|---|---|---|---|---|
| id | UUID | | | | ERD |
| brandCode (extension) | string | Y | slug of heading | Stable key across languages (G19) | rec. |
| language | enum `English`,`Bengali`,`Arabic`,`French` | Y | `English` | NFR 3.5 (p.193). The list filter in Proto-WC has only English and Bengali. | p.75 |
| heading (`name`) | string(≤60) | Y | "" | "Display name shown to customers in the IBE"; placeholder "Enter heading" | p.75 |
| position ("Order of display in the list") | int ≥1 | Y | "" | Lower number = displayed first. Conflict with another web class at the same position (same language) → **warning "position conflict"** (AF-3). | p.75, p.73 |
| displayColor | color #RRGGBB | N | – | "Customize display color". Proto has two pickers (#ffffff, #000000), which are effectively bg/font. | p.75 |
| backgroundColor | color | N | #ffffff | | p.75 |
| fontColor | color | N | #000000 | | p.75 |
| passengerTypes | set {`ADT`,`CHD`,`INF`,`SRC` (Senior),`STU` (Student)} | Y (≥1) | {ADT} | SRS: Multi-select. Proto: single select. | p.75 |
| displayInFrontOffice | bool | N | **true** | "Display web class in Front Office" (IBE) | p.76 |
| displayBanner | bool | N | false | "Add banner" | p.76 |
| warningMessage | {enabled bool, text string} | N | disabled, "" | "Display a warning message when selecting". Shown as a popup when the customer selects a fare of this class. Text required if enabled. | p.76 |
| dcsText | {enabled bool, text string(≤20)} | N | disabled, "" | "Text automatically transmitted to DCS". SRS: a toggle that "sends web class label"; proto: free text (e.g. `ECO-NIL`). If enabled with empty text, the heading is sent. | p.76 |
| displayInBackOffice | bool | N | false | | p.76 |
| displayInExtranet (extension) | bool | N | = displayInFrontOffice | G18 | rec. |
| status | enum `active`,`inactive` | Y | `active` | Shown in the list but not on the form (G20) | p.75 |
| promoCodes | WebClassPromo[] | N | [] | ERD m:n. UI: single "Related Promotional Code". | p.76, ERD |
| additionalInfoTitle | string | N | "" | "Title" (proto) | Proto-WC |
| additionalInfo | AdditionalInfoLine[] | N | 1 blank row | | p.76 |
| fareClasses | WebClassFareClass[] | **Y (≥1)** | – | Error: **"Please select at least one fare class"** (AF-2). **Missing from Proto-WC.** | p.72, p.76 |
| createdAt/updatedAt/By | | | | | ERD |

#### 1.4.2 `WebClassPromo` (`WEB_CLASS__PROMO` + `PROMOTIONAL_CODE`)
| Field | Type | Req | Notes |
|---|---|---|---|
| promoCode | string | N | "Promo code associated with this web class"; placeholder "Enter code". Validated against the promotion system / Tour Code master when one exists (DFD "optional promo validation"). |
| validityBegins | date | Conditional | Required when promoCode is set |
| validityEnds | date | Conditional | Required when promoCode is set; ≥ validityBegins |

#### 1.4.3 `AdditionalInfoLine`
| Field | Type | Notes |
|---|---|---|
| icon | enum `baggage` 🛄, `meal` 🍽️, `wifi` 📶, `seat` 💺, `cancel` ❌ (Cancellation) | "Select icon" = none |
| description | string | e.g. "1 x 23kg baggage included" |
| customText | string | proto "Customize" column |
| order | int | row order |

#### 1.4.4 `WebClassFareClass` (`WEB_CLASS__FARE_BASIS_CLASS`, `FARE_BASIS_CLASS(name, display_order)`)
| Field | Type | Notes |
|---|---|---|
| webClassId | FK | |
| fareClassId | FK → fare class / fare basis (other spec) | |
| displayOrder | int | Order within the brand, used for tie-breaks (ERD `display_order`) |

Constraint (recommended): within one language and channel, a fare class belongs to **at most one active web class**. Otherwise the same fare would appear in two brand columns.

---

## 2. Rule semantics (engine evaluators)

### 2.0 Evaluation framework

**Pricing request context** (the input to every evaluator):
```
PricingContext {
  carrier                       // validating/plating carrier requested
  channel: BO | FO | WEB | MOBILE | AGENCY | GDS        // Sales/INV channel codes
  pos: { country, city, airport, agencyId?, officeId? } // see §2.13
  bookingTimeUtc                // "now" for a new sale; original sale time for re-pricing of existing tickets
  journey: { segments: Segment[], journeyType, fareComponents: FareComponent[], pricingUnits: PricingUnit[] }
  passengers: { id, ptc, dateOfBirth? }[]
  pnrPassengerCount, pnrTicketCount
  formOfPayment?: CASH | CARD | INVOICE | ECOUPON | ...
  promoCode?
}
Segment { marketingCarrier, operatingCarrier, flightNumber, origin, destination,
          depUtc, arrUtc, depLocal, arrLocal, rbd, cabin, legs[] }
FareComponent { id, fareBasis, ruleId, origin, destination, segments[], direction: OUT|IN }
```
Stopover vs transfer: at each intermediate point between consecutive segments, `ground = next.depLocal − prev.arrLocal` computed in the same airport's local time. **Stopover** if ground > 24 h, else **Transfer** (SRS p.203).

Journey type (workflow step 7; SRS p.201):
- **OW**: last destination ≠ first origin, and no return component.
- **RT**: back to origin, exactly 2 fare components, and the turnaround is the same point both ways.
- **CT**: back to origin by a circular route that isn't RT.
- **OJ**: the outbound destination ≠ the inbound origin (turnaround open jaw), or the inbound destination ≠ the outbound origin (origin open jaw). Single OJ = one of the two differs; Double OJ = both differ.
- **Multicity**: more than 2 fare components that are not a CT.

**Evaluator contract:**
```
evaluate(category, config, fareComponent, ctx) -> Result {
  status: PASS | FAIL,
  reasonCode, message,                 // e.g. FLIGHT_NOT_ELIGIBLE "Fare not valid on BS141"
  effects: {                           // only when PASS
     surcharges?: {code:'Q'|'YQ'|'YR', amount, currency, perPax:bool}[],
     paxFareFactors?: {ptc: {base%, yqyr%, rtCoef%}},
     ticketTimeLimitUtc?, endorsement?, ticketing?: {...}, ffpMiles?, postBookingFlags?: {...}
  }
}
```
- A category that is **not selected** on the rule imposes no restriction (PASS).
- A FAIL in any category means **"fare not applicable"** for that fare component. The engine then tries the next candidate fare (the next RBD / fare class).
- Evaluation order follows §7.4.2. Categories are evaluated per **fare component** unless stated otherwise.
- Tie-break between equally priced applicable fares: lower web-class position, then rule `priority`, then fare class level.
- Inactive or draft rules are never used. A fare class whose rule is inactive is not applicable.
- Re-pricing for **reissue / reroute** uses the rule `version` captured on the original ticket for the used/old part, and current rules for the new part. Sales already freezes the penalty "to the fare rule captured on the ORIGINAL booking" (SAL BookingManagement.jsx:689).

### 2.1 Flight Application (steps 2–3)
Inputs: fareComponent.segments[].flightNumber/marketingCarrier; config.filterType, flightNumbers.
```
norm(fn) = carrier + int(number) + suffix   // carrier defaults to the rule's carrier when omitted
S = { norm(f) for f in config.flightNumbers }
for seg in fc.segments:
    hit = norm(seg.marketingCarrier + seg.flightNumber) in S
    if filterType == 'eligible' and not hit: FAIL("FLIGHT_NOT_ELIGIBLE")
    if filterType == 'exclude'  and hit:     FAIL("FLIGHT_EXCLUDED")
PASS   // filterType 'all' always passes
```
Rule: every flight of the component must qualify.

### 2.2 Day & Time (step 6)
Input: the **departure** of the fare component's first segment, in origin local time. (§7.3.2 says "departure and arrival must meet…"; arrival isn't configurable here, so only departure is checked.)
```
d = fc.segments[0].depLocal
if weekday(d) not in config.days: FAIL("DAY_NOT_PERMITTED")
if config.timeWindows empty: PASS
t = time(d)
inWin(w) = (w.earliest <= w.latest) ? (w.earliest <= t <= w.latest)
                                    : (t >= w.earliest or t <= w.latest)   // crosses midnight
PASS if any(inWin(w) for w in timeWindows) else FAIL("TIME_NOT_PERMITTED")
```
Boundaries are inclusive, at minute precision.

### 2.3 Advance Seasonality (step 6)
Input: the travel date = the **outbound** fare component's first departure date (local). For an inbound component, use that inbound component's own first departure date (season by direction).
```
date = date(fc.segments[0].depLocal)
match = [p for p in periods if p.startDate <= date <= p.endDate]
if not match: FAIL("OUT_OF_SEASON")
effects.seasonType = highest-precedence of match (holiday > promotional > seasonal)
PASS
```
`seasonType` doesn't change pass/fail. Fares Setup uses it to select a seasonal fare amount, and it is reported (G8).

### 2.4 Min & Max Stay (steps 13–14)
Applies only when the pricing unit has a return (RT, CT, OJ). OW → PASS.
```
out = pricingUnit.firstDepartureLocal (date) from fare origin
ret = departure (local) of the first segment of the inbound/return fare component from the turnaround / last stopover
row = first r in rows where out in recurringRange(r.periodFrom, r.periodTo) and weekday(out) in days(r.operatingDays)
if row is None: PASS            // no row governs this date
stay = dateDiffDays(out.date, ret.date)
if stay < row.minStayDays: FAIL("MIN_STAY_NOT_MET")
if stay > row.maxStayDays: FAIL("MAX_STAY_EXCEEDED")   // the max also mirrors the CR1 text: travel from the last stopover must start ≤ 12 months after departure
PASS
```
`recurringRange` with month-days wraps over the year end when from > to.

### 2.5 Stopover (steps 8, 17)
Scope is the pricing unit (journey), as in ATPCO practice.
```
stops = [p for p in intermediatePoints(pricingUnit) if ground(p) > 24h]
n = len(stops)
if n < minStopovers: FAIL("MIN_STOPOVERS_NOT_MET")
if n > maxStopovers: FAIL("MAX_STOPOVERS_EXCEEDED")
for i, p in enumerate(stops):
    amt = firstStopoverCharge if i == 0 else additionalStopoverCharge  // (G11)
    if amt > 0: effects.surcharges += {code:'Q', amount: amt, currency: stopoverCurrency, perPax: true, point: p}
PASS
```
The Q surcharge is applied to every passenger who occupies a seat. Lap infants (INF) are exempt unless G11 decides otherwise. The amount is converted to the selling currency with the Exchange Rate module.

### 2.6 Transfer (step 8)
```
transfers = [p for p in intermediatePoints(fc) if ground(p) <= 24h]
if len(transfers) > maxTransfers: FAIL("MAX_TRANSFERS_EXCEEDED")
for p in transfers:
    kind = 'direct'     if prev.flightNumber == next.flightNumber   // through/multi-leg flight, same FN (INV multi-leg Flight)
         = 'connecting' otherwise                                   // change of flight (INV ConnectingFlight)
    if kind=='direct' and not allowDirect: FAIL("TRANSFER_TYPE")
    if kind=='connecting' and not allowConnecting: FAIL("TRANSFER_TYPE")
    if arrivalFlights and norm(prev.flightNumber) not in arrivalFlights: FAIL("ARRIVAL_FLIGHT_NOT_PERMITTED")
if len([p for p in transfers if kind(p)=='connecting']) > 1 and not allowMultiLeg: FAIL("MULTI_LEG_NOT_PERMITTED")
PASS
```
- "Multi-leg Transfer" is read as permission for **more than one** connection in a component (G17).
- Minimum and maximum connection times are **not** part of the rule. INV `connecting_flights.min/max_connection_minutes` owns them, and Sales only offers published connections.

### 2.7 Combinations (step 15)
Inputs: all fare components in the journey/pricing unit, each with its fareBasis/RBD and the rule's combinability. Apply this to each pair (A, B) of distinct fare components where A uses this rule:
```
cls(B) = B.fareClassCode (also try B.rbd)
if cls(B) in A.nonCombinableClasses: FAIL("NOT_COMBINABLE_WITH:"+cls(B))
switch A.combinability:
  non_combinable:        if B.fareBasis != A.fareBasis: FAIL("NON_COMBINABLE")   // a component may be paired only with itself (RT halves of the same fare)
  partially_combinable:  if cls(B) not in A.combinableClasses and B.fareBasis != A.fareBasis: FAIL("NOT_IN_COMBINABLE_LIST")
  fully_combinable:      ok
```
- Both directions must pass, so the most restrictive rule wins.
- Interaction with INV `rbds.combinability` (NOT_APPLICABLE, NOT_COMBINABLE, FULLY_COMBINABLE, PARTIALLY_COMBINABLE, COMBINATION_ONLY): apply both, and FAIL if either fails. `COMBINATION_ONLY` (INV) means the RBD can't be sold standalone, i.e. FAIL when the journey has a single fare component.

### 2.8 Blackouts (step 16)
```
for seg in fc.segments:
    for b in periods:
        if b.startDate <= date(seg.depLocal) <= b.endDate:
            FAIL("BLACKOUT_"+b.type, f"Fare not available for travel {b.startDate}–{b.endDate}")
PASS
```
All four types block travel, consistent with the glossary definition "Blackout Period — a period during which a fare is not available for travel" (p.200). The type is a classification shown in messages and reports (G8). If the business wants HO/PS to apply a surcharge instead, that becomes a separate surcharge rule (Taxes & Penalties).

### 2.9 Time Limit Management, rule category (step 11 + post-selection)
**(a) Booking window / advance purchase.** This is pass/fail:
```
mins_out = (fc.segments[0].depUtc - ctx.bookingTimeUtc) in minutes   // for the journey: use the FIRST departure
if not (bookingWindow.end <= mins_out <= bookingWindow.start): FAIL("OUTSIDE_BOOKING_WINDOW")
```
**(b) Ticketing time limit.** This is an effect, computed once for the whole priced offer (§3.3).

### 2.10 Sales Restriction (step 11)
```
tz = applyLocalTime ? tz(ctx.pos.airport or ctx.pos.city or journey origin) : carrier base tz (Asia/Dhaka)   // G21
bt = ctx.bookingTimeUtc converted to tz
p = any period with start <= bt <= end    (CR1: date+time bounds; CR: whole days, start 00:00 / end 23:59)
if none: FAIL("NOT_ON_SALE")
if p.advanceBookingDays > 0 and (date(firstDepartureLocal) - date(bt)) < p.advanceBookingDays: FAIL("ADVANCE_PURCHASE")
if bookingHours and not inWindow(time(bt), bookingHours): FAIL("OUTSIDE_BOOKING_HOURS")   // crosses midnight if start > end
PASS
```

### 2.11 Travel Restriction (step 13)
Every segment of the fare component must fall in a period. ("Operation periods" means when travel may occur.)
```
for seg in fc.segments:
   d = seg.depLocal
   ok = any(p.effectiveFrom <= date(d) <= p.effectiveTo and weekday(d) in p.days
            and inWindow(time(d), p.earliestDeparture, p.latestDeparture) for p in periods)
   if not ok: FAIL("TRAVEL_DATE_RESTRICTED")
PASS
```
Day & Time (§2.2) applies to the component's departure only; Travel Restriction applies to every segment.

### 2.12 Passenger Type & Eligibility (steps 12, 18, 22, 17)
```
types = {t.ptc: t for t in passengerTypes if t.selected and active(t, ctx.bookingTimeUtc.date)}
       // active: effectiveDate <= saleDate <= discontinueDate (NFR 3.4); G22 discusses sale vs travel date
for pax in ctx.passengers:
    ptc = derivePtc(pax)      // ADT >= 12y, CHD 2–11y, INF < 2y at commencement of travel (p.201–202); INS/EXS/custom by explicit request
    if ptc not in types: FAIL for this pax  -> engine prices this pax with another fare or rejects the offer
    f = types[ptc]
    paxBase   = round(adultBase * f.basePercent / 100)       // adultBase = filed fare amount for the component
    paxYQYR   = round(adultYQYR * f.yqyrPercent / 100)
    if pricingUnit is RT and fare filed OW:
        paxBase = round(2 * paxBase * f.roundTripCoef / 100)  // "(% 2*one-way)"
// accompanied travel (step 18, extension):
for t in types with accompaniedBy: require count(pax with ptc in t.accompaniedBy.ptcs) * minRatio >= count(pax with ptc == t.ptc) else FAIL("ACCOMPANIMENT_REQUIRED")
```
- Rounding follows the currency rules (Exchange Rate module).
- Child/infant discount (step 22) **is** the basePercent < 100. No separate discount is applied on top unless a Tour Code or other discount applies.

### 2.13 Point of Sales (steps 9, 11)
POS determination (step 9). The order of precedence:
1. The agency/corporate location (Sales `agencies` record) for the AGENCY channel.
2. The selling office/station for BO/FO.
3. The site market / customer country for WEB/MOBILE.
4. GDS: the PCC/agency country sent by the GDS.
5. Fallback: the journey origin airport's country.
```
m = (pos.country in countries) or (pos.city in cities) or (pos.airport in airports)
    or (zone(pos) in zones) or (area(pos) in areas)
if filterType == 'eligible' and not m: FAIL("POS_NOT_ELIGIBLE")
if filterType == 'excluded' and m:     FAIL("POS_EXCLUDED")
effects.ticketing.allowedFop = onlyCashCustomers ? ['CASH'] : ANY
effects.ticketing.allowECoupons = paymentWithECoupons
PASS
```
The payment restrictions don't fail pricing. They are enforced by **Sales at payment/ticketing**: a non-cash payment for a cash-only fare is refused with "This fare can only be paid in cash".

### 2.14 Tickets
```
if ctx.pnrPassengerCount (one ticket per passenger, infants included) > maxTicketsPerPnr: FAIL("TOO_MANY_PASSENGERS")
effects.ticketing += { ticketType, priceDisplay, receiptRequired }
```
- Sales/IBE render prices according to `priceDisplay`.
- `ticketType=paper` is unsupported by Sales/INV, which only do e-tickets: INV issues 13-digit numbers. Treat `paper` as not sellable in electronic channels (G23).

### 2.15 FFP (post-pricing output)
```
if rbd.ffp_class == 'NO_FFP' (INV) or tourCode.preventFfpMiles: miles = 0
base = cityPair.ffp_miles (INV city_pairs.ffp_miles) per segment
mult = cabin=='C/J business' ? businessClassMultiplier : cabin=='F' ? firstClassMultiplier : 1
miles = round(base * mileageAccrualRatePct/100 * mult)
effects.ffpMiles = sum over segments
```
This never fails pricing.

### 2.16 Additional Rules (steps 7, 13)
```
jt = journeyType
if jt == OW and not oneWayAllowed: FAIL("ONE_WAY_NOT_PERMITTED")
if jt == OJ:
    if not openJawAllowed: FAIL("OPEN_JAW_NOT_PERMITTED")
    if ojKind == DOUBLE and openJawType == 'single': FAIL("DOUBLE_OPEN_JAW_NOT_PERMITTED")
if jt in (CT, MULTICITY) and not allowMulticity: FAIL("MULTICITY_NOT_PERMITTED")
if sundayRule and jt in (RT, CT, OJ):
    out = date(firstDepartureLocal); sun = first Sunday strictly after out   // forces a Saturday-night stay
    if date(returnDepartureLocal) < sun: FAIL("SUNDAY_RULE")
effects.postBookingFlags.cancelReturnIfNoShow = cancelReturnIfNoShow
PASS
```
- RT is always allowed.
- `cancelReturnIfNoShow` is enforced by Sales/DCS: when an earlier coupon is NO-SHOW, cancel the remaining coupons of the same PNR and pricing unit.

### 2.17 Ticket Endorsement
- effects.endorsement = endorsementText. It is printed in the ticket's endorsement box (Sales ticket / ATB data).
- effects.postBookingFlags.rerouting = rerouting. Sales' reroute/"Modify" flow behaves as follows:
  - `not_allowed`: block the reroute with "Fare is non re-routable". The passenger must refund and buy again.
  - `with_restrictions`: allow with the change penalty (Penalty Setup) plus fare difference. This is Sales' current behaviour.
  - `allowed`: allow; the penalty comes from Penalty Setup.

### 2.18 Interline (step 15, ticketing)
```
foreign = [s for s in journey.segments if s.marketingCarrier != rule.carrier or s.operatingCarrier != rule.carrier]
if foreign:
   if interlineAllowed == 'no': FAIL("INTERLINE_NOT_PERMITTED")
   if interlineAllowed == 'restricted' and any(c not in partnerAirlines for c in carriers(foreign)): FAIL("CARRIER_NOT_PARTNER")
vc = ctx.carrier (validating)
if ticketIssuance == 'own_carrier' and vc != rule.carrier: FAIL("VALIDATING_CARRIER")
if ticketIssuance == 'specified_partners' and vc not in issuingAirlines ∪ {rule.carrier}: FAIL("VALIDATING_CARRIER")
if ticketIssuance == 'any_partner' and vc not in partnerAirlines ∪ {rule.carrier}: FAIL("VALIDATING_CARRIER")
effects.ticketing.settlement = { bsp: allowInterlineBsp, arc: allowInterlineArc }   // agency sales settling via BSP/ARC
```
INV does not model foreign-carrier segments yet. Until it does, this evaluator only sees own-carrier segments and always passes the carrier test.

---

## 3. Time Limit Management vs Inventory RBD time limits

### 3.1 Same concept?
**Yes. They are the same concept at different granularity.** Both answer "by when must this booking be ticketed", using bands of "time before departure at booking" → `min(booked + afterBooking, departure − beforeFlight)`.

| | INV RBDs Setup | Pricing TLM screen (§2.5) | Pricing rule category (§2.3) | ERD `TIME_LIMIT_FOR_FB` |
|---|---|---|---|---|
| Key | RBD letter | Fare basis × PRBD (RBD) | Rule code (→ all its fare classes) | Fare basis |
| Channels | backOffice, frontOffice, extranetAgency, gds | same 4 (+ "All") | checkboxes, same 4 | bo, fo, extranet, gds |
| Shape | bands {from,to,afterBooking,beforeFlight} min | bands {from+unit,to+unit,afterBooking,beforeFlight,status} | booking window + ticketing hours (CR) or bands (CR1) | 1 booking cut-off + ticketing-before-flight per channel |
| Templates | – | yes | – | `TIME_LIMIT_TEMPLATE` |
| Enforced | yes: INV stores `bookings.ticket_time_limit`, sweeps and cancels unticketed bookings | not today | not today | – |

The "PRBD" in TLM is INV's RBD. The DFD/UCD show "External: Inventory PRBD" as the source. (The glossary's "Pricing Basis Designation" expansion conflicts with the field tables' "Passenger Reservation Booking Designator"; G24.)

### 3.2 Ownership recommendation
- **Pricing owns time-limit policy for priced fares.** That means per fare basis / PRBD / channel bands, the rule-level defaults and the templates. A ticketing deadline is a fare condition (glossary p.201, "Time Limit … as required by the carrier"), and the SRS post-condition says "Ticketing deadlines are enforced during booking" (p.66).
- **Inventory keeps owning enforcement.** That covers storing the TTL on the booking, the rule that a TTL is "never at/before creation, ≤ first departure", the 15-minute minimum fallback, the sweep that cancels overdue bookings, and `PUT /bookings/{pnr}/ticket-time-limit`.
- **Inventory keeps its RBD bands as the fallback.** They apply to bookings that are not priced by the Pricing engine (manual fares, legacy/demo). Do not delete them.

### 3.3 Resolution algorithm (Pricing engine, at quote and at confirm)
```
for each segment s (rbd, std, checkInClose) and channelBand = map(ctx.channel):   // BO→backOffice; FO/WEB/MOBILE→frontOffice; AGENCY→extranetAgency; GDS→gds  (same as INV TIME_LIMIT_CHANNEL)
   bands = first non-empty, active, of:
       TLM rows scope (fareBasis(s), rbd(s))  → TLM rows (fareBasis(s), *) → TLM rows (*, rbd(s))
       → rule(fareBasis(s)).time_limit_management.bands
   pricingTL(s) = bandLimit(bands, channelBand, std, now)       // INV algorithm verbatim, incl. fallback now+afterBooking / now+15 min, capped at check-in close
   invTL(s)     = INV RBD band limit for rbd(s)                 // read via GET /rbds (time_limits) — same function
   tl(s) = bands found ? (respectInventoryRbdBands ? min(pricingTL(s), invTL(s)) : pricingTL(s)) : invTL(s)
ticketTimeLimit = min over segments tl(s)
```
- `respectInventoryRbdBands` is a system setting, default **true**: the most restrictive limit wins, so an inventory yield control is never loosened by a fare rule.
- The result is returned with the priced offer: `ticketTimeLimit`, `timeLimitSource: fareBasis|prbd|rule|inventory`.

### 3.4 Keeping the systems consistent
1. **One schema and one validator.** Pricing bands use INV's exact field names, minute units and validation rules/messages (§1.3.2 rules 1–7). Implement the validator as a shared module, or as an INV endpoint `POST /rbds/time-limits/validate` (recommended), so both systems reject the same data.
2. **One calculation.** Sales already passes `ticketTimeLimit` on `POST /holds/{id}/confirm`, and INV accepts an explicit seller time limit (future, ≤ first departure; else 400 → Sales falls back to INV's, `timeLimitSource: "inventory"`, SAL booking_sync.py:179–198). Sales sends the **Pricing-resolved** TTL there. No Inventory change is required.
   - Optional improvement: INV exposes `POST /time-limits/preview {channel, segments}` returning `time_limit()`. Pricing then calls it for `invTL`, which avoids duplicating INV's algorithm.
3. **Same channel mapping.** BO→backOffice, FO/WEB/MOBILE→frontOffice, AGENCY→extranetAgency, GDS→gds (INV `TIME_LIMIT_CHANNEL`). The Pricing UI options map as All Channels→all four, Back Office→backOffice, Front Office→frontOffice, Extranet (Agency)→extranetAgency, GDS→gds.
4. **Reference integrity.** PRBD options come live from INV `GET /rbds?status=active`. Deleting or deactivating an RBD in INV leaves TLM rows orphaned. Pricing shows them flagged and the evaluator ignores them. INV already forbids changing a used RBD's letter.
5. **Changes after booking.** A TL policy change does not move existing bookings' TTL; INV keeps the stored value. Manual changes go through `PUT /bookings/{pnr}/ticket-time-limit` (Sales cart ✎ / Booking Management / Quick Sale `TL`).
6. **Audit.** Every TLM save logs `{scope, channel, before, after, templateId}` (NFR 3.2).

---

## 4. Web Classes

**What they are.** Branded fare products ("brand fares", p.194) for display. A web class groups one or more **fare classes (fare bases)** under a customer-facing heading, colours, banner, warning, promo code and feature lines (baggage/meal/WiFi/seat/cancellation). The IBE/FO shows them as columns or cards, ordered by `position` (p.71–72, p.75).

Relationships:
- **Web class 1—N fare class.** A fare class has one RBD (INV letter) and one rule code (§1.1). So the chain is web class → fare classes → RBDs (seat availability from INV) and rule codes (applicability from this spec).
- A web class has **no inventory of its own**. Its availability is that of its fare classes' RBDs on the flight (INV `/offer`, `/availability`, Sales `/inventory/flights` "seats per RBD").
- **Display algorithm for a flight/journey in the IBE:**
  ```
  for wc in activeWebClasses(language, channel) ordered by position:
      if ctx.paxTypes ⊄ wc.passengerTypes: skip            // e.g. Student brand only for STU searches
      if wc requires promo and (ctx.promoCode != wc.promo.code or not validity contains bookingDate): skip
      candidates = [fc in wc.fareClasses (by displayOrder)
                    if INV seats(fc.rbd) >= seatPax and Pricing.applicable(fc, ctx)]
      show cheapest candidate total (fare+taxes+surcharges) as wc's price; '—'/'Sold out' if none
  ```
  - The fare classes not mapped to any web class are not shown in FO.
  - A selected brand shows `warningMessage` before continuing.
  - `additionalInfo` lines are descriptive only. Actual entitlements (baggage allowance, refundability) come from fare rules, ancillaries and penalties, so the text must be kept consistent manually (G25).
- **Channels:**
  - `displayInFrontOffice` → IBE web and mobile (Sales/INV channels WEB, MOBILE, FO).
  - `displayInBackOffice` → Sales back-office reservation screens (BO). There they label the fares; agents can still sell any applicable fare class.
  - Agency extranet (AGENCY) isn't covered by the SRS. Recommendation: add `displayInExtranet`, default = FO (G18).
  - GDS: never. GDS gets fares through ATPCO filing, and branded-fare filing is out of scope.
- **DCS:** when `dcsText.enabled`, the booking/ticket stores the label (text, else heading) per passenger segment, and it is sent with the passenger list to DCS (INV DCS figures).
- **Sales today** has no branded-fare concept (no web class/fare family in pss_sales). The integration is additive: the IBE/Sales flight search displays brands from Pricing's quote, and the PNR stores `webClassId/heading` per segment for display, reissue (reprice within the same brand) and reporting.
- **Languages.** Language is a field on the web class. Recommendation: one web class (`brandCode`) with per-language text content: heading, warning, banner, additional info. Position and fare-class mapping are shared across languages. The list's language filter selects which translation is listed (G19).

---

## 5. Processes and validations

### 5.1 Create Rule (UC-CFC-03, p.38–40, p.54–55; Proto-CR)
**Entry points:**
- Pricing → Classes Management → Create Rules.
- A redirect after Create Fare Class with a new rule code (p.16 step 13), which pre-fills carrier and rule code.

**Basic flow and system behaviour:**
1. The page shows Basic Information (Carrier*, Rule Code*, Rule Description) and the **Fare Rule Categories** grid: 18 cards (§1.1), with "Search categories…" + Filter (keyword on name/description) and **Select All**.
2. **Checking** a card selects it and opens its config modal immediately ("Configure Rule"; buttons Cancel / Save Rule). The toast reads `Rule selected` / `Rule deselected`; Select All toasts `All categories selected` / `All categories deselected`.
   - Clicking the cog also opens the modal.
   - Saving the modal stores the config, marks the card configured (with a summary) and toasts **`{Category name} rule saved successfully`**.
   - Clearing a config asks **"Are you sure you want to clear the configuration for this rule?"** → `Rule configuration cleared`. A non-required category is also deselected; a required one stays selected.
3. The warning panel shows **"Required Categories Missing — The following required categories must be configured: {list}"** while any of Eligibility, Day & Time, Advance Seasonality Setup or Min & Max Stay is unconfigured.
4. With nothing selected the grid shows **"No Categories Selected — Select fare rule categories from the list above to manage them here. Check the box on any category card to select it and click the cog icon to configure"**.
5. **Save Rule / Save All Rules** validates in this order:
   1. Carrier present, else highlight + **"Carrier is required"** (AF-1).
   2. Rule Code present, else **"Rule code is required"** (AF-1).
   3. All required categories configured, else **"Required rules not configured: {names}"** (CR1: "Required rules missing: {names}") and the warning panel (AF-2).
   4. ≥1 category selected, else **"Please select at least one rule category"**.
   5. Server side: (carrier, ruleCode) unique, else 409 **"Rule code {code} already exists for carrier {carrier}"** (recommended text; the SRS only says "Unique identifier").
   6. Each selected category's config is valid per §1.2. Errors are keyed `categories.{id}.{field}`.
6. On success the rule is persisted (`version=1`, status per §5.4) and the toast reads **`All rules saved successfully for {carrier}/{ruleCode}`**. The rule becomes selectable in Create Fare Class, and "Go to Create Fare Class" opens it pre-filled.
7. **Cancel** discards everything and returns to List of Rules (AF-3).

**Prototype defects not to copy:**
- Proto-CR persists to localStorage per change.
- The Travel Restriction collector reads the wrong inputs.
- The Day & Time default window is 14:01–02:59.

### 5.2 List / filter / sort (UC-CFC-04, p.57–58; Proto-LR)
- **Filters:**
  - Rule Name/Code: case-insensitive *contains* on name or code; placeholder "e.g. ECONOMY_FLEX_RULE".
  - Fare Type: All Fare Types, Economy, Business, First Class, Promotional, Corporate.
  - Rule Type: All Rule Types, Booking Rules, Ticketing Rules, Penalty Rules, Discount Rules, Advance Purchase, Minimum Stay.
  - Status: All Status, Active, Inactive, Draft.
- Buttons: **Search Rules** (toast "Search completed", resets to page 1) and **Clear Filters** (toast "Filters cleared").
- **Columns:** Rule Name (link → view, read-only), Rule Code, Fare Type, Rule Type, Priority (High/Medium/Low badge), Status (Active/Inactive/Draft), Created Date, Modified Date (format `DD Mon YYYY`), Actions (Edit, Create Fare Class, Delete).
- **Sort by:** Rule Name, Fare Type, Rule Type, Priority (by weight), Status, Created Date; Ascending/Descending. Default Rule Name ascending.
- **Paging:** "Show" 5/**10**/25/50; "Showing {a} to {b} of {n} rules"; "Page {p} of {P}"; Previous/Next.
- **Empty:** **"No Rules Found"**, then "No rules match your search criteria. Try adjusting your search parameters or create a new rule." (AF-1). The header has "Create New Rule".
- API: `GET /pricing/rules?search=&fareType=&ruleType=&status=&carrier=&_sort=&_order=&_page=&_limit=` with `X-Total-Count`, following the Sales/json-server conventions.

### 5.3 Edit, delete, view
- **Edit** opens the Create form pre-populated (`?ruleId=…&edit=true`) and loads all configurations (step 7.1).
  - Save runs the §5.1 validations, updates Modified Date and increments `version`.
  - Carrier and rule code are **immutable once fare classes reference the rule**. Message: `{code} is used by {n} fare classes; its code can't change. Create a new rule instead`, mirroring INV's RBD rule.
- **Create Fare Class from rule** navigates to Create Fare Class with carrier and rule code pre-selected (`sessionStorage selectedRuleForFareClass` in the prototype → API: `?fromRule={id}`).
- **Delete** asks **"Are you sure you want to delete this rule?"** → **`Rule {name} deleted successfully`**.
  - If the rule is linked to fare classes (AF-2 "warning and may be restricted"), **block**: 409 `Rule {code} is used by fare classes {list}; deactivate it instead`.
  - Deleting an unreferenced rule is a hard delete; history is kept in the audit log.

### 5.4 Activate / deactivate (not in the SRS; inferred from the Status filter and the FB process flow guard "Required fields complete")
- States: `draft` → `active` ⇄ `inactive`.
- **Save as Draft** (recommended extra button) requires only Carrier and Rule Code.
- **Activate** requires the full §5.1 validation, else the reason is listed and the rule stays draft.
- **Deactivate** is always allowed. Fare classes using an inactive rule become not applicable for new pricing. Their existing PNRs keep their snapshots.
- Status changes are logged.

### 5.5 Copy rule (not in the SRS; recommended)
- "Duplicate" action on the list: it asks for the new Rule Code (and carrier), deep-copies all category configs into a new `draft` rule with version 1, and opens it in Edit.
- Uniqueness is validated as in §5.1.

### 5.6 Time Limit Management (UC-TLM-01, p.65–66; Proto-TLM; AD/PFD)
- **Tabs:** "Edit Time Limit" and "Templates". The header button "Create New Rule" requires a selection, else **"Please select at least one Fare Basis or PRBD before creating a new rule."**
- **Flow:**
  1. Select Fare Basis (multi), PRBD (multi) and Channel. The selection summary updates.
  2. The existing rows for the selection load (AD "Fetch existing time limits").
  3. **Load Template** (optional) needs a selection, else **"Please select at least one Fare Basis or PRBD before loading a template."** It *replaces* the unsaved rows with the template's bands (confirm if rows exist). The rows keep `templateId`.
  4. **Add Rule** adds a blank row (FROM "" Days, TO "" Days, AFTER BOOKING "", BEFORE FLIGHT "", ACTIVE). Per SRS AF-1 it is **disabled** with the prompt "select at least one" when no Fare Basis or PRBD is selected.
  5. Row actions: Edit (inline) and Delete (**"Are you sure you want to delete this rule?"** → **"Rule deleted successfully"**).
  6. **Clear All** asks **"Are you sure you want to clear all rules?"** and removes the *unsaved* rows (AF-3).
  7. **Save Rules**:
     - It needs a selection, else **"Please select at least one Fare Basis or PRBD before saving rules."**
     - The rows are validated per §1.3.2, with errors listed as **"Please fix the following errors:\n\nRule {i}: …"**. This includes AF-2 FROM/TO.
     - A confirmation summary follows: "SAVING TIME LIMIT RULES / === SELECTION SUMMARY === / FARE BASIS (n): … / PRBD (n): … / === RULES TO SAVE === Total Rules: n / Click OK to save these rules."
     - Then the bands are **upserted for every selected scope tuple × channel** (replace-all per scope + channel, in one transaction) → **"Time limit rules saved successfully!"**
  - The counter reads "Showing 1-{n} of {n} Time Limit Rules".
- **Delete TL for a fare basis** (AD/PFD): select the fare basis → confirm delete → remove all its bands. The fare basis then falls back to PRBD → rule → INV.
- **Templates:**
  - **Create New Template** saves the current rows. It asks for Template Name* and Description; the name must be unique and there must be ≥1 valid row.
  - View and Edit (same validation).
  - Delete asks **"Are you sure you want to delete this template?"** → **"Template deleted successfully"**. Deleting a template sets `templateId=null` on the bands that came from it; the copies are kept.
  - **Load Selected Template** behaves like Load Template.
  - Search by name or by fare basis.
- Applying a template is **copy semantics**: later template edits do not change saved bands. Recommendation: show a "template changed since applied" badge, compared against `template.updated_at`.

### 5.7 Web Classes (UC-WCL-01, p.71–73, p.75–77; Proto-WC)
- **Search:**
  - Language (English, Bengali; SRS: + Arabic, French).
  - Search Filter `containing` (default) / `starts with` / `exact` on the heading, case-insensitive.
  - Search Value; Display Rows 10/**15**/20/25/50.
  - Search ("Search completed") and Clear ("Filters cleared", which resets the filter to containing and the language to English).
  - Empty: **"No Web Classes Found"**, then "No web classes match your search criteria. Try adjusting your filters or create a new web class."
  - Paging "Showing {a}-{b} of {n} Web Classes".
- **List columns:**
  - POSITION: click to edit inline. Enter/blur saves; invalid or <1 gives **"Please enter a valid position number"**. On save the list is re-sorted, positions are renumbered 1..n, and the toast reads **"Position updated successfully"**.
  - WEB CLASS (link → edit), DISPLAY (Front Office / Back Office / Both, derived from the two toggles), PROMO CODE ("-" if none), STATUS (ACTIVE/INACTIVE), ACTIONS (Edit, Delete).
- **Delete** asks **`Are you sure you want to delete "{name}"?`** → **`"{name}" deleted successfully`**. The fare-class and promo mappings are removed (DFD) and the positions are renumbered.
- **Create/Edit modal:**
  - Titles "Create New Web Class" / "Edit Web Class"; submit buttons "Create Web Class" / "Save Changes".
  - Sections: Main Information, Search Result Display, Related Promotional Code, Additional Information (Title, lines with "Add a line" / Delete; hint "You can add another line of information with an icon."), and **Fare Class Association** (to be added; multi-select of active fare classes).
- **Save validation:**
  1. Language, Heading and Order are required → highlight and block (AF-1).
  2. ≥1 passenger type.
  3. ≥1 fare class → **"Please select at least one fare class"** (AF-2).
  4. Order equal to an existing web class's position (same language) → **warning** of a position conflict (AF-3). Recommended text: "Position {n} is already used by "{name}". Save and shift the others down?" On confirm, the others are shifted +1.
  5. A promo code needs validity begins and ends, with begins ≤ ends.
  6. Warning/DCS toggles that are on need text (DCS text falls back to the heading).
  7. A fare class may not already be in another active web class for the same language (recommended).
- Success: **"New web class created successfully!"** / **"Web class updated successfully!"**. The web class is then published to the IBE (the cache is invalidated). **Cancel** returns to the list (p.77).

---

## 6. Integration points

### 6.1 Inventory (reads; no writes from these features)
| Need | INV source | Used by |
|---|---|---|
| RBD list, status, `time_limits` bands, `combinability`, `ffp_class` | `GET /rbds` (`app/resources/rbds.py`) | TLM PRBD options; §3.3 `invTL`; §2.7 combinability; §2.15 FFP |
| Band validation + messages | `rbds.validate` (rules 1–7) → propose `POST /rbds/time-limits/validate` | §1.3.2 |
| TTL calculation | `reservations/service.time_limit()` → propose `POST /time-limits/preview` | §3.3 |
| Airports: country_code, city, GMT/summer offsets | `/airports` | local times (§2.2, 2.10, 2.11), POS (§2.13) |
| Metro cities | `/metro-cities` | POS city codes |
| City pairs: market, `ffp_miles`, mpm/tpm | `/city-pairs` | FFP (§2.15) |
| Schedules / dated flights: flight numbers, STD/STA, legs, check-in close | `/schedules`, `/flights`, Sales `/inventory/flights` | Flight Application, Day & Time, Stopover/Transfer, TTL cap |
| Connecting flights: min/max connection minutes | `/connecting-flights` | Transfer (MCT is owned there) |
| Seats per RBD | `/offer`, `/availability` | Web-class display (§4) |
| Offer template restrictions (flightNumbers, cityPairs) | `/offer-templates` | Not reused: they restrict inventory allocation, not fares |

### 6.2 Inventory (writes, via Sales)
- `POST /holds/{id}/confirm { ticketTimeLimit }` carries the Pricing-resolved TTL. If INV refuses, Sales already falls back to INV's own value (SAL booking_sync.py).
- `PUT /bookings/{pnr}/ticket-time-limit` handles manual moves.
- Optional new fields on the INV booking/passenger: `fareBasis`, `ruleCode`, `ruleVersion`, `webClass`, `dcsText`, for DCS display and analytics.

### 6.3 Sales
| Flow | Contract |
|---|---|
| Flight search / IBE / Quick Sale | `POST /pricing/quote {journey, passengers, channel, pos, bookingTime, promoCode}` → offers grouped by web class: `{webClass:{id,heading,position,colors,warning,additionalInfo}, fareClass, rbd, perPax:{base,yqyr,q,taxes,total}, ticketTimeLimit, timeLimitSource, endorsement, ticketing:{ticketType, priceDisplay, receiptRequired, allowedFop, settlement}, postBookingFlags:{rerouting, cancelReturnIfNoShow}, ffpMiles, ruleSnapshot:{ruleCode, version, categories…}, failedRules?[] }` |
| PNR create | Sales stores the snapshot in `pnr.fareRules` (it already reads `pnr.fareRules.segments[]` with `penaltyType/penaltyValue`, SAL cartHelpers.js:115–122). Extend each segment entry with `ruleCode, version, fareBasis, webClassId, endorsement, rerouting, cancelReturnIfNoShow`. Penalties are filled from Penalty Setup (another spec). |
| Time limits | Sales `timeLimits[]` gets the quote's TTL, which is passed to INV on confirm (above). |
| Payment / ticketing | Enforce `allowedFop` (cash-only), e-coupons, `ticketType`, `maxTicketsPerPnr`; print `endorsement` on the ticket. |
| Reroute / reissue in cart | Before offering "Modify": `rerouting=not_allowed` → block with "Fare is non re-routable". Otherwise re-quote the new itinerary (Combinations + all categories) with `bookingTime` = now; the penalty comes from Penalty Setup; the old part keeps the snapshot. |
| Refund | Not governed by these categories, except `cancelReturnIfNoShow` (no-show coupons). Refund penalties come from Penalty Setup. |
| No-show | DCS/Sales job: on NO-SHOW of a coupon whose snapshot has `cancelReturnIfNoShow`, cancel the later coupons in the pricing unit. |
| Agency channel | Sales sends `channel=AGENCY` when the PNR has an `agencyId` (SAL booking_sync.py:154). POS = agency location; Interline BSP/ARC settlement flags. |

### 6.4 Other Pricing areas
- **Create/List Fare Class:** `ruleCode` FK → FareRule; the Applied Rules Preview lists the 18 categories (p.27–28); PRBD field.
- **Fares Setup:** amounts per fare basis; seasonType.
- **Penalty Setup:** change/refund penalties.
- **Tour Code:** discounts, `preventFfpMiles`.
- **Exchange Rate:** currency conversion of the Q surcharge.
- **Passenger Types master:** the PTC list for Eligibility and Web Class.
- **ATPCO export:** Min/Max Stay CR1 metadata.

---

## 7. Gaps / ambiguities, with recommended interpretation

| # | Gap | Recommendation |
|---|---|---|
| G1 | The List shows Rule Name, Fare Type, Rule Type, Priority, Status, but Create has only Carrier/Code/Description. | Add Name (default = description or code), Fare Type, Rule Type, Priority (default medium) and Status to Basic Information. |
| G2 | The SRS does not say which categories are "mandatory". | Use the prototype: Eligibility, Day & Time, Advance Seasonality, Min & Max Stay. Make this a configurable flag per category. |
| G3 | Two Create Rules prototypes disagree (CR1 redesigns Min/Max Stay, Time Limit, Sales/Travel Restriction). | Build the CR shapes, plus CR1's multi-row Travel Restriction, date+time Sales periods, and band-table Time Limit (§1.2). |
| G4 | No copy/duplicate or activate/deactivate for rules in the SRS. | §5.4, §5.5. |
| G5 | Delete of a rule linked to fare classes: "may be restricted". | Block with 409 and offer deactivation. |
| G6 | Workflow step 18 Accompanied Travel has no category. | Add `accompaniedBy` to Eligibility types; default INF/INS require ADT 1:1, matching INV "each infant needs an adult". |
| G7 | PTC codes for "Infant with seat" and "Passenger occupying two seats" are undefined; INV only knows ADT/CHD/INF. | Use INS (infant with seat) and EXS (extra seat) in Pricing and Sales. Until INV supports them: sell INS to INV as a seat-taking `CHD`, and EXS as an `ADT` holding 2 seats. Sales keeps the real PTC. Raise this with the INV owner. |
| G8 | Season type and blackout type have no stated behavioural effect. | They are classification only. Seasonality type is used by Fares Setup for amounts; all blackout types block travel. |
| G9 | The Day & Time default window 14:01–02:59 looks accidental. | Default 00:00–23:59. Support windows that cross midnight. |
| G10 | Min/Max Stay: CR is a free-text "20JAN-31DEC" and "0/365"; CR1 is an ATPCO record. Units are unstated. | Structured fields in days (§1.2.5); CR1 columns are optional export metadata; FN1/FN2 are footnotes without logic. |
| G11 | Stopover: only a "first stopover charge". | Add `additionalStopoverCharge` (default = first). Charge per seat-taking passenger per stopover; INF exempt. |
| G12 | The Combinations SRS text (location/zone/city/airport) is absent in the prototype. | Optional `geoScope` list restricting the combinable components' points. Phase 2. |
| G13 | POS "Zone" and "Area" have no master data. | Phase 1: free text matched against a Pricing-owned Zone/Area table (zone → airports/countries); if empty, zone/area criteria are ignored with a warning. |
| G14 | POS "Exception Field" (numeric) is unexplained. | Store it without logic; ask the business. A likely meaning is an agency/IATA number exception (exempt agency id). |
| G15 | The SRS says "TO must be greater than FROM" and that FROM > TO is an error, but the prototype data (1000 d → 30 d) and INV require From > To (further from departure). | Follow INV/prototype: FROM/TO are "time before departure"; FROM must be greater. Treat the SRS sentence as an error; confirm with the SRS owner. |
| G16 | Channel list: the SRS says "Extranet, Agency" (maybe two), the prototype "Extranet Agency" (one); NFR p.194 also lists Web, Mobile, Airport Counter. | Four band channels as INV has. Web/Mobile → frontOffice, Agency → extranetAgency, Airport Counter → backOffice. |
| G17 | The meaning of Transfer types Direct / Multi-leg / Connecting is unstated. | Direct = same flight number through-stop; Connecting = change of flight; Multi-leg = permission for >1 connection (§2.6). |
| G18 | Web class display covers only FO and BO; no Extranet. | Add `displayInExtranet` (default = FO). |
| G19 | Web class language: a separate record per language, or translations? | One brand with per-language content; position/mapping shared. |
| G20 | Web class Status is shown but not editable; there is no fare-class picker in the prototype. | Add a Status toggle and a Fare Class multi-select (required) to the form. |
| G21 | Sales "Apply Local Time": local to what? | The POS location's time zone (agency/office airport), else the journey origin; unchecked = carrier base time (Asia/Dhaka, as Sales `SALES_TIMEZONE`). |
| G22 | Passenger-type Effective/Discontinue dates: sale or travel date? | Sale (booking) date, per NFR 3.4 "must not take effect before…". |
| G23 | Tickets `paper` / `both`: Sales and INV issue e-tickets only. | Accept the config; `paper` fares are not sellable in electronic channels until paper stock exists. |
| G24 | PRBD expansion conflicts ("Pricing Basis Designation" vs "Passenger Reservation Booking Designator"). | Treat PRBD as INV's RBD letter (DFD: "External: Inventory PRBD"). |
| G25 | Web class additional info (e.g. "1 x 23kg") can contradict actual baggage/refund rules. | Phase 2: an optional link from a line to an ancillary/baggage product or penalty, to auto-generate the text. |
| G26 | ERD `TIME_LIMIT_FOR_FB` (flattened, per FB) vs the SRS band table (per FB × PRBD × channel). | Store bands; the ERD shape is a derived view (§1.3.3). |
| G27 | ERD `WEB_CLASS.main_info/search_result_display/additional_info` are strings. | Store them as typed columns or JSON objects matching §1.4.1, not opaque strings. Use `WEB_CLASS__PROMO` m:n as in the ERD, while the UI edits one promo. |
| G28 | "Required Categories Missing" is shown on the page, but the SRS AF-2 wording implies a blocking dialog. | Show the inline panel and block save with the toast listing the names (both proto behaviours). |
| G29 | Change/refund penalties (steps 19–20) are expected among "rule categories" by the caller. | Not in Create Rules. They live in Penalty Setup (Taxes & Penalties). The rule only contributes `rerouting` and `cancelReturnIfNoShow`. The engine's penalty evaluator reads Penalty Setup keyed by fare class + PTC + O&D (p.192). |
