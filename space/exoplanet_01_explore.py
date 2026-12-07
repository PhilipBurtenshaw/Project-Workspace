"""
Step 1: Download NASA's Kepler candidate table and take a first look at it.

Run it from your project folder:
    python3 exoplanet_01_explore.py
"""

import shutil
from pathlib import Path
import urllib.request

import pandas as pd

# The "cumulative" table on the NASA Exoplanet Archive lists every Kepler
# signal that astronomers have looked at, with a verdict for each one.
URL = (
    "https://exoplanetarchive.ipac.caltech.edu/TAP/sync"
    "?query=select+*+from+cumulative&format=csv"
)

DATA_DIR = Path("data")
CSV_PATH = DATA_DIR / "koi_cumulative.csv"


def download():
    """Download the table once and save it, so we don't hit NASA every run."""
    if CSV_PATH.exists():
        print(f"Using the copy already saved at {CSV_PATH}")
        return
    DATA_DIR.mkdir(exist_ok=True)
    print("Downloading from the NASA Exoplanet Archive...")
    # Write to a temp file first so a failed/partial download is never cached.
    tmp_path = CSV_PATH.with_suffix(".part")
    try:
        with urllib.request.urlopen(URL, timeout=120) as resp, open(tmp_path, "wb") as out:
            shutil.copyfileobj(resp, out)
        tmp_path.replace(CSV_PATH)
    finally:
        tmp_path.unlink(missing_ok=True)
    print(f"Saved to {CSV_PATH}")


def main():
    download()
    df = pd.read_csv(CSV_PATH)

    print("\n--- Size ---")
    print(f"{len(df)} rows (one per signal) and {df.shape[1]} columns")

    print("\n--- The answer we want to predict ---")
    # koi_disposition is the astronomers' verdict for each signal:
    #   CONFIRMED       = a real planet
    #   FALSE POSITIVE  = looked like a planet but was something else
    #   CANDIDATE       = still undecided
    print(df["koi_disposition"].value_counts())

    print("\n--- A few columns that describe the dip in brightness ---")
    friendly = {
        "koi_period": "days between dips",
        "koi_duration": "how long each dip lasts (hours)",
        "koi_depth": "how deep the dip is (parts per million)",
        "koi_prad": "estimated planet size (Earth = 1)",
        "koi_teq": "estimated planet temperature (Kelvin)",
        "koi_steff": "star temperature (Kelvin)",
    }
    for col, meaning in friendly.items():
        print(f"{col:12s} {meaning}")
    print()
    print(df[list(friendly)].describe().round(2).to_string())

    print("\n--- Missing values (top 10 columns) ---")
    missing = df.isna().sum().sort_values(ascending=False).head(10)
    print(missing.to_string())

    print("\n--- Watch out for 'cheating' columns ---")
    # These columns contain the astronomers' own conclusions, so a model that
    # sees them is just copying the answer. This is called data leakage.
    leaky = [
        c for c in df.columns
        if c.startswith("koi_fpflag") or c in ("koi_pdisposition", "koi_score")
    ]
    print("We will remove these before training:")
    for c in leaky:
        print(f"  {c}")


if __name__ == "__main__":
    main()
