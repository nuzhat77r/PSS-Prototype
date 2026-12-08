"""Master-data endpoints."""

from fastapi import APIRouter

from app.crud import build_router
from app.resources import atpco, fare_classes, fares, offers, penalties, rules, services, settings, taxes

RESOURCES = [
    settings.passenger_types, settings.exchange_rates, settings.currency_restrictions, settings.pos_currencies, settings.fare_seasons,
    settings.time_limit_templates, rules.rules, fare_classes.fare_classes, fares.fares, fares.add_ons, taxes.taxes, penalties.penalties,
    penalties.penalty_waivers, offers.web_classes, offers.promo_codes, offers.tour_codes, services.ancillaries, services.seat_map_prices, services.other_services,
]


def routers() -> list[APIRouter]:
    return [fare_classes.exemption_router, atpco.router, *(build_router(r) for r in RESOURCES)]
