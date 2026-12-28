"""Limits for a server that anyone on the internet can reach.

A public DocMind is one small machine and a few dollars of model money, so
one person (or one script) must not be able to use it all up. The spending
caps in ``src.llm.ledger`` guard the money; these guard the accounts, the
reading queue and the disk.

``DOCMIND_PUBLIC_LIMITS=1`` turns them all on with the values below. It is off
by default, for local development. Any single limit can be set with its own
variable, whether the switch is on or not; 0 means no limit.

Counts are kept in Postgres, so they hold across several API processes and
restarts. A visitor is known only by a salted hash of their network address.
"""

from __future__ import annotations

import hashlib
import ipaddress
import logging
import os
import shutil
import time
from datetime import datetime, timezone
from pathlib import Path

from fastapi import Request, status
from fastapi.responses import JSONResponse

from src.db import repos
from src.db.repos import Principal

logger = logging.getLogger("docmind.limits")

HOUR = 3600
DAY = 24 * HOUR
LOGIN_WINDOW = 15 * 60

# variable -> its value when DOCMIND_PUBLIC_LIMITS is on
PUBLIC = {
    "DOCMIND_LIMIT_SIGNUPS_PER_HOUR": 5,  # new accounts from one address
    "DOCMIND_LIMIT_LOGIN_FAILURES": 10,  # wrong passwords for one email from one address, in 15 minutes
    "DOCMIND_LIMIT_LOGIN_FAILURES_PER_ADDRESS": 30,  # the same for any email
    "DOCMIND_LIMIT_QUESTIONS_PER_HOUR": 60,  # questions and field readings of one account
    "DOCMIND_LIMIT_DOCUMENTS": 20,  # reports one account keeps
    "DOCMIND_LIMIT_PAGES_PER_DAY": 300,  # pages one account adds in a day (UTC)
    "DOCMIND_LIMIT_QUEUE": 20,  # reports waiting to be read, over all accounts
    "DOCMIND_LIMIT_FREE_DISK_GB": 5,  # uploads stop when less than this is free
}


class LimitReachedError(Exception):
    """A limit of this server was reached; the message says which, and what to do."""

    def __init__(self, message: str, *, http_status: int = status.HTTP_429_TOO_MANY_REQUESTS, retry_after: int | None = None):
        super().__init__(message)
        self.http_status = http_status
        self.retry_after = retry_after


async def limit_response(_request: Request, exc: LimitReachedError) -> JSONResponse:
    headers = {"Retry-After": str(exc.retry_after)} if exc.retry_after else None
    return JSONResponse({"detail": str(exc)}, status_code=exc.http_status, headers=headers)


def public_limits() -> bool:
    return os.getenv("DOCMIND_PUBLIC_LIMITS", "0").strip().lower() in {"1", "true", "yes"}


def limit(name: str) -> float:
    """The limit's value now; 0 when there is none."""
    raw = os.getenv(name, "").strip()
    if raw:
        return max(0.0, float(raw))
    return float(PUBLIC[name]) if public_limits() else 0.0


# --- Who is calling ------------------------------------------------------------


def network_of(host: str) -> str:
    """One caller's address. A home or phone gets a whole IPv6 /64, so that counts as one."""
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        return host
    if isinstance(ip, ipaddress.IPv6Address):
        if ip.ipv4_mapped is not None:
            return str(ip.ipv4_mapped)
        return str(ipaddress.ip_network((ip, 64), strict=False).network_address)
    return str(ip)


def address_hash(request: Request) -> str:
    """The caller's network address as a salted hash (the address is never stored).

    Behind a proxy, uvicorn must run with ``--proxy-headers``; otherwise every
    visitor has the proxy's address and shares one limit.
    """
    host = network_of(request.client.host) if request.client else ""
    salt = os.getenv("JWT_SECRET_KEY", "") or "docmind"
    return hashlib.sha256(f"{salt}|{host}".encode()).hexdigest()


# --- Counting ------------------------------------------------------------------


def _now() -> int:
    return int(time.time())


def _window(seconds: int) -> tuple[datetime, datetime]:
    start = _now() // seconds * seconds
    return datetime.fromtimestamp(start, timezone.utc), datetime.fromtimestamp(start + seconds, timezone.utc)


def _seconds_left(seconds: int) -> int:
    return seconds - _now() % seconds


def _wait(seconds: int) -> str:
    minutes = max(1, -(-seconds // 60))
    if minutes < 60:
        return f"{minutes} minute{'s' if minutes > 1 else ''}"
    hours = -(-minutes // 60)
    return f"{hours} hour{'s' if hours > 1 else ''}"


def _take(kind: str, who: str, most: float, seconds: int, n: int = 1) -> bool:
    """Count ``n`` more, if that stays within ``most`` for this window."""
    if most <= 0:
        return True
    start, end = _window(seconds)
    return repos.count_up(kind, who, start, end, n=n, most=int(most))


def _give_back(kind: str, who: str, seconds: int) -> None:
    repos.count_down(kind, who, _window(seconds)[0])


# --- The limits ----------------------------------------------------------------


def count_signup(request: Request) -> None:
    if not _take("signup", address_hash(request), limit("DOCMIND_LIMIT_SIGNUPS_PER_HOUR"), HOUR):
        left = _seconds_left(HOUR)
        raise LimitReachedError(
            f"Too many new accounts from this network in the last hour. Try again in {_wait(left)}.", retry_after=left
        )


class LoginAttempt:
    """Counts a sign-in as failed before the password is checked, and takes that back when it is right.

    Counting first means a burst of guesses sent at the same moment is limited too.
    The count for one email holds only from the same address, so a stranger
    cannot lock somebody out of their own account.
    """

    def __init__(self, request: Request, email: str):
        address = address_hash(request)
        pair = hashlib.sha256(f"{address}|{email.strip().lower()}".encode()).hexdigest()
        self._counts = [
            ("login", pair, limit("DOCMIND_LIMIT_LOGIN_FAILURES")),
            ("login-address", address, limit("DOCMIND_LIMIT_LOGIN_FAILURES_PER_ADDRESS")),
        ]
        for kind, who, most in self._counts:
            if not _take(kind, who, most, LOGIN_WINDOW):
                left = _seconds_left(LOGIN_WINDOW)
                raise LimitReachedError(
                    f"Too many wrong passwords. Wait {_wait(left)}, then try again.", retry_after=left
                )

    def succeeded(self) -> None:
        for kind, who, most in self._counts:
            if most > 0:
                _give_back(kind, who, LOGIN_WINDOW)


def count_question(principal: Principal) -> None:
    most = limit("DOCMIND_LIMIT_QUESTIONS_PER_HOUR")
    if not _take("question", principal.tenant_id, most, HOUR):
        left = _seconds_left(HOUR)
        raise LimitReachedError(
            f"This account has asked {int(most)} questions in the last hour, the most this server allows."
            f" Try again in {_wait(left)}.",
            retry_after=left,
        )


def check_room_for_upload(storage: Path) -> None:
    """Refuse an upload the server has no room for: a full disk stops the database too."""
    floor = limit("DOCMIND_LIMIT_FREE_DISK_GB")
    if floor > 0:
        folder = storage
        while not folder.exists() and folder != folder.parent:
            folder = folder.parent
        free = shutil.disk_usage(folder).free / 1024**3
        if free < floor:
            logger.error("uploads are off: %.1f GB free, the limit is %.1f GB", free, floor)
            raise LimitReachedError(
                "This server has no room for new reports at the moment. Reports that are already here still work.",
                http_status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
    longest = limit("DOCMIND_LIMIT_QUEUE")
    if longest > 0:
        from src.jobs.queue import queue_depth

        depth = queue_depth()
        if depth.get("queued", 0) + depth.get("running", 0) >= longest:
            raise LimitReachedError(
                "DocMind is busy reading other reports. Try again in a few minutes.",
                http_status=status.HTTP_503_SERVICE_UNAVAILABLE,
                retry_after=300,
            )


def count_upload(principal: Principal, pages: int, *, new: bool) -> None:
    """Called once the page count is known, before the file is kept."""
    most = limit("DOCMIND_LIMIT_DOCUMENTS")
    if new and most > 0 and repos.count_documents(principal.tenant_id) >= most:
        raise LimitReachedError(
            f"This account already has {int(most)} reports, the most this server keeps. Open one you no longer need from the library and delete it, then try again.",
            http_status=status.HTTP_409_CONFLICT,
        )
    a_day = limit("DOCMIND_LIMIT_PAGES_PER_DAY")
    if not _take("pages", principal.tenant_id, a_day, DAY, n=pages):
        used = repos.counted("pages", principal.tenant_id, _window(DAY)[0])
        left = _seconds_left(DAY)
        raise LimitReachedError(
            f"This report has {pages} pages, and the account can add {max(0, int(a_day) - used)} more today"
            f" ({int(a_day)} a day). The count starts again in {_wait(left)}.",
            retry_after=left,
        )
