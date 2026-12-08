"""Per-date retimes (Flight List) check block time in UTC, like schedules: a westbound leg can land "before" it leaves."""

from tests.test_master_data import API
from tests.test_schedules_flights import LEG, create


def test_retime_checks_block_time_in_utc(master):
    # DAC (UTC+6) → CCU (UTC+5:30).
    create(master, legs=[LEG | {"destination": "CCU", "departureTime": "07:00", "arrivalTime": "07:10"}], offerTemplateId=None)
    code = "BS901-2026-10-05"
    patch = lambda dep, arr: master.patch(f"{API}/dated-flights/{code}", json={"legTimes": [{"departureTime": dep, "arrivalTime": arr, "arrivalDayOffset": 0}], "remarks": "Slot"})  # noqa: E731
    # 10:00 → 09:50 local is a 20-minute block in UTC: accepted.
    assert patch("10:00", "09:50").status_code == 200
    # 10:00 → 09:20 local lands before it leaves (UTC −10 min): refused.
    r = patch("10:00", "09:20")
    assert (r.status_code, r.json()["errors"]) == (400, {"legTimes.0": "Arrival must be after departure (+1 day for overnight)"})
