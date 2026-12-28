"""Create the demo account and upload the reports the video shows (local server only)."""
import json, pathlib, secrets, sys, time, urllib.request, urllib.error, uuid

ROOT = pathlib.Path(__file__).resolve().parents[2]
PRIVATE = ROOT / "demo_video" / "private"
API = "http://127.0.0.1:8000"


def call(method, path, body=None, token=None, headers=None):
    headers = dict(headers or {})
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if isinstance(body, (dict, list)):
        body = json.dumps(body).encode()
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(API + path, data=body, method=method, headers=headers)
    with urllib.request.urlopen(req, timeout=120) as r:
        raw = r.read()
    return json.loads(raw) if raw else None


def account():
    f = PRIVATE / "account.json"
    if f.exists():
        a = json.loads(f.read_text())
    else:
        a = {"email": "analyst@example.com", "password": secrets.token_urlsafe(14)}
        call("POST", "/api/auth/register", a)
        f.write_text(json.dumps(a))
    a["token"] = call("POST", "/api/auth/login", {"email": a["email"], "password": a["password"]})["access_token"]
    return a


def upload(token, path):
    b = uuid.uuid4().hex
    body = (f'--{b}\r\nContent-Disposition: form-data; name="file"; filename="{path.name}"\r\nContent-Type: application/pdf\r\n\r\n').encode() + path.read_bytes() + f"\r\n--{b}--\r\n".encode()
    return call("POST", "/upload", body, token, {"Content-Type": f"multipart/form-data; boundary={b}"})


if __name__ == "__main__":
    a = account()
    t0 = time.time()
    ids = {}
    for p in sys.argv[1:]:
        path = pathlib.Path(p)
        ids[path.name] = upload(a["token"], path)["document_id"]
        print(f"{time.time()-t0:6.1f}s uploaded {path.name}", flush=True)
    seen = {}
    while ids:
        for name, i in list(ids.items()):
            d = call("GET", f"/documents/{i}", token=a["token"])
            state = (d["status"], bool(d.get("searchable")))
            if seen.get(name) != state:
                print(f"{time.time()-t0:6.1f}s {name}: {state}", flush=True)
                seen[name] = state
            if d["status"] in ("indexed", "failed"):
                ids.pop(name)
        time.sleep(1)
