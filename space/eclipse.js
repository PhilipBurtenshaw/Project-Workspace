'use strict';
/* The Eclipse Calendar page: a Sun over an Earth you can turn, and a timeline you can drag.
   The sky calculations are in eclipse-sky.js; the eclipses, land and towns are in data/. */

const $ = id => document.getElementById(id);
const E = EclipseSky, MIN = 60000, TAU = Math.PI * 2, RAD = Math.PI / 180;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = k => k * k * (3 - 2 * k), step = (a, b, v) => ease(clamp((v - a) / (b - a), 0, 1));
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), rgb = (a, o = 1) => `rgba(${a.map(Math.round).join()},${o})`;
const km = n => (n < 100 ? Math.round(n) : Math.round(n / 10) * 10).toLocaleString('en-IE');

/* ── Eclipses, dates and times ── */
const EVENTS = [...SOLAR.map(e => ({ ...e, kind: 'solar' })), ...LUNAR.map(e => ({ ...e, kind: 'lunar' }))].sort((a, b) => a.date < b.date ? -1 : 1);
const TODAY = new Date().toISOString().slice(0, 10);
const daysTo = ec => Math.round((Date.parse(ec.date) - Date.parse(TODAY)) / 864e5);
const dateText = (ec, opts = { day: 'numeric', month: 'long', year: 'numeric' }) => new Date(ec.date + 'T12:00:00').toLocaleDateString('en-IE', opts);
const clock = (d, zone = true) => new Date(d).toLocaleTimeString('en-IE', { hour: '2-digit', minute: '2-digit', ...(zone ? { timeZoneName: 'short' } : {}) });
function countdown(ec) {
  const d = daysTo(ec);
  return d < 0 ? 'Past' : d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : d < 730 ? `In ${d} days` : `In ${(d / 365.25).toFixed(1).replace('.0', '')} years`;
}
const lasting = s => s < 60 ? `${Math.round(s)} seconds` : s < 3600 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`.replace(' 0 s', '') : `${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min`;
const WINDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

/* ── Places ── */
const towns = Object.entries(TOWNS).flatMap(([country, t]) => { const o = []; for (let i = 0; i < t.length; i += 3) o.push({ name: t[i], country, lat: t[i + 1] / 20, lon: t[i + 2] / 20 }); return o; });
const full = t => t.name === t.country ? t.name : `${t.name}, ${t.country}`;
const CITIES = [['Dublin', 53.3498, -6.2603], ['London', 51.5074, -0.1278], ['Reykjavík', 64.1466, -21.9426], ['New York', 40.7128, -74.006], ['Cairo', 30.0444, 31.2357], ['Tokyo', 35.6762, 139.6503], ['Sydney', -33.8688, 151.2093]].map(([label, lat, lon]) => ({ label, lat, lon }));
const store = {
  get(k, fallback) { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window */ } }
};
const isPlace = p => p && p.name && Number.isFinite(+p.lat) && Number.isFinite(+p.lon);
let mine = store.get('eclipse-places', []).filter(isPlace).slice(0, 8);
const samePlace = (a, b) => Math.abs(a.lat - b.lat) < .02 && Math.abs(a.lon - b.lon) < .02;
function nameOf(lat, lon) {                                       // the nearest town, or the coordinates out at sea
  let best = null, d = Infinity;
  for (const t of towns) if (Math.abs(t.lat - lat) < 4) { const q = E.distance(lat, lon, t.lat, t.lon); if (q < d) { d = q; best = t; } }
  const known = [...mine.map(p => ({ label: p.name, lat: +p.lat, lon: +p.lon })), ...CITIES].find(c => E.distance(lat, lon, c.lat, c.lon) < 12);
  if (known) return known.label;
  if (d < 20) return full(best);
  if (d < 320) return 'near ' + full(best);
  return `${Math.abs(lat).toFixed(0)}°${lat < 0 ? 'S' : 'N'} ${Math.abs(lon).toFixed(0)}°${lon < 0 ? 'W' : 'E'}`;
}

/* ── What the page is showing ── */
let ec, home, here, now, range, seen, hill, playing = false, stopAt = null, flight = null, dirty = true;
function startPlace() {
  const q = new URLSearchParams(location.search), lat = parseFloat(q.get('lat')), lon = parseFloat(q.get('lon'));
  if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) return { lat, lon, label: q.get('label') || nameOf(lat, lon) };
  const last = store.get('eclipse-last', null);
  if (last?.custom && Number.isFinite(+last.lat) && Number.isFinite(+last.lon)) return { lat: +last.lat, lon: +last.lon, label: last.label || nameOf(+last.lat, +last.lon) };
  return CITIES.find(c => c.label === last?.city) || CITIES[0];
}
function setHome(p) {
  home = { lat: clamp(+p.lat, -89, 89), lon: E.wrap(+p.lon), label: p.label };
  store.set('eclipse-last', { custom: true, lat: home.lat, lon: home.lon, label: home.label });
  moveTo(home); drawWall();
}
function moveTo(p) {                                              // stand somewhere: the sky, the hill and the words follow
  here = { lat: clamp(p.lat, -89, 89), lon: E.wrap(p.lon), label: p.label };
  seen = E.seenFrom(ec, here.lat, here.lon);
  const step = 3 * MIN; hill = [];
  for (let ms = range[0]; ms <= range[1] + step; ms += step) hill.push(E.view(ec, Math.min(ms, range[1]), here.lat, here.lon));
  dirty = true;
}
function choose(next, at) {
  ec = next; range = E.span(ec); playing = false; stopAt = null; flight = null;
  moveTo(at || home); now = seen.best ? +seen.best : +E.greatest(ec);
  words(); drawDetails(); drawWall(); setButton(); best = undefined;
}

/* ── The scene ── */
const canvas = $('scene'), c = canvas.getContext('2d'); let W = 0, H = 0, S = {};
const projection = d3geo.geoOrthographic().clipAngle(90).precision(.6), draw = d3geo.geoPath(projection, c);
const land = { type: 'MultiPolygon', coordinates: LAND.map(p => p.map(ring => { const o = []; let x = 0, y = 0; for (let i = 0; i < ring.length; i += 2) { x += ring[i]; y += ring[i + 1]; o.push([x / 100, y / 100]); } return o; })) };
const net = d3geo.geoGraticule().step([15, 15])();
const shade = document.createElement('canvas'), sc = shade.getContext('2d');
const stars = Array.from({ length: 150 }, (_, k) => [(k * .6180339) % 1, (k * k * .137 + .07 * k) % 1, .3 + (k % 5) * .17, .7 + (k % 4) * .3]);
const DAY = [[26, 95, 196], [104, 178, 246]], DUSK = [[24, 44, 120], [255, 158, 92]], NIGHT = [[5, 10, 34], [14, 26, 72]], OCEAN = [18, 48, 140], LANDS = [176, 192, 224];
function layout() {
  const dpr = Math.min(2, devicePixelRatio || 1); W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const phone = W < 760, tall = phone || H > W * 1.1, low = H < 480, dock = $('dock').offsetHeight;
  const top = H - dock - (phone ? Math.min(H * .185, 118) : 190);
  S = tall ? { r: Math.min(W * .17, H * .088, (top - 92) * .355), limb: top, earth: Math.max(W * .82, 330) } : { r: low ? H * .15 : Math.min(H * .135, W * .1), limb: H - dock + (low ? -20 : -30), earth: Math.max(W * .46, H * .8) };
  S.cx = W / 2; S.cy = S.limb + S.earth; S.pin = S.limb + (phone ? H * .085 : tall ? 80 : low ? 34 : H * .105);
  S.low = low; S.sun = tall ? S.limb - S.r * 1.75 : Math.max(S.r + 24, S.limb - S.r * 1.85);
  S.tilt = Math.asin((S.cy - S.pin) / S.earth) / RAD;
  $('earth').style.top = S.limb - 6 + 'px';
  projection.scale(S.earth).translate([S.cx, S.cy]);
  dirty = true;
}
const skyAt = (v, dark) => {                                       // top and bottom of the sky, for the Sun's height and how much of it is left
  const up = step(-9, 7, v.sunAlt), low = step(-10, 0, v.sunAlt) * (1 - step(3, 13, v.sunAlt));
  return [0, 1].map(i => mix(mix(mix(NIGHT[i], DAY[i], up), DUSK[i], low * (i ? .85 : .45)), NIGHT[i], dark));
};
function paint() {
  const v = E.view(ec, now, here.lat, here.lon), solar = ec.kind === 'solar', { r, cx } = S;
  // Your eye hides the loss of light until very little Sun is left, so the sky only darkens near the end
  const dark = solar && v.alt > -2 ? clamp((-Math.log10(1 - Math.min(v.area, .9999)) - .25) / 2.3, 0, 1) * (v.full ? 1 : .8) : 0;
  const [top, bottom] = skyAt(v, dark), night = Math.max(dark > .75 ? (dark - .75) * 4 : 0, 1 - step(-12, -4, v.sunAlt));
  let g = c.createLinearGradient(0, 0, 0, S.limb + S.earth * .12);
  g.addColorStop(0, rgb(top)); g.addColorStop(.45, rgb(mix(top, bottom, .28))); g.addColorStop(1, rgb(v.full && solar ? mix(bottom, [236, 128, 62], .75) : bottom));   // in totality, sunset all round
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (night > .02) { c.fillStyle = '#fff'; for (const [a, b, o, s] of stars) { c.globalAlpha = night * o; c.fillRect(a * W, b * S.limb, s * 1.3, s * 1.3); } c.globalAlpha = 1; }
  // Near the horizon the disc keeps its true height; higher up it settles in the middle of the view
  const y = S.limb - (v.alt < 0 ? v.alt * 3.75 * r : (S.limb - S.sun) * (1 - Math.exp(-v.alt * 3.75 * r / (S.limb - S.sun)))), red = 1 - step(0, 9, v.alt);
  (solar ? paintSun : paintMoon)(v, cx, y, r, top, dark, red);
  paintEarth(v);
}
function paintSun(v, x, y, r, sky, dark, red) {
  const tone = mix([255, 244, 200], [255, 176, 84], red * .8), left = 1 - v.area, R = v.full ? 3.3 : 2.6;
  let g = c.createRadialGradient(x, y, r * .9, x, y, r * R);
  g.addColorStop(0, rgb(v.full ? [255, 255, 255] : tone, v.full ? .9 : .55 * Math.min(1, left * 3 + .15))); g.addColorStop(.3, rgb(v.full ? [225, 235, 255] : tone, v.full ? .3 : .15 * Math.min(1, left * 4))); g.addColorStop(1, rgb(tone, 0));
  c.fillStyle = g; c.fillRect(x - r * R, y - r * R, r * R * 2, r * R * 2);
  if (v.full) for (let n = 0; n < 30; n++) {                      // the corona, drawn as soft petals
    const th = n / 30 * TAU + .25 * Math.sin(n * 5), L = r * (1.55 + .95 * Math.abs(Math.sin(n * 1.7))), at = (a, d) => [x + Math.cos(th + a) * d, y + Math.sin(th + a) * d];
    g = c.createRadialGradient(x, y, r * .95, x, y, L); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g;
    c.beginPath(); c.moveTo(...at(-.34, r)); c.quadraticCurveTo(...at(-.08, r * 1.25), ...at(0, L)); c.quadraticCurveTo(...at(.08, r * 1.25), ...at(.34, r)); c.fill();
  }
  const mx = x + v.x * r, my = y - v.y * r, mr = r * v.size;
  c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = rgb(tone); c.fill(); c.clip();
  if (v.area > 0) { c.beginPath(); c.arc(mx, my, mr, 0, TAU); c.fillStyle = rgb(mix(sky, [5, 7, 18], .25 + dark * .6)); c.fill(); }
  c.restore();
  if (v.full) { c.beginPath(); c.arc(mx, my, mr, 0, TAU); c.fillStyle = '#04060f'; c.fill(); }
  else if (!v.ring && left < .008 && v.area > 0) {                 // the last bead of Sun: the diamond ring
    const d = Math.hypot(v.x, v.y) || 1, bx = x - v.x / d * r, by = y + v.y / d * r, k = 1 - left / .008, L = r * (.35 + .75 * k);
    g = c.createRadialGradient(bx, by, 0, bx, by, L); g.addColorStop(0, `rgba(255,255,255,${k})`); g.addColorStop(.12, `rgba(255,255,245,${.95 * k})`); g.addColorStop(.3, `rgba(255,250,230,${.22 * k})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(bx - L, by - L, L * 2, L * 2);
  }
}
const SEAS = [[-.28, -.42, .24], [-.42, -.12, .3], [-.38, .22, .2], [.18, -.3, .19], [.34, -.12, .22], [.52, .08, .17], [.4, .28, .13], [-.12, .36, .17], [.66, -.28, .1]];   // the dark plains, roughly placed
function paintMoon(v, x, y, r, sky, dark, red) {
  const tone = mix([246, 244, 232], [255, 190, 120], red * .7), px = x + v.x * r, py = y - v.y * r;
  let g = c.createRadialGradient(x, y, r * .9, x, y, r * 2.4), glow = .34 * (1 - v.area * .85) * (1 - step(-4, 6, v.sunAlt) * .7);
  g.addColorStop(0, rgb(tone, glow)); g.addColorStop(1, rgb(tone, 0)); c.fillStyle = g; c.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
  c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = rgb(tone); c.fill(); c.clip();
  c.translate(x, y); c.rotate(v.lean); for (const [a, b, s] of SEAS) { const q = c.createRadialGradient(a * r, b * r, 0, a * r, b * r, s * r * 1.45); q.addColorStop(0, 'rgba(104,112,134,.5)'); q.addColorStop(.6, 'rgba(104,112,134,.3)'); q.addColorStop(1, 'rgba(104,112,134,0)'); c.fillStyle = q; c.fillRect(-r, -r, r * 2, r * 2); } c.rotate(-v.lean); c.translate(-x, -y);
  const O = v.outer * r, k = v.size / v.outer, full = v.full ? .84 : .9;                              // Earth's shadow: grey outside, copper within
  g = c.createRadialGradient(px, py, 0, px, py, O); g.addColorStop(0, `rgba(112,24,8,${full})`); g.addColorStop(k * .7, `rgba(178,58,22,${full - .04})`); g.addColorStop(k * .97, `rgba(108,38,26,${full})`); g.addColorStop(Math.min(.99, k * 1.03), 'rgba(24,22,38,.42)'); g.addColorStop(1, 'rgba(24,22,38,0)');
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
}
function paintEarth(v) {
  const { cx, cy, earth: R, limb } = S;
  projection.rotate([-here.lon, -(here.lat - S.tilt)]);
  const air = c.createRadialGradient(cx, cy, R, cx, cy, R * 1.035); air.addColorStop(0, 'rgba(214,232,255,.5)'); air.addColorStop(1, 'rgba(214,232,255,0)');
  c.fillStyle = air; c.beginPath(); c.arc(cx, cy, R * 1.035, 0, TAU); c.fill();
  c.save(); c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fillStyle = rgb(OCEAN); c.fill(); c.clip();
  c.beginPath(); draw(net); c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = 1; c.stroke();
  c.beginPath(); draw(land); c.fillStyle = rgb(LANDS); c.fill();
  if (ec.path) { c.beginPath(); draw({ type: 'LineString', coordinates: ec.path.map(p => [p.lon, p.lat]) }); c.strokeStyle = 'rgba(11,26,79,.55)'; c.lineWidth = 5; c.stroke(); c.strokeStyle = '#ffd94a'; c.lineWidth = 2.4; c.stroke(); }
  shadows(); c.drawImage(shade, 0, limb, W, H - limb);
  const spot = ec.kind === 'solar' && E.shadowSpot(ec, now);
  if (spot?.edge) { c.beginPath(); draw({ type: 'LineString', coordinates: spot.edge }); c.closePath(); c.fillStyle = spot.ring ? 'rgba(6,10,34,.55)' : 'rgba(3,5,18,.94)'; c.fill(); c.strokeStyle = spot.ring ? '#ffd94a' : 'rgba(255,217,74,.75)'; c.lineWidth = 1.6; c.stroke(); }
  c.restore();
  const from = H - S.words, to = H - S.chart, span = H - from, fade = c.createLinearGradient(0, from, 0, H), at = (y, o) => fade.addColorStop(clamp((y - from) / span, 0, 1), `rgba(13,34,102,${o})`);   // behind the words
  at(from, 0); at(from + (to - from) * .4, W < 760 ? .62 : .4); at(to - 14, W < 760 ? .8 : .62); at(to + 26, 1); c.fillStyle = fade; c.fillRect(0, from, W, span);
  // You
  const x = cx, y = S.pin; c.beginPath(); c.ellipse(x, y, 13, 8, 0, 0, TAU); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
  c.beginPath(); c.arc(x, y, 4.5, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#0b1a4f'; c.lineWidth = 1.5; c.stroke();
  const name = here.label[0].toUpperCase() + here.label.slice(1); c.font = '700 15px "Instrument Sans",system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'top'; c.lineJoin = 'round';
  c.lineWidth = 5; c.strokeStyle = 'rgba(9,20,66,.9)'; c.strokeText(name, x, y + 14); c.fillStyle = '#fff'; c.fillText(name, x, y + 14);
  if (!turned && !flight && !S.low) { c.font = '600 13px "Instrument Sans",system-ui,sans-serif'; c.strokeText('Drag the Earth to move', x, y - 32); c.fillStyle = '#ffd94a'; c.fillText('Drag the Earth to move', x, y - 32); }
}
// Day, night and the Moon's outer shadow, worked out spot by spot across the visible Earth
function shadows() {
  const cell = moving() ? 7 : 5, w = Math.ceil(W / cell), h = Math.ceil((H - S.limb) / cell); if (shade.width !== w || shade.height !== h) { shade.width = w; shade.height = h; }
  const img = sc.createImageData(w, h), d = img.data, m = E.moment(ec, now), solar = ec.kind === 'solar', R = S.earth;
  const p0 = (here.lat - S.tilt) * RAD, l0 = here.lon * RAD + m.spin, cp = Math.cos(p0), sp = Math.sin(p0), cl = Math.cos(l0), sl = Math.sin(l0), sunD = Math.hypot(...m.sun), rs = Math.asin(E.SUN / sunD);
  for (let j = 0, i = 0; j < h; j++) { const Y = (S.cy - S.limb - (j + .5) * cell) / R;
    for (let k = 0; k < w; k++, i += 4) {
      const X = ((k + .5) * cell - S.cx) / R, q = 1 - X * X - Y * Y; if (q < -.03) continue; const Z = Math.sqrt(Math.max(0, q));
      const nx = -sl * X - sp * cl * Y + cp * cl * Z, ny = cl * X - sp * sl * Y + cp * sl * Z, nz = cp * Y + sp * Z, e = E.EARTH * (1 - .00335 * nz * nz);
      const sx = m.sun[0] - nx * e, sy = m.sun[1] - ny * e, sz = m.sun[2] - nz * e, sd = Math.hypot(sx, sy, sz), day = step(-.13, .1, (nx * sx + ny * sy + nz * sz) / sd); let light = .2 + .8 * day;
      if (solar && day > 0) {
        const mx = m.moon[0] - nx * e, my = m.moon[1] - ny * e, mz = m.moon[2] - nz * e, md = Math.hypot(mx, my, mz), dx = mx / md - sx / sd, dy = my / md - sy / sd, dz = mz / md - sz / sd, sep = Math.hypot(dx, dy, dz), rm = E.MOON / md;
        if (sep < rs + rm) light = .2 + .8 * day * Math.pow(1 - E.overlap(rs, rm, sep), .85);
      }
      d[i] = 4; d[i + 1] = 9; d[i + 2] = 36; d[i + 3] = 255 * (1 - light);
    } }
  sc.putImageData(img, 0, 0);
}

/* ── The timeline: a hill of how much is covered ── */
const chart = $('chart'), cc = chart.getContext('2d'), scrub = $('scrub'), EDGE = 9;
function drawChart() {
  const dpr = Math.min(2, devicePixelRatio || 1), w = chart.clientWidth, h = chart.clientHeight; if (!w) return;
  if (chart.width !== Math.round(w * dpr) || chart.height !== Math.round(h * dpr)) { chart.width = Math.round(w * dpr); chart.height = Math.round(h * dpr); }
  const base = h - 20, tall = base - 20, span = range[1] - range[0], X = ms => EDGE + (ms - range[0]) / span * (w - 2 * EDGE), g = cc, font = (n, s) => g.font = `${n} ${s}px "Instrument Sans",system-ui,sans-serif`;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const shape = up => { g.beginPath(); g.moveTo(EDGE, base); hill.forEach((q, i) => g.lineTo(X(Math.min(range[1], range[0] + i * 3 * MIN)), base - (up ? (q.alt >= 0 ? q.area : 0) : q.area) * tall)); g.lineTo(w - EDGE, base); g.closePath(); };
  shape(false); g.fillStyle = 'rgba(160,180,255,.2)'; g.fill();                                                   // while the Sun or Moon is below your horizon
  shape(true); g.fillStyle = 'rgba(255,255,255,.36)'; g.fill();
  g.save(); g.beginPath(); g.rect(0, 0, X(now), h); g.clip(); shape(true); g.fillStyle = ec.kind === 'solar' ? '#ffd94a' : '#ff9a6b'; g.fill(); g.restore();
  g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(EDGE, base, w - 2 * EDGE, 1);
  g.textBaseline = 'alphabetic'; font(600, 12); g.fillStyle = '#fff';
  if (seen.best) {
    const top = `${seen.percent}% at ${clock(seen.best, false)}`, bx = X(+seen.best), by = base - seen.area * tall - 6, beside = Math.abs(X(now) - bx) < 46; g.textAlign = beside ? 'left' : 'center'; g.fillText(top, beside ? Math.min(X(now) + 8, w - 84) : clamp(bx, 46, w - 46), by);
    font(500, 11.5); g.fillStyle = '#d5deff'; const a = X(+seen.begin), b = X(+seen.end); g.textAlign = 'center';
    if (b - a > 44) { g.fillText(clock(seen.begin, false), clamp(a, 20, w - 20), h - 5); g.fillText(clock(seen.end, false), clamp(b, 20, w - 20), h - 5); }
    if (a > 90) { g.textAlign = 'left'; g.fillText(clock(range[0], false), EDGE, h - 5); } if (w - b > 90) { g.textAlign = 'right'; g.fillText(clock(range[1], false), w - EDGE, h - 5); }
  } else { font(500, 11.5); g.fillStyle = '#d5deff'; g.textAlign = 'left'; g.fillText(clock(range[0], false), EDGE, h - 5); g.textAlign = 'right'; g.fillText(clock(range[1], false), w - EDGE, h - 5); }
  g.fillStyle = '#fff'; g.fillRect(X(now) - 1, 14, 2, base - 14); g.beginPath(); g.arc(X(now), base, 7, 0, TAU); g.fill(); g.lineWidth = 3; g.strokeStyle = '#0d2266'; g.stroke();
}

/* ── Words ── */
let best, saidKey = '';
const away = () => !samePlace(here, home);
function words() {
  const solar = ec.kind === 'solar', disc = solar ? 'Sun' : 'Moon', at = here.label.startsWith('near') ? here.label.replace('near', 'Near') : /^\d/.test(here.label) ? 'At ' + here.label : 'From ' + here.label, p = seen.percent;
  let say;
  if (!p) say = hill.some(q => q.area > 0) ? `${at}, the ${disc} is below the horizon for this one.` : `${at}, the Moon's shadow misses you.`;
  else if (!solar) say = seen.full ? `${at}, the Moon turns copper red for ${lasting(seen.deep)}.` : `${at}, Earth's shadow covers ${p}% of the Moon.`;
  else if (seen.full) say = `${at}, day turns to night for ${lasting(seen.deep)}.`;
  else if (seen.ring) say = `${at}, the Sun becomes a ring for ${lasting(seen.deep)}.`;
  else say = `${at}, the Moon hides ${p}% of the Sun. ${p < 50 ? 'The day would barely dim.' : p < 85 ? 'The light turns thin and cool.' : 'The day goes strangely dim.'}`;
  if ($('moment').textContent !== say) $('moment').textContent = say;
  $('placeButton').innerHTML = `<span>${esc(home.label)}</span><svg viewBox="0 0 12 12"><path d="M2 4l4 4 4-4"/></svg>`; $('placeButton').setAttribute('aria-label', `Your place: ${home.label}. Change it`);
  $('dateButton').innerHTML = `<span>${esc(dateText(ec))}</span><svg viewBox="0 0 12 12"><path d="M2 4l4 4 4-4"/></svg>`; $('dateButton').setAttribute('aria-label', `Eclipse of ${dateText(ec)}. Choose another`);
  $('stay').hidden = !away() || !!flight;
  const there = seen.full || (seen.ring && ec.type === 'annular');
  $('fly').textContent = away() ? `Back to ${home.label}` : solar ? ec.type === 'partial' ? 'Take me where it is deepest' : ec.type === 'annular' ? 'Take me to the ring' : 'Take me into the shadow' : 'Take me under the Moon';
  $('fly').hidden = !!flight || (!away() && (there || (!solar && p > 0)));
}
function live() {                                                  // the figures that change every frame
  const v = E.view(ec, now, here.lat, here.lon), disc = ec.kind === 'solar' ? 'Sun' : 'Moon', up = v.alt >= 0;
  const big = up ? E.toPercent(v.area, v.full) + '%' : '–', wind = WINDS[Math.round(v.az / 45) % 8];
  const facts = `<span><b>${clock(now)}</b> ${Math.abs(now - seen.best) < 45000 ? 'the best moment' : 'your time'}</span><span><b>${disc} ${up ? Math.round(v.alt) + '° up' : 'not up'}</b> ${up ? 'in the ' + wind : 'below the horizon'}</span>`;
  if ($('big').textContent !== big) $('big').textContent = big;
  if (saidKey !== facts) { saidKey = facts; $('facts').innerHTML = facts; }
  scrub.setAttribute('aria-valuenow', Math.round((now - range[0]) / MIN)); scrub.setAttribute('aria-valuetext', `${clock(now)}: ${up ? big + ' covered' : disc + ' below the horizon'}`);
}

/* ── Moving through time and across the Earth ── */
const moving = () => playing || !!flight || !!held;
let last = 0, held = null, turned = false;
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
  if (flight) fly(dt);
  if (playing) {
    const v = E.view(ec, now, here.lat, here.lon), a = seen.begin ? +seen.begin - 5 * MIN : range[0], b = seen.end ? +seen.end + 5 * MIN : range[1];
    const slow = ec.kind === 'solar' && v.alt > 0 ? 1 - .955 * step(.93, 1, v.area) : 1;                            // linger on the last sliver and on totality
    now += dt * (b - a) / 13 * slow;
    if (stopAt !== null && now >= stopAt) { now = stopAt; stopAt = null; playing = false; setButton(); }
    else if (now >= b) { now = b; playing = false; setButton(); }
    dirty = true;
  }
  if (!dirty || document.hidden) return;
  dirty = false; paint(); drawChart(); live();
}
function play(until = null) {
  const a = seen.begin ? +seen.begin - 5 * MIN : range[0], b = seen.end ? +seen.end + 5 * MIN : range[1];
  if (now >= b - MIN || now < a) now = a; stopAt = until; playing = true; setButton();
}
function pause() { playing = false; stopAt = null; setButton(); dirty = true; }
function setButton() {
  $('play').innerHTML = playing ? '<svg viewBox="0 0 24 24"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M8 4.6v14.8L20 12z"/></svg>';
  $('play').setAttribute('aria-label', playing ? 'Pause' : 'Play the eclipse');
}
$('play').addEventListener('click', () => playing ? pause() : play());

function setTime(ms) { pause(); flight = null; now = clamp(ms, ...range); dirty = true; }
const toPointer = e => { const b = chart.getBoundingClientRect(); setTime(range[0] + (e.clientX - b.left - EDGE) / (b.width - 2 * EDGE) * (range[1] - range[0])); };
scrub.addEventListener('pointerdown', e => { if (e.button) return; scrub.setPointerCapture(e.pointerId); toPointer(e); });
scrub.addEventListener('pointermove', e => { if (scrub.hasPointerCapture(e.pointerId)) toPointer(e); });
scrub.addEventListener('keydown', e => {
  const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
  if (by) setTime(now + by * MIN); else if (e.key === 'Home') setTime(range[0]); else if (e.key === 'End') setTime(range[1]); else if (e.key === ' ' || e.key === 'Enter') playing ? pause() : play(); else return;
  e.preventDefault();
});

// Turn the Earth under your feet
const earth = $('earth');
function shift(dx, dy) {
  turned = true;
  const lat = clamp(here.lat + dy / (S.earth * Math.cos(S.tilt * RAD)) / RAD, -85, 85), lon = here.lon - dx / (S.earth * Math.max(.2, Math.cos(here.lat * RAD))) / RAD;
  moveTo({ lat, lon, label: nameOf(lat, E.wrap(lon)) }); words();
}
earth.addEventListener('pointerdown', e => { if (e.button) return; earth.setPointerCapture(e.pointerId); held = [e.clientX, e.clientY]; flight = null; pause(); earth.classList.add('held'); });
earth.addEventListener('pointermove', e => { if (!held || !earth.hasPointerCapture(e.pointerId)) return; shift(e.clientX - held[0], e.clientY - held[1]); held = [e.clientX, e.clientY]; });
for (const type of ['pointerup', 'pointercancel']) earth.addEventListener(type, () => { if (!held) return; held = null; earth.classList.remove('held'); dirty = true; arrived(); });
earth.addEventListener('keydown', e => {
  const by = { ArrowLeft: [30, 0], ArrowRight: [-30, 0], ArrowUp: [0, 20], ArrowDown: [0, -20] }[e.key]; if (!by) return;
  e.preventDefault(); flight = null; pause(); shift(...by); arrived();
});
function arrived() { words(); drawDetails(); }

const xyz = p => [Math.cos(p.lat * RAD) * Math.cos(p.lon * RAD), Math.cos(p.lat * RAD) * Math.sin(p.lon * RAD), Math.sin(p.lat * RAD)];
function flyTo(p) {
  const then = E.seenFrom(ec, p.lat, p.lon), peak = then.best ? +then.best : +E.greatest(ec), dramatic = ec.kind === 'solar' && then.deepFrom && !samePlace(p, home);
  const until = dramatic ? Math.max(+then.begin, +then.deepFrom - 2.5 * MIN) : peak;
  pause();
  if (calm) { moveTo(p); now = peak; arrived(); return; }
  const a = xyz(here), b = xyz(p), w = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
  flight = { a, b, w, p, k: 0, time: 1.8 + Math.min(2, w * 1.6), from: now, until, peak, dramatic }; words();
}
function fly(dt) {
  const f = flight; f.k = Math.min(1, f.k + dt / f.time); const k = ease(f.k), s = Math.sin(f.w) || 1, u = f.w < .001 ? [1 - k, k] : [Math.sin((1 - k) * f.w) / s, Math.sin(k * f.w) / s];
  const v = [0, 1, 2].map(i => f.a[i] * u[0] + f.b[i] * u[1]), lat = Math.asin(clamp(v[2] / Math.hypot(...v), -1, 1)) / RAD, lon = Math.atan2(v[1], v[0]) / RAD;
  now = f.from + (f.until - f.from) * k;
  if (f.k < 1) { moveTo({ lat, lon, label: '' }); here.label = nameOf(lat, lon); return; }
  flight = null; moveTo(f.p); arrived();
  if (f.dramatic) { stopAt = f.peak; playing = true; setButton(); }
}
$('fly').addEventListener('click', () => {
  if (away()) return flyTo(home);
  const b = best ??= E.bestPlace(ec, home.lat, home.lon); flyTo({ ...b, label: nameOf(b.lat, b.lon) });
});
$('stay').addEventListener('click', () => { const p = { ...here, label: here.label.replace(/^near /, 'Near ') }; remember(p); home = p; store.set('eclipse-last', { custom: true, ...p }); words(); drawWall(); });

/* ── The eclipse in detail ── */
function link(withPlace = here) {
  const u = new URL(location.href.split(/[?#]/)[0]); u.searchParams.set('lat', withPlace.lat.toFixed(4)); u.searchParams.set('lon', withPlace.lon.toFixed(4)); u.searchParams.set('label', withPlace.label);
  return u + '#' + ec.date;
}
function drawDetails() {
  const solar = ec.kind === 'solar', disc = solar ? 'Sun' : 'Moon', from = esc(here.label.replace(/^near/, 'Near'));
  const span = (a, b) => `${clock(a, false)} to ${clock(b)}`, rows = [
    ['When', dateText(ec, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), countdown(ec)],
    seen.best ? [from, seen.full ? solar ? 'Total: the whole Sun covered' : 'Total: the whole Moon in shadow' : seen.ring ? `A ring, ${seen.percent}% covered` : `${seen.percent}% of the ${disc} covered`, `best at ${clock(seen.best)}, ${Math.round(seen.at.alt)}° up in the ${WINDS[Math.round(seen.at.az / 45) % 8]}`] : [from, 'Not visible', `the ${disc} is down, or the shadow misses`],
    seen.best ? ['Visible here', span(seen.begin, seen.end), lasting((seen.end - seen.begin) / 1000) + ' in all'] : ['Deepest anywhere', clock(E.greatest(ec)), 'in your time zone'],
    seen.deep ? [solar ? seen.full ? 'Totality here' : 'The ring here' : 'Fully in shadow', lasting(seen.deep), span(seen.deepFrom, seen.deepTo)] : null
  ];
  if (solar && ec.path && !seen.full && !seen.ring) {
    let d = Infinity; for (const p of ec.path) d = Math.min(d, E.distance(here.lat, here.lon, p.lat, p.lon));
    rows.push([ec.type === 'annular' ? 'To see the ring' : 'To see it total', `about ${km(Math.max(0, d - ec.widthKm / 2))} km away`, 'to the nearest edge of the path']);
  }
  $('details').innerHTML = `<h2>${esc(ec.title)}</h2><p class="intro">${esc(ec.blurb)}</p>
    <dl class="facts">${rows.filter(Boolean).map(([a, b, d]) => `<div><dt>${a}</dt><dd>${esc(b)}<small>${esc(d)}</small></dd></div>`).join('')}</dl>
    <div class="actions">${daysTo(ec) >= 0 ? '<button type="button" id="ics">Add to calendar</button>' : ''}<button type="button" id="copy">Copy link to this sky</button></div>
    ${solar ? '<p class="safety"><b>Watch safely.</b> Never look at the Sun directly, or through a camera, binoculars or a telescope, without a proper solar filter. Use certified eclipse glasses (ISO 12312-2) or a pinhole projector. Only during the brief total phase of a total eclipse is it safe to look with the naked eye.</p>' : ''}`;
  $('ics')?.addEventListener('click', saveCalendar);
  $('copy').addEventListener('click', async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(link()); b.textContent = 'Copied'; } catch { b.textContent = link(); } setTimeout(() => b.textContent = 'Copy link to this sky', 2000); });
}
function saveCalendar() {
  const g = E.greatest(ec), stamp = d => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''), out = t => String(t).replace(/[\\,;]/g, q => '\\' + q).replace(/\n/g, '\\n');
  const kinds = { total: 'total', annular: 'annular', partial: 'partial', hybrid: 'hybrid' }, what = `${ec.kind === 'solar' ? 'Solar' : 'Lunar'} eclipse (${kinds[ec.type]})`, url = link();
  const about = `${ec.title}. ${ec.blurb} ${here.label}: ${seen.percent}% of the ${ec.kind === 'solar' ? 'Sun' : 'Moon'} covered at best. ${ec.kind === 'solar' ? 'Never look at the Sun without certified eclipse glasses. ' : ''}Details: ${url}`;
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Eclipse Calendar//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', `UID:${ec.id}@philipburtenshaw.github.io`, `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(seen.begin || +g - 90 * MIN)}`, `DTEND:${stamp(seen.end || +g + 90 * MIN)}`, `SUMMARY:${out(what)}`, `DESCRIPTION:${out(about)}`, `URL:${url}`,
    'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${out(what + ' tomorrow')}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = `eclipse-${ec.date}.ics`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ── The wall: every eclipse as it looks from your place ── */
const filter = { kind: 'all', visible: store.get('eclipse-visibleOnly', true) !== false, past: store.get('eclipse-showPast', false) === true }, cache = new Map();
function fromHome(e) { const k = e.id + home.lat.toFixed(3) + home.lon.toFixed(3); if (!cache.has(k)) cache.set(k, E.seenFrom(e, home.lat, home.lon)); return cache.get(k); }
function picture(e, s) {
  if (!s.best) return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M0 62h100" stroke="#6f87db" stroke-width="1.2"/><path d="M28 62a22 22 0 0 1 44 0" fill="none" stroke="#6f87db" stroke-width="1.2" stroke-dasharray="2.5 3"/></svg>`;
  const v = s.at, r = 21, x = 50, y = 38, id = 'c' + e.id, mx = x + v.x * r, my = y - v.y * r, clip = `<clipPath id="${id}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath>`;
  if (e.kind === 'lunar') return `<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="#0a1236" d="M0 0h100v100H0z"/>${clip}<circle cx="${x}" cy="${y}" r="${r}" fill="${s.full ? '#c0552f' : '#f4f1e2'}"/>${s.full ? '' : `<circle clip-path="url(#${id})" cx="${mx}" cy="${my}" r="${v.size * r}" fill="#6d2a1c"/>`}</svg>`;
  const sky = s.full ? '#070d28' : v.alt < 5 ? '#b04d27' : rgb(DAY[0]);
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="${sky}" d="M0 0h100v100H0z"/>${s.full ? `<circle cx="${x}" cy="${y}" r="${r + 7}" fill="#fff" opacity=".28"/><circle cx="${x}" cy="${y}" r="${r + 2.4}" fill="#fff" opacity=".85"/><circle cx="${x}" cy="${y}" r="${r}" fill="#04060f"/>`
    : `${clip}<circle cx="${x}" cy="${y}" r="${r}" fill="#fff3c4"/><circle clip-path="url(#${id})" cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="${(v.size * r).toFixed(1)}" fill="${sky}"/>`}</svg>`;
}
function drawWall() {
  $('wallTitle').textContent = `Every eclipse to 2035, from ${home.label.replace(/^Near/, 'near')}`;
  const ahead = EVENTS.filter(e => daysTo(e) >= 0), can = ahead.filter(e => fromHome(e).percent > 0).length;
  $('wallCount').textContent = `${can} of the ${ahead.length} still to come can be seen from here.`;
  const buttons = [['kind', 'all', 'All'], ['kind', 'solar', 'Sun'], ['kind', 'lunar', 'Moon'], ['visible', null, 'Ones I’d have to travel for'], ['past', null, 'Past ones too']];
  $('filters').innerHTML = buttons.map(([k, v, t]) => `<button type="button" data-k="${k}" data-v="${v}" aria-pressed="${v ? filter[k] === v : k === 'visible' ? !filter.visible : filter[k]}">${t}</button>`).join('');
  const list = EVENTS.filter(e => (filter.kind === 'all' || e.kind === filter.kind) && (filter.past || daysTo(e) >= 0 || e === ec) && (!filter.visible || fromHome(e).percent > 0 || e === ec));
  $('tiles').innerHTML = list.map(e => { const s = fromHome(e), kind = e.kind === 'solar' ? 'Sun' : 'Moon', d = dateText(e, { day: 'numeric', month: 'short', year: 'numeric' });
    return `<li><button type="button" class="tile${s.best ? '' : ' no'}" data-id="${e.id}" aria-current="${e === ec}" aria-label="${dateText(e)}: ${s.best ? `${s.percent}% of the ${kind} covered` : 'not visible from ' + esc(home.label)}">${picture(e, s)}<b>${s.best ? s.percent + '%' : 'Not from here'}</b><span>${d}</span></button></li>`; }).join('') || '<li class="none">Nothing matches. Try turning a filter off.</li>';
}
$('filters').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k; if (k === 'kind') filter.kind = b.dataset.v; else { filter[k] = !filter[k]; store.set(k === 'visible' ? 'eclipse-visibleOnly' : 'eclipse-showPast', filter[k]); } drawWall(); $('filters').querySelector(`[data-k="${k}"]${k === 'kind' ? `[data-v="${filter.kind}"]` : ''}`).focus(); });
$('tiles').addEventListener('click', e => { const b = e.target.closest('.tile'); if (!b) return; choose(EVENTS.find(x => x.id === b.dataset.id)); history.replaceState(null, '', location.pathname + location.search + '#' + ec.date); scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); if (!calm) begin(); });

/* ── Choosing a place ── */
const sheet = $('sheet'), find = $('find'), found = $('found'), plain = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
let hits = [], active = -1;
function remember(p) {
  if (CITIES.some(q => samePlace(p, q)) || p.label === 'My location') return;
  mine = [{ name: p.label, lat: p.lat, lon: p.lon, added: Date.now() }, ...mine.filter(q => q.name !== p.label)].slice(0, 8); store.set('eclipse-places', mine);
}
function pick(p, keep = true) { if (keep) remember(p); sheet.close(); setHome(p); best = undefined; now = seen.best ? +seen.best : +E.greatest(ec); words(); drawDetails(); if (!calm) begin(); }
function drawPlaces() {
  const own = mine.map((p, i) => `<span class="mine"><button type="button" data-mine="${i}" aria-pressed="${samePlace({ lat: +p.lat, lon: +p.lon }, home)}">${esc(p.name)}</button><button type="button" data-drop="${i}" aria-label="Remove ${esc(p.name)}">×</button></span>`).join('');
  $('places').innerHTML = '<button type="button" data-me>My location</button>' + own + CITIES.map((p, i) => `<button type="button" data-city="${i}" aria-pressed="${samePlace(p, home)}">${p.label}</button>`).join('');
}
$('places').addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset; if (!d) return;
  if (d.city) pick(CITIES[d.city]); else if (d.mine) pick({ label: mine[d.mine].name, lat: +mine[d.mine].lat, lon: +mine[d.mine].lon }); else if (d.drop) { mine.splice(+d.drop, 1); store.set('eclipse-places', mine); drawPlaces(); } else findMe();
});
function findMe() {                                                // only when asked; nothing is sent anywhere
  const say = t => $('findStatus').textContent = t; if (!navigator.geolocation) return say("This browser can't share your location. Search for your town instead.");
  say('Finding your location…');
  navigator.geolocation.getCurrentPosition(p => { say(''); pick({ label: 'My location', lat: p.coords.latitude, lon: p.coords.longitude }); }, () => say("Your location wasn't shared. Search for your town instead."), { timeout: 10000, maximumAge: 600000 });
}
function suggest() {
  const q = plain(find.value); hits = []; active = -1;
  if (q.length >= 2) hits = towns.filter(t => plain(full(t)).startsWith(q)).slice(0, 6);
  const ask = q.length >= 3 && !hits.some(t => plain(t.name) === q); active = hits.length || ask ? 0 : -1; const rows = hits.length + ask;
  found.innerHTML = hits.map((t, i) => `<li role="option" id="o${i}" data-i="${i}" class="${i === active ? 'on' : ''}" aria-selected="${i === active}">${esc(t.name)} <span>${esc(t.country)}</span></li>`).join('') + (ask ? `<li role="option" id="o${hits.length}" data-i="${hits.length}" class="${hits.length ? '' : 'on'}" aria-selected="${!hits.length}">Look up “${esc(find.value.trim())}”</li>` : '');
  found.hidden = !rows; find.setAttribute('aria-expanded', !!rows); find.setAttribute('aria-activedescendant', active >= 0 ? 'o' + active : '');
}
const pickTown = t => { find.value = ''; suggest(); pick({ label: t.name === t.country ? t.name : t.country === 'Ireland' ? t.name : full(t), lat: t.lat, lon: t.lon }); };
find.addEventListener('input', () => { $('findStatus').textContent = ''; suggest(); });
find.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const n = found.children.length; if (!n) return; e.preventDefault(); active = (active + (e.key === 'ArrowDown' ? 1 : -1) + n) % n; [...found.children].forEach((li, i) => { li.classList.toggle('on', i === active); li.setAttribute('aria-selected', i === active); }); find.setAttribute('aria-activedescendant', 'o' + active); }
  else if (e.key === 'Enter') { e.preventDefault(); if (hits[active]) pickTown(hits[active]); else lookUp(find.value.trim()); }
});
found.addEventListener('click', e => { const li = e.target.closest('li'); if (li) hits[li.dataset.i] ? pickTown(hits[li.dataset.i]) : lookUp(find.value.trim()); });
async function lookUp(q) {                                         // anywhere the built-in list doesn't have, such as a village
  if (!q) return; $('findStatus').textContent = 'Searching…';
  try {
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=6&q=' + encodeURIComponent(q)); if (!r.ok) throw 0;
    const all = await r.json(), first = all[0], p = all.find(o => o.class === 'place' && Math.hypot(o.lat - first.lat, o.lon - first.lon) < .15) || first; if (!p) {   // the village itself, not a district named after it
    $('findStatus').textContent = 'No match. Try another spelling, or add the country.'; return; }
    find.value = ''; $('findStatus').textContent = ''; pick({ label: p.display_name.split(',')[0].trim(), lat: +p.lat, lon: +p.lon });
  } catch { $('findStatus').textContent = "The place search isn't answering. Try a bigger town nearby, or use coordinates."; }
}
$('coords').addEventListener('submit', e => { e.preventDefault(); const lat = +$('lat').value, lon = +$('lon').value; pick({ lat, lon, label: nameOf(lat, lon).replace(/^near/, 'Near') }); });
$('placeButton').addEventListener('click', () => { drawPlaces(); $('findStatus').textContent = ''; find.value = ''; suggest(); sheet.showModal(); if (matchMedia('(hover: hover)').matches) find.focus(); });
sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });

/* ── Begin ── */
function begin() { if (!seen.best) return; now = +seen.begin - 3 * MIN; play(+seen.best); }              // run to the best moment, then wait there
function fromHash() { const d = location.hash.slice(1); return EVENTS.find(e => e.date === d || e.id === d); }
addEventListener('hashchange', () => { const e = fromHash(); if (e && e !== ec) { choose(e); scrollTo(0, 0); } });
home = startPlace();
const linked = fromHash();
{ let first = linked; if (!first) { const next = EVENTS.filter(e => daysTo(e) >= 0); first = next.find(e => E.seenFrom(e, home.lat, home.lon).percent > 0) || next[0] || EVENTS.at(-1); } choose(first); }
function fit() { layout(); S.chart = $('scrub').offsetHeight + 14; S.words = $('dock').offsetHeight + 26; }
new ResizeObserver(fit).observe(canvas); new ResizeObserver(fit).observe($('dock')); fit();
document.fonts?.ready.then(() => { dirty = true; });
if (!calm) begin();
requestAnimationFrame(frame);
