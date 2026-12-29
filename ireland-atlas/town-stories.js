'use strict';
/* What happened to my town? This file works out the stories; town.js shows them.
   Every sentence is built from the Atlas's own data. Where the data is thin it says less, never more. */

function createTownStories({ stations, lines, trams, luas, wrecks, plants, centres, towns }, THIS_YEAR) {
  const km = (a, b, c, d) => Math.hypot((a - c) * 111.2, (b - d) * 111.32 * Math.cos((a + c) / 2 * Math.PI / 180));
  const from = town => p => km(town.lat, town.lng, p.lat, p.lng);
  const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  const say = n => WORDS[n] ?? Math.round(n).toLocaleString('en-IE'), cap = s => s[0].toUpperCase() + s.slice(1);
  const far = d => d < 1.5 ? 'about 1 km' : `about ${Math.round(d)} km`;
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const tidy = s => s.name.replace(/\s*\([^)]*\)$/, '');
  const lineFar = (town, pts) => {                                      // km from the town to the nearest point along a line
    const kx = 111.32 * Math.cos(town.lat * Math.PI / 180); let best = Infinity;
    for (let i = 1; i < pts.length; i++) {
      const ax = (pts[i - 1][1] - town.lng) * kx, ay = (pts[i - 1][0] - town.lat) * 111.2, dx = (pts[i][1] - town.lng) * kx - ax, dy = (pts[i][0] - town.lat) * 111.2 - ay, l = dx * dx + dy * dy;
      const k = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0; best = Math.min(best, Math.hypot(ax + k * dx, ay + k * dy));
    }
    return best;
  };

  // Heritage lines are a day out, not a train service: keep only the years before one closed the first time
  const HERITAGE = /preservation|county down railway|gaeltachta|causeway|suir valley/i, preserved = s => HERITAGE.test(s.company || '') || s.name === 'Stradbally';
  const steamers = stations.filter(s => s.open && preserved(s));
  stations = stations.filter(s => !steamers.includes(s)).concat(steamers.filter(s => s.gaps?.length && s.opened < s.gaps[0][0]).map(s => ({ ...s, open: false, closed: s.gaps[0][0], gaps: null })));

  // The Luas opened in stages (Transport Infrastructure Ireland)
  const STAGE = { 2009: ["George's Dock", 'Mayor Square - NCI', 'Spencer Dock', 'The Point'], 2010: ['Central Park', 'Glencairn', 'The Gallops', 'Leopardstown Valley', 'Ballyogan Wood', 'Carrickmines', 'Laughanstown', 'Cherrywood', "Bride's Glen"],
    2011: ['Fettercairn', 'Cheeverstown', 'Citywest Campus', 'Fortunestown', 'Saggart'], 2017: ['Dawson', 'Westmoreland', 'Trinity', "O'Connell - GPO", "O'Connell Upper", 'Marlborough', 'Parnell', 'Dominick', 'Broadstone - University', 'Grangegorman', 'Phibsborough', 'Cabra', 'Broombridge'] };
  luas = luas.map(s => ({ ...s, opened: +(Object.entries(STAGE).find(([, names]) => names.includes(s.name)) || [2004])[0] }));

  // The years trains called at a station: [from, to] pairs, where Infinity is still open. null: a year is missing
  function served(s) {
    if (s.opened == null || (s.closed == null && !s.open)) return null;
    const out = []; let at = s.opened;
    for (const [shut, back] of s.gaps || []) { if (shut > at) out.push([at, shut]); at = back; }
    out.push([at, s.closed ?? Infinity]); return out;
  }
  const join = spans => {
    const out = [];
    for (const [a, b] of spans.sort((p, q) => p[0] - q[0])) { const l = out[out.length - 1]; if (l && a <= l[1] + 1) l[1] = Math.max(l[1], b); else out.push([a, b]); }
    return out;
  };
  stations = stations.filter(s => s.opened == null || s.opened !== s.closed);          // shut within the year: too brief to build a story on

  function rail(town) {
    const name = town.name, d = from(town), reach = town.people > 60000 ? 4 : 1.7, plain = t => t.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '');
    const own = o => o.d <= 5 && (plain(o.s.name) + ' ').startsWith(plain(name) + ' ');               // a town's own station can be a walk away
    const all = stations.map(s => ({ s, d: d(s), years: served(s) })).sort((a, b) => a.d - b.d);
    const near = all.filter(o => o.d <= reach || own(o)), known = near.filter(o => o.years), vague = near.length > known.length;
    const openNow = all.find(o => o.s.open), track = Math.min(...lines.filter(l => !l.replaced).map(l => lineFar(town, l.pts)));
    const day = steamers.some(s => d(s) <= reach) ? 'A heritage railway runs here now. ' : '';
    const today = openNow && `${day}The nearest trains now stop at ${tidy(openNow.s)}, ${far(openNow.d)} away.`;
    if (known.length) {
      const spans = join(known.flatMap(o => o.years));
      // The station we know about isn't always the first: where the line itself came to a town sooner, go by the line
      const came = Math.min(...lines.filter(l => l.opened < spans[0][0] - 1 && lineFar(town, l.pts) <= (town.people > 60000 ? 2.5 : town.people > 5000 ? 1.7 : 1)).map(l => l.opened)), sooner = came < Infinity, byLine = sooner && town.people > 5000;
      if (byLine) spans[0][0] = came;
      const first = spans[0][0], end = spans[spans.length - 1][1], story = { kind: 'rail', bars: spans.map(([a, b]) => ({ a, b, label: 'Trains', on: b === Infinity })), stops: known.map(o => o.s) };
      const count = known.length, many = count > 2 ? `${cap(say(count))} stations have opened in and around ${name} over the years. ` : '';
      if (end === Infinity) {
        const gap = spans.length > 1 && spans.slice(1).map((s, i) => [spans[i][1], s[0]]).sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0];
        if (gap && gap[1] - gap[0] >= 10) return { ...story, score: 80 + Math.min(12, (gap[1] - gap[0]) / 5), head: `${name} went ${say(gap[1] - gap[0])} years without a train.`, text: `Trains first came in ${first}. They stopped calling in ${gap[0]} and came back in ${gap[1]}.` };
        const left = known.filter(o => o.s.open).length;
        if (first === 1834) return { ...story, score: 96, head: name === 'Dublin' ? 'Ireland’s railways began in Dublin.' : `${name} was on Ireland’s first railway.`, text: 'The line from Dublin to Kingstown, now Dún Laoghaire, opened in December 1834. Trains still run on the same route.' };
        if (count - left >= 3 && !vague) return { ...story, score: 72, head: `${name} has lost ${say(count - left)} stations.`, text: `${cap(say(count))} have opened in and around ${name} since ${first}. ${left === 1 ? 'One is' : cap(say(left)) + ' are'} still open.` };
        return { ...story, score: 58, head: `${name} has had trains since ${first}.`, text: `That is ${say(THIS_YEAR - first)} years. ` + (left > 1 ? `${cap(say(left))} stations are open in and around ${name} today.` : `${tidy(known.find(o => o.s.open).s)} station is still open.`) };
      }
      if (vague) return { ...story, score: 50, head: `${name} once had a railway.`, text: `The first station here opened in ${first}. The Atlas doesn’t have every closing year. ${today}` };
      const ran = Math.max(1, spans.reduce((n, [a, b]) => n + b - a, 0)), since = THIS_YEAR - end;
      const where = byLine ? 'The railway' : count === 1 ? 'The station' : 'The first station', shut = byLine ? `came in ${first}, and the last station closed in ${end}` : count === 1 ? `opened in ${first} and closed in ${end}` : `opened in ${first}, and the last closed in ${end}`;
      if (ran === 1) return { ...story, score: 88, head: `${name} had trains for about a year.`, text: `${where} ${shut}. ${today}` };
      if (ran <= 60 && (byLine || !sooner)) return { ...story, score: 90 + (60 - ran) / 8, head: `${name} had a railway for just ${say(ran)} years.`, text: `${where} ${shut}. ${today}` };
      return { ...story, score: 74 + Math.min(14, since / 8), head: `${name} lost its trains ${say(since)} years ago.`, text: `${where} ${shut}. ${many}${today}` };
    }
    if (vague) return { kind: 'rail', score: 40, head: `${name} once had a station.`, text: `The Atlas doesn’t have the years it was open. ${today}`, stops: near.map(o => o.s) };
    const minor = o => /crossing|siding|platform/i.test(o.s.name);
    let close = all.find(o => o.years); if (!close) return null;
    const halt = minor(close); if (halt) close = all.find(o => o.years && !minor(o));
    const span = close.years, a = span[0][0], b = span[span.length - 1][1], stop = tidy(close.s), when = b === Infinity ? `Trains still stop there today.` : `It opened in ${a} and closed in ${b}. ${today}`;
    if (close.d >= 6 && track >= 4) return { kind: 'rail', never: true, score: 66 + Math.min(20, close.d / 2), head: `The railway never came to ${name}.`, text: `${halt ? 'The nearest full station was' : 'The closest it got was'} ${stop}, ${far(close.d)} away. ${when}`, stops: [close.s] };
    return { kind: 'rail', score: b === Infinity ? 45 : 60, head: b === Infinity ? `The nearest trains to ${name} stop ${far(close.d).replace('about ', '')} away.` : `${name} once had a station ${far(close.d).replace('about ', '')} away.`, text: b === Infinity ? `${stop} station opened in ${a}, and trains still stop there today.` : `That was ${stop}. ${when}`, stops: [close.s] };
  }

  const STEAM = t => (t.opened === 1888 && t.closed === 1932) || (t.opened === 1895 && t.closed === 1927);
  function tram(town) {                                                  // the Dublin area only: that is where the Atlas has tram maps
    const name = town.name, old = trams.filter(t => t.opened && t.closed && t.pts.length > 1 && !/guinness|alexandra/i.test(t.name + t.operator)).map(t => ({ t, d: lineFar(town, t.pts) })).filter(o => o.d <= 1.2);
    const stops = luas.map(s => ({ s, d: from(town)(s) })).filter(o => o.d <= 1.5 && o.s.opened).sort((a, b) => a.s.opened - b.s.opened);
    const start = Math.min(...old.map(o => o.t.opened)), end = Math.max(...old.map(o => o.t.closed)), steam = old.length && old.every(o => STEAM(o.t));
    const what = steam ? 'The Dublin to Blessington steam tram' : 'Trams', bars = [], label = steam ? 'Steam tram' : 'Trams';
    if (old.length) bars.push({ a: start, b: end, label });
    if (stops.length) bars.push({ a: stops[0].s.opened, b: Infinity, label: 'Luas', on: true });
    const base = { kind: 'tram', bars, tramLines: old.map(o => o.t), luasStops: stops.map(o => o.s) };
    if (old.length && stops.length) return { ...base, score: 95, head: `${name} waited ${stops[0].s.opened - end} years for a tram.`, text: `${what} ran ${steam ? 'nearby' : 'here'} from ${start} to ${end}. The next one was the Luas, in ${stops[0].s.opened}.` };
    if (old.length) return { ...base, score: 78, head: `${name} lost its tram${steam ? '' : 's'} ${THIS_YEAR - end} years ago.`, text: `${what} ran ${steam ? 'past here' : 'here'} from ${start} to ${end}. No tram has come since.` };
    if (stops.length) return { ...base, score: 62, head: `The Luas reached ${name} in ${stops[0].s.opened}.`, text: `${stops.length === 1 ? 'One stop is' : cap(say(stops.length)) + ' stops are'} within a short walk or cycle of the centre today.` };
    return null;
  }

  function ships(town) {
    const R = 10, d = from(town), near = wrecks.filter(w => d(w) <= R); if (near.length < 4) return null;
    const named = near.filter(w => w.year && w.name).sort((a, b) => a.year - b.year), dated = near.filter(w => w.year).sort((a, b) => a.year - b.year), byYear = {};
    for (const w of dated) byYear[w.year] = (byYear[w.year] || 0) + 1;
    const worst = Object.entries(byYear).sort((a, b) => b[1] - a[1])[0], old = named[0], last = named[named.length - 1];
    const nameless = near.filter(w => !w.name).length, label = w => w.name.replace(/^the /i, '').replace(/\s*\([^)]*\)$/, '');
    const text = nameless === near.length ? 'None of them has a name on the national record.' : nameless > near.length * .7 ? `${cap(say(nameless))} of them have no name on the national record.` : [old && last.year > old.year ? `The oldest with a name is the ${label(old)}, lost in ${old.year}, and the latest is the ${label(last)}, in ${last.year}.` : '', worst && worst[1] >= 4 ? `The worst year was ${worst[0]}, with ${say(worst[1])}.` : ''].filter(Boolean).join(' ');
    return { kind: 'wrecks', score: 52 + Math.min(36, near.length / 3), head: `${cap(say(near.length))} wrecks lie within ${R} km of ${town.name}.`, text: text || 'They are on the national record of shipwrecks.', spots: near.map(w => ({ lat: w.lat, lng: w.lng, colour: 'lost' })), radius: R, key: [['lost', 'Recorded shipwreck']] };
  }

  const GROUPS = { wind: ['wind farm', 'wind farms', 'turn'], solar: ['solar farm', 'solar farms', 'stand'], gas: ['gas or oil power station', 'gas or oil power stations', 'stand'] };
  function data(town) {
    const R = 8, d = from(town), near = centres.filter(c => c.status === 'operational' && d(c) <= R); if (near.length < 2) return null;
    const gas = plants.filter(p => p.kind === 'gas' && !p.closed && d(p) <= R), mw = gas.filter(p => p.mw).reduce((n, p) => n + p.mw, 0);
    return { kind: 'data', score: 64 + near.length * 2, head: `${cap(say(near.length))} data centres stand within ${R} km.`, text: `That is ${near.length} of the ${centres.filter(c => c.status === 'operational').length} running ones on this map.` + (gas.length ? ` ${gas.length === 1 ? 'A gas power station stands' : cap(say(gas.length)) + ' gas power stations stand'} nearby too${mw ? `, about ${Math.round(mw / 10) * 10} megawatts${gas.length > 1 ? ' together' : ''}` : ''}.` : ''),
      spots: [...near.map(c => ({ lat: c.lat, lng: c.lng, colour: 'centre', square: true })), ...gas.map(p => ({ lat: p.lat, lng: p.lng, colour: 'gas' }))], radius: R, key: [['centre', 'Data centre'], ...(gas.length ? [['gas', 'Gas power station']] : [])] };
  }
  function power(town) {
    const R = 10, d = from(town), near = plants.filter(p => !p.closed && !(p.opened > THIS_YEAR) && d(p) <= R), of = k => near.filter(p => p.kind === k), wind = of('wind'), sun = of('solar'), spots = near.filter(p => p.kind !== 'battery').map(p => ({ lat: p.lat, lng: p.lng, colour: p.kind }));
    const big = near.filter(p => ['gas', 'coal', 'hydro', 'sea'].includes(p.kind) && p.mw >= 100 && p.name).sort((a, b) => b.mw - a.mw)[0], mw = l => l.reduce((n, p) => n + (p.mw || 0), 0);
    const shut = plants.filter(p => p.closed && p.name && p.mw >= 40 && d(p) <= R).sort((a, b) => b.closed - a.closed)[0];
    const key = [...new Set(spots.map(s => s.colour))].map(k => [k, { wind: 'Wind', solar: 'Solar', gas: 'Gas and oil', coal: 'Coal and peat', hydro: 'Hydro', sea: 'Sea', bio: 'Bioenergy and waste' }[k]]);
    const base = { kind: 'power', spots, radius: R, key }, title = p => p.name.replace(/\s*\([^)]*\)/g, '').replace(/(\s+gas)?\s*(power |generating )?(station|plant)$/i, '');
    const again = shut && plants.some(p => !p.closed && p.kind === 'gas' && km(p.lat, p.lng, shut.lat, shut.lng) < 2);         // a newer station took its place
    if (shut && !again && shut.closed - shut.opened > 8) return { ...base, spots: [...spots, { lat: shut.lat, lng: shut.lng, colour: 'lost' }], key: [['lost', 'Closed'], ...key], bars: [{ a: shut.opened, b: shut.closed, label: title(shut) }], score: 76, head: `${title(shut)} power station shut in ${shut.closed}.`, text: `It stood ${far(d(shut))} from ${town.name} and opened in ${shut.opened}.` + (wind.length > 1 ? ` ${cap(say(wind.length))} wind farms are within ${R} km now.` : '') };
    const green = wind.length >= sun.length ? wind : sun, word = green === wind ? 'wind' : 'solar', total = mw(green), known = green.every(p => p.mw);
    const years = green.filter(p => p.opened).sort((a, b) => a.opened - b.opened)[0];
    if (green.length >= 2) return { ...base, score: 54 + Math.min(18, green.length * 1.5), head: `${cap(say(green.length))} ${word} farms are within ${R} km of ${town.name}.`, text: (total ? `Together they can make ${known ? 'about' : 'at least'} ${total < 20 ? Math.round(total) : Math.round(total / 5) * 5} megawatts. ` : '') + (years?.name ? `The first with a known year is ${years.name}, from ${years.opened}.` : '') };
    if (big) return { ...base, score: 60, head: `${title(big)} power station is ${far(d(big)).replace('about ', '')} from ${town.name}.`, text: `It can make about ${Math.round(big.mw / 10) * 10} megawatts${big.opened ? `, and dates from ${big.opened}` : ''}.` };
    return null;
  }

  const tell = town => { const t = tram(town), r = rail(town); return [r?.never && t ? null : r, t, ships(town), data(town), power(town)].filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 4); };
  const nearest = (lat, lng) => towns.reduce((b, t) => { const d = km(lat, lng, t.lat, t.lng); return d < b.d ? { t, d } : b; }, { d: Infinity });
  return { tell, nearest, km, lineFar };
}
if (typeof module !== 'undefined') module.exports = createTownStories;
