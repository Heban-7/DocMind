"""Ask the demo reports the candidate questions and print each answer, to choose what the video shows."""
import json
import sys
import time

from prepare import account, call

if __name__ == "__main__":
    a = account()
    docs = {d["file_name"]: d["document_id"] for d in call("GET", "/documents", token=a["token"])["documents"]}
    for line in open(sys.argv[1], encoding="utf8"):
        if not line.strip():
            continue
        name, q = (x.strip() for x in line.split("|", 1))
        doc = next((i for n, i in docs.items() if n.startswith(name)), None)
        t = time.time()
        body = {"message": q, "thread_id": f"try-{int(t * 1000)}", "document_id": doc, "federated_search": name == "ALL"}
        r = call("POST", "/chat", body, a["token"])
        print(f"\n## [{name}] {q}  ({time.time() - t:.1f}s, {r.get('status')})\n{r.get('answer') or r.get('response') or {k: v for k, v in r.items() if isinstance(v, str)}}")
        for c in r.get("provenance", []):
            print("   -", c.get("document_name"), "p", c.get("page_number"), c.get("box_kind"), len(c.get("boxes") or []), c.get("checked_numbers"))
