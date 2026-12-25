import os, time, requests, pandas as pd

BASE = 'https://api.openf1.org/v1'
YEARS = [2023, 2024, 2025, 2026]

def get(endpoint, params):
    for attempt in range(5):
        r = requests.get(f'{BASE}/{endpoint}', params=params)
        if r.status_code == 200:
            time.sleep(2.5)
            return r.json()
        time.sleep(5 * (attempt + 1))
    return []

def build_year(year):
    races = get('sessions', {'year': year, 'session_name': 'Race'})
    print(year, ':', len(races), 'races found')
    parts = []
    for race in races:
        key, name = race['session_key'], race['circuit_short_name']
        laps = pd.DataFrame(get('laps', {'session_key': key}))
        stints = pd.DataFrame(get('stints', {'session_key': key}))
        if laps.empty or stints.empty:
            print('  skipped', name)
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
            parts.append(chunk)
        print('  done', name)
    if not parts:
        return None
    data = pd.concat(parts)
    data = data[data.compound.isin(['SOFT', 'MEDIUM', 'HARD'])]
    data = data.dropna(subset=['lap_duration'])
    data = data[data.lap_number > 1]
    if 'is_pit_out_lap' in data:
        data = data[data.is_pit_out_lap != True]
    median = data.groupby(['session_key', 'driver_number'])['lap_duration'].transform('median')
    return data[data.lap_duration < median * 1.07]

for year in YEARS:
    path = f'laps_{year}.csv'
    if os.path.exists(path):
        print(year, 'already done, skipping')
        continue
    data = build_year(year)
    if data is None:
        print(year, 'no data yet')
        continue
    data.to_csv(path, index=False)
    print(year, ':', len(data), 'clean laps saved')

frames = [pd.read_csv(f'laps_{y}.csv').assign(year=y) for y in YEARS if os.path.exists(f'laps_{y}.csv')]
all_years = pd.concat(frames)
all_years.to_csv('laps_all_years.csv', index=False)
print(all_years.groupby('year').size())
