"""Delete reports from the demo account by the start of their file name."""
import sys
from prepare import account, call
a = account()
for d in call("GET", "/documents", token=a["token"])["documents"]:
    if any(d["file_name"].startswith(n) for n in sys.argv[1:]):
        call("DELETE", f"/documents/{d['document_id']}", token=a["token"])
        print("deleted", d["file_name"])
