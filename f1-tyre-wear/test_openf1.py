import requests, pandas as pd

BASE = 'https://api.openf1.org/v1'

# find the 2024 Bahrain race
sessions = requests.get(f'{BASE}/sessions', params={
    'year': 2024, 'country_name': 'Bahrain', 'session_name': 'Race'}).json()
key = sessions[0]['session_key']
print('Session key:', key)

# driver number 1 = Max Verstappen in 2024
params = {'session_key': key, 'driver_number': 1}

stints = pd.DataFrame(requests.get(f'{BASE}/stints', params=params).json())
print(stints[['stint_number', 'compound', 'lap_start', 'lap_end', 'tyre_age_at_start']])

laps = pd.DataFrame(requests.get(f'{BASE}/laps', params=params).json())
print(laps[['lap_number', 'lap_duration']].head(10))
