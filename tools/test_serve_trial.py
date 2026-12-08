#!/usr/bin/env python3
"""Test serve_trial.py: sibling-prefix, symlink/junction out of root, bad Range -> 416, default bind 127.0.0.1. usage: python tools/test_serve_trial.py"""
import http.client, os, socket, subprocess, sys, tempfile, time
here = os.path.dirname(os.path.abspath(__file__)); tmp = tempfile.mkdtemp()
www = os.path.join(tmp, "www"); maps = os.path.join(tmp, "maps"); sec = os.path.join(tmp, "www-secret")
for d in (www, maps, sec): os.makedirs(d)
open(os.path.join(www, "index.html"), "w").write("hi"); open(os.path.join(www, "config.js"), "w").write("window.WANLA_CFG = {};"); open(os.path.join(maps, "f.bin"), "wb").write(b"0123456789"); open(os.path.join(sec, "s.txt"), "w").write("secret")
link = None
try: os.symlink(sec, os.path.join(www, "lnk")); link = "symlink"
except (OSError, NotImplementedError):
    if os.name == "nt" and subprocess.call(["cmd", "/c", "mklink", "/J", os.path.join(www, "lnk"), sec], stdout=subprocess.DEVNULL) == 0: link = "junction"
s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close()
srv = subprocess.Popen([sys.executable, os.path.join(here, "serve_trial.py"), "--www", www, "--maps", maps, "--port", str(port)], stdout=subprocess.PIPE, text=True)
time.sleep(1.5); fails = []
def get(path, rng=None):
    c = http.client.HTTPConnection("127.0.0.1", port); c.request("GET", path, headers={"Range": rng} if rng else {}); r = c.getresponse(); r.read(); return r.status, r.getheader("Content-Range")
def check(n, got, want):
    ok = got == want; print(("PASS " if ok else "FAIL ") + n, got)
    if not ok: fails.append(n)
try:
    check("app / -> 200", get("/")[0], 200)
    c = http.client.HTTPConnection("127.0.0.1", port); c.request("GET", "/config.js"); cj = c.getresponse().read().decode()
    check("trial config.js injects mapsJp=maps/", 'mapsJp = "maps/"' in cj and cj.startswith("window.WANLA_CFG = {};"), True)
    check("maps range 2-5 -> 206", get("/maps/f.bin", "bytes=2-5"), (206, "bytes 2-5/10"))
    check("bytes=999999- -> 416", get("/maps/f.bin", "bytes=999999-"), (416, "bytes */10"))
    check("bytes=-0 -> 416", get("/maps/f.bin", "bytes=-0"), (416, "bytes */10"))
    check("../maps-secret style sibling-prefix (www-secret) -> 404", get("/../www-secret/s.txt")[0], 404)
    if link: check(link + " out of root -> 404", get("/lnk/s.txt")[0], 404)
    else: print("SKIP link test (cannot create symlink/junction)")
    out = srv.stdout.readline() + srv.stdout.readline() + srv.stdout.readline() + srv.stdout.readline()
    check("default bind is 127.0.0.1 only (no LAN warning)", "listening on 127.0.0.1 only" in out, True)
finally:
    srv.kill()
    if link == "junction": os.rmdir(os.path.join(www, "lnk"))
print("FAILED: %s" % fails if fails else "ALL PASS"); sys.exit(1 if fails else 0)
