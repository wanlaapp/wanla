#!/usr/bin/env python3
"""ดึงที่เที่ยวจีน/ญี่ปุ่นจาก Wikidata (CC0) พร้อมพิกัด WGS-84 และชื่อหลายภาษา
ใช้: python3 tools/fetch_places.py cn jp   ->  data/places-cn.json, data/places-jp.json
ต้องเข้า query.wikidata.org ได้ · ยังไม่เคยรันจริง (เขียนตอนที่เครือข่ายถูกปิด)"""
import json, sys, time, urllib.parse, urllib.request

COUNTRY = {"cn": "Q148", "jp": "Q17"}
CLASSES = {
    "attraction": "Q570116", "museum": "Q33506", "temple": "Q5393308", "shrine": "Q845945",
    "castle": "Q23413", "park": "Q22698", "archaeology": "Q839954", "zoo": "Q43501",
    "aquarium": "Q2281788", "theme_park": "Q194195", "mountain": "Q8502", "lake": "Q23397",
    "waterfall": "Q34038",
}
PAGE = 2000

def query(sparql):
    req = urllib.request.Request(
        "https://query.wikidata.org/sparql",
        data=urllib.parse.urlencode({"query": sparql, "format": "json"}).encode(),
        headers={"User-Agent": "WanlaPlaces/1.0 (https://github.com/wanlaapp/wanla)"})
    for wait in (0, 15, 60):
        time.sleep(wait)
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                return json.load(r)["results"]["bindings"]
        except Exception as e:  # เซิร์ฟเวอร์จำกัดความถี่/หมดเวลา: รอแล้วลองใหม่
            err = e
    print("  ข้าม:", err, file=sys.stderr)
    return None

def fetch(code):
    out, skipped = {}, []
    for kind, cls in CLASSES.items():
        offset = 0
        while True:
            rows = query(f"""SELECT ?p ?c ?n ?zh ?ja ?en ?th WHERE {{
  ?p wdt:P17 wd:{COUNTRY[code]}; wdt:P31/wdt:P279* wd:{cls}; wdt:P625 ?c; wikibase:sitelinks ?n.
  OPTIONAL {{ ?p rdfs:label ?zh FILTER(lang(?zh)="zh") }}
  OPTIONAL {{ ?p rdfs:label ?ja FILTER(lang(?ja)="ja") }}
  OPTIONAL {{ ?p rdfs:label ?en FILTER(lang(?en)="en") }}
  OPTIONAL {{ ?p rdfs:label ?th FILTER(lang(?th)="th") }}
}} ORDER BY ?p LIMIT {PAGE} OFFSET {offset}""")
            if rows is None:
                skipped.append(f"{kind}@{offset}")
                break
            for b in rows:
                q = b["p"]["value"].rsplit("/", 1)[1]
                c = b["c"]["value"]
                if q in out or not c.startswith("Point("):
                    continue
                lng, lat = map(float, c[6:-1].split())
                r = {"wd": q, "w": [round(lng, 5), round(lat, 5)], "kind": kind, "n": int(b["n"]["value"])}
                r.update({k: b[k]["value"] for k in ("zh", "ja", "en", "th") if k in b})
                out[q] = r
            print(code, kind, offset + len(rows), "รวม", len(out))
            if len(rows) < PAGE:
                break
            offset += PAGE
            time.sleep(2)
    rows = sorted(out.values(), key=lambda r: (-r["n"], r["wd"]))
    path = f"data/places-{code}.json"
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"source": "Wikidata (CC0)", "fetched": time.strftime("%Y-%m-%d"),
                   "skipped": skipped, "places": rows}, f, ensure_ascii=False, separators=(",", ":"))
    print(path, len(rows), "แห่ง · ข้าม", skipped or "ไม่มี")

for code in sys.argv[1:] or ["cn", "jp"]:
    fetch(code)
