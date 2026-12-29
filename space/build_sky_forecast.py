"""
Save a cloud forecast for Saggart Sky Station, so the page still has an answer when the live one won't load.

Run it from the space folder:
    python build_sky_forecast.py

It writes data/sky-forecast.json, in the same shape the live service sends it. sky-station.js asks
Open-Meteo first and only reads this file if that is slow or down.
The .github/workflows/space.yml job runs it twice a day. No API key is needed.

If the service is down or sends something odd, the last good copy stays.
"""

import json
import sys
import time
from pathlib import Path

import requests

URL = "https://api.open-meteo.com/v1/forecast"
OUT = Path(__file__).resolve().parent / "data" / "sky-forecast.json"
PLACES = [("Saggart", 53.279, -6.445), ("Sally Gap", 53.14, -6.31)]      # the same spots as in sky-model.js
NEEDED = ["cloud_cover", "temperature_2m", "wind_speed_10m"]


def fetch():
    """Ask for yesterday to nine days ahead, hour by hour. Two tries, because public servers have bad moments."""
    params = {
        "latitude": ",".join(str(p[1]) for p in PLACES),
        "longitude": ",".join(str(p[2]) for p in PLACES),
        "hourly": ",".join(NEEDED),
        "timeformat": "unixtime",
        "timezone": "Europe/Dublin",
        "past_days": 1,
        "forecast_days": 9,
    }
    for attempt in (1, 2):
        try:
            resp = requests.get(URL, params=params, timeout=60)
            resp.raise_for_status()
            return resp.json()
        except (requests.RequestException, ValueError):
            if attempt == 2:
                raise
            time.sleep(10)


def tidy(data):
    """Keep only what the page reads, and stop if anything is missing."""
    if not isinstance(data, list) or len(data) != len(PLACES):
        raise ValueError("expected one forecast for each place")
    places = []
    for place in data:
        hours = place["hourly"]
        count = len(hours["time"])
        if count < 200 or any(len(hours[name]) != count for name in NEEDED):
            raise ValueError("the forecast is too short")
        if sum(v is not None for v in hours["cloud_cover"]) < 150:
            raise ValueError("the forecast has no cloud in it")
        places.append({"hourly": {name: hours[name] for name in ["time", *NEEDED]}})
    return places


def main():
    try:
        places = tidy(fetch())
    except (requests.RequestException, ValueError, KeyError, TypeError) as err:
        print(f"Forecast not updated, keeping the last good copy: {err}")
        return 1
    OUT.write_text(json.dumps({"saved": int(time.time()), "places": places}, separators=(",", ":")), encoding="utf-8")
    print(f"Saved {OUT.name}: {OUT.stat().st_size / 1024:.0f} KB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
