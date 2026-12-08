#!/usr/bin/env python3
"""
Raspberry Pi LEGO Store Radar
------------------------------
Reads live GPS position, finds the nearest LEGO store via OpenStreetMap's
Overpass API, and drives a NeoPixel LED ring/strip so it glows brighter
and redder as you get closer -- like a heat-seeking radar.

Hardware assumed:
  - GPS module wired to UART, read via gpsd
  - WS2812B LED strip/ring on GPIO18 (BCM), powered from a separate 5V supply
    (with a common ground to the Pi, and a level shifter or 470ohm resistor
    on the data line is recommended)

Install deps:
  sudo apt install gpsd gpsd-clients python3-gps
  pip install rpi_ws281x adafruit-circuitpython-neopixel requests --break-system-packages

Run:
  sudo python3 lego_radar.py
  (sudo is needed for direct GPIO/PWM access to the LEDs)
"""

import math
import time
import requests
import board
import neopixel
import gps

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

LED_COUNT = 12                 # number of LEDs in your strip/ring
LED_PIN = board.D18            # GPIO18 (must support PWM)
LED_BRIGHTNESS_MAX = 0.6       # cap brightness (0.0 - 1.0), saves power/eyes

SEARCH_RADIUS_METERS = 15000   # how far out to look for LEGO stores (15km)
CLOSE_METERS = 100             # distance considered "you have arrived"
FAR_METERS = 5000              # distance considered "just started detecting"

POLL_SECONDS = 5               # how often to refresh GPS + recompute
SWEEP_STEP_SECONDS = 0.08      # radar sweep animation speed (one LED per step)
GPSD_RETRY_SECONDS = 3         # wait between gpsd reconnect attempts
STORE_REFRESH_SECONDS = 300    # how often to re-query Overpass for stores

OVERPASS_URL = "https://overpass-api.de/api/interpreter"

# ---------------------------------------------------------------------------
# Setup
# ---------------------------------------------------------------------------

pixels = neopixel.NeoPixel(
    LED_PIN, LED_COUNT, brightness=LED_BRIGHTNESS_MAX, auto_write=False
)

session = None  # gpsd connection, (re)opened by connect_gpsd()


def connect_gpsd():
    """Open (or reopen) the gpsd connection. Returns True on success."""
    global session
    try:
        session = gps.gps(mode=gps.WATCH_ENABLE)
        print("[info] connected to gpsd")
        return True
    except OSError as e:
        print(f"[warn] can't connect to gpsd ({e}); retrying in {GPSD_RETRY_SECONDS}s")
        session = None
        return False


def _drop_gpsd():
    """Forget a dead gpsd connection so the next call reconnects."""
    global session
    try:
        session.close()
    except Exception:
        pass
    session = None


def _tpv_fix(report):
    """Return (lat, lon) from a TPV report, or None."""
    if report.get("class") != "TPV":
        return None
    lat = getattr(report, "lat", None)
    lon = getattr(report, "lon", None)
    if lat is None or lon is None:
        return None
    return (lat, lon)


def get_gps_fix(timeout=10):
    """
    Return the NEWEST valid (lat, lon) fix, or None after `timeout` seconds.

    gpsd sends a report roughly every second, but the main loop only calls
    this every POLL_SECONDS. Reading just one report per call would fall
    further and further behind the queue, so drain everything that is
    already waiting and keep the most recent fix. If gpsd goes away (daemon
    restarted, GPS unplugged), drop the connection and reconnect next time.
    """
    if session is None and not connect_gpsd():
        time.sleep(GPSD_RETRY_SECONDS)
        return None

    latest = None
    deadline = time.time() + timeout
    try:
        while True:
            # drain everything already queued
            while session.waiting():
                fix = _tpv_fix(session.next())
                if fix is not None:
                    latest = fix
            if latest is not None or time.time() >= deadline:
                return latest
            # nothing usable yet: block briefly for new data (no busy-spin)
            session.waiting(timeout=0.5)
    except (StopIteration, OSError) as e:
        # gps.next() raises StopIteration when the gpsd socket closes
        print(f"[warn] lost connection to gpsd ({e or 'socket closed'}); reconnecting")
        _drop_gpsd()
        return latest


def haversine_meters(lat1, lon1, lat2, lon2):
    """Great-circle distance between two points, in meters."""
    R = 6371000  # Earth radius in meters
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = (math.sin(dphi / 2) ** 2
         + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2)
    return 2 * R * math.asin(math.sqrt(a))


def fetch_nearby_lego_stores(lat, lon, radius_m):
    """
    Query Overpass API for shops tagged brand=LEGO (or name containing LEGO)
    within radius_m meters of (lat, lon). Returns list of (name, lat, lon).
    """
    query = f"""
    [out:json][timeout:25];
    (
      node["brand"="LEGO"](around:{radius_m},{lat},{lon});
      node["shop"]["name"~"LEGO", i](around:{radius_m},{lat},{lon});
    );
    out body;
    """
    try:
        resp = requests.post(
            OVERPASS_URL, data={"data": query}, timeout=30,
            headers={"User-Agent": "lego-radar/1.0 (raspberry-pi hobby project)"},
        )
        resp.raise_for_status()
        data = resp.json()
    except (requests.RequestException, ValueError) as e:
        print(f"[warn] Overpass query failed: {e}")
        return []

    stores = []
    for el in data.get("elements", []):
        name = el.get("tags", {}).get("name", "LEGO Store")
        if "lat" in el and "lon" in el:
            stores.append((name, el["lat"], el["lon"]))
    return stores


def distance_to_color(distance_m):
    """
    Map a distance to an (r, g, b) color + brightness fraction.
    Close = bright red. Far = dim blue. Beyond FAR_METERS = off.
    """
    if distance_m <= CLOSE_METERS:
        return (255, 0, 0), 1.0  # arrived: solid bright red

    if distance_m >= FAR_METERS:
        return (0, 0, 0), 0.0  # nothing detected yet

    # linear interpolation between far (blue, dim) and close (red, bright)
    t = 1 - (distance_m - CLOSE_METERS) / (FAR_METERS - CLOSE_METERS)
    r = int(255 * t)
    b = int(255 * (1 - t))
    brightness = 0.15 + 0.85 * t
    return (r, 0, b), brightness


def set_leds(color, brightness_fraction, spin_index=None):
    """
    Light the ring. If spin_index is given, only that LED (and its neighbors,
    fading) is lit -- giving a 'sweeping radar' look. Otherwise light all LEDs.
    """
    pixels.brightness = LED_BRIGHTNESS_MAX * brightness_fraction
    if color == (0, 0, 0):
        pixels.fill((0, 0, 0))
        pixels.show()
        return

    if spin_index is None:
        pixels.fill(color)
    else:
        pixels.fill((0, 0, 0))
        # lit LED plus a fading trail behind it
        for back, fade in ((0, 1.0), (1, 0.4), (2, 0.15)):
            pixels[(spin_index - back) % LED_COUNT] = tuple(int(c * fade) for c in color)
    pixels.show()


def show_radar(color, brightness_fraction, seconds, arrived=False):
    """
    Display the radar for `seconds`: a sweeping beam while a store is detected
    but not yet reached, solid when arrived, off when nothing is in range.
    """
    if color == (0, 0, 0) or arrived:
        set_leds(color, brightness_fraction)
        time.sleep(seconds)
        return
    end = time.time() + seconds
    i = 0
    while time.time() < end:
        set_leds(color, brightness_fraction, spin_index=i)
        i += 1
        time.sleep(SWEEP_STEP_SECONDS)


# ---------------------------------------------------------------------------
# Main loop
# ---------------------------------------------------------------------------

def main():
    print("LEGO Store Radar starting up...")
    stores = []
    last_store_fetch = 0.0

    try:
        while True:
            fix = get_gps_fix(timeout=POLL_SECONDS)
            if fix is None:
                print("[info] waiting for GPS fix...")
                set_leds((0, 0, 0), 0.0)
                continue

            lat, lon = fix

            # refresh the list of nearby stores periodically (not every loop,
            # to be polite to the Overpass API and save battery/bandwidth)
            now = time.time()
            # Time-based only: an empty result must not trigger a re-query every
            # loop (that hammers Overpass); a failed refresh keeps the old list.
            if now - last_store_fetch > STORE_REFRESH_SECONDS:
                print(f"[info] refreshing nearby LEGO stores around {lat:.4f},{lon:.4f}")
                fresh = fetch_nearby_lego_stores(lat, lon, SEARCH_RADIUS_METERS)
                if fresh or not stores:
                    stores = fresh
                last_store_fetch = now
                print(f"[info] found {len(stores)} store(s) within {SEARCH_RADIUS_METERS/1000:.0f}km")

            if not stores:
                set_leds((0, 0, 0), 0.0)
                time.sleep(POLL_SECONDS)
                continue

            # find nearest store
            nearest = min(
                stores,
                key=lambda s: haversine_meters(lat, lon, s[1], s[2])
            )
            name, slat, slon = nearest
            dist = haversine_meters(lat, lon, slat, slon)

            color, brightness = distance_to_color(dist)
            print(f"[info] nearest: {name} -- {dist:.0f}m away")

            # sweep (or hold solid / off) until the next GPS poll
            show_radar(color, brightness, POLL_SECONDS, arrived=dist <= CLOSE_METERS)

    except KeyboardInterrupt:
        print("\nShutting down, turning off LEDs.")
    finally:
        pixels.fill((0, 0, 0))
        pixels.show()


if __name__ == "__main__":
    main()
