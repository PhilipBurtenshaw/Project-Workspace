# Philip Burtenshaw: projects

Interactive maps, simulators and data tools in JavaScript and Python, mostly about Ireland, the sky and things that move.

**Portfolio and live demos: [philipburtenshaw.github.io/Project-Workspace](https://philipburtenshaw.github.io/Project-Workspace/portfolio/index.html)**

## Featured projects

| Project | What it is | Built with | Try it |
|---|---|---|---|
| [The Great White Fair](great-white-fair/) | Dublin's 1907 exhibition in Ballsbridge, rebuilt in 3D from the official plan and old postcards. Take the tour, walk the grounds, go inside three of the halls, ride the water chute and talk to people. | three.js, JavaScript, Python build scripts | [Live](https://philipburtenshaw.github.io/Project-Workspace/great-white-fair/) |
| [Ireland Atlas](ireland-atlas/) | 190 years of Ireland on one timeline: 5,500 km of railway spreads and shrinks while more than 3,000 ships are lost at sea, each in its own year. Also lighthouses, roads, old Dublin trams, the Luas and live aircraft. | Leaflet, JavaScript, Python build scripts, Cloudflare Worker | [Live](https://philipburtenshaw.github.io/Project-Workspace/ireland-atlas/index.html) |
| [Eclipse Calendar](space/eclipse-calendar.html) | Stand anywhere on Earth and watch the Moon's shadow arrive. Turn the globe under your feet, drag through the eclipse, and see your own sky go dark. Every eclipse from 2026 to 2035, calculated from the real positions of the Sun and Moon. | JavaScript, Canvas, Astronomy Engine, d3-geo, iCalendar | [Live](https://philipburtenshaw.github.io/Project-Workspace/space/eclipse-calendar.html) |
| [Irish ATC Simulator](aviation/) | Play radar controller over Irish airspace: spot aircraft converging, keep them apart and score points over a two-hour shift, with realistic descents and landings. | JavaScript, Canvas | [Live](https://philipburtenshaw.github.io/Project-Workspace/aviation/irish_atc_simulator.html) |

Also live: [Weather Predict](weather-predict/) ([demo](https://philipburtenshaw.github.io/Project-Workspace/weather-predict/index.html)) compares Met Éireann's forecast for Saggart with a LightGBM-corrected one. A GitHub Actions job collects data, retrains and refreshes the page every three hours, and corrections only appear once they beat the raw forecast.

## How the Ireland Atlas is built

- **One year for everything.** Every railway line, station and wreck carries its own dates, and one slider drives them all. The timeline is a chart too: railway above the waterline, ships lost below it.
- **Saved data, not fragile live lookups.** Railways, wrecks, Luas stops and roads are fetched by Python scripts (`build_railway_data.py`, `build_history_data.py`, `build_luas_data.py`, `build_roads_data.py`) and saved as small data files, so the map loads fast and doesn't depend on busy public servers.
- **Careful matching.** Opening years come from Wikidata only when the station names share a word and lie close together, so a rebuilt station (Belfast Grand Central, 2024) never inherits the year of the one it replaced (1839).
- **A locked-down relay for live flights.** Free ADS-B feeds refuse requests from web pages, so a tiny Cloudflare Worker ([`cloudflare-worker/aircraft-relay.js`](cloudflare-worker/aircraft-relay.js)) fetches aircraft for the Irish area only, answers only this site, and caches for 10 seconds.
- **Shareable views.** The address bar holds the layers, year and map view, so any view can be sent as a link.

## Also in this repo

[Space Desk](space/index.html) ([demo](https://philipburtenshaw.github.io/Project-Workspace/space/index.html)), which shows upcoming asteroid flybys from NASA/JPL and refreshes twice a day, an interactive periodic table ([Atomarium](space/atomarium.html)), browser games ([games/](games/)), a flight data board and pilot calculators ([aviation/](aviation/)), Formula 1 tools ([f1/](f1/)), local history of Saggart ([saggart-heritage/](saggart-heritage/)), Raspberry Pi projects ([raspberry-pi/](raspberry-pi/)) and more. Each folder has its own files, and most run straight from the browser with no build step.

## Running locally

Most pages are plain HTML: open them in a browser, or serve the folder so data files load cleanly:

```
python -m http.server 8000
```

Then open http://localhost:8000/portfolio/index.html. Python tools list their requirements in each folder.

## Data and credits

OpenStreetMap contributors (ODbL), Wikipedia (CC BY-SA), Wikidata (CC0), OpenHistoricalMap (CC0), National Monuments Service wreck records (CC BY 4.0), IAEA Live Chart of Nuclides, NASA eclipse predictions by Fred Espenak (GSFC), NASA/JPL CNEOS close-approach and Sentry data, aircraft data from adsb.fi, adsb.lol and airplanes.live (non-commercial use), Met Éireann. Each project page credits its own sources.
