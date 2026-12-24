import fastf1

fastf1.Cache.enable_cache('cache')

session = fastf1.get_session(2024, 'Bahrain', 'R')
session.load(telemetry=False, weather=False, messages=False)

laps = session.laps
print(laps[['Driver', 'LapNumber', 'LapTime', 'Compound', 'TyreLife']].head(15))
