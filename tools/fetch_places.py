#!/usr/bin/env python3
"""ดึงที่เที่ยวจีน/ญี่ปุ่นจาก Wikidata (CC0) พร้อมพิกัด WGS-84 และชื่อหลายภาษา
ใช้: python3 tools/fetch_places.py cn jp   ->  data/places-cn.json, data/places-jp.json
ต้องเข้า query.wikidata.org ได้ (รันบน GitHub Actions: .github/workflows/places.yml)"""
import json, sys, time, urllib.parse, urllib.request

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

def query(sparql, what):
    req = urllib.request.Request(
        "https://query.wikidata.org/sparql",
        data=urllib.parse.urlencode({"query": sparql, "format": "json"}).encode(),
        headers={"User-Agent": "WanlaPlaces/1.0 (https://github.com/wanlaapp/wanla)"})
    err = None
    for wait in (0, 20, 70):
        time.sleep(wait)
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                rows = json.load(r)["results"]["bindings"]
            time.sleep(1)
            return rows
        except Exception as e:  # ถูกจำกัดความถี่/หมดเวลา: รอแล้วลองใหม่
            err = e
    print("  ข้าม", what, ":", err, file=sys.stderr)
    return None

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

def fetch(code, subs, names):
    out, skipped = {}, []
    for kind, (cls, min_n) in CLASSES.items():
        for i, part in enumerate(chunks(subs[kind], 150)):
            values = " ".join("wd:" + t for t in part)
            rows = query(f"""SELECT ?p ?c ?n WHERE {{
  VALUES ?t {{ {values} }}
  ?p wdt:P31 ?t; wdt:P17 wd:{COUNTRY[code]}; wdt:P625 ?c; wikibase:sitelinks ?n.
  FILTER(?n >= {min_n})
}}""", f"{code} {kind} #{i}")
            if rows is None:
                skipped.append(f"{kind}#{i}")
                continue
            for b in rows:
                q, c = qid(b["p"]["value"]), b["c"]["value"]
                if q in out or not c.startswith("Point("):
                    continue
                lng, lat = map(float, c[6:-1].split())
                out[q] = {"wd": q, "w": [round(lng, 5), round(lat, 5)], "kind": kind, "n": int(b["n"]["value"])}
        print(code, kind, "รวม", len(out), flush=True)

    langs = ",".join(f'"{x}"' for x in LANGS)
    for i, part in enumerate(chunks(list(out), 300)):
        values = " ".join("wd:" + q for q in part)
        rows = query(f"SELECT ?p ?l WHERE {{ VALUES ?p {{ {values} }} ?p rdfs:label ?l FILTER(lang(?l) IN ({langs})) }}", f"{code} labels #{i}")
        if rows is None:
            skipped.append(f"labels#{i}")
            continue
        for b in rows:
            out[qid(b["p"]["value"])][b["l"]["xml:lang"]] = b["l"]["value"]

    places = []
    for r in out.values():
        zh = next((r.pop(k) for k in ("zh-hans", "zh-cn", "zh", "zh-hant") if k in r), None)
        for k in ("zh-hans", "zh-cn", "zh", "zh-hant"):
            r.pop(k, None)
        if zh:
            r["zh"] = zh
        if any(k in r for k in ("zh", "ja", "en", "th")):
            places.append(r)
    places.sort(key=lambda r: (-r["n"], r["wd"]))
    path = f"data/places-{code}.json"
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"source": "Wikidata (CC0)", "fetched": time.strftime("%Y-%m-%d"),
                   "classes": {k: [c, names.get(c, "?")] for k, (c, _) in CLASSES.items()},
                   "skipped": skipped, "places": places}, f, ensure_ascii=False, separators=(",", ":"))
    print(path, len(places), "แห่ง · มีชื่อไทย", sum("th" in r for r in places), "· ข้าม", skipped or "ไม่มี")

names = class_labels()
print("คลาส:", {k: names.get(c, "?") for k, (c, _) in CLASSES.items()})
subs = {k: subclasses(c) for k, (c, _) in CLASSES.items()}
for code in sys.argv[1:] or ["cn", "jp"]:
    fetch(code, subs, names)
