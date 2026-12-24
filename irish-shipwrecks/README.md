# Irish Shipwreck Explorer

A standalone mobile-friendly HTML/CSS/JavaScript interactive shipwreck map using **real Irish public-sector data**, not synthetic dots.

## Run

Open `index.html` in a modern browser with internet access. For best results, run a local web server in this directory (e.g. `python -m http.server 8000`) and visit `http://localhost:8000`.

The map loads Leaflet, PapaParse and OpenStreetMap tiles over the internet, so it is not an offline map. The wreck records themselves are saved in this repo.

## Data

National Monuments Service recorded wrecks with a known position, from Ireland's marine planning open data (CC BY 4.0), saved in `../ireland-atlas/data/wrecks.js` by `../ireland-atlas/build_history_data.py`.

Optional import: National Monuments Service Wreck Inventory CSV:
https://data.gov.ie/dataset/national-monuments-service-wreck-inventory-of-ireland

NMS has over 18,000 entries but only a minority have known coordinates. Import works best with explicit WGS84 latitude/longitude columns. Irish Grid Easting/Northing coordinates are **not** converted automatically; records without usable lat/lon are not mapped. Import **replaces** the saved records rather than merging the two. It does not show unlocated records in a separate searchable table yet.

The year slider only filters by a year when the date is interpretable. Undated records are included via a separate checkbox, and hidden during animation. It represents cumulative *mapped records with known dates*, not every wreck that occurred in Ireland.

Source © National Monuments Service, CC BY 4.0. Map tiles © OpenStreetMap contributors.

## Notes

This is a prototype, not a navigation, diving, or archaeological survey tool. A point is not a wreck footprint and may be approximate. Record identities and loss dates may be incomplete. Large imported datasets may render slowly on older phones; clustering and data preprocessing are possible future improvements.
