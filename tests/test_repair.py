"""Tables mended from the page: lost labels, unreadable scan figures, invented minus signs."""

from __future__ import annotations

import shutil

import pytest

from src.document.model import BBox, Block, BlockType, DocumentModel, Page, PageQuality, Table, TableCell
from src.document.repair import (
    UNREADABLE,
    attach_captions,
    drop_false_minus,
    figure_reader,
    recover_labels,
    second_look,
    split_run_together,
)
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
        ["Fixed time deposit", "9,671.04", "mm 13,526.92"],
        ["Other", "-", "12.5"],
        ["Total deposit", "194,051.90", "242,497.03"],
    ])
    asked = []

    def read(boxes):
        asked.extend(boxes)
        return ["120,182.52", None, None]

    tables, looked = second_look(page.tables, read)
    assert [row[2] for row in tables[0].grid()][1:] == ["120,182.52", UNREADABLE, "mm 13,526.92", "12.5", "242,497.03"]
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


def test_words_in_a_column_of_figures_stay():
    page = _scan(["1. Chairs", "", "", ""], [
        ["Customer", "Qty", "Unit Price (ETB)", "Amount (ETB)"],  # the real heading, read as a row
        ["2. Chairs", "2", "8,750.00", "17,500.00"],
        ["3. Lamps", "1", "950.00", "950.00"],
        ["", "", "Sub-total", "18,450.00"],
        ["", "", "Tax", "2,767.50"],
        ["Balance", "", "Balance carried forward", "8 (d)"],
    ])
    tables, looked = second_look(page.tables, lambda boxes: [None] * len(boxes))
    assert tables[0].grid() == page.tables[0].grid() and not looked.get("figures_unreadable")


def test_a_space_after_the_comma_is_closed_without_reading_again():
    page = _scan(["", "2015"], [["Deposits", "2,578, 186,630"], ["Loans", "10,539, 959,203"], ["Total", "13,118,145,833"]])
    tables, _ = second_look(page.tables, lambda boxes: pytest.fail("nothing to look at"))
    assert [r[1] for r in tables[0].grid()][1:3] == ["2,578,186,630", "10,539,959,203"]


MARKED = [
    # text on the scan's first reading, what may stand there when the second reading sees nothing
    ("_33,085.405", "33,085,405"), ("| 9,949 |", "9,949"), ("7:127,568", "7,127,568"), ("5;738,040", "5,738,040"),
    ("{47,980}", "(47,980)"), ("11,527,708 $$ 1,527,708 |", "11,527,708 $$ 1,527,708 |"),
    ("76,864,", UNREADABLE), ("1,522.", UNREADABLE), ("$2,091,313", UNREADABLE), ("§,211,996,905", UNREADABLE),
    ("1:300", UNREADABLE), (", 496,557", UNREADABLE), ("51.", UNREADABLE), ("| 3561", UNREADABLE),
    ("33. 662", UNREADABLE), ("| 33,097)409 |", UNREADABLE), ("(908,398,896", "(908,398,896"),
]


def test_a_mark_that_touches_the_digits_is_never_just_removed():
    clean = [["Cash", "46,021,291"], ["Loans", "1,204,993"], ["Fees", "12,870,111"], ["Tax", "9,410,225"]]
    page = _scan(["", "Birr'000"], [["Row", text] for text, _ in MARKED] + clean)
    tables, looked = second_look(page.tables, lambda boxes: [None] * len(boxes))
    assert [r[1] for r in tables[0].grid()][1:] == [kept for _, kept in MARKED] + [r[1] for r in clean]
    assert looked == {"figures_read_again": 0, "figures_unreadable": 12}  # with the two kept as they were read
    tables, _ = second_look(page.tables, lambda boxes: ["76,864,454"] * len(boxes))
    assert {r[1] for r in tables[0].grid()[1:18]} == {"76,864,454"}  # the second reading comes first


def test_two_rows_in_one_cell_are_not_replaced_by_one_figure():
    page = _scan(["", "Birr'000"], [["Cash", "33,097,400 1,685)"], ["Loans", "1,204,993"], ["Fees", "12,870,111"]])
    assert second_look(page.tables, lambda boxes: ["39,097,400"] * len(boxes))[0][0].grid()[1][1] == "33,097,400 1,685)"


def test_a_dollar_sign_stays_where_the_table_prints_dollars():
    rows = [["Hosting", "$1,200.00"], ["Support", "300.00"], ["Travel", "80.00"], ["Fees", "10.00"], ["Total", "$1,590.00"]]
    for head in ("Amount", "Amount (USD)"):
        page = _scan(["", head], rows)
        assert second_look(page.tables, lambda boxes: ["51,200.00"] * len(boxes)) == (page.tables, {})


def test_a_figure_without_its_commas_is_read_again():
    page = _scan(["Mn Birr", "2013/14"], [
        ["Income", "17,797"], ["Interest", "1997"], ["Assets", "244,128"], ["Loans", "200,980"], ["Profit", "127703"]])
    tables, looked = second_look(page.tables, lambda boxes: ["11,997", None])
    assert [r[1] for r in tables[0].grid()][1:] == ["17,797", "11,997", "244,128", "200,980", UNREADABLE]
    years = _scan(["Founded", "Year"], [["Bank A", "1994"], ["Bank B", "1997"], ["Bank C", "2008"]])
    assert second_look(years.tables, lambda boxes: pytest.fail("years have no commas")) == (years.tables, {})


def test_the_second_look_reaches_to_the_next_column():
    page = _scan(["Particulars", "2014", "2015"], [["Cash", "i", "12"], ["Loans", "15", "18"], ["Total", "16", "19"]])
    boxes = []
    second_look(page.tables, lambda b: boxes.extend(b) or [None])
    assert boxes[0].x0 <= 100 - 25 or boxes[0].x0 >= 44  # from beside the label ...
    assert 165 <= boxes[0].x1 < 200  # ... to just before the next column


def test_figures_run_together_go_back_to_their_columns():
    rows = [["1,200", "3,400,000"], ["55", "18,000"], ["7,100", "920,500"], ["", "3,896,676 1,685,836,104"]]
    cells, words = [], []
    for r, row in enumerate(rows):
        for c, text in enumerate(row):
            for i, part in enumerate(text.split()):
                right = 200 + 100 * (c if len(text.split()) == 1 else i)
                words.append(Word(part, right - 5 * len(part), 16 * r, right, 16 * r + 8, 8.0, False))
            if text:
                x0 = 210 if c and len(text) < 12 else 110
                cells.append(TableCell(row=r, col=c, text=text, bbox=BBox(x0=x0, top=16 * r, x1=200 + 100 * c, bottom=16 * r + 8)))
    table = Table(table_id="p1-t0", n_rows=4, n_cols=2, cells=cells)
    tl = TextLayerPage(words=words, lines=[], char_count=99, body_size=8.0, checks={})
    assert split_run_together(table, tl).grid()[3] == ["3,896,676", "1,685,836,104"]


def _statement(rows):
    """Rows of (text, column, right edge) words; ``wide`` cells take every word given to their column."""
    cells, words = [], []
    for r, row in enumerate(rows):
        for col, parts in row.items():
            own = [Word(t, right - 5 * len(t), 16 * r, right, 16 * r + 8, 8.0, False) for t, right in parts]
            words += own
            cells.append(TableCell(row=r, col=col, text=" ".join(w.text for w in own), bbox=BBox(
                x0=min(w.x0 for w in own), top=16 * r, x1=max(w.x1 for w in own), bottom=16 * r + 8)))
    n_cols = max(c.col for c in cells) + 1
    return Table(table_id="p1-t0", n_rows=len(rows), n_cols=n_cols, cells=cells), TextLayerPage(
        words=words, lines=[], char_count=99, body_size=8.0, checks={})


def test_an_amount_or_dash_in_the_label_goes_to_its_empty_column():
    normal = [{0: [("Cash", 60)], 1: [(f"1,{i}00,200", 200)], 2: [(f"3,{i}00,000", 300)]} for i in range(3)]
    table, tl = _statement(normal + [
        {0: [("Balance", 60), ("2023", 90), ("1,617,682,246", 200)], 2: [("9,973,000", 300)]},
        {0: [("Retrocession", 70), ("-", 190)], 2: [("452,784", 300)]},
        {0: [("Laptop,", 60), ("16", 75), ("GB", 90)], 2: [("452,784", 300)]},
    ])
    grid = split_run_together(table, tl).grid()
    assert grid[3] == ["Balance 2023", "1,617,682,246", "9,973,000"]
    assert grid[4] == ["Retrocession", "-", "452,784"]
    assert grid[5] == ["Laptop, 16 GB", "", "452,784"] and grid[0] == table.grid()[0]


def test_two_figures_around_a_cell_that_has_its_own():
    normal = [{0: [("Cash", 60)], 1: [("1,100,200", 200)], 2: [("55,000", 300)], 3: [("3,100,000", 400)]} for _ in range(3)]
    table, tl = _statement(normal + [
        {0: [("Total", 60)], 1: [("46,021,291", 200), ("49,728,302", 400)], 2: [("3,707,011", 300)]}])
    assert split_run_together(table, tl).grid()[3] == ["Total", "46,021,291", "3,707,011", "49,728,302"]


def test_a_caption_right_above_a_table_becomes_its_own():
    def table(i, top):
        return Table(table_id=f"p1-t{i}", n_rows=1, n_cols=1, cells=[], bbox=BBox(x0=60, top=top, x1=500, bottom=top + 100))

    blocks = [
        Block(block_id="p1-b0", type=BlockType.CAPTION, text="Table 6: Industry's performance", bbox=BBox(x0=68, top=395, x1=269, bottom=405)),
        Block(block_id="p1-b1", type=BlockType.TEXT, text="Table 5: Risks", bbox=BBox(x0=68, top=80, x1=269, bottom=90)),
        Block(block_id="p1-b2", type=BlockType.TEXT, text="The industry grew.", bbox=BBox(x0=68, top=585, x1=269, bottom=595)),
    ]
    out, blocks = attach_captions([table(0, 100), table(1, 418), table(2, 600)], blocks)
    assert blocks[1].type is BlockType.CAPTION  # so that it is printed once, above its table
    assert [t.caption for t in out] == ["Table 5: Risks", "Table 6: Industry's performance", ""]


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


@pytest.mark.skipif(shutil.which("tesseract") is None, reason="needs Tesseract")
def test_a_figure_cut_by_the_box_is_not_accepted(tmp_path):
    """Half a figure that ends after a group of three looks like a whole one."""
    from PIL import Image, ImageDraw, ImageFont

    k = 200 / 72
    picture = Image.new("RGB", (int(400 * k), int(80 * k)), "white")
    draw = ImageDraw.Draw(picture)
    font = ImageFont.load_default(26)
    draw.text((60 * k, 30 * k), "78,802,498,176", font=font, fill="black")
    whole = draw.textbbox((60 * k, 30 * k), "78,802,498,176", font=font)
    cut = draw.textbbox((60 * k, 30 * k), "78,802,498", font=font)
    picture.save(tmp_path / "scan.pdf", "PDF", resolution=200)
    boxes = [BBox(x0=b[0] / k, top=b[1] / k, x1=b[2] / k, bottom=b[3] / k) for b in (whole, cut)]
    assert figure_reader(tmp_path / "scan.pdf", 1)(boxes) == ["78,802,498,176", None]


@pytest.mark.skipif(shutil.which("tesseract") is None, reason="needs Tesseract")
def test_the_next_columns_shading_is_not_part_of_a_figure(tmp_path):
    from PIL import Image, ImageDraw, ImageFont

    k = 200 / 72
    picture = Image.new("RGB", (int(400 * k), int(80 * k)), (240, 225, 170))
    draw = ImageDraw.Draw(picture)
    draw.rectangle((int(150 * k), 0, int(170 * k), picture.height), fill=(120, 80, 150))  # another column begins
    font = ImageFont.load_default(26)
    draw.text((70 * k, 30 * k), "108,787.58", font=font, fill=(120, 95, 60))
    b = draw.textbbox((70 * k, 30 * k), "108,787.58", font=font)
    picture.save(tmp_path / "scan.pdf", "PDF", resolution=200)
    box = BBox(x0=b[0] / k - 8, top=b[1] / k, x1=155, bottom=b[3] / k)
    assert figure_reader(tmp_path / "scan.pdf", 1)([box]) == ["108,787.58"]


def test_an_unreadable_figure_never_becomes_a_fact():
    page = _scan(["Mn Birr", "2013/14"], [["Net profit", UNREADABLE], ["Income", "17,797"]])
    model = DocumentModel(doc_id="d", file_name="s.pdf", sha256="s", page_count=1, pages=[page])
    assert [f.value for f in facts_from_model(model, doc_id="d")] == [17_797]
