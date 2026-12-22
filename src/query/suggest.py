"""Questions to suggest once a document is ready, built from what was read (no model call).

Table rows come first: a row whose label names a headline measure ("Revenue",
"Profit for the year", "Total assets") and a column that names a period makes
"What was revenue in 2025?". Headings fill any gap ("What does the report say
about overall tax expenditures?"), then general questions.
"""

from __future__ import annotations

import re
from typing import Iterable

# Earlier in the list ranks higher; a label must contain one of these to be used.
HEADLINE = (
    "revenue",
    "profit for the year",
    "net profit",
    "net income",
    "total assets",
    "cash and cash equivalents",
    "total equity",
    "profit before tax",
    "gross profit",
    "operating profit",
    "total liabilities",
    "total expenditure",
    "tax expenditure",
    "total income",
    "sales",
    "total",
)
SKIP_HEADINGS = {
    "contents",
    "table of contents",
    "introduction",
    "foreword",
    "preface",
    "acknowledgements",
    "acknowledgments",
    "abbreviations",
    "acronyms",
    "references",
    "bibliography",
    "glossary",
    "annex",
    "appendix",
    "appendices",
    "highlights",
}
GENERAL = (
    "What are the headline figures in this report?",
    "What period does this report cover?",
    "What are the main risks the report describes?",
)

_NUMBERING = re.compile(r"^\s*(?:(?:section|chapter|note|part)\s+)?[\dIVXivx]+(?:\.\d+)*[.)]?\s+", re.I)
_PERIOD = re.compile(r"\b(?:FY\s*)?(?:19|20)\d{2}(?:/\d{2,4})?\b", re.I)
_SPACES = re.compile(r"\s+")


def _clean(label: str) -> str:
    label = _SPACES.sub(" ", _NUMBERING.sub("", label or "")).strip(" :.-–")
    label = re.sub(r"\s*\((?:ETB|USD|EUR|\$|in)?\s*(?:thousands|millions|billions|'000|000|m|bn)?\)\s*$", "", label, flags=re.I)
    return label.strip()


def _lower_first(text: str) -> str:
    first = text.split(" ", 1)[0]
    if len(first) > 1 and (first.isupper() or any(ch.isupper() for ch in first[1:])):
        return text  # an acronym or a name: keep its capitals
    return text[:1].lower() + text[1:]


def _rank(label: str) -> int | None:
    low = label.lower()
    for i, key in enumerate(HEADLINE):
        if key in low:
            return i
    return None


def _period(*candidates: str) -> str:
    for c in candidates:
        m = _PERIOD.search(c or "")
        if m:
            return m.group(0)
    return ""


def from_facts(facts: Iterable[dict], limit: int = 3) -> list[str]:
    """facts: rows with row_label or metric, column_label, period_key, page_number."""
    # one question per headline measure: its first page, its latest period
    best: dict[int, tuple[int, str, str]] = {}
    for f in facts:
        label = _clean(f.get("row_label") or f.get("metric") or "")
        if not (3 <= len(label) <= 60) or not re.search(r"[A-Za-z]{3}", label) or re.search(r"\d{3}", label):
            continue
        rank = _rank(label)
        if rank is None:
            continue
        page = int(f.get("page_number") or 0)
        period = _period(f.get("period_key") or "", f.get("column_label") or "")
        seen = best.get(rank)
        if seen is None or page < seen[0] or (page == seen[0] and period > seen[1]):
            best[rank] = (page, period, label)
    out = []
    for rank in sorted(best):
        _, period, label = best[rank]
        last = label.rsplit(" ", 1)[-1].lower()
        verb = "were" if last.endswith("s") and not last.endswith("ss") else "was"
        out.append(f"What {verb} {_lower_first(label)} in {period}?" if period else f"What {verb} {_lower_first(label)}?")
    return out[:limit]


def from_headings(headings: Iterable[str], limit: int = 3) -> list[str]:
    out: list[str] = []
    for h in headings:
        text = _clean(h)
        low = text.lower()
        if not (4 <= len(text) <= 70) or low in SKIP_HEADINGS or low.split(" ", 1)[0] in SKIP_HEADINGS:
            continue
        if not re.search(r"[A-Za-z]{4}", text) or text.endswith("?"):
            continue
        q = f"What does the report say about {_lower_first(text)}?"
        if q not in out:
            out.append(q)
        if len(out) >= limit:
            break
    return out


def suggest_questions(facts: Iterable[dict], headings: Iterable[str], n: int = 3) -> list[str]:
    questions = from_facts(facts, limit=n)
    if len(questions) < n:
        questions += [q for q in from_headings(headings, limit=n) if q not in questions][: n - len(questions)]
    for g in GENERAL:
        if len(questions) >= n:
            break
        questions.append(g)
    return questions[:n]
