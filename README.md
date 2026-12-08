# PSS Prototype

Prototype of an airline Passenger Service System (PSS), built as a set of connected modules for inventory, pricing, sales, online booking and the frequent flyer programme.

## Modules

| Folder | What it is | Stack |
|---|---|---|
| `PSS Inventory Module/` | Inventory back office: flight schedules, flight list, RBDs, seat maps, aircraft configuration, city pairs, airports, offer templates, ancillaries, availability | React + TypeScript (Vite) frontend, backend in `backend/` |
| `pss_pricing/` | Pricing module: fare classes, fares, rules, taxes, penalties, ancillaries, ATPCO export, pricing engine and simulator | React + TypeScript (Vite) frontend, Python backend with Alembic migrations |
| `pss_sales/` | Sales and agency portal: one-way, round-trip and multi-city booking, quick sale terminal, cashbox, agency back office, customer profiles | React (Vite + Tailwind) frontend, Python backend |
| `pss_ibe/` | Internet Booking Engine backend | Python, Dockerfile included |
| `pss_ffp/` | Frequent flyer programme: admin console and member site | React frontends, Python backend |
| `pricing_design_correct/` | HTML design screens and the pricing SRS (PDF) | Static HTML |

Specs and design notes are in `pss_pricing/spec/`, `pss_pricing/DESIGN.md` and the `.md` files in `pss_sales/`.

## Running locally

From the project root:

```bash
python run_all.py
```

On Windows you can also use `start-all.bat`, or `start-lan.bat` to make the apps reachable from other devices on the same network (`allow-wifi-access.bat` opens the firewall for this).

To run a single module, see the README in its folder, for example `pss_pricing/backend/README.md` or `pss_ibe/backend/README.md`. In general:

```bash
# Backend (Python)
cd <module>/backend
pip install -r requirements.txt

# Frontend (Node)
cd <module>/frontend
npm install
npm run dev
```

## Notes

- Database files (`*.db`), backups and zip archives are excluded via `.gitignore`. A fresh clone will need its databases seeded or created on first run.
- Copy any `.env.example` to `.env` and fill in values before running a backend.
