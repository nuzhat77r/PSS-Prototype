"""Connection times per schedule, per-date checks and re-checking stored connections (fixture `master`).

BS901 DAC-CGP 07:00-07:50 Mon/Wed/Fri 2026-10-05..18 (6 dates); CGP's DCS configuration allows domestic
connections of 30–1440 minutes. See tests/test_network.py.
"""

from tests.test_master_data import API
from tests.test_network import CONNECTION, ONWARD, connect
from tests.test_schedules_flights import SCHEDULE, create

NO_OVERRIDES = {"domDom": None, "intlDom": None, "domIntl": None, "intlIntl": None}
CF = f"{API}/connecting-flights"


def preview(client, **changes) -> dict:
    return client.post(f"{CF}/preview", json=CONNECTION | changes).json()


def retime(client, schedule: dict, **changes) -> None:
    r = client.put(f"{API}/flight-schedules/{schedule['id']}", json=SCHEDULE | {"flightNumber": schedule["flightNumber"], "aircraftRegistration": schedule["aircraftRegistration"], "legs": schedule["legs"]} | changes)
    assert r.status_code == 200, r.json()


# ---------- 1. the departing schedule's connection-time override ----------


def test_departing_schedule_override_sets_the_minimum(master):
    create(master)
    # 70 min at CGP, but BS902's schedule asks for at least 90 min on domestic → domestic connections.
    create(master, flightNumber="BS902", legs=[ONWARD], connectionTimeOverrides=NO_OVERRIDES | {"domDom": 90})
    assert connect(master).json()["errors"] == {"secondFlightNumber": "Only 70 min at CGP; minimum connection time is 90 min"}
    p = preview(master)
    assert (p["derived"]["minConnectionMinutes"], p["derived"]["maxConnectionMinutes"]) == (90, 1440)
    # A lower override allows a quicker connection than the DCS minimum (30); the maximum stays the DCS one.
    create(master, flightNumber="BS903", legs=[ONWARD | {"departureTime": "08:00", "arrivalTime": "08:40"}], connectionTimeOverrides=NO_OVERRIDES | {"domDom": 5}, aircraftRegistration="S2-AGT")
    r = connect(master, secondFlightNumber="BS903")
    assert r.status_code == 201, r.json()
    assert (r.json()["transitMinutes"], r.json()["minConnectionMinutes"], r.json()["maxConnectionMinutes"]) == (10, 5, 1440)
    # Overrides for other connection kinds don't apply.
    create(master, flightNumber="BS904", legs=[ONWARD | {"departureTime": "08:00", "arrivalTime": "08:40"}], connectionTimeOverrides=NO_OVERRIDES | {"intlIntl": 5}, aircraftRegistration="S2-AGG")
    assert preview(master, secondFlightNumber="BS904")["errors"] == {"secondFlightNumber": "Only 10 min at CGP; minimum connection time is 30 min"}


def test_arriving_schedule_override_is_ignored_and_update_uses_overrides(master):
    create(master, connectionTimeOverrides=NO_OVERRIDES | {"domDom": 120})
    onward = create(master, flightNumber="BS902", legs=[ONWARD])
    c = connect(master).json()
    assert c["minConnectionMinutes"] == 30
    retime(master, onward, connectionTimeOverrides=NO_OVERRIDES | {"domDom": 75})
    r = master.put(f"{CF}/{c['id']}", json=CONNECTION | {"firstSegmentFarePct": 50})
    assert (r.status_code, r.json()["errors"]) == (400, {"secondFlightNumber": "Only 70 min at CGP; minimum connection time is 75 min"})


# ---------- 2. every date is checked against the schedule operating that day ----------


def test_split_schedule_is_checked_on_every_date(master):
    create(master)
    create(master, flightNumber="BS902", legs=[ONWARD], endDate="2026-10-11")
    # From 10-12 BS902 leaves at 07:55: only 5 min after BS901 arrives.
    create(master, flightNumber="BS902", legs=[ONWARD | {"departureTime": "07:55", "arrivalTime": "08:35"}], startDate="2026-10-12", aircraftRegistration="S2-AGT")
    p = preview(master)
    assert p["errors"] == {"secondFlightNumber": "Only 5 min at CGP on 2026-10-12 (3 of 6 dates); minimum connection time is 30 min"}
    assert (p["derived"]["transitMinutes"], p["derived"]["connectionCount"]) == (5, 6)
    assert connect(master).status_code == 400
    # The first week alone is fine.
    r = connect(master, validTo="2026-10-11")
    assert r.status_code == 201 and r.json()["transitMinutes"] == 70


def test_split_schedule_reports_the_shortest_transit(master):
    create(master)
    create(master, flightNumber="BS902", legs=[ONWARD], endDate="2026-10-11")
    create(master, flightNumber="BS902", legs=[ONWARD | {"departureTime": "08:30", "arrivalTime": "09:10"}], startDate="2026-10-12")
    r = connect(master)
    assert r.status_code == 201, r.json()
    assert (r.json()["transitMinutes"], r.json()["connectionCount"]) == (40, 6)


def test_split_arriving_schedule_is_checked_on_every_date(master):
    create(master, endDate="2026-10-11")
    # From 10-12 BS901 arrives at 08:50: 10 min before BS902 leaves.
    create(master, legs=[{**SCHEDULE["legs"][0], "departureTime": "08:00", "arrivalTime": "08:50"}], startDate="2026-10-12")
    create(master, flightNumber="BS902", legs=[ONWARD], aircraftRegistration="S2-AGT")
    assert preview(master)["errors"] == {"secondFlightNumber": "Only 10 min at CGP on 2026-10-12 (3 of 6 dates); minimum connection time is 30 min"}


def test_next_day_schedule_is_used_when_the_same_day_one_left_earlier(master):
    create(master)
    # Mon/Wed/Fri BS906 leaves before BS901 lands; the Tue/Thu/Sat one carries the passengers on.
    create(master, flightNumber="BS906", legs=[ONWARD | {"departureTime": "06:00", "arrivalTime": "06:40"}], startDate="2026-10-05", endDate="2026-10-19", operatingDays=[1, 3, 5], aircraftRegistration="S2-AGT")
    create(master, flightNumber="BS906", legs=[ONWARD | {"departureTime": "07:00", "arrivalTime": "07:40"}], startDate="2026-10-05", endDate="2026-10-19", operatingDays=[2, 4, 6])
    p = preview(master, secondFlightNumber="BS906")
    # 07:50 → 07:00 the next day, on the Tue/Thu/Sat schedule's time (not the Mon/Wed/Fri one's 06:00).
    assert p["errors"] == {} and (p["derived"]["transitMinutes"], p["derived"]["overnight"]) == (23 * 60 + 10, True)


# ---------- 3. stored connections are re-checked on read ----------


def test_reads_flag_connections_broken_by_schedule_changes(master):
    create(master)
    # Another aircraft: the retime below leaves CGP 5 min after BS901's aircraft lands there.
    onward = create(master, flightNumber="BS902", legs=[ONWARD], aircraftRegistration="S2-AGT")
    c = connect(master).json()
    assert c["issues"] == []

    def read() -> tuple[dict, dict]:
        listed = master.get(CF).json()["items"]
        assert len(listed) == 1
        return listed[0], master.get(f"{CF}/{c['id']}").json()

    for item in read():
        assert (item["issues"], item["transitMinutes"]) == ([], 70)

    # Retimed to leave 5 min after BS901 lands: the stored 70 min is stale.
    retime(master, onward, legs=[ONWARD | {"departureTime": "07:55", "arrivalTime": "08:35"}])
    for item in read():
        assert item["issues"] == ["Transit 5 min on 2026-10-05 is below the 30 min minimum (and 5 more dates)"]
        assert (item["transitMinutes"], item["minConnectionMinutes"], item["connectionKind"]) == (5, 30, "domDom")

    # Cut short: no longer operates on the last connection date.
    retime(master, onward, endDate="2026-10-14")
    for item in read():
        assert item["issues"] == ["BS902 no longer operates on 2026-10-16"]
        assert (item["transitMinutes"], item["connectionCount"]) == (70, 6)

    # Deleted: the connection is orphaned.
    assert master.delete(f"{API}/flight-schedules/{onward['id']}").status_code == 204
    for item in read():
        assert item["issues"] == ["BS902 no longer has an active schedule"]
        assert item["transitMinutes"] == 70  # the stored value, nothing to recompute from


def test_read_404_and_override_changes_show_as_issues(master):
    assert master.get(f"{CF}/999").status_code == 404
    create(master)
    onward = create(master, flightNumber="BS902", legs=[ONWARD])
    c = connect(master).json()
    retime(master, onward, connectionTimeOverrides=NO_OVERRIDES | {"domDom": 90})
    item = master.get(f"{CF}/{c['id']}").json()
    assert item["issues"] == ["Transit 70 min on 2026-10-05 is below the 90 min minimum (and 5 more dates)"]
    assert item["minConnectionMinutes"] == 90
