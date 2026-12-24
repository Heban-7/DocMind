"""Build the sample annual report used by the public demo and "Use a sample report".

A four-page annual report of a fictional company, Abay Office Supplies PLC,
with a highlights page, two primary statements and a segment note. Every
figure adds up (gross profit, operating profit, totals, retained earnings),
so answers about it can be checked by hand. The company and its numbers are
made up; each page says so in its footer.

    uv run python -m evaluation.demo.sample_report [--out frontend/public/demo/sample-annual-report.pdf]

The PDF is committed (it is small, about 10 KB, and ours to publish); rerun
this after changing a figure.
"""

from __future__ import annotations

import argparse
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "frontend" / "public" / "demo" / "sample-annual-report.pdf"

COMPANY = "Abay Office Supplies PLC"
YEAR, PRIOR = "2025", "2024"
FOOTER = f"Fictional sample report made for the DocMind demo. {COMPANY} is not a real company."

# ETB thousands: (label, 2025, 2024, style) where style is "", "total" or "head"
PROFIT_OR_LOSS = [
    ("Revenue", 412_650, 351_980, ""),
    ("Cost of sales", -268_220, -232_310, ""),
    ("Gross profit", 144_430, 119_670, "total"),
    ("Distribution costs", -31_480, -27_640, ""),
    ("Administrative expenses", -46_915, -41_205, ""),
    ("Other income", 3_210, 2_480, ""),
    ("Operating profit", 69_245, 53_305, "total"),
    ("Finance costs", -8_630, -9_915, ""),
    ("Profit before tax", 60_615, 43_390, "total"),
    ("Income tax expense", -18_185, -13_017, ""),
    ("Profit for the year", 42_430, 30_373, "total"),
]

FINANCIAL_POSITION = [
    ("Non-current assets", None, None, "head"),
    ("Property, plant and equipment", 128_400, 119_750, ""),
    ("Intangible assets", 6_250, 7_100, ""),
    ("Total non-current assets", 134_650, 126_850, "total"),
    ("Current assets", None, None, "head"),
    ("Inventories", 58_920, 51_230, ""),
    ("Trade and other receivables", 47_310, 39_870, ""),
    ("Cash and cash equivalents", 36_845, 24_115, ""),
    ("Total current assets", 143_075, 115_215, "total"),
    ("Total assets", 277_725, 242_065, "total"),
    ("Equity", None, None, "head"),
    ("Share capital", 100_000, 100_000, ""),
    ("Retained earnings", 92_640, 70_210, ""),
    ("Total equity", 192_640, 170_210, "total"),
    ("Liabilities", None, None, "head"),
    ("Long-term borrowings", 41_500, 49_800, ""),
    ("Trade and other payables", 25_400, 9_038, ""),
    ("Income tax payable", 18_185, 13_017, ""),
    ("Total liabilities", 85_085, 71_855, "total"),
    ("Total equity and liabilities", 277_725, 242_065, "total"),
]

SEGMENTS = [
    ("Office supplies", 236_480, 214_060, ""),
    ("Printing services", 98_350, 79_410, ""),
    ("Furniture", 77_820, 58_510, ""),
    ("Total revenue", 412_650, 351_980, "total"),
]


def _check() -> None:
    """The statements add up; a changed figure that breaks them fails here."""
    pl = {label: (a, b) for label, a, b, _ in PROFIT_OR_LOSS}
    fp = {label: (a, b) for label, a, b, _ in FINANCIAL_POSITION}
    for i in (0, 1):
        assert pl["Revenue"][i] + pl["Cost of sales"][i] == pl["Gross profit"][i]
        op = pl["Gross profit"][i] + pl["Distribution costs"][i] + pl["Administrative expenses"][i] + pl["Other income"][i]
        assert op == pl["Operating profit"][i]
        assert op + pl["Finance costs"][i] == pl["Profit before tax"][i]
        assert pl["Profit before tax"][i] + pl["Income tax expense"][i] == pl["Profit for the year"][i]
        assert fp["Total non-current assets"][i] + fp["Total current assets"][i] == fp["Total assets"][i]
        assert fp["Total equity"][i] + fp["Total liabilities"][i] == fp["Total equity and liabilities"][i] == fp["Total assets"][i]
        assert sum(a if i == 0 else b for _, a, b, s in SEGMENTS if not s) == pl["Revenue"][i]
    # retained earnings: prior + profit - dividend of ETB 20 million
    assert fp["Retained earnings"][1] + pl["Profit for the year"][0] - 20_000 == fp["Retained earnings"][0]


def _mn(v: int) -> str:
    """ETB thousands as millions, rounded the way a report would: 412,650 -> 412.7."""
    return str((Decimal(v) / 1000).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))


def _pct(a: int, b: int) -> str:
    return str((Decimal(100) * (Decimal(a) / Decimal(b) - 1)).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))


def _money(v: int | str | None) -> str:
    if v is None:
        return ""
    if isinstance(v, str):
        return v
    return f"({abs(v):,})" if v < 0 else f"{v:,}"


def build(out: Path = OUT) -> Path:
    from reportlab.lib import colors
    from reportlab.lib.enums import TA_LEFT
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.lib.units import mm
    from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    _check()
    out.parent.mkdir(parents=True, exist_ok=True)
    ink = colors.HexColor("#1C2A39")
    rule = colors.HexColor("#B8C0C8")
    h1 = ParagraphStyle("h1", fontName="Helvetica-Bold", fontSize=20, leading=24, textColor=ink, spaceAfter=6)
    h2 = ParagraphStyle("h2", fontName="Helvetica-Bold", fontSize=13, leading=17, textColor=ink, spaceBefore=10, spaceAfter=6)
    body = ParagraphStyle("body", fontName="Helvetica", fontSize=10, leading=14.5, textColor=ink, alignment=TA_LEFT, spaceAfter=8)
    small = ParagraphStyle("small", parent=body, fontSize=8.5, leading=11, textColor=colors.HexColor("#56616D"))

    def statement(rows: list[tuple], first_col: str = "ETB thousands") -> Table:
        data = [[first_col, YEAR, PRIOR]] + [[label, _money(a), _money(b)] for label, a, b, _ in rows]
        t = Table(data, colWidths=[95 * mm, 32 * mm, 32 * mm], hAlign="LEFT")
        style = [
            ("FONT", (0, 0), (-1, 0), "Helvetica-Bold", 9.5),
            ("FONT", (0, 1), (-1, -1), "Helvetica", 9.5),
            ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
            ("LINEBELOW", (0, 0), (-1, 0), 0.8, ink),
            ("TEXTCOLOR", (0, 0), (-1, -1), ink),
            ("TOPPADDING", (0, 0), (-1, -1), 3.5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
        ]
        for i, (_, _, _, s) in enumerate(rows, start=1):
            if s == "total":
                style += [("FONT", (0, i), (-1, i), "Helvetica-Bold", 9.5), ("LINEABOVE", (1, i), (-1, i), 0.5, rule)]
            elif s == "head":
                style += [("FONT", (0, i), (0, i), "Helvetica-Bold", 9.5), ("TOPPADDING", (0, i), (-1, i), 8)]
        t.setStyle(TableStyle(style))
        return t

    def footer(canvas, doc) -> None:
        canvas.saveState()
        canvas.setFont("Helvetica", 7.5)
        canvas.setFillColor(colors.HexColor("#56616D"))
        canvas.drawString(20 * mm, 15 * mm, FOOTER)
        canvas.drawRightString(A4[0] - 20 * mm, 10 * mm, f"{COMPANY}  |  Annual report {YEAR}  |  {doc.page}")
        canvas.restoreState()

    rev, rev0 = PROFIT_OR_LOSS[0][1], PROFIT_OR_LOSS[0][2]
    profit, profit0 = PROFIT_OR_LOSS[-1][1], PROFIT_OR_LOSS[-1][2]
    printing, printing0 = SEGMENTS[1][1], SEGMENTS[1][2]
    story = [
        Paragraph(COMPANY, h1),
        Paragraph(f"Annual report for the year ended 30 June {YEAR}", h2),
        Spacer(1, 4 * mm),
        Paragraph("Highlights", h2),
        statement(
            [
                ("Revenue (ETB thousands)", rev, rev0, ""),
                ("Profit for the year (ETB thousands)", profit, profit0, ""),
                ("Total assets (ETB thousands)", 277_725, 242_065, ""),
                ("Dividend paid per share (ETB)", "2.00", "1.50", ""),
                ("Employees at year end", 412, 376, ""),
            ],
            first_col="",
        ),
        Spacer(1, 2 * mm),
        Paragraph("A dividend of ETB 2.00 per share (ETB 20.0 million in total) was paid during the year.", small),
        Paragraph("Chair's statement", h2),
        Paragraph(
            f"Revenue rose {_pct(rev, rev0)}% to ETB {_mn(rev)} million, led by printing services, "
            f"which grew {_pct(printing, printing0)}% as two regional banks and a university moved their "
            f"printing to us. Profit for the year was ETB {_mn(profit)} million, up {_pct(profit, profit0)}% "
            f"from ETB {_mn(profit0)} million, because sales grew faster than our costs and finance costs fell as we "
            "repaid ETB 8.3 million of long-term borrowings.",
            body,
        ),
        Paragraph(
            "We opened a second warehouse in Adama in March and hired 36 people, ending the year with 412 employees. "
            "Inventories rose to ETB 58.9 million ahead of the new school year. Cash and cash equivalents ended the year "
            "at ETB 36.8 million.",
            body,
        ),
        Paragraph(
            "For the coming year we expect revenue growth of 10 to 12%, with furniture sales supported by the Adama "
            "warehouse. The board will propose a dividend at the annual general meeting.",
            body,
        ),
        PageBreak(),
        Paragraph(f"Statement of profit or loss for the year ended 30 June {YEAR}", h2),
        statement(PROFIT_OR_LOSS),
        Spacer(1, 3 * mm),
        Paragraph("Income tax is charged at 30% of profit before tax. Figures in brackets are expenses.", small),
        PageBreak(),
        Paragraph(f"Statement of financial position at 30 June {YEAR}", h2),
        statement(FINANCIAL_POSITION),
        PageBreak(),
        Paragraph("Note 4. Revenue by segment", h2),
        statement(SEGMENTS),
        Spacer(1, 3 * mm),
        Paragraph(
            "Office supplies are sold through our three shops in Addis Ababa and to institutional customers on contract. "
            "Printing services cover reports, forms and packaging. Furniture is made to order in our Bole workshop.",
            body,
        ),
        Paragraph("Note 5. Employees", h2),
        Paragraph(
            "The company employed 412 people at 30 June 2025 (2024: 376). Staff costs of ETB 38.2 million are included "
            "in administrative expenses and distribution costs.",
            body,
        ),
        Paragraph("Note 6. Dividends", h2),
        Paragraph(
            "A dividend of ETB 2.00 per share on 10,000,000 shares, ETB 20.0 million in total, was paid in December 2024 "
            "for the year ended 30 June 2024.",
            body,
        ),
    ]
    doc = SimpleDocTemplate(
        str(out),
        pagesize=A4,
        leftMargin=20 * mm,
        rightMargin=20 * mm,
        topMargin=20 * mm,
        bottomMargin=22 * mm,
        title=f"{COMPANY} annual report {YEAR} (fictional sample)",
        author="DocMind demo",
        subject="Fictional sample report",
    )
    doc.build(story, onFirstPage=footer, onLaterPages=footer)
    return out


def main(argv: list[str] | None = None) -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--out", type=Path, default=OUT)
    path = build(ap.parse_args(argv).out)
    print(f"wrote {path} ({path.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
