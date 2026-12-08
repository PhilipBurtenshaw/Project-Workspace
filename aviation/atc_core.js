/**
 * ═══════════════════════════════════════════════════════════════════════════
 * ATC CORE ENGINE — Irish Airports Air Traffic Control
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Self-contained ATC simulation engine. No dependencies.
 * Designed for Raspberry Pi / browser / Node.js.
 *
 * Usage (browser):
 *   import { ATCEngine } from './atc_core.js';
 *   const atc = new ATCEngine();
 *   atc.on('comms', (msg) => console.log(msg));
 *   atc.start();
 *   atc.tick(deltaSeconds); // call from your render loop
 *
 * Usage (Node.js / Pi headless):
 *   const { ATCEngine } = require('./atc_core.js');
 *   const atc = new ATCEngine({ headless: true });
 *   setInterval(() => { atc.tick(1); console.log(atc.getFleet()); }, 1000);
 * ═══════════════════════════════════════════════════════════════════════════
 */

'use strict';

// ───────────────────────────────────────────────────────────
// IRISH AIRPORTS DATABASE
// ───────────────────────────────────────────────────────────
const AIRPORTS = {
  EIDW: { name: 'Dublin International', iata: 'DUB', lat: 53.4213, lon: -6.2701, elev: 242,  rwy: ['28R','10L','28L','10R'], ils: ['28R','10L'] },
  EICK: { name: 'Cork Airport',         iata: 'ORK', lat: 51.8413, lon: -8.4912, elev: 502,  rwy: ['17','35'],               ils: ['17','35']   },
  EINN: { name: 'Shannon Airport',      iata: 'SNN', lat: 52.7022, lon: -8.9248, elev: 46,   rwy: ['24','06'],               ils: ['24','06']   },
  EIDL: { name: 'Donegal Airport',      iata: 'CFN', lat: 55.0442, lon: -8.3410, elev: 9,    rwy: ['02','20','09','27'],     ils: ['20']        },
  EIWF: { name: 'Waterford Airport',    iata: 'WAT', lat: 52.1872, lon: -7.0870, elev: 119,  rwy: ['03','21'],               ils: ['21']        },
  EIKY: { name: 'Kerry Airport',        iata: 'KIR', lat: 52.1808, lon: -9.5238, elev: 112,  rwy: ['26','08'],               ils: ['26']        },
  EINC: { name: 'Ireland West (Knock)', iata: 'NOC', lat: 53.9103, lon: -8.8186, elev: 205,  rwy: ['27','09'],               ils: ['27']        },
  EIME: { name: 'Casement (Military)', iata: '',    lat: 53.3017, lon: -6.4514, elev: 319,  rwy: ['23','05'],               ils: ['23']        },
};

// ───────────────────────────────────────────────────────────
// WAYPOINT DATABASE
// ───────────────────────────────────────────────────────────
const WAYPOINTS = {
  // Irish domestic fixes
  DOGAL: { lat: 53.10, lon: -5.80, type: 'fix',     freq: null  },
  LIFFY: { lat: 52.80, lon: -5.40, type: 'fix',     freq: null  },
  PEPOD: { lat: 52.50, lon: -4.90, type: 'fix',     freq: null  },
  ROSUN: { lat: 52.20, lon: -4.40, type: 'fix',     freq: null  },
  DAWLY: { lat: 51.90, lon: -3.80, type: 'fix',     freq: null  },
  DOLIR: { lat: 53.55, lon: -7.80, type: 'fix',     freq: null  },
  BLACA: { lat: 53.80, lon: -8.20, type: 'fix',     freq: null  },
  OTRIV: { lat: 54.20, lon: -8.60, type: 'fix',     freq: null  },
  RATLO: { lat: 54.80, lon: -8.00, type: 'fix',     freq: null  },
  BEDRA: { lat: 52.40, lon: -9.80, type: 'fix',     freq: null  },
  MALID: { lat: 51.50, lon: -8.00, type: 'fix',     freq: null  },
  IVALO: { lat: 51.80, lon: -9.00, type: 'fix',     freq: null  },
  BURAK: { lat: 51.30, lon: -6.80, type: 'fix',     freq: null  },
  BAGSO: { lat: 52.00, lon: -7.50, type: 'fix',     freq: null  },
  SANDY: { lat: 52.90, lon: -7.00, type: 'vor',     freq: 114.0 },
  // UK VORs
  AIRTN: { lat: 51.80, lon: -3.20, type: 'vor',     freq: 115.1 },
  BCN:   { lat: 51.72, lon: -2.66, type: 'vor',     freq: 117.4 },
  BIG:   { lat: 51.33, lon: -0.90, type: 'vor',     freq: 115.1 },
  HON:   { lat: 51.01, lon:  0.22, type: 'vor',     freq: 113.6 },
  OCKAM: { lat: 51.30, lon: -0.45, type: 'vor',     freq: 115.3 },
  SFD:   { lat: 51.00, lon: -0.12, type: 'vor',     freq: 113.3 },
  MADOG: { lat: 51.65, lon: -2.10, type: 'fix',     freq: null  },
  TINAN: { lat: 51.60, lon:  0.40, type: 'fix',     freq: null  },
  // Continental fixes
  BUNSA: { lat: 50.80, lon: -4.00, type: 'fix',     freq: null  },
  TAKAS: { lat: 49.50, lon: -5.00, type: 'fix',     freq: null  },
  SOVAT: { lat: 48.00, lon: -3.00, type: 'fix',     freq: null  },
  TOLNA: { lat: 46.00, lon: -2.00, type: 'fix',     freq: null  },
  AMVAR: { lat: 43.50, lon: -2.50, type: 'fix',     freq: null  },
  // North Atlantic OTRKs
  GAPLI: { lat: 55.50, lon:-10.00, type: 'fix',     freq: null  },
  MIMKU: { lat: 57.00, lon:-12.00, type: 'fix',     freq: null  },
  KESIX: { lat: 58.00, lon:-15.00, type: 'fix',     freq: null  },
  // Airports (used as route waypoints)
  EIDW:  { ...AIRPORTS.EIDW,  type: 'airport' },
  EICK:  { ...AIRPORTS.EICK,  type: 'airport' },
  EINN:  { ...AIRPORTS.EINN,  type: 'airport' },
  EIDL:  { ...AIRPORTS.EIDL,  type: 'airport' },
  EIWF:  { ...AIRPORTS.EIWF,  type: 'airport' },
  EIKY:  { ...AIRPORTS.EIKY,  type: 'airport' },
  EINC:  { ...AIRPORTS.EINC,  type: 'airport' },
  EGLL:  { lat: 51.477, lon: -0.461, type: 'airport', name: 'London Heathrow'   },
  EGSS:  { lat: 51.885, lon:  0.235, type: 'airport', name: 'London Stansted'   },
  EGCC:  { lat: 53.365, lon: -2.272, type: 'airport', name: 'Manchester'        },
  EGKK:  { lat: 51.148, lon: -0.190, type: 'airport', name: 'London Gatwick'    },
  EGGW:  { lat: 51.874, lon: -0.368, type: 'airport', name: 'London Luton'      },
  EGPH:  { lat: 55.950, lon: -3.372, type: 'airport', name: 'Edinburgh'         },
  EGPF:  { lat: 55.871, lon: -4.432, type: 'airport', name: 'Glasgow'           },
  EBBR:  { lat: 50.901, lon:  4.484, type: 'airport', name: 'Brussels'          },
  EDDF:  { lat: 50.037, lon:  8.562, type: 'airport', name: 'Frankfurt'         },
  LFPG:  { lat: 49.009, lon:  2.548, type: 'airport', name: 'Paris CDG'         },
  LEMD:  { lat: 40.472, lon: -3.561, type: 'airport', name: 'Madrid Barajas'    },
  LEBL:  { lat: 41.297, lon:  2.078, type: 'airport', name: 'Barcelona'         },
  LIRF:  { lat: 41.800, lon: 12.238, type: 'airport', name: 'Rome Fiumicino'    },
  LOWW:  { lat: 48.110, lon: 16.570, type: 'airport', name: 'Vienna'            },
  EPWA:  { lat: 52.165, lon: 20.967, type: 'airport', name: 'Warsaw'            },
  KJFK:  { lat: 40.641, lon:-73.779, type: 'airport', name: 'New York JFK'      },
  KORD:  { lat: 41.974, lon:-87.906, type: 'airport', name: 'Chicago O\'Hare'   },
  KBOS:  { lat: 42.364, lon:-71.005, type: 'airport', name: 'Boston Logan'      },
  KATL:  { lat: 33.636, lon:-84.428, type: 'airport', name: 'Atlanta Hartsfield'},
  KLAX:  { lat: 33.942, lon:-118.408,type: 'airport', name: 'Los Angeles'       },
  CYYZ:  { lat: 43.677, lon:-79.630, type: 'airport', name: 'Toronto Pearson'   },
  UUEE:  { lat: 55.972, lon: 37.414, type: 'airport', name: 'Moscow Sheremetyevo'},
};

// ───────────────────────────────────────────────────────────
// ROUTES DATABASE — all Irish airport pairs + international
// ───────────────────────────────────────────────────────────
const ROUTES = {
  // ── DUBLIN DEPARTURES ──
  DUB_LHR: { origin:'EIDW', dest:'EGLL', path:['EIDW','DOGAL','LIFFY','PEPOD','ROSUN','DAWLY','AIRTN','BCN','MADOG','BIG','OCKAM','EGLL'] },
  DUB_STN: { origin:'EIDW', dest:'EGSS', path:['EIDW','DOGAL','LIFFY','MADOG','BIG','EGSS'] },
  DUB_MAN: { origin:'EIDW', dest:'EGCC', path:['EIDW','DOLIR','BLACA','EGCC'] },
  DUB_LGW: { origin:'EIDW', dest:'EGKK', path:['EIDW','DOGAL','LIFFY','PEPOD','ROSUN','MADOG','BCN','SFD','EGKK'] },
  DUB_LTN: { origin:'EIDW', dest:'EGGW', path:['EIDW','DOGAL','LIFFY','PEPOD','ROSUN','BIG','OCKAM','EGGW'] },
  DUB_EDI: { origin:'EIDW', dest:'EGPH', path:['EIDW','DOLIR','BLACA','OTRIV','EGPH'] },
  DUB_GLA: { origin:'EIDW', dest:'EGPF', path:['EIDW','DOLIR','BLACA','OTRIV','EGPF'] },
  DUB_BRU: { origin:'EIDW', dest:'EBBR', path:['EIDW','DOGAL','PEPOD','BCN','MADOG','TINAN','EBBR'] },
  DUB_FRA: { origin:'EIDW', dest:'EDDF', path:['EIDW','DOGAL','PEPOD','BCN','HON','TINAN','EDDF'] },
  DUB_CDG: { origin:'EIDW', dest:'LFPG', path:['EIDW','DOGAL','LIFFY','PEPOD','BUNSA','TAKAS','SOVAT','LFPG'] },
  DUB_BCN: { origin:'EIDW', dest:'LEBL', path:['EIDW','DOGAL','PEPOD','BURAK','MALID','TAKAS','SOVAT','TOLNA','AMVAR','LEBL'] },
  DUB_MAD: { origin:'EIDW', dest:'LEMD', path:['EIDW','DOGAL','PEPOD','BURAK','MALID','TAKAS','SOVAT','TOLNA','AMVAR','LEMD'] },
  DUB_FCO: { origin:'EIDW', dest:'LIRF', path:['EIDW','DOGAL','PEPOD','BCN','HON','TINAN','EDDF','LIRF'] },
  DUB_VIE: { origin:'EIDW', dest:'LOWW', path:['EIDW','DOGAL','PEPOD','BCN','HON','TINAN','EDDF','LOWW'] },
  DUB_WAW: { origin:'EIDW', dest:'EPWA', path:['EIDW','DOGAL','PEPOD','BCN','HON','TINAN','EDDF','EPWA'] },
  DUB_ORD: { origin:'EIDW', dest:'KORD', path:['EIDW','GAPLI','KESIX','MIMKU','KORD'], oceanic:true },
  DUB_JFK: { origin:'EIDW', dest:'KJFK', path:['EIDW','GAPLI','KESIX','MIMKU','KJFK'], oceanic:true },
  DUB_BOS: { origin:'EIDW', dest:'KBOS', path:['EIDW','GAPLI','KESIX','MIMKU','KBOS'], oceanic:true },
  DUB_ATL: { origin:'EIDW', dest:'KATL', path:['EIDW','GAPLI','KESIX','MIMKU','KATL'], oceanic:true },
  DUB_YYZ: { origin:'EIDW', dest:'CYYZ', path:['EIDW','GAPLI','KESIX','MIMKU','CYYZ'], oceanic:true },
  DUB_SVO: { origin:'EIDW', dest:'UUEE', path:['EIDW','DOGAL','PEPOD','BCN','HON','TINAN','EDDF','UUEE'] },
  // ── CORK DEPARTURES ──
  ORK_LHR: { origin:'EICK', dest:'EGLL', path:['EICK','MALID','BURAK','PEPOD','ROSUN','DAWLY','AIRTN','BCN','MADOG','BIG','OCKAM','EGLL'] },
  ORK_STN: { origin:'EICK', dest:'EGSS', path:['EICK','MALID','PEPOD','ROSUN','MADOG','BIG','EGSS'] },
  ORK_LGW: { origin:'EICK', dest:'EGKK', path:['EICK','MALID','BURAK','PEPOD','ROSUN','AIRTN','BCN','SFD','EGKK'] },
  ORK_MAN: { origin:'EICK', dest:'EGCC', path:['EICK','MALID','BURAK','DOLIR','EGCC'] },
  ORK_CDG: { origin:'EICK', dest:'LFPG', path:['EICK','MALID','IVALO','BEDRA','TAKAS','SOVAT','LFPG'] },
  ORK_FRA: { origin:'EICK', dest:'EDDF', path:['EICK','MALID','PEPOD','BCN','HON','TINAN','EDDF'] },
  ORK_BRU: { origin:'EICK', dest:'EBBR', path:['EICK','MALID','PEPOD','BCN','MADOG','TINAN','EBBR'] },
  ORK_BCN: { origin:'EICK', dest:'LEBL', path:['EICK','MALID','IVALO','BEDRA','TAKAS','SOVAT','TOLNA','AMVAR','LEBL'] },
  ORK_MAD: { origin:'EICK', dest:'LEMD', path:['EICK','MALID','IVALO','BEDRA','TAKAS','SOVAT','TOLNA','AMVAR','LEMD'] },
  // ── SHANNON DEPARTURES ──
  SNN_LHR: { origin:'EINN', dest:'EGLL', path:['EINN','BEDRA','MALID','BURAK','PEPOD','ROSUN','DAWLY','AIRTN','BCN','BIG','OCKAM','EGLL'] },
  SNN_STN: { origin:'EINN', dest:'EGSS', path:['EINN','BEDRA','MALID','PEPOD','MADOG','BIG','EGSS'] },
  SNN_CDG: { origin:'EINN', dest:'LFPG', path:['EINN','BEDRA','IVALO','TAKAS','SOVAT','LFPG'] },
  SNN_FRA: { origin:'EINN', dest:'EDDF', path:['EINN','BEDRA','MALID','PEPOD','BCN','HON','TINAN','EDDF'] },
  SNN_JFK: { origin:'EINN', dest:'KJFK', path:['EINN','GAPLI','KESIX','MIMKU','KJFK'], oceanic:true },
  SNN_ORD: { origin:'EINN', dest:'KORD', path:['EINN','GAPLI','KESIX','MIMKU','KORD'], oceanic:true },
  SNN_BOS: { origin:'EINN', dest:'KBOS', path:['EINN','GAPLI','KESIX','MIMKU','KBOS'], oceanic:true },
  SNN_YYZ: { origin:'EINN', dest:'CYYZ', path:['EINN','GAPLI','KESIX','MIMKU','CYYZ'], oceanic:true },
  SNN_MAD: { origin:'EINN', dest:'LEMD', path:['EINN','BEDRA','IVALO','TAKAS','SOVAT','TOLNA','AMVAR','LEMD'] },
  SNN_BCN: { origin:'EINN', dest:'LEBL', path:['EINN','BEDRA','IVALO','TAKAS','SOVAT','TOLNA','AMVAR','LEBL'] },
  // ── KERRY DEPARTURES ──
  KIR_LHR: { origin:'EIKY', dest:'EGLL', path:['EIKY','BEDRA','MALID','PEPOD','ROSUN','DAWLY','AIRTN','BCN','BIG','OCKAM','EGLL'] },
  KIR_STN: { origin:'EIKY', dest:'EGSS', path:['EIKY','BEDRA','MALID','PEPOD','MADOG','BIG','EGSS'] },
  KIR_LGW: { origin:'EIKY', dest:'EGKK', path:['EIKY','BEDRA','PEPOD','ROSUN','BCN','SFD','EGKK'] },
  KIR_MAN: { origin:'EIKY', dest:'EGCC', path:['EIKY','BEDRA','MALID','BURAK','DOLIR','EGCC'] },
  KIR_CDG: { origin:'EIKY', dest:'LFPG', path:['EIKY','BEDRA','IVALO','TAKAS','SOVAT','LFPG'] },
  KIR_BCN: { origin:'EIKY', dest:'LEBL', path:['EIKY','BEDRA','IVALO','TAKAS','SOVAT','TOLNA','AMVAR','LEBL'] },
  // ── DONEGAL DEPARTURES ──
  DLY_DUB: { origin:'EIDL', dest:'EIDW', path:['EIDL','OTRIV','RATLO','DOLIR','BLACA','SANDY','EIDW'] },
  DLY_LHR: { origin:'EIDL', dest:'EGLL', path:['EIDL','OTRIV','BLACA','DOGAL','LIFFY','PEPOD','AIRTN','BCN','BIG','OCKAM','EGLL'] },
  DLY_MAN: { origin:'EIDL', dest:'EGCC', path:['EIDL','OTRIV','BLACA','DOLIR','EGCC'] },
  DLY_GLA: { origin:'EIDL', dest:'EGPF', path:['EIDL','OTRIV','RATLO','EGPF'] },
  DLY_EDI: { origin:'EIDL', dest:'EGPH', path:['EIDL','OTRIV','RATLO','EGPH'] },
  // ── WATERFORD DEPARTURES ──
  WAT_LHR: { origin:'EIWF', dest:'EGLL', path:['EIWF','BAGSO','PEPOD','ROSUN','DAWLY','AIRTN','BCN','BIG','OCKAM','EGLL'] },
  WAT_STN: { origin:'EIWF', dest:'EGSS', path:['EIWF','BAGSO','PEPOD','MADOG','BIG','EGSS'] },
  WAT_LGW: { origin:'EIWF', dest:'EGKK', path:['EIWF','BAGSO','BURAK','DAWLY','AIRTN','BCN','SFD','EGKK'] },
  WAT_MAN: { origin:'EIWF', dest:'EGCC', path:['EIWF','BAGSO','SANDY','DOLIR','EGCC'] },
  // ── CONNAUGHT (KNOCK) DEPARTURES ──
  NOC_DUB: { origin:'EINC', dest:'EIDW', path:['EINC','DOLIR','BLACA','SANDY','EIDW'] },
  NOC_LHR: { origin:'EINC', dest:'EGLL', path:['EINC','BLACA','DOGAL','PEPOD','AIRTN','BCN','BIG','OCKAM','EGLL'] },
  NOC_MAN: { origin:'EINC', dest:'EGCC', path:['EINC','DOLIR','EGCC'] },
  NOC_STN: { origin:'EINC', dest:'EGSS', path:['EINC','BLACA','DOGAL','MADOG','BIG','EGSS'] },
  NOC_CDG: { origin:'EINC', dest:'LFPG', path:['EINC','BLACA','BEDRA','IVALO','TAKAS','SOVAT','LFPG'] },
  NOC_BCN: { origin:'EINC', dest:'LEBL', path:['EINC','BLACA','BEDRA','IVALO','TAKAS','SOVAT','TOLNA','AMVAR','LEBL'] },
};

// ───────────────────────────────────────────────────────────
// AIRCRAFT PERFORMANCE DATABASE
// Based on real BADA-style performance parameters
// ───────────────────────────────────────────────────────────
const AIRCRAFT_TYPES = {
  // type: { name, wtc(wake turbulence), engines, pax, range_nm, cruise_alt, cruise_tas, climb_fpm, desc_fpm, mtow_kg }
  B738: { name:'Boeing 737-800',      wtc:'M', eng:2, pax:189, range:3115, cruiseAlt:35000, cruiseSpd:450, climbFpm:2200, descFpm:1800, mtow:79016,  fuel:'CFM56-7B', probability:0.42 },
  A320: { name:'Airbus A320-200',     wtc:'M', eng:2, pax:180, range:3300, cruiseAlt:35000, cruiseSpd:447, climbFpm:2400, descFpm:2000, mtow:77000,  fuel:'CFM56-5B', probability:0.20 },
  A319: { name:'Airbus A319-100',     wtc:'M', eng:2, pax:156, range:3750, cruiseAlt:33000, cruiseSpd:440, climbFpm:2200, descFpm:1800, mtow:75500,  fuel:'CFM56-5B', probability:0.12 },
  A321: { name:'Airbus A321-200',     wtc:'M', eng:2, pax:220, range:3200, cruiseAlt:37000, cruiseSpd:450, climbFpm:2000, descFpm:1600, mtow:93500,  fuel:'CFM56-5B', probability:0.08 },
  B77W: { name:'Boeing 777-300ER',    wtc:'H', eng:2, pax:396, range:7370, cruiseAlt:39000, cruiseSpd:498, climbFpm:1800, descFpm:1500, mtow:351534, fuel:'GE90-115B', probability:0.04 },
  A333: { name:'Airbus A330-300',     wtc:'H', eng:2, pax:335, range:6350, cruiseAlt:38000, cruiseSpd:488, climbFpm:1700, descFpm:1400, mtow:242000, fuel:'Trent 700', probability:0.04 },
  B789: { name:'Boeing 787-9',        wtc:'M', eng:2, pax:296, range:7635, cruiseAlt:40000, cruiseSpd:488, climbFpm:2000, descFpm:1600, mtow:254011, fuel:'Trent 1000',probability:0.04 },
  A35K: { name:'Airbus A350-900',     wtc:'H', eng:2, pax:369, range:8100, cruiseAlt:41000, cruiseSpd:493, climbFpm:2000, descFpm:1600, mtow:280000, fuel:'Trent XWB', probability:0.02 },
  AT76: { name:'ATR 72-600',          wtc:'M', eng:2, pax:70,  range:900,  cruiseAlt:20000, cruiseSpd:275, climbFpm:1200, descFpm:900,  mtow:23000,  fuel:'PW127M',   probability:0.03 },
  E190: { name:'Embraer E190',        wtc:'M', eng:2, pax:100, range:2450, cruiseAlt:37000, cruiseSpd:447, climbFpm:2200, descFpm:1800, mtow:51800,  fuel:'CF34-10E', probability:0.02 },
  C56X: { name:'Cessna Citation XLS', wtc:'L', eng:2, pax:9,   range:1900, cruiseAlt:41000, cruiseSpd:380, climbFpm:3000, descFpm:2000, mtow:9163,   fuel:'PW545C',   probability:0.01 },
};

// ───────────────────────────────────────────────────────────
// AIRLINES OPERATING IN IRELAND
// ───────────────────────────────────────────────────────────
const AIRLINES = [
  { icao:'EI',  iata:'EI',  name:'Aer Lingus',        country:'IE', fleet:['A320','A319','A321','A333','B789','A35K'] },
  { icao:'RYR', iata:'FR',  name:'Ryanair',            country:'IE', fleet:['B738'] },
  { icao:'BAW', iata:'BA',  name:'British Airways',    country:'GB', fleet:['B77W','A320','A319','A321','B789'] },
  { icao:'AFR', iata:'AF',  name:'Air France',         country:'FR', fleet:['A320','A321','A333','B789'] },
  { icao:'EZY', iata:'U2',  name:'easyJet',            country:'GB', fleet:['A320','A319'] },
  { icao:'DLH', iata:'LH',  name:'Lufthansa',          country:'DE', fleet:['A320','A321','A333','B789'] },
  { icao:'IBE', iata:'IB',  name:'Iberia',             country:'ES', fleet:['A321','A333'] },
  { icao:'VLG', iata:'VY',  name:'Vueling',            country:'ES', fleet:['A320','A319','A321'] },
  { icao:'AZA', iata:'AZ',  name:'ITA Airways',        country:'IT', fleet:['A320','A321'] },
  { icao:'AUA', iata:'OS',  name:'Austrian Airlines',  country:'AT', fleet:['A320','A319'] },
  { icao:'LOT', iata:'LO',  name:'LOT Polish',         country:'PL', fleet:['E190','B789'] },
  { icao:'SAS', iata:'SK',  name:'SAS',                country:'SE', fleet:['A320','A321'] },
  { icao:'KLM', iata:'KL',  name:'KLM',                country:'NL', fleet:['A320','E190'] },
  { icao:'TAP', iata:'TP',  name:'TAP Air Portugal',   country:'PT', fleet:['A320','A321'] },
  { icao:'BEL', iata:'SN',  name:'Brussels Airlines',  country:'BE', fleet:['A320','A319'] },
  { icao:'AAL', iata:'AA',  name:'American Airlines',  country:'US', fleet:['B789','B77W'] },
  { icao:'UAL', iata:'UA',  name:'United Airlines',    country:'US', fleet:['B789','B77W'] },
  { icao:'DAL', iata:'DL',  name:'Delta Air Lines',    country:'US', fleet:['A333','B789'] },
  { icao:'GLC', iata:'RE',  name:'Aer Arann',          country:'IE', fleet:['AT76'] },
  { icao:'STK', iata:'SY',  name:'Stobart Air',        country:'IE', fleet:['AT76'] },
];

// ───────────────────────────────────────────────────────────
// SECTOR BOUNDARIES
// ───────────────────────────────────────────────────────────
const SECTORS = {
  SHANNON_UPPER:  { name:'Shannon Upper Airspace', fl_min:245, fl_max:660, freq:132.150 },
  SHANNON_LOWER:  { name:'Shannon Lower Airspace', fl_min:0,   fl_max:245, freq:131.150 },
  LONDON_CONTROL: { name:'London Control',         fl_min:245, fl_max:660, freq:127.105 },
  DUBLIN_APP:     { name:'Dublin Approach',        fl_min:0,   fl_max:100, freq:119.550 },
  CORK_APP:       { name:'Cork Approach',          fl_min:0,   fl_max:100, freq:119.900 },
  SHANNON_APP:    { name:'Shannon Approach',       fl_min:0,   fl_max:100, freq:120.200 },
};

// ───────────────────────────────────────────────────────────
// AIRCRAFT CLASS
// ───────────────────────────────────────────────────────────
let _uidCounter = 0;

class Aircraft {
  constructor(config) {
    this.uid        = ++_uidCounter;
    this.callsign   = config.callsign;
    this.actype     = config.actype;
    this.perf       = AIRCRAFT_TYPES[config.actype] || AIRCRAFT_TYPES.B738;
    this.airline    = config.airline || '';
    this.airlineICAO= config.airlineICAO || '';
    this.origin     = config.origin;
    this.dest       = config.dest;
    this.route      = config.route || [];        // array of waypoint names
    this.routeIdx   = config.routeIdx || 0;
    this.isOceanic  = config.isOceanic || false;
    // Position
    this.lat        = config.lat;
    this.lon        = config.lon;
    this.alt        = config.alt;                // feet
    this.targetAlt  = config.targetAlt || config.alt;
    // Motion
    this.hdg        = config.hdg || 0;           // magnetic degrees
    this.targetHdg  = config.hdg || 0;
    this.trueHdg    = config.hdg || 0;
    this.spd        = config.spd || 300;         // knots GS
    this.targetSpd  = config.targetSpd || config.spd || 300;
    this.tas        = config.spd || 300;         // TAS (simplified = GS here)
    this.vs         = 0;                         // ft/min
    this.mach       = 0;
    // State
    this.squawk     = config.squawk || randomSqk();
    this.emergency  = false;
    this.holding    = false;
    this.handedOff  = false;
    this.atcHdg     = null;  // ATC override heading
    this.atcAlt     = null;  // ATC override altitude
    this.sector     = 'SHANNON_UPPER';
    // Trail for radar display
    this.trail      = [];
    // Metadata
    this.spawnTime  = 0;
    this.homeAirport= config.homeAirport || config.origin;
  }

  /** Current flight phase */
  get phase() {
    if (this.holding)                        return 'holding';
    if (this.alt < 1500 && this.vs < -100)  return 'approach';
    if (this.alt < this.targetAlt - 500)    return 'climb';
    if (this.alt > this.targetAlt + 500)    return 'descent';
    if (this.alt < 4000)                    return 'approach';
    return 'cruise';
  }

  /** Current sector based on altitude and position */
  get currentSector() {
    const fl = Math.round(this.alt / 100);
    if (fl > 245) return 'SHANNON_UPPER';
    if (this.lat < 52 && this.lon > -2) return 'LONDON_CONTROL';
    return 'SHANNON_LOWER';
  }

  /** Mach number (approx) */
  get machNumber() {
    // Speed of sound ≈ 295 kts at FL350
    // ISA: ~661 kt at sea level, ~573 kt at/above the tropopause (36,089 ft)
    const sos = this.alt >= 36089 ? 573 : 661 - this.alt * 0.00244;
    return (this.spd / sos).toFixed(2);
  }

  /** Distance (nm) still to fly along the route to the destination */
  remainingNm() {
    let nm = 0, lat = this.lat, lon = this.lon;
    for (let i = this.routeIdx + 1; i < this.route.length; i++) {
      const w = WAYPOINTS[this.route[i]];
      if (!w) continue;
      nm += distNm(lat, lon, w.lat, w.lon);
      lat = w.lat; lon = w.lon;
    }
    if (this.routeIdx >= this.route.length - 1) {
      const d = WAYPOINTS[this.dest];
      if (d) nm = distNm(this.lat, this.lon, d.lat, d.lon);
    }
    return nm;
  }

  /** True once the aircraft has reached its destination and is below 1,000 ft above the field */
  get hasLanded() {
    const d = WAYPOINTS[this.dest];
    if (!d) return false;
    const agl = this.alt - (d.elev || 0);
    const routeDone = this.route.length > 1 && this.routeIdx >= this.route.length - 1;
    return agl < 1000 && (routeDone || distNm(this.lat, this.lon, d.lat, d.lon) <= 5);
  }

  /**
   * Advance aircraft physics by dt seconds
   * @param {number} dt - seconds of simulation time
   */
  advance(dt) {
    this.spawnTime += dt;

    const routeDone = this.routeIdx >= this.route.length - 1;
    if (this.holding) {
      // Racetrack holding pattern — left-hand orbit (heading decreases)
      this.targetHdg = (this.hdg - 3 * dt + 360) % 360;
    } else if (!this.atcHdg) {
      // Fly toward next waypoint; once the final fix is reached keep steering at the
      // destination field so the aircraft cannot fly off and become a ghost
      const nxt = routeDone ? WAYPOINTS[this.dest] : WAYPOINTS[this.route[this.routeIdx + 1]];
      if (nxt) {
        // Scale longitude difference by cos(lat) so heading/distance are in equal-angle units
        const dx = (nxt.lon - this.lon) * Math.cos(this.lat * Math.PI / 180);
        const dy = nxt.lat - this.lat;
        this.targetHdg = (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360;
        const distDeg = Math.sqrt(dx * dx + dy * dy);
        // Capture radius varies with speed (~3nm for jet)
        const capRad = this.spd > 300 ? 0.10 : 0.06;
        if (!routeDone && distDeg < capRad) this.routeIdx++;
      }
    }

    // ── Descent planning ──
    // Follow a ~3° path (300 ft/nm) down to the destination field. A controller-assigned
    // altitude (atcAlt) always takes precedence.
    if (this.route.length > 1) {
      const destElev = (WAYPOINTS[this.dest] && WAYPOINTS[this.dest].elev) || 0;
      const remNm = this.remainingNm();
      if (this.atcAlt != null) {
        this.targetAlt = this.atcAlt;
      } else {
        const profile = destElev + remNm * 300;
        if (profile < this.targetAlt) this.targetAlt = Math.max(destElev, profile);
      }
      // Slow down for the approach (only ever reduces the target speed)
      if (remNm < 40 && this.alt < 12000) this.targetSpd = Math.min(this.targetSpd, remNm < 15 ? 180 : 250);
    }

    // ── Turn ──
    let hdgErr = ((this.targetHdg - this.hdg + 540) % 360) - 180;
    const bankRate = 3.0; // deg/sec (standard rate turn ≈ 3°/s)
    if (Math.abs(hdgErr) > 0.3) {
      this.hdg = (this.hdg + Math.sign(hdgErr) * Math.min(bankRate * dt, Math.abs(hdgErr)) + 360) % 360;
    }

    // ── Altitude ──
    const altErr = this.targetAlt - this.alt;
    if (Math.abs(altErr) > 50) {
      const vsMax = altErr > 0 ? this.perf.climbFpm : -this.perf.descFpm;
      const vsCapped = Math.sign(altErr) * Math.min(Math.abs(vsMax), Math.abs(altErr) * 60);
      this.vs = vsCapped;
      this.alt = Math.max(0, this.alt + this.vs * dt / 60);
    } else {
      this.vs = 0;
    }

    // ── Speed ──
    const spdErr = this.targetSpd - this.spd;
    if (Math.abs(spdErr) > 1) {
      // ~2 kt/s acceleration (was effectively 0.07 kt/s due to a stray /60)
      this.spd += Math.sign(spdErr) * Math.min(2 * dt, Math.abs(spdErr));
    }
    this.mach = parseFloat(this.machNumber);

    // ── Position update ──
    // 1 kt = 1 nm/hr = 1/3600 nm/s
    // 1 nm ≈ 1/60 degree latitude
    const spdDegPerSec = (this.spd / 3600) / 60; // degrees/sec
    const hdgRad = this.hdg * Math.PI / 180;
    this.lat += Math.cos(hdgRad) * spdDegPerSec * dt;
    this.lon += Math.sin(hdgRad) * spdDegPerSec * dt / Math.cos(this.lat * Math.PI / 180);

    // ── Trail ──
    // Store position every ~6 ticks for radar afterglow
    this._trailTick = (this._trailTick || 0) + 1;
    if (this._trailTick % 6 === 0 || this.trail.length === 0) {
      this.trail.push({ lat: this.lat, lon: this.lon, ts: Date.now() });
      if (this.trail.length > 12) this.trail.shift();
    }
  }

  /** Serialise for JSON output (Pi display, logging, etc) */
  toJSON() {
    return {
      callsign:  this.callsign,
      actype:    this.actype,
      airline:   this.airline,
      origin:    this.origin,
      dest:      this.dest,
      lat:       parseFloat(this.lat.toFixed(4)),
      lon:       parseFloat(this.lon.toFixed(4)),
      alt:       Math.round(this.alt),
      fl:        'FL' + Math.round(this.alt / 100).toString().padStart(3, '0'),
      hdg:       Math.round(this.hdg),
      spd:       Math.round(this.spd),
      vs:        Math.round(this.vs),
      mach:      this.mach,
      squawk:    this.squawk,
      phase:     this.phase,
      sector:    this.currentSector,
      emergency: this.emergency,
      holding:   this.holding,
      handedOff: this.handedOff,
      routeIdx:  this.routeIdx,
      route:     this.route,
      waypoint:  this.route[this.routeIdx] || null,
      nextWP:    this.route[this.routeIdx + 1] || null,
    };
  }
}

// ───────────────────────────────────────────────────────────
// HELPERS
// ───────────────────────────────────────────────────────────
function randomSqk() {
  // Squawk digits are octal (0-7); avoid reserved emergency codes
  let sq;
  do {
    sq = '';
    for (let i = 0; i < 4; i++) sq += Math.floor(Math.random() * 8);
  } while (['7500', '7600', '7700', '0000'].includes(sq));
  return sq;
}

function pickACType() {
  let r = Math.random(), cum = 0;
  for (const [key, ac] of Object.entries(AIRCRAFT_TYPES)) {
    cum += ac.probability;
    if (r < cum) return key;
  }
  return 'B738';
}

function pickAirlineForType(actype) {
  const matching = AIRLINES.filter(a => a.fleet.includes(actype));
  return matching.length ? matching[Math.floor(Math.random() * matching.length)] : AIRLINES[0];
}

let _csCounters = {};
function genCallsign(icao) {
  _csCounters[icao] = (_csCounters[icao] || 100) + Math.floor(Math.random() * 4) + 1;
  return icao + _csCounters[icao];
}

function bearing(lat1, lon1, lat2, lon2) {
  const dy = (lon2 - lon1) * Math.cos(lat1 * Math.PI / 180), dx = lat2 - lat1;
  return (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
}

function distNm(lat1, lon1, lat2, lon2) {
  const dx = (lon2 - lon1) * Math.cos(lat1 * Math.PI / 180) * 60;
  const dy = (lat2 - lat1) * 60;
  return Math.sqrt(dx * dx + dy * dy);
}

// ───────────────────────────────────────────────────────────
// COMMS ENGINE
// ───────────────────────────────────────────────────────────
class CommsEngine {
  /**
   * @param {function(function, number)} [schedule] - schedule(fn, delayMs). ATCEngine passes a
   *   sim-time scheduler so readbacks follow the sim clock (and pause with it); falls back to setTimeout.
   */
  constructor(schedule) {
    this._handlers = [];
    this._schedule = schedule || ((fn, ms) => setTimeout(fn, ms));
  }

  on(event, fn) { this._handlers.push({ event, fn }); return this; }

  emit(type, msg) {
    this._handlers.forEach(h => { if (h.event === type || h.event === '*') h.fn(msg); });
  }

  /**
   * Broadcast an ATC instruction with pilot readback
   * @param {Aircraft} ac
   * @param {string} text - ATC message
   * @param {string} readback - Pilot response
   * @param {number} delayMs
   */
  atcMsg(ac, text, readback, delayMs = 1200) {
    const sector = SECTORS[ac.currentSector];
    this.emit('comms', { type: 'atc', from: sector ? sector.name : 'SHANWICK CTR', to: ac.callsign, text, time: Date.now() });
    this._schedule(() => {
      this.emit('comms', { type: 'pilot', from: ac.callsign, to: 'ATC', text: readback, time: Date.now() });
    }, delayMs + Math.random() * 500);
  }

  sysMsg(text) {
    this.emit('comms', { type: 'system', from: 'SYSTEM', text, time: Date.now() });
  }
}

// ───────────────────────────────────────────────────────────
// ATC ENGINE — main class
// ───────────────────────────────────────────────────────────
class ATCEngine {
  constructor(opts = {}) {
    this.opts   = opts;
    this.fleet  = [];
    // Pending actions run on sim time (not wall-clock setTimeout), so they pause with the
    // sim and scale with simSpeed. Delays are given in sim milliseconds.
    this._simElapsed = 0;
    this._pending = [];
    this.comms  = new CommsEngine((fn, ms) => this._schedule(fn, ms));
    this.landed = 0;
    this.time   = opts.startTime || 7 * 3600; // seconds since midnight UTC
    this.wind   = { dir: 240, spd: 12 };
    this.qnh    = 1013;
    this._tick  = 0;
    this._lastAutoComm = 0;
    this._eventHandlers = {};
    this._spawned = false;
  }

  /** Register event listener */
  on(event, fn) { this.comms.on(event, fn); return this; }

  /** Start the engine — populate initial fleet */
  start() {
    if (this._spawned) return;
    this._spawned = true;
    this._populateFleet();
    this.comms.sysMsg(`Irish ATC Engine started. Fleet: ${this.fleet.length} aircraft. Time: ${this._timeStr()}`);
    this.comms.sysMsg(`Airports online: EIDW, EICK, EINN, EIDL, EIWF, EIKY, EINC`);
    this.comms.emit('comms', { type: 'atc', from: 'SHANWICK CTR', text: 'All stations, Shanwick Control. QNH ' + this.qnh + '. Active airports EIDW, EICK, EINN.', time: Date.now() });
  }

  /**
   * Advance simulation by dt seconds — call from your render/timer loop
   * @param {number} dt - real seconds elapsed
   * @param {number} simSpeed - multiplier (default 1)
   */
  tick(dt, simSpeed = 1) {
    const dtSim = dt * simSpeed;
    this.time += dtSim;
    if (this.time >= 86400) { this.time -= 86400; this._lastAutoComm = 0; }
    this._tick++;

    // Run any instructions / readbacks that are due on the sim clock
    this._simElapsed += dtSim;
    if (this._pending.length) {
      const due = this._pending.filter(p => p.at <= this._simElapsed);
      this._pending = this._pending.filter(p => p.at > this._simElapsed);
      due.sort((a, b) => a.at - b.at).forEach(p => p.fn());
    }

    // Advance all aircraft (in steps of at most 2 s so large dt / simSpeed stays stable)
    const nSteps = Math.max(1, Math.ceil(dtSim / 2));
    for (let i = 0; i < nSteps; i++) this.fleet.forEach(ac => ac.advance(dtSim / nSteps));

    // Remove aircraft that have landed (route complete and below 1,000 ft above the field)
    this.fleet = this.fleet.filter(ac => {
      if (!ac.hasLanded) return true;
      this.landed++;
      this.comms.emit('comms', { type: 'pilot', from: ac.callsign, to: 'ATC', text: `${ac.callsign} landed ${ac.dest}, vacating runway.`, time: Date.now() });
      this.comms.emit('landed', ac.toJSON());
      return false;
    });

    // Vary wind
    if (this._tick % 180 === 0) this._varyWind();

    // Auto comms
    if (this.time - this._lastAutoComm > 40) this._autoComm();

    // Emit state every tick
    this.comms.emit('tick', { time: this.time, timeStr: this._timeStr(), fleet: this.fleet.map(a => a.toJSON()), wind: this.wind, qnh: this.qnh });
  }

  /** Run fn after delayMs of simulation time (processed in tick) */
  _schedule(fn, delayMs) {
    this._pending.push({ at: this._simElapsed + delayMs / 1000, fn });
  }

  // ─── ATC INSTRUCTIONS ───────────────────────────────────

  /** Issue heading instruction */
  assignHeading(callsign, hdgDeg) {
    const ac = this._find(callsign);
    if (!ac) return false;
    const h = Math.round(hdgDeg).toString().padStart(3, '0');
    this.comms.atcMsg(ac,
      `${callsign}, turn heading ${h} for traffic.`,
      `Heading ${h}, ${callsign}.`
    );
    this._schedule(() => { ac.targetHdg = hdgDeg; ac.atcHdg = hdgDeg; }, 1500);
    return true;
  }

  /** Issue altitude instruction */
  assignAltitude(callsign, altFt) {
    const ac = this._find(callsign);
    if (!ac) return false;
    const fl = 'FL' + Math.round(altFt / 100).toString().padStart(3, '0');
    const verb = altFt > ac.alt ? 'climb' : 'descend';
    this.comms.atcMsg(ac,
      `${callsign}, ${verb} ${fl}, QNH ${this.qnh}.`,
      `${fl}, ${callsign}.`
    );
    this._schedule(() => { ac.targetAlt = altFt; ac.atcAlt = altFt; }, 1200);
    return true;
  }

  /** Issue speed instruction */
  assignSpeed(callsign, spdKt) {
    const ac = this._find(callsign);
    if (!ac) return false;
    this.comms.atcMsg(ac,
      `${callsign}, speed ${spdKt} knots.`,
      `Speed ${spdKt}, ${callsign}.`
    );
    this._schedule(() => { ac.targetSpd = spdKt; }, 1100);
    return true;
  }

  /** Place aircraft in holding pattern */
  holdAircraft(callsign, hold = true) {
    const ac = this._find(callsign);
    if (!ac) return false;
    ac.holding = hold;
    if (!hold) ac.atcHdg = null; // resume own navigation
    if (hold) {
      this.comms.atcMsg(ac,
        `${callsign}, hold present position, left-hand orbit, expect onward clearance.`,
        `Holding, ${callsign}.`
      );
    } else {
      this.comms.atcMsg(ac,
        `${callsign}, cleared to continue on route.`,
        `Continuing, ${callsign}.`
      );
    }
    return true;
  }

  /** Hand off aircraft to next sector */
  handoffAircraft(callsign) {
    const ac = this._find(callsign);
    if (!ac) return false;
    ac.handedOff = true;
    const nextSector = ac.lon > -3 ? 'London Control 127.105' : 'Brest Control 131.300';
    this.comms.atcMsg(ac,
      `${callsign}, contact ${nextSector}. Good day.`,
      `Good day, ${callsign}.`
    );
    return true;
  }

  /** Declare emergency on aircraft */
  declareEmergency(callsign) {
    const ac = this._find(callsign);
    if (!ac) return false;
    ac.emergency = true;
    ac.squawk = '7700';
    this.comms.emit('comms', {
      type: 'pilot', from: callsign,
      text: `MAYDAY MAYDAY MAYDAY, ${callsign}, declaring emergency, request immediate assistance.`,
      time: Date.now()
    });
    // ATC response
    const nearest = this._nearestAirport(ac);
    this._schedule(() => {
      this.comms.emit('comms', {
        type: 'atc', from: 'SHANWICK CTR',
        text: `${callsign}, MAYDAY acknowledged. All traffic clear. Nearest airport ${nearest.icao} bearing ${Math.round(bearing(ac.lat, ac.lon, nearest.lat, nearest.lon))}°, ${Math.round(distNm(ac.lat, ac.lon, nearest.lat, nearest.lon))} nm. Squawk 7700.`,
        time: Date.now()
      });
      ac.atcAlt = null; ac.targetAlt = 8000;
    }, 1000);
    return true;
  }

  // ─── QUERIES ────────────────────────────────────────────

  /** Get all aircraft as JSON array */
  getFleet() { return this.fleet.map(a => a.toJSON()); }

  /** Get aircraft by callsign */
  getAircraft(callsign) {
    const ac = this._find(callsign);
    return ac ? ac.toJSON() : null;
  }

  /** Get all aircraft near an airport (nm radius) */
  getAircraftNear(airportIcao, radiusNm = 50) {
    const ap = AIRPORTS[airportIcao];
    if (!ap) return [];
    return this.fleet
      .filter(ac => distNm(ac.lat, ac.lon, ap.lat, ap.lon) <= radiusNm)
      .map(a => a.toJSON());
  }

  /** Get departures for an airport */
  getDepartures(airportIcao) {
    return this.fleet.filter(ac => ac.origin === airportIcao).map(a => a.toJSON());
  }

  /** Get arrivals for an airport */
  getArrivals(airportIcao) {
    return this.fleet.filter(ac => ac.dest === airportIcao && (ac.phase === 'descent' || ac.phase === 'approach')).map(a => a.toJSON());
  }

  /** Current sim time as HH:MM:SS */
  getTime() { return this._timeStr(); }

  // ─── PRIVATE ────────────────────────────────────────────

  _find(cs) { return this.fleet.find(a => a.callsign === cs) || null; }

  _timeStr() {
    const h = Math.floor(this.time / 3600) % 24;
    const m = Math.floor((this.time % 3600) / 60);
    const s = Math.floor(this.time % 60);
    return `${h.toString().padStart(2,'0')}:${m.toString().padStart(2,'0')}:${s.toString().padStart(2,'0')}Z`;
  }

  _populateFleet() {
    // Spawn one aircraft per route, randomised start position
    Object.entries(ROUTES).forEach(([key, route]) => {
      const ac = this._spawnFromRoute(route);
      if (ac) this.fleet.push(ac);
    });
    // Add a few extra duplicates for busy routes
    ['DUB_LHR','DUB_STN','DUB_MAN','DUB_LGW','ORK_LHR','SNN_JFK'].forEach(k => {
      const ac = this._spawnFromRoute(ROUTES[k]);
      if (ac) this.fleet.push(ac);
    });
  }

  _spawnFromRoute(route) {
    const path = route.path;
    if (!path || path.length < 2) return null;
    const actype = pickACType();
    const al = pickAirlineForType(actype);
    const cs = genCallsign(al.icao);
    const perf = AIRCRAFT_TYPES[actype];
    // Randomise start position along route
    const startIdx = Math.min(Math.floor(Math.random() * (path.length - 1)), path.length - 2);
    const startWP = WAYPOINTS[path[startIdx]];
    if (!startWP) return null;
    // Determine realistic altitude for position along route
    const progress = startIdx / (path.length - 1);
    let tAlt = perf.cruiseAlt;
    let curAlt;
    if (progress < 0.1) {
      curAlt = 3000 + Math.random() * 5000; tAlt = perf.cruiseAlt;  // departing
    } else if (progress > 0.85) {
      curAlt = 8000 + Math.random() * 6000; tAlt = 3000;            // arriving
    } else {
      curAlt = perf.cruiseAlt + (Math.random() - 0.5) * 2000;      // cruise
      tAlt = perf.cruiseAlt;
    }
    const ac = new Aircraft({
      callsign: cs, actype, airline: al.name, airlineICAO: al.icao,
      origin: route.origin, dest: route.dest,
      lat: startWP.lat + (Math.random() - 0.5) * 0.08,
      lon: startWP.lon + (Math.random() - 0.5) * 0.08,
      alt: curAlt, targetAlt: tAlt,
      spd: progress < 0.1 ? 220 : perf.cruiseSpd,
      targetSpd: perf.cruiseSpd,
      route: path, routeIdx: startIdx,
      homeAirport: route.origin,
      isOceanic: !!route.oceanic,
    });
    return ac;
  }

  _nearestAirport(ac) {
    let best = Object.values(AIRPORTS)[0], bestD = Infinity;
    Object.values(AIRPORTS).forEach(ap => {
      const d = distNm(ac.lat, ac.lon, ap.lat, ap.lon);
      if (d < bestD) { bestD = d; best = ap; }
    });
    return best;
  }

  _varyWind() {
    this.wind.dir  = ((this.wind.dir + (Math.random() - 0.5) * 15) + 360) % 360;
    this.wind.spd  = Math.max(5, Math.min(40, this.wind.spd + (Math.random() - 0.5) * 4));
    if (Math.random() < 0.05) this.qnh = Math.round(995 + Math.random() * 30);
  }

  _autoComm() {
    this._lastAutoComm = this.time;
    if (this.fleet.length === 0) return;
    const ac = this.fleet[Math.floor(Math.random() * this.fleet.length)];
    const phrases = [
      [`${ac.callsign}, Shannon Control, identified. Continue on route.`,   `Roger, ${ac.callsign}.`],
      [`${ac.callsign}, confirm your FL?`,                                    `FL${Math.round(ac.alt/100).toString().padStart(3,'0')}, ${ac.callsign}.`],
      [`${ac.callsign}, traffic 11 o'clock, 15 miles, opposite direction.`,  `Looking, ${ac.callsign}.`],
      [`${ac.callsign}, wind ${Math.round(this.wind.dir)}/${Math.round(this.wind.spd)}kt.`, `Copied, ${ac.callsign}.`],
      [`${ac.callsign}, expect direct ${ac.route[Math.min(ac.routeIdx+2,ac.route.length-1)]||ac.dest}.`, `Wilco, ${ac.callsign}.`],
    ];
    const [atcText, pilotText] = phrases[Math.floor(Math.random() * phrases.length)];
    this.comms.atcMsg(ac, atcText, pilotText, 1000 + Math.random() * 1000);
  }
}

// ───────────────────────────────────────────────────────────
// EXPORTS
// ───────────────────────────────────────────────────────────
if (typeof module !== 'undefined' && module.exports) {
  // Node.js / CommonJS
  module.exports = { ATCEngine, Aircraft, AIRPORTS, WAYPOINTS, ROUTES, AIRCRAFT_TYPES, AIRLINES, SECTORS };
} else if (typeof window !== 'undefined') {
  // Browser global
  window.ATCEngine  = ATCEngine;
  window.AIRPORTS   = AIRPORTS;
  window.WAYPOINTS  = WAYPOINTS;
  window.ROUTES     = ROUTES;
  window.AIRCRAFT_TYPES = AIRCRAFT_TYPES;
  window.AIRLINES   = AIRLINES;
}
