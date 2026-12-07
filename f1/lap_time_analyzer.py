import sys

import pandas as pd

CSV_PATH = "lap_times.csv"  # any public dataset (e.g. Kaggle F1 / Ergast dump)


def main() -> None:
    try:
        df = pd.read_csv(CSV_PATH)
    except FileNotFoundError:
        sys.exit(f"{CSV_PATH} not found - place it next to this script.")
    if "driverId" not in df.columns:
        sys.exit(f"{CSV_PATH} has no 'driverId' column.")

    driver = input("Driver ID: ").strip()
    # CSV ids are usually integers; compare as strings so both forms work.
    driver_laps = df[df["driverId"].astype(str) == driver]
    if driver_laps.empty:
        print(f"No laps found for driver '{driver}'.")
        return
    print(driver_laps.head())


if __name__ == "__main__":
    main()
