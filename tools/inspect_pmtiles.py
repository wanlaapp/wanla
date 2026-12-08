#!/usr/bin/env python3
"""Inspect PMTiles v3 archives (stdlib only): header, metadata, tiles per zoom, vector layers actually present and
their share of the raw tile bytes. Reuses the reader in slim_pmtiles.py.

usage: python tools/inspect_pmtiles.py FILE.pmtiles [FILE2 ...] [--json]
"""
import gzip, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from slim_pmtiles import read_header, blob, parse_dir, walk, id_to_zxy, varint


def layer_sizes(mvt):
    """{layer name: bytes} for one decompressed MVT tile."""
    out = {}; i = 0; n = len(mvt)
    while i < n:
        tag, i = varint(mvt, i); fld, wt = tag >> 3, tag & 7
        if wt == 2:
            ln, i = varint(mvt, i); body = mvt[i:i + ln]; i += ln
            if fld == 3:
                j = 0; t2, j = varint(body, j); nm = ""
                if (t2 >> 3) == 1 and (t2 & 7) == 2:
                    l2, j = varint(body, j); nm = body[j:j + l2].decode("utf8", "replace")
                out[nm] = out.get(nm, 0) + ln
        elif wt == 0: _, i = varint(mvt, i)
        elif wt == 1: i += 8
        elif wt == 5: i += 4
        else: raise ValueError("bad wire type")
    return out


def inspect(path):
    with open(path, "rb") as f:
        H = read_header(f)
        meta = json.loads(blob(f, *H["meta"], H["icomp"]) or b"{}")
        root = parse_dir(blob(f, H["root"][0], H["root"][1], H["icomp"]))
        per_z, layers, gz_bytes, n = {}, {}, 0, 0
        for tid, off, ln in walk(f, H, root):
            z, x, y = id_to_zxy(tid)
            per_z[z] = per_z.get(z, 0) + 1; n += 1; gz_bytes += ln
            f.seek(H["data"][0] + off); raw = f.read(ln)
            mvt = gzip.decompress(raw) if H["tcomp"] == 2 else raw
            for k, v in layer_sizes(mvt).items(): layers[k] = layers.get(k, 0) + v
    tot = sum(layers.values()) or 1
    return {"file": os.path.basename(path), "bytes": os.path.getsize(path), "tiles": n, "tile_bytes_gz": gz_bytes,
            "minzoom": H["minz"], "maxzoom": H["maxz"], "bbox": H["bounds"], "center": H["center"],
            "tiles_per_zoom": dict(sorted(per_z.items())),
            "layers_raw_bytes": dict(sorted(layers.items(), key=lambda kv: -kv[1])),
            "layers_share": {k: round(100 * v / tot, 1) for k, v in sorted(layers.items(), key=lambda kv: -kv[1])},
            "metadata_keys": sorted(meta), "attribution": meta.get("attribution", ""), "name": meta.get("name", ""),
            "version": meta.get("version", ""), "description": meta.get("description", "")}


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    res = [inspect(p) for p in args]
    if "--json" in sys.argv: print(json.dumps(res, ensure_ascii=False, indent=1))
    else:
        for r in res:
            print("%s  %.2f MB  tiles=%d  z%d-%d  bbox=%s" % (r["file"], r["bytes"] / 1e6, r["tiles"], r["minzoom"], r["maxzoom"], r["bbox"]))
            print("   per zoom:", r["tiles_per_zoom"]); print("   layers %:", r["layers_share"])
