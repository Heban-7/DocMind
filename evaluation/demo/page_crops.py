"""Crop the pages the demo's first answer cites, for the landing page.

The landing page shows a real answer DocMind gave about the sample report
(the first answer in frontend/src/app/demo/demo-answers.json) next to the
part of the page each of its evidence marks points at, with the box drawn
where the app draws it. This renders those parts of the sample PDF as WebP
images and writes where each box sits, in percent of its crop, so the box
stays on the figure at any width.

    uv run python -m evaluation.demo.page_crops

Run it again after recapturing the demo answers or changing the sample.
"""

from __future__ import annotations

import json
from pathlib import Path

import pypdfium2 as pdfium

ROOT = Path(__file__).resolve().parents[2]
FRONTEND = ROOT / "frontend"
PDF = FRONTEND / "public" / "demo" / "sample-annual-report.pdf"
ANSWERS = FRONTEND / "src" / "app" / "demo" / "demo-answers.json"
IMAGES = FRONTEND / "public" / "landing"
OUT = FRONTEND / "src" / "app" / "landing-figure.json"

# The part of each page shown, in PDF points from the top-left corner. Both
# crops have the same size, so the figure keeps its height between marks.
CROP_W, CROP_H = 516.0, 352.0
CROP_ORIGIN = {1: (40.0, 40.0), 2: (40.0, 45.0)}
PIXELS_WIDE = 1120  # about twice the width the landing page shows it at
PAD = 2.0  # the app draws each box 2 points outside the text


def _percent_box(b: dict, x0: float, y0: float) -> dict:
    top = b["page_height"] - b["y1"]
    bottom = b["page_height"] - b["y0"]
    return {
        "left": round((b["x0"] - PAD - x0) / CROP_W * 100, 3),
        "top": round((top - PAD - y0) / CROP_H * 100, 3),
        "width": round((b["x1"] - b["x0"] + 2 * PAD) / CROP_W * 100, 3),
        "height": round((bottom - top + 2 * PAD) / CROP_H * 100, 3),
    }


def build() -> dict:
    demo = json.loads(ANSWERS.read_text(encoding="utf-8"))
    answer = demo["answers"][0]
    pdf = pdfium.PdfDocument(str(PDF))
    IMAGES.mkdir(parents=True, exist_ok=True)
    scale = PIXELS_WIDE / CROP_W
    pages: dict[int, dict] = {}
    marks = []
    for n, c in enumerate(answer["provenance"], start=1):
        page = int(c["page_number"])
        if page not in CROP_ORIGIN:
            raise SystemExit(f"mark {n} is on page {page}: add a crop for it to CROP_ORIGIN")
        x0, y0 = CROP_ORIGIN[page]
        if page not in pages:
            pdf_page = pdf[page - 1]
            width, height = pdf_page.get_size()
            image = pdf_page.render(
                scale=scale,
                crop=(x0, height - y0 - CROP_H, width - x0 - CROP_W, y0),  # left, bottom, right, top
            ).to_pil()
            name = f"sample-page-{page}.webp"
            image.save(IMAGES / name, "WEBP", quality=82, method=6)
            pages[page] = {"src": f"/landing/{name}", "width": image.width, "height": image.height}
        boxes = [_percent_box(b, x0, y0) for b in (c.get("boxes") or [c["bbox"]])]
        marks.append(
            {
                "n": n,
                "page": page,
                "kind": c.get("box_kind"),
                "checked": c.get("checked_numbers") or [],
                "boxes": boxes,
            }
        )
    return {
        "question": answer["question"],
        "marked": answer["marked"],
        "model": answer["usage"]["model"],
        "seconds": answer["usage"]["seconds"],
        "cost_usd": answer["usage"]["cost_usd"],
        "page_count": demo["document"]["page_count"],
        "pages": {str(k): v for k, v in sorted(pages.items())},
        "marks": marks,
    }


def main() -> None:
    data = build()
    OUT.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    sizes = {p["src"]: (IMAGES / Path(p["src"]).name).stat().st_size for p in data["pages"].values()}
    print(f"wrote {OUT.name} with {len(data['marks'])} marks; images: " + ", ".join(f"{k} {v // 1024} KB" for k, v in sizes.items()))


if __name__ == "__main__":
    main()
