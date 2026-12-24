import requests, pandas as pd
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

BASE = 'https://api.openf1.org/v1'
key = 9472  # 2024 Bahrain Grand Prix, race

laps = pd.DataFrame(requests.get(f'{BASE}/laps', params={'session_key': key}).json())
stints = pd.DataFrame(requests.get(f'{BASE}/stints', params={'session_key': key}).json())

# tag every lap with its tyre compound and tyre age
parts = []
for _, s in stints.iterrows():
    chunk = laps[(laps.driver_number == s.driver_number) &
                 (laps.lap_number >= s.lap_start) &
                 (laps.lap_number <= s.lap_end)].copy()
    chunk['compound'] = s.compound
    chunk['tyre_age'] = chunk.lap_number - s.lap_start + s.tyre_age_at_start
    parts.append(chunk)
data = pd.concat(parts)

# clean: remove laps that don't show tyre wear
data = data.dropna(subset=['lap_duration'])
data = data[data.lap_number > 1]
if 'is_pit_out_lap' in data:
    data = data[data.is_pit_out_lap != True]
median = data.groupby('driver_number')['lap_duration'].transform('median')
data = data[data.lap_duration < median * 1.07]

data.to_csv('bahrain_2024_laps.csv', index=False)
print(len(data), 'clean laps saved')
print(data.groupby('compound')['lap_duration'].agg(['count', 'mean']).round(2))

# chart: lap time against tyre age
colours = {'SOFT': 'red', 'MEDIUM': 'gold', 'HARD': 'grey'}
for compound, group in data.groupby('compound'):
    plt.scatter(group.tyre_age, group.lap_duration, s=8,
                label=compound, color=colours.get(compound, 'blue'))
plt.xlabel('Tyre age (laps)')
plt.ylabel('Lap time (seconds)')
plt.legend()
plt.savefig('tyre_wear.png', dpi=120)
