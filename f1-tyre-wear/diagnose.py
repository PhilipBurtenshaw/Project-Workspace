import pandas as pd

r = pd.read_csv('tyre_wear_by_race.csv')
print('Wear per lap, every circuit, side by side:')
print(r.pivot(index='circuit', columns='year', values='wear_per_lap').round(3).to_string())

d = pd.read_csv('laps_all_years.csv')
print()
print('Tyre age: average and oldest, per year')
print(d.groupby('year')['tyre_age'].agg(['mean', 'max']).round(1).to_string())

print()
print('How closely tyre age and lap number move together, per year (1 = identical)')
for year, g in d.groupby('year'):
    print(year, round(g.tyre_age.corr(g.lap_number), 3))

print()
print('Share of laps on each tyre, per year')
print(d.groupby('year')['compound'].value_counts(normalize=True).unstack().round(2).to_string())
