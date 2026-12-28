"""The ingest worker: claims jobs from Postgres and processes documents.

    uv run python -m src.jobs.worker            # run until stopped
    uv run python -m src.jobs.worker --once     # process what is queued, then exit

Run it as its own process next to the API (the API can also start one for
local development, see DOCMIND_EMBEDDED_WORKER). It lowers its own CPU
priority so the API stays responsive while documents are read, keeps its
models loaded between documents, and renews its job lease while it works.
"""

from __future__ import annotations

import argparse
import logging
import os
import signal
import threading

from src.jobs import queue

logger = logging.getLogger("docmind.worker")

_stop = threading.Event()


def lower_priority() -> None:
    """Let the API win the CPU when both want it (Linux ``nice 10``).

    Not on Windows: there a below-normal priority class also makes the OS
    throttle the process (power throttling), which measured almost 3x slower
    in M4 (a 12-page report: 54.7 s instead of 19.0 s) for no gain in API
    latency.
    """
    default = "0" if os.name == "nt" else "1"
    if os.getenv("DOCMIND_WORKER_LOW_PRIORITY", default).lower() not in {"1", "true", "yes"}:
        return
    try:
        os.nice(10)
    except Exception as exc:  # not fatal: only scheduling preference
        logger.info("could not lower worker priority: %s", exc)


class _Lease(threading.Thread):
    """Renews the job's lease until stopped; flags the job lost if renewal fails."""

    def __init__(self, job: queue.Job, worker: str, every: float):
        super().__init__(daemon=True)
        self.job, self.worker, self.every = job, worker, every
        self.done = threading.Event()
        self.lost = False

    def run(self) -> None:
        while not self.done.wait(self.every):
            try:
                if not queue.renew(self.job, self.worker):
                    self.lost = True
                    logger.warning("lost the lease on job %s", self.job.id)
                    return
            except Exception as exc:
                logger.warning("lease renewal failed for job %s: %s", self.job.id, exc)


def failure_text(exc: Exception) -> str:
    """Why it failed, for the person who uploaded the document (the log has the traceback)."""
    from src.llm.errors import LLMError

    if isinstance(exc, LLMError):
        return exc.user_message()
    return f"DocMind could not finish reading this report ({type(exc).__name__}: {exc})."


def _mark_failed(job: queue.Job, error: str, *, final: bool = True) -> None:
    """Show the failure on what the job was for: its extraction, or its document."""
    from src.db import repos
    from src.schemas.service import mark_extraction_failed

    try:
        if job.kind == "extract_fields":
            mark_extraction_failed(job.tenant_id, job.payload["extraction_id"], error, final=final)
        else:
            repos.mark_document_failed(job.tenant_id, job.document_id, error, final=final)
    except Exception:
        logger.exception("could not record the failure of job %s (document %s)", job.id, job.document_id)


def _was_deleted(job: queue.Job, blobs=None) -> bool:
    """True when the document was deleted while the job ran; removes files written since then."""
    from src.db import repos
    from src.storage.blobs import document_prefix, get_blob_store

    try:
        if repos.get_document(job.tenant_id, job.document_id) is not None:
            return False
        (blobs or get_blob_store()).delete_prefix(document_prefix(job.tenant_id, job.document_id))
    except Exception:
        logger.exception("could not check whether document %s was deleted", job.document_id)
        return False
    logger.info("document %s was deleted; job %s stopped", job.document_id, job.id)
    return True


def run_field_job(job: queue.Job, worker: str) -> bool:
    """Extract a schema's fields (M8). A failure marks the extraction failed, never the document."""
    from src.schemas.service import run_extraction

    lease = _Lease(job, worker, every=max(5.0, queue.LEASE_SECONDS / 3))
    lease.start()
    try:
        run_extraction(job.tenant_id, job.document_id, job.payload["extraction_id"], job.payload["schema"])
    except Exception as exc:
        if _was_deleted(job):
            return False
        logger.exception("field job %s failed (attempt %d of %d)", job.id, job.attempts, job.max_attempts)
        retry = queue.fail(job, worker, f"{type(exc).__name__}: {exc}")
        _mark_failed(job, failure_text(exc), final=not retry)
        return False
    finally:
        lease.done.set()
    queue.complete(job, worker)
    return True


def run_job(job: queue.Job, worker: str, **process_kwargs) -> bool:
    """Process one claimed job. Returns True when it succeeded."""
    if job.kind == "extract_fields":
        return run_field_job(job, worker)

    from src.llm import ledger, usage
    from src.pipeline.ingest import process_document

    lease = _Lease(job, worker, every=max(5.0, queue.LEASE_SECONDS / 3))
    lease.start()
    try:
        # embeddings and any vision calls of the ingest go in the account's ledger
        with usage.purpose("ingest"), usage.collect() as events:
            try:
                process_document(job.tenant_id, job.document_id, **process_kwargs)
            finally:
                ledger.record(events, tenant_id=job.tenant_id, document_id=job.document_id)
    except Exception as exc:
        if _was_deleted(job, process_kwargs.get("blobs")):
            return False
        logger.exception("job %s failed (attempt %d of %d)", job.id, job.attempts, job.max_attempts)
        retry = queue.fail(job, worker, f"{type(exc).__name__}: {exc}")
        _mark_failed(job, failure_text(exc), final=not retry)
        return False
    finally:
        lease.done.set()
    if _was_deleted(job, process_kwargs.get("blobs")):
        return False
    queue.complete(job, worker)
    return True


def run_once(worker: str | None = None, **process_kwargs) -> int:
    """Process every job that is runnable now; returns how many were run."""
    worker = worker or queue.worker_name()
    n = 0
    while not _stop.is_set():
        for lost in queue.give_up("the worker stopped on every attempt"):
            logger.error("job %s stopped its worker %d times; giving up", lost.id, lost.attempts)
            _mark_failed(lost, "DocMind stopped every time it tried to read this file. The file may be damaged or too large.")
        job = queue.claim(worker)
        if job is None:
            return n
        run_job(job, worker, **process_kwargs)
        n += 1
    return n


def run_forever(poll_seconds: float = 1.0) -> None:
    from src.db.migrate import migrate

    lower_priority()
    migrate()
    worker = queue.worker_name()
    if os.getenv("DOCMIND_WORKER_WARMUP", "1").lower() in {"1", "true", "yes"}:
        from src.document.docling_engine import warm_up

        logger.info("loading extraction models")
        logger.info("models loaded in %.1fs", warm_up())
    logger.info("worker %s started", worker)
    while not _stop.is_set():
        try:
            if run_once(worker) == 0:
                _stop.wait(poll_seconds)
        except Exception:  # database restart and the like: wait and carry on
            logger.exception("worker loop error")
            _stop.wait(5.0)
    logger.info("worker %s stopped", worker)


def main(argv: list[str] | None = None) -> None:
    ap = argparse.ArgumentParser(prog="python -m src.jobs.worker")
    ap.add_argument("--once", action="store_true", help="process queued jobs, then exit")
    ap.add_argument("--poll", type=float, default=float(os.getenv("DOCMIND_WORKER_POLL_SECONDS", "1.0")))
    args = ap.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
    for sig in (signal.SIGINT, signal.SIGTERM):
        try:
            signal.signal(sig, lambda *_: _stop.set())
        except (ValueError, OSError):
            pass
    if args.once:
        lower_priority()
        print(f"processed {run_once()} job(s)")
        return
    run_forever(args.poll)


if __name__ == "__main__":
    main()
