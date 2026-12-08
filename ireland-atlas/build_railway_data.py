"""
Build data/railway.js for the Ireland Atlas from real sources.

1. Closed stations  : Wikipedia "List of closed railway stations in Ireland"
                      (name, county, company, year opened, year closed, coordinates).
                      Text licence: CC BY-SA 4.0.
2. Open stations    : OpenStreetMap (Overpass API), railway=station on the island
                      of Ireland, excluding Luas / Dart-style light rail and metro tags.
                      Opening year is used only when OSM has a start_date; otherwise
                      it stays unknown (null). Data licence: ODbL.
3. Opening years    : Wikidata "date of official opening" (P1619, or inception P571)
                      for stations still missing a year, matched by name and distance.
                      Data licence: CC0.

Nothing is invented: a missing year stays null and the atlas says "not sourced".

Usage (from the "ireland-atlas" folder):
    pip install requests
    python build_railway_data.py            # writes data/railway.js
    python build_railway_data.py --no-osm   # closed stations only
    python build_railway_data.py --no-wikidata   # skip filling opening years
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
WIKIDATA_SPARQL = "https://query.wikidata.org/sparql"
# Railway stations (any subclass) inside a box around the island of Ireland that have an opening date
WIKIDATA_QUERY = """
SELECT ?item ?label ?coord ?opened ?inception WHERE {
  SERVICE wikibase:box {
    ?item wdt:P625 ?coord .
    bd:serviceParam wikibase:cornerSouthWest "Point(-10.9 51.2)"^^geo:wktLiteral .
    bd:serviceParam wikibase:cornerNorthEast "Point(-5.2 55.6)"^^geo:wktLiteral .
  }
  ?item wdt:P31/wdt:P279* wd:Q55488 .
  OPTIONAL { ?item wdt:P1619 ?opened . }
  OPTIONAL { ?item wdt:P571 ?inception . }
  FILTER(BOUND(?opened) || BOUND(?inception))
  OPTIONAL { ?item rdfs:label ?label . FILTER(LANG(?label) = "en") }
}
"""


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
node["railway"="station"]["station"!~"subway|light_rail|tram|miniature"]["railway:miniature"!~"."]["disused"!="yes"]["railway:historic"!~"."](area.a);
out body;
"""


# Miniature and amusement-park railways aren't part of rail history; leave them off the map
MINIATURE = re.compile(r"miniature|model engineers|DSMEE|fun zone|leisureland|steam train express|amusement|"
                       r"westport house|oakfield park|peatlands park|perks", re.I)


def is_miniature(name, tags):
    return bool(MINIATURE.search(name) or MINIATURE.search(tags.get("operator", "")) or tags.get("usage") == "tourism" and
                MINIATURE.search(tags.get("description", "") + " " + tags.get("name:en", "")))


def apply_overrides(stations):
    """Hand-checked years from data/station_years.json (with sources) for stations every source misses."""
    path = Path(__file__).parent / "data" / "station_years.json"
    if not path.exists():
        return 0
    fixes = json.loads(path.read_text(encoding="utf-8")).get("stations", {})
    n = 0
    for s in stations:
        f = fixes.get(s["name"])
        if f and s["opened"] is None:
            s["opened"] = f["opened"]
            s["opened_source"] = "checked"
            n += 1
    return n


def open_stations():
    last, data = None, None
    for url in OVERPASS_MIRRORS:                       # public servers are often busy: try each mirror twice
        for attempt in range(2):
            try:
                r = requests.post(url, data={"data": OVERPASS_QUERY}, headers=UA, timeout=120)
                r.raise_for_status()
                data = r.json()                        # a busy server can answer 200 with an HTML error page
                break
            except (requests.RequestException, ValueError) as e:
                last = e
                print(f"   Overpass {url} attempt {attempt + 1} failed: {str(e)[:120]}")
                time.sleep(5)
        if data is not None:
            break
    if data is None:
        raise requests.RequestException(f"every Overpass mirror failed ({last})")
    seen, out = set(), []
    for el in data.get("elements", []):
        t = el.get("tags", {})
        name = t.get("name")
        if not name or not in_ireland(el["lat"], el["lon"]) or name in seen or is_miniature(name, t):
            continue
        seen.add(name)
        out.append({"name": name, "lat": round(el["lat"], 5), "lng": round(el["lon"], 5),
                    "opened": first_year(t.get("start_date", "")), "closed": None,
                    "county": "", "company": t.get("operator", ""), "source": "osm"})
    return out


# ── Wikidata opening years ────────────────────────────────────────────────────
def norm_name(name):
    """'Ennis railway station' / 'Ennis Station' / 'Ennis (Inis)' -> 'ennis'"""
    n = re.sub(r"\(.*?\)", "", name.lower())
    n = re.sub(r"\b(railway|train|rail)?\s*station\b|\bhalt\b", "", n)
    return re.sub(r"[^a-z0-9]+", " ", n).strip()


def km(lat1, lng1, lat2, lng2):
    dx = (lng2 - lng1) * 111.32 * 0.6            # cos(53.5 deg) is about 0.6
    dy = (lat2 - lat1) * 110.54
    return (dx * dx + dy * dy) ** 0.5


def wikidata_years():
    r = requests.get(WIKIDATA_SPARQL, params={"query": WIKIDATA_QUERY, "format": "json"},
                     headers={**UA, "Accept": "application/sparql-results+json"}, timeout=180)
    r.raise_for_status()
    out = []
    for b in r.json()["results"]["bindings"]:
        m = re.match(r"Point\(([-\d.]+) ([-\d.]+)\)", b["coord"]["value"])
        if not m:
            continue
        lng, lat = float(m.group(1)), float(m.group(2))
        if not in_ireland(lat, lng):
            continue
        year = first_year((b.get("opened") or b.get("inception") or {}).get("value", ""))
        if year:
            label = b.get("label", {}).get("value", "")
            out.append({"name": label, "key": norm_name(label) if label else "", "lat": lat, "lng": lng, "year": year})
    return out


def fill_years(stations, wd):
    """Give stations with no opening year one from Wikidata: same name within 5 km, or a name sharing a
    main word (e.g. "Dublin Heuston" / "Heuston") within 1 km. A nearby station with an unrelated name is
    never used: rebuilt stations such as Belfast Grand Central must not inherit the old station's year."""
    filled = 0
    for s in stations:
        if s["opened"] is not None:
            continue
        key = norm_name(s["name"])
        words = {t for t in key.split() if len(t) >= 4}
        best = None
        for w in wd:
            d = km(s["lat"], s["lng"], w["lat"], w["lng"])
            shared = words & {t for t in w["key"].split() if len(t) >= 4}
            if (w["key"] == key and d <= 5) or (shared and d <= 1):
                if best is None or d < best[0]:
                    best = (d, w)
        if best and (s["closed"] is None or best[1]["year"] <= s["closed"]):
            s["opened"] = best[1]["year"]
            s["opened_source"] = "wikidata"
            s["opened_match"] = best[1]["name"]       # which Wikidata station the year came from
            filled += 1
    return filled


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--no-osm", action="store_true", help="closed stations only")
    ap.add_argument("--no-wikidata", action="store_true", help="don't fill missing opening years from Wikidata")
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
            # Never overwrite a good file with a half one: the open stations would vanish from the map
            print(f"OpenStreetMap request failed ({e}).\nNothing was written; data/railway.js is unchanged. "
                  "Try again in a few minutes, or use --no-osm for closed stations only.", file=sys.stderr)
            return 1

    n = apply_overrides(stations)
    if n:
        print(f"Hand-checked years: {n} stations (data/station_years.json)")

    if not args.no_wikidata:
        missing = sum(1 for s in stations if s["opened"] is None)
        try:
            wd = wikidata_years()
            print(f"Wikidata: {len(wd)} dated stations on the island of Ireland")
            n = fill_years(stations, wd)
            print(f"   filled {n} of {missing} missing opening years")
        except requests.RequestException as e:
            print(f"Wikidata request failed ({e}); opening years left as they were", file=sys.stderr)

    stations.sort(key=lambda s: (s["opened"] is None, s["opened"] or 0, s["name"]))
    OUT.write_text(
        "// Generated by build_railway_data.py. Do not edit by hand.\n"
        "// Closed stations: Wikipedia (CC BY-SA 4.0). Open stations: OpenStreetMap contributors (ODbL).\n"
        "// opened/closed = null means the year is not sourced.\n"
        "window.RAILWAY = " + json.dumps(stations, ensure_ascii=False, separators=(",", ":")).replace("},{", "},\n{") + ";\n",
        encoding="utf-8")
    print(f"Wrote {OUT} ({len(stations)} stations)")


if __name__ == "__main__":
    sys.exit(main())
