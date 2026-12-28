#!/usr/bin/env python3
"""หาพิกัดของที่เที่ยวแนะนำที่ยังไม่มีตำแหน่ง (tools/coords-in.json) จากข้อมูลเปิด · รันบน GitHub Actions เท่านั้น
แหล่ง: Wikidata (CC0) · OpenStreetMap ผ่าน Overpass/Nominatim (ODbL) · Overture Maps places (CDLA-Permissive 2.0 และแหล่งย่อย)
รายงานอย่างเดียว: เขียน coords-out.json กับ log ไม่แก้ไฟล์ในแอป ไม่ commit · คนตรวจก่อนใส่ในแอป
ส่งออกไปแค่ชื่อสถานที่สาธารณะกับกรอบพื้นที่ · พิกัดที่ได้เป็น WGS-84 (แอปแปลงเองผ่านช่อง w)"""
import json, math, re, sys, time, urllib.parse, urllib.request

UA = {"User-Agent": "WanlaPlaces/1.0 (https://github.com/wanlaapp/wanla)"}
P = json.load(open("tools/coords-in.json", encoding="utf-8"))
hits = {i: [] for i in range(len(P))}
status = {}

def http(url, data=None, timeout=120):
    req = urllib.request.Request(url, data=urllib.parse.urlencode(data).encode() if data else None, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", "replace")

def km(a, b):
    x = math.radians(b[0] - a[0]) * math.cos(math.radians((a[1] + b[1]) / 2)); y = math.radians(b[1] - a[1])
    return 6371 * math.hypot(x, y)

norm = lambda s: re.sub(r"[\s·・.,&\-–'’()（）%]", "", (s or "").lower())
names = lambda p: [p["zh"], *p["alt"]]

def add(i, src, name, ll, kind, ref):
    p = P[i]; d = km(ll, p["at"])
    if d > p["r"]: return
    n, w = norm(name), [norm(x) for x in names(p) + [p["en"]] if x]
    m = "exact" if n == w[0] else "alt" if n in w else "part" if any(len(x) >= 2 and (x in n or n in x) for x in w if x and n) else "other"
    hits[i].append({"s": src, "n": name[:40], "w": [round(ll[0], 6), round(ll[1], 6)], "m": m, "k": (kind or "")[:40], "id": ref, "d": round(d, 1)})

def tries(what, f, n=3, wait=20):
    for k in range(n):
        try:
            r = f(k); status[what] = "ok"; return r
        except Exception as e:
            print(what, "ครั้งที่", k + 1, type(e).__name__, str(e)[:200], file=sys.stderr, flush=True); time.sleep(wait * (k + 1))
    status[what] = "failed"; return None

# 1) Wikidata: ป้ายชื่อหรือชื่ออื่นตรงทั้งคำ
def wikidata():
    lab = {}
    for i, p in enumerate(P):
        for x in names(p): lab.setdefault(x, set()).add(i)
    keys = [k for k in lab if re.search(r"[\u4e00-\u9fff]", k)]
    for j in range(0, len(keys), 40):
        vals = " ".join(json.dumps(k, ensure_ascii=False) + "@" + l for k in keys[j:j + 40] for l in ("zh", "zh-hans", "zh-cn"))
        q = "SELECT DISTINCT ?l ?e ?c ?t WHERE { VALUES ?l { %s } ?e rdfs:label|skos:altLabel ?l; wdt:P625 ?c. OPTIONAL { ?e wdt:P31 ?k. ?k rdfs:label ?t. FILTER(lang(?t)='en') } }" % vals
        r = tries("wikidata", lambda k: json.loads(http("https://query.wikidata.org/sparql", {"query": q, "format": "json"}, 90)))
        for b in (r or {"results": {"bindings": []}})["results"]["bindings"]:
            m = re.match(r"Point\(([-\d.]+) ([-\d.]+)\)", b["c"]["value"])
            if m:
                for i in lab.get(b["l"]["value"], []): add(i, "wd", b["l"]["value"], [float(m[1]), float(m[2])], b.get("t", {}).get("value"), b["e"]["value"].rsplit("/", 1)[1])
        time.sleep(2)

# 2) OpenStreetMap: ชื่อตรงทั้งคำรอบจุดค้น (Overpass) แล้วค้นด้วย Nominatim ช้าๆ เฉพาะที่ยังไม่เจอ
def overpass():
    groups = {}
    for i, p in enumerate(P): groups.setdefault(tuple(p["at"]), []).append(i)
    for at, ix in groups.items():
        dy, dx = 0.36, 0.42; box = f"({at[1]-dy},{at[0]-dx},{at[1]+dy},{at[0]+dx})"
        body = "".join(f'nwr[{json.dumps(t)}={json.dumps(x, ensure_ascii=False)}]{box};' for i in ix for x in names(P[i]) for t in ("name", "name:zh")) + "".join(f'nwr["name:en"={json.dumps(P[i]["en"], ensure_ascii=False)}]{box};' for i in ix)
        q = f"[out:json][timeout:120];({body});out center tags 600;"
        r = tries("overpass " + P[ix[0]]["city"], lambda k: json.loads(http(("https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter")[k % 2], {"data": q}, 150)))
        for e in (r or {"elements": []})["elements"]:
            c = e.get("center", e); t = e.get("tags", {})
            if "lat" not in c: continue
            kind = " ".join(f"{k}={t[k]}" for k in ("tourism", "historic", "leisure", "amenity", "highway", "building", "natural", "place", "bridge", "man_made", "shop", "railway", "public_transport") if k in t)
            for i in ix:
                w = names(P[i])
                if t.get("name") in w or t.get("name:zh") in w or t.get("name:en") == P[i]["en"]: add(i, "osm", t.get("name", ""), [c["lon"], c["lat"]], kind, f"{e['type'][0]}{e['id']}")
        time.sleep(6)

def regex():
    """รอบสอง: ค้นชื่อบางส่วนในกรอบเล็ก (ช่อง rx) สำหรับที่ที่ชื่อเต็มไม่ตรงกับในแผนที่"""
    for i, p in enumerate(P):
        if not p.get("rx"): continue
        a, dy = p["at"], p["r"] / 111; dx = dy * 1.17; box = f"({a[1]-dy},{a[0]-dx},{a[1]+dy},{a[0]+dx})"; f = '["amenity"]' if p.get("cafe") else ""
        body = "".join(f'nwr{f}[{json.dumps(t)}~{json.dumps(p["rx"], ensure_ascii=False)}]{box};' for t in ("name", "name:en"))
        r = tries("regex", lambda k: json.loads(http(("https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter")[k % 2], {"data": f"[out:json][timeout:90];({body});out center tags 120;"}, 110)))
        for e in (r or {"elements": []})["elements"]:
            c, t = e.get("center", e), e.get("tags", {})
            if "lat" not in c or "public_transport" in t or t.get("highway") == "bus_stop" or t.get("railway"): continue
            hits[i].append({"s": "rx", "n": (t.get("name") or t.get("name:en") or "")[:40], "w": [round(c["lon"], 6), round(c["lat"], 6)], "m": "part", "k": " ".join(f"{k}={t[k]}" for k in ("tourism", "historic", "leisure", "amenity", "highway", "building", "natural", "place", "barrier", "aerialway", "man_made") if k in t)[:40], "id": f"{e['type'][0]}{e['id']}", "d": round(km([c["lon"], c["lat"]], a), 1)})
        time.sleep(6)

def nominatim():
    for i, p in enumerate(P):
        if any(h["m"] in ("exact", "alt") for h in hits[i]): continue
        dy, dx = 0.36, 0.42; a = p["at"]
        r = tries("nominatim", lambda k: json.loads(http("https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode({"q": p["zh"], "format": "jsonv2", "limit": 5, "viewbox": f"{a[0]-dx},{a[1]+dy},{a[0]+dx},{a[1]-dy}", "bounded": 1, "accept-language": "zh"}), timeout=30)), 2, 10)
        if r is None: return
        for e in r: add(i, "nom", e.get("name") or e.get("display_name", ""), [float(e["lon"]), float(e["lat"])], f"{e.get('category')}={e.get('type')}", f"{e.get('osm_type', '?')[0]}{e.get('osm_id')}")
        time.sleep(1.5)

# 2.5) ที่อยู่ (ถนน + เลขที่) สำหรับร้านที่ไม่มีชื่อในแผนที่: เลขที่ตรง/ใกล้สุดบนถนนเดียวกัน · รายงานเป็น "ad" (ตรงเลข) "ad~" (เลขใกล้) "st" (กลางถนน)
AD = re.compile(r"^(.*?(?:路|街|巷子|巷|大道)(?:[东西南北中一二三四五]段)?)(\d+)?")
def adkey(p):
    m = AD.match(p.get("ad") or ""); return (m[1], int(m[2]) if m and m[2] else 0) if m else (p.get("ad") or "", 0)
def adhits(i, num, l, src):
    if not l: return
    ex = [x for x in l if num and x[0] == num]
    for x in ex[:4]: hits[i].append({"s": src + ":ad", "n": x[2][:30], "w": x[1], "m": "ad", "k": f"เลข {x[0]}", "id": x[3], "d": round(km(x[1], P[i]["at"]), 1)})
    if num and not ex:
        for x in sorted(l, key=lambda x: (abs(x[0] - num) if x[0] else 999))[:4]:
            if x[0]: hits[i].append({"s": src + ":ad~", "n": x[2][:30], "w": x[1], "m": "ad~", "k": f"เลข {x[0]} (หา {num})", "id": x[3], "d": round(km(x[1], P[i]["at"]), 1)})
def address():
    st = {}
    for i, p in enumerate(P):
        if p.get("ad"): st.setdefault(adkey(p)[0], []).append(i)
    ks = list(st); a = P[0]["at"]; box = f"({a[1]-.3},{a[0]-.35},{a[1]+.3},{a[0]+.35})"
    for j in range(0, len(ks), 12):
        part = ks[j:j + 12]; body = "".join(f'nwr["addr:street"={json.dumps(k, ensure_ascii=False)}]{box};way["highway"]["name"={json.dumps(k, ensure_ascii=False)}]{box};' for k in part)
        r = tries("address", lambda k: json.loads(http(("https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter")[k % 2], {"data": f"[out:json][timeout:120];({body});out center tags 3000;"}, 150)), 4, 20)
        for k in part:
            num, way = [], []
            for e in (r or {"elements": []})["elements"]:
                c, t = e.get("center", e), e.get("tags", {})
                if "lat" not in c: continue
                ll = [round(c["lon"], 6), round(c["lat"], 6)]
                if t.get("addr:street") == k:
                    m = re.search(r"\d+", t.get("addr:housenumber", "")); num.append((int(m[0]) if m else 0, ll, t.get("name", ""), f"{e['type'][0]}{e['id']}"))
                elif t.get("name") == k: way.append(ll)
            for i in st[k]:
                adhits(i, adkey(P[i])[1], num, "osm")
                if way: hits[i].append({"s": "st", "n": k, "w": [round(sum(x[q] for x in way) / len(way), 6) for q in (0, 1)], "m": "st", "k": f"ถนน {len(way)} ช่วง กระจาย {max(km(x, y) for x in way for y in way):.2f} กม.", "id": "", "d": 0})
        time.sleep(6)

# 3) Overture Maps places: ร้านและที่เที่ยวที่ OSM ไม่มี
def overture():
    import duckdb
    ls = http("https://overturemaps-us-west-2.s3.amazonaws.com/?list-type=2&prefix=release/&delimiter=/")
    rel = sorted(re.findall(r"<Prefix>release/([^<]+)/</Prefix>", ls))[-1]; print("Overture", rel, flush=True)
    con = duckdb.connect(); con.execute("INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2';")
    src = f"read_parquet('s3://overturemaps-us-west-2/release/{rel}/theme=places/type=place/*', hive_partitioning=1)"
    cols = {r[0] for r in con.execute(f"DESCRIBE SELECT * FROM {src} LIMIT 0").fetchall()}; print("คอลัมน์", sorted(cols), flush=True)
    cat = "categories.primary" if "categories" in cols else "basic_category" if "basic_category" in cols else "taxonomy.primary" if "taxonomy" in cols else "''"   # ชื่อคอลัมน์หมวดเปลี่ยนตามรุ่น
    rx = any(p.get("rx") for p in P); ats = sorted({tuple(p["at"]) for p in P}); dy, dx = (.05, .06) if rx else (.36, .42)   # รอบ rx ค้นแค่ใกล้จุดเดิม
    box = " OR ".join(f"(bbox.xmin BETWEEN {a[0]-dx} AND {a[0]+dx} AND bbox.ymin BETWEEN {a[1]-dy} AND {a[1]+dy})" for a in ats)
    rows = tries("overture", lambda k: con.execute(f"""SELECT id, names.primary, {cat}, confidence, (bbox.xmin+bbox.xmax)/2, (bbox.ymin+bbox.ymax)/2, [x.dataset for x in sources], addresses[1].freeform
      FROM {src} WHERE bbox.xmin BETWEEN 97 AND 146 AND bbox.ymin BETWEEN 21 AND 47 AND ({box})""").fetchall(), 2, 10) or []
    print("Overture", len(rows), "แห่งในกรอบ", flush=True)
    idx = [(norm(r[1]), r) for r in rows if r[1]]
    for i, p in enumerate(P):
        if not p.get("ad"): continue
        k, num = adkey(p); l = []
        for r in rows:
            f = r[7] or ""; q = f.find(k)
            if q < 0 or (q and f[q - 1] in "东西南北中正新老上下大小"): continue
            m = re.match(r"\s*(\d+)\s*号?", f[q + len(k):]); l.append((int(m[1]) if m else 0, [round(r[4], 6), round(r[5], 6)], r[1] or "", f[:40]))
        adhits(i, num, l, "ov")
    for i, p in enumerate(P):
        w = [x for x in {norm(x) for x in names(p) + [p["en"]]} if len(x) >= 2]; near = [z for z in idx if km((z[1][4], z[1][5]), p["at"]) <= p["r"]]
        if p.get("rx"): got = [z for z in near if re.search(p["rx"], z[1][1])]
        else: got = [z for z in near if z[0] in w] or [z for z in near if any(len(x) >= 3 and x in z[0] for x in w)]
        for n, r in sorted(got, key=lambda z: -(z[1][3] or 0))[:25 if p.get("rx") else 6]: add(i, "ov", r[1], [r[4], r[5]], f"{r[2]} {r[3] or 0:.2f} {'/'.join(sorted(set(r[6] or [])))}", (r[7] or "")[:40])

for f in ((regex, overture) if any(p.get("rx") for p in P) else (wikidata, overpass, address, nominatim, overture)):
    try: f()
    except Exception as e: status[f.__name__] = f"error {type(e).__name__}: {str(e)[:160]}"; print(f.__name__, e, file=sys.stderr, flush=True)

rank = {"exact": 0, "alt": 1, "ad": 2, "part": 3, "ad~": 4, "st": 5, "other": 6}
out = []
for i, p in enumerate(P):
    seen, l = set(), []
    for h in sorted(hits[i], key=lambda h: (rank[h["m"]], h["d"])):
        k = (h["s"], h["id"], tuple(h["w"]))
        if k not in seen: seen.add(k); l.append(h)
    out.append({"city": p["city"], "zh": p["zh"], "ctl": p.get("ctl", 0), "hits": l[:40 if p.get("rx") else 12]})
json.dump({"status": status, "fetched": time.strftime("%Y-%m-%d"), "places": out}, open("coords-out.json", "w", encoding="utf-8"), ensure_ascii=False)
print("สถานะ", json.dumps(status, ensure_ascii=False))
rows = [json.dumps([o["zh"], [[h["s"], h["n"], h["w"], h["m"], h["k"], h["id"]] for h in o["hits"][:22 if any(p.get("rx") for p in P) else 14]]], ensure_ascii=False, separators=(",", ":")) for o in out]
print("เจออย่างน้อยหนึ่งแหล่ง", sum(1 for o in out if o["hits"] and not o["ctl"]), "/", sum(1 for o in out if not o["ctl"]))
for r in rows: print("ROW", r)
# สำเนาเป็นหมายเหตุของรอบนี้ (อ่านผ่าน API ได้แม้เปิดไฟล์ผลไม่ได้)
chunk = [json.dumps(status, ensure_ascii=False)]; 
for r in rows:
    if len(chunk[-1]) + len(r) > 6000: chunk.append(r)
    else: chunk[-1] += "\n" + r
for k, c in enumerate(chunk[:10]): print(f"::notice title=coords {k + 1}/{len(chunk)}::" + c.replace("%", "%25").replace("\r", "").replace("\n", "%0A"))
