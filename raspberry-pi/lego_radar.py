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
STORE_REFRESH_SECONDS = 300    # how often to re-query Overpass for stores

OVERPASS_URL = "https://overpass-api.de/api/interpreter"

# ---------------------------------------------------------------------------
# Setup
# ---------------------------------------------------------------------------

pixels = neopixel.NeoPixel(
    LED_PIN, LED_COUNT, brightness=LED_BRIGHTNESS_MAX, auto_write=False
)

session = gps.gps(mode=gps.WATCH_ENABLE)


def get_gps_fix(timeout=10):
    """Block until we get a valid lat/lon fix or timeout. Returns (lat, lon) or None."""
    start = time.time()
    while time.time() - start < timeout:
        try:
            report = session.next()
        except StopIteration:
            time.sleep(0.1)   # avoid spinning at 100% CPU while waiting for GPS data
            continue
        if report["class"] == "TPV":
            lat = getattr(report, "lat", None)
            lon = getattr(report, "lon", None)
            if lat is not None and lon is not None:
                return (lat, lon)
    return None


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
        pixels[spin_index % LED_COUNT] = color
    pixels.show()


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
            set_leds(color, brightness)

            print(f"[info] nearest: {name} -- {dist:.0f}m away")

            time.sleep(POLL_SECONDS)

    except KeyboardInterrupt:
        print("\nShutting down, turning off LEDs.")
    finally:
        pixels.fill((0, 0, 0))
        pixels.show()


if __name__ == "__main__":
    main()
