"""Mend what the layout and OCR engines get wrong in tables, using the page itself.

* ``recover_labels``  a table found without its label column: the labels are on the
  page as loose lines beside it, one per row, and go back into the table
* ``split_run_together`` two figures in one cell beside an empty one: each goes back to
  the column it stands in
* ``second_look``     figures a scan's OCR read as debris ("mm 220", "OSX)", "- 6,890"):
  the cell is cut out of the page, cleaned and read again on its own, twice; what
  still cannot be read is marked ``[unreadable]`` instead of looking like a value
* ``drop_false_minus`` a minus sign OCR invented, when the same amount stands without
  it elsewhere in the document
"""

from __future__ import annotations

import io
import logging
import os
import re
import statistics
import subprocess
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from src.document.model import UNREADABLE, BBox, Block, BlockType, Page, Table, TableCell
from src.document.text_layer import TextLayerPage, Word, _y_lines, join_words, text_in_box, words_by_cell
from src.facts.numbers import find_numbers, looks_like_year, parse_cell, scale_and_currency

logger = logging.getLogger("docmind.document")

ROOM = 30.0  # points to look beyond a column's boxes, up to the next column
MAX_SECOND_LOOKS = 60  # cells per page; more than that is a picture, not a table

_LETTER = re.compile(r"[^\W\d_]")
_NOTHING = re.compile(r"^\W*(?:nil|n/?a|none)?\W*$", re.IGNORECASE)  # a dash, a dot, "nil"
_LOOSE_MINUS = re.compile(r"^\s*[-–—]\s+(?=\(?\d)")
_FIGURE = re.compile(r"\(?-?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?\)?%?")
_NOTE_REF = re.compile(r"^\d{1,2}\s?(?:\(\w{1,3}\)|[a-z])?$")  # "8 (d)"
_POINT_FOR_COMMA = re.compile(r"^\(?-?\d{1,3}(?:[.,]\d{3}){2,}\)?$")  # "(5.083,478,749)", "6,906,264.606"
_FIGURE_HEADER = re.compile(r"(?:19|20)\d{2}|%|\b(?:birr|etb|usd|amount|total|value|price)\b", re.IGNORECASE)


def _is_figure(text: str) -> bool:
    return parse_cell(text) is not None


# --- a table without its label column ---------------------------------------------------


def recover_labels(table: Table, blocks: list[Block], tl: TextLayerPage | None) -> tuple[Table, list[Block]]:
    """Give a table of bare numbers the labels printed to its left, row by row.

    Only when no column holds words and the lines beside the table stand at the
    height of its rows; otherwise both come back unchanged.
    """
    same = (table, blocks)
    if tl is None or table.bbox is None or table.n_rows < 3:
        return same
    n_head = table.header_rows()
    body = [c for c in table.cells if c.row >= n_head and c.text.strip()]
    if not body or sum(1 for c in body if _LETTER.search(c.text)) > 0.1 * len(body):
        return same
    rows: dict[int, tuple[float, float]] = {}
    for c in table.cells:
        if c.bbox is not None and c.row_span == 1:
            top, bottom = rows.get(c.row, (c.bbox.top, c.bbox.bottom))
            rows[c.row] = (min(top, c.bbox.top), max(bottom, c.bbox.bottom))
    body_rows = [r for r in rows if r >= n_head]
    if len(body_rows) < 2:
        return same
    first, last = min(t for t, _ in rows.values()), max(b for _, b in rows.values())
    left = min((c.bbox.x0 for c in table.cells if c.bbox is not None), default=table.bbox.x0)
    beside = [w for w in tl.words if w.x1 <= left + 1 and first - 4 <= w.cy <= last + 4]
    lines = _y_lines(beside)
    placed: dict[int, list[list[Word]]] = {}
    aligned = 0
    above: int | None = None
    for ln in lines:
        middle = statistics.mean(w.cy for w in ln)
        row = min(rows, key=lambda r: abs(sum(rows[r]) / 2 - middle))
        if abs(sum(rows[row]) / 2 - middle) <= 4.0:
            aligned += 1
            above = row
        elif above is None:  # words above the first row belong to something else
            return same
        else:
            row = above  # the second line of a long label
        placed.setdefault(row, []).append(ln)
    if not lines or aligned < 0.75 * len(lines) or sum(1 for r in body_rows if r in placed) < 0.7 * len(body_rows):
        return same
    if not any(_LETTER.search(w.text) for w in beside) or statistics.median(len(ln) for ln in lines) > 10:
        return same  # figures, or running text of a column beside the table

    cells = [c.model_copy(update={"col": c.col + 1}) for c in table.cells]
    for row, lns in placed.items():
        words = [w for ln in lns for w in ln]
        box = BBox(x0=min(w.x0 for w in words), top=min(w.top for w in words),
                   x1=max(w.x1 for w in words), bottom=max(w.bottom for w in words))
        cells.append(TableCell(row=row, col=0, text=" ".join(w.text for w in words), bbox=box,
                               is_header=row < n_head, text_source="text_layer"))
    cells.sort(key=lambda c: (c.row, c.col))
    x0 = min(w.x0 for w in beside)
    mended = table.model_copy(update={
        "cells": cells, "n_cols": table.n_cols + 1,
        "bbox": table.bbox.model_copy(update={"x0": min(x0, table.bbox.x0)}),
    })
    taken = {id(w) for w in beside}
    rest = [w for w in tl.words if id(w) not in taken]
    kept: list[Block] = []
    for b in blocks:
        if b.type is BlockType.TABLE:
            kept.append(b.model_copy(update={"bbox": mended.bbox}) if b.text == table.table_id else b)
        elif b.bbox is None or not any(b.bbox.contains_point(w.cx, w.cy, 1.5) for w in beside):
            kept.append(b)
        elif text := text_in_box(rest, b.bbox):
            kept.append(b.model_copy(update={"text": text}))
    return mended, kept


_TABLE_TITLE = re.compile(r"^\s*(?:Table|ሰንጠረዥ)\s*\d", re.IGNORECASE)


def attach_captions(tables: list[Table], blocks: list[Block]) -> tuple[list[Table], list[Block]]:
    """Give a table the caption printed right above it, when the engine did not link the two.

    "Industry's performance" is what tells its premium from the company's own.
    """
    used = {" ".join(t.caption.split()) for t in tables if t.caption}
    out, blocks = [], list(blocks)
    for t in tables:
        if t.caption or t.bbox is None:
            out.append(t)
            continue
        near = [
            b for b in blocks
            if b.bbox is not None and b.text.strip() and len(b.text) <= 250 and " ".join(b.text.split()) not in used
            and (b.type is BlockType.CAPTION or (b.type is BlockType.TEXT and _TABLE_TITLE.match(b.text)))
            and -4 <= t.bbox.top - b.bbox.bottom <= 40 and b.bbox.x0 < t.bbox.x1 and b.bbox.x1 > t.bbox.x0
        ]
        if near:
            best = min(near, key=lambda b: t.bbox.top - b.bbox.bottom)
            used.add(" ".join(best.text.split()))
            t = t.model_copy(update={"caption": best.text.strip()})
            blocks[blocks.index(best)] = best.model_copy(update={"type": BlockType.CAPTION})  # printed once
        out.append(t)
    return out, blocks


def split_run_together(table: Table, tl: TextLayerPage | None) -> Table:
    """Figures the engine left in the wrong cell go to the empty one of the column they stand in.

    "3,896,676 1,685,836,104" in the last column with nothing in the one before; "Total assets
    3,517,877,156" in the label column with nothing beside it.
    """
    if tl is None or table.n_rows < 4:
        return table
    n_head = table.header_rows()
    edges: dict[int, float] = {}  # where a column's figures end (they are set flush right)
    for col in range(table.n_cols):
        ends = [c.bbox.x1 for c in table.cells
                if c.col == col and c.row >= n_head and c.bbox is not None and c.col_span == 1 and _is_figure(c.text)]
        if len(ends) >= 3:
            edges[col] = statistics.median(ends)
    if not edges:
        return table
    filled = {(c.row, c.col) for c in table.cells if c.text.strip()}
    own = words_by_cell(tl.words, [c.bbox for c in table.cells])
    cells: list[TableCell] = []
    moved: list[TableCell] = []
    for c, words in zip(table.cells, own):
        out = [] if c.row < n_head or len(words) < 2 or join_words(words) != c.text else _strays(c, words, edges, filled)
        if not out:
            cells.append(c)
            continue
        stay = [w for w in words if not any(w is s for s, _ in out)]
        cells.append(c.model_copy(update={"text": join_words(stay)}))
        for w, col in out:
            moved.append(c.model_copy(update={"col": col, "text": w.text, "is_header": False,
                                              "bbox": BBox(x0=w.x0, top=w.top, x1=w.x1, bottom=w.bottom)}))
            filled.add((c.row, col))
    if not moved:
        return table
    new = {(c.row, c.col) for c in moved}
    cells = [c for c in cells if (c.row, c.col) not in new] + moved  # an empty cell may stand there already
    return table.model_copy(update={"cells": sorted(cells, key=lambda c: (c.row, c.col))})


def _strays(cell: TableCell, words: list[Word], edges: dict[int, float], filled: set[tuple[int, int]]) -> list[tuple[Word, int]]:
    """The figures of a cell that stand in another, empty column: (word, that column)."""
    if any(_LETTER.search(w.text) for w in words):  # a label: only amounts and dashes printed after its words
        out = []
        for w in words:
            line = [o for o in words if abs(o.top - w.top) <= 3 and _LETTER.search(o.text)]
            amount = re.search(r"\d,\d{3}", w.text) and _is_figure(w.text) or w.text in ("-", "–", "—")
            if amount and all(o.x1 <= w.x0 for o in line):
                col = min(edges, key=lambda k: abs(edges[k] - w.x1))
                if col > cell.col and abs(edges[col] - w.x1) <= 25 and (cell.row, col) not in filled:
                    out.append((w, col))
        return out if len({k for _, k in out}) == len(out) else []
    if cell.col not in edges or not all(_is_figure(w.text) for w in words):
        return []
    home = [min(edges, key=lambda k: abs(edges[k] - w.x1)) for w in words]
    if any(abs(edges[k] - w.x1) > 25 for w, k in zip(words, home)) or cell.col not in home or len(set(home)) != len(home):
        return []
    out = [(w, k) for w, k in zip(words, home) if k != cell.col]
    return [] if any((cell.row, k) in filled for _, k in out) else out


# --- figures a scan could not read -------------------------------------------------------

Reader = Callable[[list[BBox]], list[str | None]]


def _figure_columns(table: Table) -> set[int]:
    """Columns that hold figures: by their heading or by what could be read in them."""
    n_head = max(1, table.header_rows())
    grid = table.grid()
    out = set()
    for col in range(table.n_cols):
        body = [row[col] for row in grid[n_head:] if not _NOTHING.match(row[col])]
        figures = sum(1 for v in body if _is_figure(v))
        words = sum(1 for v in body if len(re.findall(r"[A-Za-z]{4,}", v)) >= 2)
        heading = " ".join(row[col] for row in grid[:n_head])
        if body and words <= 0.2 * len(body) and (
            figures >= 0.4 * len(body) or (figures >= 1 and _FIGURE_HEADER.search(heading))
        ):
            out.add(col)
    return out


def _has_words(text: str) -> bool:
    """Real words ("Total payable", "Balance at 30 June"), not the debris of a figure ("are", "OSX)")."""
    words = [w for w in re.findall(r"[A-Za-z]{3,}", text) if re.search(r"[aeiouyAEIOUY]", w)]
    return any(len(w) >= 5 for w in words) or len(words) >= 2


def _doubtful(text: str) -> bool:
    """Not one clean figure, not two figures of neighbouring rows read together, and no words."""
    if _LOOSE_MINUS.match(text):
        return True
    if _is_figure(text) or _NOTHING.match(text) or text == UNREADABLE or _NOTE_REF.match(text):
        return False
    if _has_words(text) and not re.search(r"\d", text):
        return False
    return _FIGURE.sub("", text).strip() != "" or not _FIGURE.search(text)


def _misprinted(text: str, style: tuple[bool, bool]) -> bool:
    """A clean-looking figure that cannot be right among its column's others.

    ``style``: the column groups thousands with commas; and its figures are all long.
    """
    grouped, long = style
    digits = re.sub(r"\D", "", text)
    if not _is_figure(text) or "%" in text:
        return False
    if grouped and re.search(r"\d{4}", text):
        return True  # "1997" and "127703" among "244,128" and "305,075"
    return long and len(digits) <= 2 and "." not in text  # "1" among amounts in full


def _column_style(table: Table, col: int, n_head: int) -> tuple[bool, bool]:
    texts = [_tidy(c.text) or _marks_off(c.text) or c.text for c in table.cells if c.col == col and c.row >= n_head]
    figures = [t for t in texts if _is_figure(t)]
    big = [t for t in figures if len(re.sub(r"\D", "", t.split(".")[0])) >= 4]
    grouped = sum(1 for t in big if re.search(r"\d,\d{3}", t))
    long = sum(1 for t in figures if len(re.sub(r"\D", "", t)) >= 7)
    return grouped >= 3 and grouped >= 0.6 * len(big), long >= 5 and long >= 0.8 * len(figures)


def _tidy(text: str) -> str | None:
    """The figure when only its separators were misread: "2,578, 186,630", "(5.083,478,749)"."""
    t = re.sub(r"(?<=\d)([.,:;])\s+(?=\d{3}(?!\d))", r"\1", text.strip())
    if "." in t and _POINT_FOR_COMMA.match(t):
        t = t.replace(".", ",")
    if re.fullmatch(r"\(?-?\d{1,3}\.\d{3}\)?", t):
        return None  # "33. 662" is a cut 11,479,662, not 33.662
    return t if t != text.strip() and _is_figure(t) else None


_BRACKETS = str.maketrans("{[]}", "(())")
_MARK = r"(?:[^\w\s()+%.,:;\-–—]|_)+"


def _marks_off(text: str) -> str | None:
    """The figure among marks that cannot be a part of it: "| 9,949 |", "_33,085,405", "7:127,568", "{47,980}".

    A mark that touches the digits is most often a misread digit or the place where the
    figure was cut ("$2,091,313" for 32,091,313, "11,496," for 11,496,557): None.
    """
    t = re.sub(rf"^(?:{_MARK}\s+)+|(?:\s+{_MARK})+$|^_+", "", text.strip().translate(_BRACKETS)).strip()
    t = _tidy(t) or t
    if re.fullmatch(r"\(?-?\d{1,3}(?:[.,:;]\d{3}){2,}\)?", t):
        t = re.sub(r"[.:;]", ",", t)
    return t if _FIGURE.fullmatch(t) and _is_figure(t) and len(re.sub(r"\D", "", t)) >= 4 else None


def _amount_apart(text: str) -> bool:
    """Does an amount stand on its own between the debris ("11,527,708 $$ 1,527,708 |")? Not in ", 496,557": it was cut."""
    if re.search(r"(?:^|\s)[.,:;]+(?:\s|$)", text.strip()):
        return False
    return any(_FIGURE.fullmatch(w) and len(re.sub(r"\D", "", w)) >= 4 and not looks_like_year(n)
               for w in text.split() if (n := parse_cell(w)) is not None)


def _false_signs(table: Table, n_head: int) -> set[int]:
    """Cells whose "$" is a misread digit: the only one in a table of figures without, or in one of another currency."""
    figures = [(i, c, parse_cell(c.text)) for i, c in enumerate(table.cells) if c.row >= n_head]
    signed = [(i, c, n) for i, c, n in figures if n is not None and c.text.strip()[0] in "$£€"]
    if not signed:
        return set()
    named = scale_and_currency(" ".join([table.caption, *(c.text for c in table.cells if c.row < n_head)]))[1]
    return {
        i for i, c, n in signed
        if (n.currency != named if named else len(signed) == 1)
        and sum(1 for _, o, m in figures if o.col == c.col and m is not None and not m.currency) >= 3
    }


def _expects_point(cell: TableCell, table: Table) -> bool:
    if re.search(r"\d\.\d", _marks_off(cell.text) or cell.text):
        return True
    column = [c.text for c in table.cells if c.col == cell.col and c is not cell and _is_figure(c.text)]
    return sum(1 for t in column if re.search(r"\d\.\d", t)) > 0.5 * len(column)


def second_look(page_tables: list[Table], read: Reader) -> tuple[list[Table], dict]:
    """Read the doubtful figures of a scanned page again, one cell at a time."""
    targets: list[tuple[int, int, BBox]] = []  # table, cell, where to look
    fixes: dict[tuple[int, int], str] = {}
    otherwise: dict[tuple[int, int], str] = {}
    for ti, table in enumerate(page_tables):
        columns = _figure_columns(table)
        if not columns:
            continue
        n_head = max(1, table.header_rows())
        spans = {}
        for col in range(table.n_cols):
            boxes = [c.bbox for c in table.cells if c.col == col and c.col_span == 1 and c.row >= n_head and c.bbox]
            if boxes:
                spans[col] = (min(b.x0 for b in boxes), max(b.x1 for b in boxes))
        signs = _false_signs(table, n_head)
        styles = {col: _column_style(table, col, n_head) for col in columns}
        rows: dict[int, list[TableCell]] = {}
        for c in table.cells:
            if c.text.strip():
                rows.setdefault(c.row, []).append(c)
        for ci, c in enumerate(table.cells):
            if c.row < n_head or c.col not in columns or not c.text.strip():
                continue
            row = rows[c.row]
            if not any(_is_figure(o.text) or _tidy(o.text) for o in row):
                if any(_has_words(o.text) for o in row if o.col in columns):
                    continue  # a second heading row ("Qty | Unit price")
            if c is min(row, key=lambda o: o.col) and _LETTER.search(c.text):
                continue  # the row's label, printed further right ("Sub-total", "Tax")
            if tidy := _tidy(c.text):
                fixes[ti, ci] = tidy
                continue
            half = bool(_FIGURE.fullmatch(c.text.strip())) and not _is_figure(c.text)  # "(908,398,896": a minus half read
            wrong = ci in signs or _misprinted(c.text, styles[c.col])
            if c.bbox is None or not (_doubtful(c.text) or wrong or half):
                continue
            # What stands there if the second look sees nothing: a clean figure, the debris
            # when an amount stands in it, else a plain "not readable".
            clean = None if ci in signs else _marks_off(c.text)
            if wrong or (clean and _misprinted(clean, styles[c.col])):
                otherwise[ti, ci] = UNREADABLE
            else:
                otherwise[ti, ci] = clean or (c.text if half or _amount_apart(c.text) else UNREADABLE)
            # The engine's box may hold only part of the figure: look as far as the next cells
            # and the next columns begin.
            x0, x1 = spans.get(c.col, (c.bbox.x0, c.bbox.x1))
            beside = [o.bbox for o in row if o.bbox is not None and o is not c]
            starts = [spans[k][0] for k in spans if k > c.col and spans[k][0] > c.bbox.x1]
            ends = [spans[k][1] for k in spans if k < c.col and spans[k][1] < c.bbox.x0]
            x1 = min([x1 + ROOM, *(b.x0 - 4 for b in beside if b.x0 >= c.bbox.x1), *(s - 4 for s in starts)])
            x0 = max([x0 - ROOM, *(b.x1 + 4 for b in beside if b.x1 <= c.bbox.x0), *(e + 4 for e in ends)])
            x0, x1 = min(x0, c.bbox.x0), max(x1, c.bbox.x1)
            targets.append((ti, ci, BBox(x0=x0, top=c.bbox.top, x1=x1, bottom=c.bbox.bottom)))
    if not targets and not fixes:
        return page_tables, {}
    out = [t.model_copy(update={"cells": list(t.cells)}) for t in page_tables]
    for (ti, ci), figure in fixes.items():
        out[ti].cells[ci] = out[ti].cells[ci].model_copy(update={"text": figure})
    looked = targets[:MAX_SECOND_LOOKS]
    answers = (read([box for _, _, box in looked]) if looked else []) + [None] * (len(targets) - len(looked))
    found = lost = 0
    for (ti, ci, _), figure in zip(targets, answers):
        c = out[ti].cells[ci]
        if figure and "." not in figure and _expects_point(c, page_tables[ti]):
            figure = None  # "166" where the column prints "16.6": the point was lost
        if figure:
            out[ti].cells[ci] = c.model_copy(update={"text": figure, "text_source": "ocr"})
            found += 1
        elif _LOOSE_MINUS.match(c.text):
            continue  # the digits are clean; drop_false_minus decides about the sign
        else:
            if _has_words(c.text):
                continue
            lost += otherwise[ti, ci] in (UNREADABLE, c.text)
            out[ti].cells[ci] = c.model_copy(update={"text": otherwise[ti, ci]})
    return out, {"figures_read_again": found, "figures_unreadable": lost}


def _clean_crop(image, scale: float):
    """Dark figures on white, whatever the colours of the table: light digits on gold too."""
    import numpy as np
    from PIL import Image, ImageFilter

    pixels = np.asarray(image.convert("RGB"), dtype=np.int16)
    background = np.median(pixels.reshape(-1, 3), axis=0)
    distance = np.abs(pixels - background).max(axis=2)
    top = max(24.0, float(np.percentile(distance, 98)))
    ink = 255 - np.clip(distance / top * 255, 0, 255).astype("uint8")
    clean = Image.fromarray(ink)
    if scale != 1.0:
        clean = clean.resize((max(1, int(clean.width * scale)), max(1, int(clean.height * scale))), Image.LANCZOS)
    framed = Image.new("L", (clean.width + 40, clean.height + 40), 255)
    framed.paste(clean, (20, 20))
    return framed.filter(ImageFilter.SHARPEN)


def _own_shading(crop, margin: int):
    """The part of a crop inside its own column, when the next column is shaded another colour."""
    import numpy as np

    ink = np.asarray(_clean_crop(crop, 1.0))[20:-20, 20:-20]
    solid = (ink < 170).mean(axis=0) > 0.8  # dark from top to bottom: a neighbour's shading, or a rule
    middle = len(solid) // 2
    left = max((i for i in range(middle) if solid[i]), default=None)
    right = min((i for i in range(middle, len(solid)) if solid[i]), default=None)
    x0 = 0 if left is None else left + margin
    x1 = crop.width if right is None else right - margin + 1
    return crop.crop((x0, 0, x1, crop.height)) if x1 - x0 >= 8 else None


def _cut_off(ink, edge: int) -> bool:
    """Does a figure run over the left or right end of the crop? (A rule drawn right across does not count.)"""
    import numpy as np

    dark = np.asarray(ink)[20:-20, 20:-20] < 128
    dark = dark[dark.mean(axis=1) < 0.6]
    return dark.size > 0 and max(dark[:, :edge].any(axis=1).mean(), dark[:, -edge:].any(axis=1).mean()) > 0.12


def _read_figure(image) -> str | None:
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    try:
        done = subprocess.run(
            ["tesseract", "stdin", "stdout", "-l", "eng", "--psm", "7", "-c", "tessedit_char_whitelist=0123456789.,()-%"],
            input=buffer.getvalue(), capture_output=True, timeout=20, env={**os.environ, "OMP_THREAD_LIMIT": "1"},
        )
    except (OSError, subprocess.TimeoutExpired):
        return None
    text = re.sub(r"(?<=[,(])\s+|\s+(?=[,.)%])", "", done.stdout.decode("utf-8", "replace").strip())
    return text if _FIGURE.fullmatch(text) and _is_figure(text) else None


def figure_reader(pdf_path: Path, page_no: int) -> Reader:
    """Read boxes of one page with Tesseract, one line of digits each.

    Every box is read at two sizes and with two margins; a figure counts when the
    sizes agree on it and no other reading contradicts it.
    """

    def read(boxes: list[BBox]) -> list[str | None]:
        import pypdfium2 as pdfium
        from docling.utils.locks import pypdfium2_lock

        dpi = 400
        with pypdfium2_lock:
            doc = pdfium.PdfDocument(str(pdf_path))
            try:
                picture = doc[page_no - 1].render(scale=dpi / 72).to_pil()
            finally:
                doc.close()
        k = dpi / 72

        def one(box: BBox) -> str | None:
            crop = picture.crop((
                max(0, int((box.x0 - 3) * k)), max(0, int((box.top - 1.5) * k)),
                min(picture.width, int((box.x1 + 3) * k)), min(picture.height, int((box.bottom + 1.5) * k)),
            ))
            if crop.width < 8 or crop.height < 8:
                return None
            readings = set()
            for margin in (10, 3):
                part = _own_shading(crop, margin)
                if part is None:
                    continue
                ink = _clean_crop(part, 1.0)
                first = None if _cut_off(ink, edge=max(2, int(k))) else _read_figure(ink)
                if first and first == _read_figure(_clean_crop(part, 0.6)):
                    readings.add(first)
            return readings.pop() if len(readings) == 1 else None

        picture.load()
        with ThreadPoolExecutor(max_workers=min(4, os.cpu_count() or 1)) as pool:
            return list(pool.map(one, boxes))

    return read


# --- a minus sign that is not there ------------------------------------------------------


def drop_false_minus(pages: list[Page]) -> int:
    """``- 6,890`` on a scan becomes ``6,890`` when the document prints that amount without a sign.

    The same amount may stand in another scale (6,889,699,330 for 6,890 million).
    It stays when any page prints it as a negative.
    """
    doubtful = [
        (table, i, c)
        for p in pages if p.quality.engine == "ocr"
        for table in p.tables
        for i, c in enumerate(table.cells)
        if _LOOSE_MINUS.match(c.text) and _is_figure(c.text)
    ]
    if not doubtful:
        return 0
    amounts: list[float] = []
    for p in pages:
        for table in p.tables:
            for c in table.cells:
                if not _LOOSE_MINUS.match(c.text) and (n := parse_cell(c.text)) is not None:
                    amounts.append(n.value)
        for b in p.blocks:
            if b.type is not BlockType.TABLE:
                amounts += [n.value * n.scale for n in find_numbers(b.text)]
    changed = 0
    for table, i, c in doubtful:
        value = abs(parse_cell(c.text).value)
        if value < 100:  # small numbers repeat by chance
            continue
        same = [a for a in amounts if a and any(abs(abs(a) - value * k) <= 0.0005 * value * k for k in (1e-6, 1e-3, 1, 1e3, 1e6))]
        if same and all(a > 0 for a in same):
            table.cells[i] = c.model_copy(update={"text": _LOOSE_MINUS.sub("", c.text)})
            changed += 1
    return changed
