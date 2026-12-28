"""Tenants, users, documents, page ledgers and chat threads.

Users and tenants are read before a tenant is known (login), so they are the
only tables without row-level security. Everything else goes through
``tenant_tx``: a row of another tenant is simply not there.
"""

from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass
from datetime import datetime
from typing import Any
from uuid import UUID, uuid4

import psycopg
from psycopg.types.json import Jsonb

from src.db.pool import app_tx, tenant_tx
from src.stores.pg import as_uuid


class AccessDeniedError(LookupError):
    """The resource does not exist for this caller (deliberately not 403)."""


class EmailTakenError(ValueError):
    pass


@dataclass(frozen=True)
class Principal:
    """Who is calling: a user inside one tenant."""

    user_id: str
    tenant_id: str

    def __post_init__(self) -> None:
        if as_uuid(self.user_id) is None or as_uuid(self.tenant_id) is None:
            raise ValueError("Principal ids must be UUIDs")


# --- Users and tenants (no RLS) ------------------------------------------------


def create_tenant_with_owner(email: str, hashed_password: str, *, tenant_name: str = "") -> Principal:
    """Register a user in a new tenant of their own, as its owner."""
    clean = email.strip().lower()
    try:
        with app_tx() as conn:
            tenant = conn.execute(
                "INSERT INTO tenants (name) VALUES (%s) RETURNING id", (tenant_name or clean,)
            ).fetchone()
            user = conn.execute(
                "INSERT INTO users (tenant_id, email, hashed_password, role) VALUES (%s, %s, %s, 'owner') RETURNING id",
                (tenant["id"], clean, hashed_password),
            ).fetchone()
    except psycopg.errors.UniqueViolation as exc:
        raise EmailTakenError(clean) from exc
    return Principal(user_id=str(user["id"]), tenant_id=str(tenant["id"]))


def get_user_by_email(email: str) -> dict | None:
    with app_tx() as conn:
        row = conn.execute(
            "SELECT id, tenant_id, email, hashed_password FROM users WHERE email = %s", (email.strip().lower(),)
        ).fetchone()
    return _stringify(row)


def get_user(user_id: str) -> dict | None:
    uid = as_uuid(user_id)
    if uid is None:
        return None
    with app_tx() as conn:
        row = conn.execute("SELECT id, tenant_id, email FROM users WHERE id = %s", (uid,)).fetchone()
    return _stringify(row)


def _stringify(row: dict | None) -> dict | None:
    if row is None:
        return None
    return {k: (str(v) if isinstance(v, UUID) else v) for k, v in row.items()}


# --- Documents -------------------------------------------------------------------


@dataclass(frozen=True)
class DocumentRow:
    id: str
    sha256: str
    file_name: str
    page_count: int
    status: str
    storage_key: str
    model_key: str | None
    pages_needing_review: int
    domain_hint: str
    stats: dict[str, Any]
    error: str | None
    created_at: datetime
    stage: str = ""
    pages_done: int = 0
    searchable: bool = False

    @property
    def progress(self) -> float:
        """Share of the reading that is done. The stages follow one another, so it only grows."""
        if self.status == "ready":
            return 1.0
        start, end = _STAGE_SHARE.get(self.stage, (0.0, 0.0))
        done = min(1.0, self.pages_done / self.page_count) if self.page_count else 0.0
        return round(start + (end - start) * done, 3)

    @property
    def pages_read(self) -> int:
        """Pages read in full; the first look over every page ("reading") does not count."""
        if self.status == "ready" or self.stage == "indexing":
            return self.page_count
        return min(self.pages_done, self.page_count) if self.stage == "layout" else 0


# where each stage of the reading starts and ends, roughly by the time it takes
_STAGE_SHARE = {"reading": (0.0, 0.1), "layout": (0.1, 0.9), "indexing": (0.9, 0.95)}

_DOC_COLUMNS = (
    "id, sha256, file_name, page_count, status, storage_key, model_key, pages_needing_review,"
    " domain_hint, stats, error, created_at, stage, pages_done, searchable"
)


def _doc(row: dict | None) -> DocumentRow | None:
    if row is None:
        return None
    data = dict(row)
    data["id"] = str(data["id"])
    return DocumentRow(**data)


def new_document_id() -> str:
    return str(uuid4())


def create_document(
    principal: Principal,
    *,
    document_id: str,
    sha256: str,
    file_name: str,
    storage_key: str,
    status: str = "processing",
    page_count: int = 0,
    enqueue: bool = False,
) -> DocumentRow:
    """Create the document row; with ``enqueue`` also add its ingest job, atomically."""
    with tenant_tx(principal.tenant_id) as conn:
        row = conn.execute(
            "INSERT INTO documents (id, sha256, file_name, storage_key, status, page_count, created_by, stage)"
            f" VALUES (%s, %s, %s, %s, %s, %s, %s, %s) RETURNING {_DOC_COLUMNS}",
            (document_id, sha256, file_name, storage_key, status, page_count, principal.user_id, status),
        ).fetchone()
        if enqueue:
            from src.jobs.queue import enqueue as add_job

            add_job(principal.tenant_id, document_id, conn=conn)
    return _doc(row)


def requeue_document(principal: Principal, document_id: str, *, file_name: str) -> DocumentRow:
    """A failed document uploaded again: queue a fresh ingest job for it."""
    with tenant_tx(principal.tenant_id) as conn:
        row = conn.execute(
            "UPDATE documents SET status = 'queued', stage = 'queued', error = NULL, pages_done = 0,"
            f" file_name = %s, updated_at = now() WHERE id = %s RETURNING {_DOC_COLUMNS}",
            (file_name, document_id),
        ).fetchone()
        from src.jobs.queue import enqueue as add_job

        add_job(principal.tenant_id, document_id, conn=conn)
    return _doc(row)


def get_document(tenant_id: str, document_id: str) -> DocumentRow | None:
    did = as_uuid(document_id)
    if did is None:
        return None
    with tenant_tx(tenant_id) as conn:
        row = conn.execute(f"SELECT {_DOC_COLUMNS} FROM documents WHERE id = %s", (did,)).fetchone()
    return _doc(row)


def require_document(tenant_id: str, document_id: str) -> DocumentRow:
    doc = get_document(tenant_id, document_id)
    if doc is None:
        raise AccessDeniedError(f"Document {document_id!r} not found.")
    return doc


def find_document_by_sha(tenant_id: str, sha256: str) -> DocumentRow | None:
    with tenant_tx(tenant_id) as conn:
        row = conn.execute(f"SELECT {_DOC_COLUMNS} FROM documents WHERE sha256 = %s", (sha256,)).fetchone()
    return _doc(row)


def list_documents(tenant_id: str, *, ready_only: bool = False) -> list[DocumentRow]:
    sql = f"SELECT {_DOC_COLUMNS} FROM documents"
    if ready_only:
        sql += " WHERE status = 'ready'"
    with tenant_tx(tenant_id) as conn:
        rows = conn.execute(sql + " ORDER BY created_at DESC").fetchall()
    return [_doc(r) for r in rows]


def count_documents(tenant_id: str) -> int:
    with tenant_tx(tenant_id) as conn:
        return conn.execute("SELECT count(*) AS n FROM documents").fetchone()["n"]


def delete_document(principal: Principal, document_id: str) -> list[str]:
    """Delete a document with all that was read from it, and the chats about it.

    The database removes its pages, chunks, facts, jobs and fields with it.
    A chat pinned to it quotes it, so that goes too; returns the ids of those
    chats, whose memory the caller deletes. The usage ledger keeps its costs.
    """
    did = as_uuid(document_id)
    if did is None:
        raise AccessDeniedError(f"Document {document_id!r} not found.")
    with tenant_tx(principal.tenant_id) as conn:
        threads = conn.execute("DELETE FROM threads WHERE document_id = %s RETURNING id", (did,)).fetchall()
        gone = conn.execute("DELETE FROM documents WHERE id = %s RETURNING id", (did,)).fetchone()
        if gone is None:
            raise AccessDeniedError(f"Document {document_id!r} not found.")
    return [r["id"] for r in threads]


def mark_document_processing(tenant_id: str, document_id: str, *, file_name: str | None = None) -> None:
    with tenant_tx(tenant_id) as conn:
        conn.execute(
            "UPDATE documents SET status = 'processing', error = NULL, file_name = coalesce(%s, file_name),"
            " updated_at = now() WHERE id = %s",
            (file_name, document_id),
        )


def set_progress(tenant_id: str, document_id: str, *, stage: str, pages_done: int, page_count: int | None = None) -> bool:
    """Record how far the reading is; False when the document has been deleted."""
    with tenant_tx(tenant_id) as conn:
        cur = conn.execute(
            "UPDATE documents SET stage = %s, pages_done = %s, page_count = coalesce(%s, page_count),"
            " updated_at = now() WHERE id = %s",
            (stage, pages_done, page_count, document_id),
        )
        return cur.rowcount > 0


def mark_searchable(tenant_id: str, document_id: str) -> None:
    """The quick index is in place: answers may use this document already."""
    with tenant_tx(tenant_id) as conn:
        conn.execute("UPDATE documents SET searchable = true, updated_at = now() WHERE id = %s", (document_id,))


def mark_document_failed(tenant_id: str, document_id: str, error: str, *, final: bool = True) -> None:
    """Record an error; ``final=False`` keeps the document queued for a retry."""
    with tenant_tx(tenant_id) as conn:
        if final:
            conn.execute(
                "UPDATE documents SET status = 'failed', stage = 'failed', searchable = false, error = %s,"
                " updated_at = now() WHERE id = %s",
                (error[:2000], document_id),
            )
        else:
            conn.execute(
                "UPDATE documents SET status = 'queued', stage = 'retrying', error = %s, updated_at = now()"
                " WHERE id = %s",
                (error[:2000], document_id),
            )


def mark_document_ready(
    tenant_id: str,
    document_id: str,
    *,
    page_count: int,
    model_key: str | None,
    ledger: list[dict[str, Any]],
    domain_hint: str = "",
    stats: dict[str, Any] | None = None,
) -> None:
    """Write the page ledger and flip the document to ``ready`` in one transaction."""
    needing_review = sum(1 for p in ledger if p.get("needs_review"))
    rows = [
        (
            document_id,
            int(p["page"]),
            str(p.get("engine") or "none"),
            float(p.get("confidence") or 0.0),
            Jsonb(list(p.get("flags") or [])),
            bool(p.get("needs_review")),
            float(p.get("seconds") or 0.0),
            float(p.get("cost_usd") or 0.0),
        )
        for p in ledger
    ]
    with tenant_tx(tenant_id) as conn:
        conn.execute("DELETE FROM pages WHERE document_id = %s", (document_id,))
        with conn.cursor() as cur:
            cur.executemany(
                "INSERT INTO pages (document_id, number, engine, confidence, flags, needs_review, seconds, cost_usd)"
                " VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
                rows,
            )
        conn.execute(
            "UPDATE documents SET status = 'ready', error = NULL, page_count = %s, model_key = %s,"
            " pages_needing_review = %s, domain_hint = %s, stats = %s, stage = 'done', pages_done = %s,"
            " searchable = true, updated_at = now() WHERE id = %s",
            (page_count, model_key, needing_review, domain_hint, Jsonb(stats or {}), page_count, document_id),
        )


def page_ledger(tenant_id: str, document_id: str) -> list[dict[str, Any]]:
    did = as_uuid(document_id)
    if did is None:
        return []
    with tenant_tx(tenant_id) as conn:
        rows = conn.execute(
            "SELECT number, engine, confidence, flags, needs_review, seconds, cost_usd FROM pages"
            " WHERE document_id = %s ORDER BY number",
            (did,),
        ).fetchall()
    return [dict(r) for r in rows]


def table_rows_for_questions(tenant_id: str, document_id: str, limit: int = 400) -> list[dict[str, Any]]:
    """Labels of the table rows read from a document, for suggested questions."""
    did = as_uuid(document_id)
    if did is None:
        return []
    with tenant_tx(tenant_id) as conn:
        rows = conn.execute(
            "SELECT row_label, metric, column_label, period_key, page_number FROM facts"
            " WHERE document_id = %s AND source = 'table' AND confidence >= 0.6"
            " ORDER BY page_number, row_index NULLS LAST LIMIT %s",
            (did, limit),
        ).fetchall()
    return [dict(r) for r in rows]


# --- Chat threads ----------------------------------------------------------------

_THREAD_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$")


@dataclass(frozen=True)
class ThreadRow:
    id: str
    user_id: str
    document_id: str | None
    title: str
    message_count: int
    updated_at: datetime


def _thread(row: dict | None) -> ThreadRow | None:
    if row is None:
        return None
    return ThreadRow(
        id=row["id"],
        user_id=str(row["user_id"]),
        document_id=str(row["document_id"]) if row["document_id"] else None,
        title=row["title"],
        message_count=row["message_count"],
        updated_at=row["updated_at"],
    )


def valid_thread_id(thread_id: str) -> bool:
    return bool(thread_id) and bool(_THREAD_ID.match(thread_id))


def claim_thread(principal: Principal, thread_id: str, document_id: str | None = None) -> ThreadRow:
    """Create the thread for this user, or confirm they already own it.

    A thread that belongs to another user (or does not pass validation) is
    reported as not found. Ownership never moves. A document pin is updated
    when one is given.
    """
    if not valid_thread_id(thread_id):
        raise AccessDeniedError(f"Thread {thread_id!r} not found.")
    did = as_uuid(document_id) if document_id else None
    with tenant_tx(principal.tenant_id) as conn:
        conn.execute(
            "INSERT INTO threads (id, user_id, document_id) VALUES (%s, %s, %s)"
            " ON CONFLICT (tenant_id, id) DO NOTHING",
            (thread_id, principal.user_id, did),
        )
        row = conn.execute(
            "SELECT id, user_id, document_id, title, message_count, updated_at FROM threads WHERE id = %s",
            (thread_id,),
        ).fetchone()
        if row is None or str(row["user_id"]) != principal.user_id:
            raise AccessDeniedError(f"Thread {thread_id!r} not found.")
        if did and str(row["document_id"] or "") != did:
            row = conn.execute(
                "UPDATE threads SET document_id = %s, updated_at = now() WHERE id = %s"
                " RETURNING id, user_id, document_id, title, message_count, updated_at",
                (did, thread_id),
            ).fetchone()
    return _thread(row)


def get_thread(principal: Principal, thread_id: str) -> ThreadRow:
    """The caller's own thread; anything else is not found (fail closed)."""
    if not valid_thread_id(thread_id):
        raise AccessDeniedError(f"Thread {thread_id!r} not found.")
    with tenant_tx(principal.tenant_id) as conn:
        row = conn.execute(
            "SELECT id, user_id, document_id, title, message_count, updated_at FROM threads"
            " WHERE id = %s AND user_id = %s",
            (thread_id, principal.user_id),
        ).fetchone()
    if row is None:
        raise AccessDeniedError(f"Thread {thread_id!r} not found.")
    return _thread(row)


def record_turn(principal: Principal, thread_id: str, *, question: str, messages_added: int = 2) -> bool:
    """Count a question and its answer; False when the chat was deleted meanwhile."""
    title = question.strip()
    title = title[:60] + ("..." if len(title) > 60 else "")
    with tenant_tx(principal.tenant_id) as conn:
        cur = conn.execute(
            "UPDATE threads SET message_count = message_count + %s,"
            " title = CASE WHEN title = '' THEN %s ELSE title END, updated_at = now()"
            " WHERE id = %s AND user_id = %s",
            (messages_added, title, thread_id, principal.user_id),
        )
        return cur.rowcount > 0


def answer_hash(text: str) -> str:
    """The key that ties a stored answer to its message in the chat history."""
    return hashlib.sha256((text or "").strip().encode("utf-8")).hexdigest()


def save_answer(
    principal: Principal,
    thread_id: str,
    *,
    text: str,
    status: str,
    provenance: list[dict[str, Any]],
    usage: dict[str, Any],
    marked: str = "",
) -> None:
    """Keep what an answer cited and cost, so a reopened chat can show it."""
    with tenant_tx(principal.tenant_id) as conn:
        conn.execute(
            "INSERT INTO chat_answers (thread_id, answer_hash, status, provenance, usage, answer_marked)"
            " SELECT %s, %s, %s, %s, %s, %s WHERE EXISTS"
            " (SELECT 1 FROM threads WHERE id = %s AND user_id = %s)",
            (thread_id, answer_hash(text), status or "answered", Jsonb(provenance or []), Jsonb(usage or {}),
             marked or "", thread_id, principal.user_id),
        )


def answers_for_thread(principal: Principal, thread_id: str) -> dict[str, dict[str, Any]]:
    """The caller's stored answers in one thread, by answer hash (newest wins)."""
    with tenant_tx(principal.tenant_id) as conn:
        rows = conn.execute(
            "SELECT a.answer_hash, a.status, a.provenance, a.usage, a.answer_marked FROM chat_answers a"
            " JOIN threads t ON t.tenant_id = a.tenant_id AND t.id = a.thread_id"
            " WHERE a.thread_id = %s AND t.user_id = %s ORDER BY a.created_at, a.id",
            (thread_id, principal.user_id),
        ).fetchall()
    return {
        r["answer_hash"]: {"status": r["status"], "provenance": r["provenance"], "usage": r["usage"], "marked": r["answer_marked"]}
        for r in rows
    }


def list_threads(principal: Principal) -> list[ThreadRow]:
    with tenant_tx(principal.tenant_id) as conn:
        rows = conn.execute(
            "SELECT id, user_id, document_id, title, message_count, updated_at FROM threads"
            " WHERE user_id = %s AND message_count > 0 ORDER BY updated_at DESC",
            (principal.user_id,),
        ).fetchall()
    return [_thread(r) for r in rows]


# --- contact messages (no tenant: see migration 009) ---------------------------


def save_contact_message(*, name: str, email: str, organisation: str, topic: str, message: str, sender_hash: str) -> str:
    """Keep a message from the contact page; returns its id."""
    mid = uuid4()
    with app_tx() as conn:
        conn.execute(
            "INSERT INTO contact_messages (id, name, email, organisation, topic, message, sender_hash)"
            " VALUES (%s, %s, %s, %s, %s, %s, %s)",
            (mid, name, email, organisation, topic, message, sender_hash),
        )
    return str(mid)


def recent_contact_count(sender_hash: str, *, minutes: int = 60) -> int:
    """How many messages this sender sent in the last ``minutes``."""
    with app_tx() as conn:
        row = conn.execute(
            "SELECT count(*) AS n FROM contact_messages WHERE sender_hash = %s AND created_at > now() - make_interval(mins => %s)",
            (sender_hash, minutes),
        ).fetchone()
    return int(row["n"]) if row else 0


def list_contact_messages(limit: int = 200) -> list[dict]:
    """The newest messages first, for the site's owner."""
    with app_tx() as conn:
        rows = conn.execute(
            "SELECT id, name, email, organisation, topic, message, created_at, read_at FROM contact_messages"
            " ORDER BY created_at DESC LIMIT %s",
            (limit,),
        ).fetchall()
    return [_stringify(r) for r in rows]


def mark_contact_message_read(message_id: str) -> bool:
    mid = as_uuid(message_id)
    if mid is None:
        return False
    with app_tx() as conn:
        cur = conn.execute("UPDATE contact_messages SET read_at = coalesce(read_at, now()) WHERE id = %s", (mid,))
    return cur.rowcount > 0


# --- Limits (no tenant: some are counted before anyone has signed in) ----------


def count_up(kind: str, who: str, start: datetime, end: datetime, *, n: int, most: int) -> bool:
    """Add ``n`` to a counter unless that would pass ``most``; False when it would."""
    if n > most:
        return False
    with app_tx() as conn:
        row = conn.execute(
            "INSERT INTO rate_limits (kind, who, window_start, ends_at, count) VALUES (%(kind)s, %(who)s, %(start)s, %(end)s, %(n)s)"
            " ON CONFLICT (kind, who, window_start) DO UPDATE SET count = rate_limits.count + %(n)s"
            " WHERE rate_limits.count + %(n)s <= %(most)s RETURNING count",
            {"kind": kind, "who": who, "start": start, "end": end, "n": n, "most": most},
        ).fetchone()
        if row is not None and row["count"] == n:  # a new window: a good moment to drop the old ones
            conn.execute("DELETE FROM rate_limits WHERE ends_at < now()")
    return row is not None


def count_down(kind: str, who: str, start: datetime) -> None:
    with app_tx() as conn:
        conn.execute(
            "UPDATE rate_limits SET count = greatest(0, count - 1) WHERE kind = %s AND who = %s AND window_start = %s",
            (kind, who, start),
        )


def counted(kind: str, who: str, start: datetime) -> int:
    with app_tx() as conn:
        row = conn.execute(
            "SELECT count FROM rate_limits WHERE kind = %s AND who = %s AND window_start = %s", (kind, who, start)
        ).fetchone()
    return row["count"] if row else 0
