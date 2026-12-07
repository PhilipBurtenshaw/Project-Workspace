# Irish Sea Tracker

Live map of ships in the Irish Sea, using AIS (the transponder signal ships broadcast).

> **Status (December 2026):** AISStream, the free data feed this uses, closed to new sign-ups and shuts
> down on 31 December 2026, so this tracker stops working then. The planned replacement is a home AIS
> receiver (Raspberry Pi + RTL-SDR on 162 MHz, running AIS-catcher) feeding AISHub, which gives
> contributors free API access to shared AIS data. Meanwhile the Ireland Atlas shows average shipping
> traffic from EMSA / EMODnet instead of live positions.

```
AISStream (websocket)  ──►  server.py  ──►  /api/vessels (JSON)  ──►  index.html (Leaflet map)
 your API key stays here      keeps the latest report per ship          refreshes every 5 s
```

The API key lives only on the server, never in the browser.

## Run it

1. Get a free API key from https://aisstream.io.
2. Open a terminal in this folder (in File Explorer, right-click the folder and choose
   "Open in Terminal"), then run:

```
pip install -r requirements.txt
$env:AISSTREAM_API_KEY = "your_key_here"
python server.py
```

3. Open http://127.0.0.1:8080

The first ships appear within a few seconds, and static details (ship type, destination, name)
fill in over the next minutes. The status box in the corner shows the vessel count and the
time of the last refresh.

(On macOS or Linux use `export AISSTREAM_API_KEY=your_key_here` instead of the `$env:` line.)

## Settings (environment variables)

| Variable | Default | Meaning |
|---|---|---|
| `AISSTREAM_API_KEY` | none (required) | Your AISStream key |
| `HOST` | `127.0.0.1` | Set to `0.0.0.0` to open it to other devices on your network |
| `PORT` | `8080` | Port to serve on |
| `CORS_ORIGIN` | `*` | Which web pages may read `/api/vessels` from another address (the Ireland Atlas does this). Restrict it if you expose the server beyond your own machine. |

In `server.py`: `BBOX` is the area covered (about 51.5–55.5°N, 7.5–2.5°W), and `STALE_SECS` is
how long a silent ship stays on the map (15 minutes).

## How it works

- `server.py` keeps one websocket open to AISStream, reconnecting with growing delays if it
  drops, and merges position reports and ship details into one record per vessel (by MMSI).
- Messages that fail to parse are skipped without dropping the connection. Ships not heard from
  for 15 minutes are removed, both from the API and from memory.
- `index.html` polls `/api/vessels`, colours ships by AIS type (passenger or ferry, cargo,
  tanker, fishing, sailing, other), rotates each arrow to its heading and shows speed,
  heading and destination in a popup. All text from AIS is escaped before display.

## Troubleshooting

- **"Server unreachable" in the map:** the server isn't running or the port differs.
- **Server exits asking for a key:** the `AISSTREAM_API_KEY` variable isn't set in that terminal.
- **Map shows 0 vessels:** wait a minute, then check the terminal for "Connected to AISStream" or
  stream errors. AIS coverage comes from receivers on land, so open-sea gaps are normal.

## Limitations and ideas

- It only holds the latest position, with no history or ship trails yet.
- Ship names and types can be missing until their static message arrives.
- The free AISStream feed has no uptime guarantee.
- Ideas: ship trails, ferry route labels, filter by ship type, remember history in a small
  database, and run it on a Raspberry Pi.

AIS data: AISStream. Map tiles: OpenStreetMap contributors.
