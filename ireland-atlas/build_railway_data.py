"""
Build data/railway.js for the Ireland Atlas from real sources.

1. Closed stations  : Wikipedia "List of closed railway stations in Ireland"
                      (name, county, company, year opened, year closed, coordinates).
                      Text licence: CC BY-SA 4.0.
2. Open stations    : OpenStreetMap (Overpass API), railway=station on the island
                      of Ireland, excluding Luas / Dart-style light rail and metro tags.
                      Opening year is used only when OSM has a start_date; otherwise
                      it stays unknown (null). Data licence: ODbL.

Nothing is invented: a missing year stays null and the atlas says "not sourced".

Usage (from the "ireland-atlas" folder):
    pip install requests
    python build_railway_data.py            # writes data/railway.js
    python build_railway_data.py --no-osm   # closed stations only
"""
import argparse
import json
import re
import sys
import time
from html.parser import HTMLParser
from pathlib import Path

import requests

OUT = Path(__file__).parent / "data" / "railway.js"
UA = {"User-Agent": "ireland-atlas-railway-builder/1.0 (personal project)"}
WIKI_API = "https://en.wikipedia.org/w/api.php"
WIKI_PAGE = "List_of_closed_railway_stations_in_Ireland"
OVERPASS_MIRRORS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
]
LAT_RANGE, LNG_RANGE = (51.2, 55.6), (-10.9, -5.2)       # island of Ireland


# ── Wikipedia table parsing (stdlib only) ─────────────────────────────────────
class TableParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows, self._row, self._cell, self._in_table, self._skip = [], None, None, False, 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "table" and "wikitable" in (a.get("class") or ""):
            self._in_table = True
        elif self._in_table and tag == "tr":
            self._row = []
        elif self._in_table and tag in ("td", "th"):
            self._cell = []
        elif tag in ("sup", "style", "script") and self._cell is not None:
            self._skip += 1
        elif tag == "span" and "geo-inline-hidden" in (a.get("class") or "") and self._cell is not None:
            self._skip += 1                                   # duplicate hidden coords

    def handle_endtag(self, tag):
        if tag in ("sup", "style", "script", "span") and self._skip:
            self._skip -= 1
        elif tag in ("td", "th") and self._cell is not None and self._row is not None:
            self._row.append(re.sub(r"\s+", " ", "".join(self._cell)).strip())
            self._cell = None
        elif tag == "tr" and self._row:
            self.rows.append(self._row)
            self._row = None
        elif tag == "table":
            self._in_table = False

    def handle_data(self, data):
        if self._cell is not None and not self._skip:
            self._cell.append(data)


def first_year(text):
    m = re.search(r"\b(1[789]\d\d|20[0-2]\d)\b", text or "")
    return int(m.group(1)) if m else None


def parse_decimal_coords(text):
    """Find the decimal-degree pair, e.g. '52.349°N 9.6883°W', anywhere in the cell
    (the cell also holds a degrees/minutes/seconds copy and hidden duplicates)."""
    m = re.search(r"(\d+\.\d+)\s*°\s*([NS])\W{0,4}(\d+\.\d+)\s*°\s*([EW])", text)
    if not m:
        return None
    lat = float(m.group(1)) * (-1 if m.group(2) == "S" else 1)
    lng = float(m.group(3)) * (-1 if m.group(4) == "W" else 1)
    return lat, lng


def in_ireland(lat, lng):
    return LAT_RANGE[0] <= lat <= LAT_RANGE[1] and LNG_RANGE[0] <= lng <= LNG_RANGE[1]


def closed_stations():
    r = requests.get(WIKI_API, headers=UA, timeout=60, params={
        "action": "parse", "page": WIKI_PAGE, "prop": "text", "format": "json", "formatversion": 2})
    r.raise_for_status()
    p = TableParser()
    p.feed(r.json()["parse"]["text"])
    out, skipped = [], []
    for row in p.rows[1:]:                                    # first row is the header
        if len(row) < 6:
            continue
        name, county, company, opened_t, closed_t, coord_t = row[:6]
        name = re.sub(r"\s*\[?\d+\]\s*$|\s*\[[^\]]*\]", "", name).strip()   # footnote residue like "19]"
        opened, closed = first_year(opened_t), first_year(closed_t)
        coords = parse_decimal_coords(coord_t)
        if not coords or opened is None:
            skipped.append((name, "missing coordinates or opening year"))
            continue
        lat, lng = coords
        if not in_ireland(lat, lng) and in_ireland(lat, -lng):   # Wikipedia typo: E instead of W
            lng = -lng
        if not in_ireland(lat, lng):
            skipped.append((name, f"coordinates outside Ireland ({lat}, {lng})"))
            continue
        if closed is not None and closed < opened:
            skipped.append((name, f"closed {closed} before opened {opened}"))
            continue
        out.append({"name": name, "lat": round(lat, 5), "lng": round(lng, 5), "opened": opened,
                    "closed": closed, "county": county, "company": company, "source": "wikipedia"})
    # Wikipedia sometimes lists a station twice (e.g. Baldoyle): keep one row per name and place,
    # with the latest closing year, since that is when the station finally shut
    best = {}
    for s in out:
        key = (s["name"], s["lat"], s["lng"])
        if key not in best or (s["closed"] or 0) > (best[key]["closed"] or 0):
            best[key] = s
    if len(best) < len(out):
        skipped.append(("(duplicates)", f"{len(out) - len(best)} duplicate rows merged"))
    return list(best.values()), skipped


# ── OpenStreetMap open stations ───────────────────────────────────────────────
OVERPASS_QUERY = """
[out:json][timeout:90];
(area["ISO3166-1"="IE"];area["ISO3166-2"="GB-NIR"];)->.a;
node["railway"="station"]["station"!~"subway|light_rail|tram"]["disused"!="yes"]["railway:historic"!~"."](area.a);
out body;
"""


def open_stations():
    last = None
    for url in OVERPASS_MIRRORS:                       # public servers are often busy: try each mirror twice
        for attempt in range(2):
            try:
                r = requests.post(url, data={"data": OVERPASS_QUERY}, headers=UA, timeout=120)
                r.raise_for_status()
                break
            except requests.RequestException as e:
                last = e
                print(f"   Overpass {url} attempt {attempt + 1} failed: {e}")
                time.sleep(5)
        else:
            continue
        break
    else:
        raise last
    seen, out = set(), []
    for el in r.json().get("elements", []):
        t = el.get("tags", {})
        name = t.get("name")
        if not name or not in_ireland(el["lat"], el["lon"]) or name in seen:
            continue
        seen.add(name)
        out.append({"name": name, "lat": round(el["lat"], 5), "lng": round(el["lon"], 5),
                    "opened": first_year(t.get("start_date", "")), "closed": None,
                    "county": "", "company": t.get("operator", ""), "source": "osm"})
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--no-osm", action="store_true", help="closed stations only")
    args = ap.parse_args()

    stations, skipped = closed_stations()
    print(f"Wikipedia: {len(stations)} closed stations kept, {len(skipped)} skipped")
    for name, why in skipped:
        print(f"   skipped {name}: {why}")

    if not args.no_osm:
        try:
            op = open_stations()
            dated = sum(1 for s in op if s["opened"])
            print(f"OpenStreetMap: {len(op)} open stations ({dated} with an opening year)")
            stations += op
        except requests.RequestException as e:
            print(f"OpenStreetMap request failed ({e}); continuing with closed stations only", file=sys.stderr)

    stations.sort(key=lambda s: (s["opened"] is None, s["opened"] or 0, s["name"]))
    OUT.write_text(
        "// Generated by build_railway_data.py. Do not edit by hand.\n"
        "// Closed stations: Wikipedia (CC BY-SA 4.0). Open stations: OpenStreetMap contributors (ODbL).\n"
        "// opened/closed = null means the year is not sourced.\n"
        "window.RAILWAY = " + json.dumps(stations, ensure_ascii=False, separators=(",", ":")).replace("},{", "},\n{") + ";\n",
        encoding="utf-8")
    print(f"Wrote {OUT} ({len(stations)} stations)")


if __name__ == "__main__":
    main()
