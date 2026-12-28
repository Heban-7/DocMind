"""The limits of a public server (needs Postgres): each one refuses with a clear message, and only where it should."""

from __future__ import annotations

import time
from collections import namedtuple
from types import SimpleNamespace
from uuid import uuid4

import pytest
from test_api_security import _MINIMAL_PDF, _account, _chat, _upload, client  # noqa: F401 - client is a fixture

from src.api import limits
from src.db.pool import app_tx


@pytest.fixture(autouse=True)
def fresh_limits(pg, monkeypatch):
    """No limits unless a test sets them, empty counters, and a clock that cannot pass into the next hour."""
    for name in limits.PUBLIC:
        monkeypatch.delenv(name, raising=False)
    monkeypatch.delenv("DOCMIND_PUBLIC_LIMITS", raising=False)
    now = int(time.time())
    monkeypatch.setattr(limits, "_now", lambda: now)
    with app_tx() as conn:
        conn.execute("DELETE FROM rate_limits")


@pytest.fixture()
def address(monkeypatch):
    """Lets a test move to another network."""
    where = {"ip": "203.0.113.7"}
    monkeypatch.setattr("src.api.limits.address_hash", lambda _request: where["ip"])
    return where


def _register(client, email: str | None = None):  # noqa: F811
    return client.post("/api/auth/register", json={"email": email or f"{uuid4().hex[:10]}@example.com", "password": "pass-1234"})


def _login(client, email: str, password: str):  # noqa: F811
    return client.post("/api/auth/login", json={"email": email, "password": password})


def test_nothing_is_limited_until_the_switch_is_on(monkeypatch):
    assert {limits.limit(name) for name in limits.PUBLIC} == {0.0}
    monkeypatch.setenv("DOCMIND_PUBLIC_LIMITS", "1")
    assert all(limits.limit(name) == value for name, value in limits.PUBLIC.items())
    monkeypatch.setenv("DOCMIND_LIMIT_DOCUMENTS", "0")
    assert limits.limit("DOCMIND_LIMIT_DOCUMENTS") == 0


def test_sign_ups_are_limited_per_network(client, address, monkeypatch):  # noqa: F811
    monkeypatch.setenv("DOCMIND_LIMIT_SIGNUPS_PER_HOUR", "2")
    assert [_register(client).status_code for _ in range(3)] == [201, 201, 429]
    res = _register(client)
    assert "Too many new accounts" in res.json()["detail"] and 0 < int(res.headers["Retry-After"]) <= 3600
    address["ip"] = "198.51.100.4"
    assert _register(client).status_code == 201


def test_wrong_passwords_are_limited_and_a_right_one_does_not_count(client, address, monkeypatch):  # noqa: F811
    a = _account(client)
    monkeypatch.setenv("DOCMIND_LIMIT_LOGIN_FAILURES", "3")
    for _ in range(5):
        assert _login(client, a["email"], "pass-1234").status_code == 200
    assert [_login(client, a["email"], "wrong").status_code for _ in range(4)] == [401, 401, 401, 429]
    # guessing is over even with the right password, from that network only
    assert _login(client, a["email"].upper(), "pass-1234").status_code == 429
    address["ip"] = "198.51.100.4"
    assert _login(client, a["email"], "pass-1234").status_code == 200


def test_trying_many_emails_from_one_network_is_limited(client, address, monkeypatch):  # noqa: F811
    monkeypatch.setenv("DOCMIND_LIMIT_LOGIN_FAILURES_PER_ADDRESS", "3")
    codes = [_login(client, f"{uuid4().hex[:8]}@example.com", "guess").status_code for _ in range(4)]
    assert codes == [401, 401, 401, 429]


def test_questions_and_field_readings_share_one_limit_per_account(client, monkeypatch):  # noqa: F811
    a, b = _account(client), _account(client)
    doc = _upload(client, a, "Alpha revenue was ETB 9 billion.")["document_id"]
    monkeypatch.setenv("DOCMIND_LIMIT_QUESTIONS_PER_HOUR", "2")
    assert _chat(client, a, f"t-{uuid4().hex}", document_id=doc).status_code == 200
    assert client.post(f"/documents/{doc}/fields", headers=a["h"], json={"schema": "invoice"}).status_code == 202
    for path in ("/chat", "/chat/stream"):
        res = client.post(path, headers=a["h"], json={"message": "And 2024?", "thread_id": f"t-{uuid4().hex}"})
        assert res.status_code == 429 and "2 questions" in res.json()["detail"], path
    assert client.post(f"/documents/{doc}/fields", headers=a["h"], json={"schema": "invoice"}).status_code == 429
    assert _chat(client, b, f"t-{uuid4().hex}").status_code == 200


def _try_upload(client, account, data: bytes | None = None):  # noqa: F811
    data = data or (_MINIMAL_PDF + f"%{uuid4().hex}\n".encode())
    return client.post("/upload", headers=account["h"], files={"file": ("r.pdf", data, "application/pdf")})


def test_an_account_keeps_a_limited_number_of_reports(client, monkeypatch):  # noqa: F811
    a, b = _account(client), _account(client)
    monkeypatch.setenv("DOCMIND_LIMIT_DOCUMENTS", "1")
    data = _MINIMAL_PDF + b"%kept\n"
    first = _upload(client, a, "Alpha", data=data)["document_id"]
    res = _try_upload(client, a)
    assert res.status_code == 409 and "delete it, then try again" in res.json()["detail"]
    assert _try_upload(client, a, data).json()["deduplicated"] is True  # the same file is not a new report
    assert _try_upload(client, b).status_code == 202
    assert client.delete(f"/documents/{first}", headers=a["h"]).status_code == 204
    assert _try_upload(client, a).status_code == 202


def test_pages_a_day_are_limited_and_deleting_does_not_reset_them(client, monkeypatch):  # noqa: F811
    a = _account(client)
    monkeypatch.setenv("DOCMIND_LIMIT_PAGES_PER_DAY", "2")
    first = _upload(client, a, "Alpha")["document_id"]
    assert client.delete(f"/documents/{first}", headers=a["h"]).status_code == 204
    assert _try_upload(client, a).status_code == 202
    res = _try_upload(client, a)
    assert res.status_code == 429 and "has 1 pages, and the account can add 0 more today (2 a day)" in res.json()["detail"]
    assert len(client.get("/documents", headers=a["h"]).json()["documents"]) == 1  # nothing was kept


def test_uploads_wait_while_the_queue_is_long(client, monkeypatch):  # noqa: F811
    a = _account(client)
    monkeypatch.setenv("DOCMIND_LIMIT_QUEUE", "2")
    monkeypatch.setattr("src.jobs.queue.queue_depth", lambda: {"queued": 1, "running": 1, "done": 50})
    res = _try_upload(client, a)
    assert res.status_code == 503 and "busy" in res.json()["detail"] and res.headers["Retry-After"] == "300"
    monkeypatch.setattr("src.jobs.queue.queue_depth", lambda: {"queued": 1, "done": 50})
    assert _try_upload(client, a).status_code == 202


def test_uploads_stop_before_the_disk_is_full(client, monkeypatch):  # noqa: F811
    a = _account(client)
    monkeypatch.setenv("DOCMIND_LIMIT_FREE_DISK_GB", "5")
    usage = namedtuple("usage", "total used free")
    monkeypatch.setattr("src.api.limits.shutil.disk_usage", lambda _p: usage(100, 96, 4 * 1024**3))
    res = _try_upload(client, a)
    assert res.status_code == 503 and "no room" in res.json()["detail"]
    monkeypatch.setattr("src.api.limits.shutil.disk_usage", lambda _p: usage(100, 90, 6 * 1024**3))
    assert _try_upload(client, a).status_code == 202


def test_counters_of_past_windows_are_deleted(client, address, monkeypatch):  # noqa: F811
    monkeypatch.setenv("DOCMIND_LIMIT_SIGNUPS_PER_HOUR", "5")
    now = limits._now()
    monkeypatch.setattr(limits, "_now", lambda: now - 2 * 3600)
    assert _register(client).status_code == 201
    monkeypatch.setattr(limits, "_now", lambda: now)
    address["ip"] = "198.51.100.4"
    assert _register(client).status_code == 201
    with app_tx() as conn:
        assert [r["who"] for r in conn.execute("SELECT who FROM rate_limits").fetchall()] == ["198.51.100.4"]


@pytest.mark.parametrize(
    ("one", "two", "same"),
    [
        ("203.0.113.7", "203.0.113.7", True),
        ("203.0.113.7", "203.0.113.8", False),
        ("::ffff:203.0.113.7", "203.0.113.7", True),
        ("2001:db8:1:2::1", "2001:db8:1:2:aaaa::9", True),  # one home, two devices
        ("2001:db8:1:2::1", "2001:db8:1:3::1", False),
    ],
)
def test_who_counts_as_one_network(one, two, same):
    def h(ip):
        return limits.address_hash(SimpleNamespace(client=SimpleNamespace(host=ip)))

    assert (h(one) == h(two)) is same
    assert one not in h(one)
