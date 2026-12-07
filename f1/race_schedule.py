"""F1 Race Schedule Viewer — prints the current season calendar."""

import sys

import requests

from f1_client import get_race_schedule


def main() -> None:
    try:
        races = get_race_schedule()
    except (requests.RequestException, KeyError, ValueError) as e:
        sys.exit(f"Could not fetch race schedule: {e}")

    print(f"\n{'Rd':<4} {'Race':<40} {'Country':<20} {'Date'}")
    print("-" * 80)
    for race in races:
        rd = race["round"]
        name = race["raceName"]
        country = race["Circuit"]["Location"]["country"]
        date = race["date"]
        time = race.get("time", "")
        print(f"{rd:<4} {name:<40} {country:<20} {date} {time}")


if __name__ == "__main__":
    main()
