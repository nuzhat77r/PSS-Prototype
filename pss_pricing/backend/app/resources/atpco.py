"""ATPCO files (SRS §3.7): Generate ATPCO (fares, taxes and rules files for one departure airport and period) and
ATPCO Export (one fares workbook for many airports, listed, downloaded and deleted on ATPCOExport.html).

Both run as background jobs (ATPCO_GENERATE, ATPCO_EXPORT); the files are stored in `atpco_files`. Workbooks are
real .xlsx files written with the standard library (no openpyxl in the backend venv).
"""

import io
import zipfile
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Any
from xml.sax.saxutils import escape

from fastapi import APIRouter, Request, Response
from pydantic import Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.deps import Db, Now
from app.errors import ApiError
from app.history import User
from app.jobs import JobContext, JobOut, enqueue, handler
from app.models import AtpcoFile, Fare, FareClass, Job, Rule, Tax
from app.schemas import ApiModel, Paginated

XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
TXT = "text/plain; charset=utf-8"

router = APIRouter(prefix="/atpco", tags=["ATPCO"])


# ---------- a minimal .xlsx writer ----------


def _col(n: int) -> str:
    s = ""
    n += 1
    while n:
        n, r = divmod(n - 1, 26)
        s = chr(65 + r) + s
    return s


def xlsx(sheet: str, header: list[str], rows: list[list[Any]]) -> bytes:
    """One worksheet; the header row is bold. Numbers stay numbers, everything else is an inline string."""

    def cell(ref: str, v: Any, style: int = 0) -> str:
        st = f' s="{style}"' if style else ""
        if v is None or v == "":
            return f'<c r="{ref}"{st}/>'
        if isinstance(v, bool):
            v = "Y" if v else "N"
        if isinstance(v, (int, float, Decimal)):
            return f'<c r="{ref}"{st}><v>{v}</v></c>'
        return f'<c r="{ref}" t="inlineStr"{st}><is><t xml:space="preserve">{escape(str(v))}</t></is></c>'

    lines = []
    for r, values in enumerate([header, *rows], start=1):
        cells = "".join(cell(f"{_col(c)}{r}", v, 1 if r == 1 else 0) for c, v in enumerate(values))
        lines.append(f'<row r="{r}">{cells}</row>')
    widths = "".join(f'<col min="{i + 1}" max="{i + 1}" width="{max(10, min(40, len(h) + 4))}" customWidth="1"/>' for i, h in enumerate(header))
    sheet_xml = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                 '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
                 f'<cols>{widths}</cols><sheetData>{"".join(lines)}</sheetData></worksheet>')
    files = {
        "[Content_Types].xml": '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="xml" ContentType="application/xml"/>'
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
        "</Types>",
        "_rels/.rels": '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
        "</Relationships>",
        "xl/workbook.xml": '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        f'<sheets><sheet name="{escape(sheet[:31])}" sheetId="1" r:id="rId1"/></sheets></workbook>',
        "xl/_rels/workbook.xml.rels": '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
        "</Relationships>",
        "xl/styles.xml": '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
        '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
        '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
        '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>'
        "</styleSheet>",
        "xl/worksheets/sheet1.xml": sheet_xml,
    }
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for name, text in files.items():
            z.writestr(name, text)
    return buf.getvalue()


# ---------- selection ----------

FARE_HEADER = ["Carrier", "Origin", "Destination", "Fare Basis", "RBD", "Cabin", "Passenger Type", "Currency", "OW Amount", "RT Amount", "YQ", "YR",
               "GDS OW Amount", "GDS RT Amount", "Effective From", "Effective To", "Season", "Rule", "Routing", "Last Modified"]


def _num(v: Decimal | None) -> float | None:
    return None if v is None else float(v)


def _overlaps(start: date | None, end: date | None, lo: date | None, hi: date | None) -> bool:
    return (start or date.min) <= (hi or date.max) and (end or date.max) >= (lo or date.min)


def select_fares(db: Session, *, period_from: date | None, period_to: date | None, fare_basis: str | None = None, origins: list[str] | None = None,
                 destinations: list[str] | None = None, modified_after: datetime | None = None) -> list[Fare]:
    stmt = select(Fare).join(FareClass, Fare.fare_class_id == FareClass.id).where(Fare.status == "ACTIVE")
    if fare_basis and fare_basis != "ALL":
        stmt = stmt.where(FareClass.code == fare_basis)
    if origins:
        stmt = stmt.where(Fare.origin.in_(origins))
    if destinations:
        stmt = stmt.where(Fare.destination.in_(destinations))
    if modified_after is not None:
        stmt = stmt.where(Fare.updated_at > modified_after)
    rows = db.scalars(stmt.order_by(Fare.origin, Fare.destination, FareClass.code, Fare.ptc, Fare.id)).unique().all()
    out = []
    for f in rows:
        if not _overlaps(f.effective_from, f.effective_to, period_from, period_to):
            continue
        if f.season is not None and not _overlaps(f.season.start_date, f.season.end_date, period_from, period_to):
            continue
        out.append(f)
    return out


def fare_rows(fares: list[Fare]) -> list[list[Any]]:
    return [[f.fare_class.carrier_code, f.origin, f.destination, f.fare_class.code, f.fare_class.rbd_code, f.fare_class.cabin_code, f.ptc, f.currency,
             _num(f.ow_amount), _num(f.rt_amount), _num(f.yq), _num(f.yr), _num(f.gds_ow_amount), _num(f.gds_rt_amount),
             f.effective_from.isoformat() if f.effective_from else "", f.effective_to.isoformat() if f.effective_to else "",
             f.season.name if f.season else "", f.rule_code or f.fare_class.rule_code, f.routing_type, f.updated_at.strftime("%Y-%m-%d %H:%M")] for f in fares]


def tax_rows(db: Session, departure: str, arrival: str | None, period_from: date | None, period_to: date | None) -> list[list[Any]]:
    out = []
    for t in db.scalars(select(Tax).where(Tax.status == "ACTIVE").order_by(Tax.tax_code)).all():
        if not _overlaps(t.effective_from, t.effective_to, period_from, period_to):
            continue
        for s in t.sectors:
            if s.departure not in ("ALL", departure) or (arrival and arrival != "ALL" and s.arrival not in ("ALL", arrival)):
                continue
            out.append([t.tax_code, t.tax_name, s.departure, s.arrival, s.mode, float(s.amount), s.currency or "", s.effective_date.isoformat(),
                        t.unit, "Y" if t.international else "N", "Y" if t.domestic else "N", "Y" if t.refundable else "N"])
    return out


TAX_HEADER = ["Tax Code", "Tax Name", "Departure", "Arrival", "Mode", "Amount", "Currency", "Sector Effective Date", "Unit", "International", "Domestic", "Refundable"]


def rules_text(db: Session, fares: list[Fare], title: str) -> bytes:
    codes = sorted({f.rule_code or f.fare_class.rule_code for f in fares})
    lines = [title, "=" * len(title), ""]
    for code in codes:
        r = db.scalar(select(Rule).where(Rule.code == code))
        bases = sorted({f.fare_class.code for f in fares if (f.rule_code or f.fare_class.rule_code) == code})
        lines.append(f"RULE {code}" + (f" - {r.name}" if r else " (not found)"))
        lines.append(f"  Fare basis: {', '.join(bases)}")
        if r is not None:
            lines.append(f"  Carrier: {r.carrier}  Status: {r.status}  Version: {r.version}")
            for cat, cfg in sorted((r.categories or {}).items(), key=lambda kv: str(kv[0])):
                lines.append(f"  CAT {cat}: {cfg}")
        lines.append("")
    if not codes:
        lines.append("No rules: no fares match the selection.")
    return "\n".join(lines).encode("utf-8")


# ---------- API models ----------


class FileOut(ApiModel):
    id: int
    source: str
    batch: str
    file_name: str
    content_type: str
    size: int
    row_count: int
    params: Any
    created_at: datetime
    created_by: str


class GenerateIn(ApiModel):
    period: Annotated[str, Field(min_length=1, description="current, next, q1_2027 … or custom (Generate ATPCO period value)")]
    period_label: str = ""
    period_from: date | None = Field(default=None, description="First day of the period; null = open (custom)")
    period_to: date | None = None
    fare_basis: Annotated[str, Field(min_length=1)] = "ALL"
    departure: Annotated[str, Field(pattern=r"^[A-Z]{3}$")]
    arrival: Annotated[str, Field(pattern=r"^([A-Z]{3}|ALL)$")] = "ALL"


class CountOut(ApiModel):
    count: int


class GenerationOut(ApiModel):
    batch: str
    created_at: datetime
    created_by: str
    params: Any
    files: list[FileOut]


class ExportIn(ApiModel):
    period: Annotated[str, Field(min_length=1)]
    period_label: str = ""
    period_from: date | None = None
    period_to: date | None = None
    departures: list[str] = []
    arrivals: list[str] = []
    include_published: bool = True


def _check_range(lo: date | None, hi: date | None) -> None:
    if lo and hi and hi < lo:
        raise ApiError(400, "Validation failed", {"periodTo": "The period end must be on or after its start"})


def _period_name(i: GenerateIn | ExportIn) -> str:
    if i.period == "custom":
        return "Custom Period"
    return i.period_label or i.period


# ---------- Generate ATPCO ----------


@router.post("/generate/count", response_model=CountOut, response_model_by_alias=True, summary="Fares to Generate: how many fares match")
def count_fares(db: Db, body: GenerateIn):
    _check_range(body.period_from, body.period_to)
    arr = None if body.arrival == "ALL" else [body.arrival]
    return CountOut(count=len(select_fares(db, period_from=body.period_from, period_to=body.period_to, fare_basis=body.fare_basis, origins=[body.departure], destinations=arr)))


@router.post("/generate", response_model=JobOut, status_code=202, response_model_by_alias=True, summary="Generate the fares, taxes and rules files (background job)")
def generate(db: Db, now: Now, user: User, body: GenerateIn):
    _check_range(body.period_from, body.period_to)
    params = body.model_dump(mode="json", by_alias=True)
    job = enqueue(db, "ATPCO_GENERATE", params, f"Generate ATPCO {body.departure}-{body.arrival} {_period_name(body)}", user, now)
    db.commit()
    db.refresh(job)
    return job


@handler("ATPCO_GENERATE")
def _run_generate(db: Session, job: Job, ctx: JobContext) -> dict:
    i = GenerateIn.model_validate(job.params)
    arr = None if i.arrival == "ALL" else [i.arrival]
    fares = select_fares(db, period_from=i.period_from, period_to=i.period_to, fare_basis=i.fare_basis, origins=[i.departure], destinations=arr)
    job.total = len(fares)
    stamp = ctx.now.strftime("%Y%m%d")
    batch = f"G{job.id}"
    taxes = tax_rows(db, i.departure, i.arrival, i.period_from, i.period_to)
    title = f"ATPCO Rules - {i.departure}-{i.arrival} - {_period_name(i)} - fare basis {i.fare_basis}"
    files = [
        (f"ATPCO_Fares_{i.departure}_{stamp}.xlsx", XLSX, xlsx("Fares", FARE_HEADER, fare_rows(fares)), len(fares)),
        (f"ATPCO_Taxes_{i.departure}_{stamp}.xlsx", XLSX, xlsx("Taxes", TAX_HEADER, taxes), len(taxes)),
        (f"ATPCO_Rules_{i.departure}_{stamp}.txt", TXT, rules_text(db, fares, title), len({f.rule_code or f.fare_class.rule_code for f in fares})),
    ]
    for name, ctype, content, n in files:
        db.add(AtpcoFile(source="GENERATE", batch=batch, file_name=name, content_type=ctype, size=len(content), content=content, params=job.params,
                         row_count=n, job_id=job.id, created_at=ctx.now, created_by=ctx.user))
    job.processed = len(fares)
    ctx.note(f"{len(fares)} fares, {len(taxes)} tax sectors")
    return {"batch": batch, "fares": len(fares), "taxes": len(taxes)}


def _files(db: Session, batch: str) -> list[AtpcoFile]:
    return list(db.scalars(select(AtpcoFile).where(AtpcoFile.batch == batch).order_by(AtpcoFile.id)).all())


def _generation(db: Session, batch: str) -> GenerationOut | None:
    files = _files(db, batch)
    if not files:
        return None
    return GenerationOut(batch=batch, created_at=files[0].created_at, created_by=files[0].created_by, params=files[0].params, files=[FileOut.model_validate(f) for f in files])


@router.get("/generations/latest", response_model=GenerationOut | None, response_model_by_alias=True, summary="The latest generated batch (null when none)")
def latest_generation(db: Db):
    last = db.scalar(select(AtpcoFile).where(AtpcoFile.source == "GENERATE").order_by(AtpcoFile.id.desc()).limit(1))
    return _generation(db, last.batch) if last else None


@router.get("/generations/{batch}", response_model=GenerationOut, response_model_by_alias=True)
def get_generation(db: Db, batch: str):
    g = _generation(db, batch)
    if g is None:
        raise ApiError(404, "Generation not found")
    return g


@router.delete("/generations/{batch}", status_code=204, summary="Cancel Generated Fares: delete the batch's files")
def cancel_generation(db: Db, batch: str):
    files = _files(db, batch)
    if not files:
        raise ApiError(404, "Generation not found")
    for f in files:
        db.delete(f)
    db.commit()
    return Response(status_code=204)


@router.get("/generations/{batch}/zip", summary="ATPCO XLS File Export: every file of the batch in one zip")
def generation_zip(db: Db, batch: str):
    files = _files(db, batch)
    if not files:
        raise ApiError(404, "Generation not found")
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for f in files:
            z.writestr(f.file_name, f.content)
    return _download(buf.getvalue(), "ATPCO_Export_All_Files.zip", "application/zip")


# ---------- ATPCO Export ----------


@router.post("/exports", response_model=JobOut, status_code=202, response_model_by_alias=True, summary="Create ATPCO Export (background job)")
def create_export(db: Db, now: Now, user: User, body: ExportIn):
    _check_range(body.period_from, body.period_to)
    body.departures = [c.strip().upper() for c in body.departures if c.strip()]
    body.arrivals = [c.strip().upper() for c in body.arrivals if c.strip()]
    params = body.model_dump(mode="json", by_alias=True)
    job = enqueue(db, "ATPCO_EXPORT", params, f"ATPCO Export {_period_name(body)}", user, now)
    db.commit()
    db.refresh(job)
    return job


def export_file_name(i: ExportIn, now: datetime) -> str:
    """As ATPCOExport.html: (dup)PublishATPCO-<Period_name>-[<deps>-<arrs>]-<timestamp>."""
    name = "PublishATPCO" if i.include_published else "dupPublishATPCO"
    if i.period:
        name += "-" + "_".join(_period_name(i).split())
    if i.departures or i.arrivals:
        name += f"-[{'-'.join(i.departures)}-{'-'.join(i.arrivals)}]"
    return f"{name}-{int(now.timestamp() * 1000)}.xlsx"


@handler("ATPCO_EXPORT")
def _run_export(db: Session, job: Job, ctx: JobContext) -> dict:
    i = ExportIn.model_validate(job.params)
    modified_after = None
    if not i.include_published:  # only fares changed since the last export (the ones not published to ATPCO yet)
        modified_after = db.scalar(select(func.max(AtpcoFile.created_at)).where(AtpcoFile.source == "EXPORT"))
    fares = select_fares(db, period_from=i.period_from, period_to=i.period_to, origins=i.departures or None, destinations=i.arrivals or None, modified_after=modified_after)
    job.total = job.processed = len(fares)
    content = xlsx("ATPCO Fares", FARE_HEADER, fare_rows(fares))
    f = AtpcoFile(source="EXPORT", batch=f"E{job.id}", file_name=export_file_name(i, ctx.now), content_type=XLSX, size=len(content), content=content,
                  params=job.params, row_count=len(fares), job_id=job.id, created_at=ctx.now, created_by=ctx.user)
    db.add(f)
    db.flush()
    ctx.note(f"{len(fares)} fares exported")
    return {"fileId": f.id, "fileName": f.file_name, "size": f.size, "fares": len(fares)}


# ---------- files ----------


@router.get("/files", response_model=Paginated[FileOut], response_model_by_alias=True, summary="ATPCO files, newest first (filter `source` GENERATE | EXPORT)")
def list_files(db: Db, request: Request, source: str | None = None):
    from app.crud import page_params

    stmt = select(AtpcoFile)
    if source:
        stmt = stmt.where(AtpcoFile.source == source.upper())
    page, size = page_params(request)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(stmt.order_by(AtpcoFile.id.desc()).offset((page - 1) * size).limit(size)).all()
    return Paginated[FileOut](items=[FileOut.model_validate(r) for r in rows], total=total, page=page, page_size=size)


def _download(content: bytes, name: str, ctype: str) -> Response:
    safe = name.replace('"', "")
    return Response(content=content, media_type=ctype, headers={"Content-Disposition": f'attachment; filename="{safe}"'})


@router.get("/files/{id_}/download", summary="Download a file")
def download_file(db: Db, id_: int):
    f = db.get(AtpcoFile, id_)
    if f is None:
        raise ApiError(404, "File not found")
    return _download(f.content, f.file_name, f.content_type)


@router.delete("/files/{id_}", status_code=204, summary="Delete a file")
def delete_file(db: Db, id_: int):
    f = db.get(AtpcoFile, id_)
    if f is None:
        raise ApiError(404, "File not found")
    db.delete(f)
    db.commit()
    return Response(status_code=204)
