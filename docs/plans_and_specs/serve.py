#!/usr/bin/env python3
"""
Tiny dev server for editing the RainWall plan.

- Serves files in this folder (so http://localhost:8000/rainwall-v2-plan.html works).
- Accepts POST /save/<filename> with the full HTML body and writes it to disk,
  enabling zero-click autosave from the page.

Run:  python serve.py        (from inside the .plans folder)
Stop: Ctrl+C
Only writes .html files inside this folder. Bound to localhost only.
"""

import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PORT = 8000
ROOT = os.path.dirname(os.path.abspath(__file__))


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def do_GET(self):
        # Silence the noisy service-worker probe some browsers/extensions make.
        if self.path == "/sw.js":
            self.send_response(204)
            self.end_headers()
            return
        super().do_GET()

    def do_POST(self):
        if not self.path.startswith("/save/"):
            self.send_error(404)
            return

        # Resolve the target safely: only .html, only inside ROOT.
        name = os.path.basename(self.path[len("/save/"):])
        if not name.endswith(".html"):
            self.send_error(400, "only .html allowed")
            return
        target = os.path.join(ROOT, name)
        if os.path.commonpath([os.path.abspath(target), ROOT]) != ROOT:
            self.send_error(400, "bad path")
            return

        length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(length)
        try:
            with open(target, "wb") as f:
                f.write(body)
        except OSError as e:
            self.send_error(500, str(e))
            return

        print(f"  >> autosaved {name} ({len(body)} bytes)")
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Length", "2")
        self.end_headers()
        self.wfile.write(b"ok")

    def end_headers(self):
        # Avoid stale caching while editing.
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    print(f"Serving {ROOT} at http://localhost:{PORT}")
    print(f"Open:  http://localhost:{PORT}/rainwall-v2-plan.html")
    print("Autosave POSTs to /save/<file>.  Ctrl+C to stop.")
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
