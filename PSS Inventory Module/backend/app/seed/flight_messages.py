"""Stable demo messages for a flight's Message exchange screens.

Generated from the flight itself with a seeded random generator (the same algorithm as the prototype), so a flight
always gets the same sample messages. They are written to the database the first time a store of a flight is
opened (see `ensure`), and from then on the rows are the data. `python -m app.seed` clears them with the rest.
"""

from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy import delete, inspect, select
from sqlalchemy.orm import Session

from app.models.flight_messages import FlightImportMessage, FlightMessageSeed, FlightOutboxMessage, FlightQueueMessage, OagFile

MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"]
DAY = 86_400_000
M32 = 0xFFFFFFFF

QUEUE_PARTNERS = [("XD", "Cirium"), ("1E", "TravelSky 1E"), ("CR", "OAG CR"), ("1G", "Galileo 1G"), ("1S", "Sabre 1S")]
IMPORT_PARTNERS = [("1U", "Google (ITA Software)"), ("1G", "Galileo 1G"), ("1S", "Sabre 1S"), ("1E", "TravelSky 1E")]
STAFF = ["Kamal Md. Asif", "Robin Robayet Ahmed", "Tanni Nishat Tasnim", "Rizu Rizuana Hasan", "Al Mamun", "Haque Sabbir", "Kader Ripon", "Lakshmi", "Nizu", "Pranto", "Hasan", "Kabir"]
INV_MSG = ["Syntax error on line 5: unexpected token", "Unknown action code in line 4", "Period start date is after period end date", "Flight designator not found in the partner schedule", "Equipment line does not match aircraft configuration"]
SI = ["98/1", "99/3", "504/S", "505/ET"]
SSM_ACTS = ["NEW", "RPL", "RPL", "TIM", "TIM", "CNL", "EQT", "CON", "FLT", "ADM", "RRT", "SKD"]
ASM_ACTS = ["TIM", "RPL", "CNL", "CNL", "EQT", "NEW", "CON", "FLT", "ADM", "RRT", "RIN"]
DAYSPAT = ["1234567", "1234567", "135", "246", "12345", "67", "17"]
CLASSES = "YBHMRUNVXTOIKQESGL"
OUTBOX_INV = ["Syntax error on line 3: unexpected token", "Unknown message type in header", "Flight not found in the schedule", "Message too long for the partner queue"]
IMPORT_ERR = ["Syntax error on line 3: unexpected token", "Unknown booking class in availability line", "Flight not found in the inventory", "Availability value out of range (0-99)"]
OUTBOX_TYPES = ["AKA", "ASC", "ASM", "AVA", "AVN", "AVR", "AVS", "DVD", "ETE", "ETK", "MAS", "NAC", "NAR", "NCO", "NRL", "PDM", "RAS", "RLR", "RQR", "RVR", "SSM", "TRL"]
STORES = ("ssm", "avs", "avs-import", "ssim-import", "outbox")

IMPORT_BASE, QUEUE_BASE, OUTBOX_BASE = 189_400_000, 189_300_000, 189_500_000


@dataclass(frozen=True)
class FlightCtx:
    """What the generator needs to know about a flight (the owning flight first, then others to mix in)."""

    flight: str  # "BS101"
    dep: str
    arr: str
    dep_time: str  # "HH:MM" local
    arr_time: str
    aircraft: str  # aircraft type / model text
    capacity: int
    day_ms: int  # the flight date at 00:00 UTC, in ms

    @property
    def al(self) -> str:
        return self.flight[:2]

    @property
    def num(self) -> str:
        return self.flight[2:]

    @property
    def d_t(self) -> str:
        return self.dep_time.replace(":", "").zfill(4)

    @property
    def a_t(self) -> str:
        return self.arr_time.replace(":", "").zfill(4)

    @property
    def ac(self) -> str:
        m = self.aircraft.upper()
        return "333" if "A330" in m or "333" in m else "7M8" if "MAX" in m or "7M8" in m else "738" if "737" in m or "73" in m else "AT7" if "ATR" in m or "AT7" in m else "738"


class Rng:
    """Mulberry32 over a string seed (matches the prototype's `seeded`)."""

    def __init__(self, seed: str) -> None:
        a = 0
        for ch in seed:
            a = (a * 31 + ord(ch)) & M32
        self.a = a

    def __call__(self) -> float:
        self.a = (self.a + 0x6D2B79F5) & M32
        a = self.a
        t = ((a ^ (a >> 15)) * (1 | a)) & M32
        t = (((t + (((t ^ (t >> 7)) * (61 | t)) & M32)) & M32) ^ t) & M32
        return ((t ^ (t >> 14)) & M32) / 4294967296

    def ri(self, n: int) -> int:
        return int(self() * n)

    def pick(self, a):
        return a[self.ri(len(a))]


def pad(n: int, w: int = 2) -> str:
    return str(n).zfill(w)


def _dt(ms: int) -> datetime:
    return datetime.fromtimestamp(ms / 1000, UTC)


def ddmmm(ms: int) -> str:
    d = _dt(ms)
    return pad(d.day) + MON[d.month - 1]


def ddmmmyy(ms: int) -> str:
    return ddmmm(ms) + str(_dt(ms).year)[-2:]


def add_min(h: str, m: int) -> str:
    v = ((int(h[:2]) * 60 + int(h[2:]) + m) % 1440 + 1440) % 1440
    return pad(v // 60) + pad(v % 60)


def utc(ms: int | None) -> datetime | None:
    return None if ms is None else _dt(ms)


def _alnum(r: Rng, n: int, tail_digit_at: int) -> str:
    c, d = "ABCDEFGHJKLMNPQRSTUVWXYZ", "23456789"
    s = ""
    for i in range(n):
        s += (d if i == tail_digit_at else c)[r.ri(len(d) if i == tail_digit_at else len(c))]
    return s


def queue_alnum(r: Rng, n: int) -> str:
    return _alnum(r, n, n - 2) + r.pick(list("ABCDEFGHJKLMNPQRSTUVWXYZ"))


# ---------- queues (SSM/ASM and AVS) ----------


def queue_messages(queue: str, mine: FlightCtx, others: list[FlightCtx], now_ms: int, day_ref: str) -> list[dict]:
    is_avs = queue == "avs"
    r = Rng(("avsq" if is_avs else "ssmq") + mine.flight + day_ref)
    ri, pick = r.ri, r.pick
    raw: list[dict] = []
    for _ in range(96):
        own = r() < 0.8 or not others
        f = mine if own else pick(others)
        typ = ("AVS" if r() < 0.7 else "AVS RECAP") if is_avs else ("SSM" if r() < 0.82 else "ASM")
        action = typ if is_avs else pick(SSM_ACTS) if typ == "SSM" else pick(ASM_ACTS)
        days = ""
        if is_avs:
            ps = pe = f.day_ms if own else f.day_ms + (ri(8) - 2) * DAY
            created = now_ms - int(r() * 150 * DAY)
        elif typ == "SSM":
            ps = f.day_ms - ri(60) * DAY
            pe = f.day_ms + (20 + ri(100)) * DAY
            if not own:
                ps = f.day_ms - (10 + ri(40)) * DAY + ri(60) * DAY
                pe = ps + (30 + ri(100)) * DAY
            days = pick(DAYSPAT)
            created = min(now_ms - 60000, ps - (20 + ri(100)) * DAY + ri(86400) * 1000)
        else:
            ps = pe = f.day_ms + (0 if own and r() < 0.6 else ri(10) - 3) * DAY
            created = min(now_ms - 60000, ps - ri(10) * DAY - ri(86400) * 1000)
        cd = _dt(created)
        d_t = add_min(f.d_t, pick([0, 0, -5, 10, 15, -10]))
        a_t = add_min(f.a_t, pick([0, 0, -5, 10, 15, -10]))
        ref = pad(cd.day) + MON[cd.month - 1] + pad(cd.hour) + pad(cd.minute) + str(ri(10)) + "E001/000001-" + f.al + f.num.zfill(4) + "/" + ddmmm(ps)
        per = ddmmmyy(ps) + " " + ddmmmyy(pe) + " " + days
        fdate = f.flight + "/" + ddmmmyy(ps)
        legs = f.dep + d_t + " " + f.arr + a_t
        eq = "J " + f.ac + " " + CLASSES
        od = f.dep + f.arr
        scope = ""
        if is_avs:
            n = 12 if typ == "AVS RECAP" else 5 + ri(5)
            lines = [ref, f.flight + "/" + ddmmm(ps) + " " + od, " ".join(k + str(0 if r() < 0.2 else 1 + ri(9)) for k in CLASSES[:n])]
        else:
            head = [f.flight, per] if typ == "SSM" else [fdate]
            alt = pick(["CCU", "CGP", "CXB", "DAC", "ZYL"])
            det: list[str] = []
            if action in ("NEW", "RPL"):
                det = [eq, legs] + ([od + " " + s for s in SI] if typ == "SSM" else [])
            elif action == "TIM":
                det = [legs]
            elif action == "EQT":
                det = [eq]
            elif action == "CON":
                det = ["J " + f.ac + " Y" + str(mine.capacity if own else 150)]
            elif action == "FLT":
                det = [f.al + str(int(f.num) + 100)]
            elif action == "ADM":
                det = ["SI " + pick(["OPERATIONAL NOTICE", "SCHEDULE CONFIRMED", "CREW CHANGE ADVISED"])]
            elif action == "RRT":
                det = [f.dep + d_t + " " + ("DAC" if alt == f.arr else alt) + a_t]
            elif action == "SKD":
                head.append(ddmmmyy(ps + 7 * DAY) + " " + ddmmmyy(pe + 7 * DAY) + " " + days)
            lines = ["LT", ref, action] + head + det
            scope = f"Period {ddmmmyy(ps)} – {ddmmmyy(pe)} · {days}" if typ == "SSM" else f"Date {ddmmmyy(ps)}"
        hdr = queue_alnum(r, 6)
        orig = "." + f.dep + "SCBS " + pad(cd.day) + pad(cd.hour) + pad(cd.minute)
        pr = pick(QUEUE_PARTNERS)
        created_by = "System" if r() < 0.68 else pick(STAFF)
        roll = r()
        recent = created > now_ms - 3 * DAY
        status = "Not Sent" if recent and r() < 0.4 else "Sent" if roll < 0.78 else "Not Sent" if roll < 0.86 else "Invalid Address" if roll < 0.93 else "Invalid Message"
        sent = created + (8 + ri(80)) * 1000 if status == "Sent" else None
        transport = "Tcp" if r() < 0.55 else "MQ"
        error = "" if status == "Sent" else "Queued - waiting for the next transmission window" if status == "Not Sent" else f"Address {hdr} rejected by the partner gateway (550 mailbox unknown)" if status == "Invalid Address" else pick(INV_MSG)
        raw.append({
            "type": typ, "action": action, "scope": scope, "hdr": hdr, "orig": orig, "lines": lines, "airline": f.al, "number": f.num, "flight": f.flight,
            "ps": ps, "pe": pe, "partner": pr[0], "partner_name": pr[1], "transport": transport, "status": status, "error": error,
            "created_by": created_by, "created": created, "sent": sent, "mod_by": "System" if status == "Sent" else created_by, "mod_at": sent or created, "assoc": 7_000_000 + ri(2_999_999),
        })
    raw.sort(key=lambda m: m["created"])
    for i, m in enumerate(raw):
        m["msg_no"] = QUEUE_BASE + i * 3300 + (i * 7919) % 3000
        m["prio"] = "None" if m["status"] == "Sent" else "High" if m["status"] == "Invalid Address" else "Medium" if m["status"] == "Invalid Message" else "Low"
    return raw


# ---------- imports (AVS / SSIM received from partners) ----------


def import_messages(kind: str, mine: FlightCtx, others: list[FlightCtx], now_ms: int, day_ref: str) -> list[dict]:
    is_ssim = kind == "ssim"
    r = Rng(("ssimimp" if is_ssim else "avsimp") + mine.flight + day_ref)
    ri, pick = r.ri, r.pick
    raw: list[dict] = []
    for _ in range(80):
        own = r() < 0.8 or not others
        f = mine if own else pick(others)
        created = now_ms - int(r() * 150 * DAY)
        cd = _dt(created)
        fday = mine.day_ms if own else f.day_ms + (ri(8) - 2) * DAY
        typ = ("SSM" if r() < 0.82 else "ASM") if is_ssim else "AVS" if r() < 0.7 else "AVS RECAP"
        pr = pick(IMPORT_PARTNERS)
        roll = r()
        recent = created > now_ms - 2 * DAY
        status = "Pending" if recent and r() < 0.3 else "Imported" if roll < 0.76 else "Pending" if roll < 0.84 else "Invalid Message" if roll < 0.92 else "Invalid Address"
        n = 12 if typ == "AVS RECAP" else 5 + ri(5)
        cls = " ".join(k + str(0 if typ == "AVS" and r() < 0.25 else 1 + ri(9)) for k in CLASSES[:n])
        d = _dt(fday)
        act = pick(ASM_ACTS if typ == "ASM" else SSM_ACTS)
        dp = pick(DAYSPAT)
        hh = pad(6 + ri(14)) + pad(5 * ri(12))
        end_ms = fday + 60 * DAY
        end = _dt(end_ms)
        ref = pad(cd.day) + MON[cd.month - 1] + pad(cd.hour) + pad(cd.minute) + str(ri(10)) + "E001/000001-" + f.al + f.num.zfill(4) + "/" + pad(d.day) + MON[d.month - 1]
        per = pad(d.day) + MON[d.month - 1] + str(d.year)[-2:] + " " + pad(end.day) + MON[end.month - 1] + str(end.year)[-2:] + " " + dp
        legs = f.dep + hh + " " + f.arr + pad((int(hh[:2]) + 1) % 24) + hh[2:]
        first = queue_free_alnum(r, 6) + str(ri(8) + 2) + queue_free_alnum(r, 1)
        second = "." + pr[0] + "XXXXX " + pad(cd.day) + pad(cd.hour) + pad(cd.minute)
        if is_ssim:
            if typ == "SSM":
                head = [f.flight, per]
            else:
                head = [f.flight + "/" + pad(d.day) + MON[d.month - 1] + str(d.year)[-2:]]
            if act in ("NEW", "RPL", "TIM", "RRT"):
                det = [legs]
            elif act in ("EQT", "CON"):
                det = ["J 73H " + CLASSES]
            elif act == "FLT":
                det = [f.al + str(int(f.num) + 100)]
            elif act == "ADM":
                det = ["SI OPERATIONAL NOTICE"]
            elif act == "SKD":
                e2 = _dt(fday + 120 * DAY)
                det = [pad(end.day) + MON[end.month - 1] + str(end.year)[-2:] + " " + pad(e2.day) + MON[e2.month - 1] + str(e2.year)[-2:] + " " + dp]
            else:
                det = []
            lines = [first, second, typ, "LT", ref, act] + head + det
        else:
            lines = [first, second, "AVS", f.al + f.num.zfill(4) + "/" + pad(d.day) + MON[d.month - 1] + " " + f.dep + f.arr, cls]
        created_by = "System" if r() < 0.6 else pick(STAFF)
        recv = created + (3 + ri(40)) * 1000
        error = "" if status == "Imported" else "Waiting to be imported" if status == "Pending" else f"Sender {pr[0]} is not an authorised partner address" if status == "Invalid Address" else pick(IMPORT_ERR)
        raw.append({
            "type": typ, "partner": pr[0], "partner_name": pr[1], "airline": f.al, "number": f.num, "flight": f.flight, "fday": fday, "hdr": lines[0], "text": "\n".join(lines),
            "status": status, "error": error, "prio": "None" if status == "Imported" else "High" if status == "Invalid Address" else "Medium" if status == "Invalid Message" else "Low",
            "created_by": created_by, "created": created, "recv": recv, "mod_by": "System" if status == "Imported" else created_by, "mod_at": recv,
        })
    raw.sort(key=lambda m: m["created"])
    for i, m in enumerate(raw):
        m["msg_no"] = IMPORT_BASE + i * 2700 + (i * 6151) % 2500
    return raw


def queue_free_alnum(r: Rng, n: int) -> str:
    c = "ABCDEFGHJKLMNPQRSTUVWXYZ"
    return "".join(c[r.ri(len(c))] for _ in range(n))


# ---------- outbox ----------


def _outbox_body(r: Rng, typ: str, f: FlightCtx, ps: int) -> str:
    ri, pick = r.ri, r.pick
    legs = f.dep + f.d_t + " " + f.arr + f.a_t
    od = f.dep + f.arr
    fd = f.flight + "/" + ddmmm(ps)
    if typ == "SSM":
        return "SSM\nLT\n" + ddmmm(ps) + "1200" + str(ri(10)) + "E001/000001-" + f.al + f.num.zfill(4) + "/" + ddmmm(ps) + "\nRPL\n" + f.flight + "\n" + ddmmmyy(ps) + " " + ddmmmyy(ps + 60 * DAY) + " 1234567\n" + legs
    if typ == "ASM":
        a = pick(["TIM", "CNL", "RIN", "EQT", "RPL"])
        extra = "\n" + legs if a in ("TIM", "RPL") else "\nJ 73H " + CLASSES if a == "EQT" else ""
        return "ASM\nLT\n" + ddmmm(ps) + "1200" + str(ri(10)) + "E001\n" + a + "\n" + f.flight + "/" + ddmmmyy(ps) + extra
    if typ == "AVS":
        return ddmmm(ps) + "1200" + str(ri(10)) + "E001\n" + fd + " " + od + "\n" + " ".join(k + str(1 + ri(9)) for k in CLASSES[:8])
    return typ + "\n" + fd + " " + od + "\n" + pick(["Please acknowledge receipt", "Manual update requested by Revenue Management", "Re-send after schedule change", "Operational notice"])


def outbox_messages(mine: FlightCtx, now_ms: int, day_ref: str) -> list[dict]:
    r = Rng("wmsg" + mine.flight + day_ref)
    ri, pick = r.ri, r.pick
    raw: list[dict] = []
    for _ in range(3):
        created = now_ms - int(r() * 120 * DAY)
        typ = pick(["SSM", "ASM", "AVS"]) if r() < 0.6 else pick(OUTBOX_TYPES)
        ps = mine.day_ms
        roll = r()
        recent = created > now_ms - 2 * DAY
        pr = pick(QUEUE_PARTNERS)
        created_by = "System" if r() < 0.3 else pick(STAFF)
        status = "Not Sent" if recent and r() < 0.4 else "Sent" if roll < 0.78 else "Not Sent" if roll < 0.87 else "Invalid Address" if roll < 0.94 else "Invalid Message"
        if status == "Sent":
            send_at = created + (8 + ri(80)) * 1000
        elif status == "Not Sent" and r() < 0.5:
            send_at = now_ms + (1 + ri(48)) * 3_600_000
        else:
            send_at = None
        hdr = _outbox_hdr(r)
        content = _outbox_body(r, typ, mine, ps)
        error = (
            "" if status == "Sent"
            else ("Scheduled - will be sent at the chosen time" if send_at else "Queued - waiting for the next transmission window") if status == "Not Sent"
            else f"Address {hdr} rejected by the partner gateway" if status == "Invalid Address" else pick(OUTBOX_INV)
        )
        raw.append({
            "type": typ, "hdr": hdr, "content": content, "fday": ps, "partner": pr[0], "partner_name": pr[1], "status": status, "error": error,
            "prio": "None" if status == "Sent" else "High" if status == "Invalid Address" else "Medium" if status == "Invalid Message" else "Low",
            "created_by": created_by, "created": created, "send_at": send_at, "mod_by": "System" if status == "Sent" else created_by,
            "mod_at": send_at if send_at and status == "Sent" else created, "assoc": 7_000_000 + ri(2_999_999),
        })
    raw.sort(key=lambda m: m["created"])
    for i, m in enumerate(raw):
        m["msg_no"] = OUTBOX_BASE + i * 2900 + (i * 5113) % 2700
    return raw


def _outbox_hdr(r: Rng) -> str:
    c, d = "ABCDEFGHJKLMNPQRSTUVWXYZ", "23456789"
    return "".join(c[r.ri(len(c))] for _ in range(5)) + d[r.ri(len(d))] + c[r.ri(len(c))]


# ---------- persistence ----------


def ensure(db: Session, flight_code: str, store: str, mine: FlightCtx, others: list[FlightCtx], now: datetime) -> None:
    """Fills one message store of a flight with its stable demo messages, once."""
    if store not in STORES:
        raise ValueError(store)
    if db.scalar(select(FlightMessageSeed.id).where(FlightMessageSeed.flight_code == flight_code, FlightMessageSeed.store == store)):
        return
    now_ms = int(now.timestamp() * 1000)
    day_ref = flight_code
    if store in ("ssm", "avs"):
        for m in queue_messages(store, mine, others, now_ms, day_ref):
            db.add(FlightQueueMessage(
                flight_code=flight_code, queue=store, msg_no=m["msg_no"], type=m["type"], action=m["action"], scope=m["scope"], hdr=m["hdr"], orig=m["orig"], lines=m["lines"],
                airline=m["airline"], number=m["number"], flight=m["flight"], period_start=utc(m["ps"]), period_end=utc(m["pe"]), partner=m["partner"], partner_name=m["partner_name"],
                transport=m["transport"], status=m["status"], error=m["error"], priority=m["prio"], created_by=m["created_by"], created_at=utc(m["created"]), sent_at=utc(m["sent"]),
                modified_by=m["mod_by"], modified_at=utc(m["mod_at"]), gds_message_id=m["assoc"],
            ))
    elif store in ("avs-import", "ssim-import"):
        for m in import_messages(store.split("-")[0], mine, others, now_ms, day_ref):
            db.add(FlightImportMessage(
                flight_code=flight_code, kind=store.split("-")[0], msg_no=m["msg_no"], type=m["type"], partner=m["partner"], partner_name=m["partner_name"], airline=m["airline"], number=m["number"],
                flight=m["flight"], flight_day=utc(m["fday"]), hdr=m["hdr"], text=m["text"], status=m["status"], error=m["error"], priority=m["prio"], created_by=m["created_by"],
                created_at=utc(m["created"]), received_at=utc(m["recv"]), modified_by=m["mod_by"], modified_at=utc(m["mod_at"]),
            ))
    else:
        for m in outbox_messages(mine, now_ms, day_ref):
            db.add(FlightOutboxMessage(
                flight_code=flight_code, msg_no=m["msg_no"], type=m["type"], hdr=m["hdr"], content=m["content"], airline=mine.al, number=mine.num, flight=mine.flight, flight_day=utc(m["fday"]),
                partner=m["partner"], partner_name=m["partner_name"], status=m["status"], error=m["error"], priority=m["prio"], created_by=m["created_by"], created_at=utc(m["created"]),
                send_at=utc(m["send_at"]), modified_by=m["mod_by"], modified_at=utc(m["mod_at"]), gds_message_id=m["assoc"],
            ))
    db.add(FlightMessageSeed(flight_code=flight_code, store=store))
    db.flush()


#: The first OAG file the page shows (as in the prototype); created with the first request.
FIRST_OAG = {"name": "PublishOAG.[2021Apr23].[2021Oct23].xls", "created": datetime(2021, 4, 23, 9, 28, 55, tzinfo=UTC), "size": 156672, "from_date": "2021-04-23", "to_date": "2021-10-23"}
OAG_SEED_STORE = "oag"


def ensure_oag(db: Session) -> None:
    if db.scalar(select(FlightMessageSeed.id).where(FlightMessageSeed.flight_code == "*", FlightMessageSeed.store == OAG_SEED_STORE)):
        return
    db.add(OagFile(name=FIRST_OAG["name"], created_at=FIRST_OAG["created"], size=FIRST_OAG["size"], from_date=FIRST_OAG["from_date"], to_date=FIRST_OAG["to_date"], programs=False, classes=False, created_by="System"))
    db.add(FlightMessageSeed(flight_code="*", store=OAG_SEED_STORE))
    db.flush()


MESSAGE_TABLES = (FlightQueueMessage, FlightImportMessage, FlightOutboxMessage, OagFile, FlightMessageSeed)


def clear(db: Session) -> None:
    """Forgets all message data (a re-seed starts them from the stable demo data again)."""
    have = inspect(db.get_bind())
    for model in MESSAGE_TABLES:
        if have.has_table(model.__tablename__):  # not yet migrated: nothing to clear
            db.execute(delete(model))
