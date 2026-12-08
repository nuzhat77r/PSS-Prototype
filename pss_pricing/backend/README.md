# PSS Pricing API (phase 1)

Master data, the pricing engine (SRS 7.3/7.4), reissue/refund (7.5/7.6) and the sales ledger (7.8) of the PSS.
Design: `../DESIGN.md` (decisions D1–D12). Specs: `../spec/` (05 is the engine). Same stack and conventions as the
Inventory module: FastAPI, SQLAlchemy 2, Alembic, pydantic-settings, SQLite `pricing.db`, pytest.

```
Inventory API :8080 ──(read only: airports, city pairs, RBDs, dated flights, ancillary/SSR codes)──► Pricing API :8081 ◄── Sales API :3000
```

## Run

```powershell
cd pss_pricing\backend
python -m venv .venv                      # once (Python 3.13)
.venv\Scripts\pip install -r requirements-dev.txt
.venv\Scripts\alembic upgrade head        # creates pricing.db
.venv\Scripts\uvicorn app.main:app --port 8081
```

- Docs: http://127.0.0.1:8081/api/v1/docs · OpenAPI: `/api/v1/openapi.json` · Health: `GET /api/v1/health`.
- An empty database is filled with the demo seed on startup (`PRICING_AUTO_SEED=false` turns that off).
  `python -m app.seed` loads it explicitly; it is idempotent (only missing rows are added).
- Tests: `.venv\Scripts\python -m pytest` (57 tests, in-memory DB, frozen clock, fixture Inventory).
- Settings: environment variables `PRICING_*` or a `.env` file; see `.env.example` and `app/config.py`.
- Inventory: `PRICING_INVENTORY_API_URL` (default `http://127.0.0.1:8080/api/v1`), TTL cache 5 min. When it is down,
  reference data comes from `app/seed_data/inventory_snapshot.json` (made **read-only** from Inventory's `pss.db` by
  `python scripts/snapshot_inventory.py`), saves of fare classes / ancillary prices return a warning instead of failing,
  and quotes carry the warning `Inventory unreachable: priced with the bundled reference snapshot`. `GET /health` shows
  `inventory.status` and `inventory.referenceSource`.

## Conventions (as Inventory)

- Prefix `/api/v1`; JSON camelCase; amounts are JSON numbers; timestamps ISO 8601 UTC (`Z`).
- Lists: `GET /x?page=1&pageSize=25&…filters` → `{items, total, page, pageSize}` (pageSize ≤ 1000).
- Errors: `{message, errors?: {field: msg}, code?: str, …}`. 400 validation, 404, 409 clash/blocked delete,
  422 engine errors with a `code` (below).
- User: `X-User` header (default `PRICING_DEFAULT_USER`), recorded on history and ledger rows.
- Every master-data write writes a history row `{entity, entityId, action, before, after, user, at, jobId,
  pricingDataVersion}` (`GET /history?entity=fare&id=12`) and bumps `pricingDataVersion` (`GET /pricing-data-version`).
  The engine caches master data per version; every quote stores the version it used.
- Status: master rows are `DRAFT | ACTIVE | INACTIVE` (`PATCH /x/{id}/status {status}`), with `effectiveFrom` / `effectiveTo`
  (inclusive dates, null = open). The engine reads only ACTIVE rows effective at the sale date (travel-type dates against
  departures). Fare classes whose rule is not ACTIVE are not priced (a new rule code creates a DRAFT rule stub).
- Bulk operations are background jobs: the POST returns `202` with the job; poll `GET /jobs/{id}`
  (`PENDING → PROCESSING → SUCCEEDED | FAILED`, `result`, `log`; `POST /jobs/{id}/retry` for a failed one).

## Endpoints

Standard collections (`GET` list, `GET /{id}`, `POST`, `PUT /{id}`, `PATCH /{id}/status`, `DELETE /{id}`):

| Path | Entity | Extras |
|---|---|---|
| `/passenger-types` | ADT/CHD/INF/… ages, % of adult base, seats | |
| `/exchange-rates` | currency master; `rate` = **BDT per 1 unit**, decimals, roundingUnit, roundingMode | `GET /{ccy}/history`, `GET`/`POST /{ccy}/schedule` (future GMT instant), `DELETE /{ccy}/schedule/{id}` |
| `/currency-restrictions` | conversion source → destination restricted (SRS 2.20) | (no status) |
| `/pos-currencies` | POS country → allowed sale currencies + default | |
| `/fare-seasons` | travel-date seasons | |
| `/time-limit-templates` | ticketing TL bands per channel (Inventory band rules and messages) | |
| `/rules` | rule code + 18 categories as validated JSON | `PUT`/`DELETE /{code}/categories/{category}`, `GET /rules/categories` (JSON schemas) |
| `/fare-classes` | fare basis, RBD (validated against Inventory active RBDs), cabin, level, rule, TL template, flags | `GET /fare-classes/usage?rbd=K` |
| `/fares` | route × class × season × currency × PTC × dates; OW/RT, YQ/YR, GDS columns, baggage, channels | `POST /fares/check`, `POST /fares/duplicate`, `POST /fares/global-modification` (job) |
| `/add-ons` | point → gateway add-on amounts (constructed fares) | |
| `/taxes` | sectors (dep/arr IATA or ALL, VALUE/PERCENTAGE, effective date), exemptions, flags | `POST /taxes/global-modification` (job), `POST /taxes/simulate` |
| `/tax-exemptions` | `GET` / `PUT {items:[{fareClassCode, exempt}]}`: fare-class IATA-tax exemption (2.14) | |
| `/penalties` | O&D × fare classes × pax types; reissue / refund / void sections with timing rows | `POST /penalties/copy` (job) |
| `/penalty-waivers` | waivers by fare basis, leg, PTC, dates, flights | |
| `/web-classes` | branded fares mapped to fare classes, promo codes | |
| `/promo-codes` | web-class promo discount (PCT / FIXED) | |
| `/tour-codes` | tour codes (SRS 2.26) | |
| `/ancillaries` | prices of Inventory ancillary (`kind: ANCILLARY`) or SSR (`kind: SSR`) codes | |
| `/other-services` | EMD services | |

Engine, ledger and ops:

| Method & path | What |
|---|---|
| `POST /shop` | lowest fare per RBD for many journeys (search results); fast path, not stored |
| `POST /quote` | price one itinerary as booked; stored |
| `GET /quotes/{quoteId}` | a stored quote (also reissue `R…` and refund `F…` quotes, with `kind`) |
| `POST /reprice` | `{quoteId, saleAt?}` → `{quote, diff}` at current fares |
| `POST /reissue-quote` | SRS 7.5 (D9) |
| `POST /refund-quote` | SRS 7.6, incl. void |
| `POST /taxes/simulate` | quote restricted to the tax stage (OW, and RT with `returnDate`) |
| `POST /transactions`, `GET /transactions` | immutable ledger ISSUE / REISSUE / EXCHANGE / REFUND / VOID (ticket numbers are Inventory's, D10) |
| `GET /sales-report?from&to&pos&channel&agency&type&currency` | ledger rows + totals per currency |
| `GET /ancillary-prices?codes=&origin=&destination=&channel=&currency=&fareBasis=` | resolved ancillary/SSR prices |
| `GET /jobs`, `GET /jobs/{id}`, `POST /jobs/{id}/retry` | background jobs |
| `GET /history`, `GET /pricing-data-version`, `GET /health` | ops |

## Engine contract

### Request: `POST /quote`

| Field | Type | Notes |
|---|---|---|
| `segments[]` | list, ≥ 1, travel order, contiguous | a `SURFACE` segment fills a gap (ARNK) |
| `segments[].type` | `AIR` \| `SURFACE` | default AIR |
| `segments[].origin`, `.destination` | IATA | |
| `segments[].departureDate` | `YYYY-MM-DD` local | required for AIR unless `datedFlightId` resolves it |
| `segments[].departureTime` | `HH:MM` local | default 12:00; used for stopover/transfer (> 24 h = stopover), day/time rules, time limits |
| `segments[].arrivalDate`, `.arrivalTime` | local | optional; else estimated from distance |
| `segments[].flightNumber` | e.g. `BS141` | flight-application rules, tour codes, waivers |
| `segments[].datedFlightId` | Inventory id, e.g. `BS141-2026-11-02` | fills missing date/times/flight number/aircraft from `GET /dated-flights/{id}` (quote only, not shop) |
| `segments[].rbd` | letter | `"K9"` (NAVS) is cut to `"K"` |
| `segments[].cabin`, `.aircraftType`, `.marketingCarrier` | optional | tax exemptions; carrier defaults to the flight-number prefix |
| `passengers[]` | `{id?, type?, dob?, infantWithSeat?}` | type derived from `dob` (age at first departure: ≥ 12 ADT, ≥ 2 CHD, else INF); a conflicting type → `PTC_AGE_MISMATCH` |
| `channel` | `BO` \| `WEB` \| `AGENCY` \| `GDS` | aliases FO/MOBILE → WEB, EXTRANET → AGENCY. Default WEB |
| `pos` | country ISO-2 | default BD |
| `currency` | payment currency | default: the POS default (`/pos-currencies`), else the POS country's currency; must be allowed at the POS |
| `tourCode`, `promoCode`, `agencyId` | optional | |
| `saleAt`, `bookingAt` | UTC datetimes | default now / saleAt (bookingAt drives the time limit) |
| `ticketingCountry` | ISO-2 | default pos (sale indicator SITI/SOTO) |
| `allowFallback` | bool, default true | DUMMY_V1 when nothing is filed (if enabled; never for GDS) |
| `includeTrace` | bool, default true | |
| `requestId` | echoed | |

Example (seeded data, Inventory down; times are the sale instant):

```json
{
  "segments": [
    {
      "origin": "DAC",
      "destination": "CGP",
      "departureDate": "2026-11-20",
      "departureTime": "08:00",
      "flightNumber": "BS102",
      "datedFlightId": "BS102-2026-11-20",
      "rbd": "K",
      "cabin": "Y"
    }
  ],
  "passengers": [
    {
      "id": "P1",
      "type": "ADT"
    },
    {
      "id": "P2",
      "dob": "2019-03-10"
    }
  ],
  "channel": "WEB",
  "pos": "BD",
  "currency": "BDT",
  "includeTrace": true
}
```

Response (abridged only where marked: `penalties` has one entry per component × PTC, each section lists all its rows;
`trace` has one entry per step per candidate fare examined, here 26):

```json
{
  "quoteId": "QAFC50083E4244D8",
  "requestId": null,
  "createdAt": "2026-10-17T04:03:14.173848Z",
  "expiresAt": "2026-10-17T04:33:14.173848Z",
  "pricingDataVersion": 2,
  "saleAt": "2026-10-17T04:03:14.173848Z",
  "channel": "WEB",
  "pos": "BD",
  "saleIndicator": "SITI",
  "journeyType": "OW",
  "jtSubtype": null,
  "multiCity": false,
  "pricingCurrency": "BDT",
  "paymentCurrency": "BDT",
  "ratesUsed": [],
  "pricingUnits": [
    {
      "puNo": 1,
      "type": "OW",
      "components": [
        {
          "compNo": 1,
          "from": "DAC",
          "to": "CGP",
          "segNos": [1],
          "direction": "OUT",
          "half": false,
          "market": {"from": "DAC", "to": "CGP"},
          "viaPoints": [],
          "fareBasis": "KSAVER",
          "rbd": "K",
          "cabin": "Y",
          "ruleCode": "SAVER01",
          "fareId": 47,
          "source": "PUBLISHED",
          "construction": {},
          "filedCurrency": "BDT",
          "fallback": false,
          "perPtc": {
            "ADT": {"fare": 5260.0, "yq": 200.0, "yr": 0.0, "q": 0.0, "source": "FILED", "discounts": []},
            "CHD": {"fare": 3945.0, "yq": 200.0, "yr": 0.0, "q": 0.0, "source": "RULE_PCT", "discounts": []}
          }
        }
      ]
    }
  ],
  "perPassenger": [
    {
      "paxId": "P1",
      "ptc": "ADT",
      "withSeat": true,
      "fare": 5260.0,
      "fareCurrency": "BDT",
      "baseFare": 5260.0,
      "equivalentFarePaid": null,
      "surcharges": [{"code": "YQ", "amount": 200.0}],
      "taxes": [
        {
          "code": "E5",
          "name": "Excise Duty (domestic)",
          "amount": 500.0,
          "segNos": [1],
          "refundable": true,
          "includeInRevenue": false,
          "includedInBaseFare": false
        },
        {
          "code": "P7",
          "name": "Airport Development Fee",
          "amount": 500.0,
          "segNos": [1],
          "refundable": true,
          "includeInRevenue": false,
          "includedInBaseFare": false
        },
        {
          "code": "P8",
          "name": "Aviation Security Fee",
          "amount": 100.0,
          "segNos": [1],
          "refundable": true,
          "includeInRevenue": false,
          "includedInBaseFare": false
        },
        {
          "code": "VT",
          "name": "VAT on domestic fares (5 %)",
          "amount": 263.0,
          "segNos": [1],
          "refundable": false,
          "includeInRevenue": false,
          "includedInBaseFare": false
        }
      ],
      "discounts": [],
      "total": 6823.0,
      "fallback": false
    },
    {
      "paxId": "P2",
      "ptc": "CHD",
      "withSeat": true,
      "fare": 3945.0,
      "fareCurrency": "BDT",
      "baseFare": 3945.0,
      "equivalentFarePaid": null,
      "surcharges": [{"code": "YQ", "amount": 200.0}],
      "taxes": [
        {
          "code": "E5",
          "name": "Excise Duty (domestic)",
          "amount": 500.0,
          "segNos": [1],
          "refundable": true,
          "includeInRevenue": false,
          "includedInBaseFare": false
        },
        {
          "code": "P7",
          "name": "Airport Development Fee",
          "amount": 500.0,
          "segNos": [1],
          "refundable": true,
          "includeInRevenue": false,
          "includedInBaseFare": false
        },
        {
          "code": "P8",
          "name": "Aviation Security Fee",
          "amount": 100.0,
          "segNos": [1],
          "refundable": true,
          "includeInRevenue": false,
          "includedInBaseFare": false
        },
        {
          "code": "VT",
          "name": "VAT on domestic fares (5 %)",
          "amount": 197.0,
          "segNos": [1],
          "refundable": false,
          "includeInRevenue": false,
          "includedInBaseFare": false
        }
      ],
      "discounts": [],
      "total": 5442.0,
      "fallback": false
    }
  ],
  "perSegment": [
    {
      "segNo": 1,
      "origin": "DAC",
      "destination": "CGP",
      "flightNumber": "BS102",
      "datedFlightId": "BS102-2026-11-20",
      "departureDate": "2026-11-20",
      "departureAt": "2026-11-20T02:00:00Z",
      "rbd": "K",
      "fareBasis": "KSAVER",
      "compNo": 1,
      "fallback": false,
      "byPtc": {
        "ADT": {
          "base": 5260.0,
          "surcharges": 200.0,
          "taxes": 1363.0,
          "total": 6823.0,
          "taxLines": [
            {"code": "E5", "amount": 500.0},
            {"code": "P7", "amount": 500.0},
            {"code": "P8", "amount": 100.0},
            {"code": "VT", "amount": 263.0}
          ]
        },
        "CHD": {
          "base": 3945.0,
          "surcharges": 200.0,
          "taxes": 1297.0,
          "total": 5442.0,
          "taxLines": [
            {"code": "E5", "amount": 500.0},
            {"code": "P7", "amount": 500.0},
            {"code": "P8", "amount": 100.0},
            {"code": "VT", "amount": 197.0}
          ]
        }
      }
    }
  ],
  "totals": {
    "currency": "BDT",
    "pricingCurrency": "BDT",
    "fareTotal": 9205.0,
    "base": 9205.0,
    "surcharges": 400.0,
    "taxes": 2660.0,
    "fees": 0.0,
    "discounts": 0.0,
    "grand": 12265.0,
    "byPtc": {
      "ADT": {
        "count": 1,
        "fare": 5260.0,
        "base": 5260.0,
        "surcharges": 200.0,
        "taxes": 1363.0,
        "unit": 6823.0,
        "subtotal": 6823.0
      },
      "CHD": {
        "count": 1,
        "fare": 3945.0,
        "base": 3945.0,
        "surcharges": 200.0,
        "taxes": 1297.0,
        "unit": 5442.0,
        "subtotal": 5442.0
      }
    }
  },
  "fareCalcLine": "DAC BS CGP 5260.00 KSAVER BDT5260END",
  "fareBasis": "KSAVER",
  "rules": {
    "endorsements": ["Non endorsable / Non re-routable / Changes with fee"],
    "ticketValidityDays": 365,
    "minStayDays": 0,
    "maxStayDays": 180,
    "ruleCodes": ["SAVER01"],
    "tourCode": null,
    "preventFfpMiles": false,
    "refundable": true,
    "changeable": true
  },
  "penalties": [
    {
      "compNo": 1,
      "segNos": [1],
      "fareBasis": "KSAVER",
      "ptc": "ADT",
      "penaltyId": 7,
      "filed": true,
      "noPenalty": false,
      "reissue": {
        "name": "BDT_DOM_SAVER",
        "currency": "BDT",
        "firstChangeFree": "NA",
        "rows": [
          {
            "whenValue": 72,
            "timeUnit": "HOURS",
            "timing": "BEFORE_FLIGHT",
            "legScope": "BOTH_LEGS",
            "unit": "AMOUNT",
            "amountAdt": 1500.0,
            "amountChd": 1125.0,
            "amountInf": 750.0
          }
        ]
      },
      "refund": {
        "name": null,
        "currency": "BDT",
        "firstChangeFree": "NA",
        "rows": [
          {
            "whenValue": 72,
            "timeUnit": "HOURS",
            "timing": "BEFORE_FLIGHT",
            "legScope": "BOTH_LEGS",
            "unit": "AMOUNT",
            "amountAdt": 2500.0,
            "amountChd": 1875.0,
            "amountInf": 1250.0
          }
        ]
      },
      "void": {
        "name": null,
        "currency": "BDT",
        "firstChangeFree": "NA",
        "rows": [
          {
            "whenValue": 0,
            "timeUnit": "HOURS",
            "timing": "BEFORE_FLIGHT",
            "legScope": "BOTH_LEGS",
            "unit": "AMOUNT",
            "amountAdt": 0,
            "amountChd": 0,
            "amountInf": 0
          }
        ]
      }
    }
  ],
  "webClass": {
    "brandCode": "ECOSAVER",
    "heading": "Economy Saver",
    "includedBaggageKg": 20,
    "seatIncluded": false,
    "mealIncluded": false,
    "changeText": "Changes with fee",
    "refundText": "Refundable with high fee"
  },
  "baggage": {"unit": "KG", "allowance": 20.0, "excessPerKg": 150.0},
  "ticketingTimeLimit": "2026-10-18T04:03:14.173848Z",
  "fareTtl": "2026-10-18T04:03:14.173848Z",
  "timeLimits": {
    "fareClass": "2026-10-18T04:03:14.173848Z",
    "inventory": "2026-10-27T04:03:14.173848Z",
    "departure": "2026-11-20T02:00:00Z"
  },
  "ttlExpired": false,
  "fallback": false,
  "warnings": ["Inventory unreachable: priced with the bundled reference snapshot"],
  "trace": [
    {
      "step": 7,
      "category": "Journey type",
      "component": "journey",
      "fareId": null,
      "fareBasis": null,
      "result": "OW",
      "reason": "legs=[['DAC-CGP']]"
    },
    {
      "step": 1,
      "category": "City pair",
      "component": "DAC-CGP",
      "fareId": 47,
      "fareBasis": "KSAVER",
      "result": "PASS",
      "reason": ""
    },
    {
      "step": 10,
      "category": "RBD & fare basis",
      "component": "DAC-CGP",
      "fareId": 47,
      "fareBasis": "KSAVER",
      "result": "PASS",
      "reason": "RBD K"
    },
    {
      "step": 20,
      "category": "Refund penalty",
      "component": "DAC-CGP",
      "fareId": 47,
      "fareBasis": "KSAVER",
      "result": "ATTACHED",
      "reason": ""
    }
  ]
}
```

Field notes:
- `pricingCurrency`: the filed currency when all components share one, else the POS currency. `fare` / `fareTotal` are in it.
  `paymentCurrency`: everything else (`baseFare`, surcharges, taxes, totals, perSegment). When they differ,
  `equivalentFarePaid` = the converted fare (BSR). `ratesUsed` lists the rates (BDT per unit).
- `perSegment[].byPtc[ptc].total` per coupon sums exactly to `perPassenger.total` (base and surcharges prorated by
  distance inside a component, the last coupon absorbs rounding; taxes are per coupon). Use it for Sales `fareBreakdown`
  and the Inventory confirm `fares`.
- `pricingUnits[].components[]`: `half` = priced at ½RT; `market` = the fare market used (inbound halves use the origin side);
  `source` PUBLISHED | CONSTRUCTED (add-on, see `construction.addOn` / `.published`) | FALLBACK; `construction.hip` when raised by HIP.
- `penalties[]`: filed sections for each component and PTC; `filed: false` = not filed (DUMMY_V1 values BDT 2,500 / USD 50).
  `noPenalty: true` for an infant without seat.
- `ticketingTimeLimit` = min(fare-class TL template, rule TLM, Inventory RBD band, departure) (D7); `fareTtl` = the Pricing part only;
  `timeLimits` shows each source. `expiresAt` = min(TTL, created + 30 min).
- `fallback`: `false` or `{formula: "DUMMY_V1", reason: [{step, category, component, fareBasis, reason}], components: [compNo]}`.
  Sales must show an "Indicative fare" badge; ledger rows get `fallbackPriced`.

### Request: `POST /shop`

| Field | Type | Notes |
|---|---|---|
| `journeys[]` | ≤ 200 | `{journeyId?, segments[] (as above; rbd ignored), rbds[] (letters with seats; "K9" accepted)}` |
| `passengers` | `{ADT: n, CHD: n, INF: n}` | default `{ADT: 1}` |
| `channel`, `pos`, `currency`, `tourCode`, `promoCode`, `agencyId`, `saleAt`, `allowFallback` | as /quote | |

Each RBD is priced on all segments of the journey (a multi-segment journey is one itinerary, so through fares apply).
Example:

```json
{
  "journeys": [
    {
      "journeyId": "BS101-2026-11-20",
      "rbds": [
        "K9",
        "Q4"
      ],
      "segments": [
        {
          "origin": "DAC",
          "destination": "CXB",
          "departureDate": "2026-11-20",
          "departureTime": "07:00",
          "flightNumber": "BS101"
        }
      ]
    }
  ],
  "passengers": {
    "ADT": 1,
    "CHD": 1,
    "INF": 0
  },
  "channel": "WEB",
  "pos": "BD",
  "currency": "BDT"
}
```

Response (`adult` / `child` / `infant` = base fare per passenger; `taxPerPax` = ADT taxes + surcharges; `total` = the whole
passenger mix; an RBD that cannot be priced is `{rbd, available: false, error: {code, message, reasons?}}`):

```json
{
  "pricingDataVersion": 2,
  "currency": "BDT",
  "saleAt": "2026-10-17T04:03:14.704783Z",
  "elapsedMs": 3.6,
  "journeys": [
    {
      "journeyId": "BS101-2026-11-20",
      "prices": {
        "K": {
          "rbd": "K",
          "available": true,
          "fareBasis": "KSAVER",
          "fallback": false,
          "currency": "BDT",
          "adult": 6410.0,
          "child": 4808.0,
          "infant": null,
          "taxPerPax": 1621.0,
          "perPax": {
            "ADT": {"base": 6410.0, "surcharges": 200.0, "taxes": 1421.0, "total": 8031.0},
            "CHD": {"base": 4808.0, "surcharges": 200.0, "taxes": 1340.0, "total": 6348.0}
          },
          "total": 14379.0,
          "journeyType": "OW"
        },
        "Q": {
          "rbd": "Q",
          "available": true,
          "fareBasis": "QDUMMY",
          "fallback": true,
          "currency": "BDT",
          "adult": 6070.0,
          "child": 4860.0,
          "infant": null,
          "taxPerPax": 730.0,
          "perPax": {
            "ADT": {"base": 6070.0, "surcharges": 0.0, "taxes": 730.0, "total": 6800.0},
            "CHD": {"base": 4860.0, "surcharges": 0.0, "taxes": 730.0, "total": 5590.0}
          },
          "total": 12390.0,
          "journeyType": "OW"
        }
      }
    }
  ]
}
```

Performance: 30 journeys × 8 RBDs × 3 passenger types in ≈ 70 ms on the seed (test `test_shop_seed_performance_and_shape`
asserts < 300 ms). Master data is loaded once per `pricingDataVersion`; Inventory reference data is cached.

### Errors (`422` unless noted, body `{message, code, …}`)

`INVALID_ITINERARY` (400: empty, not contiguous, no date/RBD, out of order) · `PTC_AGE_MISMATCH` · `PTC_NOT_ELIGIBLE` ·
`ACCOMPANIED_TRAVEL` (children/infants need an adult; one lap infant per adult) · `NO_APPLICABLE_FARE` with
`reasons: [{step, category, component, fareBasis, reason}]` (SRS step numbers) · `CURRENCY_NOT_ALLOWED` ·
`CURRENCY_CONVERSION_RESTRICTED` · `RATE_NOT_FOUND` · `TOUR_CODE_INVALID` with `reason` (NOT_FOUND, EXPIRED, TIME_RANGE,
USAGE_LIMIT, BOOKING_ONLY, PAX_COUNT, FLIGHT, FIRST_AIRPORT, POINT_OF_SALE, CHANNEL, AGENCY, TRIP_TYPE) · `PROMO_CODE_INVALID` ·
`QUOTE_NOT_FOUND` (404) · `INVALID_COUPON_SEQUENCE` · `COUPON_NOT_OPEN` · `TICKET_EXPIRED` · `NOT_REFUNDABLE` · `NOT_VOIDABLE`.

### Reissue and refund

`POST /reissue-quote {originalQuoteId, ticketNumber?, issuedAt?, coupons: [{segNo, status}], newSegments[], actionAt?, reissueCount?, channel?, pos?}`
- UNUSED ticket: `newSegments` is the whole new itinerary, priced at `actionAt` with current fares (D9).
  `additionalFare = max(0, new − old)` (+ `additionalFareDisplay` "BDT 3,000A"), `additionalSurcharges`, `additionalTaxes[]` per code,
  `residualValue = max(0, old − new)` (recorded, not refunded), `newValidity` = actionAt + 365 d.
- PARTIALLY_USED (a prefix of coupons FLOWN/CHECKED_IN/BOARDED): `newSegments` = the new remaining part; the flown part is
  prepended and the full journey priced; `additionalFare = max(0, 0.5 × (new − old))` (`PRICING_PARTIAL_REISSUE_FACTOR`);
  additional taxes over the new remaining coupons; validity = the original.
- `penalty` (per passenger: the highest over the affected components, i.e. per ticket): row = largest `when ≤ hours to
  departure`, else the most restrictive (D8; negative = after departure / no-show), by leg scope; first change free;
  waivers; infant without seat 0; converted to the ticket currency. `totalToCollect`, `exchangeBox`, `fareCalcLine` (original),
  `newQuote` (a normal stored quote), `mcd`, `couponUpdates`.

`POST /refund-quote {originalQuoteId, ticketNumber?, issuedAt?, coupons[], actionAt?, void?}`
- UNUSED: `fareRefund = max(0, fare + surcharges − penalty)`, `taxRefund` = refundable taxes, `taxesRetained[]`.
- PARTIALLY_USED: minus the one-way historical fare of the flown part (same fare basis with an OW amount, else the same RBD,
  else the cabin; at the issue date; + its YQ/YR, PTC-scaled) and the penalty for the unused legs; refundable taxes of unused coupons.
- `void: true` inside the void window (same day, ≤ 24 h after issue): full amount − void penalty.

### Ledger

`POST /transactions {type, quoteId, ticketNumber, originalTicketNumber?, conjunctionNumbers?, pnr, paxId?, fop?, commission?, channel?, pos?, officeId?, agencyId?}`:
ISSUE takes the fare quote (one row per passenger), REISSUE/EXCHANGE the reissue quote, REFUND/VOID the refund quote.
`netRevenue`: ISSUE = fare + surcharges + taxes with `includeInRevenue` − commission; REISSUE = additional fare + penalty − commission;
REFUND/VOID = − refund. Tour-code usage +1 on ISSUE, −1 on VOID/REFUND (give `originalTicketNumber`). FOP never carries a full card number.

## The algorithm (spec 05 §2) and where it is

`app/engine/core.py` (`price`), with `trace` entries per SRS step:
normalise → stopover/transfer (8) → journey type OW / RT / CT / OJ (+ subtype, `multiCity`, `surfaceSameCountry`) (7) →
legs cut at the turnaround and surfaces → per leg, fewest components first, then cheapest (D4) → per component: fare rows of the
market (non-directional classes also in reverse) for the RBD (1, 4, 5, 10); eligibility: flight application (2, 3), day/time,
seasonality, fare season, travel period (6), one-way / multi-city (7), stopovers / transfers (8), POS (9), channel, sale window,
advance purchase, booking hours, booking window (11), PTC eligibility (12), min/max stay, travel periods (13, 14), blackouts (16),
accompanied travel (18), tour code mandatory (23); add-on construction only when no published fare passes (never an add-on alone);
OW or ½RT amount (RT/2, or a rule RT coefficient, or `owAsHalfRt`); HIP on stopover points (or all) and mileage EMS (21);
Q stopover charges; currency choice per class: POS currency, else origin-country currency, else USD (26) → pricing units
(mirrored RT pairs; CT; OJ) and combinations incl. open-jaw country rules (15) → passenger amounts D5: filed CHD/INF row >
rule PTC % (base and YQ/YR %) > passenger-type % (base only) (22) → tour code / promo discounts on the base (23, 25) →
surcharges YQ/YR (not halved, D6) and Q (17, 29) → taxes per coupon with exemptions, IATA fare-class exemption, journey/flight-type
filters, % of the coupon's prorated base (28) → conversion through BDT at 2 dp, final rounding per currency (D3) → totals (27) →
penalties (19, 20) and time limit (D7).

## Fallback DUMMY_V1 (DESIGN §4, spec 05 §6.4)

When a leg has no applicable fare (or the combination fails) and the fallback is allowed (`PRICING_FALLBACK_ENABLED`, not
`GDS`, request `allowFallback`), the leg is one FALLBACK component: distance tier (Inventory city-pair `distanceKm`, else
great-circle, else 300 / 3,000 km) ≤ 500 km 2,800 · ≤ 1,500 9,500 · ≤ 2,600 13,500 · ≤ 4,200 19,000 · else 42,000 BDT ×
RBD-letter multiplier (first entry per letter of Sales `RBD_CLASS_MULTIPLIER`: F 3.750, A 3.500, P 3.333, C 3.250, D 3.167,
J 3.083, I 3.000, H 2.917, Y 2.750, K 2.667, M 2.583, B 2.500, Q 2.167, L 1.833, G 2.083, V 2.000, S 1.917, N 1.750,
T 1.667, O 1.583, E 1.500, U 1.333, W 1.250, Z 1.083, X 1.000; unknown 1.0), rounded to 10; CHD 80 %, INF 10 % (rounded to
10); tax `XT` = 12 % of the ADT fare for every passenger (rounded to 10); fare basis `<RBD>DUMMY`; converted from BDT to the
payment currency; penalties BDT 2,500 / USD 50. A journey can mix filed and fallback components. `POST /fares/check` lists the
routes/RBDs fallback-priced in the last N days.

## Seed (`app/seed`)

16 currencies (BDT, USD 122.00, EUR, GBP, INR 1.45, NPR, QAR, AED, SAR, OMR, SGD, MYR, THB, CNY, LKR, BHD), 15 POS currency
settings, 3 conversion restrictions, 8 passenger types (ADT/CHD/INF/STU/SNR/MIL active), seasons S26 / W26 / S27, TL templates
STANDARD and PROMO, rules FLEX01, STD01, SAVER01 (7-day advance purchase), PROMO01 (non-refundable, 14-day AP, WEB/BO only),
BIZ01; 17 fare classes for the active Inventory RBD letters (J, D, Z business; A, W premium; B, H, M, R, K, E, G, N, V economy;
T, X, O promo); 462 ADT fares for the Inventory city-pair markets (domestic BDT, all year; international USD per season);
5 add-ons; taxes BD (embarkation), UT (travel tax, SAARC rate), E5, P7, P8, VT (5 %) and foreign departure taxes
(IN, AE, MY, SG, NP, SA, OM, TH); 64 penalty rule sets (4 groups × 16 markets) and a waiver; 6 web classes, promo WEB10,
tour codes USB10 / WELCOME5 / CORP500; 21 ancillary/SSR prices; 10 other services.
**Unfiled on purpose** (fallback): RBDs L, P, Q; routes DAC-RJH, DAC-BZL, DAC-DOH, CGP-JSR, CGP-CXB, CGP-AUH, DAC-AUH;
business classes on domestic routes.

## Decisions and interpretations

DESIGN D1–D12 as written (port 8081; rate BDT per unit; per-currency rounding HALF_UP on final amounts; fewest components
then cheapest; D5 order; YQ/YR not halved; D7 TTL; D8 bands; D9 reissue at current fares; Inventory ticket numbers; Sales
keeps commission; surface/open jaw via the API). Further choices made here:

1. **Status and dates**: `DRAFT | ACTIVE | INACTIVE` + inclusive `effectiveFrom/To` on every dated entity (one naming for all).
2. **Rule categories**: canonical camelCase shapes of spec 02 §1.2, unknown categories/fields rejected, defaults filled.
   Extensions: `seasonality.periods[].basis` (TRAVEL|SALE), `combinations.endOnEndAllowed / openJawSameCountry /
   openJawDifferentCountry` (default false when the category is present: 7.7.2.4 needs a permit), `sales_restriction.channels`,
   `tickets.validityDays`, `additional_rules.owAsHalfRt / tourCodeMandatory / hipAllPoints`. Absent category = no restriction.
3. **Fare rows** may override the class's rule (`ruleCode`) and be limited to channels; `seasonCode` null = all year;
   overlap = same class/route/currency/PTC with overlapping season, dates and channels (409).
4. **RT pricing needs ½RT amounts** (RT/2, a rule RT coefficient, `PRICING_APPLY_RT_COEFFICIENT`, or `owAsHalfRt`).
   `PRICING_RT_AS_OW_UNITS=true` would price such a direction as one-way units instead (off: AT-07b).
5. **Currency**: `pos-currencies` holds the DESIGN "POS → allowed sale currencies"; `currency-restrictions` the SRS 2.20
   conversion matrix. Scheduled rates apply from their GMT instant (the engine reads the rate timeline at `saleAt`).
6. **Taxes**: per passenger per coupon (or `unit: PER_JOURNEY`), domestic/international per coupon market, most specific sector
   row (airport over ALL) with the latest effective date ≤ sale date; `%` of the coupon's prorated base.
7. **Penalty per ticket**: the highest over the affected components; record effective at the issue date (G20);
   origin/destination may be `ALL`.
8. **Time limit**: like Inventory, a deadline already past becomes booking + the band's after-booking minutes (≥ 15 min), capped at departure.
9. **Fallback** applies per leg (a direction of the journey), as Sales priced each direction today.
10. **Airports** compare at airport level (no metro-city grouping); turnaround = the farthest ticketed point (city-pair
    distance, else great-circle).

## Not in phase 1 (and why)

- Ticket stock / numbers owned by Pricing, reconciliation job (D10: Inventory keeps numbers; phase 2).
- ATPCO generate/export and fare export files (no file format agreed; spec 03 §4 "later").
- Agent deals/commission configuration (D11: Sales keeps it; commission is accepted on the ledger row as given).
- Side trips, RTW (rejected only by geometry, no explicit Atlantic/Pacific check), NUC construction (rates are BDT-based, G4).
- Ancillary price sets with versions/seasons/pax rules of spec 06 §1.2.3: phase 1 has one price row per code with base
  ADT/CHD/INF prices, route overrides, channels and fare-class scope.
- Multi-language texts (web classes carry a `language`), roles/authentication (X-User only).
- Connecting-flight `firstSegmentFarePct` proration (distance proration is used).
