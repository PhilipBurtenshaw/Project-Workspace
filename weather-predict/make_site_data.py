"""
Build site/latest.json for the Weather Predict demo page (index.html).

It holds:
  - the next 48 hours of Met Éireann's forecast for Saggart, plus the corrected values where a
    trained model exists (models/residual_<target>.joblib);
  - the last 7 days of forecast error: what the forecast said vs what Casement Aerodrome recorded
    (and a corrected forecast from a model that never saw those 7 days, so the score is fair);
  - status: how much history has been collected and the model's test scores.

    python combine_data.py
    python make_site_data.py
"""

import glob
import json
import os
import sys

import joblib
import numpy as np
import pandas as pd

from config import (COMBINED_CSV, FALLBACK_STATION, GROUND_TRUTH_STATION, MIN_TRAIN_DAYS, MODEL_DIR,
                    OBSERVATIONS_CSV, SITE_DATA, TARGETS)
from features import feature_columns, prepare_forecast, read_observations
from train_residual_model import MIN_ROWS, SPLIT_GAP_HOURS, load_paired_data, new_model


def load_models():
    models = {}
    for path in glob.glob(os.path.join(MODEL_DIR, "residual_*.joblib")):
        b = joblib.load(path)
        metrics_path = os.path.join(MODEL_DIR, f"metrics_{b['target']}.json")
        b["metrics"] = json.load(open(metrics_path)) if os.path.exists(metrics_path) else {}
        models[b["target"]] = b
    return models


def correct(df, target, models):
    """Raw forecast plus learned residual, or None where no model exists."""
    if target not in models or f"{target}_forecast" not in df.columns or df.empty:
        return None
    b = models[target]
    return df[f"{target}_forecast"].to_numpy() + b["model"].predict(df.reindex(columns=b["features"]))


def unseen_model(target, week_start):
    """A model trained only on data from before the scored week (minus a gap), or None if there is too little.

    The live model is refitted on everything, including the last 7 days, so scoring it on those days
    would be marking its own homework.
    """
    data = load_paired_data(COMBINED_CSV, OBSERVATIONS_CSV, target)
    if data.empty:
        return None
    past = data[data["valid"] < week_start - pd.Timedelta(hours=SPLIT_GAP_HOURS)]
    if len(past) < MIN_ROWS:
        return None
    history_days = (past["valid"].max() - past["valid"].min()).total_seconds() / 86400
    features = feature_columns(past, history_days)
    model = new_model()
    model.fit(past[features], past["residual"])
    return {"model": model, "features": features}


def usual_gap(target, before=None):
    """How far the forecast usually misses, and which way: the average of (recorded - forecast) so far.

    Adding this back is the simplest correction there is, so it's the yardstick the model has to beat.
    With `before`, only hours up to 48 before that time count, so a score on later days is fair.
    """
    data = load_paired_data(COMBINED_CSV, OBSERVATIONS_CSV, target)
    if before is not None and not data.empty:
        data = data[data["valid"] < before - pd.Timedelta(hours=SPLIT_GAP_HOURS)]
    return float(data["residual"].mean()) if len(data) >= MIN_ROWS else None


def r(x, nd=1):
    return None if x is None or (isinstance(x, float) and np.isnan(x)) else round(float(x), nd)


def main() -> int:
    if not os.path.exists(COMBINED_CSV):
        print("No combined forecasts yet: run collect.py and combine_data.py first.", file=sys.stderr)
        return 1
    fc = prepare_forecast(pd.read_csv(COMBINED_CSV))
    models = load_models()
    now = pd.Timestamp.now(tz="UTC")

    # 1. Next 48 hours from the newest forecast
    latest = fc[fc["issued"] == fc["issued"].max()]
    nxt = latest[(latest["valid"] >= now - pd.Timedelta(hours=1)) & (latest["valid"] <= now + pd.Timedelta(hours=48))].sort_values("valid")
    cor = {t: correct(nxt, t, models) for t in TARGETS}
    gap = usual_gap("temperature") if os.path.exists(OBSERVATIONS_CSV) else None
    forecast = []
    for i, (_, row) in enumerate(nxt.iterrows()):
        item = {"time": row["valid"].strftime("%Y-%m-%dT%H:%M:%SZ")}
        for t in TARGETS:
            item[t] = r(row.get(f"{t}_forecast"))
            if cor[t] is not None:
                item[f"{t}_corrected"] = r(cor[t][i])
        if gap is not None and item.get("temperature") is not None:
            item["temperature_usual"] = r(row["temperature_forecast"] + gap)
        item["cloud"] = r(row.get("cloudiness_forecast", np.nan), 0)
        item["windSpeed_kmh"] = r(row.get("windSpeed_forecast", np.nan) * 3.6, 0)
        forecast.append(item)

    # 2. Last 7 days: forecast (issued 6-30 h ahead, the shortest such lead) vs the station beside Saggart
    error, summary, obs_days, judge = [], {}, 0.0, GROUND_TRUTH_STATION
    if os.path.exists(OBSERVATIONS_CSV):
        obs = read_observations()
        obs_days = (obs["timestamp"].max() - obs["timestamp"].min()).total_seconds() / 86400 if len(obs) else 0
        week = obs[obs["timestamp"] >= now - pd.Timedelta(days=7)].dropna(subset=["temperature"]).sort_values("timestamp")
        # Never mix the two stations in one score: the airport only stands in if Casement has almost nothing
        near = week[week["station"] == GROUND_TRUTH_STATION]
        judge, week = (GROUND_TRUTH_STATION, near) if len(near) >= 12 else (FALLBACK_STATION, week[week["station"] == FALLBACK_STATION])
        pool = fc[(fc["lead_hours"] >= 6) & (fc["lead_hours"] <= 30)].sort_values(["valid", "lead_hours"])
        pool = pool.drop_duplicates(subset=["valid"], keep="first").sort_values("valid")
        m = pd.merge_asof(week, pool, left_on="timestamp", right_on="valid", direction="nearest",
                          tolerance=pd.Timedelta("30min")).dropna(subset=["temperature_forecast"])
        fair = unseen_model("temperature", now - pd.Timedelta(days=7)) if "temperature" in models else None
        tcor = correct(m, "temperature", {"temperature": fair}) if fair else None
        fair_gap = usual_gap("temperature", now - pd.Timedelta(days=7))
        for i, (_, row) in enumerate(m.iterrows()):
            e = {"time": row["timestamp"].strftime("%Y-%m-%dT%H:%M:%SZ"), "actual": r(row["temperature"]),
                 "forecast": r(row["temperature_forecast"]), "cloud": r(row.get("cloudiness_forecast", np.nan), 0)}
            if isinstance(row.get("weather"), str):
                e["sky"] = row["weather"]                       # what the station said the sky was doing
            if fair_gap is not None:
                e["usual"] = r(row["temperature_forecast"] + fair_gap)
            if tcor is not None:
                e["corrected"] = r(tcor[i])
            error.append(e)
        if len(m):
            summary["raw_mae"] = r((m["temperature"] - m["temperature_forecast"]).abs().mean(), 2)
            if tcor is not None:
                summary["corrected_on_unseen"] = True
                summary["corrected_mae"] = r(np.abs(m["temperature"].to_numpy() - tcor).mean(), 2)
            if fair_gap is not None:
                summary["usual_mae"] = r((m["temperature"] - m["temperature_forecast"] - fair_gap).abs().mean(), 2)
            summary["hours"] = int(len(m))

    out = {
        "generated": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "location": "Saggart, Co. Dublin",
        "station": {"name": judge, "km": 3 if judge == GROUND_TRUTH_STATION else 21},
        "forecast_issued": fc["issued"].max().strftime("%Y-%m-%dT%H:%M:%SZ") if len(fc) else None,
        "usual_gap": r(gap, 1),
        "forecast": forecast,
        "error_last_7_days": error,
        "error_summary": summary,
        "status": {
            "history_days": round(obs_days, 1),
            "min_train_days": MIN_TRAIN_DAYS,
            "models": {t: {k: b["metrics"].get(k) for k in ("baseline_mae", "corrected_mae", "improvement_pct", "rows", "history_days", "by_lead_hours")}
                       for t, b in models.items()},
        },
        "credits": "Forecast and observations: Met Éireann (CC BY 4.0). Corrections are experimental.",
    }
    os.makedirs(os.path.dirname(SITE_DATA), exist_ok=True)
    with open(SITE_DATA, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Wrote {SITE_DATA}: {len(forecast)} forecast hours, {len(error)} error hours, "
          f"{len(models)} model(s), {obs_days:.1f} days of observations")
    return 0


if __name__ == "__main__":
    sys.exit(main())
