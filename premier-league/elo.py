from model import matches, features, make_pipeline, StandardScaler, LogisticRegression

ratings, gap = {}, []
for m in matches.itertuples():
    home = ratings.get(m.HomeTeam, 1500)
    away = ratings.get(m.AwayTeam, 1500)
    gap.append(home - away)  # saved before the result is known
    expected = 1 / (1 + 10 ** ((away - home - 60) / 400))  # 60 = home advantage
    change = 20 * ({"H": 1, "D": 0.5, "A": 0}[m.FTR] - expected)
    ratings[m.HomeTeam] = home + change
    ratings[m.AwayTeam] = away - change

matches = matches.assign(elo_gap=gap)
features = features + ["elo_gap"]
train = matches[matches.Date < "2025-08-01"]
test = matches[matches.Date >= "2025-08-01"]

model = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000))
model.fit(train[features], train.FTR)
print("With Elo:        ", round(model.score(test[features], test.FTR), 3))
