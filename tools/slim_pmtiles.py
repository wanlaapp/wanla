#!/usr/bin/env python3
"""Drop unused vector-tile layers from a PMTiles v3 archive (pure stdlib + go-pmtiles `convert`).

usage: slim_pmtiles.py IN.pmtiles OUT.pmtiles --keep earth,landcover,landuse,water,buildings,roads --pmtiles-bin PATH

How: read every tile out of IN (own v3 reader), gunzip, keep only the wanted top-level layers (MVT is
protobuf: field 3 = layer, its field 1 = name; chunks are copied verbatim), gzip again, write an MBTiles
(sqlite) and let `pmtiles convert` turn it into PMTiles. No tile geometry is touched.
"""
import argparse, gzip, json, os, sqlite3, struct, subprocess, sys, tempfile

def varint(b, i):
    r = 0; s = 0
    while True:
        c = b[i]; i += 1
        r |= (c & 0x7F) << s
        if c < 0x80: return r, i
        s += 7

def id_to_zxy(tid):
    acc = 0
    for z in range(0, 32):
        n = (1 << z) * (1 << z)
        if acc + n > tid:
            pos = tid - acc; side = 1 << z; t = pos; x = y = 0; s = 1
            while s < side:
                rx = 1 & (t // 2); ry = 1 & (t ^ rx)
                if ry == 0:
                    if rx == 1: x = s - 1 - x; y = s - 1 - y
                    x, y = y, x
                x += s * rx; y += s * ry; t //= 4; s *= 2
            return z, x, y
        acc += n
    raise ValueError(tid)

def read_header(f):
    f.seek(0); h = f.read(127)
    assert h[:7] == b"PMTiles" and h[7] == 3, "not a PMTiles v3 file"
    q = struct.unpack("<8Q", h[8:72])          # root off/len, meta off/len, leaf off/len, data off/len
    (n_addr, n_ent, n_cont) = struct.unpack("<3Q", h[72:96])
    clustered, icomp, tcomp, ttype, minz, maxz = h[96], h[97], h[98], h[99], h[100], h[101]
    mn_lon, mn_lat, mx_lon, mx_lat = [v / 1e7 for v in struct.unpack("<4i", h[102:118])]
    cz = h[118]; c_lon, c_lat = [v / 1e7 for v in struct.unpack("<2i", h[119:127])]
    return dict(root=(q[0], q[1]), meta=(q[2], q[3]), leaf=(q[4], q[5]), data=(q[6], q[7]), icomp=icomp, tcomp=tcomp,
                minz=minz, maxz=maxz, bounds=(mn_lon, mn_lat, mx_lon, mx_lat), cz=cz, center=(c_lon, c_lat))

def blob(f, off, ln, comp):
    f.seek(off); b = f.read(ln)
    return gzip.decompress(b) if comp == 2 else b

def parse_dir(b):
    i = 0; n, i = varint(b, i)
    ids = []; last = 0
    for _ in range(n):
        d, i = varint(b, i); last += d; ids.append(last)
    runs = []; lens = []
    for _ in range(n): v, i = varint(b, i); runs.append(v)
    for _ in range(n): v, i = varint(b, i); lens.append(v)
    offs = []
    for k in range(n):
        v, i = varint(b, i)
        offs.append(offs[-1] + lens[k - 1] if (v == 0 and k > 0) else v - 1)
    return list(zip(ids, offs, lens, runs))

def walk(f, H, entries):
    for tid, off, ln, run in entries:
        if run == 0:
            sub = parse_dir(blob(f, H["leaf"][0] + off, ln, H["icomp"]))
            yield from walk(f, H, sub)
        else:
            for r in range(run): yield tid + r, off, ln

def keep_layers(mvt, keep):
    out = bytearray(); i = 0; n = len(mvt)
    while i < n:
        start = i; tag, i = varint(mvt, i); fld, wt = tag >> 3, tag & 7
        if wt == 2:
            ln, i = varint(mvt, i); body = mvt[i:i + ln]; i += ln
            if fld == 3:
                nm = b""
                j = 0
                t2, j = varint(body, j)
                if (t2 >> 3) == 1 and (t2 & 7) == 2:
                    l2, j = varint(body, j); nm = body[j:j + l2]
                if nm.decode("utf8", "replace") not in keep: continue
            out += mvt[start:i]
        elif wt == 0:
            _, i = varint(mvt, i); out += mvt[start:i]
        elif wt == 1: i += 8; out += mvt[start:i]
        elif wt == 5: i += 4; out += mvt[start:i]
        else: raise ValueError("bad wire type")
    return bytes(out)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src"); ap.add_argument("dst")
    ap.add_argument("--keep", required=True); ap.add_argument("--layer-maxz", default="", help="e.g. buildings=14 : drop that layer from tiles above the zoom"); ap.add_argument("--maxzoom", type=int, default=99); ap.add_argument("--pmtiles-bin", required=True)
    a = ap.parse_args(); keep = set(a.keep.split(",")); lmz = {k: int(v) for k, v in (p.split("=") for p in a.layer_maxz.split(",") if p)}
    tmp = tempfile.mkdtemp(); mb = os.path.join(tmp, "slim.mbtiles")
    db = sqlite3.connect(mb)
    db.executescript("create table metadata (name text, value text); create table tiles (zoom_level integer, tile_column integer, tile_row integer, tile_data blob); create unique index tile_index on tiles (zoom_level, tile_column, tile_row);")
    n = 0; before = 0; after = 0
    with open(a.src, "rb") as f:
        H = read_header(f)
        meta = json.loads(blob(f, *H["meta"], H["icomp"]) or b"{}")
        root = parse_dir(blob(f, H["root"][0], H["root"][1], H["icomp"]))
        seen = {}
        for tid, off, ln in walk(f, H, root):
            z, x, y = id_to_zxy(tid)
            if z > a.maxzoom: continue
            f.seek(H["data"][0] + off); raw = f.read(ln)
            before += len(raw)
            mvt = gzip.decompress(raw) if H["tcomp"] == 2 else raw
            new = keep_layers(mvt, {k for k in keep if lmz.get(k, 99) >= z})
            if not new: continue
            data = gzip.compress(new, 9, mtime=0); after += len(data)
            db.execute("insert or replace into tiles values (?,?,?,?)", (z, x, (1 << z) - 1 - y, data)); n += 1
    b = H["bounds"]; c = H["center"]
    layers = [{"id": k, "fields": {}} for k in sorted(keep)]
    md = {"name": meta.get("name", "slim"), "format": "pbf", "bounds": ",".join(map(str, b)), "center": "%s,%s,%d" % (c[0], c[1], H["cz"]),
          "minzoom": str(H["minz"]), "maxzoom": str(min(H["maxz"], a.maxzoom)), "type": "baselayer", "json": json.dumps({"vector_layers": layers}),
          "attribution": meta.get("attribution", "")}
    db.executemany("insert into metadata values (?,?)", list(md.items())); db.commit(); db.close()
    subprocess.run([a.pmtiles_bin, "convert", mb, a.dst], check=True)
    print("tiles=%d  tile bytes before=%d after=%d  out=%d" % (n, before, after, os.path.getsize(a.dst)))

if __name__ == "__main__":
    main()
