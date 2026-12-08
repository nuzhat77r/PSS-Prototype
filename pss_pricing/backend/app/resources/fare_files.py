"""Small dependency-free writers for the fare exports: .xlsx (one sheet), .pdf (a landscape table) and .dat (delimited text)."""

import io
import zipfile
from xml.sax.saxutils import escape


def _col(n: int) -> str:
    s = ""
    n += 1
    while n:
        n, r = divmod(n - 1, 26)
        s = chr(65 + r) + s
    return s


def xlsx(sheet: str, header: list[str], rows: list[list]) -> bytes:
    """A minimal Office Open XML workbook: bold header row, numbers as numbers, everything else as inline strings."""

    def cell(ref: str, v, style: int = 0) -> str:
        st = f' s="{style}"' if style else ""
        if isinstance(v, (int, float)) and not isinstance(v, bool):
            return f'<c r="{ref}"{st}><v>{v}</v></c>'
        return f'<c r="{ref}"{st} t="inlineStr"><is><t xml:space="preserve">{escape("" if v is None else str(v))}</t></is></c>'

    lines = []
    for r, values in enumerate([header, *rows], 1):
        cells = "".join(cell(f"{_col(c)}{r}", v, 1 if r == 1 else 0) for c, v in enumerate(values))
        lines.append(f'<row r="{r}">{cells}</row>')
    widths = "".join(f'<col min="{i + 1}" max="{i + 1}" width="{max(10, min(40, len(str(h)) + 4))}" customWidth="1"/>' for i, h in enumerate(header))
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
        for name, data in files.items():
            z.writestr(name, data)
    return buf.getvalue()


def _pdf_text(s) -> str:
    t = "" if s is None else str(s)
    t = t.replace("→", "->").replace("–", "-").replace("—", "-")
    t = t.encode("cp1252", "replace").decode("cp1252")
    return t.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def pdf(title: str, header: list[str], rows: list[list], subtitle: str = "") -> bytes:
    """A landscape A4 table in Helvetica (WinAnsi), paginated; column widths follow the longest text per column."""
    W, H, M = 842, 595, 28
    size, row_h = 7, 12
    texts = [[str("" if v is None else v) for v in r] for r in [header, *rows]]
    char_w = size * 0.5
    want = [max(4, min(45, max(len(r[i]) if i < len(r) else 0 for r in texts))) * char_w + 6 for i in range(len(header))]
    scale = min(1.0, (W - 2 * M) / sum(want)) if want else 1
    widths = [w * scale for w in want]
    max_chars = [max(3, int((w - 4) / char_w)) for w in widths]
    per_page = int((H - 2 * M - 50) / row_h)
    pages: list[str] = []
    body = rows or [["No records found."]]
    for start in range(0, len(body), per_page):
        chunk = body[start:start + per_page]
        ops = [f"BT /F2 12 Tf {M} {H - M - 12} Td ({_pdf_text(title)}) Tj ET"]
        if subtitle:
            ops.append(f"BT /F1 8 Tf {M} {H - M - 26} Td ({_pdf_text(subtitle)}) Tj ET")
        y = H - M - 46
        ops.append(f"0.85 0.9 0.95 rg {M} {y - 3} {sum(widths):.1f} {row_h} re f 0 0 0 rg")
        for idx, r in enumerate([header, *chunk]):
            x = M
            font = "/F2" if idx == 0 else "/F1"
            for i, w in enumerate(widths):
                v = str(r[i]) if i < len(r) and r[i] is not None else ""
                if len(v) > max_chars[i]:
                    v = v[: max_chars[i] - 1] + "."
                ops.append(f"BT {font} {size} Tf {x + 2:.1f} {y:.1f} Td ({_pdf_text(v)}) Tj ET")
                x += w
            ops.append(f"0.8 0.8 0.8 RG 0.3 w {M} {y - 3:.1f} m {M + sum(widths):.1f} {y - 3:.1f} l S")
            y -= row_h
        ops.append(f"BT /F1 7 Tf {W - M - 60} {M - 12} Td (Page {len(pages) + 1}) Tj ET")
        pages.append("\n".join(ops))
    objs: list[bytes] = []
    n_pages = len(pages)
    # 1 catalog, 2 pages, 3 font F1, 4 font F2, then (page, content) pairs
    kids = " ".join(f"{5 + 2 * i} 0 R" for i in range(n_pages))
    objs.append(b"<< /Type /Catalog /Pages 2 0 R >>")
    objs.append(f"<< /Type /Pages /Kids [{kids}] /Count {n_pages} >>".encode())
    objs.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>")
    objs.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>")
    for i, content in enumerate(pages):
        data = content.encode("cp1252", "replace")
        objs.append(f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {W} {H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {6 + 2 * i} 0 R >>".encode())
        objs.append(f"<< /Length {len(data)} >>\nstream\n".encode() + data + b"\nendstream")
    out = io.BytesIO()
    out.write(b"%PDF-1.4\n")
    offsets = []
    for n, o in enumerate(objs, 1):
        offsets.append(out.tell())
        out.write(f"{n} 0 obj\n".encode() + o + b"\nendobj\n")
    xref = out.tell()
    out.write(f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode())
    for off in offsets:
        out.write(f"{off:010d} 00000 n \n".encode())
    out.write(f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode())
    return out.getvalue()


def dat(header: list[str], rows: list[list]) -> bytes:
    """Semicolon-delimited text, one fare per line (the .dat file of Export Fares)."""
    clean = lambda v: "" if v is None else str(v).replace(";", ",").replace("\n", " ")  # noqa: E731
    return ("\r\n".join(";".join(clean(v) for v in r) for r in [header, *rows]) + "\r\n").encode("utf-8")
