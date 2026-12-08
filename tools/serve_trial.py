#!/usr/bin/env python3
"""Trial server: serves the built app (www/) and the Japan map files under /maps/ with HTTP Range (206) + CORS,
so a phone on the same Wi-Fi can open the app and use the offline maps.

usage: python tools/serve_trial.py --www www --maps <folder with tokyo-disney.pmtiles + sendai-matsushima.pmtiles> [--port 8765] [--host 127.0.0.1|0.0.0.0]
Stop with Ctrl+C (or kill the process). Prints the URLs to open. Only the two folders are served (no listing, no path escape).
Default bind is 127.0.0.1 (this PC only). Pass --host 0.0.0.0 to let a phone on the same Wi-Fi in (no login: anyone on the network can read www/maps).
Notes: plain HTTP on a LAN address is not a "secure context", so the service worker (offline cache) and GPS do not work there;
the app and the maps do. Do not expose this server to the internet.
"""
import argparse, http.server, os, re, socket, sys

MIME = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
        ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
        ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".pmtiles": "application/octet-stream"}


def lan_ips():
    ips = set()
    try:
        for i in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ips.add(i[4][0])
    except OSError:
        pass
    try:   # the address used for the default route (no packet is sent)
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.connect(("10.255.255.255", 1)); ips.add(s.getsockname()[0]); s.close()
    except OSError:
        pass
    return sorted(ip for ip in ips if not ip.startswith("127.") and not ip.startswith("169.254."))


def inside(base, p):
    """p must be under base both lexically and after resolving symlinks/junctions (no sibling-prefix, no link out of root)."""
    try:
        rb = os.path.realpath(base)
        return os.path.commonpath([base, p]) == base and os.path.commonpath([rb, os.path.realpath(p)]) == rb
    except ValueError:   # different drives on Windows
        return False


def make_handler(www, maps):
    class H(http.server.BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"
        def log_message(self, *a): pass

        def _resolve(self):
            path = self.path.split("?")[0]
            if path == "/": path = "/index.html"
            base, rel = (maps, path[len("/maps/"):]) if path.startswith("/maps/") else (www, path.lstrip("/"))
            full = os.path.normpath(os.path.join(base, rel))
            if not inside(base, full) or not os.path.isfile(full): return None
            return full

        def _cors(self):
            self.send_header("Access-Control-Allow-Origin", "*"); self.send_header("Access-Control-Allow-Headers", "range, if-match")
            self.send_header("Access-Control-Expose-Headers", "content-range, content-length, etag, accept-ranges")

        def _send(self, head=False):
            p = self._resolve()
            if p and self.path.split("?")[0] == "/config.js":   # trial only: point the Japan maps at this server's /maps/ (the shipped config.js leaves it empty)
                body = open(p, "rb").read() + b'\n;window.WANLA_CFG = window.WANLA_CFG || {}; window.WANLA_CFG.mapsJp = "maps/";\n'
                self.send_response(200); self._cors(); self.send_header("Content-Type", "text/javascript; charset=utf-8"); self.send_header("Cache-Control", "no-cache")
                self.send_header("Content-Length", str(len(body))); self.end_headers()
                if not head: self.wfile.write(body)
                return
            if not p:
                self.send_response(404); self._cors(); self.send_header("Content-Length", "0"); self.end_headers(); return
            size = os.path.getsize(p); a, b, code = 0, size - 1, 200
            m = re.fullmatch(r"bytes=(\d*)-(\d*)", (self.headers.get("Range") or "").strip())
            if m and (m.group(1) or m.group(2)):
                if m.group(1): a = int(m.group(1)); b = min(int(m.group(2)), size - 1) if m.group(2) else size - 1
                else: a = max(0, size - int(m.group(2)))
                if a > b or a >= size:
                    self.send_response(416); self._cors(); self.send_header("Content-Range", "bytes */%d" % size); self.send_header("Content-Length", "0"); self.end_headers(); return
                code = 206
            self.send_response(code); self._cors()
            self.send_header("Content-Type", MIME.get(os.path.splitext(p)[1].lower(), "application/octet-stream")); self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Length", str(b - a + 1)); self.send_header("Cache-Control", "no-cache")
            if code == 206: self.send_header("Content-Range", "bytes %d-%d/%d" % (a, b, size))
            self.end_headers()
            if head: return
            with open(p, "rb") as f:
                f.seek(a); left = b - a + 1
                try:
                    while left > 0:
                        d = f.read(min(65536, left))
                        if not d: break
                        self.wfile.write(d); left -= len(d)
                except (BrokenPipeError, ConnectionResetError): pass

        def do_GET(self): self._send()
        def do_HEAD(self): self._send(True)
        def do_OPTIONS(self): self.send_response(204); self._cors(); self.send_header("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS"); self.send_header("Content-Length", "0"); self.end_headers()
    return H


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--www", default="www"); ap.add_argument("--maps", required=True)
    ap.add_argument("--port", type=int, default=8765); ap.add_argument("--host", default="127.0.0.1", help="default 127.0.0.1 (this PC only); 0.0.0.0 opens the LAN for a phone")
    a = ap.parse_args()
    www, maps = os.path.abspath(a.www), os.path.abspath(a.maps)
    for d, n in ((www, "--www (run: node scripts/build-www.mjs)"), (maps, "--maps")):
        if not os.path.isdir(d): sys.exit("folder not found: %s %s" % (d, n))
    srv = None
    for port in [a.port] + list(range(a.port + 1, a.port + 20)) + [0]:   # busy port -> next one
        try: srv = http.server.ThreadingHTTPServer((a.host, port), make_handler(www, maps)); break
        except OSError: continue
    port = srv.server_address[1]
    print("app   : %s" % www); print("maps  : %s  -> /maps/" % maps)
    print("open on this PC : http://127.0.0.1:%d/" % port)
    if a.host in ("0.0.0.0", ""):
        print("WARNING: listening on the whole LAN with no authentication - anyone on this network can read the app and maps. Stop it when done.")
        for ip in lan_ips(): print("open on phone   : http://%s:%d/   (same Wi-Fi)" % (ip, port))
    else: print("listening on %s only (phone cannot reach it; use --host 0.0.0.0 to open the LAN)" % a.host)
    print("stop: Ctrl+C", flush=True)
    srv.serve_forever()


if __name__ == "__main__":
    main()
