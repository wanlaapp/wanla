#!/usr/bin/env python3
"""ตรวจว่าหมุดของทุกชื่อในแอปตรงกับที่ชื่อนั้นอยู่จริง · รันบน GitHub Actions เท่านั้น
เทียบชื่อ (ตรงทั้งคำ) กับ Wikidata (CC0) · OpenStreetMap ผ่าน Overpass (ODbL) · Overture Maps places (CDLA-Permissive 2.0)
รายงานอย่างเดียว ไม่แก้ไฟล์ ไม่ commit · ส่งออกไปแค่ชื่อสถานที่สาธารณะกับกรอบเมือง
อ่าน places-all.json (จาก tools/list-places.mjs) เขียน audit-out.json และ log:
  FAR = มีที่ชื่อนี้ในเมือง แต่ไม่มีอันไหนอยู่ใกล้หมุดเลย · EN = ชื่ออังกฤษเป็นของอีกที่ · NONE = ไม่มีหลักฐาน (นับจำนวน)"""
import json, math, re, sys, time, urllib.parse, urllib.request
from collections import defaultdict

UA = {"User-Agent": "WanlaPlaces/1.0 (https://github.com/wanlaapp/wanla)"}
D = json.load(open("places-all.json", encoding="utf-8")); P, JP = D["places"], set(D["jp"])
ev = [[] for _ in P]; een = [[] for _ in P]; status = {}

def http(url, data=None, timeout=120):
    req = urllib.request.Request(url, data=urllib.parse.urlencode(data).encode() if data else None, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r: return r.read().decode("utf-8", "replace")

def km(a, b):
    x = math.radians(b[0] - a[0]) * math.cos(math.radians((a[1] + b[1]) / 2)); y = math.radians(b[1] - a[1])
    return 6371 * math.hypot(x, y)

norm = lambda s: re.sub(r"[\s·・.,&\-–'’()（）%\"]", "", (s or "").lower())
fails = 0
def tries(what, f, n=3, wait=15):
    global fails
    for k in range(n):
        try: r = f(k); status[what] = status.get(what, 0) + 1; return r
        except Exception as e: print(what, "ครั้งที่", k + 1, type(e).__name__, str(e)[:160], file=sys.stderr, flush=True); time.sleep(wait * (k + 1))
    fails += 1; status[what + " ล้มเหลว"] = status.get(what + " ล้มเหลว", 0) + 1; return None

R = lambda i: 60 if P[i][0] == "s" else 25   # รัศมีที่ยังนับว่าเป็นที่ในเมืองเดียวกัน
def add(tab, i, src, name, ll, kind, ref):
    d = km(ll, P[i][4:6])
    if d <= R(i): tab[i].append([src, name[:40], [round(ll[0], 6), round(ll[1], 6)], round(d, 2), (kind or "")[:40], ref])

def wikidata():
    for col, tab, langs in ((2, ev, ("zh", "zh-hans", "zh-cn", "ja")), (3, een, ("en",))):
        lab = defaultdict(list)
        for i, p in enumerate(P):
            if p[col] and (col == 2 or p[0] == "s"): lab[p[col]].append(i)
        keys = list(lab)
        for j in range(0, len(keys), 120):
            part = keys[j:j + 120]
            vals = " ".join(json.dumps(k, ensure_ascii=False) + "@" + l for k in part for l in (langs if col == 3 else (("ja",) if any(P[i][1] in JP for i in lab[k]) else langs[:3])))
            q = "SELECT DISTINCT ?l ?e ?c WHERE { VALUES ?l { %s } ?e rdfs:label|skos:altLabel ?l; wdt:P625 ?c. }" % vals
            r = tries("wikidata", lambda k: json.loads(http("https://query.wikidata.org/sparql", {"query": q, "format": "json"}, 90)))
            for b in (r or {"results": {"bindings": []}})["results"]["bindings"]:
                m = re.match(r"Point\(([-\d.]+) ([-\d.]+)\)", b["c"]["value"])
                if m:
                    for i in lab.get(b["l"]["value"], []): add(tab, i, "wd", b["l"]["value"], [float(m[1]), float(m[2])], "", b["e"]["value"].rsplit("/", 1)[1])
            time.sleep(1.2)

def overpass():
    by = defaultdict(list)
    for i, p in enumerate(P):
        if p[0] == "s": by[p[1]].append(i)
    for c, ix in by.items():
        for j in range(0, len(ix), 45):
            part = ix[j:j + 45]; xs = [P[i][4] for i in part]; ys = [P[i][5] for i in part]; cc = D["centers"].get(c) or [sum(xs) / len(xs), sum(ys) / len(ys)]
            box = f"({min(ys + [cc[1]]) - .12:.4f},{min(xs + [cc[0]]) - .14:.4f},{max(ys + [cc[1]]) + .12:.4f},{max(xs + [cc[0]]) + .14:.4f})"
            q = lambda s: json.dumps(s, ensure_ascii=False)
            body = "".join(f'nwr["name"={q(P[i][2])}]{box};' for i in part) + "".join(f'nwr["name:en"={q(P[i][3])}]{box};' for i in part if P[i][3])
            r = tries("overpass", lambda k: json.loads(http(("https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter")[k % 2], {"data": f"[out:json][timeout:120];({body});out center tags 2500;"}, 150)))
            nz, ne = defaultdict(list), defaultdict(list)
            for i in part: nz[P[i][2]].append(i); ne[P[i][3]].append(i) if P[i][3] else None
            for e in (r or {"elements": []})["elements"]:
                co, t = e.get("center", e), e.get("tags", {})
                if "lat" not in co: continue
                k = " ".join(f"{a}={t[a]}" for a in ("tourism", "historic", "leisure", "amenity", "shop", "highway", "railway", "public_transport", "building", "natural", "place") if a in t)
                for i in nz.get(t.get("name"), []): add(ev, i, "osm", t.get("name:en") or t["name"], [co["lon"], co["lat"]], k, f"{e['type'][0]}{e['id']}")
                for i in ne.get(t.get("name:en"), []): add(een, i, "osm", t.get("name") or "", [co["lon"], co["lat"]], k, f"{e['type'][0]}{e['id']}")
            time.sleep(4)

def overture():
    import duckdb
    ls = http("https://overturemaps-us-west-2.s3.amazonaws.com/?list-type=2&prefix=release/&delimiter=/"); rel = sorted(re.findall(r"<Prefix>release/([^<]+)/</Prefix>", ls))[-1]
    con = duckdb.connect(); con.execute("INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2';")
    src = f"read_parquet('s3://overturemaps-us-west-2/release/{rel}/theme=places/type=place/*', hive_partitioning=1)"
    cells = defaultdict(list)
    for i, p in enumerate(P):
        if p[1] not in JP: cells[(round(p[4] / .5), round(p[5] / .5))].append(i)
    box = " OR ".join(f"(bbox.xmin BETWEEN {a*.5-.3:.2f} AND {a*.5+.3:.2f} AND bbox.ymin BETWEEN {b*.5-.3:.2f} AND {b*.5+.3:.2f})" for a, b in cells)
    rows = tries("overture", lambda k: con.execute(f"SELECT id, names.primary, basic_category, confidence, (bbox.xmin+bbox.xmax)/2, (bbox.ymin+bbox.ymax)/2 FROM {src} WHERE bbox.xmin BETWEEN 97 AND 128 AND bbox.ymin BETWEEN 21 AND 47 AND confidence > .5 AND ({box})").fetchall(), 2) or []
    print("Overture", rel, len(rows), "แห่ง", flush=True)
    z, e = defaultdict(list), defaultdict(list)
    for r in rows:
        if not r[1]: continue
        cj = norm("".join(re.findall(r"[\u3400-\u9fff（）()·]+", r[1]))); la = norm(re.sub(r"[\u3400-\u9fff（）]+", " ", r[1]))
        for k in {norm(r[1]), cj}: z[k].append(r)
        e[la].append(r)
    for i, p in enumerate(P):
        if p[1] in JP: continue
        for r in z.get(norm(p[2]), []) if len(norm(p[2])) > 1 else []: add(ev, i, "ov", r[1], [r[4], r[5]], f"{r[2]} {r[3]:.2f}", "")
        for r in e.get(norm(p[3]), []) if len(norm(p[3])) > 4 else []: add(een, i, "ov", r[1], [r[4], r[5]], f"{r[2]} {r[3]:.2f}", "")

for f in (wikidata, overpass, overture):
    try: f()
    except Exception as x: status[f.__name__] = f"error {type(x).__name__}: {str(x)[:160]}"
    print(f.__name__, "เสร็จ", time.strftime("%H:%M:%S"), json.dumps(status, ensure_ascii=False), flush=True)

def clusters(l):   # รวมหลักฐานที่อยู่ติดกันเป็นที่เดียว เรียงใกล้หมุดก่อน
    out = []
    for h in sorted(l, key=lambda h: h[3]):
        g = next((g for g in out if km(g[0][2], h[2]) < .35), None)
        if g: g.append(h)
        else: out.append([h])
    return out
n = defaultdict(int); far, en, none = [], [], []
for i, p in enumerate(P):
    c, ce = clusters(ev[i]), clusters(een[i]); near = c and c[0][0][3] <= .3; nearE = ce and ce[0][0][3] <= .3; k = p[0]
    if near or (not c and nearE): n[k + " ตรง"] += 1
    elif c and not nearE: n[k + " ไกล"] += 1; far.append([i, c])
    elif c: n[k + " ชื่อจีนไกลแต่อังกฤษใกล้"] += 1; far.append([i, c])
    else: n[k + " ไม่มีหลักฐาน"] += 1; none.append(i)
    if k == "s" and ce and not nearE: n["s อังกฤษเป็นของอีกที่"] += 1; en.append([i, ce])
json.dump({"counts": n, "status": status, "far": [[P[i], c] for i, c in far], "en": [[P[i], c] for i, c in en], "none": [P[i] for i in none]}, open("audit-out.json", "w", encoding="utf-8"), ensure_ascii=False)
print("สรุป", json.dumps(n, ensure_ascii=False)); J = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))
short = lambda c: [[len(g), sorted({h[0] for h in g}), g[0][1], g[0][2], g[0][3], g[0][4], g[0][5]] for g in c[:4]]
for i, c in far: print("FAR", J([P[i], len(c), short(c)]))
for i, c in en: print("EN", J([P[i], len(c), short(c)]))
print("NONE", J([P[i][1][:4] + ":" + P[i][2] for i in none if P[i][0] == "s"]))
