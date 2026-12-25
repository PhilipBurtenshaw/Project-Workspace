import pandas as pd

seasons = [f"{y}{y+1}" for y in range(10, 26)]
matches = pd.concat(
    [pd.read_csv(f"{s}.csv", encoding="latin-1") for s in seasons]
)
matches = matches.dropna(subset=["FTR"])
matches["Date"] = pd.to_datetime(matches["Date"], format="mixed", dayfirst=True)
matches = matches.sort_values("Date")

print(len(matches), "matches")
print(matches[["Date", "HomeTeam", "AwayTeam", "FTHG", "FTAG", "FTR"]].head())
print(matches["FTR"].value_counts(normalize=True))
