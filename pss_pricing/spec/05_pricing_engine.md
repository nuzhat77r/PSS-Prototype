# 05: Pricing Engine Specification

**Source**: US-Bangla PSS Pricing Module SRS v1.4. The main source is Section 7 (PDF pp. 196–222), together with §1 (pp. 12–14), the §2 master-data fields and the NFRs (pp. 191–195).
**Integration targets**: PSS Inventory Module (FastAPI, `:8080/api/v1`) and pss_sales (FastAPI `:3000` + React).
**Status**: implementation-ready analysis. It contains no application code.

**Conventions**
- `SRS 7.x` refers to the document's own section numbers. "Step n" means a step of the 30-step workflow in 7.4.2.
- All money is decimal. "[SRS]" marks a number quoted from the SRS. "[FX]" marks a test-fixture value chosen here.
- Gx refers to the gaps table in §7. Each gap is an interpretation the business should confirm.

**Contents**
1. Glossary
2. Pricing algorithm: master data, inputs, journey type, components, selection, eligibility (all categories), construction, discounts, surcharges, taxes, currency/rounding, penalties/TTL, output
3. Acceptance tests (every 7.7 example)
4. Reissue and refund
5. Sales reporting and ticket inventory
6. Framework design (service, Inventory/Sales integration, fallback)
7. Gaps and recommended interpretations

## 1. Glossary (SRS 7.2, plus the engine-relevant terms of SRS §6)

Terms are grouped by use. "Engine meaning" says how the term is used in this spec when the SRS definition leaves room for interpretation.

### 1.1 Amounts and money

| Term | Definition (SRS 7.2) | Engine meaning |
|---|---|---|
| Pricing | Working out the total payable: applicable fare + taxes, fees, charges, surcharges. | `POST /quote`. |
| Fare | Amount for transport between two points, governed by rules (eligibility, issuance, validity, routing, RBD, refund, reissue). | A `Fare` row (route × fare class × PTC × currency × dates) plus its Rule. |
| Base Fare | The carrier's charge for transport and free baggage, excluding taxes, fees, charges and surcharges. | `baseFare`, per passenger and per component. |
| Surcharge | Airline-imposed amount collected separately from the base fare (fuel, carrier-imposed, stopover). | YQ (fuel), YR (carrier), Q (stopover). |
| YQ / YR (§6) | Fuel surcharge / carrier-imposed surcharge. | Filed on the Fare row (`yq`, `yr`; `gdsYq`, `gdsYr`). |
| Q Surcharge | Stopover charge that may apply at a stopover point. | From the Rule's Stopover category (stopover charge, first stopover charge, currency). |
| Taxes | Amounts imposed by governments, airports or regulators and collected with the ticket. | From Tax Setup (§2.12). |
| TFC | Combined taxes, fees and charges on a ticket, in addition to the fare. | `tfcTotal = Σ taxes + Σ fees`. |
| Total Amount | Fare + taxes + fees + charges + surcharges. | `total = baseFare + surcharges + taxes + fees`. |
| Equivalent Fare Paid | Fare collected in the currency of the country of issue, shown with its 3-letter code (e.g. BDT 25000). | `equivFare` when the filed or construction currency ≠ the payment currency. |
| LCF (Local Currency Fare) | The local currency used for pricing and collection in a market (e.g. BDT for Bangladesh). | `pricingCurrency` of the point of sale. |
| NUC | IATA Neutral Unit of Construction for international construction, kept to 2 decimals and converted to local currency at the ROE. | Internal construction unit when components are filed in different currencies. |
| ROE / IROE | IATA rate used to convert NUC to local currency during fare calculation and ticketing. | `ExchangeRate` of type ROE. |
| BSR | Bankers Selling Rate used to convert currency in ticket pricing. Example: USD 1.00 = BDT 122.73. | Converts the fare-currency total to the payment currency (equivalent fare paid). |
| Change Penalty | Fee for changing a reservation, itinerary or ticket. | Penalty Setup (§2.16) type CHANGE. |
| Refund Penalty | Fee deducted when a ticket is refunded. | Penalty Setup type REFUND. |
| MCD / EMD | Miscellaneous Charges Document / Electronic Miscellaneous Document for miscellaneous charges and ancillaries. | Reissue/refund charges and receipts go on an MCD (EMD-like document). |

### 1.2 Fare types and construction

| Term | Definition | Engine meaning |
|---|---|---|
| Local Fare | Fare published for travel within a designated local market or region (e.g. US/CA domestic). | Not used by this carrier. Treated as Domestic. |
| Domestic Fare | Origin and destination in the same country. | `isDomestic = country(origin) == country(dest)`. |
| Published Fare | Fare officially filed in the pricing system. | A `Fare` row. |
| Unpublished / Constructed Fare | Not filed directly, but built by combining two or more components under construction rules (e.g. add-on + published international fare = through fare). | Result of add-on or sector construction. Marked `constructed=true`. |
| Add-On Fare (arbitrary, proportional) | Cannot be issued on its own for international travel. Combined with a published international fare to form a through/constructed fare. | `AddOn` rows (point → gateway). Never priced on its own internationally. |
| Through Fare | Published fare between journey origin and destination (7.3.3). Takes precedence over sector construction. | A fare filed for the component's full O&D. |
| Sector Fare | Each sector priced separately and combined, when no through fare exists. | One component per sector. |
| End-on-End Fare | Two RT fares combined at a combination point: Fare(A–C) = Fare(A–B–A) + Fare(B–C–B). Each pricing unit is evaluated on its own. | Combination of pricing units. Allowed only if the Combinations category permits it. |
| Half Round Trip Fare (½ RT) | Half of a specified or constructed RT fare. If no RT fare exists, the OW fare (including a doublable OW special) may be used as the ½ RT. | `halfRt = RT/2`, or `OW` when RT is absent and doubling is allowed. |
| Fare Component | Part of an itinerary between two consecutive fare construction points. | `FareComponent`: one or more consecutive flown segments. |
| Pricing Unit | Part of a journey that can be priced and ticketed on its own: OW, RT, CT or OJ. | Group of 1–2 components. |
| Mileage Based Fare | Governed by an MPM limit instead of a routing. | `routingType = MILEAGE`. |
| Routing Based Fare | Governed by a routing map or routing restriction. | `routingType = ROUTING`. |
| MPM | Maximum mileage permitted for a fare component. | Optional field per fare market (see Gap G7). |
| TPM | Published non-stop mileage between two points (TPM Manual). | Inventory `CityPair.distance`. |
| HIP | Ensures no intermediate point gives a higher fare than the fare for the whole journey. | Step 21 check. |
| GI (Global Indicator) | Geographic direction of travel, e.g. AP, EH. | Stored on the fare market. All current BS markets are EH. |
| Rule / Rule Code | The provisions governing sale, ticketing, use, reissue, refund, routing and travel. Rule Code identifies a rule set (e.g. BD02). | `Rule` with category records (SRS §2.3). |
| Fare Class / Fare Basis | Code of up to 8 characters for a fare and its rules. Links fare record to rule. Has code, explanation text and RBD. | `fareBasis` (e.g. KOW, KRT, BOW). Its RBD must equal the booked RBD. |
| Fare Type | Public (Normal) or Private (Special). | Private fares require a sales-restriction match (agency, corporate, tour code). |
| Booking Code (RBD) | 1–2 character code that controls inventory and is the class of service booked. | Inventory RBD. |
| PRBD (§6) | Pricing Basis Designation, used with fare basis in time-limit management. | Key in Time Limit Management. |
| Seasonality | Period a fare is valid for sale or travel. | Season / Advance Seasonality category. |
| Travel Restriction | Limits on dates, periods or conditions of travel. | Category check. |
| Sales Restriction | Limits on where, when and by whom a fare is sold or ticketed. | Category check. |
| Min / Max Stay | Minimum / maximum time at destination before the return journey. | Category check (RT, CT, OJ). |
| Blackout Period | Period when a fare is not available for travel. | Category check. |
| Accompanied Travel | Fare requires travel with another passenger who meets given criteria. | Category check across passengers. |
| Time Limit | Date and time by which a confirmed reservation must be ticketed. | `ticketingTimeLimit` in the quote output. |
| SITI (7.7.2.2) | Sold Inside, Ticketed Inside: the sale and ticketing country is the journey's origin country. | `saleIndicator` derived from POS and origin (see Gap G9). |

### 1.3 Journey geometry

| Term | Definition | Engine meaning |
|---|---|---|
| OW (One-Way) | Destination differs from origin, with no return to the origin (DAC–MAA). | One pricing unit with ≥ 1 component. |
| RT (Round Trip) | Entirely by air from a point back to the same point, using two ½ RT components with the same ½ RT fare for the routing travelled. Not RTW. (DAC–CGP–DAC, DAC–KUL–SIN–DAC.) | Returns to origin, and outbound and inbound ½ RT amounts are equal. |
| CT (Circle Trip) | From a point and back by a continuous circular routing that is not an RT (DAC–SIN–KUL–BKK–DAC). | Returns to origin but is not an RT. |
| OJ (Open Jaw) | Origin or turnaround points differ between outbound and inbound. Types: Origin, Turnaround, Single, Double. | See §2.3. Surface sectors usually create OJs. |
| RTW (Round the World) | From a point and back, crossing the Atlantic once and the Pacific once. | Not supported. Rejected with `UNSUPPORTED_JOURNEY`. |
| Side Trip | Travel from/to an en-route point of a component, priced separately. Its TPMs are excluded from the main TPM (JED–DAC–RJH–DAC–CGP: DAC–RJH–DAC is a side RT). | Separate pricing unit nested in a component. |
| Stopover | Planned break at an intermediate point where departure is more than 24 h after arrival (local time). A Q surcharge may apply. | `dwell > 24h`. |
| Transfer | Change of flight within 24 h at an intermediate point. | `dwell ≤ 24h`. Shown as `x/` in fare construction (e.g. CCU–x/DAC–JED). |
| Surface Sector (7.7.2.3–4) | Travel between two points not by the ticketed carrier (shown `//`). Not ticketed. | Segment `type = SURFACE` (ARNK). Ends a component. No coupon, no fare. |
| Routing | Sequence of cities, airports or sectors travelled between origin and destination. | Ordered ticketed points. |
| Direct Flight | One flight coupon, whatever the intermediate stops or aircraft changes. | Inventory "Direct" journey. Transit stops are *not* ticketed points. |
| Non-Stop Flight | Flies origin to destination with no intermediate stops. | Direct with zero stops. |
| O&D / Leg | Origin and destination pair for a fare leg / city pair (e.g. DAC–DXB). | Fare market key. |

### 1.4 Carriers, passengers, documents and status

| Term | Definition | Engine meaning |
|---|---|---|
| Carrier / Marketing / Operating / Validating | Marketing = code on the coupon. Operating = flies the aircraft. Validating = issues the ticket (numeric code). | Fare Selection checks all three. Validating carrier defaults to BS. |
| CRS | Central system for schedules, inventory, reservations, fares and ticketing. | The PSS. |
| PTC | Passenger Type Code (e.g. accompanied child, military, senior). | ADT, CHD, INF plus §2.21 types. |
| ADT | Has reached 12th birthday by the date travel starts. | `age(dob, firstDepDate) ≥ 12`. |
| CHD | Has reached 2nd but not 12th birthday by the date travel starts. | `2 ≤ age < 12`. |
| INF | Has not reached 2nd birthday by the date travel starts. | `age < 2`. |
| Ticket / Conjunction Ticket | Passenger Ticket and Baggage Check (or electronic). Conjunction = several tickets forming one contract. | Ticket record. More than 4 coupons → conjunction numbers. |
| Validity of Ticket | 365 days from issue unless the fare rule restricts it. Reissued unused: 365 days from reissue. Reissued used: the fare validity of the remaining journey. | `validUntil` on the ticket. |
| Coupon Status | Open for Use, Exchanged/Reissued, Void, Airport Control, Checked-In, Boarded, Flown, Refunded, Closed, Suspended, FIM Exchange. | Coupon state machine. Reissue and refund need it. |
| Reservation Status | HK/OK confirmed, HL/HN/RQ waitlisted/requested, SA space available, HX cancelled, NS no seat. | Only HK/OK segments (and NS for INF) are priced for ticketing. |
| Condition of Carriage | Terms of transport printed on the ticket. | Not used by the engine. |
| FOP | Form of payment: Cash, Invoice, Credit Card. | Recorded on the transaction (§5). |
| Sales Report | Financial report of sales, fares, taxes, surcharges, commissions, penalties, refunds. | §5. |
| Ticket Loading | Revenue loads ticket stock for issue and tracking. | §5.2. |
| Channel scopes (§6) | Front Office (web), Back Office (staff), Extranet (agency self-service). Elsewhere also GDS, Web, Mobile, Airport Counter, Agency. | `channel` input. |

## 2. Pricing algorithm (SRS 7.3 + 7.4.2)

### 2.0 Master data the engine reads at quote time

Every dated record follows NFR 3.4: it is used only when `effectiveDate ≤ t < discontinue/expirationDate`. Sales-type dates are compared with the **sale instant** (`saleAt`, GMT). Travel-type dates are compared with **segment departure dates**.

| Entity (SRS §) | Fields used | Notes |
|---|---|---|
| `FareClass` (2.1) | code (= fare basis, ≤ 8 chars), carrier, rbd, cabin, ruleCode, classLevel, directional, derivedFare, prbd, broadcastToGds, iataTaxExempt (2.14), active | Fare basis examples: KOW, KRT, BOW. |
| `Rule` + categories (2.3) | ruleCode, carrier, and one record per category: Passenger Type & Eligibility, Day & Time, Advance Seasonality, Flight Application, Min & Max Stay, Stopover, Transfer, Combinations, Blackouts, Time Limit, Sales Restriction, Travel Restriction, Point of Sales, Tickets, FFP, Additional Rules, Ticket Endorsement, Interline | An absent category means "no restriction". |
| `Fare` (2.7) | dep, arr (directional leg), fareClass, season, currency (INR/USD/BDT/NR), ptc (AD/CH/INF), ow, rt, yq, yr, gdsOw, gdsRt, gdsYq, gdsYr, weightAllowance, excessPerKg, effectiveDate, discontinueDate | Key: route × class × currency × PTC × dates. Fares Check (2.11) guarantees no date overlap on that key. |
| `AddOn` (new, 7.7.3) | point, gateway, fareClass or RBD, currency, owAmount, ptc, dates | Not in §2. See Gap G6. |
| `Tax` (2.12–2.14) | code, applicable, refundable, includeInRevenue, includedInBaseFare, allLegs, journeyType, flightTypes, intl/dom, sector rows {dep, arr, mode FIXED/PCT, amount (2 dp), currency, effectiveDate}, exemptions {ptc, fareBasis, aircraftType, channel, pos, cabin, originAirport} | |
| `Penalty` (2.16) + `Waiver` (2.17) | See §4.3 | |
| `ExchangeRate` (2.19) | currency, rate (BDT per 1 unit, base BDT), status, scheduled rates (effective GMT) | One rate per currency. See Gap G4. |
| `ConversionRestriction` (2.20) | from, to, restricted | |
| `PassengerType` (2.21) | code, type, minAge, maxAge, pctOfBasePrice, seatsOccupied | |
| `TimeLimitRule` (2.5) | fareBasis, prbd, channel, from/to window, afterBooking, beforeFlight, status | |
| `TourCode` (2.26) | see §2.8 | |
| From Inventory | `/operating-airports` (iataCode, city, countryCode, currency, gmtOffsetHours/summer*), `/city-pairs` (market Domestic/International, `tpm`, `mpm`, `distanceMiles`), `/rbds` (code, level, status, timeLimits), `/dated-flights/{id}` (flightNumber; carrier = first 2 chars; legs with local times; aircraftType), `/connecting-flights` (firstSegmentFarePct) | Read-through cache. See §6. Inventory RBDs have no cabin; cabin comes from the offer template / Sales segment `cabinCode`. |

### 2.1 Inputs

```
QuoteRequest {
  requestId, mode: "AS_BOOKED" | "LOWEST_PER_RBD"     // AS_BOOKED = PNR pricing; LOWEST_PER_RBD = shopping
  saleAt: datetime (GMT)                              // ticketing/sale instant; default now
  pointOfSale: { countryCode, officeId?, agencyId?, corporateId? }
  ticketingCountry?: countryCode                      // default = pointOfSale.countryCode
  channel: FRONT_OFFICE|WEB|MOBILE|BACK_OFFICE|AIRPORT_COUNTER|EXTRANET|AGENCY|GDS
  paymentCurrency?: ISO                               // default = currency of POS country (Inventory airport/country)
  tourCode?: string
  validatingCarrier: "BS"
  passengers: [ { paxId, ptc?: ADT|CHD|INF|<2.21 code>, dateOfBirth?, infantWithSeat?: bool, ffpLevel? } ]
  segments: [ {                                        // in travel order
     segNo, type: "AIR" | "SURFACE",               // SURFACE = ARNK; Sales has none today (G17)
     origin, destination,                             // IATA airport codes
     // AIR only:
     marketingCarrier, operatingCarrier, flightNumber, datedFlightId,
     departureLocal, arrivalLocal,                    // ISO local + airport tz from Inventory
     rbd, cabin?, aircraftType?, stops: [airport...], // rbd = ONE letter (Sales must send class[:1], not NAVS "K9")
                                                      // stops = transit stops of a direct flight (not ticketed points)
     connectionId?, firstSegmentFarePct?              // from Inventory connecting-flight, used only for proration
     status: HK|OK|HL|...                             // only HK/OK priced for ticketing
  } ]
  context?: { bookingAt?, pnr?, isReissue?, originalTicket? }   // used by TL, tour code "Booking Only", reissue
}
```

### 2.2 Normalisation

```
norm(req):
  fail INVALID_ITINERARY if segments empty, or not contiguous
      (seg[i].destination != seg[i+1].origin — a SURFACE segment fills any gap; an unfilled gap is an error)
  for s in AIR segments: s.depUtc, s.arrUtc = toUtc(local, airport.tz)
  firstDep = first AIR segment departure date (local)
  for p in passengers:
     if p.dateOfBirth: p.ptc = ADT if age(dob, firstDep) ≥ 12
                         else CHD if age ≥ 2 else INF                  // 7.2 ADT/CHD/INF
         if p.ptc was given and conflicts with age → fail PTC_AGE_MISMATCH
     else require p.ptc
     check PassengerType(2.21) minAge/maxAge if set
  ticketedPoints = [seg1.origin] + [s.destination for s in segments]   // transit stops excluded
  city(x) = Inventory airport city code                               // DAC, CGP, etc.; multi-airport cities compare by city
  pricingCurrency is decided per fare (§2.5); paymentCurrency = req.paymentCurrency or LCF(POS country)
  saleIndicator = SITI|SITO|SOTI|SOTO with
       S = I if POS country == country(journey origin) else O ; T = I if ticketingCountry == country(origin) else O
```

### 2.3 Journey type and stopover/transfer (steps 7, 8)

```
classifyPoints(itin):                                    // step 8
  for each intermediate ticketed point P between AIR segment a (arrive) and AIR segment b (depart):
      dwell = b.depUtc − a.arrUtc
      P.kind = STOPOVER if dwell > 24h else TRANSFER       // exactly 24h00 = TRANSFER ("within 24 hours")
  points adjacent to a SURFACE segment: kind = SURFACE_BREAK (never a stopover)
  transit stops inside a direct flight are not points (single coupon; Direct Flight definition)

journeyType(itin):                                       // step 7
  O = city(first origin); D = city(last destination)
  T = turnaround = ticketed point with max great-circle/TPM distance from O
      (ties → the earlier point); not computed for pure OW
  if itinerary crosses both Atlantic and Pacific → fail UNSUPPORTED_JOURNEY (RTW)
  if D == O and no SURFACE segment:
       out = segments O..T ; in = segments T..O
       if out and in each form ONE component and city sequence of `in` is reverse of `out`
            → RT  (verified after fare selection: both ½RT amounts equal, else relabel CT)   // 7.2 RT
       else → CT
  elif there is a SURFACE segment, or (D != O and country(D) == country(O) and journey goes out and back):
       → OJ with subtype:
           TURNAROUND_OJ  if the surface/gap is at the turnaround (DAC–JED // MED–DAC)
           ORIGIN_OJ      if the return ends at a point ≠ O (A–B, B–C, C≠A)
           DOUBLE_OJ      if both
         attribute `surfaceSameCountry = country(surface.origin) == country(surface.destination)`   // 7.7.2.3 vs 7.7.2.4
  else → OW   (SRS "Multi-City" examples 7.7.1.2–7.7.1.5 and 7.7.3.2 are OW with intermediate points; output flag multiCity=true when ≥1 intermediate ticketed point)
```

### 2.4 Fare component breakdown and pricing units

```
breakdown(itin, jt):
  mandatory breaks = { journey destination, T (for RT/CT/OJ), both ends of each SURFACE segment }
  directions = itinerary cut at the mandatory breaks → list of "legs" (outbound, inbound, …)
  for each leg L with intermediate points I1..Ik:
      candidate splits = all 2^k ways to break L at a subset of {I1..Ik}   (k ≤ 4; else only splits at STOPOVER points)
      a split is a list of components C = (from, to, segments[])
  pricing units:
      OW: every component is its own PU (end-on-end combination)
      RT/CT: if outbound and inbound break at the same intermediate points (mirror image), form one RT PU per
             mirrored pair of components (end-on-end, 7.2: A–C = A–B–A + B–C–B); otherwise one PU with all
             components (CT). Every component in a RT/CT PU is priced at ½RT (7.7.2.1, 7.7.1.3)
      OJ: one PU = outbound components + inbound components, each at ½RT (7.7.2.3–4)
  side trips (A–B–A nested inside a component, e.g. DAC–RJH–DAC in JED–DAC–RJH–DAC–CGP)
      → priced as a separate RT PU; their TPM is excluded from the main component (7.2 Side Trip)
```

Choosing the split for a leg (7.3.3 "through fare takes precedence"):

```
chooseSplit(leg):
  for n in 1..k+1:                                  // fewest components first
      viable = [ s for s in splits with n components if every component has ≥1 eligible fare (§2.5–2.6) ]
      if viable: return argmin(total(s)) over viable   // within the same n, cheapest wins
  fail NO_APPLICABLE_FARE(leg)            // → fallback §6.4 if enabled
precedence of fare sources within ONE component: PUBLISHED through > CONSTRUCTED (add-on) > none
```

So a published CCU–JED fare beats CCU–DAC + DAC–JED even when the sum is cheaper (7.7.1.2, 7.7.1.4, 7.7.3.2). A mixed-RBD leg (K then B) cannot match one fare class, so it falls through to two components (7.7.1.5).

### 2.5 Fare selection per component (steps 1–5, 10, 26)

```
candidates(C, pax, ctx):                      // C = (from, to, segments), direction-aware
  marketFrom, marketTo =
      (C.from, C.to)                                   if OW component or outbound half
      (PU.origin side first, i.e. reverse of C)        if inbound half of RT/CT/OJ  // "½RT of DAC–MED–DAC" for MED–DAC (7.7.2.3)
  rows = Fare where dep=marketFrom and arr=marketTo                                // step 1 city pair, 4 origin, 5 destination
                  (if no rows and fareClass not directional: try reverse leg)
             and effective at saleAt
             and fareClass.active and fareClass.carrier = validatingCarrier
             and fareClass.rbd == s.rbd for EVERY segment s in C                   // step 10 RBD ↔ fare basis
             and row.currency != "NR"                                             // NR = not rated → not saleable
  rows += constructedAddOnFares(C)                                                // §2.7.3, only if no published row passed
  for each row: run eligibility (§2.6) for C and pax; drop failures, keep reasons
  amount(row, C):
      base = (channel==GDS and row.gdsOw?) ? row.gdsOw : row.ow                    // GDS columns, 2.7
      rt   = (channel==GDS and row.gdsRt?) ? row.gdsRt : row.rt
      rt   = rt ?? (rule.PTC.rtCoef ?? (fareSetup.applyRtCoefficient ? 2 : null)) × base
      if C is half of a RT/CT/OJ PU:
           fare = rt/2 if rt present; else base if rule allows OW as ½RT (7.2 ½RT); else ineligible
      else fare = base
      yq, yr  = row.yq/row.yr (GDS variants for GDS); halved likewise for ½RT? → NO: YQ/YR are per component as filed (G11)
  currency choice among rows of the same class (step 26 "with currency code"):
      prefer row.currency == LCF(POS country); else currency of country(C.from); else USD; else any
      drop rows whose conversion to paymentCurrency is Restricted (2.20)
  return eligible rows sorted by fare (in paymentCurrency) then classLevel
```

**Flight Number / Flight Restriction (steps 2, 3)**: the Flight Application category gives an include or exclude list of flight numbers (ranges allowed, e.g. 100-110) and a filter type. Every segment's `marketingCarrier+flightNumber` must pass. **Carrier (7.3.1)**: marketing and operating carriers must be in the fare's carrier or Interline category. The validating carrier must equal `FareClass.carrier`. **Routing (7.3.1)**: for a mileage fare see step 21. For a routing fare, the sequence of points must be in the Combinations/Routing list, if one is configured.

### 2.6 Eligibility: every rule category

Rows run in SRS step order. "Scope" says what the check runs on. Any failure removes the fare from the candidates for that component and records `{step, category, reason}`. When no fare is left, those reasons are returned.

| Step | Category (SRS §2.3 card) | Data needed | Check |
|---|---|---|---|
| 1 | City pair | Fare.dep/arr, Inventory city pair & market | Component O&D matches the fare market (city or airport level). |
| 2 | Flight number | Flight Application: list, filter type | Each segment's flight is in the include list / not in the exclude list. |
| 3 | Flight restriction | Flight Application, Interline | Operating/marketing carrier allowed. No excluded flight. |
| 4 / 5 | Origin / Destination | Fare.dep / Fare.arr | Equality (direction per §2.5). |
| 6 | Day, time, seasonality | Day & Time (days of week, time range), Advance Seasonality (season type, start/end), Fare.season | Each segment's local departure weekday and time fall in range. Departure date of the component's first segment falls in the season (travel season). If the season type is "sale", use `saleAt`. |
| 7 | Journey type | §2.3 | Fare usable for jt: an OW-only class (no RT and no coefficient) cannot be a ½RT, and vice versa. Tour code Trip Type. Tax Journey Type. |
| 8 | Stopover & transfer | Stopover: min/max stopovers, charge, first-stop charge, currency. Transfer: types, max transfers, define arrival flight | #stopovers inside C ≤ max (0 if not permitted → forces a break, 7.7.1.4). #transfers ≤ max. Charges go to §2.7.4. |
| 9 | Point of sale | Point of Sales category (countries/cities/offices) | `pointOfSale` is in the allowed set and not excluded. Also gives SITI/SOTO eligibility (7.7.2.2). |
| 10 | RBD & fare basis | FareClass.rbd | Booked RBD == fare-class RBD on every segment of C. |
| 11 | Sales restriction | Sales Restriction (channel, sale dates, agency/corporate), Tickets (e.g. e-ticket only), FareType PRIVATE | `channel` allowed. `saleAt` in the sale window. Agency/corporate allowed. Private fare needs a match. |
| 12 | Passenger type | Passenger Type & Eligibility rows {code, % base, % YQ/YR, RT coef, dates}, Fare.ptc rows | A PTC is eligible if a Fare row exists for it OR the rule lists it OR PassengerType(2.21) gives `pctOfBasePrice`. Otherwise PTC_NOT_ELIGIBLE. |
| 13 | Min stay & travel restriction | Min & Max Stay (min, unit, operating period), Travel Restriction (earliest/latest travel, complete-by) | RT/CT/OJ: inbound departure − outbound departure ≥ min stay. All segments within the travel window. |
| 14 | Max stay | Min & Max Stay | Return travel must *start* no later than outbound departure + max stay. |
| 15 | Fare combination | Combinations (location/zone/city/airport, end-on-end, OJ allowed and types, combinable rule codes) | Every pair of components in a PU, and every pair of PUs, is permitted. OJ different-country (7.7.2.4) needs an explicit permit. |
| 16 | Blackout | Blackouts (date ranges) | No segment of C departs inside a blackout. |
| 17 | Surcharge determination | Fare.yq/yr, Stopover charges | Work out which surcharges apply (amounts in §2.9). |
| 18 | Accompanied travel | Passenger Type & Eligibility / Additional Rules (accompanying PTC, min count) | E.g. INF/CHD fares need ≥1 ADT on the same PNR and segments. An INF without seat needs 1 ADT per INF. |
| 19 | Change penalty | Penalty Setup (Re-Issue rule set) | Attach the penalty table to the output (§4.3). Does not reject a fare. |
| 20 | Refund penalty | Penalty Setup (Refund, Void) | Attach. Does not reject a fare. |
| 21 | HIP & mileage | Fares of intermediate markets, TPM and MPM (Inventory city pair `tpm`/`mpm`) | §2.7.2. May raise the amount or force a break. |
| 22 | Child discount | §2.8 | Derive CHD/INF amounts. |
| 23 | Tour code | Additional Rules ("tour code mandatory"), TourCode (2.26) | If the rule requires a tour code and none valid is given → reject. If a code is given, validate it (§2.8). |
| 24 | Agent discount | AgentDeal (G12) | Applies only when channel ∈ {EXTRANET, AGENCY, GDS} and agencyId matches. |
| 25 | Other discount | Tour/promo/corporate (2.26, Web Class promo code) | §2.8. |
| — | FFP | FFP category; Waiver.ffpLevel | No price effect in v1. Tour code "Prevent FFP Miles" flag is carried to output. |
| — | Ticket Endorsement | Endorsement text | Copied to output `endorsements`. |
| — | Time Limit | Rule TLM category + 2.5 | §2.10. |
| — | Tickets | validity override, e-ticket | Sets `ticketValidity` (default 365 days). |

Steps 26–30 (selection, total, tax, surcharge, sales report) are computation steps (§2.7–2.11, §5). 7.4.2 lists Total (27) before Tax (28) and Surcharge (29). The engine computes 28 and 29 first; step 27 is the final sum (Gap G2).

### 2.7 Construction

#### 2.7.1 Component and PU totals

```
priceSplit(split, pax):
  for C in split: pick best eligible row (§2.5); C.fare, C.fareBasis, C.currency, C.source = PUBLISHED|CONSTRUCTED
  for PU (RT/CT/OJ): verify combination (step 15);
      RT check: if out.fare != in.fare (½RT amounts in same currency) → relabel jt = CT (pricing unchanged)
  total(split) = Σ convert(C.fare + C.surcharges, C.currency → paymentCurrency)
```

#### 2.7.2 HIP and mileage (step 21)

```
hip(C):                                          // OW components and each half of a PU
  pts = intermediate ticketed points of C that are STOPOVER points
        (and all ticketed points if Rule.Additional.hipAllPoints)
  for every ordered pair (X, Y) of points in [C.from] + pts + [C.to], X before Y, (X,Y) != (C.from,C.to):
      f = best published fare X→Y with the same fare basis (or same RBD and fare type) valid for the PTC
      if f exists and amount(f) > C.fare (same currency after conversion):
          C.fare = amount(f); C.hip = {from:X, to:Y}           // fare raised to the higher intermediate fare
mileage(C):                                      // only if fare.routingType == MILEAGE and MPM known
  tpm = Σ TPM(seg) over C's segments (excluding side trips), TPM(seg) = cityPair.tpm ?? cityPair.distanceMiles ?? great-circle miles
  MPM = cityPair(C.from, C.to).mpm (Inventory) unless the fare overrides it
  if tpm ≤ MPM: ok
  else excess% = (tpm/MPM − 1)×100 → EMS 5/10/15/20/25 % surcharge on the component fare (by 5-point bands)
       > 25 % → component invalid (must break)          // G7: EMS bands are IATA, not in SRS
```

#### 2.7.3 Add-on (constructed) fares (7.3.3, 7.7.3.1)

```
constructedAddOnFares(C):                       // only if no published C.from→C.to row is eligible
  for each AddOn a with a.point == C.from (or C.to), effective, matching RBD/fare class/PTC:
      G = a.gateway; need published fare G→C.to (or C.from→G) of a fare class whose RBD == every segment's RBD
      constructed.ow  = a.owAmount + pub.ow
      constructed.rt  = 2·a.owAmount + pub.rt                 // "USD 30.00 OW = USD 60.00 RT"
      constructed.fareBasis = pub.fareBasis ; constructed.rule = pub.rule ; source = CONSTRUCTED
      currency: if a.currency != pub.currency → convert add-on to pub.currency (§2.11)
  an AddOn is never a candidate on its own for an international component (7.7.3.1 WARNING);
  a purely domestic CGP–DAC journey uses the domestic published fare, not the add-on
```

The add-on point (CGP) and gateway (DAC) are transfer points (`x/DAC`). A stopover at the gateway is allowed only if the published fare's Stopover category allows it.

#### 2.7.4 Stopover (Q) charge (7.3.3, 7.7.1.3)

```
for each STOPOVER point P inside component C (not a fare break):
   n = ordinal of the stopover on the PU
   q = (n == 1 and rule.Stopover.firstCharge present) ? firstCharge : rule.Stopover.charge
   add surcharge {code:"Q", amount:q, currency:rule.Stopover.currency, point:P} per passenger
   CHD/INF: × pctYQYR of the PTC (same as YQ/YR, §2.8); INF without seat: × pctYQYR as well (G11)
```

#### 2.7.5 Mixed RBD, surface, end-on-end

- **Mixed RBD** (7.7.1.5): there is no special handling. Step 10 makes any one-component split invalid, so each RBD run becomes its own component with its own fare basis. The constructed total is the sum converted to the ticketing currency.
- **Surface** (7.7.2.3–4): a SURFACE segment has no coupon, no fare and no tax. It is a mandatory break, and the journey becomes OJ. Each flown half is priced at ½RT from the PU origin market. A different-country surface needs step 15 to permit "international OJ".
- **End-on-end** (7.2, 7.3.3): OW PUs are summed. RT/CT PUs combined at a point (A–B–A + B–C–B) are each evaluated independently, then summed. Combinations must permit it.

### 2.8 Passenger-type amounts and discounts (steps 22, 24, 25; 7.3.4)

Applied per component, per passenger. Base = the component base fare (after HIP/EMS). "S" = YQ, YR and Q.

```
ptcAmounts(C, ptc):
  1. if a Fare row exists for ptc (CH / INF) with the same class/market/currency → use it as filed (no %)
  2. else if Rule.PassengerType row for ptc: base = ADT.base × pctBase/100 ; S = ADT.S × pctYQYR/100
          (rtCoef from this row overrides the RT coefficient for this PTC)
  3. else if PassengerType(2.21).pctOfBasePrice: base = ADT.base × pct/100 ; S = ADT.S (100 %)  // G10
  4. else → PTC_NOT_ELIGIBLE
  INF without seat (seatsOccupied = 0): no seat inventory check; penalty = 0 (2.16)

discounts(C, pax):                                     // in this order, each on the running base fare only
  tourCode (step 23/25) if valid:
     checks: status Active; saleAt in Booking Date From/To (GMT) and Time Range; usage < limit;
             Booking Only → not on reissue; Trip Type ∈ {jt}; PNR pax count in [min,max];
             Eligible Flight Numbers; First Airport == first origin; agency ∈ Extranet Agencies (if set);
             POS / PTC / Fare Basis / Segments lists; Group PNR flag
     scope: First Coupon Only → only the first component; All Coupons Eligible → every component must pass, else none
     PCT → base −= base × v/100 ;  FIXED → base −= v (in paymentCurrency, G13), floor 0
  agentDiscount (step 24) per AgentDeal: PCT or FIXED on base
  otherDiscount (step 25): corporate / promo (Web Class Related Promo Code) — same mechanics
  record each as discounts[] {type, code, amount}
commission (step 30): base for commission = discounted base if TourCode.commissionOnDiscountedFare else pre-discount base
```

### 2.9 Surcharges (steps 17, 29)

Per passenger and component: YQ and YR from the selected Fare row (GDS variants for channel GDS), scaled by the PTC (§2.8), plus Q (§2.7.4). YQ/YR are not halved for ½RT components. They are filed per leg, and each component is a leg (Gap G11).

### 2.10 Taxes (step 28)

```
taxes(itin, pax, fares):
  for each Tax t with t.applicable:
     row selection: latest sector row with effectiveDate ≤ saleAt
     skip if t.journeyType set and != jt (OW→One Way, RT→Round Trip, CT/OJ/multiCity→Multi City)
     skip if t.flightTypes == DIRECT_ONLY and the itinerary has >1 AIR segment per direction; CONNECTING_ONLY likewise
     skip if intl/dom flag doesn't match (domestic = all ticketed points in one country)
     skip if any exemption matches: pax.ptc, component.fareBasis, segment.aircraftType, channel, POS, cabin, origin airport
     skip if fareClass.iataTaxExempt and t is an IATA tax (G14: flag `isIata` on Tax)
     applicable segments = all AIR segments if t.allLegs else segments with (origin,dest) == (row.dep,row.arr)
     for each applicable segment s:            // unit = per passenger per coupon (G15)
         amt = row.mode == FIXED ? row.amount
                                : row.pct/100 × proratedBase(s)          // base fare share of s (TPM prorate within its component)
         amt = convert(amt, row.currency → paymentCurrency)
     if t.includedInBaseFare: report the tax but do not add it to total (it is inside the fare)
  output per tax: {code, name, amount, currency, refundable, includeInRevenue, segNos}
```

### 2.11 Currency conversion and rounding

```
rate(c, at) = ExchangeRate(c).rate effective at `at` (scheduled rates apply from their GMT instant), BDT per 1 c; rate(BDT)=1
convert(x, from → to, at=saleAt):
   if from == to: return x
   if Restricted(from,to): fail CURRENCY_CONVERSION_RESTRICTED  (BDT pairs can never be fully restricted, 2.20)
   return x × rate(from) / rate(to)               // triangulate through base BDT (7.7.1.3 "USD converted to INR using ROE")
```

Order of operations:

1. Keep component amounts in their filed currency at 2 dp.
2. Convert each component to the **pricing currency** of the ticket. For a single-currency itinerary this is the filed currency (e.g. USD for 7.7.2.3). For a mixed one it is the LCF of the POS (INR in 7.7.1.3/7.7.1.5).
3. Sum to the **fare total**.
4. If paymentCurrency ≠ pricing currency, compute **equivalentFarePaid** = convert(fareTotal) (BSR, 7.2).
5. Convert taxes and surcharges directly into paymentCurrency.

Rounding (Gap G3, a recommendation only): all arithmetic uses decimals. Intermediate results are kept at 2 dp, ROUND_HALF_UP. Each currency has `decimals` and `roundingUnit` (defaults: BDT 0 dp unit 1, INR 0 dp unit 1, USD 2 dp unit 0.01). Final per-passenger fare, each tax and the total are rounded to that unit, HALF_UP. NUC is not used in v1, because exchange rates are kept against BDT. The fare calculation line still shows filed amounts and the rates used.

### 2.12 Penalties attached and time limit (steps 19, 20; 2.5)

- **Penalties**: for each component, select the active Penalty Setup record by (component O&D, else journey O&D) × fareBasis × PTC, effective at `saleAt`. Output the Re-Issue, Refund and Void tables as filed. Amounts are evaluated at transaction time (§4.3).
- **Ticketing time limit**: `TTL = min(...)` over:
  - (a) every matching TimeLimitRule (fareBasis × PRBD × channel, Active, where `departure − bookingAt` lies in [FROM, TO]). Its deadline is `min(bookingAt + afterBooking, firstDeparture − beforeFlight)`. Units are hours unless the row says otherwise (Gap G16).
  - (b) the Rule's TLM category, computed the same way.
  - (c) the Inventory RBD-band TTL for each segment. Inventory still computes this itself at hold/confirm (`service.time_limit`). The engine returns (a)/(b) as `fareTtl`, and Sales passes `min(fareTtl, inventory TTL)` as `ticketTimeLimit` on confirm.
  - (d) `firstDeparture`.

  If TTL ≤ now, the quote is still returned with `ttlExpired=true`.

### 2.13 Selection modes

- **AS_BOOKED**: each segment's RBD is fixed. The engine returns the cheapest valid split under the §2.4 precedence. Ties go to the lower `classLevel`, then the lexically smaller fare basis.
- **LOWEST_PER_RBD** (shopping): for each journey and each RBD with seats > 0 (supplied by Sales from the Inventory search), run AS_BOOKED with that RBD on all segments. Return ADT/CHD/INF amounts and the total for the requested passenger mix.

### 2.14 Output

```
Quote {
  quoteId, requestId, createdAt, expiresAt (= min(TTL, createdAt+30min)), saleIndicator, journeyType, jtSubtype, multiCity,
  pricingCurrency, paymentCurrency, ratesUsed: [{currency, rate, effectiveAt}],
  pricingUnits: [ { type: OW|RT|CT|OJ, components: [ {
       compNo, from, to, segNos, viaPoints: [{point, kind: STOPOVER|TRANSFER}], fareBasis, rbd, ruleCode,
       source: PUBLISHED|CONSTRUCTED, construction: {addOn?, published?, hip?, ems%?}, filedCurrency, half: bool,
       perPtc: { ADT:{base, yq, yr, q, discounts[]}, CHD:{…}, INF:{…} } } ] } ],
  perPassenger: [ { paxId, ptc, baseFare, equivalentFarePaid?, surcharges[{code,amount}], taxes[{code,amount,segNos,refundable}],
                    discounts[], total } ],
  perSegment: [ { segNo, inventoryFlightId, fareBasis, rbd, compNo,
                  byPtc: {ADT:{base, surcharges, taxes, total}, CHD:{…}, INF:{…}} } ],
       // proration of a multi-segment component: firstSegmentFarePct if the component is exactly an Inventory
       // connecting flight, else by TPM; last segment absorbs rounding. Feeds Sales fareBreakdown and Inventory confirm `fares`.
  totals: { base, surcharges, taxes, fees, grand, byPtc: {ADT:{count, unit, subtotal}, …} },
  fareCalcLine: "CCU BS X/DAC BS JED 41200.00 KOW INR41200.00END ROE USD83.00",           // primary fare calc line (retained on reissue)
  rules: { endorsements[], ticketValidityDays, minStay?, maxStay?, tourCode? },
  penalties: { reissue: [...], refund: [...], void: [...] },
  ticketingTimeLimit, ttlExpired,
  baggage: { weightKg, excessPerKg },
  fallback: false | { reason, formula: "DUMMY_V1" },                                       // §6.4
  trace: [ {step, componentKey, fareRowId, result, reason} ]                               // NFR 3.2 traceability
}
Errors: INVALID_ITINERARY, PTC_AGE_MISMATCH, PTC_NOT_ELIGIBLE, NO_APPLICABLE_FARE{reasons[]}, UNSUPPORTED_JOURNEY,
        CURRENCY_CONVERSION_RESTRICTED, RATE_NOT_FOUND, TOUR_CODE_INVALID{reason}
```

## 3. Acceptance tests from SRS 7.7 (fare construction examples)

**Convention.** Values marked **[SRS]** are quoted exactly from 7.7. Values marked **[FX]** are test fixtures I chose, because the SRS states the construction but no amount. A test passes when the structural assertions (journey type, components, fare basis, source, Q) hold *and* the amounts match. Every test runs with `mode=AS_BOOKED`, 1 ADT and no tax rows (except AT-01), so the base fare and fare total are what is being tested.

**Shared fixture set FX-0**

| Item | Value |
|---|---|
| ExchangeRate (BDT per unit) | USD 122.73 (= the SRS 7.2 BSR example) [SRS]; INR 1.47 [FX] |
| Rounding | per §2.11 (USD 0.01, INR 1, BDT 1, HALF_UP) |
| Rule R-STD | no restrictions; Stopover max 1, charge INR 1,000.00 [FX]; Combinations allow end-on-end, RT, OJ (same and different country) |
| Rule R-NOSTOP | Stopover max 0 |
| Fares (ADT) | DAC–SPD **KOW** BDT ow 5,000.00 [SRS] · CCU–JED **KOW** INR ow 40,000 [FX] · CCU–DAC **KOW** INR ow 8,000 [FX] · DAC–JED **KOW** USD ow 400.00 [FX] · DAC–JED **BOW** USD ow 350.00 [FX] · DAC–JED **KRT** USD rt 3,000.00 [SRS, 7.7.3.1 and 2×1,500 in 7.7.2.3] · DAC–MED **KRT** USD rt 4,000.00 [derived from SRS ½RT 2,000.00] · DAC–DXB **KRT** USD rt 1,200.00 [FX] · DAC–CGP **KRT** BDT rt 9,000 [FX] · DAC–CCU **KRT** BDT rt 14,000 [FX], Point of Sales = BD only · DAC–SYD **KOW** USD ow 900.00 [FX] · DAC–SIN **KOW** USD ow 300.00 [FX] · SIN–SYD **KOW** USD ow 500.00 [FX] |
| AddOn | CGP→DAC, RBD K, USD ow 30.00 [SRS] |
| Fare classes | KOW (RBD K, OW), KRT (RBD K, RT), BOW (RBD B, OW) |

Times: a "transfer" fixture has 3 h ground time and a "stopover" fixture has 48 h.

### AT-01: Domestic OW (7.7.1.1)

- **In**: POS BD. DAC–SPD, RBD K.
- **Extra fixture**: tax BD-DOM FIXED BDT 500.00, domestic, per segment [FX].
- **Expect**:
  - jt = OW, 1 component DAC–SPD, fareBasis **KOW**, source PUBLISHED.
  - baseFare **BDT 5,000.00** [SRS]. Taxes BDT 500.00. Total **BDT 5,500**.
  - paymentCurrency = pricingCurrency = BDT. No equivalent fare.

### AT-02: Multi-city, through fare (7.7.1.2)

- **In**: POS IN. CCU–DAC (K), transfer, DAC–JED (K).
- **Expect**:
  - jt = OW, multiCity = true. **1 component CCU–JED**, fareBasis **KOW/KOW** on both coupons.
  - source PUBLISHED. Fare INR 40,000. DAC is a TRANSFER.
- **AT-02b (precedence)**: add CCU–DAC KOW INR 5,000 and DAC–JED KOW USD 100 (sum ≈ INR 13,349, cheaper). The result must still be the CCU–JED through fare, INR 40,000 (7.3.3).
- **AT-02c (RT variant)**: CCU–DAC–JED, then JED–DAC–CCU. Add CCU–JED KRT INR rt 70,000 [FX].
  - Expect jt = RT: 2 components CCU–JED and JED–CCU, each the ½RT INR 35,000. Total INR 70,000.

### AT-03: Multi-city, stopover allowed at DAC (7.7.1.3)

- **In**: POS IN. CCU–DAC (K), **48 h at DAC**, DAC–JED (K). Rules R-STD.
- **a. Through fare filed.**
  - 1 component CCU–JED **KOW**. DAC is a STOPOVER.
  - Fare INR 40,000 + Q INR 1,000. Fare total **INR 41,000**.
- **b. No CCU–JED fare (remove it).**
  - 2 components: CCU–DAC KOW INR 8,000.00, and DAC–JED KOW USD 400.00 → INR 400 × 122.73 / 1.47 = 33,395.92.
  - Sum INR 41,395.92 → **INR 41,396**.
  - DAC is now a fare break, so no Q applies.
  - Fare calc shows both filed amounts and the rates.
- **c. RT variant of b** (adds JED–DAC–CCU with 48 h at DAC; KRT fares CCU–DAC INR rt 15,000, DAC–JED USD rt 760.00 [FX]; no CCU–JED fare).
  - Both directions break at DAC, so the engine forms two RT pricing units end-on-end: CCU–DAC–CCU and DAC–JED–DAC (7.2 formula A–C = A–B–A + B–C–B).
  - Each sector uses its ½RT: INR 7,500 + USD 380.00 (= INR 31,726.12) per direction. Total INR 2 × 39,226.12 = 78,452.24, so **INR 78,452**.
  - jt = RT. Pricing units: RT, RT. Every component has `half=true`.
- **d. Q charge** (SRS: "If a stopover charge applies, add a Q Surcharge").
  - In (a): surcharges contain `{code:Q, amount:1000, currency:INR, point:DAC}`. The total includes it.

### AT-04: Multi-city, stopover NOT allowed (7.7.1.4)

- **In**: POS IN. CCU–**x/DAC** (3 h)–JED, both K.
- **Expect**: jt = OW, 1 component CCU–JED **KOW**, INR 40,000. No Q. DAC is a TRANSFER.
- **AT-04b**: as AT-04, but 48 h at DAC and CCU–JED KOW uses R-NOSTOP.
  - The through fare is ineligible at step 8.
  - So the engine falls to sector fares (= AT-03b amounts, **INR 41,396**).
- **AT-04c**: no through fare. Expect sector construction, **INR 41,396**.

### AT-05: Mixed RBD, no stopover (7.7.1.5)

- **In**: POS IN. CCU–x/DAC in **K**, DAC–JED in **B**. CCU–JED KOW is still filed.
- **Expect**:
  - 2 components: CCU–DAC **KOW** INR 8,000.00, and DAC–JED **BOW** USD 350.00 → INR 29,221.43.
  - Total **INR 37,221**. The CCU–JED KOW through fare is NOT used (step 10 fails on segment 2).
  - No Q (transfer). Fare bases reported per coupon: KOW, BOW.

### AT-06: Domestic RT (7.7.2.1)

- **In**: POS BD. DAC–CGP (K) then CGP–DAC (K), 3 days apart.
- **Expect**: jt = RT. 2 components, each ½RT of **KRT** = BDT 4,500. Total **BDT 9,000** = the RT fare ("½ RT + ½ RT = RT Fare" [SRS]).

### AT-07: RT to same country, SITI (7.7.2.2)

- **In**: POS BD, ticketing BD. DAC–CCU–DAC, K.
- **Expect**: jt = RT. saleIndicator **SITI**. KRT DAC–CCU, BDT 7,000 + 7,000 = **BDT 14,000**.
- **AT-07b**: the same itinerary sold with POS IN.
  - saleIndicator SOTO, and the KRT row fails step 9 (Point of Sales = BD).
  - Expect NO_APPLICABLE_FARE (fallback disabled), with reason `{step:9, category:"Point of Sales"}`.

### AT-08: Surface sector in the same country (7.7.2.3)

- **In**: POS BD. DAC–JED (K), SURFACE JED–MED, MED–DAC (K).
- **Expect**:
  - jt = **OJ** (TURNAROUND_OJ, surfaceSameCountry = true).
  - Component 1 DAC–JED: ½RT of **KRT** DAC–JED–DAC = **USD 1,500.00** [SRS].
  - Surface: no coupon, no fare, "Not ticketed" [SRS].
  - Component 2 MED–DAC: ½RT of **KRT DAC–MED–DAC** (a market taken from the origin side) = **USD 2,000.00** [SRS].
  - Total fare **USD 3,500.00** [SRS]. pricingCurrency USD.
  - If paymentCurrency = BDT: equivalentFarePaid = 3,500.00 × 122.73 = **BDT 429,555** (derived from the SRS BSR example).

### AT-09: Surface sector between different countries (7.7.2.4)

- **In**: POS BD. DAC–JED (K), SURFACE JED–DXB (SA→AE), DXB–DAC (K).
- **Expect**:
  - jt = OJ, surfaceSameCountry = false. Step 15 must find an "international OJ" permit (R-STD has one).
  - ½RT DAC–JED (Dhaka market) USD 1,500.00 + ½RT **DAC–DXB** (Dhaka market) USD 600.00 = **USD 2,100.00**.
- **AT-09b**: the Combinations rule forbids OJ between different countries. Expect NO_APPLICABLE_FARE, with reason step 15.

### AT-10: Add-on constructed through fare (7.7.3.1)

- **In**: POS BD. CGP–x/DAC–JED, then JED–x/DAC–CGP, all K. No CGP–JED fare is published.
- **Expect**:
  - jt = RT. 2 components CGP–JED and JED–CGP. source **CONSTRUCTED**, fareBasis KRT.
  - Each component = ½ × 3,000.00 + 30.00 = USD 1,530.00.
  - Published DAC–JED–DAC **USD 3,000.00** + add-on **USD 60.00 (2 × USD 30.00 OW)** = **USD 3,060.00** [SRS].
  - `construction.addOn = {point:CGP, gateway:DAC, amount:30.00}` on each component.
- **AT-10b**: an itinerary of CGP–DAC only (domestic), with no domestic CGP–DAC fare filed.
  - The add-on must NOT be used on its own [SRS WARNING].
  - Expect NO_APPLICABLE_FARE (or fallback when enabled).

### AT-11: Through fare, multi-city DAC–SIN–SYD (7.7.3.2)

- **In**: POS BD. DAC–SIN (K), transfer, SIN–SYD (K).
- **a. DAC–SYD filed.** Expect 1 component DAC–SYD **KOW**, **USD 900.00**.
- **b. DAC–SYD not filed.** Expect 2 components: DAC–SIN USD 300.00 + SIN–SYD USD 500.00 = **USD 800.00** (the "Alternative Constructed Fare" [SRS]).

### AT-12: Cross-cutting invariants (run against every test above)

- `total = Σ base + Σ surcharges + Σ taxes(not includedInBaseFare)`.
- Σ `perSegment.byPtc.total` = `perPassenger.total` (proration closes exactly).
- Every AIR segment appears in exactly one component. SURFACE segments appear in none.
- `trace` holds one entry per step per candidate fare examined (NFR 3.2).

## 4. Reissue and refund (SRS 7.5, 7.6)

### 4.1 Common inputs

```
OriginalTicket { ticketNumber, issuedAt, quoteSnapshot (full Quote incl. fareCalcLine, perSegment, taxes[] with refundable flag),
                 coupons: [ {couponNo, segNo, status: OPEN|FLOWN|CHECKED_IN|BOARDED|EXCHANGED|REFUNDED|VOID|…} ], fop, validUntil }
usage(t) = UNUSED if no coupon in {FLOWN, CHECKED_IN, BOARDED}; PARTIALLY_USED if a prefix of coupons is FLOWN (sequential use);
           otherwise INVALID_COUPON_SEQUENCE
```

Penalty lookup is done in `penaltyFor(type, ticket, actionAt, legsAffected)`. It is shared by all three flows (§4.3).

### 4.2 Reissue

```
reissueQuote(orig, newItinerary, actionAt, channel, pos):
  u = usage(orig)
  require actionAt ≤ orig.validUntil, and the coupons to change are OPEN
  if u == UNUSED:                                                         // 7.5.2
     newQ = quote(newItinerary, saleAt=actionAt, same pax, channel, pos)   // SRS: "steps 1–14"; see G18
     addFare  = max(0, newQ.fareTotal − orig.fareTotal)                   // compare fare, surcharges …
     addSurch = max(0, newQ.surcharges − orig.surcharges)
     addTax   = per tax code: max(0, newTax[code] − origTax[code])         // "record additional taxes in the Tax Box"
     residual = max(0, orig.fareTotal − newQ.fareTotal)                   // not refunded, recorded only (G18)
     validity = actionAt + 365 days
  else:                                                                   // PARTIALLY_USED, 7.5.3
     fullNew  = flownSegments(orig) + newItinerary(remaining)
     newQ     = quote(fullNew, saleAt=actionAt)                           // full new journey
     addFare  = max(0, ½ × (newQ.fareTotal − orig.fareTotal))             // "subtract previous from new and take half"
     addTax   = per tax code over the NEW remaining segments: max(0, new − orig on the corresponding unused coupons)
     validity = orig fare validity for the remaining journey (= orig.validUntil, bounded by the fare's max stay)
  penalty = penaltyFor(REISSUE, orig, actionAt, legsAffected(orig, newItinerary))   // step 19 — collected on MCD
  return ReissueQuote {
     usage: u, newQuote: newQ, additionalFare: addFare (display "BDT 3,000A"), additionalSurcharges, additionalTaxes[],
     penalty {amount, currency, ruleRow, waived: bool, firstChangeFree: bool}, residualValue,
     totalToCollect = addFare + addSurch + Σ addTax + penalty,
     exchangeBox: orig.ticketNumber, fareCalcLine: orig.fareCalcLine (retained), newValidity: validity,
     mcd: {type:"REISSUE", amount: penalty (+ charges)},
     couponUpdates: [orig unused coupons → EXCHANGED] }
```

When the reissue is committed (`POST /transactions {type: REISSUE}`):
- the original coupons go to EXCHANGED (7.5.2 step 8);
- a new ticket number is drawn from stock (§5.2);
- the Sales Report line records the additional fare, taxes and penalty (step 9).

**Expected outputs (acceptance)**

| ID | Scenario | Input | Expected |
|---|---|---|---|
| RI-1 | Unused, higher fare | orig DAC–CGP KOW BDT 4,000 [FX] + tax 500. New date, priced MOW BDT 7,000 [FX], same tax. Re-Issue rule: When 24 → ADT fixed 500 [FX]. Action 72 h before departure. | additionalFare **BDT 3,000A** (= the SRS example string), additionalTaxes 0, penalty 500, totalToCollect BDT 3,500. Orig coupon EXCHANGED. Exchange box = orig ticket. Validity = action + 365 d. |
| RI-2 | Unused, lower fare | as RI-1, new fare BDT 3,500 | additionalFare 0, residualValue BDT 500 (not refunded), penalty 500, collect 500. |
| RI-3 | Unused, first change free | as RI-1, rule First Change Free = Both Legs, first reissue of the ticket | penalty 0, collect 3,000. |
| RI-4 | Unused, waiver | as RI-1, with an active Waiver matching fare basis, leg, PTC and the Modification transaction date | penalty 0 (waived = true). |
| RI-5 | Partially used | orig RT DAC–JED–DAC KRT USD 3,000.00. Outbound FLOWN. New inbound date, so full new journey priced USD 3,600.00 [FX]. Penalty USD 50 [FX]. | additionalFare **USD 300.00** (= ½ × (3,600 − 3,000)), penalty USD 50, collect USD 350 + additional taxes. Validity = orig validity. Flown coupon stays FLOWN. Unused coupon → EXCHANGED. |
| RI-6 | INF without seat | any reissue for an INF with seatsOccupied = 0 | penalty 0 (2.16 hard rule). |

### 4.3 Penalty evaluation (shared)

```
penaltyFor(type ∈ {REISSUE, REFUND, VOID}, ticket, actionAt, legsAffected):
  if pax is INF without seat → 0
  rec = Penalty record active at ticket.issuedAt (G20) for (component O&D or journey O&D) × fareBasis × PTC
  if none → 0 with warning PENALTY_NOT_FILED (fallback mode: BDT 2,500 / USD 50, as Sales today)
  set = rec.ruleSet[type]
  h = hours(firstAffectedDeparture − actionAt)            // negative after departure
  rows = set.rows filtered by Flight Condition: First Leg if only outbound affected, Return Leg if only inbound,
         Both Leg if both (if no Both-Leg row: sum of First + Return)
  row = the row with the largest `When` such that When ≤ h ; if none → the row with the smallest When (most restrictive)
  amt = row.unit == FIXED ? row.amount[ptc] : row.amount[ptc]/100 × baseFare(affected components)
  if type == REISSUE and row.firstChangeFree covers legsAffected and ticket.reissueCount == 0 → 0
  if any Waiver matches (fareBasis, leg, PTC, transaction date window incl/excl bounds, travel date, booking date,
         flight period, flight numbers, FFP level) and its transaction type matches → 0     // AND logic; Void never waived
  return convert(amt, set.currency → ticket currency)
```

### 4.4 Refund

```
refundQuote(orig, couponIds?, actionAt):
  u = usage(orig); require coupons to refund are OPEN and actionAt ≤ validUntil (else NOT_REFUNDABLE)
  if VOID window (Void row applies, e.g. within 24 h of issue, same day) and u == UNUSED → voidQuote (full amount − void penalty)
  if u == UNUSED:                                                       // 7.6.2
     penalty = penaltyFor(REFUND, orig, actionAt, all legs)
     fareRefund = max(0, orig.fareTotal + orig.surcharges − penalty)
     taxRefund  = Σ orig.taxes where refundable                          // non-refundable taxes retained
     refund = fareRefund + taxRefund
  else:                                                                 // PARTIALLY_USED, 7.6.3
     used = flown components/segments
     hist = Σ over used sectors: OW fare (same fare class/RBD, PTC, market) valid at orig.issuedAt   // "One-Way Historical Fare" (G19)
            (+ YQ/YR of that OW fare)
     penalty = penaltyFor(REFUND, orig, actionAt, unused legs)
     fareRefund = max(0, orig.fareTotal + orig.surcharges − hist − penalty)
     taxRefund  = Σ refundable taxes on unused coupons only
     refund = fareRefund + taxRefund
  return RefundQuote { usage, fareRefund, taxRefund, taxesRetained[], historicalFare: hist?, penalty{…},
                       refundAmount: refund, currency: orig payment currency, fop: orig.fop,
                       mcd: {type:"REFUND", amount: refund, charges: penalty},          // money receipt (step 5 / step 4)
                       couponUpdates: unused → REFUNDED; used keep FLOWN }
```

| ID | Scenario | Input | Expected |
|---|---|---|---|
| RF-1 | Unused | DAC–CGP KOW BDT 4,000 [FX]. Taxes: BD-DOM 500 refundable, XX 200 non-refundable [FX]. Refund rows When 72 → 500, 24 → 1,000, 0 → 1,500, −1 → 2,000 [FX]. Action 48 h before departure. | row When = 24 → penalty 1,000. fareRefund 3,000, taxRefund 500, retained 200. **Refund BDT 3,500**. Coupons REFUNDED. MCD issued. |
| RF-2 | Unused, after departure (no-show) | as RF-1, action 2 h after departure | row −1 → penalty 2,000. Refund 2,000 + 500 = **BDT 2,500**. |
| RF-3 | Partially used | DAC–CGP–DAC KRT BDT 9,000 [FX]. Outbound FLOWN. OW historical DAC–CGP KOW at issue date BDT 5,000 [FX]. Penalty 500. Inbound refundable tax 500. | fareRefund = 9,000 − 5,000 − 500 = 3,500. taxRefund 500. **Refund BDT 4,000**. Outbound FLOWN, inbound REFUNDED. |
| RF-4 | Partially used, flown exceeds paid | as RF-3, historical OW BDT 9,500 | fareRefund 0 (floored). Refund = refundable taxes only. |

## 5. Sales reporting (7.8) and ticket inventory (7.9)

### 5.1 Transaction ledger (one immutable row per Issue, Reissue, Exchange, Refund, Void)

| Field | Source |
|---|---|
| transactionId, transactionType (ISSUE, REISSUE, EXCHANGE, REFUND, VOID), transactionAt (GMT), ticketDate | 7.8.3 |
| ticketNumber, conjunctionNumbers[], originalTicketNumber (exchange box), pnr, paxId, ptc | 7.8.3, 7.5 |
| quoteId, pricingDataVersion, fareCalcLine, fareBasis per coupon | NFR 3.2 traceability |
| fare (base), equivalentFarePaid + currency, surcharges {YQ, YR, Q}, taxes[{code, amount, includeInRevenue, refundable}] | 7.8.3 Fare/Taxes/Surcharge |
| charges[] (penalties, service fees, MCD/EMD numbers), reissueCharges, additionalCollection | 7.8.3 |
| refundAmount, taxesRetained | 7.8.3 |
| discounts[] (tour code, agent, other) | 7.3.4 |
| commission {basis, rate or amount, value} — basis = discounted fare if tour code `commissionOnDiscountedFare` | 7.8.1, 2.26 |
| netRevenue = fare + surcharges + Σ(taxes where includeInRevenue) + charges − refund − commission | 7.8.4 |
| pointOfSale {country, officeId}, channel, agencyId, userId (X-User) | 7.8.3 |
| fop {type: CASH, INV, CC; ccType, ccLast4 (never the full number); invoiceAccount} | 7.8.2 |
| currency, ratesUsed[] | 7.4 step 26 |
| fallbackPriced: bool | §6.4 |

The Sales Report (`GET /sales-report?from&to&pos&channel&agency&type`) is a read model over this ledger. It lists per-row values and totals of every element in 7.8.4: base fare, taxes, surcharges, additional charges, refund adjustments, reissue charges, and commission deductions.

### 5.2 Ticket stock and coupon lifecycle

- **TicketStock**: `{stockId, airlinePrefix (numeric validating code), fromNumber, toNumber, type (ETKT|EMD|MCD), receivedAt, loadedBy, status, allocatedTo? (office/channel)}`. Ranges must not overlap. Loading is an audited admin action (7.9.2 steps 1–2).
- **TicketNumber** ledger: `{number, stockId, status: AVAILABLE → ISSUED → (EXCHANGED | REFUNDED | VOID | CLOSED), pnr, transactionIds[]}`. Numbers are allocated atomically at ISSUE, REISSUE and MCD/EMD (step 3).
- **Coupon**: `{ticketNumber, couponNo, segNo, fareBasis, status}`, using the 7.2 coupon statuses. Pricing writes only EXCHANGED, REFUNDED and VOID. Inventory/DCS write CHECKED_IN, BOARDED and FLOWN.
- **Reconciliation job** (step 4): every ISSUED number has exactly one ISSUE ledger row. Coupon statuses agree with the ledger (REFUNDED ↔ REFUND row). Gaps in used ranges are reported.

## 6. Framework design recommendation

### 6.1 Service

- **Stack**: `pss-pricing`, using the Inventory stack. Python 3.13, FastAPI, SQLAlchemy 2, Alembic, Pydantic 2 camelCase `ApiModel`, SQLite in dev and PostgreSQL in prod, `Numeric(12,2)` money (rates `Numeric(18,8)`).
- **Conventions**: port 8090, prefix `/api/v1`, list envelope `{items,total,page,pageSize}`, errors `{message, errors}`, user from the `X-User` header.
- **Own database**: master data, quotes, transaction ledger and ticket stock.
- **Audit and history**: every master-data write produces a history row `{entity, id, before, after, user, at}` (NFR 3.2).
- **Background jobs**: bulk operations run as background jobs with `GET /jobs/{id}` (NFR 3.6), reusing Inventory's job pattern.
- **Publish model** (NFR 3.1): master data has `status DRAFT|PUBLISHED`, and the engine reads only PUBLISHED rows that are effective now (NFR 3.4). Each publish bumps `pricingDataVersion`, which invalidates the in-process caches. Every quote stores the version it used. All channels use the same `/quote`, so they cannot diverge. Channel differences come only from data (GDS columns, channel-scoped rules, TLM channel).

**Endpoints**

| Group | Endpoints |
|---|---|
| Classes | `/fare-classes`, `/rules` (+ `/rules/{code}/categories/{category}`), `/time-limits`, `/web-classes` |
| Fares | `/fare-seasons`, `/fares` (+ `/fares/check`, `/fares/duplicate`, `/fares/global-modification` (job), `/fares/export`), `/add-ons` |
| Taxes & penalties | `/taxes` (+ `/taxes/global-modification` (job), `/taxes/simulate`), `/tax-exemptions`, `/penalties` (+ `/penalties/copy` (job)), `/penalty-waivers` |
| Other settings | `/exchange-rates` (+ `/{ccy}/schedule`, `/{ccy}/history`), `/currency-restrictions`, `/passenger-types`, `/tour-codes`, `/other-services`, `/ancillaries`, `/atpco/generate`, `/atpco/export` |
| Engine | `POST /quote` (AS_BOOKED) · `POST /shop` (LOWEST_PER_RBD, batch of journeys × RBDs) · `POST /reprice` `{quoteId \| pnrSnapshot, saleAt}` returns a new quote plus a diff (used at ticketing when the quote has expired) · `POST /reissue-quote` · `POST /refund-quote` · `GET /quotes/{id}` |
| Ticketing | `POST /transactions` (commit ISSUE/REISSUE/REFUND/VOID: allocates numbers, writes ledger and coupons) · `GET /sales-report` · `/ticket-stock` |
| Ops | `/jobs/{id}`, `/history`, `/health` |

Taxes Simulation (2.15) is `POST /quote` restricted to the tax stage.

### 6.2 What it reads from Inventory

It reads over HTTP from `http://127.0.0.1:8080/api/v1`, with a TTL cache (reference data 5 min, invalidated on 404 or miss). It never writes to Inventory.

| Data | Endpoint | Use |
|---|---|---|
| Airports | `GET /operating-airports` | city, countryCode, currency (LCF of the POS/origin), GMT offset and DST (local ↔ UTC), domestic test |
| City pairs | `GET /city-pairs` | market Domestic/International, `tpm`, `mpm`, `distanceMiles` (mileage, HIP, proration) |
| RBDs | `GET /rbds` | validate `FareClass.rbd` on save (active letter). `level` for display order |
| Dated flights | `GET /dated-flights/{id}` | when the request carries only `datedFlightId`: flight number, carrier = flightNumber[0:2], legs, times, aircraftType |
| Connecting flights | `GET /connecting-flights` | `firstSegmentFarePct` for proration |

Currencies have no table in Inventory. The Pricing `ExchangeRate` table is the currency master, and airport `currency` is validated against it. Admin dropdowns (airports, RBDs) come from the same calls.

### 6.3 What Sales calls, and when

Sales backend `app/pricing.py` mirrors `app/inventory.py`: httpx client, `SALES_PRICING_API_URL`, timeout 8 s.

| When | Call | Change in Sales |
|---|---|---|
| Search results | `/inventory/flights` builds journeys as today, then calls `POST /shop {journeys:[{segments with rbd letters that have available > 0}], pax counts, channel, pos, currency}`. It attaches `journey.prices[rbd] = {adult, child, infant, taxPerPax, total, fareBasis, fallback}`. | Selection screens read `prices` instead of `getRbdPricing`. The RBD letter comes from `rbds[].rbd`, never the NAVS `code` (this fixes the seat-count bug). |
| Round trip / multi-city | Both directions are shopped OW for display. Once outbound and inbound are chosen, `POST /quote` with the combined itinerary returns the RT/½RT price. | The total shown on the passenger screen comes from that quote. |
| Passenger details → create PNR | `POST /quote` (AS_BOOKED, real pax with DOB) | PNR stores `pricing{quoteId, version, fareCalcLine, totals, ttl, fallback}`. `fareBreakdown` is built from `quote.perSegment`, keeping the current shape `{segmentId, route, passengers:[{passengerId,name,type,fare,tax}]}` plus `fareBasis`, `surcharges`, `taxes[]`. `fareRules` is filled from `quote.penalties`, so `getSegmentPenalty` stops using the 2,500 fallback. `booking_sync._fares()` sends `perSegment.byPtc.total` to Inventory confirm. `ticketTimeLimit = min(quote.ticketingTimeLimit, …)`. |
| Ticketing (status → TICKETED) | `POST /reprice` if the quote has expired or the PNR changed, then `POST /transactions {ISSUE, fop}` | Ticket numbers come from Pricing stock (G23). |
| Cart refund | `POST /refund-quote {ticket, couponIds, actionAt}`, then `POST /transactions {REFUND}` | Replaces `computeRefundForCoupons` amounts. Ancillary/SSR refunds stay in the cart. |
| Cart reissue / reroute | `POST /reissue-quote {ticket, newSegments}`, then `POST /transactions {REISSUE}` | Replaces `fareDifference = max(0,new−old)` with `totalToCollect`. |
| Booking-sync channel | Send FO/WEB for IBE, AGENCY for agencies, BO for staff | Today it sends BO or AGENCY only. |

All amounts Sales stores must be in the PNR `currency` returned by the quote. Today `fareBreakdown` is BDT labelled with another currency (G24).

### 6.4 Fallback when no fare is filed

When the result is `NO_APPLICABLE_FARE` and `fallbackEnabled` is set (config per environment and per channel; default ON in dev and demo, OFF for GDS), the engine prices the failing component with **DUMMY_V1**. This is today's `routePricing.js` formula moved to the server, so the numbers stay familiar.

- **Base fare**: distance tier base (≤500 km 2,800 · ≤1,500 9,500 · ≤2,600 13,500 · ≤4,200 19,000 · else 42,000 BDT) × the RBD-letter multiplier. The table is keyed by **letter** (first entry per letter in `RBD_CLASS_MULTIPLIER`, e.g. K 2.667, X 1.000; unknown letter 1.0). Round to 10.
- **Other passenger types and tax**: CHD = 0.80 × ADT, INF = 0.10 × ADT. Tax = 12 % of the ADT fare per passenger, also rounded to 10. Distance comes from Inventory city-pair `distanceKm`.
- **Currency**: the result is in BDT and converted with ExchangeRate.
- **How the output is marked**:
  - fareBasis `<RBD>DUMMY` (e.g. `KDUMMY`);
  - `fallback: {reason: [...failed steps], formula: "DUMMY_V1"}`;
  - `perPassenger.total` flagged;
  - penalties `{reissue: BDT 2,500, refund: BDT 2,500}` (USD 50), as Sales does today;
  - TTL from Inventory only.
- **Partial use**: a journey may mix filed and fallback components. Each component is marked.
- **What Sales must show**: an "Indicative fare" badge. Ticketing a fallback quote requires `allowFallbackTicketing`. Ledger rows are tagged `fallbackPriced`.
- **Where it never applies**: ATPCO/GDS export and reissue/refund of a ticket priced with filed fares.
- **Monitoring**: `/fares/check` reports the routes and RBDs that were fallback-priced in the last N days, so they can be filed.

## 7. Gaps, ambiguities and recommended interpretations

| # | Gap | Recommendation |
|---|---|---|
| G1 | PDF pages 211 and 214 (reissue and refund overview flowcharts) are images with no text. Rule-category sub-forms (pp. 41–53) are screenshots only. | The step tables in 7.5 and 7.6 are authoritative. Category fields in §2.6 are inferred from the 2.3 basic-flow text. Confirm against the screenshots. |
| G2 | 7.4.2 orders Total (27) before Tax (28) and Surcharge (29). | Compute 28 and 29, then 27. Report steps in SRS numbering in `trace`. |
| G3 | No rounding rules or currency decimals anywhere. Tax amounts are 2 dp, NUC is 2 dp. | Per-currency `decimals` and `roundingUnit`, HALF_UP, final-amount rounding only (§2.11). Business to confirm (e.g. BDT round up to 1 or 10?). |
| G4 | ROE and BSR are both defined, but Exchange Rate has one "Rate against base (BDT)". Direction is unstated. | Rate = BDT per 1 unit (matches "USD 1 = BDT 122.73"). Convert by triangulating through BDT. Add an optional `rateType ROE|BSR` column (default the same value). No NUC in v1. |
| G5 | "Through fare takes precedence": is it precedence or cheapest? | Precedence: fewest components first, then cheapest (§2.4). Pinned by AT-02b. |
| G6 | Add-on fares are used in 7.7.3.1 but have no setup screen in §2. | New `AddOn` entity under Fares. |
| G7 | MPM and EMS bands are not in the SRS. Inventory city pairs carry `mpm`/`tpm` (nullable). | Mileage check only when the fare is MILEAGE and MPM is known. EMS 5–25 % in 5 % bands, configurable. Over 25 %, force a break. |
| G8 | "Multi-City" is used as a journey type (7.7.1) but is not in 7.2. The RT definition needs equal ½RT amounts. | Types are OW, RT, CT, OJ, plus a `multiCity` flag. When halves differ, the label is CT and the price is unchanged. |
| G9 | SITI appears once. SOTO/SITO/SOTI are not defined. | Derive from POS and ticketing country vs journey origin (§2.2). POS eligibility comes from the Point of Sales category. |
| G10 | Child/infant can come from filed CH/INF rows, from Rule PTC % of base and % of YQ/YR, or from PassengerType % of base. | Precedence: filed row > Rule PTC > PassengerType %. The 2.21 % applies to base only. |
| G11 | Whether YQ/YR are halved for ½RT. Q for CHD/INF. | YQ/YR are not halved (they are per component as filed). Q scales by % YQ/YR. Confirm. |
| G12 | Agent discount and commission have no data in the Pricing SRS. Sales has `agencyBO/CommissionConfig`. | Add `AgentDeal {agencyId \| channel, mode PCT/FIXED, value, appliesTo: DISCOUNT \| COMMISSION, dates}`. Sales' commission config migrates there. |
| G13 | Tour code FIXED discount has no currency and no base. | Currency = payment currency (or add a field). Apply to base fare only, floor 0. |
| G14 | "IATA taxes" (2.14) is not defined. | Add a boolean `isIata` on Tax. |
| G15 | Tax unit (per pax, per segment, per journey) and % base are undefined. The 2.15 "Total = OW + RT" is unclear. | Per passenger per coupon. % of the segment's prorated base fare. Add a `unit` field with values PER_COUPON (default) and PER_JOURNEY. The simulation shows the one journey type requested. |
| G16 | TLM (2.5) units are unclear ("hours/days"). Inventory RBDs already have per-channel TTL bands in minutes. | Store TLM in minutes like Inventory. Final TTL = min(fare-basis TLM, Rule TLM, Inventory RBD TTL, departure). Inventory remains the enforcer (sweeper). |
| G17 | Surface/ARNK sectors (7.7.2.3–4) do not exist in Sales or Inventory. | Support `type: SURFACE` in the request. Sales multi-city needs an "arrival unknown / surface" option for OJ to reach the engine. Until then OJ quotes come only from the API. |
| G18 | Reissue: "reprice steps 1–14" would skip combinations, HIP and discounts. The fare date (current or original) is not stated. Lower new fare (residual) is not covered. Partial reissue "½ of difference" and "Cancel the existing PNR" are odd. | Run the full workflow at `saleAt = actionAt` (current fares). Implement ½ of the difference literally behind a config flag `partialReissueFactor = 0.5`. Record a residual but do not refund it. "Cancel PNR" means cancel the remaining segments in Inventory and sell the new ones (booking_sync already cancels and re-sells). |
| G19 | "One-Way Historical Fare" for partial refunds is not defined. | OW fare of the same fare class market (else same RBD, else highest OW in the cabin) for the flown sector(s), effective at the original issue date, plus its YQ/YR. |
| G20 | Penalty "When" boundaries, the "Time" field and "Flight Condition" are unclear. There is no no-show type. Penalty currency vs ticket currency, and which penalty record date, are not stated. | Largest When ≤ hours-to-departure. When < 0 = after departure (no-show). Record effective at ticket issue date. Convert to ticket currency. "Time" is ignored until defined. |
| G21 | Fare currency "NR (Not Rated)". | A row in NR is never saleable. It reports `NOT_RATED` and does not trigger fallback. |
| G22 | Fare Seasons are named in 1.1 and 2.7 but have no use case. Season vs Advance Seasonality category. | `FareSeason {code, travelFrom, travelTo}` on the Fare row, matched on the component's first departure date. The Rule seasonality category narrows it further. |
| G23 | Ticket numbers come from three places: Inventory (7792500000001…), Sales (random 176…), and 7.9 ticket stock. | Pricing/Ticketing owns stock (§5.2). Inventory `POST /bookings/{pnr}/tickets` must accept supplied numbers (a small Inventory change), and Sales stops generating them. |
| G24 | Sales `fareBreakdown` is BDT labelled with the selected currency. Inventory forces BDT. | The quote fixes the currency. Sales stores quote amounts unchanged. Inventory `fare_amount` gets the BDT equivalent (rate from the quote) until Inventory supports currency. |
| G25 | Sales prices a round trip as two OW journeys and charges infants full tax. | RT is quoted as one itinerary (§6.3). Infant taxes follow Tax exemptions. |
| G26 | SRS §4 says Sales/IBE flows must not change unless explicitly requested. | Integrating with Sales needs the §6.3 changes. Get explicit sign-off. |
| G27 | PTC age reference: 7.2 uses the start of travel, 2.21 min/max age has no reference. | Use the first departure date for both. |
| G28 | HIP scope: all points or stopover points only. Which fares to compare. | Stopover points by default, all points if the rule says so. Compare the same fare basis/RBD and fare type. |
| G29 | Pricing workflow (7.4) says "during ticket issuance". Shopping and booking prices also need it. | The same engine is used for shop, quote, reprice and ticketing. Ticketing always reprices if the quote has expired or `pricingDataVersion` changed. |

