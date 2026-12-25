from elo import matches, features, make_pipeline, StandardScaler, LogisticRegression

print("\nSeason    Model  Bookies")
for y in range(2021, 2026):
    start, end = f"{y}-08-01", f"{y+1}-08-01"
    train = matches[matches.Date < start]
    test = matches[(matches.Date >= start) & (matches.Date < end)]
    model = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000))
    model.fit(train[features], train.FTR)
    odds = test[["B365H", "B365D", "B365A"]].dropna()
    bookies = (odds.idxmin(axis=1).str[-1] == test.loc[odds.index, "FTR"]).mean()
    print(f"{y}-{y-1999}   {model.score(test[features], test.FTR):.3f}  {bookies:.3f}")
