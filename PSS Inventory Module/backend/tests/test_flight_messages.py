"""Message exchange of a flight: queues, imports, outbox, OAG files, and the stable demo generator."""

import pytest

from app.resources import flight_messages as fm
from app.seed import flight_messages as gen

CODE = "BS101-2026-09-24"
DAY0 = 1_790_208_000_000  # 2026-09-24 00:00 UTC


def ctx(flight: str = "BS101", dep: str = "DAC", arr: str = "CGP") -> gen.FlightCtx:
    return gen.FlightCtx(flight=flight, dep=dep, arr=arr, dep_time="08:00", arr_time="09:05", aircraft="Boeing 737-800", capacity=170, day_ms=DAY0)


@pytest.fixture(autouse=True)
def flight(monkeypatch):
    monkeypatch.setattr(fm, "flight_ctx", lambda db, code, now: (ctx(), [ctx("BS141", "DAC", "CXB"), ctx("BS211", "DAC", "ZYL")]))


def url(path: str) -> str:
    return f"/api/v1/dated-flights/{CODE}/messages/{path}"


# ---------- the generator ----------


def test_generator_is_stable_and_follows_the_ssim_rules():
    now = DAY0 + 20 * gen.DAY
    a = gen.queue_messages("ssm", ctx(), [ctx("BS141")], now, CODE)
    assert a == gen.queue_messages("ssm", ctx(), [ctx("BS141")], now, CODE)
    assert len(a) == 96 and [m["created"] for m in a] == sorted(m["created"] for m in a)
    assert {m["type"] for m in a} <= {"SSM", "ASM"}
    # SSM carries a period + days of operation; ASM one date; SKD only in SSM, RIN only in ASM
    assert all(m["scope"].startswith("Period") for m in a if m["type"] == "SSM")
    assert all(m["scope"].startswith("Date") and m["ps"] == m["pe"] for m in a if m["type"] == "ASM")
    assert not any(m["action"] == "SKD" for m in a if m["type"] == "ASM") and not any(m["action"] == "RIN" for m in a if m["type"] == "SSM")
    assert all((m["sent"] is not None) == (m["status"] == "Sent") for m in a)
    avs = gen.queue_messages("avs", ctx(), [], now, CODE)
    assert {m["type"] for m in avs} <= {"AVS", "AVS RECAP"}


def test_import_and_outbox_generators():
    now = DAY0
    imp = gen.import_messages("avs", ctx(), [], now, CODE)
    assert len(imp) == 80 and {m["status"] for m in imp} <= {"Imported", "Pending", "Invalid Message", "Invalid Address"}
    assert {m["type"] for m in gen.import_messages("ssim", ctx(), [], now, CODE)} <= {"SSM", "ASM"}
    out = gen.outbox_messages(ctx(), now, CODE)
    assert len(out) == 3 and all(m["type"] in gen.OUTBOX_TYPES for m in out)


# ---------- queue ----------


def test_queue_is_seeded_once_and_resend_marks_sent(client):
    r = client.get(url("queue"), params={"queue": "ssm"})
    assert r.status_code == 200
    msgs = r.json()
    assert len(msgs) == 96 and msgs[0]["id"] >= gen.QUEUE_BASE and "partnerName" in msgs[0] and "gdsMessageId" in msgs[0]
    assert client.get(url("queue"), params={"queue": "ssm"}).json() == msgs  # stable
    assert len(client.get(url("queue"), params={"queue": "avs"}).json()) == 96
    bad = next(m for m in msgs if m["status"] == "Invalid Message")
    ns = next(m for m in msgs if m["status"] in ("Not Sent", "Invalid Address"))
    res = client.post(url("queue/resend"), json={"queue": "ssm", "ids": [bad["id"], ns["id"]]}).json()
    assert res["resent"] == 1 and res["messages"][0]["id"] == ns["id"]
    after = {m["id"]: m for m in client.get(url("queue"), params={"queue": "ssm"}).json()}
    assert after[ns["id"]]["status"] == "Sent" and after[ns["id"]]["priority"] == "None" and after[ns["id"]]["sentAt"] and after[ns["id"]]["error"] == ""
    assert after[bad["id"]]["status"] == "Invalid Message"


def test_queue_rejects_unknown_queue(client):
    assert client.get(url("queue"), params={"queue": "xyz"}).status_code == 400


# ---------- imports ----------


def test_imports(client):
    avs = client.get(url("imports"), params={"kind": "avs"}).json()
    ssim = client.get(url("imports"), params={"kind": "ssim"}).json()
    assert len(avs) == 80 and len(ssim) == 80
    assert {m["type"] for m in avs} <= {"AVS", "AVS RECAP"} and {m["type"] for m in ssim} <= {"SSM", "ASM"}
    assert avs[0]["receivedAt"] and avs[0]["text"]


# ---------- outbox ----------


def test_outbox_add_modify_delete_validation(client):
    start = client.get(url("outbox")).json()
    assert len(start) == 3
    r = client.post(url("outbox"), json={"type": "", "hdr": "", "content": ""})
    assert r.status_code == 400 and set(r.json()["errors"]) == {"type", "hdr", "content"}
    assert client.post(url("outbox"), json={"type": "ZZZ", "hdr": "H", "content": "C"}).status_code == 400
    added = client.post(url("outbox"), json={"type": "SSM", "hdr": "SWIRM1G\n.DACSCBS 051200", "content": "RPL\nBS101  \n"})
    assert added.status_code == 201
    m = added.json()
    assert m["status"] == "Not Sent" and m["priority"] == "Low" and m["sendAt"] is None and m["content"] == "RPL\nBS101" and m["id"] > max(x["id"] for x in start)
    assert len(client.get(url("outbox")).json()) == 4
    # scheduled for later
    later = client.put(url(f"outbox/{m['id']}"), json={"type": "ASM", "hdr": "H2", "content": "C2", "sendAt": "2030-01-01T10:00:00Z"}).json()
    assert later["type"] == "ASM" and later["error"].startswith("Scheduled") and later["sendAt"].startswith("2030-01-01T10:00:00")
    assert client.put(url("outbox/1"), json={"type": "ASM", "hdr": "H", "content": "C"}).status_code == 404
    assert client.delete(url(f"outbox/{m['id']}")).status_code == 204
    assert len(client.get(url("outbox")).json()) == 3
    # emptying the outbox does not bring the demo messages back
    for x in client.get(url("outbox")).json():
        client.delete(url(f"outbox/{x['id']}"))
    assert client.get(url("outbox")).json() == []


def test_mark_outbox_as_sent(client):
    client.post(url("outbox"), json={"type": "TRL", "hdr": "H", "content": "C"})
    waiting = [m for m in client.get(url("outbox")).json() if m["status"] == "Not Sent"]
    assert waiting
    res = client.post(url("outbox/mark-sent"), json={"test": False}).json()
    assert res == {"marked": len(waiting), "test": False}
    assert not [m for m in client.get(url("outbox")).json() if m["status"] == "Not Sent"]
    assert client.post(url("outbox/mark-sent"), json={}).json() == {"marked": 0, "test": True}


def test_modified_sent_message_stays_sent(client):
    sent = next((m for m in client.get(url("outbox")).json() if m["status"] == "Sent"), None)
    if sent is None:
        pytest.skip("no sent message in this flight's sample outbox")
    out = client.put(url(f"outbox/{sent['id']}"), json={"type": sent["type"], "hdr": "X", "content": "Y"}).json()
    assert out["status"] == "Sent"


# ---------- OAG files ----------


def test_oag_files(client):
    files = client.get("/api/v1/oag-files").json()
    assert [f["name"] for f in files] == ["PublishOAG.[2021Apr23].[2021Oct23].xls"] and files[0]["size"] == 156672
    assert client.get("/api/v1/oag-files").json() == files  # seeded once
    assert client.post("/api/v1/oag-files", json={"from": "", "to": "2026-10-01"}).status_code == 400
    assert client.post("/api/v1/oag-files", json={"from": "2026-10-02", "to": "2026-10-01"}).status_code == 400
    made = client.post("/api/v1/oag-files", json={"from": "2026-11-18", "to": "2027-05-18", "programs": True, "size": 1234})
    assert made.status_code == 201
    f = made.json()
    assert f["name"] == "PublishOAG.[2026Nov18].[2027May18].xls" and f["from"] == "2026-11-18" and f["programs"] is True and f["classes"] is False and f["size"] == 1234
    # only two files at a time: nothing left to publish
    assert client.post("/api/v1/oag-files", json={"from": "2026-11-18", "to": "2027-05-18"}).status_code == 409
    assert client.post("/api/v1/oag-files/delete", json={"ids": [f["id"], files[0]["id"]]}).json() == {"deleted": 2}
    assert client.get("/api/v1/oag-files").json() == []
