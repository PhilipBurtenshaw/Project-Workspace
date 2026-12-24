"""
Build the Atlas time machine's data: railway lines, missing stations and shipwrecks.

Run after build_railway_data.py, because it only adds stations that data/railway.js doesn't have.

1. Railway lines    : OpenHistoricalMap, every mapped line with its opening and closing dates (CC0).
                      -> data/railway_lines.js
2. More stations    : stations missing from data/railway.js, with years from each station's own
                      Wikipedia page (CC BY-SA 4.0), Wikidata (CC0) and OpenHistoricalMap (CC0).
                      Also the years a station was shut before it reopened (Midleton, 1963 to 2009).
                      -> data/railway_extra.js
3. Shipwrecks       : National Monuments Service recorded wrecks, from Ireland's marine planning
                      open data (CC BY 4.0).
                      -> data/wrecks.js

Nothing is invented: a station needs a sourced opening year to be added, a missing closing year
stays null, and a wreck with no recorded year stays undated.

Usage (from the "ireland-atlas" folder):
    pip install requests
    python build_history_data.py                 # everything
    python build_history_data.py --only wrecks   # lines, stations or wrecks
    python build_history_data.py --cache DIR     # keep the downloads in DIR and reuse them
"""
import argparse
import json
import re
import sys
import time
from pathlib import Path

import requests

from build_railway_data import UA, first_year, in_ireland, is_miniature, km, norm_name

DATA = Path(__file__).parent / "data"
OHM = "https://overpass-api.openhistoricalmap.org/api/interpreter"
BOX = "(51.3,-10.8,55.5,-5.3)"
WRECKS = "https://msp-opendata-marineplan.hub.arcgis.com/api/download/v1/items/d571c705c645441fb5c839f97f2bd943/geojson?layers=2"
STATION_IDS = """
SELECT DISTINCT ?item WHERE {
  SERVICE wikibase:box {
    ?item wdt:P625 ?c .
    bd:serviceParam wikibase:cornerSouthWest "Point(-10.8 51.3)"^^geo:wktLiteral .
    bd:serviceParam wikibase:cornerNorthEast "Point(-5.3 55.5)"^^geo:wktLiteral .
  }
  ?item wdt:P31 ?kind . VALUES ?kind { wd:Q55488 wd:Q55485 wd:Q55678 wd:Q22808404 }
}
"""
CACHE = None


# ── Downloads (each one can be kept in the --cache folder) ────────────────────
def cached(name, fetch):
    path = CACHE / f"{name}.json" if CACHE else None
    if path and path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    data = fetch()
    if path:
        path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    return data


def overpass(query):
    last = None
    for attempt in range(4):
        try:
            r = requests.post(OHM, data={"data": query}, headers=UA, timeout=150)
            r.raise_for_status()
            return r.json()["elements"]
        except (requests.RequestException, ValueError, KeyError) as e:
            last = e
            time.sleep(5 * (attempt + 1))
    raise requests.RequestException(f"OpenHistoricalMap did not answer ({last})")


def fetch_lines():
    return overpass(f'[out:json][timeout:120];way["railway"]["railway"!~"platform|station|tram|light_rail"]{BOX};out tags geom;')


def fetch_ohm_stations():
    return overpass(f'[out:json][timeout:120];nwr["railway"~"^(station|halt)$"]{BOX};out center tags;')


def batches(items, size=50):
    for i in range(0, len(items), size):
        yield items[i:i + size]
        time.sleep(0.3)


def fetch_wikidata():
    r = requests.get("https://query.wikidata.org/sparql", params={"query": STATION_IDS, "format": "json"},
                     headers={**UA, "Accept": "application/sparql-results+json"}, timeout=120)
    r.raise_for_status()
    ids = sorted({b["item"]["value"].rsplit("/", 1)[1] for b in r.json()["results"]["bindings"]})
    out = {}
    for group in batches(ids):
        r = requests.get("https://www.wikidata.org/w/api.php", headers=UA, timeout=60, params={
            "action": "wbgetentities", "format": "json", "ids": "|".join(group), "languages": "en",
            "props": "sitelinks|claims|labels", "sitefilter": "enwiki"})
        r.raise_for_status()
        for key, e in r.json()["entities"].items():
            claims = e.get("claims", {})

            def values(prop):
                return [c["mainsnak"]["datavalue"]["value"] for c in claims.get(prop, []) if c["mainsnak"].get("datavalue")]
            where = (values("P625") or [{}])[0]
            years = {k: [int(v["time"][1:5]) for p in props for v in values(p)]
                     for k, props in {"open": ["P1619"], "inc": ["P571"], "close": ["P3999", "P576", "P730"]}.items()}
            out[key] = {"n": e.get("labels", {}).get("en", {}).get("value", ""),
                        "t": e.get("sitelinks", {}).get("enwiki", {}).get("title", ""),
                        "lat": where.get("latitude"), "lng": where.get("longitude"), **years}
    return out


def fetch_wikipedia(titles):
    out = {}
    for group in batches(sorted(titles)):
        r = requests.get("https://en.wikipedia.org/w/api.php", headers=UA, timeout=60, params={
            "action": "query", "format": "json", "formatversion": 2, "prop": "revisions",
            "rvprop": "content", "rvslots": "main", "rvsection": 0, "titles": "|".join(group)})
        r.raise_for_status()
        for p in r.json()["query"]["pages"]:
            if p.get("revisions"):
                out[p["title"]] = p["revisions"][0]["slots"]["main"]["content"]
    return out


# ── Reading a station's Wikipedia infobox ─────────────────────────────────────
def infobox_history(text):
    """-> (opened, closed, gaps). A gap is [year shut, year reopened]. Goods-only dates are ignored."""
    text = re.sub(r"<ref[^>]*/>|<ref[\s\S]*?</ref>", "", text)
    fields = {m[1].lower(): m[2].strip() for m in re.finditer(r"^\s*\|\s*(\w+)\s*=[ \t]*(.*)$", text, re.M)}
    events = []
    for key, value in fields.items():
        m = re.fullmatch(r"years?(\d*)", key)
        what = fields.get("events" + m[1], fields.get("event" + m[1], "")).lower() if m else ""
        year = first_year(value)
        if not year or not what or re.search(r"\b(goods|fish|freight|cattle|line|track|tram|proposed|original)\b", what) \
                and "passenger" not in what and "station" not in what:
            continue
        if re.search(r"goods|fish|freight", what) and "passenger" not in what:
            continue
        if re.search(r"re-?\s?open", what):
            events.append((year, "reopen"))
        elif re.search(r"\bopen", what) and "clos" not in what:
            events.append((year, "open"))
        elif re.search(r"\bclos", what) and not re.search(r"partial|temporar|booking|ticket", what):
            events.append((year, "close"))
    events.sort(key=lambda e: e[0])
    opened = next((y for y, k in events if k == "open"), None) or first_year(fields.get("opened", ""))
    closed, gaps = None, []
    for y, kind in events:
        if kind == "close" and closed is None:
            closed = y
        elif kind in ("reopen", "open") and closed is not None and y >= closed:
            if y > closed:
                gaps.append([closed, y])
            closed = None
    if closed is None and not gaps:
        closed = first_year(fields.get("closed", ""))
    if opened and closed and closed < opened:
        closed = None
    return opened, closed, [g for g in gaps if opened and g[0] >= opened]


# ── Stations ──────────────────────────────────────────────────────────────────
def tidy_name(name):
    name = re.sub(r"\s*\([^)]*\)$", "", name)
    name = re.sub(r"\s+railway station(?=,)", "", name, flags=re.I)
    name = re.sub(r"\s+(railway|train|rail|tram)?\s*station$", "", name, flags=re.I).strip()
    return re.sub(r"\s+railway$", "", name)


def build_stations():
    js = (DATA / "railway.js").read_text(encoding="utf-8")
    known = json.loads(re.search(r"window\.RAILWAY = (\[.*\]);", js, re.S)[1])
    wd = cached("wikidata", fetch_wikidata)
    wp = cached("wikipedia", lambda: fetch_wikipedia({e["t"] for e in wd.values() if e["t"]}))
    ohm = cached("ohm_stations", fetch_ohm_stations)

    found = []
    for e in wd.values():
        name = tidy_name(e["t"] or e["n"])
        if e["lat"] is None or not name or not in_ireland(e["lat"], e["lng"]) or is_miniature(name, {}) \
                or re.search(r"\bluas\b|\btram|\bbus\b|depot|museum|proposed", e["t"] or e["n"], re.I):
            continue
        opened, closed, gaps = infobox_history(wp.get(e["t"], ""))
        source = "wikipedia"
        if not opened:
            opened = min(e["open"] or e["inc"] or [0]) or None
            closed = closed or (max(e["close"]) if e["close"] else None)
            source, gaps = "wikidata", []
        if closed and opened and closed < opened:
            closed = None
        found.append({"name": name, "lat": round(e["lat"], 5), "lng": round(e["lng"], 5), "opened": opened,
                      "closed": closed, "gaps": gaps, "source": source, "page": e["t"]})
    for el in ohm:
        t, c = el.get("tags", {}), el.get("center", el)
        name = tidy_name(t.get("name", ""))
        if not name or not in_ireland(c["lat"], c["lon"]) or is_miniature(name, t):
            continue
        found.append({"name": name, "lat": round(c["lat"], 5), "lng": round(c["lon"], 5),
                      "opened": first_year(t.get("start_date", "")), "closed": first_year(t.get("end_date", "")),
                      "gaps": [], "source": "ohm", "page": "", "company": t.get("operator", "")})

    # Campbeltown, in Scotland, is inside the search box
    found = [f for f in found if not (f["lat"] > 55.25 and f["lng"] > -5.95)]

    def same(a, b):
        """Same name within 4 km, or one name inside the other ("Heuston", "Dublin Heuston") within 800 m, or the
        same spot. Bantry Town and Bantry Pier each have a word the other lacks, so they stay two stations."""
        d = km(a["lat"], a["lng"], b["lat"], b["lng"])
        ka, kb = norm_name(a["name"]), norm_name(b["name"])
        wa, wb = ({w for w in k.split() if len(w) >= 3} for k in (ka, kb))
        return (ka == kb and d <= 4) or (wa and wb and (wa <= wb or wb <= wa) and d <= 0.8) or d <= 0.12

    # Where the Wikipedia page gives a clear reopening, note the years the station was shut
    reopened, added, unknown = {}, [], 0
    for f in found:
        match = next((s for s in known if same(f, s)), None)
        if match:
            if f["gaps"] and match["source"] == "osm" and norm_name(f["name"]) == norm_name(match["name"]) and not f["closed"]:
                reopened[match["name"]] = f["gaps"]
            continue
        twin = next((s for s in added if same(f, s)), None)
        if twin:                                                # a second source can supply what the first lacked
            for k in ("opened", "closed"):
                if twin[k] is None and f[k] and (k == "opened" or not twin["opened"] or f[k] >= twin["opened"]):
                    twin[k] = f[k]
            twin["company"] = twin.get("company") or f.get("company", "")
            continue
        added.append(dict(f))
    unknown = [s["name"] for s in added if not s["opened"]]
    added = [s for s in added if s["opened"] and s["opened"] >= 1834]
    added.sort(key=lambda s: (s["opened"], s["name"]))
    open_today = json.loads((DATA / "station_years.json").read_text(encoding="utf-8")).get("open_today", {})
    for s in added:
        if s["name"] in open_today and not s["closed"]:
            s["open"] = True
    rows = [{k: v for k, v in s.items() if v or k in ("closed",)} for s in added]
    write("railway_extra.js",
          "// Stations missing from railway.js. Years: Wikipedia station pages (CC BY-SA 4.0), Wikidata and OpenHistoricalMap (CC0).\n"
          "// closed = null means the closing year is not sourced (the station is shut, unless it says open).\n",
          RAILWAY_EXTRA=rows, RAILWAY_REOPENED=reopened)
    both = sum(1 for s in rows if s["closed"])
    print(f"Stations: {len(rows)} added ({both} with both years), {len(reopened)} reopened, "
          f"{len(unknown)} left out because no source gives an opening year")
    return unknown


# ── Railway lines ─────────────────────────────────────────────────────────────
def simplify(points, tolerance_km):
    """Douglas-Peucker: drop points that sit within tolerance_km of the simplified line."""
    keep, stack = {0, len(points) - 1}, [(0, len(points) - 1)]
    while stack:
        a, b = stack.pop()
        (ay, ax), (by, bx) = points[a], points[b]
        kx, ky = 66.5, 110.54
        dx, dy = (bx - ax) * kx, (by - ay) * ky
        length2, worst, at = dx * dx + dy * dy, 0, None
        for i in range(a + 1, b):
            px, py = (points[i][1] - ax) * kx, (points[i][0] - ay) * ky
            t = max(0, min(1, (px * dx + py * dy) / length2)) if length2 else 0
            d = ((px - t * dx) ** 2 + (py - t * dy) ** 2) ** .5
            if d > worst:
                worst, at = d, i
        if worst > tolerance_km:
            keep.add(at)
            stack += [(a, at), (at, b)]
    return [points[i] for i in sorted(keep)]


def finish_lines(rows):
    """Start each line at the end that joins older railway, so it grows outwards on the map, and mark lines
    whose route was taken over the moment they 'closed' (the 1855 change of gauge, for example)."""
    def points(row):
        lat = lng = 0
        out = []
        for i in range(0, len(row[5]), 2):
            lat, lng = lat + row[5][i], lng + row[5][i + 1]
            out.append((lat, lng))
        return out

    def along(pts, step=8):                                     # a point at least every 90 m or so
        out = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            n = max(1, int(max(abs(b[0] - a[0]), abs(b[1] - a[1]) * .6) / step))
            out += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(1, n + 1)]
        return out

    cell = 12
    grid = {}
    shapes = [points(r) for r in rows]
    dense = [along(s) for s in shapes]
    for i, pts in enumerate(dense):
        for lat, lng in pts:
            grid.setdefault((int(lat // cell), int(lng * .6 // cell)), set()).add(i)

    def near(p):
        a, b = int(p[0] // cell), int(p[1] * .6 // cell)
        return {i for x in (a - 1, a, a + 1) for y in (b - 1, b, b + 1) for i in grid.get((x, y), ())}
    done = []
    for i, (row, pts) in enumerate(zip(rows, shapes)):
        def oldest(p):
            years = [rows[j][0] for j in near(p) if j != i and rows[j][0] < row[0]]
            return min(years) if years else 9999
        if oldest(pts[-1]) < oldest(pts[0]):
            pts = pts[::-1]
        flat, last = [], (0, 0)
        for p in pts:
            flat += [p[0] - last[0], p[1] - last[1]]
            last = p
        replaced = 0
        if row[1]:
            taken = [any(j != i and rows[j][0] <= row[1] + 1 and (not rows[j][1] or rows[j][1] > row[1] + 1) for j in near(p))
                     for p in dense[i]]
            replaced = int(sum(taken) > .7 * len(taken))
        done.append(row[:5] + [flat] + ([1] if replaced else []))
    return done


def build_lines():
    rows, total = [], 0
    for way in cached("ohm_lines", fetch_lines):
        t = way.get("tags", {})
        if t.get("railway") not in ("rail", "narrow_gauge", "monorail", "abandoned", "dismantled", "disused") or t.get("service"):
            continue
        opened, closed = first_year(t.get("start_date", "")), first_year(t.get("end_date", ""))
        if not opened or (closed and closed < opened):
            continue
        pts = [(p["lat"], p["lon"]) for p in way["geometry"]]
        length = sum(km(*a, *b) for a, b in zip(pts, pts[1:]))
        total += length
        flat, last = [], (0, 0)
        for lat, lng in simplify(pts, 0.02):
            now = (round(lat * 1e4), round(lng * 1e4))
            flat += [now[0] - last[0], now[1] - last[1]]
            last = now
        name = t.get("name", "")
        if re.search(r"^(up|down) line$|bridge", name, re.I):
            name = ""
        rows.append([opened, closed or 0, round(length, 2), name, t.get("operator", ""), flat])
    if total < 5000:                                            # the network peaked near 5,500 km
        raise ValueError(f"only {total:.0f} km of railway found; the source looks incomplete")
    rows.sort(key=lambda r: r[0])
    rows = finish_lines(rows)
    write("railway_lines.js",
          "// Railway lines with opening and closing years: OpenHistoricalMap contributors (CC0).\n"
          "// [opened, closed (0 = still there), km, name, company, [lat, lng, then steps] in 1/10000 degree, replaced]\n"
          "// replaced = 1: another line took over the same route (a new gauge, say), so it never really shut.\n",
          RAILWAY_LINES=rows)
    by_year = {y: round(sum(r[2] for r in rows if r[0] <= y and (not r[1] or r[1] > y))) for y in (1850, 1880, 1920, 1960, 2026)}
    print(f"Lines: {len(rows)} pieces, {total:.0f} km in all. Kilometres open: {by_year}")


# ── Shipwrecks ────────────────────────────────────────────────────────────────
def build_wrecks():
    def fetch():
        r = requests.get(WRECKS, headers=UA, timeout=120)
        r.raise_for_status()
        return [{"p": f["properties"], "c": (f.get("geometry") or {}).get("coordinates")} for f in r.json()["features"]]
    rows, seen, this_year = [], set(), time.gmtime().tm_year
    for w in cached("wrecks", fetch):
        p, c = w["p"], w["c"]
        if not c or not (47 <= c[1] <= 58 and -19 <= c[0] <= -4):
            continue
        clean = lambda v: re.sub(r"\s+", " ", v or "").strip()
        name, kind, place = clean(p["Wreck_Name"]), clean(p["Classifica"]), clean(p["Place_of_L"])
        name = "" if re.match(r"un(known|named|identified)", name, re.I) else name
        kind = "" if re.match(r"unknown", kind, re.I) else kind
        place = re.sub(r"[\s/,.]*\d{2}[ °]\d{2}[ .'].*$", "", place)     # the coordinates are already the pin
        year = p["Date_of__1"] or 0
        year = year if 1000 < year <= this_year else 0
        row = [round(c[1], 4), round(c[0], 4), year, name, kind, place]
        if tuple(row) in seen:                                  # the register repeats some entries exactly
            continue
        seen.add(tuple(row))
        rows.append(row)
    if len(rows) < 2000:
        raise ValueError(f"only {len(rows)} wrecks found; the source looks incomplete")
    rows.sort(key=lambda r: (r[2] or 9999, r[3]))
    write("wrecks.js",
          "// Recorded shipwrecks: National Monuments Service, via Ireland's marine planning open data (CC BY 4.0).\n"
          "// [lat, lng, year lost (0 = not recorded), name, type, place]\n",
          WRECKS=rows)
    dated = sum(1 for r in rows if r[2])
    print(f"Wrecks: {len(rows)} ({dated} with a year, {sum(1 for r in rows if r[2] == 1917)} lost in 1917)")


def write(filename, header, **variables):
    body = "".join(f"window.{k} = " + json.dumps(v, ensure_ascii=False, separators=(",", ":")).replace("],[", "],\n[").replace("},{", "},\n{") + ";\n"
                   for k, v in variables.items())
    (DATA / filename).write_text("// Generated by build_history_data.py. Do not edit by hand.\n" + header + body, encoding="utf-8")


def main():
    global CACHE
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", choices=["lines", "stations", "wrecks"])
    ap.add_argument("--cache", type=Path)
    args = ap.parse_args()
    CACHE = args.cache
    if CACHE:
        CACHE.mkdir(parents=True, exist_ok=True)
    failed = 0
    for name, build in {"lines": build_lines, "stations": build_stations, "wrecks": build_wrecks}.items():
        if args.only in (None, name):
            try:
                build()
            except (requests.RequestException, ValueError, KeyError) as e:     # keep the last good file
                failed = 1
                print(f"{name}: failed ({e}); the existing file is unchanged", file=sys.stderr)
    return failed


if __name__ == "__main__":
    sys.exit(main())
