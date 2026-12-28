"""Page-level routing, quality checks and escalation.

Every page is triaged on its own:

* text layer present and clean, no table -> read from the text layer (milliseconds)
* text layer present with a table        -> Docling layout + TableFormer, with every
                                             cell and block re-read from the text layer
* no usable text layer (scan, broken)    -> Docling with Tesseract OCR (amh+eng)
* OCR found nothing or scored low        -> vision model, if configured and the page
                                             is not Ethiopic script; flagged for review

Nothing is dropped silently: every page ends with content or with a flag that
says why it has none, and the per-page ledger records engine, confidence, time
and cost.
"""

from __future__ import annotations

import hashlib
import logging
import re
import statistics
import threading
import time
from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path

import pdfplumber

from src.document import docling_engine
from src.document.model import BBox, Block, BlockType, DocumentModel, Page, PageQuality, Table
from src.document.repair import attach_captions, drop_false_minus, figure_reader, recover_labels, second_look, split_run_together
from src.document.text_layer import (
    TextLayerPage,
    analyse_page,
    blocks_from_lines,
    garbled_ratio,
    join_words,
    looks_like_table_page,
    script_of,
    text_in_box,
    words_by_cell,
)

logger = logging.getLogger("docmind.document")

MIN_TEXT_CHARS = 30
MAX_GARBLED = 0.05
OCR_LOW_CONFIDENCE = 0.5
HEADER_ZONE = 0.07  # top/bottom share of the page where running headers live


def sha256_of(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def _image_coverage(page) -> float:
    area = float(page.width * page.height) or 1.0
    covered = 0.0
    for im in page.images:
        x0, x1 = max(0.0, float(im["x0"])), min(float(page.width), float(im["x1"]))
        t, b = max(0.0, float(im["top"])), min(float(page.height), float(im["bottom"]))
        if x1 > x0 and b > t:
            covered += (x1 - x0) * (b - t)
    return min(1.0, covered / area)


def _route(tl: TextLayerPage, image_cov: float) -> str:
    if tl.char_count < MIN_TEXT_CHARS or garbled_ratio(tl) > MAX_GARBLED:
        return "ocr"
    if tl.char_count < 200 and image_cov > 0.5:
        return "ocr"  # a scan with a few stray characters on top
    if looks_like_table_page(tl):
        return "docling"
    return "text"


def _heading_levels(text_pages: list[TextLayerPage]) -> dict[float, int]:
    """Map heading font sizes to levels 1-3 for the whole document."""
    bodies = [tl.body_size for tl in text_pages if tl.body_size]
    if not bodies:
        return {}
    body = statistics.median(bodies)
    sizes: Counter = Counter()
    for tl in text_pages:
        for ln in tl.lines:
            if ln.size >= body * 1.15 and len(ln.words) <= 14:
                sizes[ln.size] += 1
    ranked = sorted((s for s, n in sizes.items() if n >= 1), reverse=True)[:3]
    return {s: i + 1 for i, s in enumerate(ranked)}


def _reread(block: Block, tl: TextLayerPage | None) -> Block | None:
    """The block in the PDF's own words; None when all it holds is text the page does not show."""
    if tl is None or block.bbox is None or block.type is BlockType.TABLE:
        return block
    text = text_in_box(tl.words, block.bbox)
    if text:
        return block.model_copy(update={"text": text})
    if tl.checks.get("hidden_chars") and block.text.strip():
        return block.model_copy(update={"text": ""}) if block.type is BlockType.FIGURE else None
    return block


def _reread_table(table: Table, tl: TextLayerPage | None) -> tuple[Table, float]:
    """Replace cell text with the PDF's own words; return the share replaced.

    The engine's cell boxes may overlap (one drawn over three columns): a word
    belongs to the smallest cell that holds it, and to no other.
    """
    if tl is None:
        return table, 0.0
    words = words_by_cell(tl.words, [c.bbox for c in table.cells])
    replaced = 0
    cells = []
    for i, c in enumerate(table.cells):
        if c.bbox is not None:
            text = join_words(words[i])
            if not text and text_in_box(tl.words, c.bbox, slack=0.0):  # all of it is in smaller cells
                cells.append(c.model_copy(update={"text": ""}))
                continue
            if text:
                cells.append(c.model_copy(update={"text": text, "text_source": "text_layer"}))
                replaced += 1
                continue
            if tl.checks.get("hidden_chars"):  # Docling read text here that the page does not show
                c = c.model_copy(update={"text": ""})
        cells.append(c)
    return table.model_copy(update={"cells": cells}), replaced / max(1, len(table.cells))


def _table_checks(table: Table) -> dict:
    grid = table.grid()
    filled = sum(1 for row in grid for v in row if v.strip())
    numeric = sum(1 for row in grid for v in row if re.fullmatch(r"\(?-?[\d,]+(?:\.\d+)?\)?%?", v.strip() or "x"))
    width_ok = sum(1 for row in grid if sum(1 for v in row if v.strip()) >= 2)
    return {
        "fill_ratio": round(filled / max(1, table.n_rows * table.n_cols), 3),
        "numeric_cells": numeric,
        "rows_with_2plus_cells": width_ok,
        "has_header": table.header_rows() > 0,
    }


def _heading_level_for(block: Block, tl: TextLayerPage | None, levels: dict[float, int]) -> int:
    if tl is not None and block.bbox is not None and levels:
        sizes = [w.size for w in tl.words if block.bbox.contains_point(w.cx, w.cy, 1.5) and w.size]
        if sizes:
            s = statistics.median(sizes)
            if s in levels:
                return levels[s]
            bigger = [lvl for size, lvl in levels.items() if size <= s]
            if bigger:
                return min(bigger)
    return max(levels.values()) + 1 if levels else 2


def _mark_running_headers(pages: list[Page]) -> None:
    """Lines repeated near the top or bottom of many pages are headers/footers."""
    def key(text: str) -> str:
        return re.sub(r"\d+", "#", text.lower()).strip()

    counts: Counter = Counter()
    for p in pages:
        seen = set()
        for b in p.blocks:
            if b.bbox and b.type in (BlockType.TEXT, BlockType.HEADING) and (
                b.bbox.bottom < p.height * HEADER_ZONE or b.bbox.top > p.height * (1 - HEADER_ZONE)
            ):
                seen.add(key(b.text))
        counts.update(seen)
    threshold = max(3, int(len(pages) * 0.25))
    repeated = {k for k, n in counts.items() if n >= threshold}
    if not repeated:
        return
    for p in pages:
        new_blocks = []
        for b in p.blocks:
            if b.bbox and key(b.text) in repeated:
                top = b.bbox.bottom < p.height * HEADER_ZONE
                b = b.model_copy(update={"type": BlockType.PAGE_HEADER if top else BlockType.PAGE_FOOTER})
            new_blocks.append(b)
        p.blocks = new_blocks


def _link_continued_tables(pages: list[Page]) -> None:
    """A header-less table at the top of a page continues the last table of the previous page."""
    for prev, cur in zip(pages, pages[1:]):
        if not prev.tables or not cur.tables:
            continue
        last, first = prev.tables[-1], cur.tables[0]
        near_top = first.bbox is None or first.bbox.top < cur.height * 0.35
        if near_top and first.header_rows() == 0 and first.n_cols == last.n_cols and last.n_cols >= 2:
            cur.tables[0] = first.model_copy(update={"continued_from": last.continued_from or last.table_id})


def _vision_page(pdf_path: Path, page_no: int, client, guard) -> tuple[list[Block], float, str | None]:
    """Transcribe one page with a vision model. No boxes; always flagged."""
    from src.llm.budget import BudgetExceededError

    try:
        guard.assert_can_spend()
    except BudgetExceededError as exc:
        return [], 0.0, f"vision budget reached: {exc}"
    import pypdfium2 as pdfium
    from io import BytesIO

    doc = pdfium.PdfDocument(str(pdf_path))
    try:
        img = doc[page_no - 1].render(scale=150 / 72).to_pil()
        buf = BytesIO()
        img.save(buf, format="PNG")
    finally:
        doc.close()
    prompt = (
        "Transcribe this page exactly as printed, as GitHub-Flavored Markdown. Keep tables as Markdown tables. "
        "Copy every number character for character. If a word or number is illegible, write [illegible] "
        "instead of guessing. Output only the transcription."
    )
    result = client.analyze_image(buf.getvalue(), prompt)
    guard.record(result.cost_usd)
    # Models often wrap the transcription in a ``` fence; an unclosed fence would
    # swallow the rest of the document downstream, so fences are removed.
    text = "\n".join(ln for ln in result.text.strip().splitlines() if not ln.strip().startswith("```"))
    blocks = []
    for i, para in enumerate(p for p in re.split(r"\n\s*\n", text.strip()) if p.strip()):
        blocks.append(Block(block_id=f"p{page_no}-b{i}", type=BlockType.TEXT, text=para.strip()))
    return blocks, result.cost_usd, None


# Callback for progress: (stage, pages done, total pages).
Progress = Callable[[str, int, int], None]


@dataclass
class Triage:
    """The quick first pass over every page: text layer, size, route."""

    pdf_path: Path
    sha: str
    n_pages: int
    routes: dict[int, str] = field(default_factory=dict)
    layers: dict[int, TextLayerPage] = field(default_factory=dict)
    sizes: dict[int, tuple[float, float]] = field(default_factory=dict)
    images: dict[int, float] = field(default_factory=dict)
    seconds: dict[int, float] = field(default_factory=dict)
    started: float = 0.0

    @property
    def pages_read(self) -> int:
        return len(self.routes)

    def levels(self) -> dict[float, int]:
        return _heading_levels([self.layers[p] for p, r in self.routes.items() if r != "ocr" and p in self.layers])


def triage_document(
    pdf_path: str | Path,
    *,
    on_progress: Progress | None = None,
    checkpoint: Callable[[Triage], None] | None = None,
    checkpoint_at: int = 30,
) -> Triage:
    """Read every page's text layer and decide how each page will be read.

    ``checkpoint`` is called once after ``checkpoint_at`` pages (if the
    document is longer), so the caller can make the first pages searchable
    while the rest are still being read.
    """
    pdf_path = Path(pdf_path)
    started = time.perf_counter()
    tri = Triage(pdf_path=pdf_path, sha=sha256_of(pdf_path), n_pages=0, started=started)
    with pdfplumber.open(pdf_path) as pdf:
        tri.n_pages = len(pdf.pages)
        for i, page in enumerate(pdf.pages, start=1):
            t0 = time.perf_counter()
            try:
                tl = analyse_page(page)
                cov = _image_coverage(page)
            except Exception as exc:  # unreadable text layer: treat as a scan
                logger.warning("text layer unreadable on page %s: %s", i, exc)
                tl, cov = None, 1.0
            tri.sizes[i] = (float(page.width), float(page.height))
            tri.images[i] = cov
            if tl is not None:
                tri.layers[i] = tl
            tri.routes[i] = "ocr" if tl is None else _route(tl, cov)
            tri.seconds[i] = time.perf_counter() - t0
            page.flush_cache()
            if on_progress is not None:
                on_progress("reading", i, tri.n_pages)
            if checkpoint is not None and i == checkpoint_at and tri.n_pages > checkpoint_at:
                checkpoint(tri)
    return tri


def preview_model(tri: Triage) -> DocumentModel:
    """A text-layer-only model of the pages read so far, to search before the full read.

    Table pages give their text without table structure; scanned pages give
    nothing yet. Only used until the full extraction replaces it.
    """
    levels = tri.levels()
    pages = []
    for n in sorted(tri.routes):
        width, height = tri.sizes[n]
        tl = tri.layers.get(n)
        blocks = blocks_from_lines(tl.lines, n, tl.body_size, levels) if tl is not None and tri.routes[n] != "ocr" else []
        pages.append(
            Page(
                number=n,
                width=width,
                height=height,
                blocks=blocks,
                script=script_of(tl) if tl is not None else "none",
                quality=PageQuality(
                    engine="text_layer" if blocks else "none",
                    confidence=0.5 if blocks else 0.0,
                    flags=["preview: full extraction still running"],
                    needs_review=False,
                ),
            )
        )
    _mark_running_headers(pages)
    return DocumentModel(
        doc_id=tri.sha[:12],
        file_name=tri.pdf_path.name,
        sha256=tri.sha,
        page_count=tri.n_pages,
        pages=pages,
        extractor="docmind-v2-preview",
    )


def extract_document(
    pdf_path: str | Path,
    *,
    vision_client=None,
    allow_vision: bool = True,
    triage: Triage | None = None,
    on_progress: Progress | None = None,
) -> DocumentModel:
    pdf_path = Path(pdf_path)
    tri = triage or triage_document(pdf_path, on_progress=on_progress)
    started = tri.started or time.perf_counter()
    sha, n_pages = tri.sha, tri.n_pages
    doc_id = sha[:12]
    routes, layers, sizes, images, triage_seconds = tri.routes, tri.layers, tri.sizes, tri.images, tri.seconds

    levels = tri.levels()
    table_pages = [p for p, r in routes.items() if r == "docling"]
    ocr_pages = [p for p, r in routes.items() if r == "ocr"]

    done = {"n": sum(1 for r in routes.values() if r == "text")}
    done_lock = threading.Lock()

    def page_done(_page: int) -> None:
        with done_lock:
            done["n"] += 1
            n = done["n"]
        if on_progress is not None:
            on_progress("layout", n, n_pages)

    if on_progress is not None:
        on_progress("layout", done["n"], n_pages)
    docling_out, ocr_out = docling_engine.convert_pages(pdf_path, table_pages, ocr_pages, on_page_done=page_done)

    guard = None
    if allow_vision and vision_client is None:
        try:
            from src.llm.factory import build_vision_client

            vision_client = build_vision_client()
        except Exception:
            vision_client = None
    if vision_client is not None:
        from src.config import VisionConfig
        from src.llm.budget import BudgetGuard

        guard = BudgetGuard(VisionConfig.BUDGET_USD)

    pages: list[Page] = []
    for n in range(1, n_pages + 1):
        width, height = sizes[n]
        tl = layers.get(n)
        route = routes[n]
        flags: list[str] = []
        attempts: list[str] = []
        checks: dict = {"image_coverage": round(images[n], 3)}
        if tl is not None:
            checks.update(tl.checks)
            checks["garbled_ratio"] = round(garbled_ratio(tl), 4)
        seconds = triage_seconds[n]
        cost = 0.0
        blocks: list[Block] = []
        tables: list[Table] = []
        engine = route
        confidence = 0.0
        script = script_of(tl) if tl is not None else "none"

        if route == "docling":
            attempts.append("docling")
            dp = docling_out.get(n)
            seconds += (dp.scores.get("seconds", 0.0) if dp else 0.0)
            if dp is None or dp.error:
                flags.append(f"docling failed ({dp.error if dp else 'no result'}); text layer used")
                route = "text"
            else:
                blocks = [b for b in (_reread(b, tl) for b in dp.blocks) if b is not None]
                for b in blocks:
                    if b.type is BlockType.HEADING:
                        b.level = _heading_level_for(b, tl, levels)
                reread_share = []
                for t in dp.tables:
                    t2, share = _reread_table(t, tl)
                    t2 = split_run_together(t2, tl)
                    t2, blocks = recover_labels(t2, blocks, tl)
                    tables.append(t2)
                    reread_share.append(share)
                    checks[f"{t2.table_id}"] = str(_table_checks(t2))
                checks["cells_from_text_layer"] = round(statistics.mean(reread_share), 3) if reread_share else 0.0
                confidence = min(dp.scores.get("layout_score", 0.9), dp.scores.get("table_score", 0.9), 0.98)
                engine = "docling"
                if not tables:
                    checks["docling_found_no_table"] = True

        if route == "text":
            attempts.append("text_layer")
            t0 = time.perf_counter()
            blocks = blocks_from_lines(tl.lines, n, tl.body_size, levels) if tl else []
            seconds += time.perf_counter() - t0
            engine = "text_layer"
            confidence = max(0.0, 0.98 - garbled_ratio(tl) * 5) if tl else 0.0

        if route == "ocr":
            attempts.append(f"ocr:{docling_engine.ocr_engine_name()}")
            dp = ocr_out.get(n)
            seconds += (dp.scores.get("seconds", 0.0) if dp else 0.0)
            engine = "ocr"
            if dp is None or dp.error:
                flags.append(f"OCR failed ({dp.error if dp else 'no result'})")
            else:
                blocks, tables = dp.blocks, dp.tables
                confidence = dp.scores.get("ocr_score", 0.6)
                if tables and docling_engine.tesseract_available():
                    t0 = time.perf_counter()
                    try:
                        tables, looked = second_look(tables, figure_reader(pdf_path, n))
                        checks.update(looked)
                        if lost := looked.get("figures_unreadable"):
                            flags.append(f"{lost} figure{'s' if lost > 1 else ''} on this scan could not be read: check the page")
                    except Exception as exc:  # the first reading still stands
                        logger.warning("second look failed on page %s: %s", n, exc)
                    seconds += time.perf_counter() - t0
                text = " ".join(b.text for b in blocks) + " ".join(c.text for t in tables for c in t.cells)
                eth = len(re.findall(r"[ሀ-፿]", text))
                lat = len(re.findall(r"[A-Za-z]", text))
                script = "ethiopic" if eth > lat else ("mixed" if eth > 0.1 * max(1, lat) else ("latin" if lat else "none"))
                if not docling_engine.tesseract_available():
                    flags.append("Tesseract not installed: scanned pages cannot be read")
                if script in ("ethiopic", "mixed"):
                    flags.append("Amharic OCR: check against the page")
            has_text = any(b.text.strip() for b in blocks) or bool(tables)
            low = confidence < OCR_LOW_CONFIDENCE or not has_text
            if low and script not in ("ethiopic", "mixed") and vision_client is not None and guard is not None:
                attempts.append("vision")
                t0 = time.perf_counter()
                try:
                    vblocks, vcost, err = _vision_page(pdf_path, n, vision_client, guard)
                except Exception as exc:
                    vblocks, vcost, err = [], 0.0, f"vision failed: {type(exc).__name__}: {exc}"
                seconds += time.perf_counter() - t0
                cost += vcost
                if vblocks:
                    blocks, tables = vblocks, []
                    engine = "vision"
                    confidence = 0.5
                    flags.append("vision transcription: no boxes, verify numbers against the page")
                elif err:
                    flags.append(err)
            if not any(b.text.strip() for b in blocks) and not tables:
                flags.append("no text could be extracted from this page")

        tables, blocks = attach_captions(tables, blocks)
        body = "".join(
            b.text for b in blocks if b.type not in (BlockType.FIGURE, BlockType.TABLE, BlockType.PAGE_HEADER, BlockType.PAGE_FOOTER)
        ) + "".join(c.text for t in tables for c in t.cells)
        # An empty table found on a picture is not content either.
        if len(re.sub(r"\s+", "", body)) < MIN_TEXT_CHARS and not any("no text" in f for f in flags):
            has_figure = any(b.type is BlockType.FIGURE for b in blocks)
            flags.append(
                "little or no readable text: picture-only page?" if has_figure
                else "no readable text on this page (image-only or blank)"
            )
        needs_review = bool(flags) or confidence < OCR_LOW_CONFIDENCE
        pages.append(
            Page(
                number=n,
                width=width,
                height=height,
                blocks=blocks,
                tables=tables,
                script=script,
                quality=PageQuality(
                    engine=engine,
                    confidence=round(max(0.0, min(1.0, confidence)), 3),
                    checks=checks,
                    flags=flags,
                    attempts=attempts,
                    seconds=round(seconds, 3),
                    cost_usd=round(cost, 6),
                    needs_review=needs_review,
                ),
            )
        )

    _mark_running_headers(pages)
    _link_continued_tables(pages)
    drop_false_minus(pages)
    return DocumentModel(
        doc_id=doc_id,
        file_name=pdf_path.name,
        sha256=sha,
        page_count=n_pages,
        pages=pages,
        seconds=round(time.perf_counter() - started, 3),
        cost_usd=round(sum(p.quality.cost_usd for p in pages), 6),
    )


def bbox_union(boxes: list[BBox]) -> BBox | None:
    boxes = [b for b in boxes if b is not None]
    if not boxes:
        return None
    out = boxes[0]
    for b in boxes[1:]:
        out = out.union(b)
    return out
