"""
Pull the Met Éireann point forecast for Saggart and save it as a
timestamped XML file, plus a flattened CSV row per forecast timestep.

Usage:
    python fetch_forecast.py

Notes:
    - The API returns XML (locationforecast format): one <time> block
      per forecast timestep, each containing temperature, wind,
      humidity, pressure and precipitation.
    - Resolution is hourly out to 90h, then 3-hourly to 144h, then
      6-hourly out to 240h. Plan your training pipeline around that
      (don't treat every row as equally hourly-spaced).
    - This is a "run every hour via cron" style script — each run
      appends one archived snapshot. You need many weeks of these
      snapshots, plus matching observations, before training anything.
"""

import csv
import os
import sys
from datetime import datetime, timezone
from xml.etree import ElementTree as ET

import requests

from config import LATITUDE, LONGITUDE, MET_EIREANN_FORECAST_URL, MET_EIREANN_FORECAST_URL_HTTP, RAW_FORECAST_DIR


def fetch_raw_xml(lat: float, lon: float) -> str:
    params = {"lat": lat, "long": lon}
    try:
        resp = requests.get(MET_EIREANN_FORECAST_URL, params=params, timeout=30)
        resp.raise_for_status()
    except requests.RequestException:
        resp = requests.get(MET_EIREANN_FORECAST_URL_HTTP, params=params, timeout=30)
    resp.raise_for_status()
    return resp.text


def parse_forecast(xml_text: str) -> list[dict]:
    """Flatten the locationforecast XML into a list of per-timestep dicts."""
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError as e:
        raise ValueError(f"Forecast response was not valid XML: {e}") from e
    rows = []
    # Each time step comes from a model run (HARMONIE for the first ~2 days, ECMWF after).
    # The run's start time ("termin") is the true issue time, so lead time = valid - termin.
    # Repeated downloads of the same run therefore share one issue time and de-duplicate.
    created = root.get("created") or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    models = [(m.get("from"), m.get("to"), m.get("termin")) for m in root.iter("model") if m.get("termin")]

    def issue_time(valid_ts):
        for m_from, m_to, termin in models:
            if m_from and m_to and m_from <= valid_ts <= m_to:
                return termin
        return created

    for time_el in root.iter("time"):
        from_ts = time_el.get("from")
        to_ts = time_el.get("to")
        loc = time_el.find("location")
        if loc is None:
            continue

        row = {"issued": issue_time(from_ts), "from": from_ts, "to": to_ts}

        def grab(tag, *attrs):
            el = loc.find(tag)
            if el is None:
                return
            for a in attrs:
                if a in el.attrib:
                    row[f"{tag}_{a}"] = el.attrib[a]

        grab("temperature", "value")
        grab("windSpeed", "mps")
        grab("windDirection", "deg")
        grab("humidity", "value")
        grab("pressure", "value")
        grab("cloudiness", "percent")
        grab("precipitation", "value")

        rows.append(row)

    return rows


def save_snapshot(rows: list[dict]) -> str:
    os.makedirs(RAW_FORECAST_DIR, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    out_path = os.path.join(RAW_FORECAST_DIR, f"forecast_{stamp}.csv")

    if not rows:
        return out_path  # nothing written; avoid empty snapshot files

    fieldnames = sorted({k for row in rows for k in row.keys()})
    with open(out_path, "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    return out_path


def main():
    try:
        xml_text = fetch_raw_xml(LATITUDE, LONGITUDE)
    except requests.RequestException as e:
        print(f"Failed to fetch forecast: {e}", file=sys.stderr)
        sys.exit(1)

    try:
        rows = parse_forecast(xml_text)
    except ValueError as e:
        print(e, file=sys.stderr)
        sys.exit(1)
    if not rows:
        print("Warning: no forecast rows parsed. Check the API response format.", file=sys.stderr)

    out_path = save_snapshot(rows)
    print(f"Saved {len(rows)} forecast rows to {out_path}")


if __name__ == "__main__":
    main()
