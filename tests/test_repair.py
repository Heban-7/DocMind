"""Tables mended from the page: lost labels, unreadable scan figures, invented minus signs."""

from __future__ import annotations

import shutil

import pytest

from src.document.model import BBox, Block, BlockType, DocumentModel, Page, PageQuality, Table, TableCell
from src.document.repair import UNREADABLE, drop_false_minus, figure_reader, recover_labels, second_look
from src.document.text_layer import TextLayerPage, Word
from src.facts.typed import facts_from_model


def _cell(r, c, text, x=350.0, top=0.0, header=False):
    return TableCell(row=r, col=c, text=text, is_header=header, bbox=BBox(x0=x, top=top, x1=x + 40, bottom=top + 8))


def _words(text: str, top: float, x: float = 45.0) -> list[Word]:
    return [Word(w, x + i * 20, top, x + i * 20 + 18, top + 8, 8.0, False) for i, w in enumerate(text.split())]


ITEMS = [("1. Office chair", "4", "8,750.00"), ("2. Cement, OPC 50 kg", "10", "1,180.00"),
         ("3. Laptop, 14 inch", "1", "68,500.00"), ("4. Toner cartridge", "2", "6,200.00")]


def _invoice(items=ITEMS):
    """The engine found quantity and price; the descriptions are loose lines beside them."""
    cells = [_cell(0, 0, "Qty", 350, 100, True), _cell(0, 1, "Unit price", 420, 100, True)]
    words = _words("Supplier PLC", 40) + _words("Description", 100)
    blocks = [Block(block_id="p1-b0", type=BlockType.HEADING, text="Supplier PLC", bbox=BBox(x0=45, top=40, x1=90, bottom=48))]
    for i, (name, qty, price) in enumerate(items, start=1):
        top = 100 + 16 * i
        cells += [_cell(i, 0, qty, 350, top), _cell(i, 1, price, 420, top)]
        words += _words(name, top)
        blocks.append(Block(block_id=f"p1-b{i}", type=BlockType.TEXT, text=name, bbox=BBox(x0=45, top=top, x1=200, bottom=top + 8)))
    blocks.append(Block(block_id="p1-b9", type=BlockType.TABLE, text="p1-t0"))
    table = Table(table_id="p1-t0", n_rows=len(items) + 1, n_cols=2, cells=cells,
                  bbox=BBox(x0=340, top=98, x1=470, bottom=100 + 16 * len(items) + 10))
    words += [Word(c.text, c.bbox.x0, c.bbox.top, c.bbox.x1, c.bbox.bottom, 8.0, False) for c in cells]
    return table, blocks, TextLayerPage(words=words, lines=[], char_count=200, body_size=8.0, checks={})


def test_labels_printed_beside_a_table_go_back_into_its_rows():
    table, blocks, tl = _invoice()
    mended, rest = recover_labels(table, blocks, tl)
    grid = mended.grid()
    assert grid[0] == ["Description", "Qty", "Unit price"]
    assert grid[2] == ["2. Cement, OPC 50 kg", "10", "1,180.00"]
    assert [b.text for b in rest] == ["Supplier PLC", "p1-t0"]  # the loose lines are not read twice
    assert mended.cells[0].is_header and mended.bbox.x0 == 45


def test_a_long_label_keeps_its_second_line():
    table, blocks, tl = _invoice()
    tl.words += _words("(ergonomic, black)", 100 + 16 + 8)  # between rows 1 and 2
    mended, _ = recover_labels(table, blocks, tl)
    assert mended.grid()[1][0] == "1. Office chair (ergonomic, black)" and mended.grid()[2][0].startswith("2.")


def test_a_table_that_has_labels_or_no_lines_beside_it_is_left_alone():
    table, blocks, tl = _invoice()
    named = table.model_copy(update={"cells": [c.model_copy(update={"text": "Chair"}) if c.col == 0 else c for c in table.cells]})
    assert recover_labels(named, blocks, tl) == (named, blocks)
    alone = TextLayerPage(words=[w for w in tl.words if w.x0 > 300], lines=[], char_count=9, body_size=8.0, checks={})
    assert recover_labels(table, blocks, alone) == (table, blocks)
    # a column of running text beside the table: its lines are not at the height of the rows
    prose = TextLayerPage(words=[w for i in range(9) for w in _words("the bank grew in the year", 105 + 11 * i)],
                          lines=[], char_count=99, body_size=8.0, checks={})
    assert recover_labels(table, blocks, prose) == (table, blocks)


def _scan(columns: list[str], rows: list[list[str]], title: str = "", number: int = 1) -> Page:
    cells = [_cell(0, c, t, 100 * c, 0, True) for c, t in enumerate(columns)]
    cells += [_cell(r, c, t, 100 * c, 16 * r) for r, row in enumerate(rows, start=1) for c, t in enumerate(row) if t]
    table = Table(table_id=f"p{number}-t0", n_rows=len(rows) + 1, n_cols=len(columns), cells=cells)
    blocks = [Block(block_id=f"p{number}-b0", type=BlockType.TEXT, text=title)] if title else []
    return Page(number=number, width=600, height=800, tables=[table], blocks=blocks, quality=PageQuality(engine="ocr", confidence=0.9))


def test_debris_in_a_column_of_figures_is_read_again_or_marked():
    page = _scan(["Particulars", "2013/14", "2014/15"], [
        ["Demand deposit", "103,051.62", "i"],
        ["Savings deposit", "81,329.20", "ጂመ9ፎከ ."],
        ["Fixed time deposit", "9,671.04", "££ 13,526.92"],
        ["Other", "-", "12.5"],
        ["Total deposit", "194,051.90", "242,497.03"],
    ])
    asked = []

    def read(boxes):
        asked.extend(boxes)
        return ["120,182.52", None, None]

    tables, looked = second_look(page.tables, read)
    assert [row[2] for row in tables[0].grid()][1:] == ["120,182.52", UNREADABLE, "££ 13,526.92", "12.5", "242,497.03"]
    assert [row[1] for row in tables[0].grid()] == [row[1] for row in page.tables[0].grid()]
    assert len(asked) == 3 and looked == {"figures_read_again": 1, "figures_unreadable": 2}


def test_words_and_lost_points_are_not_taken_for_figures():
    page = _scan(["Item", "Supplier", "Growth in %"], [
        ["Chairs", "Haile Trading", "16.6"], ["Desks", "Abay Furniture", "33.8"], ["Lamps", "Tana Lights", "(39.9 x"]])
    tables, looked = second_look(page.tables, lambda boxes: ["399"] * len(boxes))
    grid = tables[0].grid()
    assert [r[1] for r in grid[1:]] == ["Haile Trading", "Abay Furniture", "Tana Lights"]
    assert grid[3][2] == UNREADABLE and looked["figures_unreadable"] == 1


def test_a_point_read_for_a_comma_is_put_right():
    page = _scan(["", "2015"], [["Tax", "(3.933,382,961)"], ["Income", "6,906,264.606"], ["Rate", "4.8"], ["Price", "1,234.50"]])
    tables, _ = second_look(page.tables, lambda boxes: [None] * len(boxes))
    assert [r[1] for r in tables[0].grid()][1:] == ["(3,933,382,961)", "6,906,264,606", "4.8", "1,234.50"]


def test_an_invented_minus_goes_when_the_amount_stands_without_it_elsewhere():
    highlights = _scan(["Mn Birr", "2013/14"], [["Net profit", "- 6,890"], ["Loss abroad", "- 1,250"], ["Growth", "- 27"], ["Fees", "- 3,333"]])
    statement = _scan(["Birr", "2014"], [["Profit for the year", "6,889,699,330"], ["Loss abroad", "(1,250,300,111)"]], number=2)
    assert drop_false_minus([highlights, statement]) == 1
    assert [r[1] for r in highlights.tables[0].grid()][1:] == ["6,890", "- 1,250", "- 27", "- 3,333"]


@pytest.mark.skipif(shutil.which("tesseract") is None, reason="needs Tesseract")
def test_light_figures_on_a_coloured_scan_are_read(tmp_path):
    from PIL import Image, ImageDraw, ImageFont

    k = 200 / 72
    picture = Image.new("RGB", (int(400 * k), int(120 * k)), (240, 225, 170))
    draw = ImageDraw.Draw(picture)
    boxes = []
    for i, figure in enumerate(["108,787.58", "(4,884)"]):
        x, y = 60 * k, (30 + 30 * i) * k
        draw.text((x, y), figure, font=ImageFont.load_default(26), fill=(165, 145, 100))
        b = draw.textbbox((x, y), figure, font=ImageFont.load_default(26))
        boxes.append(BBox(x0=b[0] / k, top=b[1] / k, x1=b[2] / k, bottom=b[3] / k))
    boxes.append(BBox(x0=250, top=30, x1=300, bottom=42))  # nothing is printed here
    picture.save(tmp_path / "scan.pdf", "PDF", resolution=200)
    assert figure_reader(tmp_path / "scan.pdf", 1)(boxes) == ["108,787.58", "(4,884)", None]


def test_an_unreadable_figure_never_becomes_a_fact():
    page = _scan(["Mn Birr", "2013/14"], [["Net profit", UNREADABLE], ["Income", "17,797"]])
    model = DocumentModel(doc_id="d", file_name="s.pdf", sha256="s", page_count=1, pages=[page])
    assert [f.value for f in facts_from_model(model, doc_id="d")] == [17_797]
