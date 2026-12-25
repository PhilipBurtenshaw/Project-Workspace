import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

seasons = [f"{y}{y+1}" for y in range(10, 26)]
matches = pd.concat([pd.read_csv(f"{s}.csv", encoding="latin-1") for s in seasons])
matches = matches.dropna(subset=["FTR"])
matches["Date"] = pd.to_datetime(matches["Date"], format="mixed", dayfirst=True)
matches = matches.sort_values("Date").reset_index(drop=True)

# one row per team per match
def side(venue, team, scored, conceded):
    return pd.DataFrame({"match": matches.index, "venue": venue,
                         "team": matches[team], "scored": matches[scored],
                         "conceded": matches[conceded]})

games = pd.concat([side("Home", "HomeTeam", "FTHG", "FTAG"),
                   side("Away", "AwayTeam", "FTAG", "FTHG")],
                  ignore_index=True).sort_values("match")
games["points"] = 1
games.loc[games.scored > games.conceded, "points"] = 3
games.loc[games.scored < games.conceded, "points"] = 0

# form = average of the previous 5 games (shift skips the current one)
for col in ["scored", "conceded", "points"]:
    games[col + "_form"] = games.groupby("team")[col].transform(
        lambda s: s.shift().rolling(5).mean())

features = []
for venue in ["Home", "Away"]:
    form = games[games.venue == venue].set_index("match").filter(like="_form")
    form = form.add_prefix(venue + "_")
    matches = matches.join(form)
    features += list(form.columns)

matches = matches.dropna(subset=features)
train = matches[matches.Date < "2025-08-01"]
test = matches[matches.Date >= "2025-08-01"]

model = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000))
model.fit(train[features], train.FTR)

print("Test matches:", len(test))
print("Always pick home:", round((test.FTR == "H").mean(), 3))
print("Model accuracy:  ", round(model.score(test[features], test.FTR), 3))
