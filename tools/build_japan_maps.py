#!/usr/bin/env python3
"""Rebuild the Japan offline maps (Tokyo + Sendai) from a Protomaps daily build. Phase 0, see docs/japan-phase0.md.

usage: python tools/build_japan_maps.py --pmtiles-bin PATH_TO_go-pmtiles --out OUTDIR [--build 20261207] [--variant B|C] [--only tokyo-core,...]

Per city: `pmtiles extract <build> --bbox --maxzoom` (reads only the needed tiles over HTTP Range) -> slim_pmtiles.py
(drops unused layers). Variant B = z14, C = z15 with buildings only up to z14. With build 20261207 the output is
byte-identical to the files measured in phase 0 (tokyo-core B 11,738,228 / C 15,473,302 bytes).
"""
import argparse, os, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
CITIES = {   # name: bbox (west,south,east,north WGS-84) -- also the header bbox of the phase-0 files
    "tokyo-core":        "139.64,35.60,139.84,35.75",   # Shibuya / Shinjuku / Tokyo Stn / Asakusa / Ueno
    "tokyo-disney":      "139.64,35.58,139.92,35.77",   # tokyo-core + Maihama (Tokyo Disney Resort); superset of tokyo-core
    "sendai-core":       "140.80,38.20,140.95,38.32",   # Sendai Station, Aoba, Jozenji-dori
    "sendai-matsushima": "140.78,38.18,141.10,38.40",   # sendai-core + Matsushima bay; superset of sendai-core
}
KEEP = "earth,landcover,landuse,water,buildings,roads"   # dropped from the Protomaps build: boundaries, places, pois


def run(cmd):
    print("+", " ".join(cmd), flush=True); subprocess.run(cmd, check=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pmtiles-bin", required=True); ap.add_argument("--out", required=True)
    ap.add_argument("--build", default="20261207", help="Protomaps daily build date YYYYMMDD (https://build.protomaps.com/)")
    ap.add_argument("--variant", choices=["B", "C"], default="B"); ap.add_argument("--only", default="")
    a = ap.parse_args()
    src = "https://build.protomaps.com/%s.pmtiles" % a.build
    maxz, extra = (14, []) if a.variant == "B" else (15, ["--layer-maxz", "buildings=14"])
    os.makedirs(a.out, exist_ok=True)
    for name, bbox in CITIES.items():
        if a.only and name not in a.only.split(","): continue
        full = os.path.join(tempfile.mkdtemp(), name + "-full.pmtiles")
        run([a.pmtiles_bin, "extract", src, full, "--bbox=" + bbox, "--maxzoom=%d" % maxz])
        run([sys.executable, os.path.join(HERE, "slim_pmtiles.py"), full, os.path.join(a.out, name + ".pmtiles"),
             "--keep", KEEP, "--pmtiles-bin", a.pmtiles_bin, *extra])
        os.remove(full)


if __name__ == "__main__":
    main()
