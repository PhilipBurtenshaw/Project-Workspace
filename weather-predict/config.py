"""
Shared configuration for the Saggart local weather model project.
"""

import os

# Saggart, Co. Dublin, Ireland — approximate coordinates
LATITUDE = 53.2800
LONGITUDE = -6.4430

# Met Éireann point-forecast API (2024 upgrade endpoint)
# Tried over https first, then plain http if the https endpoint isn't answering (see fetch_forecast.py)
MET_EIREANN_FORECAST_URL = "https://openaccess.pf.api.met.ie/metno-wdb2ts/locationforecast"
MET_EIREANN_FORECAST_URL_HTTP = "http://openaccess.pf.api.met.ie/metno-wdb2ts/locationforecast"

# Met Éireann hourly observations (JSON). Station names include "casement" and "dublin" (Dublin Airport).
MET_EIREANN_OBS_BASE = "https://prodapi.metweb.ie/observations"
# Every station listed here is saved to its own file, in data/observations/.
OBS_STATIONS = {"casement": "casement.csv", "dublin": "dublin_airport.csv"}
# Observation wind speed is reported in km/h; the forecast uses m/s. Convert to m/s.
# (If you find the units differ, change this one number.)
OBS_WIND_TO_MS = 1 / 3.6
# Time zone of the observation feed's "reportTime". Winter can't tell UTC from Irish time (they're the
# same), so this stays "UTC" until check_obs_timezone.py has summer data (from late March) to decide.
# If it reports that "Europe/Dublin" fits better, change it here.
OBS_TIMEZONE = "UTC"

# Met Éireann Open Data Portal (radar + NWP/HARMONIE-AROME)
MET_EIREANN_OPENDATA_BASE = "https://opendata.met.ie"

# Nearest official synoptic station used as ground truth for training.
# Casement Aerodrome is about 3 km from Saggart, so it marks the forecast. Dublin Airport is 21 km away and lower down, but this
# project has readings from it since 29 November 2026, so the model still learns from it for any hour Casement doesn't cover yet.
GROUND_TRUTH_STATION = "Casement Aerodrome"
FALLBACK_STATION = "Dublin Airport"

# Variables that have both a forecast and an observation, so a correction can be learned.
# (Rainfall is excluded: the forecast gives it per interval, the station per hour, and it
# needs a different model.)
TARGETS = ("temperature", "windSpeed", "humidity", "pressure")

# Only learn from forecasts issued at most this many hours before the time they predict.
MAX_LEAD_HOURS = 48

# Training: leave this many hours between the training and test periods (hourly errors are correlated,
# so a test hour right after a training hour would flatter the score), and wait for this much history.
SPLIT_GAP_HOURS = 48
MIN_TRAIN_DAYS = 14

# Local storage paths
# Anchored to this file so cron/Task Scheduler runs (arbitrary cwd) write to the same place.
_BASE = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(_BASE, "data")
RAW_FORECAST_DIR = os.path.join(DATA_DIR, "raw_forecasts")
OBSERVATIONS_DIR = os.path.join(DATA_DIR, "observations")
OBSERVATIONS_CSV = os.path.join(OBSERVATIONS_DIR, OBS_STATIONS["dublin"])
CASEMENT_CSV = os.path.join(OBSERVATIONS_DIR, OBS_STATIONS["casement"])
COMBINED_CSV = os.path.join(DATA_DIR, "combined_forecasts.csv")
CORRECTED_DIR = os.path.join(DATA_DIR, "corrected")
MODEL_DIR = os.path.join(_BASE, "models")
SITE_DATA = os.path.join(_BASE, "site", "latest.json")
