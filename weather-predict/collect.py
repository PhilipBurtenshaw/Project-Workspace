"""
One command to collect everything: run this hourly (Task Scheduler on Windows, cron elsewhere).

    python collect.py

It fetches the forecast snapshot and the latest observations. If one source is down it
still saves the other, so a temporary API outage only leaves a small gap.
Exit code is non-zero only if BOTH fail.
"""

import sys

import requests

import fetch_forecast
import fetch_observations


def run_forecast() -> bool:
    try:
        xml_text = fetch_forecast.fetch_raw_xml(fetch_forecast.LATITUDE, fetch_forecast.LONGITUDE)
        rows = fetch_forecast.parse_forecast(xml_text)
        if not rows:
            print("Forecast: no rows parsed.", file=sys.stderr)
            return False
        print(f"Forecast: saved {len(rows)} rows to {fetch_forecast.save_snapshot(rows)}")
        return True
    except (requests.RequestException, ValueError) as e:
        print(f"Forecast failed: {e}", file=sys.stderr)
        return False


def main() -> int:
    ok_forecast = run_forecast()
    ok_obs = fetch_observations.main()
    return 0 if (ok_forecast or ok_obs) else 1


if __name__ == "__main__":
    sys.exit(main())
