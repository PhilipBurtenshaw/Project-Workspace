import os
import sys

import requests

# Set NASA_API_KEY in your environment (free key: https://api.nasa.gov).
# DEMO_KEY works but is heavily rate-limited.
API_KEY = os.getenv("NASA_API_KEY", "DEMO_KEY")
URL = "https://api.nasa.gov/planetary/apod"

try:
    resp = requests.get(URL, params={"api_key": API_KEY}, timeout=15)
    resp.raise_for_status()
    data = resp.json()
except (requests.RequestException, ValueError) as e:
    sys.exit(f"Could not fetch NASA APOD: {e}")

print("Title:", data.get("title", "?"))
print("Date:", data.get("date", "?"))
print("Description:", data.get("explanation", ""))
print("Image URL:", data.get("hdurl") or data.get("url", "?"))
