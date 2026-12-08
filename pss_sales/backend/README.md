# PSS Sales — Backend (FastAPI)

It replaces json-server and connects Sales to the Inventory module (seats) and the Pricing module (every amount). To start it together with everything else, see [`../../HOW_TO_RUN.md`](../../HOW_TO_RUN.md).

**Stack:** Python 3.13 · FastAPI · SQLite · httpx (calls to the Inventory and Pricing APIs)

## Endpoints

| Path | What |
|---|---|
| `/{collection}`, `/{collection}/{id}` | Sales data: users, agencies, corporates, pnrs, customers, clients, cashboxes, cashboxTransactions, messages, waitlist, … Same URLs, filters (`field=value`, `_ne`, `_like`, `_gte`, `_lte`, `q`), sorting (`_sort`, `_order`) and paging (`_page`, `_limit`, `X-Total-Count`) as json-server |
| `GET /db` | Everything, in `db.json`'s shape |
| `GET /inventory/flights?origin=DAC&destination=JSR&date=2026-09-29` | Journeys that day: direct flights of active schedules and the published Connecting Flights, with status, seats per RBD, distance and document rules |
| `GET /inventory/calendar?origin&destination&from&days=7` | Per day: number of journeys and the most seats left |
| `GET /inventory/airports` (`?served=false` for all), `GET /inventory/rbds` | Airports active schedules serve; active RBDs |
| `POST /inventory/reconcile` | Pull Inventory's own cancellations/ticketing into PNRs now (it also runs every minute) |
| `GET /inventory/flights` params `adults`, `children`, `infants`, `channel` (BO/WEB/AGENCY), `currency` | Each journey priced by Pricing `/shop`: `prices[rbd]` (RBD letter on every segment, one itinerary), `segments[].rbds[].price`, `pricing {currency, pricingDataVersion, fallback, pricingUnavailable, message}`, `lowestPrice` |
| `GET /inventory/calendar` (same pricing params) | Also `lowestFare`, `currency`, `fallback` per day |
| `GET /inventory/ancillaries?…&currency&channel`, `GET /inventory/ssrs?origin&destination&currency` | Inventory's catalogue with Pricing `/ancillary-prices` (`priceSource: pricing`, else `catalogue` + `priceNote`) |
| `POST /pricing/quote` | A whole itinerary (round trip, multi-city) quoted as one: `{segments, passengers: {adults, children, infants}, channel, currency}` |
| `GET /pricing/exchange-rates` | Pricing's rates (BDT per 1 unit); the last known ones while Pricing is down |
| `POST /pricing/pnrs/{id}/reprice` | Re-quote a changed PNR / reprice an expired quote before payment |
| `POST /pricing/pnrs/{id}/refund-quote` `{coupons:[{id, passengerIndex, segmentKey}]}` | Refund of those coupons from Pricing `/refund-quote` |
| `POST /pricing/pnrs/{id}/reissue-quote` `{segments}` | Cost of changing to that itinerary (Pricing `/reissue-quote`, `totalToCollect`) |
| `GET /health` | This API, the Inventory and the Pricing connection |

## Prices (`app/pricing.py`)

| Event | Pricing call | On the PNR |
|---|---|---|
| `POST /pnrs` | `/quote` with the passengers' types and dates of birth | `pricing {quoteId, pricingDataVersion, fareCalcLine, fareBasis, totals, currency, bdtRate, fallback, indicative, ticketingTimeLimit, expiresAt, penalties, segmentMap, paxMap}`; `fareBreakdown` (per segment and passenger `fare`, `tax` = taxes + surcharges, `surcharges`, `taxes[]`, `fareBasis`), `fareRules` (refund/reissue penalty per segment), `totalAmount` and `currency` from the quote. Inventory confirm gets the BDT equivalent. Time limit = min(the PNR's, the fare's) |
| Flights, RBDs, passengers or currency changed before ticketing | `/quote` again | as above |
| Status → `TICKETED` | `/reprice` if the quote expired (`/quote` if the PNR changed), then `/transactions` ISSUE per passenger | `pricing.transactions[]` |
| Cart reroute checkout (`pricingReissue {quoteId, newQuoteId}` on the PUT) | `/transactions` REISSUE; the new quote becomes the PNR's | |
| Cart refund checkout (`refund.pricingQuoteId`) | `/transactions` REFUND | |

Channel: `salesChannel` on the PNR, else AGENCY for an `agencyId` or an agency/corporate user, else BO. When Pricing is down or refuses, search and booking use the old Sales formula (DUMMY_V1) and are marked `fallback` / `pricingUnavailable` / `pricing.indicative`; ledger rows that couldn't be sent are retried on the PNR's next change. Settings: `SALES_PRICING_API_URL` (default `http://127.0.0.1:8081/api/v1`), `SALES_PRICING_TIMEOUT_SECONDS` (8), `SALES_PRICING_SHOP_CACHE_SECONDS` (60), `SALES_PRICING_POS` (BD).

## Bookings and Inventory

What happens to a PNR is recorded on the PNR itself as `inventorySync`:

| Event | Inventory call | `inventorySync.status` |
|---|---|---|
| `POST /pnrs` on a live flight | Hold the seats (`/holds`), then confirm them into an Inventory booking | `synced`, with `inventoryPnr` |
| No seats, sales closed or flight locked | The hold is refused; this API answers **409** and the PNR is not saved | — |
| Flight Inventory doesn't know (old demo data) | Nothing | `skipped` |
| Inventory is down | Nothing yet; the seats are sold on the PNR's next update | `pending` |
| Status set to `CANCELLED` / `REFUNDED` | `/bookings/{pnr}/cancel`: the seats go back on sale | `lastAction: cancel` |
| Status set to `TICKETED` | `/bookings/{pnr}/tickets` | `lastAction: ticket` |
| Flights, RBDs or passengers changed | Cancel the old Inventory booking, sell the new itinerary; if refused, re-sell the old one and answer **409** | new `inventoryPnr`, `previous` |
| Inventory cancelled it (ticketing time limit) | Found by the reconcile loop | PNR `status: CANCELLED` + history entry |
| `timeLimits` changed (cart ✎, Booking Management, Quick Sale `TL`) | `PUT /bookings/{pnr}/ticket-time-limit`; refused (past, after departure, ticketed) → **409** and nothing saved | `ticketTimeLimit`, `lastAction: time limit` |

A new PNR's time limit is sent with the confirmation, so Inventory's ticketing time limit is the same; if Inventory refuses it, the PNR takes Inventory's (from RBDs Setup). Time limits without a time zone (date-time pickers) are read in `SALES_TIMEZONE` (Asia/Dhaka). Inventory cancels bookings that aren't ticketed by their time limit.

## Run it on its own

```bash
python -m venv .venv
.venv\Scripts\activate            # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --port 3000 --reload
```

Settings use the `SALES_` prefix, from the environment or a `.env` file (see `.env.example`): database path, seed file, Inventory URL, Pricing URL, `SALES_SYNC_BOOKINGS`, `SALES_RECONCILE_SECONDS` (60), `SALES_SEED_DEMO_DATA` (false), CORS origins.
