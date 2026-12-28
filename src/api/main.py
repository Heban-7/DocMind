"""
DocMind API Gateway (FastAPI).

Exposes the document intelligence pipeline to web frontends:

  GET  /health
  POST /upload
  POST /chat
  GET  /history/{thread_id}

Dev server:

    uv run uvicorn src.api.main:app --reload --host 0.0.0.0 --port 8000
"""

from __future__ import annotations

import logging
import os
import subprocess
import sys
import threading
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from src.api.auth_utils import jwt_secret
from src.api.limits import LimitReachedError, limit_response
from src.api.routers import chat_router, health_router, upload_router
from src.api.routes.auth import auth_router
from src.api.routes.contact import contact_router
from src.api.routes.fields import fields_router

logger = logging.getLogger("docmind.api")

DEFAULT_CORS_ORIGINS = (
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    # where `npm run dev` goes when 3000 is taken
    "http://localhost:3001",
    "http://127.0.0.1:3001",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
)


def _cors_origins() -> list[str]:
    raw = os.getenv("DOCMIND_CORS_ORIGINS", "").strip()
    if not raw:
        return list(DEFAULT_CORS_ORIGINS)
    return [o.strip() for o in raw.split(",") if o.strip()]


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Refuse to start with a missing or publicly known signing secret.
    jwt_secret()
    if os.getenv("DOCMIND_AUTO_MIGRATE", "1").lower() in {"1", "true", "yes"}:
        from src.db.migrate import migrate

        applied = migrate()
        if applied:
            logger.info("applied migrations: %s", ", ".join(applied))
    worker = _start_embedded_worker()
    logger.info("DocMind API ready")
    yield
    if worker is not None:
        worker.stop()
    from src.db.pool import close_pool

    close_pool()


class EmbeddedWorker:
    """The ingest worker as a child process, started again if it dies.

    Without the restart, one crash (out of memory, a PDF that takes the
    process down) left every later upload waiting until the API restarted.
    """

    RESTART_SECONDS = (2, 5, 15, 60)

    def __init__(self, command: list[str]):
        self.command = command
        self.restarts = 0
        self._stopping = threading.Event()
        self._lock = threading.Lock()  # a restart and stop() never overlap
        self._process = subprocess.Popen(command)
        self._watcher = threading.Thread(target=self._watch, name="embedded-worker", daemon=True)
        self._watcher.start()

    def _watch(self) -> None:
        quick = 0  # restarts in a row that did not last a minute
        while True:
            started = time.monotonic()
            code = self._process.wait()
            quick = 0 if time.monotonic() - started > 60 else quick + 1
            wait = self.RESTART_SECONDS[min(max(quick - 1, 0), len(self.RESTART_SECONDS) - 1)]
            if self._stopping.is_set():
                return
            logger.error("the ingest worker stopped (exit code %s); starting it again in %d s", code, wait)
            self._stopping.wait(wait)
            with self._lock:
                if self._stopping.is_set():
                    return
                self.restarts += 1
                self._process = subprocess.Popen(self.command)

    def stop(self) -> None:
        with self._lock:
            self._stopping.set()
        self._process.terminate()
        try:
            self._process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            self._process.kill()


def _start_embedded_worker() -> EmbeddedWorker | None:
    """For local development: run the ingest worker as a child process.

    The worker is a separate process (never a thread of the API), so reading
    a large PDF cannot slow the API down. In production run it on its own
    (``python -m src.jobs.worker``) and set DOCMIND_EMBEDDED_WORKER=0.
    """
    if os.getenv("DOCMIND_EMBEDDED_WORKER", "1").lower() not in {"1", "true", "yes"}:
        return None
    logger.info("starting an embedded ingest worker process")
    return EmbeddedWorker([sys.executable, "-m", "src.jobs.worker"])


def create_app() -> FastAPI:
    """Application factory (used by uvicorn and tests)."""
    app = FastAPI(
        title="DocMind API",
        description=(
            "Document Intelligence Refinery gateway: upload PDFs, "
            "query with provenance, and resume chat threads."
        ),
        version="0.1.0",
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=_cors_origins(),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_exception_handler(LimitReachedError, limit_response)
    app.include_router(health_router)
    app.include_router(auth_router)
    app.include_router(upload_router)
    app.include_router(chat_router)
    app.include_router(fields_router)
    app.include_router(contact_router)
    return app


app = create_app()
