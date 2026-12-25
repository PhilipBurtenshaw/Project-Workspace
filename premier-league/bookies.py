from model import matches

test = matches[matches.Date >= "2025-08-01"]
odds = test[["B365H", "B365D", "B365A"]].dropna()
favourite = odds.idxmin(axis=1).str[-1]  # lowest odds -> H, D or A
print("Bookies' favourite:", round((favourite == test.loc[odds.index, "FTR"]).mean(), 3))
