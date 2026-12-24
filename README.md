# Philip Burtenshaw: projects

Interactive maps, simulators and data tools in JavaScript and Python, mostly about Ireland, the sky and things that move.

**Portfolio and live demos: [philipburtenshaw.github.io/Project-Workspace](https://philipburtenshaw.github.io/Project-Workspace/portfolio/index.html)**

## Featured projects

| Project | What it is | Built with | Try it |
|---|---|---|---|
| [Ireland Atlas](ireland-atlas/) | One map of Ireland from six open data sources: live aircraft, 190 years of railway stations, shipwrecks, lighthouses, roads, the Luas and data centres. Themes, a playable railway timeline and shareable views. | Leaflet, JavaScript, Python build scripts, Cloudflare Worker | [Live](https://philipburtenshaw.github.io/Project-Workspace/ireland-atlas/index.html#layers=darksky,aircraft&view=53.450,-7.900,7) |
| [Eclipse Calendar](space/eclipse-calendar.html) | How much of every eclipse from 2026 to 2035 you'd see from your town, and when, calculated from the real positions of the Sun and Moon, with maps and add-to-calendar. | JavaScript, Astronomy Engine, SVG, iCalendar | [Live](https://philipburtenshaw.github.io/Project-Workspace/space/eclipse-calendar.html) |
| [Atomarium](space/atomarium.html) | Interactive periodic table with animated electron shells, property heat maps, IAEA isotope data and a link for every element. | JavaScript, Canvas, Python | [Live](https://philipburtenshaw.github.io/Project-Workspace/space/atomarium.html) |
| [Irish ATC Simulator](aviation/) | Play radar controller over Irish airspace: spot aircraft converging, keep them apart and score points over a two-hour shift, with realistic descents and landings. | JavaScript, Canvas | [Live](https://philipburtenshaw.github.io/Project-Workspace/aviation/irish_atc_simulator.html) |

Also live: [Weather Predict](weather-predict/) ([demo](https://philipburtenshaw.github.io/Project-Workspace/weather-predict/index.html)) compares Met Éireann's forecast for Saggart with a LightGBM-corrected one. A GitHub Actions job collects data, retrains and refreshes the page every three hours, and corrections only appear once they beat the raw forecast.

## How the Ireland Atlas is built

- **Saved data, not fragile live lookups.** Railway stations, Luas stops and roads are fetched once by Python scripts (`build_railway_data.py`, `build_luas_data.py`, `build_roads_data.py`) and saved as small data files, so the map loads fast and doesn't depend on busy public servers.
- **Careful matching.** Opening years come from Wikidata only when the station names share a word and lie close together, so a rebuilt station (Belfast Grand Central, 2024) never inherits the year of the one it replaced (1839).
- **A locked-down relay for live flights.** Free ADS-B feeds refuse requests from web pages, so a tiny Cloudflare Worker ([`cloudflare-worker/aircraft-relay.js`](cloudflare-worker/aircraft-relay.js)) fetches aircraft for the Irish area only, answers only this site, and caches for 10 seconds.
- **Shareable views.** The address bar holds the layers, year and map view, so any view can be sent as a link.

## Also in this repo

Browser games ([games/](games/)), a flight data board and pilot calculators ([aviation/](aviation/)), Formula 1 tools ([f1/](f1/)), local history of Saggart ([saggart-heritage/](saggart-heritage/)), Raspberry Pi projects ([raspberry-pi/](raspberry-pi/)) and more. Each folder has its own files, and most run straight from the browser with no build step.

## Running locally

Most pages are plain HTML: open them in a browser, or serve the folder so data files load cleanly:

```
python -m http.server 8000
```

Then open http://localhost:8000/portfolio/index.html. Python tools list their requirements in each folder.

## Data and credits

OpenStreetMap contributors (ODbL), Wikipedia (CC BY-SA), Wikidata (CC0), INFOMAR / Geological Survey Ireland, IAEA Live Chart of Nuclides, NASA eclipse predictions by Fred Espenak (GSFC), aircraft data from adsb.fi, adsb.lol and airplanes.live (non-commercial use), Met Éireann. Each project page credits its own sources.
