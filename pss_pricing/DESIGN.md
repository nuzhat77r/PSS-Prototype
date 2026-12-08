# PSS Pricing module: framework design

Source: `pricing_design_correct/SRS-PSS-Pricing_v1.4_completed_3.pdf` (222 pages) and its 33 HTML prototypes,
and the ERD/class diagrams in `Desktop/Pricing Diagrams_Class Management`. The full analysis, with SRS page
references, the 30-step engine and acceptance tests AT-01..AT-12, is in the six specs in `spec/`:

| File | Covers |
|---|---|
| `spec/01_fare_classes_overview.md` | Fare classes (fare basis), RBD link, statuses, derivation, history |
| `spec/02_rules_timelimits_web.md` | Rules (18 categories), time limit templates, web classes, promo codes |
| `spec/03_fares_currency_pax_atpco.md` | Seasons, fares (OW/RT, per pax type, YQ/YR), exchange rates, currency restrictions, passenger types, ATPCO |
| `spec/04_taxes_penalties.md` | Taxes, exemptions, simulation, penalties, waivers, copy |
| `spec/05_pricing_engine.md` | Engine (SRS 7.3/7.4), construction, AT tests, reissue, refund, ledger, the integration contract (§6), gaps (§7) |
| `spec/06_services_ancillaries_nfr.md` | Other services, ancillary pricing, tour codes, NFRs, menu tree, roles |

## 1. Where it sits

```
Inventory API :8080  ── RBDs, airports, city pairs, dated flights, connections (read only) ──┐
                                                                                              ▼
Sales UI :5174 ─► Sales API :3000 ─► Pricing API :8081  (own DB pricing.db)  ◄─ Pricing UI :5175
                       │  /shop on search, /quote on PNR create, /reprice + /transactions on ticketing,
                       │  /refund-quote, /reissue-quote from the cart, /ancillary-prices
                       └─► Inventory (holds, confirm, tickets, as today)
```

- **Inventory** owns seats, RBDs and their seat/TTL rules, the ancillary/SSR *catalogue*. Never written by Pricing.
- **Pricing** owns every amount: fares, taxes, surcharges, penalties, ancillary prices, exchange rates, tour codes,
  pricing time-limit policy, the quote and the fare calculation.
- **Sales** stops computing prices (`routePricing.js` formula moves to Pricing as the fallback `DUMMY_V1`).

## 2. Service conventions (same as Inventory)

Python, FastAPI, SQLAlchemy 2, Alembic, pydantic-settings (`PRICING_` prefix), SQLite `pricing.db`, pytest.
Prefix `/api/v1`, camelCase JSON, list envelope `{items,total,page,pageSize}`, errors `{message, errors:{field:msg}}`,
user from `X-User`. Money `Numeric(12,2)`, rates `Numeric(18,8)`. Every master-data write logs a history row
(`/history?entity=&id=`). Bulk operations (global modification, penalty copy, ATPCO generate) run as background jobs.

Status model: master rows are `DRAFT | ACTIVE | INACTIVE` with effective dates; the engine reads only ACTIVE rows
effective at the sale/travel date. Each change bumps `pricingDataVersion`; quotes store the version they used.

## 3. Entities (phase 1)

| Entity | Key fields |
|---|---|
| PassengerType | code ADT/CHD/INF/…, ageFrom/ageTo, % of adult base, seat required |
| ExchangeRate | currency, decimals, roundingUnit, rate = **BDT per 1 unit**, effectiveFrom, history |
| CurrencyRestriction | POS country → allowed sale currencies |
| FareSeason | code, travelFrom, travelTo |
| TimeLimitTemplate | booking-before-flight, ticketing minutes per channel BO/FO(web)/EXTRANET(agency)/GDS |
| Rule | code, name, categories JSON (advance purchase, min/max stay, day/time, seasonality, stopover, transfers, combinability, PTC discounts, point of sale, channel, blackouts, …) |
| FareClass (fare basis) | code, name, **rbd** (Inventory RBD letter), cabin, level, ruleCode, timeLimitCode, combinability, refundable/changeable, booking/travel from–to, status, derivedFrom |
| Fare | fareClass, origin, destination (airport or ALL), season, currency, journey OW/RT, per pax ADT/CHD/INF base + yq + yr, channel, effective dates |
| AddOn | gateway, origin, fare amounts (constructed fares, AT-10) |
| Tax / TaxExemption | code, name, country/airport scope, amount or % of base, unit PER_COUPON/PER_JOURNEY, pax types, journey types, isIata; exemptions by fare class/pax type |
| Penalty / PenaltyWaiver | fareClass, type REISSUE/REFUND/NOSHOW, timing bands (hours before departure), amount or %, currency; waivers by reason/date |
| WebClass | branded fare (name, included bags/seat/meal, change/refund text) mapped to fare classes; promo codes |
| TourCode | code, agency/channel, discount PCT/FIXED, dates |
| AncillaryPrice | Inventory ancillary/SSR code → price by route/channel/currency |
| OtherService | EMD services with prices |
| Quote / Transaction / TicketStock | stored quotes (`expiresAt`, version, trace); ledger ISSUE/REISSUE/REFUND/VOID |

## 4. Engine API

- `POST /shop`: many journeys × RBDs (search results), cheapest applicable fare per RBD per journey,
  per pax totals. Fast path, cached.
- `POST /quote`: one itinerary as booked (segments with RBD letter, dates, flights; passengers; channel; POS;
  currency; tourCode). Returns `quoteId`, `fareCalcLine`, `perSegment` breakdown per pax type (fare, yq/yr,
  taxes[]), totals, `fareBasis`, penalties, web class, `ticketingTimeLimit`, `fallback`, `trace` (SRS step numbers).
- `POST /reprice`: re-run a stored quote at a new sale time, returns the new quote and a diff.
- `POST /reissue-quote`, `POST /refund-quote`: SRS 7.5/7.6, using penalties and waivers.
- `POST /transactions`: ledger rows; `GET /sales-report`.
- `GET /ancillary-prices?codes=&origin=&destination=&channel=&currency=`.
- `POST /taxes/simulate` = quote restricted to the tax stage.

**Fallback `DUMMY_V1`** (no fare filed): today's Sales formula, server side. Distance tier base
(≤500 km 2,800 · ≤1,500 9,500 · ≤2,600 13,500 · ≤4,200 19,000 · else 42,000 BDT) × RBD-letter multiplier,
CHD 80 %, INF 10 %, tax 12 % of ADT, rounded to 10 BDT, fare basis `<RBD>DUMMY`, `fallback` set.
Sales shows an "Indicative fare" badge. On by default in this environment.

## 5. Decisions taken (change any of these and tell Claude)

| # | Question | Default used |
|---|---|---|
| D1 | Port | API 8081, UI 5175 (8090 is the test port) |
| D2 | Currency direction | rate = BDT per 1 unit; conversion through BDT |
| D3 | Rounding | per currency: BDT whole taka (unit 1), USD 2 dp, HALF_UP, final amounts only |
| D4 | Through fare vs cheapest | fewest fare components first, then cheapest |
| D5 | Child/infant amounts | filed CHD/INF row > rule PTC % > passenger type % |
| D6 | YQ/YR on half round trip | not halved |
| D7 | Time limit | min(fare class TLM, rule TLM, Inventory RBD band, departure); Inventory enforces |
| D8 | Penalty band | largest band ≤ hours to departure; negative = no-show |
| D9 | Reissue | full reprice at current fares; residual recorded, not refunded |
| D10 | Ticket numbers | phase 1 keeps Inventory's numbers; Pricing ticket stock is phase 2 |
| D11 | Agent commission | Sales keeps its commission config in phase 1 |
| D12 | Surface/open-jaw sectors | engine supports them via API; Sales UI unchanged for now |

## 6. Phases

1. **Pricing API**: master data, engine, fallback, seed data covering every Inventory city pair and RBD, tests incl. AT-01..AT-12.
2. **Integration**: Sales search prices from `/shop`, PNR price and fare breakdown from `/quote`, cart refund/reissue
   from the engine, ancillary prices, correct currency labels; `run_all.py` starts Pricing too.
3. **Pricing UI**: React screens following the prototypes' menu tree (Fare classes, Rules, Time limits, Web classes,
   Fares, Taxes, Penalties, Exchange rates, Passenger types, Tour codes, Ancillaries, Other services, ATPCO).
4. Later: ticket stock and ledger owning ticket numbers, ATPCO export file format, agent deals.
