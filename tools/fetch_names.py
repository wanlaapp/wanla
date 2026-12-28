#!/usr/bin/env python3
"""พิกัดของชื่อที่คนพิมพ์บ่อย/เจอในคลิป แต่แอปยังหาไม่เจอ (tools/names-in.json) · รันบน GitHub Actions เท่านั้น
แหล่ง: Wikidata (CC0 ได้ชื่ออังกฤษ/ไทยด้วย) · OpenStreetMap ผ่าน Overpass และ Nominatim (ODbL)
รายงานอย่างเดียว ไม่แก้ไฟล์ ไม่ commit · ส่งออกไปแค่ชื่อสถานที่สาธารณะ · พิกัด WGS-84"""
import json, math, re, sys, time, urllib.parse, urllib.request
from collections import defaultdict

UA = {"User-Agent": "WanlaPlaces/1.0 (https://github.com/wanlaapp/wanla)"}
D = json.load(open("tools/names-in.json", encoding="utf-8")); C = D["centers"]; P = [[c, z] for c, l in D["names"].items() for z in l]
ev = [[] for _ in P]; lab = [{} for _ in P]; status = defaultdict(int)

def http(url, data=None, timeout=120):
    req = urllib.request.Request(url, data=urllib.parse.urlencode(data).encode() if data else None, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r: return r.read().decode("utf-8", "replace")

def km(a, b):
    x = math.radians(b[0] - a[0]) * math.cos(math.radians((a[1] + b[1]) / 2)); y = math.radians(b[1] - a[1])
    return 6371 * math.hypot(x, y)

def tries(what, f, n=3, wait=15):
    for k in range(n):
        try: r = f(k); status[what] += 1; return r
        except Exception as e: print(what, "ครั้งที่", k + 1, type(e).__name__, str(e)[:160], file=sys.stderr, flush=True); time.sleep(wait * (k + 1))
    status[what + " ล้มเหลว"] += 1; return None

def add(i, src, ll, kind, ref, name=""):
    d = km(ll, C[P[i][0]])
    if d <= 480: ev[i].append([src, [round(ll[0], 6), round(ll[1], 6)], round(d, 1), kind[:44], ref, name[:40]])

def wikidata():
    by = defaultdict(list)
    for i, p in enumerate(P): by[p[1]].append(i)
    keys = list(by)
    for j in range(0, len(keys), 60):
        vals = " ".join(json.dumps(k, ensure_ascii=False) + "@" + l for k in keys[j:j + 60] for l in ("zh", "zh-hans", "zh-cn"))
        q = 'SELECT ?l ?e ?c (SAMPLE(?en0) AS ?en) (SAMPLE(?th0) AS ?th) (SAMPLE(?t0) AS ?t) WHERE { VALUES ?l { %s } ?e rdfs:label|skos:altLabel ?l; wdt:P625 ?c. OPTIONAL { ?e rdfs:label ?en0. FILTER(lang(?en0)="en") } OPTIONAL { ?e rdfs:label ?th0. FILTER(lang(?th0)="th") } OPTIONAL { ?e wdt:P31 ?k. ?k rdfs:label ?t0. FILTER(lang(?t0)="en") } } GROUP BY ?l ?e ?c' % vals
        r = tries("wikidata", lambda k: json.loads(http("https://query.wikidata.org/sparql", {"query": q, "format": "json"}, 90)))
        for b in (r or {"results": {"bindings": []}})["results"]["bindings"]:
            m = re.match(r"Point\(([-\d.]+) ([-\d.]+)\)", b["c"]["value"]); g = lambda k: b.get(k, {}).get("value", "")
            if m:
                for i in by.get(b["l"]["value"], []): add(i, "wd", [float(m[1]), float(m[2])], g("t"), b["e"]["value"].rsplit("/", 1)[1], g("en") + ("|" + g("th") if g("th") else ""))
        time.sleep(1.5)

def overpass():
    by = defaultdict(list)
    for i, p in enumerate(P): by[p[0]].append(i)
    for c, ix in by.items():
        x, y = C[c]; box = f"({y-1.5:.2f},{x-1.8:.2f},{y+1.5:.2f},{x+1.8:.2f})"
        for j in range(0, len(ix), 25):
            part = ix[j:j + 25]; body = "".join(f'nwr["name"={json.dumps(P[i][1], ensure_ascii=False)}]{box};' for i in part)
            r = tries("overpass", lambda k: json.loads(http(("https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter")[k % 2], {"data": f"[out:json][timeout:120];({body});out center tags 3000;"}, 150)), 5, 20)
            nz = defaultdict(list)
            for i in part: nz[P[i][1]].append(i)
            for e in (r or {"elements": []})["elements"]:
                co, t = e.get("center", e), e.get("tags", {})
                if "lat" not in co: continue
                k = " ".join(f"{a}={t[a]}" for a in ("tourism", "historic", "leisure", "amenity", "shop", "highway", "railway", "aeroway", "public_transport", "building", "natural", "place", "waterway", "boundary", "landuse") if a in t)
                for i in nz.get(t.get("name"), []): add(i, "osm", [co["lon"], co["lat"]], k, f"{e['type'][0]}{e['id']}", t.get("name:en", "") + ("|" + t["name:th"] if "name:th" in t else ""))
            time.sleep(5)

def nominatim():
    for i, p in enumerate(P):
        if not D.get("recheck") and any(h[0] != "nom" and h[2] < 200 for h in ev[i]): continue
        x, y = C[p[0]]
        r = tries("nominatim", lambda k: json.loads(http("https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode({"q": p[1], "format": "jsonv2", "limit": 4, "countrycodes": "cn", "viewbox": f"{x-1.2},{y+1},{x+1.2},{y-1}", "bounded": 1, "accept-language": "zh"}), timeout=30)), 2, 10)
        if r is None: return
        for e in r: add(i, "nom", [float(e["lon"]), float(e["lat"])], f"{e.get('category')}={e.get('type')}", f"{e.get('osm_type', '?')[0]}{e.get('osm_id')}", e.get("name") or "")
        time.sleep(1.5)

for f in (wikidata, overpass, nominatim):
    try: f()
    except Exception as x: status[f.__name__ + f" error {type(x).__name__}: {str(x)[:120]}"] += 1
    print(f.__name__, "เสร็จ", time.strftime("%H:%M:%S"), json.dumps(status, ensure_ascii=False), flush=True)

STOP = re.compile(r"public_transport|bus_stop|railway=stop|subway_entrance|motorway_junction|crossing")
def clusters(l):
    m = [h for h in l if not STOP.search(h[3])] or l; out = []
    for h in sorted(m, key=lambda h: (h[0] != "osm", h[2])):
        g = next((g for g in out if any(km(q[1], h[1]) < .6 for q in g)), None)
        if g: g.append(h)
        else: out.append([h])
    res = []
    for g in out:
        cx = [sum(h[1][0] for h in g) / len(g), sum(h[1][1] for h in g) / len(g)]; pref = [h for h in g if re.search(r"tourism|historic|leisure|amenity|railway=station|aeroway|building|natural|place|landuse", h[3])] or g
        b = min(pref, key=lambda h: km(h[1], cx)); nm = next((h[5] for h in g if "|" in h[5]), "") or next((h[5] for h in g if h[5]), "")
        res.append([len(g), "/".join(sorted({h[0] for h in g})), b[1], g[0][2], b[3], b[4], nm])
    return sorted(res, key=lambda r: (-len(r[1].split("/")), r[3]))
out = [[p[0], p[1], clusters(ev[i])] for i, p in enumerate(P)]
json.dump(out, open("names-out.json", "w", encoding="utf-8"), ensure_ascii=False)
print("สรุป เจอ", sum(1 for o in out if o[2]), "/", len(out))
for o in out: print("NAME", json.dumps([o[0], o[1], len(o[2]), o[2][:4]], ensure_ascii=False, separators=(",", ":")))
