import pandas as pd
from sklearn.linear_model import LinearRegression

data = pd.read_csv('bahrain_2024_laps.csv')
data['pace'] = data.lap_duration - data.groupby('driver_number')['lap_duration'].transform('median')
data['is_soft'] = (data.compound == 'SOFT').astype(int)

# a separate wear clue for each tyre type
data['soft_age'] = data.tyre_age * data.is_soft
data['hard_age'] = data.tyre_age * (1 - data.is_soft)

X = data[['soft_age', 'hard_age', 'lap_number', 'is_soft']]
model = LinearRegression().fit(X, data['pace'])

for name, coef in zip(X.columns, model.coef_):
    print(f'{name:11s} {coef:+.4f} seconds')
print('R-squared:', round(model.score(X, data['pace']), 3))
