/* The main meteor showers seen from Ireland: name, where Earth is on its orbit at the peak (solar longitude, J2000), the point they stream from (right ascension
   and declination), the best hourly rate under a perfect sky, how quickly the numbers drop with fainter stars, and how sharply the shower fades either side of its peak.
   Peaks, positions and rates: International Meteor Organization, 2027 Meteor Shower Calendar (ed. J. Rendtel). Fading: approximate, after Jenniskens (1994). */
const SHOWERS = [
  { name: 'Quadrantids', one: 'Quadrantid', at: 283.15, ra: 230, dec: 49, zhr: 80, r: 2.1, fade: 2.5, sharp: true },
  { name: 'Lyrids', one: 'Lyrid', at: 32.32, ra: 271, dec: 34, zhr: 18, r: 2.1, fade: .22 },
  { name: 'Eta Aquariids', one: 'Eta Aquariid', at: 45.5, ra: 338, dec: -1, zhr: 50, r: 2.4, fade: .08 },
  { name: 'Perseids', one: 'Perseid', at: 140.05, ra: 48, dec: 58, zhr: 110, r: 2.2, fade: .2 },
  { name: 'Orionids', one: 'Orionid', at: 208, ra: 95, dec: 16, zhr: 20, r: 2.5, fade: .12 },
  { name: 'Leonids', one: 'Leonid', at: 235.27, ra: 152, dec: 22, zhr: 15, r: 2.5, fade: .39 },
  { name: 'Geminids', one: 'Geminid', at: 262.2, ra: 112, dec: 33, zhr: 150, r: 2.6, fade: .39 },
];
if (typeof module !== 'undefined') module.exports = SHOWERS;
