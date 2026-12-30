"""
Fetch asteroid data from NASA's Jet Propulsion Laboratory (JPL) and save it for the web pages.

Run it from the space folder:
    python build_space_data.py

It writes data/space.json, which index.html (Space Desk) and close-calls.html read.
The .github/workflows/space.yml job runs it twice a day. No API key is needed.

Three sections are saved, each with its own "updated" time:
    approaches  asteroids passing within 10 Moon-distances, from a week ago to 60 days ahead
    next_big    the next asteroid of roughly 140 m or more passing that close, within 10 years
    risk        JPL's Sentry list: objects whose chance of hitting Earth is not yet zero

If a source is down or sends something odd, that section keeps its last good copy.
"""

import json
import math
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests

CAD_URL = "https://ssd-api.jpl.nasa.gov/cad.api"
SENTRY_URL = "https://ssd-api.jpl.nasa.gov/sentry.api"
SKY_URL = "https://api.open-meteo.com/v1/forecast"
OUT = Path(__file__).resolve().parent / "data" / "space.json"
SKY_OUT = OUT.with_name("sky-forecast.json")

AU_KM = 149_597_870.7      # one astronomical unit: the Earth-Sun distance
MOON_KM = 384_400
BIG_H = 22                 # brightness number H: 22 or lower means roughly 140 m or wider
RISK_SHOWN = 6


def get(url, params):
    """Ask JPL for data. Two tries, because public servers have bad moments."""
    for attempt in (1, 2):
        try:
            resp = requests.get(url, params=params, timeout=60)
            resp.raise_for_status()
            return resp.json()
        except (requests.RequestException, ValueError):
            if attempt == 2:
                raise
            time.sleep(10)


def size_from_brightness(h):
    """
    Estimate width in metres from H, the asteroid's true brightness.
    A dark rock must be bigger than a shiny one to look equally bright, so this gives a range
    (reflecting 25% of sunlight, down to 5%).
    """
    return [1329_000 / math.sqrt(albedo) * 10 ** (-h / 5) for albedo in (0.25, 0.05)]


def tidy_name(text):
    """JPL writes unnamed asteroids as "(2011 OB57)": drop those brackets, keep any others."""
    text = text.strip()
    return text[1:-1] if text.startswith("(") and text.endswith(")") else text


def parse_approaches(payload, hazardous=frozenset()):
    """Turn JPL's rows into small dictionaries with friendly units."""
    if int(payload["count"]) == 0:
        return []
    fields = payload["fields"]
    out = []
    for values in payload["data"]:
        row = dict(zip(fields, values))
        when = datetime.strptime(row["cd"], "%Y-%b-%d %H:%M")
        km = float(row["dist"]) * AU_KM
        h = float(row["h"]) if row.get("h") is not None else None
        measured = float(row["diameter"]) * 1000 if row.get("diameter") else None
        if measured:
            low = high = measured
        elif h is not None:
            low, high = size_from_brightness(h)
        else:
            low = high = None
        out.append({
            "des": row["des"],
            "name": tidy_name(row.get("fullname") or row["des"]),
            "time": when.strftime("%Y-%m-%dT%H:%MZ"),
            "km": round(km),
            "moons": round(km / MOON_KM, 2),
            "kms": round(float(row["v_rel"]), 1),
            "min_m": round(low, 1) if low else None,
            "max_m": round(high, 1) if high else None,
            "measured": bool(measured),
            "hazardous": row["des"] in hazardous,
        })
    return out


def fetch_approaches(now):
    query = {
        "dist-max": "10LD",
        "date-min": (now - timedelta(days=7)).strftime("%Y-%m-%d"),
        "date-max": (now + timedelta(days=60)).strftime("%Y-%m-%d"),
        "diameter": "true",
        "fullname": "true",
        "sort": "date",
    }
    everything = get(CAD_URL, query)
    # JPL doesn't label rows as "potentially hazardous", so ask again for only those
    flagged = get(CAD_URL, {**query, "pha": "true"})
    hazardous = {a["des"] for a in parse_approaches(flagged)}
    items = parse_approaches(everything, hazardous)
    if not items:
        raise ValueError("no approaches returned, which is not believable")
    return items


def fetch_next_big(now):
    items = parse_approaches(get(CAD_URL, {
        "dist-max": "10LD",
        "date-min": now.strftime("%Y-%m-%dT%H:%M:%S"),
        "date-max": (now + timedelta(days=3650)).strftime("%Y-%m-%d"),
        "h-max": BIG_H,
        "diameter": "true",
        "fullname": "true",
        "sort": "date",
        "limit": 1,
    }))
    if not items:
        raise ValueError("no large approaches returned")
    return items[0]


def parse_risk(payload):
    rows = payload["data"]
    if not rows:
        raise ValueError("empty risk list")
    # Palermo scale: compares each object with the everyday background risk. Higher is more notable.
    rows = sorted(rows, key=lambda r: float(r["ps_cum"]), reverse=True)
    levels = [int(r["ts_max"]) for r in rows if r.get("ts_max") not in (None, "")]
    return {
        "total": len(rows),
        "highest_torino": max(levels) if levels else None,
        "top": [{
            "des": r["des"],
            "name": tidy_name(r["fullname"]),
            "size_m": round(float(r["diameter"]) * 1000) if r.get("diameter") else None,
            "chance": float(r["ip"]),
            "years": r["range"],
            "torino": int(r["ts_max"]) if r.get("ts_max") not in (None, "") else None,
            "palermo": float(r["ps_cum"]),
        } for r in rows[:RISK_SHOWN]],
    }


def save_sky_forecast(now):
    """The cloud forecast Saggart Sky Station falls back on when its live one won't load.
    Same request as sky-station.js: Saggart first, then the Sally Gap."""
    places = get(SKY_URL, {
        "latitude": "53.279,53.14", "longitude": "-6.445,-6.31",
        "hourly": "cloud_cover,temperature_2m,wind_speed_10m", "timeformat": "unixtime",
        "timezone": "Europe/Dublin", "past_days": 1, "forecast_days": 9,
    })
    if len(places) != 2 or any(len(p["hourly"]["cloud_cover"]) < 48 for p in places):
        raise ValueError("forecast is incomplete")
    saved = {"at": int(now.timestamp() * 1000), "F": [{"hourly": p["hourly"]} for p in places]}
    SKY_OUT.write_text(json.dumps(saved, separators=(",", ":")) + "\n", encoding="utf-8")


def main():
    now = datetime.now(timezone.utc)
    try:
        saved = json.loads(OUT.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        saved = {}

    jobs = {
        "approaches": lambda: fetch_approaches(now),
        "next_big": lambda: fetch_next_big(now),
        "risk": lambda: parse_risk(get(SENTRY_URL, {})),
    }
    worked = 0
    for name, job in jobs.items():
        try:
            saved[name] = {"updated": now.strftime("%Y-%m-%dT%H:%MZ"), "data": job()}
            worked += 1
            print(f"{name}: updated")
        except (requests.RequestException, ValueError, KeyError, TypeError) as e:
            print(f"{name}: kept the last good copy ({type(e).__name__}: {e})", file=sys.stderr)

    try:
        save_sky_forecast(now)
        worked += 1
        print("sky forecast: updated")
    except (requests.RequestException, ValueError, KeyError, TypeError) as e:
        print(f"sky forecast: kept the last good copy ({type(e).__name__}: {e})", file=sys.stderr)

    if not worked:
        sys.exit("Nothing could be updated")
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(saved, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
