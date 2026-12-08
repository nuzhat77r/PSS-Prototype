# Running PSS (Inventory + Pricing + Sales + FFP + booking engine)

**Double-click `start-all.bat`**, or run `python run_all.py`. The first run installs what's missing; after that it just starts everything. Ctrl+C stops it all.

| Service | URL | What it is |
|---|---|---|
| Inventory UI | http://localhost:5173 | Flights, schedules, aircraft, RBDs, offer templates |
| Sales UI | http://localhost:5174 | Booking, agencies, customers, cashbox (login e.g. `admin` / `admin123`) |
| Pricing UI | http://localhost:5175 | Fare classes, fares, taxes, penalties, exchange rates… (`pss_pricing/frontend`; skipped with a notice until it has a `package.json`) |
| Inventory API | http://localhost:8080/api/v1/docs | FastAPI, `PSS Inventory Module/backend` |
| Pricing API | http://localhost:8081/api/v1/docs | FastAPI, `pss_pricing/backend` (database `pss_pricing/backend/pricing.db`) |
| Sales API | http://localhost:3000/docs | FastAPI, `pss_sales/backend` |
| FFP UI | http://localhost:5176 | Skystar loyalty admin: members, miles, claims, approvals, tiers, awards, partners, reports (sign in e.g. `ADM001` / `admin123`) |
| FFP API | http://localhost:8082/api/v1/docs | FastAPI, `pss_ffp/backend` (database `pss_ffp/backend/ffp.db`) |
| SkyStar website + booking engine | http://localhost:5176/skystar/index.html | The public website: search, fares, seats, extras, payment (`pss_ffp/member-site`). Member log-in with a SkyStar number and last name (e.g. `FFP10009` / `Quinn`) opens **Book Flights**, which books with miles |
| IBE API | http://localhost:8083/ibe/api/v1/docs | FastAPI, `pss_ibe/backend` (database `pss_ibe/backend/ibe.db`); see `pss_ibe/backend/README.md` |

**FFP:** the FFP screens load and save everything through the FFP API (`/api/v1/...` on port 5176, passed on to 8082 by the Vite proxy, like Inventory). The API applies the programme rules: every miles movement writes a ledger transaction and an audit entry, and adjustments above the auto-approval limit wait for a second admin (four-eyes rule). An empty `ffp.db` is filled with the demo data on its first start; **Settings → Restore demo data** (`POST /api/v1/reset`) or deleting `ffp.db` starts again. `pss_ffp/backend/scripts/extract_reference.mjs` regenerates the demo data's reference part from the screens' original data.

- **Sign-in:** the FFP screens open on a sign-in page. Demo admins are `ADM001`–`ADM010` (or their e-mail), all with password `admin123`; `ADM008` is disabled. Change passwords on **Users & roles**. A session lasts 12 hours. What an admin may change follows their role's row in the Users & roles matrix (None / View / Edit / Approve per area); the API refuses anything else and says which permission is missing. The audit log records the signed-in admin.
- **API calls** need the token from `POST /api/v1/auth/login` (`{"login": "ADM001", "password": "admin123"}`) as `Authorization: Bearer <token>` or `X-FFP-Session: <token>`. In `/api/v1/docs` use **Authorize**.
- **Use Miles** (Member Search) debits the member through `POST /members/{id}/redemptions`: it checks status, tier eligibility, balance and the daily redemption limit, and returns a voucher reference. **Save** on a member's contact info and preferences uses `PATCH /members/{id}`.
- **Miles from Sales:** a passenger earns miles when their Sales booking carries their FFP number (`ffp` on the passenger) and the last name matches the member. Once the flight date has passed, the job **Post flown segments** (Operations → Batch jobs, or `POST /api/v1/accrual/import-sales`) credits each ticketed, flown segment once, using the RBD letter and the route's distance. FFP's booking classes (Earning Rules → accrual chart) follow Inventory's RBDs; P and Q (FFP award classes) and L (staff ID tickets) earn nothing. The FFP API reads the Sales API at `FFP_SALES_API_URL` (default `http://127.0.0.1:3000`).
- **Batch jobs** do their work when run: post flown segments, tier review (upgrade to the tier earned, down at most one tier), miles expiry (Settings → expiry policy), partner invoice generation and the fraud rules scan. *Expiry warning e-mails* and *Monthly statements* only count who would get one, since no e-mail gateway is connected; *Partner accrual import* fails with a message because no partner feed is connected.
- **Database upgrades:** `pss_ffp/backend/app/migrations.py` upgrades an existing `ffp.db` on start (the version is kept in the database). Add a step there when the stored data changes shape.
- **Tests:** `cd pss_ffp/backend`, then `.venv\Scripts\python -m pip install -r requirements-dev.txt` once and `.venv\Scripts\python -m pytest`. They use a temporary database, never `ffp.db`.

You need Python 3.13 and Node.js on your PATH.

Options:
- `python run_all.py --setup` reinstalls the Python and Node dependencies (use it after pulling changes).
- `python run_all.py --only inventory-api pricing-api sales-api` starts only the named services.
- Each API gets its own `.venv` (pip install again when its `requirements.txt` changes) and is restarted by the launcher when its code changes. The Inventory and Pricing databases are migrated (`alembic upgrade head`) while their port is free; an empty `pricing.db` is filled with the demo seed on its first start.

If a port is already in use, the launcher assumes that service is already running and leaves it alone.

## Using it from other devices on the same Wi-Fi

**Double-click `start-lan.bat`** (or `python run_all.py --lan`) instead of `start-all.bat`. Close any `start-all.bat` window first: screens it started only answer this PC, and the launcher stops with a message if it finds them.

- The launcher prints the links for other devices, e.g. `http://10.70.234.79:5174` (Sales), `:5173` (Inventory), `:5175` (Pricing) and `:5176` (FFP). The address is this PC's Wi-Fi address and can change when it reconnects; the window always shows the current one.
- **Shared sign-in**: other devices get a browser sign-in box for all four modules (username `pss`, password created on first use). Both are printed in the window and saved in `lan_access.json`. Change the password with `python run_all.py --lan --lan-password NEW`. This PC is never asked. Sales and FFP then still have their own login.
- **Windows Firewall**: on the first Wi-Fi start the launcher adds the rule "PSS Wi-Fi access" (TCP 5173–5176) and Windows asks you to approve it. You can also run `allow-wifi-access.bat` yourself. To remove it: `netsh advfirewall firewall delete rule name="PSS Wi-Fi access"` (as administrator).
- Only the four screen ports are reachable from the network. The APIs (8080, 8081, 3000, 8082, 8083) stay on this PC: the screens pass their API calls through their own port, behind the sign-in.
- The module buttons (Inventory ↔ Pricing ↔ Sales ↔ FFP) open the other module on the same address the page was opened with.
- This PC must stay on with the launcher window open. Use it on a trusted network (office Wi-Fi), not a public one.

## How the modules fit together

```
Sales UI (5174) ──► Sales API (3000) ──► Inventory API (8080) ◄── Inventory UI (5173)
                     sales.db  │           pss.db  ▲
                               │                   │ (read only: airports, city pairs, RBDs, flights)
                               └──────► Pricing API (8081) ◄── Pricing UI (5175)
                                         pricing.db

FFP UI (5176) ──► FFP API (8082) ──(Post flown segments job: reads ticketed PNRs)──► Sales API (3000)
                   ffp.db

SkyStar website (5176/skystar) ──► IBE API (8083) ──► Sales API (3000): search, price, book and ticket WEB PNRs
                                     ibe.db       ├─► Inventory API (8080): days each route flies (read only)
                                                  └─► FFP API (8082): check SkyStar numbers, enrol new members
```

- **Booking engine:** the website's bookings are real Sales PNRs on the WEB channel, priced by Pricing through Sales and held in Inventory. The IBE API works out every amount itself (it never trusts a price from the browser), takes the payment and tickets the PNR with its seats, bags and extras as ancillaries and EMDs. Payment is **simulated** until a gateway is connected (`IBE_PAYMENT_MODE`); test card `4000 0000 0000 0002` is declined. Unpaid bookings are cancelled after 30 minutes so their seats go back on sale.

- **Inventory owns** flights, schedules, aircraft and seats per RBD, and the ancillary/SSR catalogue.
- **Pricing owns** every amount: fares, taxes, surcharges, penalties, ancillary/SSR prices, exchange rates, time-limit policy, quotes and the sales ledger.
- **Sales owns** PNRs, customers, agencies, users and the cashbox. It stores the quote it was sold on but computes no prices.
- **Flight search:** Sales searches Inventory live, so a schedule created or changed in Inventory shows up in Sales right away.
  - Direct flights are every flight of an active schedule on that day, including one stop of a multi-leg flight.
  - **Connections:**
    - Those published in Inventory's **Connecting Flights**.
    - Also any two flights that meet at a hub within its connection time: the minimum comes from the departing schedule's override if set, otherwise the hub's DCS Airports setting for that kind (domestic/international each side); the maximum always comes from DCS Airports.
    - Shown as **Connecting**, priced flight by flight.
  - **Direct:** a non-stop flight, or a multi-leg flight that stops on the way without a change of plane (a transit).
  - Only flights open for sale are offered. Sold out, sales closed or locked flights are hidden; the one-way screen shows them for the waitlist.
  - RBDs show Inventory's live seats, e.g. `B9 H9 K9 L7 T0`.
  - The airports you can search are the ones Inventory's active schedules serve.
- **Prices (Pricing):** the Sales API calls the Pricing API (`SALES_PRICING_API_URL`, default `http://127.0.0.1:8081/api/v1`):
  - **Search:** `/inventory/flights` asks Pricing `/shop` for every journey and RBD letter with seats, for the passenger mix, channel and currency searched. Each journey gets `prices[rbd]` (the class on every segment, priced as one itinerary) and each segment's RBDs their own price; the screens show these. The date carousels use `/inventory/calendar` (lowest fare per day).
  - **Round trip / multi-city:** each direction is shown one way; once all flights are chosen the itinerary is quoted as one (`POST /pricing/quote` → Pricing `/quote`), and that is the total on the passenger screen.
  - **Booking:** a new PNR is quoted with its real passengers (type, date of birth). The PNR keeps `pricing` (quote id, fare calculation line, totals, currency, fare basis, penalties, ticketing time limit), and `fareBreakdown`, `fareRules`, `totalAmount` and `currency` come from the quote, all in the quote's currency. Inventory gets the BDT equivalent. The ticketing time limit is the earlier of the screen's and the fare's. A booking changed before ticketing is quoted again.
  - **Ticketing:** an expired quote is repriced (Pricing `/reprice`), then one ISSUE row per passenger goes to Pricing's ledger (`/transactions`).
  - **Cart:** refunds come from `/refund-quote` (ancillary/SSR refunds stay in the cart) and reroutes from `/reissue-quote` (`totalToCollect`); checkout records REFUND / REISSUE in the ledger. Ancillary and SSR prices come from `/ancillary-prices` (items still from Inventory). Exchange rates come from Pricing (`/pricing/exchange-rates`).
  - **Channel:** AGENCY for agency users, BO for staff (WEB for the IBE).
  - **No fare filed:** the launcher starts Pricing with `PRICING_FALLBACK_ENABLED=false` (`SERVICE_ENV` in `run_all.py`), so a class without a fare is not offered in Sales; the default class, "From" price and date strip come from filed fares only.
  - **Pricing down:** Sales keeps working with the old formula (distance tier × class multiplier, DUMMY_V1). Those prices carry an **Indicative fare** badge, and the PNR is marked `pricing.indicative`. Ledger rows that couldn't be sent are retried on the PNR's next change.
  - **Where a fare shows in Sales:** after saving in Fares Setup, Pricing opens "Where to find these fares in Sales" (`GET /fares/{id}/sales-check`): the next Inventory flight, date and class to search, with the total, or why Sales won't show the fare (no Inventory flight, a rule restriction, a cheaper fare in the same RBD…).
- Passport and date-of-birth rules follow City Pairs' Domestic/International setting.
- **Booking:** a new PNR holds and confirms its seats in Inventory, so seats really go down.
  - Changing a PNR's flights, fare class or passengers re-sells it. If the new seats aren't there, the change is refused and the PNR keeps its old seats.
  - A cancelled or refunded PNR releases the seats. A ticketed one issues the tickets in Inventory.
  - **Time limit:** a new PNR's time limit (the booking screen's 30-minute payment window) is also Inventory's ticketing time limit. If Inventory can't take it, the PNR shows Inventory's own one from RBDs Setup.
  - **Cart:** every cart item shows its PNR's time limit (green, amber in the last hour, red once expired) with a ✎ button to move it. Moving it also moves Inventory's, so the booking isn't auto-cancelled at the old time. Inventory refuses a time in the past or after departure, and says why.
  - If Inventory cancels a booking itself (not ticketed by its time limit), the Sales PNR becomes CANCELLED within a minute, with a history entry.
  - No seats, closed sales or a locked flight → the booking is refused with a message. No PNR is created.
- **No demo data:** if Inventory isn't running, Sales shows a message instead of flights.

Data lives in `pss_sales/backend/sales.db` (Sales), `PSS Inventory Module/backend/pss.db` (Inventory), `pss_pricing/backend/pricing.db` (Pricing) and `pss_ffp/backend/ffp.db` (FFP). Sales data in `sales.db`: On the first start it copies the users, agencies, corporates and customers from `pss_sales/db.json`, but not db.json's demo flights and bookings (set `SALES_SEED_DEMO_DATA=true` to copy those too). The Sales API answers exactly like json-server did, so the old screens are unchanged. `GET http://localhost:3000/db` exports everything as one JSON file. Delete `sales.db` to start again from `db.json`.

The launcher turns off the Inventory UI's mocks (`PSS Inventory Module/frontend/.env.development.local`), so both UIs show the same data. Delete that file to go back to the mocks.

## Inventory UI = "PSS Inventory Module Updated"

The Inventory screens (`PSS Inventory Module/frontend`) follow the design and behaviour of the static prototype in `PSS Inventory Module Updated`, but run on the real Inventory API. Things to know:

- The Inventory database has one merged migration head (`0b86c612399e`). The launcher migrates it on start; a backup of the pre-upgrade database is `PSS Inventory Module/backend/pss.db.bak_before_updated_port_2026-11-18`.
- SSR code `UMNR` is now `UMNIR` (as in the prototype) in Inventory, Pricing's seed/snapshots and Pricing's stored price. `pss_pricing/backend/pricing.db.bak_before_umnir_2026-11-18` is the Pricing backup.
- Seat Mapping (`/aircraft/seat-maps`) saves layouts to `seat_configurations`. They are not yet converted into `seat_maps`, which Sales (`/seat-maps/by-registration`) and Seat Pricing still read (`/aircraft/seat-maps/layouts`).
- Connecting Flights stay at two segments through a hub, because Sales depends on that model.
- Exports that Updated made with SheetJS download as CSV.
