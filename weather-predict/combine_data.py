"""
Combine all archived forecast snapshots into one CSV for training.

    python combine_data.py

Reads data/raw_forecasts/forecast_*.csv, keeps the point-in-time rows, removes duplicates
(same issue time and valid time) and writes data/combined_forecasts.csv.
Older snapshots without an `issued` column get it from the timestamp in their filename.
Rows already in data/combined_forecasts.csv are kept, so raw snapshots can be deleted once combined
(the scheduled GitHub job does this to keep the repository small).
"""

import glob
import os
import re
import sys

import pandas as pd

from config import COMBINED_CSV, MAX_LEAD_HOURS, RAW_FORECAST_DIR


def issued_from_filename(path: str):
    m = re.search(r"forecast_(\d{8}T\d{6}Z)", os.path.basename(path))
    return pd.to_datetime(m.group(1), format="%Y%m%dT%H%M%SZ", utc=True) if m else pd.NaT


def main() -> int:
    files = sorted(glob.glob(os.path.join(RAW_FORECAST_DIR, "forecast_*.csv")))
    if not files and not os.path.exists(COMBINED_CSV):
        print(f"No snapshots in {RAW_FORECAST_DIR}. Run fetch_forecast.py (or collect.py) first.", file=sys.stderr)
        return 1
    frames = [pd.read_csv(COMBINED_CSV)] if os.path.exists(COMBINED_CSV) else []
    for path in files:
        df = pd.read_csv(path)
        if df.empty:
            continue
        if "issued" not in df.columns:
            df["issued"] = issued_from_filename(path)
        frames.append(df)
    data = pd.concat(frames, ignore_index=True)
    if "temperature_value" in data.columns:
        data = data[data["temperature_value"].notna()]           # drop rainfall-interval rows
    data = data.drop_duplicates(subset=["issued", "from"]).sort_values(["issued", "from"])
    # Keep the file small: only the first MAX_LEAD_HOURS of each forecast are used for training,
    # but the newest forecast is kept in full for the demo page
    issued, valid = pd.to_datetime(data["issued"], utc=True), pd.to_datetime(data["from"], utc=True)
    lead = (valid - issued).dt.total_seconds() / 3600
    data = data[(lead <= MAX_LEAD_HOURS) | (issued == issued.max())]
    data.to_csv(COMBINED_CSV, index=False)
    days = (pd.to_datetime(data["issued"], utc=True).max() - pd.to_datetime(data["issued"], utc=True).min()).days
    print(f"Combined {len(files)} snapshots into {len(data)} rows ({days} days of issues) -> {COMBINED_CSV}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
