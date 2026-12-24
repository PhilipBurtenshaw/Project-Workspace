import time, requests, pandas as pd

BASE = 'https://api.openf1.org/v1'

def get(endpoint, params):
    # ask politely: wait between calls, and retry if told to slow down
    for attempt in range(5):
        r = requests.get(f'{BASE}/{endpoint}', params=params)
        if r.status_code == 200:
            time.sleep(2.5)
            return r.json()
        time.sleep(5 * (attempt + 1))
    return []

races = get('sessions', {'year': 2024, 'session_name': 'Race'})
print(len(races), 'races found')

all_laps = []
for race in races:
    key = race['session_key']
    name = race['circuit_short_name']
    laps = pd.DataFrame(get('laps', {'session_key': key}))
    stints = pd.DataFrame(get('stints', {'session_key': key}))
    if laps.empty or stints.empty:
        print('skipped', name)
        continue

    stints = stints.dropna(subset=['lap_start', 'lap_end'])
    stints['tyre_age_at_start'] = stints['tyre_age_at_start'].fillna(0)

    for _, s in stints.iterrows():
        chunk = laps[(laps.driver_number == s.driver_number) &
                     (laps.lap_number >= s.lap_start) &
                     (laps.lap_number <= s.lap_end)].copy()
        chunk['compound'] = s.compound
        chunk['tyre_age'] = chunk.lap_number - s.lap_start + s.tyre_age_at_start
        chunk['circuit'] = name
        chunk['session_key'] = key
        all_laps.append(chunk)
    print('done', name)

data = pd.concat(all_laps)

# clean: dry tyres only, and laps that show tyre wear
data = data[data.compound.isin(['SOFT', 'MEDIUM', 'HARD'])]
data = data.dropna(subset=['lap_duration'])
data = data[data.lap_number > 1]
if 'is_pit_out_lap' in data:
    data = data[data.is_pit_out_lap != True]
median = data.groupby(['session_key', 'driver_number'])['lap_duration'].transform('median')
data = data[data.lap_duration < median * 1.07]

data.to_csv('season_2024_laps.csv', index=False)
print(len(data), 'clean laps saved')
print(data.groupby('circuit').size())
