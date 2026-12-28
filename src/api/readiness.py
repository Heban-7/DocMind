"""Whether this server can do its work now, for an uptime monitor.

``/health`` only says that the API process answers. This also looks at the
database, at the worker (a report that nobody picks up) and at the disk, so
one monitor on ``/health/ready`` notices any of them failing.
"""

from __future__ import annotations

import logging
import shutil

from src.api.limits import limit

logger = logging.getLogger("docmind.api")

STUCK_MINUTES = 15


def _worker_reads(conn) -> bool:
    """False when a report has waited for long while no worker is reading anything."""
    conn.execute("SELECT set_config('app.worker', 'on', true)")
    row = conn.execute(
        """SELECT count(*) FILTER (WHERE status = 'queued' AND run_after < now() - make_interval(mins => %s)) AS waiting,
                  count(*) FILTER (WHERE status = 'running' AND locked_until > now()) AS reading
             FROM jobs WHERE status IN ('queued', 'running')""",
        (STUCK_MINUTES,),
    ).fetchone()
    return row["waiting"] == 0 or row["reading"] > 0


def readiness() -> dict[str, bool]:
    from src.db.pool import get_pool
    from src.storage.blobs import storage_root

    checks = {"database": False, "worker": False, "disk": False}
    try:
        with get_pool().connection(timeout=5) as conn, conn.transaction():
            checks["worker"] = _worker_reads(conn)
            checks["database"] = True
    except Exception:
        logger.exception("readiness: the database does not answer")
    root = storage_root()
    root.mkdir(parents=True, exist_ok=True)
    checks["disk"] = shutil.disk_usage(root).free / 1024**3 >= max(1.0, limit("DOCMIND_LIMIT_FREE_DISK_GB"))
    if not all(checks.values()):
        logger.error("not ready: %s", ", ".join(k for k, ok in checks.items() if not ok))
    return checks
