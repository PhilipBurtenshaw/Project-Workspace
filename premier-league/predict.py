import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

def load(path):
    return pd.read_csv(path, encoding="utf-8-sig", encoding_errors="replace")

matches = pd.concat([load(f"{y}{y+1}.csv") for y in range(10, 27)])
matches = matches.dropna(subset=["FTR"])
matches["Date"] = pd.to_datetime(matches["Date"], format="mixed", dayfirst=True)
matches = matches.sort_values("Date")

history, ratings = {}, {}

def clues(home, away):
    row = []
    for team in (home, away):
        last = history.get(team, [])[-5:]
        if len(last) < 5:
            return None
        row += [sum(col) / 5 for col in zip(*last)]
    return row + [ratings.get(home, 1500) - ratings.get(away, 1500)]

X, y = [], []
for m in matches.itertuples():
    row = clues(m.HomeTeam, m.AwayTeam)
    if row:
        X.append(row)
        y.append(m.FTR)
    for team, s, c in [(m.HomeTeam, m.FTHG, m.FTAG), (m.AwayTeam, m.FTAG, m.FTHG)]:
        history.setdefault(team, []).append((s, c, 3 if s > c else 1 if s == c else 0))
    home, away = ratings.get(m.HomeTeam, 1500), ratings.get(m.AwayTeam, 1500)
    expected = 1 / (1 + 10 ** ((away - home - 60) / 400))
    change = 20 * ({"H": 1, "D": 0.5, "A": 0}[m.FTR] - expected)
    ratings[m.HomeTeam], ratings[m.AwayTeam] = home + change, away - change

model = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000)).fit(X, y)

print("Latest result in data:", matches.Date.max().date())
fixtures = load("fixtures.csv")
fixtures = fixtures[fixtures.Div == "E0"]
if fixtures.empty:
    print("No Premier League fixtures in the file yet")
for f in fixtures.itertuples():
    row = clues(f.HomeTeam, f.AwayTeam)
    if row:
        p = dict(zip(model.classes_, model.predict_proba([row])[0]))
        print(f"{f.Date}  {f.HomeTeam} v {f.AwayTeam}: home {p['H']:.0%}, draw {p['D']:.0%}, away {p['A']:.0%}")
