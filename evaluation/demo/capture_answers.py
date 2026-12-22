"""Capture the public demo's saved answers from a running DocMind API.

Uploads the sample report (evaluation/demo/sample_report.py) to an account,
waits until it is read, asks the demo questions and writes what came back,
answers, evidence marks, citations with their boxes, cost, and how each page
was read, to frontend/src/app/demo/demo-answers.json. The demo page shows
those answers without an account and without calling a model.

    $env:DOCMIND_DEMO_EMAIL = "..."; $env:DOCMIND_DEMO_PASSWORD = "..."
    uv run python -m evaluation.demo.capture_answers [--api http://127.0.0.1:8000]

Each run costs a few model calls (well under one US cent with gpt-4o-mini).
"""

from __future__ import annotations

import argparse
import json
import os
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path

from evaluation.demo.sample_report import OUT as SAMPLE_PDF

ROOT = Path(__file__).resolve().parents[2]
TARGET = ROOT / "frontend" / "src" / "app" / "demo" / "demo-answers.json"
PUBLIC_URL = "/demo/sample-annual-report.pdf"

QUESTIONS = [
    "What was revenue in 2025, and how much did it grow?",
    "What was the profit for the year in 2025 compared with 2024?",
    "How much cash did the company hold at 30 June 2025?",
    "Which segment grew fastest in 2025?",
]

# what a public page may show of a citation: no ids of the account it came from
KEEP = ("document_name", "page_number", "printed_page", "bbox", "boxes", "box_kind", "content_hash", "excerpt", "checked_numbers")


def _clean(citation: dict) -> dict:
    out = {k: citation[k] for k in KEEP if k in citation}
    out["document_name"] = SAMPLE_PDF.name
    return out


def capture(api: str, email: str, password: str, model: str | None = None) -> dict:
    import httpx

    with httpx.Client(base_url=api, timeout=180) as http:
        token = http.post("/api/auth/login", json={"email": email, "password": password})
        token.raise_for_status()
        h = {"Authorization": f"Bearer {token.json()['access_token']}"}

        res = http.post("/upload", headers=h, files={"file": (SAMPLE_PDF.name, SAMPLE_PDF.read_bytes(), "application/pdf")})
        res.raise_for_status()
        doc_id = res.json()["document_id"]
        for _ in range(180):
            info = http.get(f"/documents/{doc_id}", headers=h).json()
            if info.get("status") == "indexed":
                break
            if info.get("status") == "failed":
                raise RuntimeError(f"the sample could not be read: {info.get('error')}")
            time.sleep(1)
        else:
            raise TimeoutError("the sample report was not read within three minutes")

        suggestions = http.get(f"/documents/{doc_id}/questions", headers=h).json()["questions"]
        ledger = http.get(f"/documents/{doc_id}/ledger", headers=h).json()
        thread = f"demo-{uuid.uuid4().hex[:12]}"
        answers = []
        for q in QUESTIONS:
            body = {"message": q, "thread_id": thread, "document_id": doc_id}
            if model:
                body["model"] = model
            r = http.post("/chat", headers=h, json=body)
            r.raise_for_status()
            a = r.json()
            answers.append(
                {
                    "question": q,
                    "answer": a["response"],
                    "marked": a.get("answer_marked") or "",
                    "status": a.get("status", "answered"),
                    "provenance": [_clean(c) for c in a.get("provenance") or []],
                    "usage": a.get("usage"),
                }
            )
    return {
        "captured_at": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "document": {"file_name": SAMPLE_PDF.name, "url": PUBLIC_URL, "page_count": info.get("page_count")},
        "suggestions": suggestions,
        "pages": [{k: p[k] for k in ("page", "engine", "confidence")} for p in ledger.get("pages", [])],
        "answers": answers,
    }


def main(argv: list[str] | None = None) -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--api", default=os.environ.get("DOCMIND_API", "http://127.0.0.1:8000"))
    ap.add_argument("--model", default=None)
    ap.add_argument("--out", type=Path, default=TARGET)
    args = ap.parse_args(argv)
    email, password = os.environ.get("DOCMIND_DEMO_EMAIL"), os.environ.get("DOCMIND_DEMO_PASSWORD")
    if not (email and password):
        raise SystemExit("set DOCMIND_DEMO_EMAIL and DOCMIND_DEMO_PASSWORD to an account on that server")
    data = capture(args.api, email, password, args.model)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    cost = sum((a.get("usage") or {}).get("cost_usd", 0) for a in data["answers"])
    print(f"wrote {args.out}: {len(data['answers'])} answers, ${cost:.5f}")


if __name__ == "__main__":
    main()
