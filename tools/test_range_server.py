#!/usr/bin/env python3
"""ทดสอบ range_server.py: sibling-prefix, symlink ออกนอก root, Range ผิด/เกินขนาด -> 416. usage: python tools/test_range_server.py"""
import os, subprocess, sys, tempfile, time, urllib.request, urllib.error, socket, http.client
here = os.path.dirname(os.path.abspath(__file__)); tmp = tempfile.mkdtemp()
root = os.path.join(tmp, "maps"); os.makedirs(root); os.makedirs(os.path.join(tmp, "maps-secret"))
open(os.path.join(root, "f.bin"), "wb").write(b"0123456789"); open(os.path.join(tmp, "maps-secret", "s.txt"), "w").write("secret")
link = False
try: os.symlink(os.path.join(tmp, "maps-secret", "s.txt"), os.path.join(root, "link.txt")); link = True
except (OSError, NotImplementedError): pass
s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close()
srv = subprocess.Popen([sys.executable, os.path.join(here, "range_server.py"), root, str(port)], stdout=subprocess.DEVNULL)
time.sleep(1.5); fails = []
def get(path, rng=None):
    c = http.client.HTTPConnection("127.0.0.1", port); h = {"Range": rng} if rng else {}
    c.request("GET", path, headers=h); r = c.getresponse(); body = r.read(); return r.status, r.getheader("Content-Range"), body
def check(name, got, want):
    ok = got == want; print(("PASS " if ok else "FAIL ") + name, got); 
    if not ok: fails.append(name)
try:
    check("range 2-5 -> 206", get("/f.bin", "bytes=2-5")[:2], (206, "bytes 2-5/10"))
    check("suffix -4 -> 206", get("/f.bin", "bytes=-4")[:2], (206, "bytes 6-9/10"))
    check("bytes=999999- -> 416", get("/f.bin", "bytes=999999-")[:2], (416, "bytes */10"))
    check("bytes=-0 -> 416", get("/f.bin", "bytes=-0")[:2], (416, "bytes */10"))
    check("bytes=5-2 -> 416", get("/f.bin", "bytes=5-2")[:2], (416, "bytes */10"))
    check("sibling-prefix ../maps-secret -> 404", get("/../maps-secret/s.txt")[0], 404)
    check("normal file -> 200", get("/f.bin")[0], 200)
    if link: check("symlink out of root -> 404", get("/link.txt")[0], 404)
    else: print("SKIP symlink (OS ไม่อนุญาตสร้าง symlink)")
finally: srv.kill()
print("FAILED: %s" % fails if fails else "ALL PASS"); sys.exit(1 if fails else 0)
