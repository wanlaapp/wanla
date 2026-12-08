#!/usr/bin/env python3
"""Tiny static server with HTTP Range (206) + CORS, to test .pmtiles the way a real host serves them.

usage: python tools/range_server.py ROOT_DIR [PORT=8099]
Prints every request to stdout as: METHOD path range -> status bytes (so tests can prove Range was used).
"""
import http.server, os, re, sys

ROOT = os.path.abspath(sys.argv[1]); PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8099
MIME = {".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".pmtiles": "application/octet-stream"}


def inside_root(p):
    """p ต้องอยู่ใต้ ROOT จริง (กัน sibling-prefix เช่น /maps-secret) และ symlink ที่ชี้ออกนอก ROOT"""
    try:
        root = os.path.realpath(ROOT)
        return os.path.commonpath([ROOT, p]) == ROOT and os.path.commonpath([root, os.path.realpath(p)]) == root
    except ValueError:   # คนละไดรฟ์ (Windows)
        return False


class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def _send(self, head=False):
        p = os.path.normpath(os.path.join(ROOT, self.path.split("?")[0].lstrip("/")))
        if not inside_root(p) or not os.path.isfile(p):
            self.send_response(404); self._cors(); self.end_headers(); print(self.command, self.path, "-> 404", flush=True); return
        size = os.path.getsize(p); rng = self.headers.get("Range"); a, b, code = 0, size - 1, 200
        if rng:
            m = re.fullmatch(r"bytes=(\d*)-(\d*)", rng.strip())
            if m and (m.group(1) or m.group(2)):
                if m.group(1):
                    a = int(m.group(1)); b = int(m.group(2)) if m.group(2) else size - 1
                    bad = a >= size or b < a
                else:
                    n = int(m.group(2)); bad = n == 0 or size == 0
                    a = max(0, size - n); b = size - 1
                if bad:   # ช่วงนอกไฟล์/ผิดรูป -> 416 + Content-Range: bytes */size
                    self.send_response(416); self._cors(); self.send_header("Content-Range", "bytes */%d" % size)
                    self.send_header("Content-Length", "0"); self.end_headers()
                    print(self.command, self.path, rng, "-> 416", flush=True); return
                b = min(b, size - 1); code = 206
        self.send_response(code); self._cors()
        self.send_header("Content-Type", MIME.get(os.path.splitext(p)[1], "application/octet-stream"))
        self.send_header("Accept-Ranges", "bytes"); self.send_header("Content-Length", str(b - a + 1))
        if code == 206: self.send_header("Content-Range", "bytes %d-%d/%d" % (a, b, size))
        self.end_headers()
        print(self.command, self.path, rng or "-", "->", code, b - a + 1, flush=True)
        if not head:
            with open(p, "rb") as f:
                f.seek(a); left = b - a + 1
                while left > 0:
                    d = f.read(min(65536, left))
                    if not d: break
                    self.wfile.write(d); left -= len(d)

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*"); self.send_header("Access-Control-Allow-Headers", "range, if-match")
        self.send_header("Access-Control-Expose-Headers", "content-range, content-length, etag, accept-ranges")

    def do_GET(self): self._send()
    def do_HEAD(self): self._send(True)
    def do_OPTIONS(self): self.send_response(204); self._cors(); self.send_header("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS"); self.end_headers()


if __name__ == "__main__":
    http.server.ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
