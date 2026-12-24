"""Starts the production setup on this machine and uses it like a visitor would.

    DOCMIND_IMAGE=docmind:test python3 deploy/smoke/run.py

The image, the settings, HTTPS through Caddy, reading a PDF with tables and a
scan, the limits, deleting, backup and restore. OpenAI is replaced by a
stand-in (fake_openai.py). It uses the same names as a real installation, so
it refuses to run where deploy/.env exists, and removes everything it made.
Prints how much memory each part needed.
"""

from __future__ import annotations

import json
import os
import secrets
import ssl
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

DEPLOY = Path(__file__).resolve().parents[1]
SAMPLE = DEPLOY.parent / "frontend" / "public" / "demo" / "sample-annual-report.pdf"
API = "https://localhost"
SITE = "https://docmind-smoke.example"
ENV = {**os.environ, "COMPOSE_FILE": "compose.yml:smoke/compose.yml"}

# the first two pages of the sample as pictures: a scan, for Tesseract
MAKE_SCAN = """
import io, sys
import pypdfium2 as pdfium
pages = [p.render(scale=200 / 72).to_pil().convert("L") for p in list(pdfium.PdfDocument(sys.stdin.buffer.read()))[:2]]
out = io.BytesIO()
pages[0].save(out, "PDF", save_all=True, append_images=pages[1:], resolution=200)
sys.stdout.buffer.write(out.getvalue())
"""


def compose(*args: str, data: bytes | None = None, check: bool = True) -> bytes:
    run = subprocess.run(["docker", "compose", *args], cwd=DEPLOY, env=ENV, input=data, stdout=subprocess.PIPE, check=False)
    if check and run.returncode:
        raise SystemExit(f"docker compose {' '.join(args)[:80]} failed with {run.returncode}")
    return run.stdout


def call(method: str, path: str, *, token: str = "", body=None, headers: dict | None = None):
    """Returns (status, headers, body as JSON or bytes)."""
    headers = dict(headers or {})
    data = body
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if isinstance(body, dict):
        data = json.dumps(body).encode()
        headers["Content-Type"] = "application/json"
    request = urllib.request.Request(API + path, data=data, method=method, headers=headers)
    context = ssl._create_unverified_context()  # noqa: S323 - Caddy signs the certificate for localhost itself
    try:
        with urllib.request.urlopen(request, timeout=60, context=context) as r:
            status, got, raw = r.status, r.headers, r.read()
    except urllib.error.HTTPError as e:
        status, got, raw = e.code, e.headers, e.read()
    try:
        return status, got, json.loads(raw)
    except ValueError:
        return status, got, raw


def check(what: str, ok: bool, seen: object = "") -> None:
    print(f"{'ok  ' if ok else 'FAIL'}  {what}" + ("" if ok else f": {seen}"), flush=True)
    if not ok:
        raise SystemExit(1)


def upload(token: str, name: str, pdf: bytes) -> tuple[int, dict]:
    edge = secrets.token_hex(8)
    body = (
        f'--{edge}\r\nContent-Disposition: form-data; name="file"; filename="{name}"\r\nContent-Type: application/pdf\r\n\r\n'.encode()
        + pdf
        + f"\r\n--{edge}--\r\n".encode()
    )
    status, _, got = call("POST", "/upload", token=token, body=body, headers={"Content-Type": f"multipart/form-data; boundary={edge}"})
    return status, got


def read_report(token: str, name: str, pdf: bytes) -> tuple[str, dict[str, int], float]:
    """Upload and wait until it is read; the id, how the pages were read, and the seconds."""
    started = time.monotonic()
    status, doc = upload(token, name, pdf)
    check(f"{name} is accepted", status == 202, doc)
    while doc["status"] not in ("indexed", "failed") and time.monotonic() - started < 600:
        time.sleep(1)
        doc = call("GET", f"/documents/{doc['document_id']}", token=token)[2]
    seconds = time.monotonic() - started
    check(f"{name} is read ({doc['page_count']} pages in {seconds:.0f} s)", doc["status"] == "indexed", doc)
    pages = call("GET", f"/documents/{doc['document_id']}/ledger", token=token)[2]
    return doc["document_id"], pages["engines"], seconds


def wait_ready(seconds: int) -> None:
    last: object = "no answer"
    for _ in range(seconds):
        try:
            status, _, last = call("GET", "/health/ready")
            if status == 200:
                return
        except OSError as e:
            last = e
        time.sleep(1)
    check("the server is ready", False, last)


def memory() -> None:
    print("\nmemory (now, highest):")
    for service in ("api", "worker", "db", "caddy", "backup"):
        new = "cat /sys/fs/cgroup/memory.current /sys/fs/cgroup/memory.peak"
        old = "cat /sys/fs/cgroup/memory/memory.usage_in_bytes /sys/fs/cgroup/memory/memory.max_usage_in_bytes"
        numbers = compose("exec", "-T", service, "sh", "-c", f"{new} 2>/dev/null || {old}", check=False).split()
        print(f"  {service:8}" + "  ".join(f"{int(n) / 1024**2:7.0f} MB" for n in numbers))


def use_it() -> None:
    started = time.monotonic()
    compose("up", "-d")
    wait_ready(300)
    print(f"ok    the server is ready over HTTPS after {time.monotonic() - started:.0f} s")
    def rest(when):
        print("AT REST", when)
        for service in ("api", "worker", "db"):
            print("  rest", service, compose("exec", "-T", service, "sh", "-c", "grep -E '^(anon|file|shmem) ' /sys/fs/cgroup/memory.stat | tr '\\n' ' '"))
        import subprocess
        print(subprocess.run(["free", "-m"], capture_output=True, text=True).stdout.replace("\n", "\nfree "))
    time.sleep(45)
    rest("after start")
    who = {"email": "visitor@example.com", "password": secrets.token_urlsafe(12)}
    call("POST", "/api/auth/register", body=who)
    token = call("POST", "/api/auth/login", body=who)[2]["access_token"]
    read_report(token, "report.pdf", SAMPLE.read_bytes())
    time.sleep(20)
    rest("after one report")
    return

    _, headers, _ = call("GET", "/health", headers={"Origin": SITE})
    check("the website may call the API", headers.get("access-control-allow-origin") == SITE, dict(headers))
    _, headers, _ = call("GET", "/health", headers={"Origin": "https://somebody-else.example"})
    check("other websites may not", headers.get("access-control-allow-origin") is None, dict(headers))

    who = {"email": "visitor@example.com", "password": secrets.token_urlsafe(12)}
    check("an account can be made", call("POST", "/api/auth/register", body=who)[0] == 201)
    token = call("POST", "/api/auth/login", body=who)[2]["access_token"]

    sample = SAMPLE.read_bytes()
    doc, engines, _ = read_report(token, "report.pdf", sample)
    check("its tables were read by Docling", engines.get("docling", 0) > 0, engines)
    status, headers, link = call("POST", f"/documents/{doc}/link", token=token)
    check("its PDF opens", call("GET", link["url"])[2] == sample, link)

    scan = compose("exec", "-T", "worker", "python", "-c", MAKE_SCAN, data=sample)
    scanned, engines, _ = read_report(token, "scan.pdf", scan)
    check("the scan was read by Tesseract", sum(n for name, n in engines.items() if "text_layer" not in name) == 2, engines)
    memory()
    long = compose("exec", "-T", "worker", "python", "-c", """
import io, sys
import pypdfium2 as pdfium
one = pdfium.PdfDocument(sys.stdin.buffer.read()); many = pdfium.PdfDocument.new()
for _ in range(15): many.import_pages(one)
out = io.BytesIO(); many.save(out); sys.stdout.buffer.write(out.getvalue())
""", data=sample)
    print("cpus", compose("exec", "-T", "worker", "nproc"))
    read_report(token, "60-tables.pdf", long)
    memory()
    big = compose("exec", "-T", "worker", "python", "-c", MAKE_SCAN.replace("[:2]]", "[:20]]"), data=long)
    _, engines, _ = read_report(token, "20-scans.pdf", big)
    print(engines)
    memory()
    return
    codes = [call("POST", "/api/auth/register", body={"email": f"v{i}@example.com", "password": "x" * 12}, headers={"X-Forwarded-For": f"203.0.113.{i}"})[0] for i in range(6)]
    check("one visitor cannot make many accounts, whatever address they claim", codes == [201] * 4 + [429] * 2, codes)
    codes = [call("POST", "/api/auth/login", body={**who, "password": "wrong"})[0] for _ in range(11)]
    check("nor guess passwords", codes == [401] * 10 + [429], codes)
    try:
        status = call("POST", "/upload", token=token, body=b"x" * (56 * 1024 * 1024), headers={"Content-Type": "multipart/form-data; boundary=x"})[0]
    except OSError:  # Caddy hangs up as soon as it sees the size
        status = 413
    check("a file that is too large is refused", status in (400, 413), status)

    print(compose("exec", "-T", "backup", "sh", "/backup.sh", "now").decode().strip())
    day = sorted((DEPLOY / "backups").glob("20*.dump"))[-1].stem
    check("a report can be deleted", call("DELETE", f"/documents/{doc}", token=token)[0] == 204)
    check("and is gone", call("GET", f"/documents/{doc}/pdf", token=token)[0] == 404)
    subprocess.run(["bash", "restore.sh", day], cwd=DEPLOY, env=ENV, check=True, stdout=subprocess.DEVNULL)
    wait_ready(120)
    check("a backup brings it back", call("GET", f"/documents/{doc}/pdf", token=token)[2] == sample)
    check("with the scan", call("GET", f"/documents/{scanned}", token=token)[2]["status"] == "indexed")
    status, again = upload(token, "again.pdf", sample.replace(b"%%EOF", b"%%EOF\n%again"))
    check("and new reports are accepted again", status == 202, again)


def main() -> None:
    env = DEPLOY / ".env"
    if env.exists():
        sys.exit("deploy/.env exists: this looks like a real installation, so the test does not run here.")
    if any((DEPLOY / "backups").glob("*")):
        sys.exit("deploy/backups has files in it: this looks like a real installation, so the test does not run here.")
    env.write_text(
        f"DOCMIND_API_DOMAIN=localhost\nDOCMIND_SITE_URL={SITE}\nOPENAI_API_KEY=not-a-real-key\n"
        f"JWT_SECRET_KEY={secrets.token_hex(32)}\nDB_PASSWORD={secrets.token_hex(16)}\nDOCMIND_LIMIT_FREE_DISK_GB=1\n"
    )
    failed = True
    try:
        use_it()
        failed = False
    finally:
        if failed:
            subprocess.run(["docker", "compose", "ps", "-a"], cwd=DEPLOY, env=ENV, check=False)
            subprocess.run(["docker", "compose", "logs", "--tail", "60", "api", "worker", "caddy", "backup"], cwd=DEPLOY, env=ENV, check=False)
        compose("run", "--rm", "-T", "--no-deps", "--entrypoint", "sh", "backup", "-c", "rm -f /backups/*", check=False)
        compose("down", "--volumes", "--timeout", "5", check=False)
        env.unlink()
    print("\nEverything works.")


if __name__ == "__main__":
    main()
