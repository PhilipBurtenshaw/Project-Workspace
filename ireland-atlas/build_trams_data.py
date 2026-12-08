"""
Build data/trams.js for the Ireland Atlas: the routes of Dublin's old tram network
(horse, steam and electric trams, 1872 to 1949, plus the Hill of Howth tram to 1959),
as mapped by OpenStreetMap contributors (historic and abandoned railway tags) and by
OpenHistoricalMap, the sister project for mapping the past.

Usage (from the "ireland-atlas" folder):
    pip install requests
    python build_trams_data.py

Data: OpenStreetMap contributors and OpenHistoricalMap contributors (ODbL / CC0). Coverage depends on what volunteers have mapped;
the script reports how many lines it found so you can judge it.
"""
import json
import math
import sys
import time
from pathlib import Path

import requests

OUT = Path(__file__).parent / "data" / "trams.js"
MIRRORS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter",
           "https://overpass.private.coffee/api/interpreter"]
UA = {"User-Agent": "ireland-atlas-trams/1.0 (personal project)"}
BBOX = "(53.15,-6.65,53.50,-5.95)"     # greater Dublin, out to Howth, Dalkey, Lucan and Blessington road
QUERY = f"""
[out:json][timeout:180];
(
  way["abandoned:railway"="tram"]{BBOX};
  way["razed:railway"="tram"]{BBOX};
  way["dismantled:railway"="tram"]{BBOX};
  way["disused:railway"="tram"]{BBOX};
  way["historic:railway"="tram"]{BBOX};
  way["railway"~"^(abandoned|razed|dismantled|disused)$"]["tram"="yes"]{BBOX};
  way["railway"~"^(abandoned|razed|dismantled|disused)$"]["historic:railway"="tram"]{BBOX};
  way["railway"~"^(abandoned|razed|dismantled|disused)$"]["name"~"[Tt]ram"]{BBOX};
);
out tags geom;
"""
# OpenHistoricalMap keeps current-style tags plus start/end dates, so ask for any tram line in Dublin
OHM_URL = "https://overpass-api.openhistoricalmap.org/api/interpreter"
OHM_QUERY = f"""
[out:json][timeout:180];
(
  way["railway"~"^(tram|abandoned|razed|disused)$"]{BBOX};
  relation["route"="tram"]{BBOX};
);
out tags geom;
"""
SKIP = ("luas",)            # modern Luas alignments are not part of the historic network
TOLERANCE = 0.00012      # degrees (~10 m): keeps street-level shape, drops redundant points


def overpass(urls=None, query=None):
    last = None
    for url in (urls or MIRRORS):
        for attempt in range(2):
            try:
                r = requests.post(url, data={"data": query or QUERY}, headers=UA, timeout=240)
                r.raise_for_status()
                return r.json()
            except (requests.RequestException, ValueError) as e:
                last = e
                print(f"   {url} attempt {attempt + 1} failed: {str(e)[:120]}")
                time.sleep(5)
    raise RuntimeError(f"every server failed ({last})")


def simplify(pts, tol):
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (y1, x1), (y2, x2) = pts[a], pts[b]
        dx, dy = x2 - x1, y2 - y1
        norm = math.hypot(dx, dy) or 1e-12
        best, idx = 0.0, None
        for i in range(a + 1, b):
            y, x = pts[i]
            d = abs(dy * (x - x1) - dx * (y - y1)) / norm
            if d > best:
                best, idx = d, i
        if idx is not None and best > tol:
            keep[idx] = True
            stack += [(a, idx), (idx, b)]
    return [p for p, k in zip(pts, keep) if k]


def year(v):
    for tok in str(v or "").replace("-", " ").split():
        if len(tok) == 4 and tok.isdigit() and 1850 <= int(tok) <= 2026:
            return int(tok)
    return None


def ways_from(data, historic_only):
    """Yield (tags, geometry) for every way, including the member ways of tram route relations."""
    for el in data.get("elements", []):
        t = el.get("tags", {})
        if el.get("type") == "way" and el.get("geometry"):
            yield t, el["geometry"]
        elif el.get("type") == "relation":
            for m in el.get("members", []):
                if m.get("type") == "way" and m.get("geometry"):
                    yield t, m["geometry"]


def main():
    sources = []
    try:
        sources.append(("OpenStreetMap", overpass()))
    except RuntimeError as e:
        print(f"OpenStreetMap: {e}")
    try:
        sources.append(("OpenHistoricalMap", overpass([OHM_URL], OHM_QUERY)))
    except RuntimeError as e:
        print(f"OpenHistoricalMap: {e}")
    if not sources:
        raise SystemExit("No source answered; nothing written.")
    lines, seen = [], set()
    for src, data in sources:
        before = len(lines)
        for t, geom in ways_from(data, src == "OpenHistoricalMap"):
            name = t.get("name") or t.get("old_name") or ""
            if any(k in name.lower() for k in SKIP):
                continue
            end = year(t.get("end_date"))
            if src == "OpenHistoricalMap" and t.get("railway") == "tram" and not (end and end <= 1960):
                continue                  # an OHM tram line still running today is the Luas, not history
            key = (round(geom[0]["lat"], 4), round(geom[0]["lon"], 4), round(geom[-1]["lat"], 4), round(geom[-1]["lon"], 4))
            if key in seen:
                continue
            seen.add(key)
            pts = simplify([(g["lat"], g["lon"]) for g in geom], TOLERANCE)
            lines.append({
                "name": name,
                "operator": t.get("operator") or t.get("old_operator") or "",
                "opened": year(t.get("start_date") or t.get("opening_date")),
                "closed": year(t.get("end_date") or t.get("abandoned:date") or t.get("razed:date")),
                "line": [[round(lat, 5), round(lng, 5)] for lat, lng in pts],
            })
        print(f"{src}: {len(lines) - before} tram line pieces")
    if not lines:
        raise SystemExit("OpenStreetMap returned no historic tram lines for Dublin; nothing written.")
    km = 0.0
    for l in lines:
        for (a, b), (c, d) in zip(l["line"], l["line"][1:]):
            km += math.hypot((c - a) * 110.54, (d - b) * 111.32 * math.cos(math.radians(53.35)))
    OUT.write_text(
        "// Generated by build_trams_data.py. Do not edit by hand.\n"
        "// Dublin's historic tram routes: OpenHistoricalMap and OpenStreetMap contributors.\n"
        "window.TRAMS = " + json.dumps(lines, ensure_ascii=False, separators=(",", ":")).replace('},{"name"', '},\n{"name"') + ";\n",
        encoding="utf-8")
    named = sum(1 for l in lines if l["name"])
    print(f"Wrote {OUT}: {len(lines)} tram line pieces ({named} named), about {km:.0f} km of track, "
          f"{OUT.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    sys.exit(main())
