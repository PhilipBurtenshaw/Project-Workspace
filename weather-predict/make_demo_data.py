"""
Generate SYNTHETIC forecast + observation data so you can test the whole pipeline
(train -> predict) without waiting weeks for real data.

    python make_demo_data.py                 # writes demo/combined_forecasts.csv + demo/observations.csv
    python train_residual_model.py --all --forecasts demo/combined_forecasts.csv \\
        --observations demo/observations.csv --model-dir demo/models
    python predict_corrected.py --model-dir demo/models

The fake "forecast" has a deliberate, learnable error (a warm bias that depends on the hour
of day and wind direction), so the model should clearly beat the raw forecast here.
Real data will show smaller, noisier gains. Never mix demo files with your real data.
"""

import argparse
import os

import numpy as np
import pandas as pd


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--out", default="demo")
    p.add_argument("--days", type=int, default=40)
    p.add_argument("--seed", type=int, default=1)
    args = p.parse_args()
    rng = np.random.default_rng(args.seed)
    os.makedirs(args.out, exist_ok=True)

    hours = pd.date_range("2026-01-01", periods=args.days * 24, freq="h", tz="UTC")
    day = hours.dayofyear.to_numpy()
    hod = hours.hour.to_numpy()
    wind_dir = (180 + 120 * np.sin(np.arange(len(hours)) / 30) + rng.normal(0, 20, len(hours))) % 360
    truth = pd.DataFrame({
        "timestamp": hours,
        "temperature": 7 + 3 * np.sin(2 * np.pi * (day - 80) / 365) + 3.5 * np.sin(2 * np.pi * (hod - 9) / 24) + rng.normal(0, 0.8, len(hours)),
        "windSpeed": np.clip(6 + 2.5 * np.sin(np.arange(len(hours)) / 17) + rng.normal(0, 1, len(hours)), 0, None),
        "humidity": np.clip(82 + 8 * np.sin(2 * np.pi * (hod - 3) / 24) + rng.normal(0, 4, len(hours)), 30, 100),
        "pressure": 1012 + 8 * np.sin(np.arange(len(hours)) / 70) + rng.normal(0, 1, len(hours)),
        "windDirection": wind_dir,
    })
    truth.round(2).assign(windGust="", rainfall="").to_csv(os.path.join(args.out, "observations.csv"), index=False,
                                                           date_format="%Y-%m-%dT%H:%M:%SZ")

    rows = []
    for issue in pd.date_range(hours[0], hours[-1] - pd.Timedelta(hours=48), freq="6h", tz="UTC"):
        for lead in range(0, 49, 3):
            valid = issue + pd.Timedelta(hours=lead)
            t = truth.loc[truth["timestamp"] == valid].iloc[0]
            bias = 0.9 + 0.8 * np.cos(2 * np.pi * (valid.hour - 14) / 24) + (0.5 if 150 < t["windDirection"] < 250 else -0.3)
            rows.append({
                "issued": issue.strftime("%Y-%m-%dT%H:%M:%SZ"), "from": valid.strftime("%Y-%m-%dT%H:%M:%SZ"),
                "to": valid.strftime("%Y-%m-%dT%H:%M:%SZ"),
                "temperature_value": round(t["temperature"] + bias + rng.normal(0, 0.4 + 0.02 * lead), 1),
                "windSpeed_mps": round(max(t["windSpeed"] * 0.8 + rng.normal(0, 0.7), 0), 1),
                "windDirection_deg": round(t["windDirection"] + rng.normal(0, 10), 1),
                "humidity_value": round(float(np.clip(t["humidity"] - 4 + rng.normal(0, 3), 20, 100)), 1),
                "pressure_value": round(t["pressure"] + 0.5 + rng.normal(0, 0.6), 1),
                "cloudiness_percent": round(float(rng.uniform(0, 100)), 1),
            })
    pd.DataFrame(rows).to_csv(os.path.join(args.out, "combined_forecasts.csv"), index=False)
    print(f"Wrote {len(rows)} forecast rows and {len(truth)} observation rows to {args.out}/ (synthetic data)")


if __name__ == "__main__":
    main()
