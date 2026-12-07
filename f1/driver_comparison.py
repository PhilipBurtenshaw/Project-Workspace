"""F1 Driver Comparison Tool — compares two drivers' current standings."""

from f1_client import get_driver_standings_for

DRIVER_1 = "max_verstappen"
DRIVER_2 = "lewis_hamilton"


def summarise(driver_id: str) -> None:
    try:
        entry = get_driver_standings_for(driver_id)
        d = entry["Driver"]
        name = f"{d['givenName']} {d['familyName']}"
        team = entry["Constructors"][0]["name"]
        points = entry["points"]
        position = entry["position"]
        wins = entry["wins"]
        print(f"  {name} ({team})")
        print(f"  Championship position: P{position}  |  Points: {points}  |  Wins: {wins}")
    except Exception as e:
        print(f"  Could not fetch data for '{driver_id}': {e}")


if __name__ == "__main__":
    for driver in (DRIVER_1, DRIVER_2):
        print(f"\n--- {driver} ---")
        summarise(driver)
