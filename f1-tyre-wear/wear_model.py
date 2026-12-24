import pandas as pd
from sklearn.linear_model import LinearRegression

data = pd.read_csv('bahrain_2024_laps.csv')

# compare each driver with their own typical pace, so fast and slow cars don't muddle things
data['pace'] = data.lap_duration - data.groupby('driver_number')['lap_duration'].transform('median')
data['is_soft'] = (data.compound == 'SOFT').astype(int)

X = data[['tyre_age', 'lap_number', 'is_soft']]
model = LinearRegression().fit(X, data['pace'])

for name, coef in zip(X.columns, model.coef_):
    print(f'{name:11s} {coef:+.4f} seconds')
print('R-squared:', round(model.score(X, data['pace']), 3))
