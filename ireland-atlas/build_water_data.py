"""
Build data/water.js for the Ireland Atlas: the rivers and lakes of the island, each with its
ecological status (how healthy the water is for the plants and animals in it).

Usage (from the "ireland-atlas" folder):
    python build_water_data.py                    downloads the layers
    python build_water_data.py folder             uses rivers.json, lakes.json and nilakes.json from a folder

Data: Environmental Protection Agency (CC BY 4.0) and Northern Ireland Environment Agency (OGL),
as republished by The Rivers Trust, because the EPA's own site turns scripts away.
The EPA does this assessment every three years, so this one is run by hand, not every month.
"""
import json
import math
import re
import sys
import time
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

OUT = Path(__file__).parent / "data" / "water.js"
SITE = "https://services3.arcgis.com/Bb8lfThdhugyc4G3/arcgis/rest/services/"
LAYERS = {
    "rivers": ("All_Ireland_Rivers_generalised/FeatureServer/0", "OBJECTID",
               "OBJECTID,ORDER_,Waterbody_CD,Waterbody_Type,Name,EcoStatus2024adjusted,EcoStatusTechnique2024,GeometryDataSource", {"maxAllowableOffset": 0.0008}),
    "lakes": ("ROI_WFD_lake_statuses2016_2021/FeatureServer/0", "FID", "FID,EU_CD,NAME,AreaKm2,EcoStatus_", {}),
    "nilakes": ("NI_lakes_status/FeatureServer/0", "fid", "fid,EU_CD,name,Overall_status", {}),
}
STATUS = {"High": 0, "Good": 1, "Moderate": 2, "Poor": 3, "Bad": 4}
SMALLEST = 3                     # stream order: leaves out the smallest streams, half the length of the network


def fetch(layer):
    path, key, fields, more = LAYERS[layer]
    rows = []
    while True:
        ask = dict(where="1=1", outFields=fields, orderByFields=key, resultOffset=len(rows), resultRecordCount=2000, outSR=4326, geometryPrecision=5, f="json", **more)
        for attempt in range(4):
            try:
                req = urllib.request.Request(f"{SITE}{path}/query?{urllib.parse.urlencode(ask)}", headers={"User-Agent": "ireland-atlas-water/1.0"})
                with urllib.request.urlopen(req, timeout=120) as r:
                    page = json.load(r)
                if "error" in page:
                    raise OSError(page["error"])
                break
            except OSError as e:
                if attempt == 3:
                    raise SystemExit(f"{layer}: {e}. Nothing written.")
                time.sleep(5)
        rows += page["features"]
        if not page.get("exceededTransferLimit"):
            return rows


def simplify(pts, tol):
    """Douglas-Peucker, on [lng, lat] with longitude squeezed to match."""
    keep, stack = {0, len(pts) - 1}, [(0, len(pts) - 1)]
    while stack:
        i, j = stack.pop()
        (ax, ay), (bx, by) = pts[i], pts[j]
        dx, dy = (bx - ax) * .6, by - ay
        size, far, at = dx * dx + dy * dy, tol, None
        for k in range(i + 1, j):
            px, py = (pts[k][0] - ax) * .6, pts[k][1] - ay
            u = max(0, min(1, (px * dx + py * dy) / size)) if size else 0
            d = math.hypot(px - u * dx, py - u * dy)
            if d > far:
                far, at = d, k
        if at:
            keep.add(at)
            stack += [(i, at), (at, j)]
    return [pts[k] for k in sorted(keep)]


def join(paths):
    """Join pieces that meet end to end into longer lines."""
    ends, left = defaultdict(set), {i: p for i, p in enumerate(paths) if len(p) > 1}
    tag = lambda p: (round(p[0], 4), round(p[1], 4))
    for i, p in left.items():
        ends[tag(p[0])].add(i)
        ends[tag(p[-1])].add(i)
    out = []
    while left:
        i, line = left.popitem()
        for _ in range(2):
            while True:
                nxt = next((k for k in ends[tag(line[-1])] if k in left), None)
                if nxt is None:
                    break
                p = left.pop(nxt)
                line = line + (p[1:] if tag(p[0]) == tag(line[-1]) else p[-2::-1])
            line = line[::-1]
        out.append(line)
    return out


def steps(pts):
    """[lat, lng, then steps] in 1/10000 degree, as in coast.js."""
    out, a, b = [], 0, 0
    for lng, lat in pts:
        y, x = round(lat * 1e4), round(lng * 1e4)
        if out and y == a and x == b:
            continue
        out += [y - a, x - b]
        a, b = y, x
    return out


def area(ring):
    return abs(sum((p[0] * q[1] - q[0] * p[1]) for p, q in zip(ring, ring[1:]))) / 2 * 111.3 * 66.3


def within(x, y, ring):
    hit = False
    for (ax, ay), (bx, by) in zip(ring, ring[1:]):
        if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax:
            hit = not hit
    return hit


CALLED = {"Upper": "Upper Lake", "Lower": "Lower Lake", "Varty Lower": "Lough Vartry Lower", "Upper Glendalough": "Glendalough Upper Lake", "Lower Glendalough": "Glendalough Lower Lake",
          "Pollaphuca": "Poulaphouca Reservoir", "Carrigdrohid": "Carrigadrohid Reservoir", "Inniscarra": "Inniscarra Reservoir", "Carrowmore": "Carrowmore Lake",
          "Erne Lower Kesh": "Lower Lough Erne, Kesh", "Erne Lower Devenish": "Lower Lough Erne, Devenish", "Erne Lower Lough Devenish": "Lower Lough Erne, Devenish",
          "Erne Upper": "Upper Lough Erne", "Corrib Upper": "Upper Lough Corrib", "Corrib Lower": "Lower Lough Corrib", "Macnean Upper": "Upper Lough Macnean",
          "Mask Upper": "Upper Lough Mask", "Owel Main": "Lough Owel", "Oughter South": "Lough Oughter, south", "Oughter North": "Lough Oughter, north",
          "Gowna South": "Lough Gowna, south", "Gowna North": "Lough Gowna, north"}


def tidy(name):
    name = re.sub(r"\s+\d\w*$|\s*\(.*\)$", "", " ".join((name or "").split()))
    if not name or re.search(r"\d|_|^temp|unnamed|^trib", name, re.I):
        return ""
    name = name.replace("[", "(").replace("]", ")")
    return name.title().replace("'S", "'s") if name.isupper() else name


def lake_name(name):
    name = re.sub(r"\s+(TN|SO|WH|MO|DL|CE|KY|GY|CN|MN|LM|RN|WX|CK|LS|[A-Z]{2})$", "", " ".join((name or "").split()))
    if " of " in name and name.split()[0].lower() in ("north", "south", "east", "west"):
        return "Lake " + re.sub(r"\b(North|South|East|West|Of)\b", lambda m: m[0].lower(), name.title())
    return CALLED[name] if name in CALLED else name if re.search(r"\b(lough|lake|reservoir|valley)\b", name, re.I) else "Lough " + name


def main():
    if len(sys.argv) == 2:
        got = {k: json.loads((Path(sys.argv[1]) / f"{k}.json").read_text()) for k in LAYERS}
    else:
        got = {k: fetch(k) for k in LAYERS}

    bodies = defaultdict(lambda: {"big": [], "small": [], "names": Counter(), "status": Counter(), "how": Counter(), "ni": False, "kind": ""})
    latest = {}                                                  # lakes that a river runs through carry the newest status too
    for f in got["rivers"]:
        a = f["attributes"]
        code, status = a["Waterbody_CD"], STATUS.get(a["EcoStatus2024adjusted"])
        if not code:
            continue
        if a["Waterbody_Type"] == "Lake":
            if status is not None:
                latest[code] = status
            continue
        if a["Waterbody_Type"] not in ("River", "Transitional"):
            continue
        b = bodies[code]
        b["kind"], b["ni"] = a["Waterbody_Type"], code.startswith("UKGBNI")
        if status is not None:
            b["status"][status] += 1
        b["how"][a["EcoStatusTechnique2024"]] += 1
        for p in f["geometry"].get("paths", []):
            length = sum(math.hypot((q[0] - s[0]) * .6, q[1] - s[1]) for s, q in zip(p, p[1:]))
            if tidy(a["Name"]):
                b["names"][tidy(a["Name"])] += length * (a["ORDER_"] or 1)
            if (a["ORDER_"] or 0) >= SMALLEST:
                b["big" if a["ORDER_"] >= 4 else "small"].append(p)

    counted = Counter(b["status"].most_common(1)[0][0] for c, b in bodies.items() if b["status"] and b["kind"] == "River" and not b["ni"])
    rivers = []
    for code, b in sorted(bodies.items()):
        if not b["status"] or not (b["big"] or b["small"]):
            continue
        lines = [[steps(simplify(p, .0014)) for p in join(b[k])] for k in ("big", "small")]
        lines = [[s for s in part if len(s) > 2] for part in lines]
        if any(lines):
            guess = b["how"]["Monitoring"] == 0 and not b["ni"]   # worked out from similar rivers, not measured here
            rivers.append([b["status"].most_common(1)[0][0], b["names"].most_common(1)[0][0] if b["names"] else "",
                           (1 if b["kind"] == "Transitional" else 0) | (2 if guess else 0) | (4 if b["ni"] else 0), *lines])

    lakes, shapes, lake_count = [], [], Counter()
    for f in got["lakes"]:
        a = f["attributes"]
        new = a["EU_CD"] in latest
        status = latest[a["EU_CD"]] if new else STATUS[a["EcoStatus_"]]
        lake_count[status] += 1
        outer = max(f["geometry"]["rings"], key=area)
        shapes.append(outer)
        lakes.append((area(outer), [status, lake_name(a["NAME"]), 0 if new else 1, round(a["AreaKm2"], 2), f["geometry"]["rings"]]))
    for f in got["nilakes"]:
        a, rings = f["attributes"], f["geometry"]["rings"]
        outer = max(rings, key=area)
        mid = [sum(p[i] for p in outer) / len(outer) for i in (0, 1)]
        some = outer[::max(1, len(outer) // 40)]
        if any(sum(within(*p, s) for p in some) > len(some) * .3 or within(*mid, s) for s in shapes):
            print("   shared with the Republic, already there:", a["name"])
            continue
        lakes.append((area(outer), [STATUS[a["Overall_status"].split()[0]], lake_name(a["name"]), 2, round(area(outer), 2), rings]))
    lakes.sort(key=lambda x: -x[0])
    for _, l in lakes:
        tol = .0012 if l[3] > 5 else .0006 if l[3] > .5 else .0003
        l[4] = [s for s in (steps(simplify(r, tol)) for r in l[4] if area(r) > .02 or r is max(l[4], key=area)) if len(s) >= 8]
    lakes = [l for _, l in lakes if l[4]]

    if len(rivers) < 2500 or len(lakes) < 700:
        raise SystemExit(f"Only {len(rivers)} rivers and {len(lakes)} lakes: keeping the old file")
    share = lambda c: round(100 * (c[0] + c[1]) / sum(c.values()))
    print(f"rivers {len(rivers)}, lakes {len(lakes)}; Republic, high or good: rivers {share(counted)}% {dict(counted)}, lakes {share(lake_count)}% {dict(lake_count)}, lakes with the newest status {sum(l[2] == 0 for l in lakes)}")
    pack = lambda rows: "[" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows) + "]"
    OUT.write_text("// Generated by build_water_data.py. Do not edit by hand.\n"
                   "// Rivers and lakes: Environmental Protection Agency (CC BY 4.0) and Northern Ireland Environment Agency (OGL), via The Rivers Trust.\n"
                   "// Status: 0 high, 1 good, 2 moderate, 3 poor, 4 bad. Shapes are [lat, lng, then steps] in 1/10000 degree.\n"
                   "// rivers: [status, name, 1 estuary + 2 estimated + 4 Northern Ireland, main lines, smaller lines]\n"
                   "// lakes: [status, name, 0 for 2019-2024, 1 for 2016-2021, 2 for Northern Ireland, square km, outlines]\n"
                   f'window.WATER = {{"rivers":{pack(rivers)},\n"lakes":{pack(lakes)}}};\n', encoding="utf8")
    print(round(OUT.stat().st_size / 1024), "KB")


if __name__ == "__main__":
    main()
