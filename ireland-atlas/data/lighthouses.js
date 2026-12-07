// name, lng, lat, light colour, period (s), flashes, overnight stay, verified
window.LIGHTHOUSES = [
  ["Fanad Head", -7.63, 55.28, 20, 5, true, true],
  ["Tory Island", -8.25, 55.27, 5, 2, false, false],
  ["Blackhead (Antrim)", -5.69, 54.77, 3, 1, true, false],
  ["St John's Point", -5.66, 54.23, 3, 1, true, false],
  ["Baily", -6.05, 53.36, 4, 2, false, false],
  ["Poolbeg", -6.15, 53.34, 5, 1, false, false],
  ["Wicklow Head", -5.998, 52.965, 15, 2, true, false],
  ["Hook Head", -6.93, 52.12, 3, 1, false, true],
  ["Ballycotton", -7.98, 51.83, 10, 1, false, true],
  ["Galley Head", -8.95, 51.53, 20, 5, true, true],
  ["Fastnet", -9.6, 51.39, 5, 1, false, true],
  ["Mizen Head", -9.82, 51.45, 5, 1, false, false],
  ["Loop Head", -9.93, 52.56, 20, 4, true, true],
  ["Clare Island", -9.98, 53.83, 7, 2, true, false],
  ["Slyne Head", -10.234, 53.40, 15, 2, false, true],
  ["Sheep's Head", -9.88, 51.55, 15, 3, false, true],
  ["Haulbowline", -6.078, 54.0, 10, 3, false, true]
].map(a => ({ name: a[0], lng: a[1], lat: a[2], period: a[3], flashes: a[4], stay: a[5], verified: a[6] }));
