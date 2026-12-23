"""The contact page's form (needs Postgres): anyone can write, only the owner reads."""

from __future__ import annotations

from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from src.api.main import create_app


@pytest.fixture()
def client(pg, monkeypatch):
    monkeypatch.delenv("DOCMIND_SMTP_HOST", raising=False)
    with TestClient(create_app()) as c:
        yield c


def _account(client, email: str | None = None) -> dict:
    email = email or f"{uuid4().hex[:10]}@example.com"
    assert client.post("/api/auth/register", json={"email": email, "password": "pass-1234"}).status_code == 201
    token = client.post("/api/auth/login", json={"email": email, "password": "pass-1234"}).json()["access_token"]
    return {"email": email, "h": {"Authorization": f"Bearer {token}"}}


def _message(**extra) -> dict:
    return {
        "name": "Hana",
        "email": "hana@bank.example",
        "organisation": "A bank",
        "topic": "A demo for my team",
        "message": f"Could you show DocMind on our annual report? {uuid4().hex[:6]}",
        **extra,
    }


def _hold_sender(monkeypatch, name: str) -> None:
    # every test client calls from the same address: give each test its own sender
    monkeypatch.setattr("src.api.routes.contact._sender_hash", lambda _request: f"test-{name}-{uuid4().hex}")


def test_a_message_is_kept_and_the_owner_reads_it(client, monkeypatch):
    _hold_sender(monkeypatch, "kept")
    owner = f"owner-{uuid4().hex[:6]}@example.com"
    monkeypatch.setenv("DOCMIND_ADMIN_EMAILS", f"someone@example.com, {owner.upper()}")
    sent = _message()
    assert client.post("/contact", json=sent).json() == {"ok": True}

    account = _account(client, owner)
    assert client.get("/api/auth/me", headers=account["h"]).json()["is_admin"] is True
    got = client.get("/contact/messages", headers=account["h"])
    assert got.status_code == 200
    mine = [m for m in got.json()["messages"] if m["message"] == sent["message"]]
    assert len(mine) == 1 and mine[0]["email"] == "hana@bank.example" and mine[0]["read_at"] is None

    assert client.post(f"/contact/messages/{mine[0]['id']}/read", headers=account["h"]).status_code == 200
    again = [m for m in client.get("/contact/messages", headers=account["h"]).json()["messages"] if m["id"] == mine[0]["id"]]
    assert again[0]["read_at"] is not None


def test_other_accounts_and_visitors_cannot_read_messages(client, monkeypatch):
    monkeypatch.setenv("DOCMIND_ADMIN_EMAILS", "owner@example.com")
    account = _account(client)
    assert client.get("/api/auth/me", headers=account["h"]).json()["is_admin"] is False
    assert client.get("/contact/messages", headers=account["h"]).status_code == 403
    assert client.get("/contact/messages").status_code == 401
    assert client.post(f"/contact/messages/{uuid4()}/read", headers=account["h"]).status_code == 403


def test_the_hidden_field_drops_a_message_quietly(client, monkeypatch):
    _hold_sender(monkeypatch, "trap")
    owner = f"owner-{uuid4().hex[:6]}@example.com"
    monkeypatch.setenv("DOCMIND_ADMIN_EMAILS", owner)
    sent = _message(website="http://spam.example")
    assert client.post("/contact", json=sent).json() == {"ok": True}
    account = _account(client, owner)
    assert not [m for m in client.get("/contact/messages", headers=account["h"]).json()["messages"] if m["message"] == sent["message"]]


@pytest.mark.parametrize(
    "bad",
    [{"email": "not-an-address"}, {"message": "short"}, {"name": ""}, {"extra": "field"}],
)
def test_incomplete_messages_are_refused(client, bad):
    assert client.post("/contact", json=_message(**bad)).status_code == 422


def test_one_sender_is_limited_to_a_few_messages_an_hour(client, monkeypatch):
    monkeypatch.setattr("src.api.routes.contact._sender_hash", lambda _request: f"test-limit-{id(client)}")
    codes = [client.post("/contact", json=_message()).status_code for _ in range(6)]
    assert codes[:5] == [200] * 5 and codes[5] == 429
