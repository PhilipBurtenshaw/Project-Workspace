"""Live F1 Driver Standings — uses Jolpica API via shared f1_client."""

import sys

import requests

from f1_client import get_driver_standings


def main() -> None:
    try:
        standings = get_driver_standings()
    except (requests.RequestException, KeyError, ValueError) as e:
        sys.exit(f"Could not fetch standings: {e}")

    print(f"{'Pos':<4} {'Driver':<25} {'Team':<30} {'Points'}")
    print("-" * 65)
    for driver in standings:
        name = driver["Driver"]["givenName"] + " " + driver["Driver"]["familyName"]
        points = driver["points"]
        team = driver["Constructors"][0]["name"] if driver.get("Constructors") else "-"
        # Use the API's own position (ties / unclassified drivers) rather than enumerate.
        print(f"{driver.get('position', '?'):<4} {name:<25} {team:<30} {points}")


if __name__ == "__main__":
    main()
