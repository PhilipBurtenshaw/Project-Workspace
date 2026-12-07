# Irish Shipwreck Explorer

A standalone mobile-friendly HTML/CSS/JavaScript interactive shipwreck map using **real Irish public-sector data**, not synthetic dots.

## Run

Open `index.html` in a modern browser with internet access. For best results, run a local web server in this directory (e.g. `python -m http.server 8000`) and visit `http://localhost:8000`.

The map loads Leaflet, PapaParse, CARTO map tiles and an official ArcGIS REST shipwreck layer over the internet. Internet access is therefore required; this is not an offline map. If a network blocks the ArcGIS service, an error is shown and you can import a CSV.

## Data

Default source: Geological Survey Ireland / Marine Institute INFOMAR mapped shipwreck FeatureServer:
https://gsi.geodata.gov.ie/server/rest/services/Marine/IE_GSI_MI_Shipwrecks_IE_Waters_WGS84_LAT/FeatureServer/0

Optional import: National Monuments Service Wreck Inventory CSV:
https://data.gov.ie/dataset/national-monuments-service-wreck-inventory-of-ireland

NMS has over 18,000 entries but only a minority have known coordinates. Import works best with explicit WGS84 latitude/longitude columns. Irish Grid Easting/Northing coordinates are **not** converted automatically; records without usable lat/lon are not mapped. Import **replaces** the active INFOMAR set, rather than merging potentially overlapping datasets. It does not show unlocated records in a separate searchable table yet.

The year slider only filters by a year when the date is interpretable. Undated records are included via a separate checkbox, and hidden during animation. It represents cumulative *mapped records with known dates*, not every wreck that occurred in Ireland.

Sources © Geological Survey Ireland, Marine Institute, National Monuments Service as applicable. CC BY 4.0. Map tiles © OpenStreetMap contributors, © CARTO.

## Notes

This is a prototype, not a navigation, diving, or archaeological survey tool. A point is not a wreck footprint and may be approximate. Record identities and loss dates may be incomplete. Large imported datasets may render slowly on older phones; clustering and data preprocessing are possible future improvements.
