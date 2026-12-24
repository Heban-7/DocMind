"""Check an answer against its evidence, sentence by sentence, without a model.

The answer step cites evidence ids after each sentence (``[E2]``). For every
sentence this module:

1. reads the numbers it states (sign, percent, scale words) and looks for
   each one in the evidence it cites, then in the rest of the evidence;
   a number found nowhere is *unsupported* (V1 printed an invented
   "49.5 million subscribers" with a page badge);
2. re-points the citations to the evidence that holds the sentence's
   numbers, so a badge never points at a page that does not say it
   (V1 padded every answer to five citations: precision 0.05);
3. flags a sentence that names a place, organisation or year from the
   question that no evidence mentions (the "inflation in Kenya" answers
   that quoted Ethiopia's figure).

Unsupported sentences are removed from the answer. When nothing that states
a fact is left, the answer becomes "Not found in the document".
"""

from __future__ import annotations

import re
from dataclasses import asdict, dataclass, field

from src.document.model import UNREADABLE
from src.facts.numbers import PERIOD, Number, find_numbers, looks_like_year, parse_cell
from src.facts.query import column_kind
from src.facts.typed import normalize_period, same_year_keys

CITE = re.compile(r"\[E(\d{1,3})\]")
_CITE_RUN = re.compile(r"(?:\s*\[E\d{1,3}\])+")
# a number right after one of these words is a label, not a value ("Table 3", "Note 20")
_LABEL_BEFORE = re.compile(
    r"(?:table|note|notes|figure|fig\.|section|page|pages|program|programme|article|chapter|annex|appendix|"
    r"schedule|pillar|goal|phase|part|step|no\.|number|#|q|item|level|tier|grade|row|column|tender|"
    r"proclamation|directive|regulation)\s*$",
    re.IGNORECASE,
)
_LIST_MARKER = re.compile(r"^\s*(?:[-*•]|\d{1,2}[.)])\s+")
_ABBREVIATIONS = ("e.c.", "no.", "co.", "ltd.", "inc.", "mr.", "ms.", "dr.", "vs.", "e.g.", "i.e.", "p.", "pp.", "s.c.", "plc.", "etc.")
_SPLIT = re.compile(r"(?<=[.!?])\s+(?=[\"“(\[]?[A-Zሀ-፿0-9*])|\n+")
NOT_FOUND = "Not found in the document"
NOT_READABLE = "not readable on the scan"  # what an answer says for a cell marked [unreadable]

_QUESTION_STOP = set(
    """according what which who whom whose when where why how is are was were the a an of in on for to from by and or
    did does do has have had this that these those its their total figure report reports annual document file
    statement statements bulletin procedure year years ended period quarter month""".split()
)
_MONTHS = set("january february march april may june july august september october november december".split())


@dataclass
class SentenceCheck:
    text: str
    cited: list[int] = field(default_factory=list)  # evidence numbers as written ([E2] -> 2)
    final_cites: list[int] = field(default_factory=list)
    numbers: list[str] = field(default_factory=list)
    unsupported_numbers: list[str] = field(default_factory=list)
    derived_numbers: list[str] = field(default_factory=list)  # changes recomputed from the sentence's own figures
    quoted_numbers: list[str] = field(default_factory=list)  # figures repeated from the question
    missing_terms: list[str] = field(default_factory=list)
    status: str = "no_claim"  # supported | unsupported | uncited | no_claim

    @property
    def kept(self) -> bool:
        return self.status != "unsupported"


@dataclass
class Verification:
    answer: str  # with [E#] markers, unsupported sentences removed
    sentences: list[SentenceCheck]
    cited: list[int]  # evidence numbers the kept sentences cite, in first-use order
    removed: int = 0
    not_found: bool = False
    missing_terms: list[str] = field(default_factory=list)
    # evidence number -> the figures (as the answer writes them) it was found to print,
    # and the kept sentences that cite it: where on the page the box goes
    evidence_numbers: dict[int, list[str]] = field(default_factory=dict)
    evidence_claims: dict[int, list[str]] = field(default_factory=dict)

    def to_dict(self) -> dict:
        claims = [s for s in self.sentences if s.status != "no_claim"]
        return {
            "checked_sentences": len(claims),
            "supported": sum(s.status == "supported" for s in claims),
            "uncited": sum(s.status == "uncited" for s in claims),
            "removed": self.removed,
            "numbers_checked": sum(len(s.numbers) for s in self.sentences),
            "numbers_unsupported": sum(len(s.unsupported_numbers) for s in self.sentences),
            "numbers_recomputed": sum(len(s.derived_numbers) for s in self.sentences),
            "missing_terms": list(self.missing_terms),
            "not_found": self.not_found,
            "sentences": [asdict(s) | {"kept": s.kept} for s in self.sentences],
        }


# --- splitting -------------------------------------------------------------------


def split_sentences(text: str) -> list[str]:
    """Sentences and list lines, keeping each sentence's trailing citations with it."""
    pieces = [p for p in _SPLIT.split(text or "") if p and p.strip()]
    out: list[str] = []
    for piece in pieces:
        # "[E3]" pushed to the start of the next piece belongs to the previous sentence
        lead = re.match(r"^((?:\s*\[E\d{1,3}\])+)\s*", piece)
        if lead and out:
            out[-1] = out[-1].rstrip() + lead.group(1)
            piece = piece[lead.end():]
            if not piece.strip():
                continue
        if out and out[-1].rstrip().lower().endswith(_ABBREVIATIONS) and "\n" not in out[-1]:
            out[-1] = out[-1].rstrip() + " " + piece.lstrip()
        else:
            out.append(piece.strip())
    return out


def strip_cites(text: str) -> str:
    return _CITE_RUN.sub("", text or "")


# --- numbers ---------------------------------------------------------------------


def _decimals(n: Number) -> int:
    m = re.search(r"\d+(?:[.,]\d+)*", n.text)
    if not m:
        return 0
    digits = m.group(0)
    if "." in digits:
        return len(digits.rsplit(".", 1)[1])
    return 0


def claim_numbers(sentence: str) -> list[Number]:
    """The values a sentence states (labels like "Table 3", years and list markers skipped)."""
    body = _LIST_MARKER.sub("", strip_cites(sentence))
    out = []
    for n in find_numbers(body):
        if looks_like_year(n):
            continue
        before = body[max(0, n.start - 14): n.start]
        if _LABEL_BEFORE.search(before.rstrip(" (")):
            continue
        out.append(n)
    return out


def derived_change(n: Number, figures: list[Number]) -> bool:
    """Is ``n`` the change between two figures the sentence states (and the evidence holds)?

    "from 9,689 to 11,760, up 21.4%": 21.4 is recomputed as (11,760 - 9,689)
    / 9,689 x 100 within the rounding the answer printed. A wrong figure fails.
    """
    if len(figures) < 2:
        return False
    target = abs(n.value) * (1.0 if n.percent else n.scale)
    tol = 0.5 * (10 ** -_decimals(n)) * (1.0 if n.percent else n.scale) + 1e-9
    values = [f.value * f.scale for f in figures if not f.percent or n.percent]
    # "from 19.6% to 12.1%, a decrease of 7.5 percentage points" (or "of 7.5%")
    rates = [f.value for f in figures if f.percent]
    points = 0.5 * 10 ** -_decimals(n) + 1e-9
    if any(abs(abs(b - a) - abs(n.value)) <= points for i, a in enumerate(rates) for b in rates[i + 1:]):
        return True
    for i, a in enumerate(values):
        for j, b in enumerate(values):
            if i == j:
                continue
            if n.percent:
                if a and abs(abs((b - a) / abs(a) * 100) - target) <= max(tol, 0.051):
                    return True
            elif abs(abs(b - a) - target) <= max(tol, abs(target) * 5e-4):
                return True
    return False


class EvidenceNumbers:
    """The numbers of one evidence item, ready for matching."""

    def __init__(self, text: str, extra_values: list[float] | None = None):
        self.values: list[tuple[float, bool]] = []  # (absolute value, is percent)
        for n in find_numbers(text or ""):
            self.values.append((abs(n.value) * n.scale, n.percent))
            if n.scale != 1.0:
                self.values.append((abs(n.value), n.percent))
        for v in extra_values or []:
            if v is not None:
                self.values.append((abs(float(v)), False))

    def holds(self, n: Number) -> bool:
        answer = abs(n.value) * n.scale
        tol = 0.5 * (10 ** -_decimals(n)) * n.scale
        for value, _pct in self.values:
            if n.percent:
                if abs(answer - value) <= tol + 1e-9 or abs(answer - value) <= abs(value) * 5e-4:
                    return True
                continue
            # tables print "73,270" under "(ETB million)"; prose says "ETB 73.27 billion"
            for shift in (1.0, 1e3, 1e6, 1e9, 1e-3, 1e-6, 1e-9):
                c = value * shift
                if abs(answer - c) <= tol * (1 + 1e-9) or (c and abs(answer - c) <= abs(c) * 5e-4):
                    return True
        return False


# --- scope terms -------------------------------------------------------------------


_QUOTED_LABEL = re.compile(r"“[^”]*”|\"[^\"]*\"|‘[^’]*’")


def _stem(word: str) -> str:
    w = word.lower().strip("'’")
    for suffix in ("'s", "’s", "ies", "es", "s"):
        if w.endswith(suffix) and len(w) - len(suffix) >= 4:
            return w[: -len(suffix)] + ("y" if suffix == "ies" else "")
    return w


def scope_terms(question: str) -> list[str]:
    """Names and years the question is about: "kenya", "2014", "telecom" (lower-case stems).

    Quoted labels ("Profit After Tax") are left to retrieval, and acronyms
    (IFRS, CBE) are not used: documents often spell them out.
    """
    from src.query.question import without_source

    # the question's name for its own document ("According to the CBE Annual
    # Report 2023-24") is not something the evidence has to repeat
    q = _QUOTED_LABEL.sub(" ", without_source(question or ""))
    terms: list[str] = []
    for m in re.finditer(r"(?<!\d)(?:19|20)\d{2}(?!\d)", q):
        terms.append(m.group(0))
    words = [re.sub(r"['’]s?$", "", w) for w in re.findall(r"[A-Za-z][A-Za-z'’\-]+", q)]  # "Ethiopian Re's premium"
    for i, w in enumerate(words):
        if not w[0].isupper() or w.removesuffix("'s").removesuffix("’s").isupper():  # "CBE's" is an acronym too
            continue
        stem = _stem(w)
        if i == 0 or stem in _QUESTION_STOP or stem in _MONTHS or len(stem) < 3:
            continue
        terms.append(stem)
    return list(dict.fromkeys(terms))


def as_written(question: str, term: str) -> str:
    """The question's own spelling of a scope term ("kenya" -> "Kenya")."""
    for w in re.findall(r"[A-Za-z][A-Za-z'’\-]+|\d{4}", question or ""):
        if _stem(w) == term or w == term:
            return w.removesuffix("'s").removesuffix("’s")
    return term


def missing_scope_terms(question: str, corpus_text: str) -> list[str]:
    """The question's names and years that no evidence (or document title) mentions.

    When the evidence is largely Amharic, an English name may well be there
    in Ge'ez script, so only years are checked.
    """
    low = (corpus_text or "").lower()
    letters = re.findall(r"[^\W\d_]", low)
    ethiopic = sum(1 for ch in letters if "ሀ" <= ch <= "፿")
    mostly_ethiopic = bool(letters) and ethiopic / len(letters) > 0.2
    same_year = _same_years(question, low)
    return [t for t in scope_terms(question) if t not in low and t not in same_year and (t.isdigit() or not mostly_ethiopic)]


_FISCAL = re.compile(r"(?<!\d)((?:19|20)\d{2})\s*[/\-–]\s*(?:(?:19|20)?(\d{2}))(?!\d)")


def _fiscal_years(text: str) -> dict[str, str]:
    """``2022/23`` -> ``{"2022": "2023"}``: the year each fiscal year starts and ends in."""
    out = {}
    for start, end in _FISCAL.findall(text or ""):
        year = str(int(start) + 1)
        if year.endswith(end):
            out[start] = year
    return out


def _printed(year: str, text: str) -> bool:
    """Is the year printed on its own ("2023", "30 June 2023"), not as part of 2023/24 or of a figure?"""
    return bool(re.search(rf"(?<![\d,./\-–]){year}(?![\d,]|\s*[/\-–]\s*\d|\.\d)", text or ""))


def _same_years(question: str, text: str) -> set[str]:
    """Years of the question that the text gives in the other notation: 2022/23 as "2023", 2023 as "2022/23"."""
    asked = _fiscal_years(question)
    ends = set(_fiscal_years(text).values())
    out = {start for start, end in asked.items() if _printed(end, text)}
    out |= {end for start, end in asked.items() if start in out or end in ends}
    return out | {y for y in re.findall(r"(?<!\d)(?:19|20)\d{2}(?!\d)", question or "") if y in ends}


def year_notes(question: str, evidence: list[str]) -> list[str]:
    """What to tell the model when the evidence heads its columns with the year a fiscal year ended in."""
    notes = []
    for start, end in _fiscal_years(question).items():
        name = f"{start}/{end[2:]}"
        if any(_printed(end, t) and name not in t for t in evidence):
            notes.append(f"A column or date headed {end} in the evidence is the fiscal year {name} (the year that ended in {end}).")
    if any(UNREADABLE in t for t in evidence):
        notes.append(
            f"A cell marked {UNREADABLE} could not be read on the scan. Say so for that figure; "
            "never give the figure of another column or row in its place."
        )
    return notes


# --- a refusal that holds the answer ------------------------------------------------

_INSTEAD = re.compile(r"\b(?:it|the (?:document|report))\s+(?:only\s+)?reports?\s+(?P<what>.+)$", re.IGNORECASE | re.DOTALL)
_SAME_PERIOD = re.compile(r"\s*\bfor the same (?:period|years?)\b(?:,?\s*based on the computed data)?", re.IGNORECASE)
# words of a question that say nothing about which figure it asks for
_ASKING = _QUESTION_STOP | set(
    """company bank value amount number many much state stated given say show recorded reported result be been it he
    she they we our your my please tell me give between at end ending with under""".split()
)


def _period_keys(text: str) -> set[str]:
    return {normalize_period(m.group(0)) for m in PERIOD.finditer(text or "")}


def _asked_words(text: str) -> set[str]:
    """What a text measures: its words without periods, names in capitals (CBE) and question words."""
    words = re.findall(r"[^\W\d_]+", PERIOD.sub(" ", text or ""))
    stems = {_stem(w) for w in words if len(w) > 1 and not (w.isupper() and w.isascii())}
    return {w for w in stems if w not in _ASKING and w not in _MONTHS}


def undo_refusal(question: str, answer: str) -> str | None:
    """The answer inside a refusal that quotes exactly what was asked, else None.

    Small models write "Not found in the document: profit before tax for 2022/23. It reports
    profit before tax as Birr 219,014,151 instead for 2022/23". When the quoted statement names
    everything the question asks about and its periods, it is the answer; the check then looks
    its figures up in the evidence like any other sentence's.
    """
    from src.query.question import without_source

    if not (answer or "").strip().lower().startswith(NOT_FOUND.lower()):
        return None
    m = _INSTEAD.search(answer)
    if m is None or not re.search(r"\binstead\b", m.group("what"), re.IGNORECASE):
        return None
    what = m.group("what").strip()
    plain, asked = strip_cites(what), without_source(question or "")
    if not any(not looks_like_year(n) for n in find_numbers(plain)):
        return None
    named = answer[: m.start()].strip()[len(NOT_FOUND):].strip(" :.")
    # "...: percentage change from 2018 to 2019. It reports -61.28% instead for the same period"
    periods = _period_keys(strip_cites(named) if _SAME_PERIOD.search(plain) else plain)
    if not all(_same_period(k, periods) for k in _period_keys(asked)):
        return None
    what = re.sub(r",?\s*\binstead\b", "", _SAME_PERIOD.sub("", what), flags=re.IGNORECASE)
    what = re.sub(r"\s+([.,;])", r"\1", what)
    if not _asked_words(_SAME_PERIOD.sub("", plain)) - {"birr", "instead"}:
        # "...: profit before tax for 2022/23. It reports ETB 219,014,151 instead for ...": named before, not again
        if not _asked_words(asked) <= _asked_words(named):
            return None
        return f"The document reports {named}: {what}"
    if not _asked_words(asked) <= _asked_words(plain):
        return None
    return "The document reports " + what


def _same_period(key: str, among: set[str]) -> bool:
    """Is a period (as ``normalize_period`` writes it) among others, in either notation of a fiscal year?"""
    return key in among or bool(among & set(same_year_keys(key)))


# --- a figure from another year's column ---------------------------------------------

_OTHER_YEAR = re.compile(
    r"\b(?:previous|prior|preceding|earlier|last year|year before|before (?:that|(?:19|20)\d)|compar\w+|from|than|both|versus|vs)\b",
    re.IGNORECASE,
)


@dataclass
class _Row:
    cells: list[str]
    periods: list[set[str]]  # of each column's heading
    kinds: list[frozenset[str]]  # what each column holds, without its period
    words: set[str]  # of its label


def _table_rows(text: str) -> list[_Row]:
    """The rows of the Markdown tables in a passage, with what heads each column."""
    out: list[_Row] = []
    header: list[str] | None = None
    for line in (text or "").splitlines():
        s = line.strip()
        if not s.startswith("|"):
            header = None
            continue
        cells = [c.strip(" \\|") for c in re.split(r"(?<!\\)\|", s)[1:]]
        if header is None:
            header = cells
            periods = [_period_keys(c) for c in cells]
            kinds = [column_kind(c) for c in cells]
        elif not re.fullmatch(r"[|\s:\-]+", s):
            out.append(_Row(cells, periods, kinds, _asked_words(" ".join(c for c in cells if parse_cell(c) is None))))
    return out


def right_columns(question: str, answer: str, evidence: list[str]) -> str:
    """Put right a figure that the answer took from another year's column of the same row.

    The check of a number only asks if the page prints it. A model that is asked for 2022/23
    and copies the 2021/22 cell next to it passes that check, so here the heading of the
    cell's column is compared with the period asked for. When the cell of that period could
    not be read, the answer says so instead.
    """
    rows = [r for t in evidence for r in _table_rows(t)]
    answer = (answer or "").replace(UNREADABLE, NOT_READABLE)
    if not rows:
        return answer
    from src.query.question import without_source

    question_periods = _period_keys(without_source(question or ""))
    out = answer
    for sentence in split_sentences(answer):
        body = strip_cites(sentence)
        named = _period_keys(body) or question_periods
        if not named or _OTHER_YEAR.search(body):
            continue
        asked = min(named, key=lambda k: ("/" not in k, k))
        if not all(_same_period(k, {asked}) or _same_period(asked, {k}) for k in named):
            continue  # two years in one sentence: no telling which figure belongs to which
        fixed = sentence
        for n in claim_numbers(sentence):
            if len(re.sub(r"\D", "", n.text)) < 3:
                continue
            about = _asked_words(body) | _asked_words(question)
            cell = _asked_cell(n, asked, [r for r in rows if r.words & about], evidence)
            if cell is None:
                continue
            fixed = fixed.replace(n.text.strip(), _as_stated(n, *cell), 1)
        if fixed != sentence:
            out = out.replace(sentence, fixed, 1)
    return out


def _asked_cell(n: Number, asked: str, rows: list[_Row], evidence: list[str]) -> tuple[str, str] | None:
    """(the cell ``n`` was copied from, the same row's cell for the asked period), if they differ."""
    found: tuple[str, str] | None = None
    for row in rows:
        for j, cell in enumerate(row.cells):
            if not cell or j >= len(row.periods) or parse_cell(cell) is None or not EvidenceNumbers(cell).holds(n):
                continue
            here = row.periods[j]
            if not here or len(here) > 1 or _same_period(asked, here) or any(asked in k for k in here):
                return None  # it does stand under the asked period, or nothing says which
            for k, periods in enumerate(row.periods):
                if k != j and k < len(row.cells) and len(periods) == 1 and _same_period(asked, periods) and row.kinds[k] == row.kinds[j]:
                    found = found or (cell, row.cells[k])
    if found is None or (found[1] != UNREADABLE and parse_cell(found[1]) is None):
        return None
    # the same figure may be given for the asked period elsewhere: in words or as a looked-up cell
    for text in evidence:
        for line in text.splitlines():
            periods = _period_keys(line)
            if not line.strip().startswith("|") and (not periods or _same_period(asked, periods)) and EvidenceNumbers(line).holds(n):
                return None
    return found


def _as_stated(n: Number, wrong: str, right: str) -> str:
    """The asked cell's figure, written the way the answer wrote the wrong one ("ETB 232.6 million")."""
    if right == UNREADABLE:
        return NOT_READABLE
    a, b = parse_cell(wrong), parse_cell(right)
    printed = re.search(r"\d[\d,]*(?:\.\d+)?", n.text)
    if abs(abs(n.value) - abs(a.value)) <= 1e-9 * max(1.0, abs(a.value)) or not a.value or printed is None:
        figure = re.search(r"\d[\d,]*(?:\.\d+)?", b.text).group(0)
    else:  # rounded or in another scale
        figure = f"{abs(b.value) * abs(n.value / a.value):,.{_decimals(n)}f}"
    text = n.text[: printed.start()] + figure + n.text[printed.end():] if printed else figure
    text = text.replace("(", "").replace(")", "").replace("-", "").strip()
    return re.sub(r"(?=\d)", "-", text, count=1) if b.value < 0 else text


# --- the check ---------------------------------------------------------------------


def verify_answer(
    answer: str,
    evidence: list[str],
    *,
    question: str = "",
    evidence_values: list[list[float]] | None = None,
    titles: str = "",
    strict: bool = False,
) -> Verification:
    """Check every sentence of ``answer`` (citations ``[E1]`` = ``evidence[0]``).

    ``strict`` (Audit Mode) also removes sentences that state a fact without
    citing any evidence.
    """
    numbers = [EvidenceNumbers(t, (evidence_values or [None] * len(evidence))[i] if evidence_values else None) for i, t in enumerate(evidence)]
    corpus = " ".join(evidence) + " " + (titles or "")
    missing = missing_scope_terms(question, corpus)
    # a figure the user wrote (a claim to check, "is it ETB 9 billion?") may be repeated
    asked = EvidenceNumbers(question or "")
    checks: list[SentenceCheck] = []
    held: list[dict[int, list[str]]] = []  # per sentence: evidence number -> its figures
    refusal = (answer or "").strip().lower().startswith(NOT_FOUND.lower())

    before: list[Number] = []  # the figures of the sentence before, and what it cites
    cited_before: list[int] = []
    for sentence in split_sentences(answer):
        if (shorter := _without_unsupported_clause(sentence, numbers, asked)) != sentence:
            answer = answer.replace(sentence, shorter, 1)
            sentence = shorter
        cited = [int(x) for x in CITE.findall(sentence)]
        valid = [c for c in cited if 1 <= c <= len(evidence)]
        check = SentenceCheck(text=sentence, cited=cited)
        nums = claim_numbers(sentence)
        check.numbers = [n.text for n in nums]
        low = strip_cites(sentence).lower()
        check.missing_terms = [t for t in missing if re.search(rf"(?<![\w]){re.escape(t)}", low)]
        where: dict[int, list[str]] = {}
        held.append(where)

        if nums:
            supporting: list[int] = []
            found: list[Number] = []
            not_found: list[Number] = []
            for n in nums:
                own = [c for c in valid if numbers[c - 1].holds(n)]
                if own:
                    supporting += own
                    found.append(n)
                    if not _in_date(body_of(sentence), n):
                        for c in own:
                            where.setdefault(c, []).append(n.text)
                    continue
                elsewhere = [i + 1 for i, ev in enumerate(numbers) if ev.holds(n)]
                if elsewhere:
                    supporting.append(elsewhere[0])
                    found.append(n)
                    if not _in_date(body_of(sentence), n):
                        where.setdefault(elsewhere[0], []).append(n.text)
                else:
                    not_found.append(n)
            for n in not_found:
                # a change the sentence derives from two figures it states: recompute it
                if derived_change(n, found):
                    check.derived_numbers.append(n.text)
                elif not found and derived_change(n, before):  # "This is a decrease of 7.5 percentage points."
                    check.derived_numbers.append(n.text)
                    supporting += valid or cited_before
                elif asked.holds(n):
                    check.quoted_numbers.append(n.text)
                else:
                    check.unsupported_numbers.append(n.text)
            check.final_cites = list(dict.fromkeys(supporting))
            check.status = "unsupported" if check.unsupported_numbers else "supported"
            before, cited_before = found or before, check.final_cites
        elif valid:
            check.final_cites = list(dict.fromkeys(valid))
            check.status = "supported"
        elif _states_fact(sentence) and not low.startswith(NOT_FOUND.lower()):
            check.status = "unsupported" if strict else "uncited"
        if check.missing_terms and not low.startswith(NOT_FOUND.lower()) and check.status != "no_claim":
            check.status = "unsupported"
        checks.append(check)

    kept = [c for c in checks if c.kept]
    removed = len(checks) - len(kept)
    facts_left = any(c.status == "supported" for c in kept)
    if any(c.unsupported_numbers for c in checks) and not any(c.numbers for c in kept) and _ASKS_FIGURE.search(question or ""):
        facts_left = False  # asked for a figure, and none of them held: what is left does not answer
    not_found = refusal or not facts_left
    if not_found and not refusal:
        reason = ", ".join(missing) if missing else "a statement the evidence supports"
        text = f"{NOT_FOUND}: I could not find {reason} in the evidence for this question."
        if missing:
            text = f"{NOT_FOUND}: the document does not mention {', '.join(m.title() if not m.isdigit() else m for m in missing)}."
        kept_text = text
        cited: list[int] = []
    else:
        kept_text = _rebuild(answer, checks)
        cited = list(dict.fromkeys(c for s in kept for c in s.final_cites))
    ev_numbers: dict[int, list[str]] = {}
    ev_claims: dict[int, list[str]] = {}
    if not not_found:
        for check, where in zip(checks, held):
            if not check.kept:
                continue
            for c, texts in where.items():
                ev_numbers.setdefault(c, []).extend(t for t in texts if t not in ev_numbers.get(c, []))
            for c in check.final_cites:
                ev_claims.setdefault(c, []).append(strip_cites(check.text).strip())
    return Verification(
        answer=kept_text, sentences=checks, cited=cited, removed=removed, not_found=not_found, missing_terms=missing,
        evidence_numbers=ev_numbers, evidence_claims=ev_claims,
    )


_ASKS_FIGURE = re.compile(
    r"\bhow (?:much|many)\b|\b(?:chang|increas|decreas|gr[eo]w|differen)\w*|\b(?:total|amount|number|rate|value|percentage) of\b",
    re.IGNORECASE,
)
_CLAUSE = re.compile(r"[,;]\s+(?=[a-z])")


def _without_unsupported_clause(sentence: str, evidence: list[EvidenceNumbers], asked: EvidenceNumbers) -> str:
    """Cut ", a rise of 48%" when only that is not in the evidence, and keep the figures before it."""
    body = strip_cites(sentence)
    breaks = [m.start() for m in _CLAUSE.finditer(body)]
    if not breaks:
        return sentence
    nums = claim_numbers(sentence)
    held = [n for n in nums if any(ev.holds(n) for ev in evidence)]
    wrong = [n.text for n in nums if n not in held and not asked.holds(n) and not derived_change(n, held)]
    if not wrong or not held:
        return sentence
    ends = breaks[1:] + [len(body)]
    clauses = [body[a:b] for a, b in zip(breaks, ends)]
    main = body[: breaks[0]]
    if any(w in main for w in wrong):
        return sentence
    keep = [c for c in clauses if not any(w in c for w in wrong)]
    text = (main + "".join(keep)).rstrip(" .")
    if not any(h.text in text for h in held):
        return sentence
    marks = "".join(f"[E{i}]" for i in dict.fromkeys(CITE.findall(sentence)))
    return f"{text} {marks}." if marks else f"{text}."


def body_of(sentence: str) -> str:
    """The text ``claim_numbers`` reads positions from."""
    return _LIST_MARKER.sub("", strip_cites(sentence))


_MONTH_WORD = re.compile(r"\b(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\b\.?", re.IGNORECASE)


def _in_date(body: str, n: Number) -> bool:
    """Is ``n`` the day of a date ("30 June 2017", "June 30, 2017")?"""
    if n.percent or n.scale != 1.0 or not (1 <= abs(n.value) <= 31) or n.value != int(n.value):
        return False
    near = body[max(0, n.start - 11): n.start] + " " + body[n.end: n.end + 11]
    return bool(_MONTH_WORD.search(near))


def _states_fact(sentence: str) -> bool:
    body = strip_cites(sentence).strip()
    if len(body) < 25 or body.endswith("?") or body.endswith(":"):
        return False
    return True


def _rebuild(answer: str, checks: list[SentenceCheck]) -> str:
    """The answer without its unsupported sentences, citations re-pointed."""
    out = answer
    for c in checks:
        if not c.kept:
            out = out.replace(c.text, "", 1)
        elif c.final_cites and c.final_cites != [x for x in dict.fromkeys(c.cited)]:
            body = _CITE_RUN.sub("", c.text).rstrip()
            trail = ""
            if body and body[-1] in ".!?;:":
                body, trail = body[:-1], body[-1]
            marks = "".join(f"[E{i}]" for i in c.final_cites)
            out = out.replace(c.text, f"{body} {marks}{trail}", 1)
    out = re.sub(r"[ \t]+\n", "\n", out)
    out = re.sub(r"\n{3,}", "\n\n", out)
    return re.sub(r"[ \t]{2,}", " ", out).strip()
