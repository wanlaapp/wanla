#!/usr/bin/env python3
"""ดึงที่เที่ยวจีน/ญี่ปุ่นจาก Wikidata (CC0) พร้อมพิกัด WGS-84 และชื่อหลายภาษา
ใช้: python3 tools/fetch_places.py cn jp   ->  data/places-cn.json, data/places-jp.json
ต้องเข้า query.wikidata.org ได้ (รันบน GitHub Actions: .github/workflows/places.yml)"""
import json, os, sys, time, urllib.parse, urllib.request

COUNTRY = {"cn": "Q148", "jp": "Q17"}
# kind: (คลาส, จำนวนภาษาวิกิขั้นต่ำ) · ภูเขา/ทะเลสาบ/สวน มีเป็นหมื่น จึงเอาเฉพาะที่มีบทความอย่างน้อย 1
CLASSES = {
    "attraction": ("Q570116", 0), "museum": ("Q33506", 0), "buddhist_temple": ("Q5393308", 0),
    "shrine": ("Q845945", 1), "monastery": ("Q44613", 1), "castle": ("Q23413", 1),
    "palace": ("Q16560", 1), "tower": ("Q12518", 2), "garden": ("Q1107656", 0),
    "park": ("Q22698", 1), "national_park": ("Q46169", 0), "nature_reserve": ("Q179049", 1),
    "historic_site": ("Q1081138", 0), "archaeology": ("Q839954", 1), "monument": ("Q4989906", 1),
    "square": ("Q174782", 1), "zoo": ("Q43501", 0), "aquarium": ("Q2281788", 0),
    "theme_park": ("Q194195", 0), "ski_resort": ("Q130003", 0), "hot_spring": ("Q177380", 1),
    "mountain": ("Q8502", 2), "lake": ("Q23397", 2), "waterfall": ("Q34038", 1),
}
LANGS = ["zh-hans", "zh-cn", "zh", "zh-hant", "ja", "en", "th"]

DEADLINE = time.time() + float(os.environ.get("BUDGET_MIN", "90")) * 60

def query(sparql, what, tries=3):
    req = urllib.request.Request(
        "https://query.wikidata.org/sparql",
        data=urllib.parse.urlencode({"query": sparql, "format": "json"}).encode(),
        headers={"User-Agent": "WanlaPlaces/1.0 (https://github.com/wanlaapp/wanla)"})
    err = None
    for wait in (0, 5, 30)[:tries]:
        time.sleep(wait)
        try:
            with urllib.request.urlopen(req, timeout=75) as r:
                # ป้ายชื่อบางรายการมีอักขระควบคุมปนมา จึงอ่านแบบไม่เคร่ง
                rows = json.loads(r.read().decode("utf-8", "replace"), strict=False)["results"]["bindings"]
            time.sleep(1)
            return rows
        except Exception as e:  # ถูกจำกัดความถี่/หมดเวลา: รอแล้วลองใหม่
            err = e
    print("  พลาด", what, ":", err, file=sys.stderr, flush=True)
    return None

def split_query(ids, build, what, skipped):
    """ถามเป็นก้อน ถ้าเซิร์ฟเวอร์ทำไม่ทันให้ผ่าครึ่งแล้วถามใหม่"""
    if time.time() > DEADLINE:
        skipped.append(f"{what} (หมดเวลา {len(ids)})")
        return []
    rows = query(build(" ".join("wd:" + x for x in ids)), f"{what} [{len(ids)}]", tries=2)
    if rows is not None:
        return rows
    if len(ids) == 1:
        skipped.append(f"{what} {ids[0]}")
        return []
    h = len(ids) // 2
    return split_query(ids[:h], build, what, skipped) + split_query(ids[h:], build, what, skipped)

def qid(v):
    return v.rsplit("/", 1)[1]

def chunks(a, n):
    for i in range(0, len(a), n):
        yield a[i:i + n]

def subclasses(cls):
    rows = query(f"SELECT ?t WHERE {{ ?t wdt:P279* wd:{cls} }}", "subclass " + cls)
    return [qid(b["t"]["value"]) for b in rows] if rows else [cls]

def class_labels():
    values = " ".join("wd:" + c for c, _ in CLASSES.values())
    rows = query(f'SELECT ?t ?l WHERE {{ VALUES ?t {{ {values} }} ?t rdfs:label ?l FILTER(lang(?l)="en") }}', "class labels") or []
    return {qid(b["t"]["value"]): b["l"]["value"] for b in rows}

def save(code, names, out, skipped, done):
    places = []
    for r in out.values():
        r = dict(r)
        zh = next((r[k] for k in ("zh-hans", "zh-cn", "zh", "zh-hant") if k in r), None)
        for k in ("zh-hans", "zh-cn", "zh", "zh-hant"):
            r.pop(k, None)
        if zh:
            r["zh"] = zh
        if any(k in r for k in ("zh", "ja", "en", "th")):
            places.append(r)
    places.sort(key=lambda r: (-r["n"], r["wd"]))
    with open(f"data/places-{code}.json", "w", encoding="utf-8") as f:
        json.dump({"source": "Wikidata (CC0)", "fetched": time.strftime("%Y-%m-%d"),
                   "classes": {k: [c, names.get(c, "?")] for k, (c, _) in CLASSES.items()},
                   "done": done, "skipped": skipped, "places": places}, f, ensure_ascii=False, separators=(",", ":"))
    return places

def fetch(code, subs, names):
    out, skipped, done, places = {}, [], [], []
    langs = ",".join(f'"{x}"' for x in LANGS)
    for kind, (cls, min_n) in CLASSES.items():
        if time.time() > DEADLINE:
            break
        new = []
        for part in chunks(subs[kind], 60):
            # บังคับให้เริ่มจากชนิดสถานที่ก่อน (ถ้าเริ่มจากประเทศจะหมดเวลา)
            rows = split_query(part, lambda values: f"""SELECT ?p ?c ?n WHERE {{
  hint:Query hint:optimizer "None".
  VALUES ?t {{ {values} }}
  ?p wdt:P31 ?t.
  ?p wdt:P17 wd:{COUNTRY[code]}.
  ?p wdt:P625 ?c.
  ?p wikibase:sitelinks ?n.
  FILTER(?n >= {min_n})
}}""", f"{code} {kind}", skipped)
            for b in rows:
                q, c = qid(b["p"]["value"]), b["c"]["value"]
                if q in out or not c.startswith("Point("):
                    continue
                lng, lat = map(float, c[6:-1].split())
                out[q] = {"wd": q, "w": [round(lng, 5), round(lat, 5)], "kind": kind, "n": int(b["n"]["value"])}
                new.append(q)
        for part in chunks(new, 250):
            rows = split_query(part, lambda values: f"SELECT ?p ?l WHERE {{ VALUES ?p {{ {values} }} ?p rdfs:label ?l FILTER(lang(?l) IN ({langs})) }}", f"{code} labels", skipped)
            for b in rows:
                out[qid(b["p"]["value"])][b["l"]["xml:lang"]] = b["l"]["value"]
        done.append(kind)
        places = save(code, names, out, skipped, done)
        print(code, kind, "+", len(new), "รวม", len(places), flush=True)
    print(f"data/places-{code}.json", len(places), "แห่ง · มีชื่อไทย", sum("th" in r for r in places),
          "· ครบ", len(done), "/", len(CLASSES), "· ข้าม", len(skipped), skipped[:30])

names = class_labels()
print("คลาส:", {k: names.get(c, "?") for k, (c, _) in CLASSES.items()})
subs = {k: subclasses(c) for k, (c, _) in CLASSES.items()}
for code in sys.argv[1:] or ["cn", "jp"]:
    fetch(code, subs, names)
