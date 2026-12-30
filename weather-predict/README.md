# Saggart Local Weather Model

Learns how Met Éireann's forecast is wrong for Saggart, Co. Dublin, and corrects it.

Met Éireann's HARMONIE-AROME forecast is for a grid cell. Saggart sits at the foot of the
Dublin hills, so real conditions drift from that cell's average. Instead of building a weather
model, this project records the official forecast and what Casement Aerodrome, 3 km away, measured,
learns the **systematic error** (actual minus forecast) with a small LightGBM model, and adds
that correction to future forecasts.

```
Met Éireann forecast API ──► collect.py ──► data/raw_forecasts/*.csv ─┐
Met Éireann observations ──► collect.py ──► data/observations/*.csv ──┤
                                                                      ▼
                                   combine_data.py ► train_residual_model.py ► models/
                                                                                │
        latest forecast ──────────────────────────────► predict_corrected.py ◄──┘
                                                         (forecast + learned correction)
```

Variables corrected: temperature, wind speed, humidity, pressure. Rainfall is not corrected
(the forecast gives it per interval, the station per hour, so it needs a different model).

## Live page

**[Live demo](https://philipburtenshaw.com/weather-predict/index.html)**: opens with a game, "Can you beat the forecast?": three hours from this week, the sky over Saggart's real hills, and your guess against Met Éireann's. Then the next 48 hours, and how far off the forecast has been.

The GitHub Actions workflow `.github/workflows/weather.yml` is set to run every three hours (GitHub skips some slots when busy, so expect a few updates a day): `collect.py` →
`combine_data.py` (then deletes the raw snapshots) → `train_residual_model.py --all` →
`make_site_data.py`, and commits `data/` and `site/latest.json`. Models are retrained each run and
never committed. Run it by hand from the Actions tab ("Weather forecast" → Run workflow). Local
hourly collection is no longer needed; if you keep it, pull before you push.

**After late March 2027** (once there are summer observations), run `python check_obs_timezone.py`
and set `OBS_TIMEZONE` in `config.py` if it recommends it.

## Files

| File | Purpose |
|---|---|
| `index.html` | The live page and its opening game; reads `site/latest.json` |
| `sky.js` | The live sky: real Sun position, Saggart's real skyline (from `../space/data/skyline.js`), cloud and rain from the readings |
| `make_site_data.py` | Writes `site/latest.json` for the page |
| `check_obs_timezone.py` | Checks whether summer observations are in UTC or Irish time |
| `config.py` | Coordinates, API URLs, paths, wind unit conversion, which variables to learn |
| `fetch_forecast.py` | Downloads one forecast snapshot (CSV in `data/raw_forecasts/`) |
| `fetch_observations.py` | Downloads hourly observations from Casement Aerodrome and Dublin Airport, one CSV each (no duplicates) |
| `collect.py` | Runs both fetches: the one you schedule hourly |
| `combine_data.py` | Merges all snapshots into `data/combined_forecasts.csv` |
| `features.py` | Shared feature maths, so training and prediction can't drift apart |
| `train_residual_model.py` | Trains and evaluates the correction, saves it only if it beats the raw forecast |
| `predict_corrected.py` | Fetches the latest forecast and prints/saves the corrected version |
| `make_demo_data.py` | Synthetic data to test the whole pipeline immediately |
| `fetch_radar.py` | Unfinished template for radar nowcasting (not needed for the pipeline) |

## Setup

Open a terminal in this folder (in File Explorer, right-click the folder and choose
"Open in Terminal"), then run:

```
pip install -r requirements.txt
```

## Try it first with demo data (2 minutes)

```
python make_demo_data.py
python train_residual_model.py --all --forecasts demo/combined_forecasts.csv --observations demo/observations.csv --model-dir demo/models
python predict_corrected.py --model-dir demo/models
```

The demo data is synthetic with a deliberate, learnable error, so the model shows large gains.
Real data will show smaller, noisier ones. Delete the `demo` folder afterwards.

## Real use

### 1. Collect data (hourly, for several weeks)

Run once to check it works:

```
python collect.py
```

You should see a forecast saved and an observation count. Then schedule it hourly. On Windows,
find your Python path with `where.exe python`, then run this, replacing `<PYTHON>` with that
path and `<FOLDER>` with the full path to this folder:

```
schtasks /Create /SC HOURLY /TN "SaggartWeatherCollect" /TR "\"<PYTHON>\" \"<FOLDER>\collect.py\"" /F
```

The PC must be on for runs to happen; gaps are fine, they just mean less data. To remove the
task later: `schtasks /Delete /TN "SaggartWeatherCollect" /F`. On Linux or a Raspberry Pi use
cron: `0 * * * * /usr/bin/python3 /path/to/collect.py`.

The observation feed only serves "today" and "yesterday", so the schedule must run at least
once a day or observations are lost for good.

### 2. Wait

You need **at least 3 to 4 weeks** before the model means anything, ideally spanning different
weather. With fewer than 200 paired rows the trainer warns you, and it refuses to save a model
that doesn't beat the uncorrected forecast.

### 3. Train

```
python combine_data.py
python train_residual_model.py --all
```

Output shows, per variable, the error of the raw forecast vs the corrected one on held-out
(later) data:

```
[temperature] rows=2584 (test 517)  uncorrected MAE=1.179  corrected MAE=0.565  change=+52.1%
```

That sample line comes from the demo data. If the change is negative, no model is saved: keep
collecting. Re-train weekly as data grows.

### 4. Use it

```
python predict_corrected.py              # next 24 hours
python predict_corrected.py --hours 48
```

Prints a table of raw vs corrected values and saves it to `data/corrected/`. Variables with no
trained model are shown uncorrected.

## How it learns

- **Target:** residual = recorded minus forecast for the same hour. Casement Aerodrome where it covers the hour, otherwise Dublin Airport.
- **Yardstick:** the forecast plus its average miss so far (`usual_gap` in `make_site_data.py`). Tested day by day from 17 to 30 December 2026, mostly against Dublin Airport, the average miss was 1.07 °C for the forecast, 0.97 °C for the model and 0.79 °C for this simple fix. The page shows the simple fix until the model beats the plain forecast.
- **Lead time:** each forecast row knows when its model run started (`issued`), so the model
  learns that a 40-hour-ahead forecast errs differently from a 3-hour-ahead one. Only forecasts
  up to 48 hours ahead are used (`MAX_LEAD_HOURS` in `config.py`).
- **Features:** hour, month, day of year, lead time, wind direction (as sin/cos), and the
  forecast values themselves.
- **Evaluation:** chronological 80/20 split (earlier data trains, later data tests), compared
  against the raw forecast on the same rows.

## Known limits

- **Two stations.** Casement Aerodrome is 3 km from Saggart and marks the forecast, but this project only started saving its
  readings on 29 December 2026. Dublin Airport, 21 km away and lower down, covers the hours before that, so some of the learned gap
  is the distance between the two places. Met Éireann also publishes Casement's hourly history as a monthly file
  (data.gov.ie, "Casement Hourly Data"), which could replace the airport for December. A home weather station in Saggart would be
  better still: save it in `data/observations/` in the same format.
- **Units assumed:** observation wind speed is treated as km/h and converted to m/s
  (`OBS_WIND_TO_MS` in `config.py`), and report times as UTC. Compare a few readings with
  met.ie once and change the constant if they differ.
- **Rainfall is not modelled** and the radar script is an unfinished template.
- **Experimental.** Treat corrected numbers as a learning exercise, not a forecast to act on.

## Attribution

Forecast and observation data are from Met Éireann under a Creative Commons Attribution 4.0
licence. If you publish results anywhere public, credit Met Éireann and display their weather
warnings: https://www.met.ie/about-us/specialised-services/open-data
