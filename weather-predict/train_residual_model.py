"""
Train a residual-correction model for Saggart.

Idea: Met Éireann's forecast is for a grid cell. This learns the systematic error between
that forecast and what the nearest station recorded (residual = actual - forecast): Casement
Aerodrome where it covers the hour, otherwise Dublin Airport. It learns
from time of day, season, lead time, wind direction and the other forecast variables.
At prediction time the learned residual is added to the forecast.

Usage (after collecting data for a few weeks, see README):
    python combine_data.py
    python train_residual_model.py --target temperature
    python train_residual_model.py --all            # temperature, windSpeed, humidity, pressure

Options:
    --forecasts / --observations   override the default CSV paths
    --model-dir                    where to save models (default: models/)
"""

import argparse
import json
import os
import sys

import joblib
import pandas as pd
from lightgbm import LGBMRegressor
from sklearn.metrics import mean_absolute_error

from config import COMBINED_CSV, GROUND_TRUTH_STATION, MAX_LEAD_HOURS, MODEL_DIR, OBSERVATIONS_CSV, SPLIT_GAP_HOURS, TARGETS
from features import feature_columns, prepare_forecast, read_observations

MIN_ROWS = 200


def load_paired_data(forecasts_path: str, observations_path: str, target: str) -> pd.DataFrame:
    forecasts = prepare_forecast(pd.read_csv(forecasts_path))
    forecasts = forecasts[(forecasts["lead_hours"] >= 0) & (forecasts["lead_hours"] <= MAX_LEAD_HOURS)]
    if f"{target}_forecast" not in forecasts.columns:
        raise SystemExit(f"Forecast file has no '{target}' column.")

    obs = read_observations(observations_path)
    if target not in obs.columns:
        raise SystemExit(f"Observation file has no '{target}' column.")
    obs = obs[["timestamp", target]].dropna().rename(columns={target: f"{target}_actual"})

    merged = pd.merge_asof(
        forecasts.sort_values("valid"), obs.sort_values("timestamp"),
        left_on="valid", right_on="timestamp", direction="nearest", tolerance=pd.Timedelta("30min"),
    ).dropna(subset=[f"{target}_actual", f"{target}_forecast"])
    merged["residual"] = merged[f"{target}_actual"] - merged[f"{target}_forecast"]
    return merged


def new_model():
    return LGBMRegressor(n_estimators=200, max_depth=4, learning_rate=0.05, verbose=-1)


def train_one(args, target: str) -> bool:
    data = load_paired_data(args.forecasts, args.observations, target)
    if data.empty:
        print(f"[{target}] No paired rows: check that forecasts and observations overlap in time.")
        return False
    if len(data) < MIN_ROWS:
        print(f"[{target}] Warning: only {len(data)} paired rows. Too few for a reliable model; keep collecting.")
    if len(data) < 20:
        return False

    data = data.sort_values("valid")
    history_days = (data["valid"].max() - data["valid"].min()).total_seconds() / 86400
    features = feature_columns(data, history_days)
    # Chronological split: the last 20% of the period is the test set, and the SPLIT_GAP_HOURS before it
    # are left out entirely so neighbouring (correlated) hours can't leak between training and test.
    split_time = data["valid"].quantile(0.8)
    train = data[data["valid"] < split_time - pd.Timedelta(hours=SPLIT_GAP_HOURS)]
    test = data[data["valid"] >= split_time]
    if len(train) < 20 or len(test) < 10:
        print(f"[{target}] Not enough history for a {SPLIT_GAP_HOURS} h gap between training and test yet; keep collecting.")
        return False

    model = new_model()
    model.fit(train[features], train["residual"])

    # Compare against the uncorrected forecast on the same held-out rows
    corrected_error = (test["residual"] - model.predict(test[features])).abs().mean()
    baseline_error = test["residual"].abs().mean()
    gain = (1 - corrected_error / baseline_error) * 100 if baseline_error else 0.0
    print(f"[{target}] rows={len(data)} (test {len(test)})  "
          f"uncorrected MAE={baseline_error:.3f}  corrected MAE={corrected_error:.3f}  change={gain:+.1f}%")
    if corrected_error >= baseline_error:
        print(f"[{target}] The correction does NOT beat the raw forecast yet; not saving it.")
        return False

    # Error by forecast lead time on the held-out period (how much the correction helps day 1 vs day 2)
    test = test.assign(abs_raw=test["residual"].abs(), abs_cor=(test["residual"] - model.predict(test[features])).abs(),
                       lead_band=pd.cut(test["lead_hours"], [0, 12, 24, 36, 48], include_lowest=True,
                                        labels=["0-12 h", "12-24 h", "24-36 h", "36-48 h"]).astype(str))
    by_lead = {band: {"raw_mae": round(g["abs_raw"].mean(), 3), "corrected_mae": round(g["abs_cor"].mean(), 3), "rows": len(g)}
               for band, g in test.groupby("lead_band", observed=True)}

    # The scores above come from the held-out test; the saved model is refitted on ALL the data so it
    # learns from the most recent weather too
    final = new_model()
    final.fit(data[features], data["residual"])
    model = final

    os.makedirs(args.model_dir, exist_ok=True)
    joblib.dump({"model": model, "features": features, "target": target}, os.path.join(args.model_dir, f"residual_{target}.joblib"))
    with open(os.path.join(args.model_dir, f"metrics_{target}.json"), "w") as f:
        json.dump({"rows": len(data), "test_rows": len(test), "history_days": round(history_days, 1),
                   "split_gap_hours": SPLIT_GAP_HOURS, "baseline_mae": baseline_error,
                   "corrected_mae": corrected_error, "improvement_pct": gain, "by_lead_hours": by_lead,
                   "features": features, "target_station": GROUND_TRUTH_STATION}, f, indent=2)
    print(f"[{target}] Saved model to {args.model_dir}")
    return True


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--forecasts", default=COMBINED_CSV)
    p.add_argument("--observations", default=OBSERVATIONS_CSV)
    p.add_argument("--target", default="temperature", help=f"one of {', '.join(TARGETS)}")
    p.add_argument("--all", action="store_true", help="train every target")
    p.add_argument("--model-dir", default=MODEL_DIR)
    args = p.parse_args()
    for path in (args.forecasts, args.observations):
        if not os.path.exists(path):
            raise SystemExit(f"Missing {path}. See README step 'Collect data'.")
    targets = TARGETS if args.all else (args.target,)
    saved = [train_one(args, t) for t in targets]
    sys.exit(0 if any(saved) else 1)


if __name__ == "__main__":
    main()
