# IBE API: the booking engine behind the US-Bangla website

FastAPI service on port **8083**, prefix **`/ibe/api/v1`**. Interactive docs: `http://localhost:8083/ibe/api/v1/docs`.

The website never prices anything itself. This API searches through Sales (which asks Inventory for seats and
Pricing for fares on the **WEB** channel), books real Sales PNRs, takes the payment, tickets the PNR, and checks or
enrols SkyStar members in FFP.

```
website ──► IBE API (8083) ──► Sales API (3000) ──► Inventory (8080), Pricing (8081)
              ibe.db       ├─► Inventory API (8080)  days each route flies, seats left (read only)
                           └─► FFP API (8082)        SkyStar numbers, enrolment
```

## Endpoints

| Method and path | What it does |
|---|---|
| `GET /health` | The service and whether Sales, Inventory and FFP answer |
| `GET /airports` | Airports we fly from, each with the airports it flies to |
| `GET /operating-days?origin&destination&from&to` | Days a route has a flight open for sale (the date picker greys out the rest) |
| `GET /flights?origin&destination&date&adults&children&infants[&cabin]` | Priced flights; each has a fare per fare family (`eco-light`, `eco-essential`, `eco-flex`, `biz-essential`, `biz-flex`) with the price per adult, child and infant, the booking class, baggage and seats left |
| `GET /lowest-fares?origin&destination&from&to[&cabin]` | Lowest one-adult fare per day (up to 45 days) |
| `GET /offers?origin` | Lowest fare to each destination from an airport (home page) |
| `GET /extras?origin&destination&date` | Extra baggage (from Sales' ancillary catalogue), sports equipment, carbon offset, stopover, seat prices |
| `GET /seat-map?flight&aircraft&fare` | Seats of a dated flight with their price on the chosen fare |
| `POST /quote` | Full price of the trip as chosen. The flights are priced as one itinerary by Sales (a round trip can cost less than two one-ways) |
| `POST /bookings` | Books: a Sales PNR (`salesChannel: WEB`) held until it is paid; seats are reserved |
| `GET /bookings/{pnr}?lastName=` | Looks a booking up by reference and the lead passenger's last name |
| `POST /bookings/{pnr}/payment` | Pays and tickets: e-tickets and coupons, seats/bags/extras as ancillaries with EMDs; enrols the lead passenger in SkyStar if asked |
| `POST /bookings/{pnr}/cancel` | Cancels an unpaid booking and releases its seats |
| `GET /members/verify?number&lastName` | Checks a SkyStar number belongs to the passenger |
| `POST /members/sign-in` | `{number, lastName}` → a signed member session token (for reward bookings) |
| `GET /members/me` | The signed-in member's profile and miles balance (`Authorization: Bearer <token>`) |

### Reward bookings (fare paid with SkyStar Miles)

Send `award: true` in the trip (and `award=true` to `/lowest-fares`). Every fare also carries a `miles` price:
fare ÷ the FFP mile value (`/settings`, cached 10 minutes), rounded up to 500, at least 500 miles per passenger.
The quote's `total` is then the cash part only (taxes, fees and extras), `miles` is the fare in miles, and no miles
are earned; promo codes don't apply. `POST /bookings` and the payment need the member's session; the balance is
checked when booking (402, code `MILES`). On payment the miles are redeemed in FFP first, then the cash is charged;
if the card is declined the redemption is reversed. Sales records the payment as `MILES + CARD`.

The demo sign-in is SkyStar number + last name. **In production replace it with the loyalty system's member login.**

Fare families come from the class labels in Inventory: Economy Saver and Light → Economy Light; Economy Value →
Economy Value; Economy Flex; Business Saver; Business Flex. ID-class (L), FFP award classes (P, Q) and Premium
Economy aren't sold on the website. Within a family the cheapest class with a filed fare and enough seats is offered.

### Safety rules built in

- Prices are always recalculated on the server; a payment is refused if the amount differs from the booking's price.
- If Pricing can only give an indicative fare, the trip isn't sold.
- A SkyStar number must match the passenger's last name.
- Card numbers are passed to the gateway only and never stored or logged (only the last four digits are kept).
- If the payment is taken but Sales can't ticket, the booking keeps the payment so an agent can issue the ticket; the traveller is told not to pay again.
- Unpaid bookings are cancelled after 30 minutes (`IBE_RELEASE_UNPAID=false` turns that off).
- Booking and payment calls are limited per client address (`IBE_RATE_LIMIT_PER_MINUTE`).

## Settings (environment variables)

| Variable | Default | Meaning |
|---|---|---|
| `IBE_SALES_API_URL` | `http://127.0.0.1:3000` | Sales API |
| `IBE_INVENTORY_API_URL` | `http://127.0.0.1:8080/api/v1` | Inventory API |
| `IBE_FFP_API_URL` | `http://127.0.0.1:8082/api/v1` | FFP API |
| `IBE_FFP_LOGIN` / `IBE_FFP_PASSWORD` | `ADM001` / `admin123` | FFP account the booking engine signs in with. **Use a dedicated account with Members: Edit in production.** |
| `IBE_DATABASE` | `backend/ibe.db` | Web bookings and payments (SQLite) |
| `IBE_CORS_ORIGINS` | `http://localhost:5176,...` | Browser origins allowed to call the API directly |
| `IBE_CURRENCY` | `BDT` | Selling currency |
| `IBE_PAYMENT_MODE` | `simulated` | `simulated` approves every payment except test card `4000 0000 0000 0002`. Any other value refuses payments until a gateway is connected in `_charge()` |
| `IBE_PROMO_CODES` | `WELCOME5=5,SKYSTAR10=10` | Promo codes and their % off the fare |
| `IBE_RATE_LIMIT_PER_MINUTE` | `30` | Booking and payment calls per client address per minute |
| `IBE_DEMO_FLIGHTS` | `true` | Sample flights (app/demo.py) on routes with no priced flight in the PSS: the real flight with sample fares, or generated daily flights where nobody flies yet. Real fares replace them as soon as they are filed in Pricing. Sample bookings stay in this service and are never sent to Sales. **Set `false` in production** |
| `IBE_SECRET` | random per start | Key that signs member sessions. **Set a long random value in production** (otherwise sessions end when the service restarts) |
| `IBE_MEMBER_SESSION_MINUTES` | `120` | How long a member session lasts |
| `IBE_UPSTREAM_TIMEOUT` | `30` | Seconds to wait for another service |

## Run

```
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt     (Linux/macOS: .venv/bin/python)
.venv\Scripts\python -m uvicorn app.main:app --port 8083
.venv\Scripts\python -m pytest                                    (tests use fake Sales/Inventory/FFP services)
```

`run_all.py` at the top of the package does this for you as `ibe-api`. The website reaches the API at
`/ibe/api/v1` on its own port (Vite proxy in `pss_ffp/vite.config.js`, `IBE_API_PROXY_TARGET`).

## Deploy

```
docker build -t usbangla-ibe-api .
docker run -d -p 8083:8083 -v ibe-data:/data \
  -e IBE_SALES_API_URL=http://sales:3000 -e IBE_INVENTORY_API_URL=http://inventory:8080/api/v1 \
  -e IBE_FFP_API_URL=http://ffp:8082/api/v1 -e IBE_FFP_LOGIN=... -e IBE_FFP_PASSWORD=... \
  -e IBE_CORS_ORIGINS=https://www.example.com usbangla-ibe-api
```

Put it behind the website's web server or gateway with HTTPS, routing `/ibe/` to port 8083. Before going live:
connect the payment gateway (`_charge()` in `app/main.py`), use a dedicated FFP service account, and run a single
instance (the rate limit and caches are per process; the database is SQLite).
