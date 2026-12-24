"""Only for deploy/smoke/run.py: answers /v1/embeddings with vectors that cost nothing, and refuses the rest."""

import json
import zlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        asked = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if "input" not in asked:
            self.send_error(400, "Only embeddings here")
            return
        rows = []
        for i, text in enumerate(asked["input"]):
            vector = [0.0] * 1536
            for word in text.lower().split():
                vector[zlib.crc32(word.encode()) % 1536] += 1.0
            size = sum(x * x for x in vector) ** 0.5 or 1.0
            rows.append({"index": i, "embedding": [x / size for x in vector]})
        body = json.dumps({"data": rows, "usage": {"prompt_tokens": 10}}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


ThreadingHTTPServer(("", 9000), Handler).serve_forever()
