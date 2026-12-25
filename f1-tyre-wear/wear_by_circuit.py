import pandas as pd
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from sklearn.linear_model import LinearRegression

data = pd.read_csv('laps_all_years.csv')
data['pace'] = data.lap_duration - data.groupby('session_key')['lap_duration'].transform(
    lambda s: s) * 0  # placeholder, replaced below
data['pace'] = data.lap_duration - data.groupby(['session_key', 'driver_number'])['lap_duration'].transform('median')

rows = []
for (year, circuit), race in data.groupby(['year', 'circuit']):
    counts = race.compound.value_counts()
    keep = [c for c in counts.index if counts[c] >= 60]   # need enough laps per tyre
    if not keep:
        continue
    race = race[race.compound.isin(keep)]

    X = pd.DataFrame({'lap_number': race.lap_number})
    for c in keep:
        X[c + '_age'] = race.tyre_age * (race.compound == c)
    for c in keep[1:]:
        X['is_' + c] = (race.compound == c).astype(int)

    model = LinearRegression().fit(X, race.pace)
    coefs = dict(zip(X.columns, model.coef_))
    wear = [v for k, v in coefs.items() if k.endswith('_age')]
    rows.append({'year': year, 'circuit': circuit,
                 'wear_per_lap': sum(wear) / len(wear)})

results = pd.DataFrame(rows)
results.to_csv('tyre_wear_by_race.csv', index=False)

by_circuit = results.groupby('circuit')['wear_per_lap'].mean().sort_values()
print('Seconds lost per lap of tyre age, by circuit (average of all years):')
print(by_circuit.round(3).to_string())
print()
print('By year:')
print(results.groupby('year')['wear_per_lap'].mean().round(3).to_string())

by_circuit.plot(kind='barh', figsize=(8, 9))
plt.xlabel('Seconds lost per lap of tyre age')
plt.tight_layout()
plt.savefig('wear_by_circuit.png', dpi=120)
