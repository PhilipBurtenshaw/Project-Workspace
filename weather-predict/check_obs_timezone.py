"""
Work out whether Met Éireann's observation report times are UTC or Irish local time.

In winter the two are the same, so this needs summer observations (Irish Summer Time runs from the
last Sunday in March to the last Sunday in October). It pairs each summer observation with the
forecast for the same hour read three ways: as stored (UTC), one hour earlier and one hour later,
and reports which fits best. A clear win for "-1 h" means the times are local: set
OBS_TIMEZONE = "Europe/Dublin" in config.py, delete data/observations/dublin_airport.csv and let
collection rebuild it.

    python combine_data.py
    python check_obs_timezone.py
"""

import sys

import pandas as pd

from config import COMBINED_CSV, OBSERVATIONS_CSV
from features import prepare_forecast


def main() -> int:
    fc = prepare_forecast(pd.read_csv(COMBINED_CSV))
    fc = fc[(fc["lead_hours"] >= 0) & (fc["lead_hours"] <= 24)].sort_values("valid")
    obs = pd.read_csv(OBSERVATIONS_CSV)
    obs["timestamp"] = pd.to_datetime(obs["timestamp"], utc=True)
    local = obs["timestamp"].dt.tz_convert("Europe/Dublin")
    summer = obs[local.dt.strftime("%z") == "+0100"].dropna(subset=["temperature"])
    if len(summer) < 72:
        print(f"Only {len(summer)} summer observations so far; need at least 72 (3 days) to decide. Try again after late March.")
        return 1
    results = {}
    for label, shift in (("as stored (UTC)", 0), ("-1 h (local time)", -1), ("+1 h", 1)):
        o = summer.assign(timestamp=summer["timestamp"] + pd.Timedelta(hours=shift)).sort_values("timestamp")
        m = pd.merge_asof(o, fc[["valid", "temperature_forecast"]], left_on="timestamp", right_on="valid",
                          direction="nearest", tolerance=pd.Timedelta("30min")).dropna(subset=["temperature_forecast"])
        results[label] = ((m["temperature"] - m["temperature_forecast"]).abs().mean(), len(m))
    for label, (mae, n) in results.items():
        print(f"{label:20s} temperature MAE {mae:.2f} °C over {n} hours")
    best = min(results, key=lambda k: results[k][0])
    print(f"\nBest fit: {best}.")
    if best.startswith("-1"):
        print('Observation times look like Irish local time: set OBS_TIMEZONE = "Europe/Dublin" in config.py.')
    elif best.startswith("as stored"):
        print("Observation times look like UTC: keep the current setting.")
    else:
        print("Unexpected result: check the data by hand before changing anything.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
