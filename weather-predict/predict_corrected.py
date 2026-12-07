"""
Fetch the latest Met Éireann forecast for Saggart and apply the trained corrections.

    python predict_corrected.py              # next 24 hours, prints a table, saves a CSV
    python predict_corrected.py --hours 48
    python predict_corrected.py --xml sample.xml     # use a saved forecast file (offline test)

For each target with a saved model (models/residual_<target>.joblib):
    corrected = forecast + predicted residual
Targets without a model are shown uncorrected.
"""

import argparse
import glob
import os
import sys
from datetime import datetime, timezone

import joblib
import pandas as pd

from config import CORRECTED_DIR, MODEL_DIR, TARGETS
from features import prepare_forecast
from fetch_forecast import fetch_raw_xml, parse_forecast
from config import LATITUDE, LONGITUDE


def local(ts: pd.Series) -> pd.Series:
    try:
        return ts.dt.tz_convert("Europe/Dublin")
    except Exception:               # tz database missing (pip install tzdata) -> show UTC
        return ts


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--hours", type=int, default=24)
    p.add_argument("--xml", help="read a saved forecast XML file instead of the live API")
    p.add_argument("--model-dir", default=MODEL_DIR)
    args = p.parse_args()

    xml = open(args.xml, encoding="utf-8").read() if args.xml else fetch_raw_xml(LATITUDE, LONGITUDE)
    df = prepare_forecast(pd.DataFrame(parse_forecast(xml)))
    now = pd.Timestamp.now(tz="UTC")
    if args.xml:
        now = df["valid"].min()      # saved file: measure from its own first time step
    df = df[(df["valid"] >= now) & (df["valid"] <= now + pd.Timedelta(hours=args.hours))].sort_values("valid")
    if df.empty:
        raise SystemExit("No forecast rows in the requested window.")

    out = pd.DataFrame({"time": local(df["valid"]).dt.strftime("%a %d %H:%M")})
    models = {}
    for path in glob.glob(os.path.join(args.model_dir, "residual_*.joblib")):
        bundle = joblib.load(path)
        models[bundle["target"]] = bundle

    for target in TARGETS:
        col = f"{target}_forecast"
        if col not in df.columns:
            continue
        out[f"{target}"] = df[col].round(1).to_numpy()
        if target in models:
            b = models[target]
            X = df.reindex(columns=b["features"])
            correction = b["model"].predict(X)
            out[f"{target}_corrected"] = (df[col].to_numpy() + correction).round(1)
        else:
            out[f"{target}_corrected"] = out[target]

    if not models:
        print("No trained models found: showing the raw Met Éireann forecast (see README to train).")
    print(out.to_string(index=False))

    os.makedirs(CORRECTED_DIR, exist_ok=True)
    path = os.path.join(CORRECTED_DIR, f"corrected_{datetime.now(timezone.utc):%Y%m%dT%H%M%SZ}.csv")
    out.to_csv(path, index=False)
    print(f"\nSaved {path}")
    print("Forecast data: Met Éireann (CC BY 4.0). Corrections are experimental.")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:                       # network/XML problems: clear message, non-zero exit
        print(f"predict_corrected failed: {e}", file=sys.stderr)
        sys.exit(1)
