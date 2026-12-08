# Raspberry Pi ATC Tracker — Setup Guide

## What You're Building
A live ADS-B flight tracker using a cheap USB RTL-SDR dongle to receive
real aircraft transponder signals, feeding into the Irish ATC simulator.

---

## Hardware Required
| Part | Cost | Where |
|------|------|-------|
| Raspberry Pi 4 (2GB+) | ~€55 | Pi Hut / Amazon |
| RTL-SDR USB dongle (RTL2832U) | ~€25 | Amazon / RTL-SDR.com |
| 1090 MHz antenna (whip/coax) | ~€10–30 | RTL-SDR.com |
| SMA extension cable (optional) | ~€8 | Amazon |

> **Cheapest working combo**: RTL-SDR Blog V3 bundle (~€35) includes dongle + antenna.

---

## Software Stack

```
Aircraft (1090 MHz ADS-B) → RTL-SDR dongle → dump1090 → JSON feed
                                                              ↓
                                              irish_atc_simulator.html (browser)
                                              adsb_live.py (data bridge)
```

---

## Step 1 — Install Raspberry Pi OS

Use **Raspberry Pi OS Lite (64-bit)** for headless, or Desktop if you want
to run the browser directly on the Pi screen.

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install RTL-SDR drivers
sudo apt install rtl-sdr -y

# Blacklist the default kernel DVB driver (it conflicts)
echo 'blacklist dvb_usb_rtl28xxu' | sudo tee /etc/modprobe.d/blacklist-rtl.conf
sudo modprobe -r dvb_usb_rtl28xxu 2>/dev/null || true
```

---

## Step 2 — Install dump1090

`dump1090-fa` (FlightAware fork) is the best decoder:

```bash
# Install FlightAware's PiAware repo
# (check flightaware.com/adsb/piaware/install for the current version of this .deb)
curl -L -o /tmp/piaware.deb https://flightaware.com/adsb/piaware/files/packages/pool/piaware/p/piaware-support/piaware-repository_9.0_all.deb
sudo dpkg -i /tmp/piaware.deb
sudo apt update

# Install dump1090
sudo apt install dump1090-fa -y

# Start dump1090-fa (web UI + JSON via lighttpd on port 80 under /skyaware/;
# raw AVR 30002, SBS 30003, Beast 30005)
sudo systemctl start dump1090-fa
sudo systemctl enable dump1090-fa
```

**Test**: plug in your RTL-SDR dongle and run:
```bash
rtl_test -t    # Should show device found, no errors
```

Then visit `http://localhost/skyaware/` — you should see a live map if aircraft
are in range.

---

## Step 3 — Python ADS-B Bridge

This script reads dump1090's JSON feed and outputs data compatible
with the Irish ATC simulator's format.

> **Python packages and `sudo`/systemd:** packages installed with
> `pip3 install --user` (or into a virtualenv) are only visible to the user
> that installed them. If you run the script with `sudo python3 ...` or from a
> systemd service as a different user, it won't find them. Install
> system-wide so every user (including root) sees it — on Raspberry Pi OS
> Bookworm: `sudo apt install python3-websockets` — or, if you use a venv,
> point `ExecStart=` / `sudo` at that venv's `bin/python3` explicitly.

```python
#!/usr/bin/env python3
"""
adsb_live.py — Real ADS-B to Irish ATC Simulator bridge
Reads from dump1090 JSON feed, outputs live aircraft data.

Usage:
  python3 adsb_live.py                    # print to stdout
  python3 adsb_live.py --serve 8765       # WebSocket server for browser
  python3 adsb_live.py --log flights.log  # log to file
"""
import json
import time
import sys
import argparse
import urllib.request
from datetime import datetime, timezone

# dump1090-fa (lighttpd). Original dump1090 / mutability use :8080/data/aircraft.json
DUMP1090_URL = "http://localhost/skyaware/data/aircraft.json"
REFRESH_INTERVAL = 1.0  # seconds

# Irish airspace rough bounds
IRISH_BOUNDS = {
    "lat_min": 48.5, "lat_max": 57.5,
    "lon_min": -14.0, "lon_max": 2.0,
}

def fetch_aircraft():
    """Fetch aircraft from dump1090 JSON endpoint."""
    try:
        with urllib.request.urlopen(DUMP1090_URL, timeout=3) as r:
            data = json.loads(r.read())
            return data.get("aircraft", [])
    except Exception as e:
        print(f"[WARN] dump1090 unreachable: {e}", file=sys.stderr)
        return []

def in_irish_airspace(ac):
    """Filter to Irish/adjacent airspace."""
    lat = ac.get("lat")
    lon = ac.get("lon")
    if lat is None or lon is None:
        return False
    b = IRISH_BOUNDS
    return b["lat_min"] <= lat <= b["lat_max"] and b["lon_min"] <= lon <= b["lon_max"]

def format_aircraft(raw):
    """Convert dump1090 format to simulator-compatible format."""
    lat   = raw.get("lat", 0)
    lon   = raw.get("lon", 0)
    alt   = raw.get("altitude") or raw.get("alt_baro") or 0
    if not isinstance(alt, (int, float)):   # dump1090-fa reports "ground" as a string
        alt = 0
    spd   = raw.get("gs", 0) or raw.get("speed", 0) or 0
    hdg   = raw.get("track", 0) or raw.get("heading", 0) or 0
    vs    = raw.get("vert_rate", 0) or 0
    sqk   = raw.get("squawk", "2000") or "2000"
    cs    = (raw.get("flight") or raw.get("hex", "UNK")).strip()
    icao  = raw.get("hex", "000000").upper()
    cat   = raw.get("category", "")  # A1=light, A3=medium, A5=heavy

    # Determine phase from vertical speed and altitude
    if vs > 300:    phase = "climb"
    elif vs < -300: phase = "descent"
    elif alt < 4000: phase = "approach"
    else:           phase = "cruise"

    # FL string
    fl = f"FL{round(alt / 100):03d}" if alt else "GND"

    return {
        "callsign":  cs,
        "icao":      icao,
        "lat":       round(lat, 4),
        "lon":       round(lon, 4),
        "alt":       int(alt),
        "fl":        fl,
        "hdg":       round(hdg),
        "spd":       round(spd),
        "vs":        round(vs),
        "squawk":    sqk,
        "phase":     phase,
        "category":  cat,
        "emergency": sqk in ("7700", "7600", "7500"),
        "ts":        datetime.now(timezone.utc).isoformat(),
        "source":    "adsb_live",
    }

def run_console(args):
    """Print live feed to console."""
    print("[Irish ATC] ADS-B Live Feed — Ctrl+C to stop")
    print(f"[Irish ATC] Filtering to bounds: {IRISH_BOUNDS}")
    print("-" * 60)
    while True:
        raw_list = fetch_aircraft()
        in_range = [format_aircraft(a) for a in raw_list if in_irish_airspace(a)]
        ts = datetime.now(timezone.utc).strftime("%H:%M:%SZ")
        print(f"\r[{ts}] {len(raw_list)} total | {len(in_range)} in Irish airspace", end="", flush=True)
        if args.verbose:
            for ac in in_range:
                print(f"\n  {ac['callsign']:8s} {ac['fl']:6s} {ac['spd']:4.0f}kt {ac['hdg']:3.0f}° [{ac['phase']}]", end="")
        if args.log:
            with open(args.log, "a") as f:
                for ac in in_range:
                    f.write(json.dumps(ac) + "\n")
        time.sleep(REFRESH_INTERVAL)

def run_websocket_server(port):
    """Serve aircraft data over WebSocket for browser consumption."""
    try:
        import asyncio
        import websockets  # sudo apt install python3-websockets (see note above)
    except ImportError:
        print("Install websockets: sudo apt install python3-websockets  (or pip into the venv you run this with)")
        sys.exit(1)

    async def handler(ws):
        print(f"[WS] Client connected: {ws.remote_address}")
        try:
            while True:
                raw_list  = await asyncio.to_thread(fetch_aircraft)  # don't block the event loop
                in_range  = [format_aircraft(a) for a in raw_list if in_irish_airspace(a)]
                payload   = json.dumps({
                    "type":      "aircraft_update",
                    "time":      datetime.now(timezone.utc).isoformat(),
                    "count":     len(in_range),
                    "aircraft":  in_range,
                })
                await ws.send(payload)
                await asyncio.sleep(REFRESH_INTERVAL)
        except websockets.exceptions.ConnectionClosed:
            print(f"[WS] Client disconnected")

    async def main():
        print(f"[WS] WebSocket server on ws://0.0.0.0:{port}")
        print(f"[WS] Connect from browser: ws://raspberrypi.local:{port}")
        async with websockets.serve(handler, "0.0.0.0", port):
            await asyncio.Future()  # run forever

    asyncio.run(main())

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="ADS-B → Irish ATC bridge")
    parser.add_argument("--serve",   type=int, metavar="PORT", help="WebSocket server port (e.g. 8765)")
    parser.add_argument("--log",     type=str, metavar="FILE", help="Log to NDJSON file")
    parser.add_argument("--verbose", action="store_true",      help="Print each aircraft")
    args = parser.parse_args()
    try:
        if args.serve:
            run_websocket_server(args.serve)
        else:
            run_console(args)
    except KeyboardInterrupt:
        print("\n[Irish ATC] Stopped.")
```

---

## Step 4 — Connect Browser to Live Data

To inject real ADS-B data into `irish_atc_simulator.html`, add this snippet
just before the closing `</script>` tag:

> **`ws://` vs `https://`:** browsers block plain `ws://` connections from a
> page loaded over `https://` (mixed content). Load the simulator over
> `http://` from the Pi (Step 6) or locally, or put the bridge behind TLS and
> use `wss://`.
>
> **Callsigns are untrusted input** (they come straight off the radio). The
> snippet below sanitises them; if the simulator puts callsigns into the page
> with `innerHTML`, pass them through `escapeHTML()` there too.

```javascript
// Connect to Raspberry Pi ADS-B WebSocket feed
const WS_URL = 'ws://raspberrypi.local:8765'; // change to your Pi's hostname/IP

// Radio data is untrusted: escape before any innerHTML, and keep callsigns to A-Z/0-9/-
const escapeHTML = s => String(s ?? '').replace(/[&<>"']/g,
  c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cleanCallsign = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 8) || 'UNKNOWN';

function connectADSB() {
  const ws = new WebSocket(WS_URL);
  ws.onopen = () => addComm('sys', 'SYSTEM', 'Connected to live ADS-B feed.');
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.type !== 'aircraft_update') return;
    // Merge live aircraft into fleet
    msg.aircraft.forEach(liveAC => {
      liveAC.callsign = cleanCallsign(liveAC.callsign);
      const existing = fleet.find(a => a.callsign === liveAC.callsign);
      if (existing) {
        // Update position
        existing.lat = liveAC.lat;
        existing.lon = liveAC.lon;
        existing.alt = liveAC.alt;
        existing.hdg = liveAC.hdg;
        existing.spd = liveAC.spd;
        existing.vs  = liveAC.vs;
        existing.squawk = liveAC.squawk;
        existing.emergency = liveAC.emergency;
      } else {
        // Spawn new aircraft from live data
        fleet.push(new Aircraft({
          callsign: liveAC.callsign,
          actype:   liveAC.category?.startsWith('A5') ? 'B77W' : 'B738',
          origin:   'LIVE', dest: 'LIVE',
          lat: liveAC.lat, lon: liveAC.lon,
          alt: liveAC.alt, targetAlt: liveAC.alt,
          hdg: liveAC.hdg, spd: liveAC.spd,
          squawk: liveAC.squawk,
          route: [], routeIdx: 0,
        }));
      }
    });
  };
  ws.onclose = () => {
    addComm('sys', 'SYSTEM', 'ADS-B feed disconnected. Reconnecting in 5s...');
    setTimeout(connectADSB, 5000);
  };
}
connectADSB();
```

---

## Step 5 — Auto-start on Boot

```bash
# Create systemd service for dump1090 (already done above)
# Create service for the ADS-B bridge
sudo tee /etc/systemd/system/adsb-bridge.service > /dev/null <<EOF
[Unit]
Description=Irish ATC ADS-B Bridge
After=network.target dump1090-fa.service

[Service]
ExecStart=/usr/bin/python3 /home/pi/adsb_live.py --serve 8765 --log /home/pi/flights.log
Restart=always
User=pi

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable adsb-bridge
sudo systemctl start adsb-bridge
```

---

## Step 6 — Serve the HTML from the Pi

```bash
# Simple HTTP server (Python built-in)
cd /home/pi/irish_atc
python3 -m http.server 8000 &

# Or install nginx for production
sudo apt install nginx -y
sudo cp /home/pi/irish_atc/* /var/www/html/
sudo systemctl restart nginx
```

Then open from any device on your network:
```
http://raspberrypi.local:8000/irish_atc_simulator.html
```

---

## Expected Range

| Antenna | Indoor range | Outdoor/elevated range |
|---------|-------------|----------------------|
| Bundled whip | 50–100km | 100–200km |
| 1090MHz colinear | 100–150km | 200–400km |
| Filtered LNA + colinear | 150–250km | 300–500km |

From Dublin, a good setup will see aircraft from Cork → London → Liverpool → Belfast.

---

## Files in This Package

| File | Purpose |
|------|---------|
| `irish_atc_simulator.html` | Full ATC radar + all Irish airports (standalone) |
| `flight_data_simulator.html` | Fleet breakdown, performance data, alert feed |
| `atc_core.js` | Reusable ATC engine (import into Node.js or browser) |
| `raspberry_pi_setup.md` | This file |

---

## Quick Reference — dump1090 Ports

| Port | Protocol | Data |
|------|----------|------|
| 80 | HTTP | dump1090-fa map `/skyaware/` + `/skyaware/data/aircraft.json` (8080 on non-fa builds) |
| 30001 | TCP raw | Raw Mode-S messages |
| 30002 | TCP raw | AVR format |
| 30003 | TCP | SBS BaseStation format |
| 30005 | TCP | Beast binary format |
