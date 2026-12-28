"""Deleting a report (needs Postgres): everything read from it goes, for its owner only, even while it is being read."""

from __future__ import annotations

import json
from pathlib import Path
from uuid import uuid4

import jwt
import pytest
from test_api_security import _MINIMAL_PDF, _account, _chat, _model_with, _upload, client  # noqa: F401 - client is a fixture

from src.agents.memory import checkpoint_key
from src.db.pool import admin_connection, tenant_tx
from src.jobs.worker import run_once
from src.storage.blobs import LocalBlobStore, document_prefix


def _tenant(account) -> str:
    return jwt.decode(account["token"], options={"verify_signature": False})["tid"]


def _folder(account, doc: str) -> Path:
    return LocalBlobStore().root / document_prefix(_tenant(account), doc)


def _checkpoints(key: str) -> int:
    with admin_connection() as conn:
        return sum(
            conn.execute(f"SELECT count(*) AS n FROM {t} WHERE thread_id = %s", (key,)).fetchone()["n"]  # noqa: S608
            for t in ("checkpoints", "checkpoint_blobs", "checkpoint_writes")
        )


def test_a_deleted_report_leaves_nothing_behind_but_its_cost(client):  # noqa: F811
    a = _account(client)
    doc = _upload(client, a, "Alpha revenue was ETB 9 billion.")["document_id"]
    other = _upload(client, a, "Beta revenue was ETB 5 billion.")["document_id"]
    about, everywhere, about_other = (f"t-{uuid4().hex}" for _ in range(3))
    assert _chat(client, a, about, document_id=doc).status_code == 200
    assert _chat(client, a, about_other, document_id=other).status_code == 200
    assert _chat(client, a, everywhere).status_code == 200
    client.post(f"/documents/{doc}/fields", headers=a["h"], json={"schema": "invoice"})
    assert (_folder(a, doc) / "source.pdf").is_file() and (_folder(a, doc) / "model.json").is_file()
    assert _checkpoints(checkpoint_key(_tenant(a), about)) > 0
    spent = client.get("/usage", headers=a["h"]).json()["spent_usd"]

    assert client.delete(f"/documents/{doc}", headers=a["h"]).status_code == 204

    assert not _folder(a, doc).exists() and _folder(a, other).exists()
    assert _checkpoints(checkpoint_key(_tenant(a), about)) == 0
    with tenant_tx(_tenant(a)) as conn:
        for table in ("pages", "chunks", "facts", "page_indexes", "jobs", "field_extractions"):
            n = conn.execute(f"SELECT count(*) AS n FROM {table} WHERE document_id = %s", (doc,)).fetchone()["n"]  # noqa: S608
            assert n == 0, table
    for path in (f"/documents/{doc}", f"/documents/{doc}/pdf", f"/history/{about}"):
        assert client.get(path, headers=a["h"]).status_code == 404, path
    assert client.delete(f"/documents/{doc}", headers=a["h"]).status_code == 404
    assert [d["document_id"] for d in client.get("/documents", headers=a["h"]).json()["documents"]] == [other]
    assert {t["thread_id"] for t in client.get("/threads", headers=a["h"]).json()["threads"]} == {about_other, everywhere}
    # what it cost stays in this month's spending
    assert spent > 0 and client.get("/usage", headers=a["h"]).json()["spent_usd"] == spent


def test_nobody_else_can_delete_a_report(client):  # noqa: F811
    a, b = _account(client), _account(client)
    doc = _upload(client, a, "Alpha revenue")["document_id"]
    assert client.delete(f"/documents/{doc}").status_code == 401
    assert client.delete(f"/documents/{doc}", headers=b["h"]).status_code == 404
    assert client.delete("/documents/not-a-uuid", headers=a["h"]).status_code == 404
    link = client.post(f"/documents/{doc}/link", headers=a["h"]).json()["url"]
    assert client.delete(f"/documents/{doc}?{link.split('?', 1)[1]}").status_code == 401  # a file link only reads
    assert client.get(f"/documents/{doc}/pdf", headers=a["h"]).status_code == 200


def test_the_same_file_can_be_added_again_after_deleting_it(client):  # noqa: F811
    a = _account(client)
    data = _MINIMAL_PDF + b"%again\n"
    first = _upload(client, a, "Alpha revenue", data=data)["document_id"]
    client.delete(f"/documents/{first}", headers=a["h"])
    again = _upload(client, a, "Alpha revenue", data=data)
    assert again["deduplicated"] is False and again["document_id"] != first
    assert client.get(f"/documents/{again['document_id']}", headers=a["h"]).json()["status"] == "indexed"


def test_deleting_a_report_before_it_is_read_empties_the_queue(client):  # noqa: F811
    a = _account(client)
    data = _MINIMAL_PDF + f"%{uuid4().hex}\n".encode()
    doc = client.post("/upload", headers=a["h"], files={"file": ("r.pdf", data, "application/pdf")}).json()["document_id"]
    assert client.delete(f"/documents/{doc}", headers=a["h"]).status_code == 204
    assert run_once() == 0


@pytest.mark.parametrize("when", ["before the next page", "after the last page"])
def test_deleting_a_report_while_it_is_read_stops_the_reading(client, monkeypatch, when):  # noqa: F811
    a = _account(client)
    data = _MINIMAL_PDF + f"%{uuid4().hex}\n".encode()
    seen = []

    def extract(_pdf, on_progress=None, **_kw):
        assert client.delete(f"/documents/{doc}", headers=a["h"]).status_code == 204
        if when == "before the next page":
            on_progress("layout", 1, 1)
            seen.append("went on reading")
        return _model_with("Alpha revenue")

    doc = client.post("/upload", headers=a["h"], files={"file": ("r.pdf", data, "application/pdf")}).json()["document_id"]
    monkeypatch.setattr("src.document.extract.extract_document", extract)
    assert run_once() == 1
    assert seen == [] and not _folder(a, doc).exists()
    assert client.get("/documents", headers=a["h"]).json()["documents"] == []


def test_the_lanes_stop_when_a_finished_page_is_refused(monkeypatch, tmp_path):
    from src.document import docling_engine as engine

    read: list[int] = []
    monkeypatch.setattr(engine, "converter", lambda *_a: None)
    monkeypatch.setattr(engine, "_batch_size", lambda: 1)
    monkeypatch.setattr(engine, "_convert_batch", lambda _c, _p, batch, _t: read.extend(batch) or {p: engine.DoclingPage() for p in batch})

    def refuse(_page):
        raise RuntimeError("deleted")

    for lanes in (1, 2):
        read.clear()
        with pytest.raises(RuntimeError, match="deleted"):
            engine.convert_pages(tmp_path / "x.pdf", list(range(1, 21)), [], on_page_done=refuse, lanes=lanes)
        assert len(read) <= lanes


def test_progress_events_end_when_the_report_is_deleted(client):  # noqa: F811
    from src.api.services import document_events
    from src.db.repos import Principal

    a = _account(client)
    data = _MINIMAL_PDF + f"%{uuid4().hex}\n".encode()
    doc = client.post("/upload", headers=a["h"], files={"file": ("r.pdf", data, "application/pdf")}).json()["document_id"]
    claims = jwt.decode(a["token"], options={"verify_signature": False})
    events = document_events(doc, principal=Principal(user_id=claims["sub"], tenant_id=claims["tid"]), interval=0)
    assert json.loads(next(events).split("data: ", 1)[1])["status"] == "queued"
    client.delete(f"/documents/{doc}", headers=a["h"])
    assert next(events) == 'event: end\ndata: {"status": "deleted"}\n\n'


def test_an_answer_finished_after_the_delete_is_not_kept(client, monkeypatch):  # noqa: F811
    from src.api import services

    a = _account(client)
    doc = _upload(client, a, "Alpha revenue was ETB 9 billion.")["document_id"]
    thread = f"t-{uuid4().hex}"
    asked = services._ask

    def slow(*args, **kw):
        answer = asked(*args, **kw)
        assert client.delete(f"/documents/{doc}", headers=a["h"]).status_code == 204
        return answer

    monkeypatch.setattr(services, "_ask", slow)
    assert _chat(client, a, thread, document_id=doc).status_code == 200
    assert client.get(f"/history/{thread}", headers=a["h"]).status_code == 404
    assert _checkpoints(checkpoint_key(_tenant(a), thread)) == 0
