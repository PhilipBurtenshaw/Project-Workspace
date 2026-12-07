"""
f1_client.py — shared helper for the Jolpica-F1 API.

Jolpica is the community-maintained replacement for the now-defunct
Ergast API. The URL structure is nearly identical, so this module is
a drop-in for any script that previously called ergast.com directly.

Usage:
    from f1_client import get_driver_standings, get_race_schedule, get_driver_standings_for

All functions raise requests.HTTPError on a bad response and
ValueError if the expected JSON structure is missing.
"""

import requests

BASE = "https://api.jolpi.ca/ergast/f1"
TIMEOUT = 15  # seconds
_session = requests.Session()  # reuse the connection across calls


def _get(path: str) -> dict:
    """GET a Jolpica endpoint and return the parsed JSON."""
    url = f"{BASE}/{path}"
    resp = _session.get(url, timeout=TIMEOUT)
    resp.raise_for_status()
    return resp.json()


def get_driver_standings(season: str = "current") -> list[dict]:
    """Return the full driver standings list for a season."""
    data = _get(f"{season}/driverStandings.json")
    lists = data["MRData"]["StandingsTable"]["StandingsLists"]
    if not lists:
        raise ValueError(f"No standings data returned for season '{season}'.")
    return lists[0]["DriverStandings"]


def get_driver_standings_for(driver_id: str, season: str = "current") -> dict:
    """Return the standings entry for a single driver."""
    data = _get(f"{season}/drivers/{driver_id}/driverStandings.json")
    lists = data["MRData"]["StandingsTable"]["StandingsLists"]
    if not lists:
        raise ValueError(f"No standings found for driver '{driver_id}' in season '{season}'.")
    entries = lists[0]["DriverStandings"]
    if not entries:
        raise ValueError(f"Driver '{driver_id}' not found in standings.")
    return entries[0]


def get_race_schedule(season: str = "current") -> list[dict]:
    """Return the full race schedule for a season."""
    data = _get(f"{season}.json")
    return data["MRData"]["RaceTable"]["Races"]
