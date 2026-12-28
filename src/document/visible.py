"""Keep only the text a reader can see on a digital page.

Some PDFs carry text that is never shown: a page set from last year's file,
for example, with the old text left behind outside the clipping area. pdfminer
(which pdfplumber reads with) ignores clipping, so that text came out as if it
were printed: false headings, false figures. This module reads the page the same
way and leaves out characters outside the clipping area, the form they belong to
or the page itself.
"""

from __future__ import annotations

import logging

from pdfminer.pdfinterp import PDFPageInterpreter
from pdfminer.utils import apply_matrix_pt, apply_matrix_rect
from pdfplumber.page import PDFPageAggregatorWithMarkedContent

logger = logging.getLogger("docmind.document")

Rect = tuple[float, float, float, float]  # x0, y0, x1, y1 in the page's own space

SLACK = 1.0  # points: a clip drawn tight around its text must not cut it
MIN_VISIBLE = 0.1  # a character with a smaller share of its box showing is hidden


def _intersect(a: Rect | None, b: Rect | None) -> Rect | None:
    if a is None or b is None:
        return a if b is None else b
    return (max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3]))


def _hidden(box: Rect, clip: Rect | None) -> bool:
    if clip is None:
        return False
    x0, y0 = max(box[0], clip[0] - SLACK), max(box[1], clip[1] - SLACK)
    x1, y1 = min(box[2], clip[2] + SLACK), min(box[3], clip[3] + SLACK)
    if x1 < x0 or y1 < y0:
        return True
    area = (box[2] - box[0]) * (box[3] - box[1])
    return area > 0 and (x1 - x0) * (y1 - y0) / area < MIN_VISIBLE


class _Interpreter(PDFPageInterpreter):
    """Follows the clipping path, as the bounding box of what it lets through."""

    inherited: Rect | None = None  # the clip in force where this form was placed

    def init_state(self, ctm) -> None:
        super().init_state(ctm)
        self.graphicstate.clip = self.inherited

    def get_current_state(self):
        ctm, text, graphics = super().get_current_state()
        graphics.clip = self.graphicstate.clip
        return ctm, text, graphics

    def subinterp(self):
        interpreter = super().subinterp()
        interpreter.inherited = self.graphicstate.clip
        return interpreter

    def do_W(self) -> None:
        points = [
            apply_matrix_pt(self.ctm, (segment[i], segment[i + 1]))
            for segment in self.curpath
            for i in range(1, len(segment) - 1, 2)
        ]
        if points:
            xs, ys = zip(*points)
            self.graphicstate.clip = _intersect(self.graphicstate.clip, (min(xs), min(ys), max(xs), max(ys)))

    do_W_a = do_W

    def do_TJ(self, seq) -> None:
        self.device.clip = self.graphicstate.clip  # pdfminer hands the device a copy of the state, without the clip
        super().do_TJ(seq)


class _Device(PDFPageAggregatorWithMarkedContent):
    clip: Rect | None = None  # in force for the text being drawn
    form: Rect | None = None  # the box of the form being drawn: it shows nothing beyond it
    hidden = 0  # characters left out

    def begin_figure(self, name, bbox, matrix) -> None:
        super().begin_figure(name, bbox, matrix)
        self.cur_item.outer = self.form
        # A PDF gives two opposite corners, in any order. pdfminer's own box takes them for
        # corner, width and height: [0, 842, 595, 0], a whole page, comes out with no height.
        x0, y0, x1, y1 = bbox
        corners = (min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1))
        self.form = _intersect(self.form, apply_matrix_rect(self.cur_item.matrix, corners))

    def end_figure(self, name) -> None:
        self.form = self.cur_item.outer
        super().end_figure(name)

    def render_char(self, *args, **kwargs) -> float:
        advance = super().render_char(*args, **kwargs)
        char = self.cur_item._objs[-1]
        if _hidden(char.bbox, _intersect(self.clip, self.form)):
            self.cur_item._objs.pop()
            self.hidden += bool(char.get_text().strip())
        return advance


def _page_area(page_obj) -> Rect | None:
    """The part of the sheet a reader is shown (its crop box), in the page's own space."""
    x0, y0, x1, y1 = page_obj.mediabox
    crop = _intersect(tuple(page_obj.cropbox), (x0, y0, x1, y1))
    if crop[2] - crop[0] < 1 or crop[3] - crop[1] < 1:
        return None  # a broken crop box hides nothing
    ctm = {90: (0, -1, 1, 0, -y0, x1), 180: (-1, 0, 0, -1, x1, y1), 270: (0, 1, -1, 0, y1, -x0)}.get(
        page_obj.rotate, (1, 0, 0, 1, -x0, -y0)
    )
    return apply_matrix_rect(ctm, crop)


def drop_hidden_text(page) -> int:
    """Read a pdfplumber page without its hidden text; returns how many characters were hidden.

    Must run before anything else reads the page. If it fails, the page is read
    by pdfplumber as usual.
    """
    device = _Device(page.pdf.rsrcmgr, pageno=page.page_number, laparams=page.pdf.laparams)
    interpreter = _Interpreter(page.pdf.rsrcmgr, device)
    try:
        interpreter.inherited = _page_area(page.page_obj)
        interpreter.process_page(page.page_obj)
        page._layout = device.get_result()
    except Exception as exc:
        logger.warning("could not check page %s for hidden text: %s", page.page_number, exc)
        return 0
    return device.hidden
