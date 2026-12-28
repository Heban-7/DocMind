"""/health/ready (needs Postgres): 503 as soon as the database, the worker or the disk fails."""

from __future__ import annotations

from collections import namedtuple
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from src.api.main import create_app
from src.db import repos
from src.db.pool import tenant_tx
from src.jobs import queue


@pytest.fixture()
def client(pg):
    with TestClient(create_app()) as c:
        yield c


@pytest.fixture()
def job(client):  # noqa: ARG001 - after the pool is up
    """One waiting report; ``set(sql)`` changes its job."""
    p = repos.create_tenant_with_owner(f"{uuid4().hex[:10]}@example.com", "x")
    doc = repos.create_document(p, document_id=repos.new_document_id(), sha256=uuid4().hex, file_name="r.pdf", storage_key="x", status="queued", page_count=1, enqueue=True)

    def change(sql: str) -> None:
        with tenant_tx(p.tenant_id) as conn:
            conn.execute(f"UPDATE jobs SET {sql} WHERE document_id = %s", (doc.id,))  # noqa: S608

    yield change
    repos.delete_document(p, doc.id)


def test_ready_when_everything_works(client):
    res = client.get("/health/ready")
    assert res.status_code == 200 and res.json() == {"status": "ok", "checks": {"database": True, "worker": True, "disk": True}}
    assert client.head("/health/ready").status_code == 200  # what most uptime monitors send


def test_a_report_nobody_reads_is_noticed(client, job):
    assert client.get("/health/ready").status_code == 200  # it has only just arrived
    job("run_after = now() - interval '1 hour'")
    res = client.get("/health/ready")
    assert res.status_code == 503 and res.json()["checks"] == {"database": True, "worker": False, "disk": True}
    assert queue.claim("w1") is not None  # a worker takes it
    assert client.get("/health/ready").status_code == 200
    job("locked_until = now() - interval '1 minute', status = 'queued'")  # and dies
    assert client.get("/health/ready").status_code == 503


def test_a_full_disk_is_noticed(client, monkeypatch):
    usage = namedtuple("usage", "total used free")
    monkeypatch.setattr("src.api.readiness.shutil.disk_usage", lambda _p: usage(1, 1, 1024**2))
    res = client.get("/health/ready")
    assert res.status_code == 503 and res.json()["checks"]["disk"] is False


def test_a_dead_database_is_noticed(client, monkeypatch):
    def down():
        raise ConnectionError("no database")

    monkeypatch.setattr("src.db.pool.get_pool", down)
    res = client.get("/health/ready")
    assert res.status_code == 503 and res.json()["checks"]["database"] is False
    monkeypatch.undo()
