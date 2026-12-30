"""
Fetch recent hourly observations for Casement Aerodrome (3 km from Saggart) and Dublin Airport,
and merge each into its own file in data/observations/.

The API only serves "today" and "yesterday", so run this at least once a day
(collect.py runs it every time it fetches a forecast). Rows are de-duplicated by
timestamp, so running it often is harmless.

Usage:
    python fetch_observations.py
"""

import csv
import os
import sys
from datetime import datetime, timezone

import requests

from zoneinfo import ZoneInfo

from config import MET_EIREANN_OBS_BASE, OBS_STATIONS, OBS_TIMEZONE, OBS_WIND_TO_MS, OBSERVATIONS_CSV, OBSERVATIONS_DIR

FIELDS = ["timestamp", "temperature", "windSpeed", "windGust", "windDirection",
          "humidity", "pressure", "rainfall", "weather"]


def num(value):
    """'  95 ' -> 95.0 ; '-' or '' -> None"""
    text = str(value).strip()
    if text in ("", "-"):
        return None
    try:
        return float(text)
    except ValueError:
        return None


def parse_observations(records: list[dict]) -> list[dict]:
    rows = []
    for r in records:
        try:
            # Report times are read in OBS_TIMEZONE (see config.py and check_obs_timezone.py) and stored as UTC
            ts = (datetime.strptime(f"{r['date']} {r['reportTime']}", "%d-%m-%Y %H:%M")
                  .replace(tzinfo=ZoneInfo(OBS_TIMEZONE)).astimezone(timezone.utc))
        except (KeyError, ValueError):
            continue
        speed, gust = num(r.get("windSpeed")), num(r.get("windGust"))
        rows.append({
            "timestamp": ts.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "temperature": num(r.get("temperature")),
            "windSpeed": None if speed is None else round(speed * OBS_WIND_TO_MS, 3),
            "windGust": None if gust is None else round(gust * OBS_WIND_TO_MS, 3),
            "windDirection": num(r.get("windDirection")),
            "humidity": num(r.get("humidity")),
            "pressure": num(r.get("pressure")),
            "rainfall": num(r.get("rainfall")),
            "weather": str(r.get("symbol") or "").strip() or None,   # sky symbol, such as 04d (cloudy) or 01n (clear)
        })
    return rows


def fetch_day(station: str, day: str) -> list[dict]:
    resp = requests.get(f"{MET_EIREANN_OBS_BASE}/{station}/{day}", timeout=30)
    resp.raise_for_status()
    return parse_observations(resp.json())


def merge_into_csv(new_rows: list[dict], path: str = OBSERVATIONS_CSV) -> int:
    """Merge by timestamp (newer values win) and rewrite the file sorted. Returns total rows."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    merged = {}
    if os.path.exists(path):
        with open(path, newline="") as f:
            for row in csv.DictReader(f):
                merged[row["timestamp"]] = row
    for row in new_rows:
        merged[row["timestamp"]] = {k: ("" if v is None else v) for k, v in row.items()}
    with open(path, "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=FIELDS)
        writer.writeheader()
        for ts in sorted(merged):
            writer.writerow({k: merged[ts].get(k, "") for k in FIELDS})
    return len(merged)


def main() -> bool:
    saved = 0
    for station, filename in OBS_STATIONS.items():      # one station failing doesn't stop the other
        rows = []
        for day in ("yesterday", "today"):
            try:
                rows += fetch_day(station, day)
            except (requests.RequestException, ValueError) as e:
                print(f"Failed to fetch {day} observations for {station}: {e}", file=sys.stderr)
        if rows:
            path = os.path.join(OBSERVATIONS_DIR, filename)
            print(f"Observations: fetched {len(rows)} rows for {station}, {merge_into_csv(rows, path)} stored in {path}")
            saved += 1
    return saved > 0


if __name__ == "__main__":
    sys.exit(0 if main() else 1)
