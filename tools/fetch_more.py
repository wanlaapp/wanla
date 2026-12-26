#!/usr/bin/env python3
"""แหล่งที่สอง + ตรวจซ้ำ (รันบน GitHub Actions)
1) OpenStreetMap (ODbL) ผ่าน Overpass: เมืองในแอปที่ยังไม่มีใน poi.js  -> data/osm-extra.json
2) Wikidata: รายการที่ถูกระบุว่ารื้อ/ปิด/ยุบแล้ว (P576, P3999, P5817) -> data/defunct.json"""
import json, re, sys, time, urllib.parse, urllib.request

UA = {"User-Agent": "WanlaPlaces/1.0 (https://github.com/wanlaapp/wanla)"}
CITIES = ["kunming", "lijiang", "zhangjiajie", "suzhou"]

def get(url, data, timeout=200):
    req = urllib.request.Request(url, data=urllib.parse.urlencode(data).encode(), headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8", "replace"), strict=False)

def bbox(city):
    s = open("cities.js", encoding="utf-8").read()
    m = re.search(r"\b" + city + r"\s*:\s*\{[^{}]*?bbox\s*:\s*\[([^\]]+)\]", s)
    w, so, e, n = map(float, m.group(1).split(","))
    return f"{so},{w},{n},{e}"

def overpass(city):
    b = bbox(city)
    q = f"""[out:json][timeout:180];(
nwr["tourism"~"^(attraction|museum|viewpoint|zoo|theme_park|aquarium|gallery)$"]["name"]({b});
nwr["historic"]["name"]({b});
nwr["leisure"="park"]["name"]({b});
nwr["amenity"="place_of_worship"]["name"]({b});
nwr["shop"="mall"]["name"]({b});
nwr["amenity"="marketplace"]["name"]({b});
way["highway"="pedestrian"]["name"~"街"]({b});
);out center tags;"""
    for url in ("https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter") * 2:
        try:
            return get(url, {"data": q})["elements"]
        except Exception as e:
            print(city, url, e, file=sys.stderr, flush=True)
            time.sleep(30)
    return None

out, failed = {}, []
for city in CITIES:
    els = overpass(city)
    if els is None:
        failed.append(city)
        continue
    keep = ("name", "name:zh", "name:en", "name:th", "tourism", "historic", "leisure", "amenity", "religion", "shop", "highway", "wikidata", "wikipedia")
    rows = []
    for e in els:
        c = e.get("center", e)
        if "lat" in c:
            rows.append({"w": [round(c["lon"], 5), round(c["lat"], 5)], "tags": {k: v for k, v in e["tags"].items() if k in keep}})
    out[city] = rows
    print(city, len(rows), flush=True)
    time.sleep(10)
json.dump({"source": "OpenStreetMap (ODbL) via Overpass", "fetched": time.strftime("%Y-%m-%d"), "failed": failed, "cities": out},
          open("data/osm-extra.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

ids = json.load(open("data/check-ids.json"))
dead, unchecked = {}, 0
for i in range(0, len(ids), 200):
    values = " ".join("wd:" + q for q in ids[i:i + 200])
    q = f"SELECT ?p ?k WHERE {{ VALUES ?p {{ {values} }} VALUES ?k {{ wdt:P576 wdt:P3999 wdt:P5817 }} ?p ?k ?v. FILTER(?k != wdt:P5817 || ?v IN (wd:Q56556915, wd:Q11639308, wd:Q55653430, wd:Q30108381, wd:Q63065035)) }}"
    for wait in (0, 20):
        time.sleep(wait)
        try:
            for b in get("https://query.wikidata.org/sparql", {"query": q, "format": "json"}, 75)["results"]["bindings"]:
                dead[b["p"]["value"].rsplit("/", 1)[1]] = b["k"]["value"].rsplit("/", 1)[1]
            break
        except Exception as e:
            print("defunct", i, e, file=sys.stderr)
    else:
        unchecked += len(ids[i:i + 200])
    time.sleep(1)
json.dump({"checked": len(ids) - unchecked, "unchecked": unchecked, "defunct": dead}, open("data/defunct.json", "w"))
print("ตรวจ", len(ids) - unchecked, "รายการ · เลิกใช้/รื้อ", len(dead), "· OSM พลาด", failed or "ไม่มี")
