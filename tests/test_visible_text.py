"""Text a PDF carries but does not show (clipped, or off the page) is not read."""

from __future__ import annotations

import pdfplumber
import pytest
from reportlab.pdfgen.canvas import Canvas

from src.document import extract as ex
from src.document.model import BBox, Block, BlockType, Table, TableCell
from src.document.text_layer import analyse_page, read_words


def _draw(path, draw, *, rotate=0, crop=None):
    c = Canvas(str(path), pagesize=(400, 500))
    if rotate:
        c.setPageRotation(rotate)
    if crop:
        c.setCropBox(crop)
    c.setFont("Helvetica", 11)
    draw(c)
    c.save()
    return path


def _clip(c, x, y, w, h):
    p = c.beginPath()
    p.rect(x, y, w, h)
    c.clipPath(p, stroke=0, fill=0)


def _clipped(c):
    c.drawString(50, 400, "Gross premium 2,010,140,524")
    c.saveState()
    _clip(c, 40, 100, 300, 50)
    c.drawString(50, 120, "Inside the frame")
    c.drawString(50, 380, "Notice of the 7th meeting 2021/22")
    c.restoreState()
    c.drawString(50, 360, "After the frame")


def _text(path):
    with pdfplumber.open(path) as pdf:
        tl = analyse_page(pdf.pages[0])
    return " ".join(w.text for w in tl.words), tl.checks["hidden_chars"]


@pytest.mark.parametrize("rotate", [0, 90, 180, 270])
def test_clipped_text_is_left_out_and_the_rest_kept(tmp_path, rotate):
    text, hidden = _text(_draw(tmp_path / "a.pdf", _clipped, rotate=rotate))
    assert hidden == len("Notice of the 7th meeting 2021/22".replace(" ", ""))
    if rotate == 0:  # a page on its side is read, but not in this order
        assert sorted(text.split()) == sorted("Gross premium 2,010,140,524 After the frame Inside the frame".split())


def test_clips_nest_and_forms_keep_the_clip_they_are_placed_in(tmp_path):
    def draw(c):
        c.beginForm("stamp", 0, 0, 200, 20)
        c.setFont("Helvetica", 11)
        c.drawString(5, 5, "Stamp")
        c.drawString(5, 60, "Beyondform")
        c.endForm()
        c.doForm("stamp")  # shown at the bottom left
        c.saveState()
        _clip(c, 40, 100, 300, 300)
        _clip(c, 40, 300, 300, 300)  # only y 300 to 400 is left
        c.drawString(50, 350, "Bothclips")
        c.drawString(50, 200, "Firstonly")
        c.drawString(50, 450, "Secondonly")
        c.saveState()
        c.translate(50, 420)
        c.doForm("stamp")
        c.restoreState()
        c.restoreState()

    text, _ = _text(_draw(tmp_path / "b.pdf", draw))
    assert text.split() == ["Bothclips", "Stamp"]


@pytest.mark.parametrize("box", [(0, 0, 400, 500), (0, 500, 400, 0), (400, 0, 0, 500)])
def test_a_form_box_may_name_its_corners_in_any_order(tmp_path, box):
    """Running headers of real reports sit in a form with the box [0, height, width, 0]."""

    def draw(c):
        c.beginForm("header", *box)
        c.setFont("Helvetica", 11)
        c.drawString(50, 480, "Annual report")
        c.drawString(50, 20, "Page 24")
        c.endForm()
        c.doForm("header")

    assert _text(_draw(tmp_path / "f.pdf", draw)) == ("Annual report Page 24", 0)


def test_a_form_box_away_from_the_corner_follows_the_scale_it_is_placed_at(tmp_path):
    def draw(c):
        c.beginForm("chart", 200, 600, 460, 700)  # drawn at half size: x 100 to 230, y 300 to 350
        c.setFont("Helvetica", 20)
        c.drawString(210, 610, "22.1")
        c.drawString(210, 400, "Below")
        c.endForm()
        c.saveState()
        c.scale(0.5, 0.5)
        c.doForm("chart")
        c.restoreState()

    assert _text(_draw(tmp_path / "g.pdf", draw)) == ("22.1", 5)


def test_text_outside_the_crop_box_is_left_out(tmp_path):
    def draw(c):
        c.drawString(100, 250, "Shown")
        c.drawString(100, 480, "Printersmark")

    assert _text(_draw(tmp_path / "c.pdf", draw, crop=(50, 50, 350, 450)))[0] == "Shown"


def test_the_invisible_text_layer_of_a_scan_is_kept(tmp_path):
    def draw(c):
        t = c.beginText(50, 300)
        t.setTextRenderMode(3)  # how scanners add searchable text over the picture
        t.textOut("Searchable scan")
        c.drawText(t)

    assert _text(_draw(tmp_path / "d.pdf", draw)) == ("Searchable scan", 0)


def test_a_page_without_clipping_reads_as_before(tmp_path):
    path = _draw(tmp_path / "e.pdf", lambda c: [c.drawString(50, 400 - 20 * i, f"Row {i} 1,{i}00") for i in range(5)])
    with pdfplumber.open(path) as plain, pdfplumber.open(path) as checked:
        before = read_words(plain.pages[0])
        assert analyse_page(checked.pages[0]).words == before


def test_what_docling_read_from_hidden_text_is_dropped(tmp_path):
    with pdfplumber.open(_draw(tmp_path / "f.pdf", _clipped)) as pdf:
        tl = analyse_page(pdf.pages[0])
    hidden_box = BBox(x0=45, top=108, x1=300, bottom=124)
    shown_box = BBox(x0=45, top=88, x1=300, bottom=104)
    ghost = Block(block_id="b0", type=BlockType.HEADING, text="Notice of the 7th meeting", bbox=hidden_box)
    assert ex._reread(ghost, tl) is None
    assert ex._reread(ghost.model_copy(update={"bbox": shown_box}), tl).text == "Gross premium 2,010,140,524"
    cells = [TableCell(row=0, col=0, text="2021/22", bbox=hidden_box), TableCell(row=1, col=0, text="x", bbox=shown_box)]
    table, _ = ex._reread_table(Table(table_id="t", n_rows=2, n_cols=1, cells=cells), tl)
    assert [c.text for c in table.cells] == ["", "Gross premium 2,010,140,524"]
