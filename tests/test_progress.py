"""How far the reading of a report is: the bar only grows, and an early question says why it found nothing."""

from datetime import datetime, timezone

from src.db.repos import DocumentRow


def _doc(stage, done, pages=104, status="processing"):
    return DocumentRow(
        id="d", sha256="s", file_name="r.pdf", page_count=pages, status=status, storage_key="k", model_key=None,
        pages_needing_review=0, domain_hint="", stats={}, error=None, created_at=datetime.now(timezone.utc),
        stage=stage, pages_done=done, searchable=True,
    )


def test_the_bar_never_goes_back_from_one_stage_to_the_next():
    steps = [("queued", 0), ("reading", 1), ("reading", 104), ("layout", 0), ("layout", 31), ("layout", 104), ("indexing", 104)]
    shares = [_doc(stage, done).progress for stage, done in steps]
    assert shares == sorted(shares) and shares[-1] < 1.0
    assert _doc("done", 104, status="ready").progress == 1.0


def test_the_first_look_over_the_pages_does_not_count_as_reading_them():
    assert [_doc("reading", 104).pages_read, _doc("layout", 31).pages_read, _doc("indexing", 104).pages_read] == [0, 31, 104]
