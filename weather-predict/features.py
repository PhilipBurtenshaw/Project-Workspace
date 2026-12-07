"""
Feature preparation shared by training and prediction, so both always build
exactly the same columns.
"""

import numpy as np
import pandas as pd

# Raw column names written by fetch_forecast.py -> plain variable names
RENAME = {
    "temperature_value": "temperature", "windSpeed_mps": "windSpeed",
    "windDirection_deg": "windDirection", "humidity_value": "humidity",
    "pressure_value": "pressure", "cloudiness_percent": "cloudiness",
}
VARIABLES = tuple(RENAME.values())


def prepare_forecast(df: pd.DataFrame) -> pd.DataFrame:
    """
    Turn raw forecast rows into model-ready rows:
      - keeps point-in-time rows only (rainfall rows are intervals and have no temperature)
      - renames variables to <name>_forecast
      - adds lead time (hours between issue time and valid time) and calendar features
      - encodes wind direction as sin/cos (350 degrees is close to 10 degrees)
    """
    df = df.rename(columns=RENAME).copy()
    present = [v for v in VARIABLES if v in df.columns]
    if "temperature" not in present:
        raise ValueError("No temperature column: is this a forecast file from fetch_forecast.py?")
    df = df[df["temperature"].notna()]

    df["valid"] = pd.to_datetime(df["from"], utc=True)
    df["issued"] = pd.to_datetime(df["issued"], utc=True)
    df["lead_hours"] = (df["valid"] - df["issued"]).dt.total_seconds() / 3600

    df = df.rename(columns={v: f"{v}_forecast" for v in present})
    df["hour"] = df["valid"].dt.hour
    df["month"] = df["valid"].dt.month
    df["day_of_year"] = df["valid"].dt.dayofyear
    if "windDirection_forecast" in df.columns:
        rad = np.deg2rad(df["windDirection_forecast"].astype(float))
        df["wind_dir_sin"], df["wind_dir_cos"] = np.sin(rad), np.cos(rad)
    for col in df.columns:
        if col.endswith("_forecast"):
            df[col] = pd.to_numeric(df[col], errors="coerce")
    return df


def feature_columns(df: pd.DataFrame) -> list[str]:
    base = ["hour", "month", "day_of_year", "lead_hours", "wind_dir_sin", "wind_dir_cos"]
    return [c for c in base if c in df.columns] + sorted(c for c in df.columns if c.endswith("_forecast"))
