"""
DocMind | Start everything for local development with one command.

    uv run python run_dev.py

Starts what is not running yet: the Postgres container, the API with its ingest
worker (port 8000) and the website (port 3000). Leave the window open; Ctrl+C
stops the API and the website. The database container keeps running.
"""

from __future__ import annotations

import json
import os
import shutil
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
FRONTEND = ROOT / "frontend"
API_PORT = 8000
SITE_PORT = 3000
API_HEALTH = f"http://127.0.0.1:{API_PORT}/health"
SITE = f"http://localhost:{SITE_PORT}"


def say(line: str) -> None:
    print(f"[DocMind] {line}", flush=True)


def stop(line: str) -> None:
    say(line)
    raise SystemExit(1)


def port_in_use(port: int) -> bool:
    for family, host in ((socket.AF_INET, "127.0.0.1"), (socket.AF_INET6, "::1")):
        try:
            with socket.socket(family, socket.SOCK_STREAM) as s:
                s.settimeout(0.5)
                if s.connect_ex((host, port)) == 0:
                    return True
        except OSError:
            continue  # no IPv6 on this computer
    return False


def answers(url: str) -> bool:
    try:
        with urllib.request.urlopen(url, timeout=3) as r:  # noqa: S310 (localhost only)
            return r.status == 200
    except (urllib.error.URLError, OSError):
        return False


def start_database() -> None:
    """The Postgres container, unless .env points at another database."""
    import src.config  # noqa: F401 (reads .env)
    from src.db.pool import DEFAULT_URL, database_url

    if database_url() != DEFAULT_URL:
        say("Database: using DOCMIND_DATABASE_URL from .env.")
        return
    docker = shutil.which("docker")
    if docker is None:
        stop("Docker is not installed. DocMind's database runs in it: https://docs.docker.com/get-docker/")
    say("Database: starting the container...")
    done = subprocess.run(
        [docker, "compose", "-f", "docker-compose.dev.yml", "up", "-d", "--wait", "db"],
        cwd=ROOT,
        capture_output=True,
        text=True,
    )
    if done.returncode != 0:
        print(done.stderr.strip())
        stop("The database did not start. Open Docker Desktop, wait until it says it is running, then try again.")
    say("Database: ready.")


def start_api() -> subprocess.Popen | None:
    if answers(API_HEALTH):
        say(f"Server: already running on port {API_PORT}.")
        return None
    if port_in_use(API_PORT):
        stop(f"Port {API_PORT} is taken by another program, so the server cannot start. Close that program, then try again.")
    say("Server: starting (the first start can take a minute)...")
    api = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "src.api.main:app", "--host", "127.0.0.1", "--port", str(API_PORT)],
        cwd=ROOT,
    )
    while not answers(API_HEALTH):
        if api.poll() is not None:
            stop("The server stopped while starting. The lines above say why.")
        time.sleep(0.5)
    say("Server: ready.")
    return api


def site_packages_current() -> bool:
    """Whether the installed packages are the ones package-lock.json names (they change with an update of DocMind)."""
    try:
        wanted = json.loads((FRONTEND / "package-lock.json").read_text(encoding="utf-8"))["packages"]
        installed = json.loads((FRONTEND / "node_modules" / ".package-lock.json").read_text(encoding="utf-8"))["packages"]
    except (OSError, ValueError, KeyError):
        return False
    return all(
        installed[name].get("version") == package.get("version") if name in installed else package.get("optional")
        for name, package in wanted.items()
        if name  # "" is the website itself
    )


def start_site() -> subprocess.Popen | None:
    if port_in_use(SITE_PORT):
        say(f"Website: already running on port {SITE_PORT}.")
        return None
    npm = shutil.which("npm")
    if npm is None:
        stop("Node.js is not installed. The website needs it: https://nodejs.org")
    if not site_packages_current():
        say("Website: installing its packages (the first time, and after an update)...")
        if subprocess.run([npm, "install"], cwd=FRONTEND).returncode != 0:
            stop("The website's packages could not be installed. The lines above say why.")
    say("Website: starting...")
    site = subprocess.Popen([npm, "run", "dev", "--", "--port", str(SITE_PORT)], cwd=FRONTEND)
    while not port_in_use(SITE_PORT):
        if site.poll() is not None:
            stop("The website stopped while starting. The lines above say why.")
        time.sleep(0.5)
    return site


def end(process: subprocess.Popen) -> None:
    """Stops a process and the ones it started (npm starts node)."""
    if process.poll() is not None:
        return
    if os.name == "nt":
        subprocess.run(["taskkill", "/F", "/T", "/PID", str(process.pid)], capture_output=True)
    else:
        process.terminate()
    try:
        process.wait(timeout=15)
    except subprocess.TimeoutExpired:
        process.kill()


def main() -> None:
    os.chdir(ROOT)
    running: list[subprocess.Popen] = []
    try:
        start_database()
        for start in (start_api, start_site):
            process = start()
            if process is not None:
                running.append(process)
        say(f"Open {SITE}")
        if not running:
            return
        say("Leave this window open while you use DocMind. Ctrl+C stops it.")
        while all(p.poll() is None for p in running):
            time.sleep(1)
        stop("The server or the website stopped, so the other one is stopped too. The lines above say why.")
    except KeyboardInterrupt:
        say("Stopping.")
    finally:
        for process in reversed(running):
            end(process)


if __name__ == "__main__":
    main()
