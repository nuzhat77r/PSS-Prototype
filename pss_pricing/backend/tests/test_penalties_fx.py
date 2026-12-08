"""Penalty Setup flight conditions (design v3), waiver periods / bulk add, currency restriction matrix, exchange-rate history."""

from datetime import date

import pytest

from app.engine.aftersales import _pick_row, _within
from app.resources.penalties import PenaltyRow, when_hours
from tests.conftest import base_setup, fare_class, ok, post
from tests.test_aftersales import ACTION_48H, af, orig_quote, refund  # noqa: F401  (af is a fixture)


def row(**kw) -> dict:
    return PenaltyRow.model_validate(kw).model_dump(mode="json", by_alias=True)


def test_design_conditions_map_to_engine_bands():
    r = row(when="> 3", timeUnit="DAYS", condition="Before Flight", amountAdt=1500)
    assert (r["whenValue"], r["timing"], r["amountChd"], r["amountInf"]) == (3, "BEFORE_FLIGHT", 1125, 750) and when_hours(r) == 72
    assert when_hours(row(when="-1", timeUnit="MINUTES", condition="After Flight")) == pytest.approx(-1 / 60)
    assert when_hours(row(when="2", timeUnit="HOURS", condition="After Flight")) == -2  # After Flight is after departure whatever the sign
    assert when_hours(row(condition="> 12 Hours Before Departure")) == 12 and when_hours(row(condition="< 3 Hours Before Departure")) == 0
    assert when_hours(row(condition="No Show")) == -1
    legacy = row(whenValue=24, timeUnit="HOURS", amountAdt=500)  # an old row keeps its band and gets the design label
    assert legacy["condition"] == "Before Flight" and legacy["when"] == "24" and when_hours(legacy) == 24
    with pytest.raises(ValueError):
        row(when="soon", condition="Before Flight")
    with pytest.raises(ValueError):
        row(when="0", condition="After Flight")


def test_same_day_rows_apply_only_on_the_departure_day():
    rows = [row(when="24", condition="Before Flight", amountAdt=500), row(when="0", condition="Before Flight", amountAdt=1000),
            row(when="0", condition="Same Day By 23:59", amountAdt=700)]
    assert _pick_row(rows, 30)["amountAdt"] == 500
    assert _pick_row(rows, 5)["amountAdt"] == 1000
    assert _pick_row(rows, 5, same_day=True)["amountAdt"] == 700
    assert _pick_row(rows, -3, same_day=True)["amountAdt"] == 700  # after departure, still the same day


def test_waiver_include_toggle():
    d1, d2 = date(2026, 11, 1), date(2026, 11, 15)
    assert _within(d1, d1, d2, True) and not _within(d1, d1, d2, False) and _within(date(2026, 11, 2), d1, d2, False)


def test_waiver_flight_period(af):  # noqa: F811
    # the refund waiver only for flights in December: the November flight still pays
    post(af, "/penalty-waivers", {"fareBasis": "KOW", "origin": "DAC", "destination": "CGP", "paxType": "ADT", "flightFrom": "2026-12-01", "flightTo": "2026-12-31",
                                  "waiveModification": False, "waiveRefund": True})
    assert refund(af, orig_quote(af), ACTION_48H)["penalty"]["amount"] == 1000
    w = ok(af.get("/api/v1/penalty-waivers"))["items"][0]
    ok(af.put(f"/api/v1/penalty-waivers/{w['id']}", json={**w, "flightFrom": "2026-11-01"}))
    assert refund(af, orig_quote(af), ACTION_48H)["penalty"]["amount"] == 0


def test_waiver_bulk_add(client):
    base_setup(client)
    fare_class(client, "KOW", "K")
    fare_class(client, "BOW", "B")
    body = {"fareBases": ["KOW", "BOW"], "legs": [{"origin": "DAC", "destination": "CGP"}], "paxTypes": ["ADT", "CHD"], "waiveModification": True, "waiveRefund": False,
            "travelInclusive": False, "bookingPeriodFrom": "2026-01-01"}
    r = ok(client.post("/api/v1/penalty-waivers/bulk", json=body), 201)
    assert (r["created"], r["skipped"]) == (4, 0)
    assert ok(client.post("/api/v1/penalty-waivers/bulk", json=body), 201)["created"] == 0
    w = ok(client.get(f"/api/v1/penalty-waivers/{r['ids'][0]}"))
    assert w["travelInclusive"] is False and w["bookingPeriodFrom"] == "2026-01-01"
    e = client.post("/api/v1/penalty-waivers/bulk", json={**body, "waiveModification": False})
    assert e.status_code == 400


def test_penalty_overlap_warning_and_void_condition_check(client):
    base_setup(client)
    fare_class(client, "KOW", "K")
    p = {"origin": "DAC", "destination": "CGP", "fareClasses": ["KOW"], "paxTypes": ["ADT"], "effectiveFrom": "2026-01-01",
         "reissue": {"name": "P1", "currency": "BDT", "rows": [{"when": "> 3", "timeUnit": "DAYS", "condition": "Before Flight", "amountAdt": 1000}]},
         "void": {"currency": "BDT", "rows": [{"when": "", "condition": "> 24 Hours Before Departure", "amountAdt": 0}]}}
    first = post(client, "/penalties", p)
    assert not [w for w in first["warnings"] if w.startswith("Conflict")]
    second = post(client, "/penalties", p)
    assert any(w.startswith(f"Conflict: penalty #{first['id']}") for w in second["warnings"])
    bad = {**p, "refund": {"currency": "BDT", "rows": [{"condition": "No Show", "amountAdt": 1}]}}
    assert "refund.rows.0.condition" in client.post("/api/v1/penalties", json=bad).json()["errors"]


def test_currency_restriction_bulk(client):
    base_setup(client)
    out = ok(client.put("/api/v1/currency-restrictions/bulk", json={"pairs": [{"source": "USD", "destination": "BDT", "restricted": True},
                                                                              {"source": "BDT", "destination": "USD", "restricted": False}]}))
    assert [x["restricted"] for x in out] == [True, False]
    e = client.put("/api/v1/currency-restrictions/bulk", json={"pairs": [{"source": "USD", "destination": "BDT", "restricted": True},
                                                                         {"source": "BDT", "destination": "USD", "restricted": True}]})
    assert e.status_code == 400


def test_exchange_rate_history_entries(client):
    base_setup(client)
    usd = ok(client.get("/api/v1/exchange-rates?search=USD"))["items"][0]
    body = {k: usd[k] for k in ("code", "name", "rate", "decimals", "roundingMode")}
    ok(client.put(f"/api/v1/exchange-rates/{usd['id']}", json={**body, "status": "INACTIVE"}))
    s = post(client, "/exchange-rates/USD/schedule", {"newRate": 125, "effectiveAt": "2027-12-01T00:00:00Z"})
    assert client.delete(f"/api/v1/exchange-rates/USD/schedule/{s['id']}").status_code == 204
    h = ok(client.get("/api/v1/exchange-rates/USD/history"))
    kinds = [(x["changeType"], x["status"]) for x in h]
    assert ("STATUS_CHANGE", "APPLIED") in kinds and ("SCHEDULED_UPDATE", "CANCELLED") in kinds and ("SCHEDULE_CANCELLED", "CANCELLED") in kinds
    stats = {x["code"]: x for x in ok(client.get("/api/v1/exchange-rates/stats"))}
    assert stats["USD"]["historyCount"] == len(h) and stats["USD"]["scheduledCount"] == 0
