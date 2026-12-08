"""Rule categories in the CreateRules.html (v3) shape, and the older stored shapes the engine still reads."""

from app.resources.rule_categories import engine_view, validate_categories
from tests.conftest import ok, rule


def test_old_shapes_upgrade_and_engine_view():
    old = {"stopover": {"maxStopovers": 1, "firstStopoverCharge": 75, "additionalStopoverCharge": 20, "stopoverCurrency": "USD"},
           "min_max_stay": {"rows": [{"minStayDays": 3, "maxStayDays": 180}]},
           "sales_restriction": {"periods": [{"startDate": "2026-01-01", "endDate": "2026-12-31"}], "bookingHours": {"start": "08:00", "end": "20:00"}},
           "interline": {"interlineAllowed": "no", "partnerAirlines": ["AA"]}}
    norm, errors = validate_categories(old)
    assert not errors, errors
    assert norm["stopover"]["charges"] == [{"amount": 75, "currency": "USD", "type": "Per Stopover"}, {"amount": 20, "currency": "USD", "type": "Per Stopover"}]
    assert norm["min_max_stay"]["minStay"][0]["duration"] == 3 and norm["min_max_stay"]["maxStay"][0]["duration"] == 180
    assert norm["sales_restriction"]["periods"][0]["bookingStartTime"] == "08:00" and norm["interline"]["interlineStatus"] == "not_permitted"
    for cats in (old, norm):  # stored old JSON and migrated JSON read the same
        v = engine_view(cats)
        assert v["stopover"]["charges"][0]["amount"] == 75 and v["min_max_stay"]["maxRows"][0]["days"] == 180
        assert v["interline"]["interlineAllowed"] == "no"


def test_design_shapes():
    cats = {"min_max_stay": {"minStay": [{"duration": 6, "unit": "Days"}], "maxStay": [{"duration": 12, "unit": "Months"}]},
            "stopover": {"permitted": False, "maxStopovers": 2},
            "time_limit_management": {"rules": [{"from": 1000, "fromUnit": "Days", "to": 30, "toUnit": "Days", "afterBooking": "24 Hours", "beforeFlight": "48 Hours"},
                                                {"from": 3, "fromUnit": "Days", "to": 0, "toUnit": "Days", "afterBooking": "1 Hour", "beforeFlight": "3 Hours"}]}}
    norm, errors = validate_categories(cats)
    assert not errors, errors
    v = engine_view(norm)
    assert v["min_max_stay"]["maxRows"][0]["days"] == 365 and v["stopover"]["maxStopovers"] == 0
    assert v["time_limit_management"]["bands"]["frontOffice"][1] == {"fromMinutes": 4320, "toMinutes": 0, "afterBookingMinutes": 60, "beforeFlightMinutes": 180, "status": "active"}
    _, errors = validate_categories({"time_limit_management": {"rules": [{"from": 1, "to": 2, "afterBooking": "soon"}]}})
    assert any(k.startswith("categories.time_limit_management.rules.0") for k in errors)


def test_rule_api_configured_and_delete(client):
    r = rule(client, "R_V3", {"ticket_endorsement": {"nonRefundable": True}})
    assert r["configured"] is True and r["status"] == "ACTIVE"
    assert client.post("/api/v1/rules", json={"code": "X", "categories": {}}).status_code == 400  # 2-20 characters
    assert client.delete(f"/api/v1/rules/{r['id']}").status_code == 204
    assert ok(client.get("/api/v1/rules?search=R_V3"))["total"] == 0
