'use strict';
/* What the sky looks like from anywhere on Earth during an eclipse.
   Astronomy Engine (lib/astronomy.browser.min.js, MIT licence) gives the true positions of the Sun and Moon
   every four minutes. Everything in between, and every place on Earth, is worked out from those,
   which is quick enough to redraw while you drag the globe.
   Coverage is always the share of the disc's AREA, seen from that exact spot. */
const EclipseSky = (A => {
  const MIN = 60000, KM = A.KM_PER_AU, RAD = Math.PI / 180, DEG = 180 / Math.PI;
  const SUN = 695700, MOON = 1737.4, EARTH = 6378.1366, FLAT = 0.996647180302104;
  const STEP = 4 * MIN, SIDEREAL = 1.00273790935 * 15 * RAD / 3600000;       // Earth's turn, radians a millisecond
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], times = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const length = a => Math.hypot(a[0], a[1], a[2]);
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

  // Share of a disc of radius a covered by a disc of radius b whose centre is d away
  function overlap(a, b, d) {
    if (d >= a + b) return 0;
    if (d <= Math.abs(a - b)) return b >= a ? 1 : (b * b) / (a * a);
    const x = Math.acos((d * d + a * a - b * b) / (2 * d * a)), y = Math.acos((d * d + b * b - a * a) / (2 * d * b));
    return (a * a * (x - Math.sin(2 * x) / 2) + b * b * (y - Math.sin(2 * y) / 2)) / (Math.PI * a * a);
  }
  // Never round a near miss up to 100%, or a faint graze down to 0%
  const toPercent = (area, full) => full ? 100 : area < 0.0005 ? 0 : Math.min(99, Math.max(1, Math.round(area * 100)));

  /* ── One eclipse: positions in Earth-centred km, turned to the equator of the day ── */
  const tables = new Map();
  function table(ec) {
    if (tables.has(ec.id)) return tables.get(ec.id);
    const mid = greatest(ec).getTime(), half = (ec.kind === 'solar' ? 53 : 41) * STEP, rows = [];
    for (let ms = mid - half; ms <= mid + half; ms += STEP) {
      const time = A.MakeTime(new Date(ms)), turn = A.Rotation_EQJ_EQD(time);
      const km = v => { const r = A.RotateVector(turn, v); return [r.x * KM, r.y * KM, r.z * KM]; };
      rows.push({ sun: km(A.GeoVector('Sun', time, true)), moon: km(A.GeoMoon(time)), earth: km(A.HelioVector('Earth', time)) });
    }
    const t = { from: mid - half, to: mid + half, mid, rows, spin: A.SiderealTime(A.MakeTime(new Date(mid))) * 15 * RAD };
    tables.set(ec.id, t); return t;
  }
  function greatest(ec) {
    const [y, m, d] = ec.date.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d) + ec.utHours * 3600000);
  }
  function moment(ec, ms) {                                   // the Sun, the Moon and Earth's turn at one instant
    const t = table(ec), f = Math.max(0, Math.min(t.rows.length - 1.0001, (ms - t.from) / STEP)), i = Math.floor(f), a = t.rows[i], b = t.rows[i + 1], k = f - i;
    return { sun: mix(a.sun, b.sun, k), moon: mix(a.moon, b.moon, k), earth: mix(a.earth, b.earth, k), spin: t.spin + (ms - t.mid) * SIDEREAL };
  }
  function ground(lat, lon, spin) {                           // a place on the (slightly flattened) Earth, and which way is up there
    const p = lat * RAD, l = lon * RAD + spin, c = 1 / Math.hypot(Math.cos(p), FLAT * Math.sin(p));
    const up = [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)];
    return { at: [EARTH * c * up[0], EARTH * c * up[1], EARTH * FLAT * FLAT * c * up[2]], up, l };
  }
  const lift = alt => alt + (alt > -5 ? A.Refraction('normal', alt) : 0);     // the air lifts a low Sun a little

  /* ── The view from one place at one moment ──
     x and y say where the Moon (or Earth's shadow) is, in radii of the eclipsed disc, right and up as you'd see it */
  function view(ec, ms, lat, lon) {
    const m = moment(ec, ms), g = ground(lat, lon, m.spin), solar = ec.kind === 'solar';
    const toMoon = sub(m.moon, g.at), toSun = sub(m.sun, g.at), look = solar ? toSun : toMoon, far = length(look), aim = times(look, 1 / far);
    const alt = lift(Math.asin(dot(g.up, aim)) * DEG);
    const right = cross(aim, g.up), rl = length(right) || 1, R = times(right, 1 / rl), U = cross(R, aim);
    const north = [-g.up[2] * Math.cos(g.l), -g.up[2] * Math.sin(g.l), Math.sqrt(1 - g.up[2] ** 2)], east = [-Math.sin(g.l), Math.cos(g.l), 0];
    const az = (Math.atan2(dot(aim, east), dot(aim, north)) * DEG + 360) % 360;
    if (solar) {
      const md = length(toMoon), aimMoon = times(toMoon, 1 / md), rs = Math.asin(SUN / far), rm = Math.asin(MOON / md);
      const sep = Math.atan2(length(cross(aim, aimMoon)), dot(aim, aimMoon)), area = overlap(rs, rm, sep), central = sep <= Math.abs(rs - rm);
      return { alt, az, sunAlt: alt, area, sep, size: rm / rs, x: dot(aimMoon, R) / rs, y: dot(aimMoon, U) / rs, full: central && rm >= rs, ring: central && rm < rs };
    }
    // Lunar: the axis of Earth's shadow, where it passes the Moon (same shadow model as Astronomy Engine)
    const u = dot(m.earth, m.moon) / dot(m.earth, m.earth), off = sub(times(m.earth, u), m.moon), d = length(off);
    const umbra = SUN - (1 + u) * (SUN - 6459), penumbra = -SUN + (1 + u) * (SUN + 6459);
    const sunAlt = Math.asin(dot(g.up, toSun) / length(toSun)) * DEG, lean = Math.atan2(R[2], U[2]);     // lean: which way the Moon's north points
    return { alt, az, sunAlt, lean, area: u > 0 ? overlap(MOON, umbra, d) : 0, sep: d, size: umbra / MOON, outer: penumbra / MOON, x: dot(off, R) / MOON, y: dot(off, U) / MOON, full: d + MOON <= umbra, ring: false };
  }

  /* ── The whole eclipse from one place: when it starts, peaks and ends while the Sun or Moon is up ── */
  function seenFrom(ec, lat, lon) {
    const t = table(ec), v = ms => view(ec, ms, lat, lon), on = ms => { const q = v(ms); return q.alt >= 0 && q.area > 0; };
    const edge = (a, b) => { const first = on(a); for (let i = 0; i < 14; i++) { const c = (a + b) / 2; if (on(c) === first) a = c; else b = c; } return (a + b) / 2; };
    let best = null, begin = null, end = null, was = false;
    const look = ms => { const q = v(ms); if (q.alt >= 0 && q.area > 0 && (!best || q.area > best.area || (q.area === best.area && q.sep < best.sep))) best = { ...q, ms }; return q.alt >= 0 && q.area > 0; };
    for (let ms = t.from; ms <= t.to; ms += MIN) {
      const is = look(ms);
      if (is && begin === null) begin = was || ms === t.from ? ms : edge(ms - MIN, ms);
      if (is) end = ms; else if (was) end = edge(ms - MIN, ms);
      was = is;
    }
    if (!best) return { percent: 0, area: 0 };
    for (let s = 20000; s > 400; s /= 2) for (const d of [-2, -1, 1, 2]) look(best.ms + d * s);
    const out = { percent: toPercent(best.area, best.full), area: best.area, full: best.full, ring: best.ring, best: new Date(best.ms), begin: new Date(begin), end: new Date(end), at: best };
    if (best.full || best.ring) {                               // how long the total phase or the ring lasts here
      const deep = ms => { const q = v(ms); return q.alt >= 0 && (q.full || q.ring); };
      const reach = way => { let a = best.ms, s = way * (ec.kind === 'solar' ? 20000 : 4 * MIN); while (Math.abs(s) > 300) { if (deep(a + s)) a += s; else s /= 2; } return a; };
      out.deepFrom = new Date(reach(-1)); out.deepTo = new Date(reach(1)); out.deep = (out.deepTo - out.deepFrom) / 1000;
    }
    return out;
  }

  /* ── The best place to be ── */
  function bestPlace(ec, lat, lon) {
    if (ec.kind === 'lunar') {                                  // under the Moon at its deepest
      const m = moment(ec, table(ec).mid), d = length(m.moon);
      return { lat: Math.asin(m.moon[2] / d) * DEG, lon: wrap(Math.atan2(m.moon[1], m.moon[0]) * DEG - m.spin * DEG) };
    }
    const t = table(ec), score = (la, lo, every = 3) => { let s = -9; for (let ms = t.from; ms <= t.to; ms += every * MIN) { const q = view(ec, ms, la, lo); if (q.alt > 6) s = Math.max(s, -q.sep * DEG); } return s; };
    let here = null;
    if (ec.path) {                                              // the nearest point of the path with the Sun clear of the horizon
      let far = Infinity;
      ec.path.forEach((p, i) => { const q = ec.path[i + 1]; for (const k of q && Math.abs(q.lon - p.lon) < 90 ? [0, .25, .5, .75] : [0]) {
        const la = p.lat + (q ? q.lat - p.lat : 0) * k, lo = p.lon + (q ? q.lon - p.lon : 0) * k, d = distance(lat, lon, la, lo);
        if (d < far && score(la, lo) > -.2) { far = d; here = { lat: la, lon: lo }; }
      } });
    }
    if (!here) { let top = -9; for (let la = -80; la <= 80; la += 8) for (let lo = -180; lo < 180; lo += 10) { const s = score(la, lo, 9); if (s > top) { top = s; here = { lat: la, lon: lo }; } } }
    const fine = (la, lo) => { let s = -9; for (let ms = t.from; ms <= t.to; ms += MIN) { const q = view(ec, ms, la, lo); if (q.alt > 5) s = Math.max(s, -q.sep * DEG); } return s; };
    for (let step = ec.path ? .4 : 5, top = fine(here.lat, here.lon); step > .02; ) {   // then nudge to the centre line
      let better = null;
      for (let a = 0; a < 8; a++) { const la = Math.max(-89, Math.min(89, here.lat + step * Math.sin(a * Math.PI / 4))), lo = wrap(here.lon + step * Math.cos(a * Math.PI / 4) / Math.cos(la * RAD)), s = fine(la, lo); if (s > top + 1e-6) { top = s; better = { lat: la, lon: lo }; } }
      if (better) here = better; else step /= 2;
    }
    return here;
  }
  // When the event touches the Earth at all: the span of the timeline
  function span(ec) {
    const t = table(ec); let a = null, b = null;
    for (let ms = t.from; ms <= t.to; ms += MIN) {
      const m = moment(ec, ms); let on;
      if (ec.kind === 'solar') {                                // is any of the Moon's outer shadow on the Earth?
        const d = sub(m.moon, m.sun), D = length(d), ax = times(d, 1 / D), z = -dot(m.moon, ax), off = length([m.moon[0] + ax[0] * z, m.moon[1] + ax[1] * z, m.moon[2] + ax[2] * z]);
        on = off < EARTH + MOON + z * (SUN + MOON) / D;
      } else on = view(ec, ms, 0, 0).area > 0;
      if (on) { a ??= ms; b = ms; }
    }
    const pad = (ec.kind === 'solar' ? 6 : 25) * MIN; return [Math.max(t.from, a - pad), Math.min(t.to, b + pad)];
  }
  // Where the centre line of the Moon's shadow meets the ground right now, and the edge of the dark spot around it
  function shadowSpot(ec, ms) {
    const m = moment(ec, ms), ax = sub(m.moon, m.sun), D = length(ax), a = times(ax, 1 / D), b = dot(m.moon, a), c = dot(m.moon, m.moon) - (EARTH * .9985) ** 2, q = b * b - c;
    if (q < 0) return null;
    const p = sub(m.moon, times(a, b + Math.sqrt(q))), l = length(p), at = v => { const n = length(v); return [Math.atan2(v[1], v[0]) * DEG - m.spin * DEG, Math.atan(Math.tan(Math.asin(v[2] / n)) / (FLAT * FLAT)) * DEG]; };
    const [lon, lat] = at(p), here = view(ec, ms, lat, lon); if (!here.full && !here.ring) return { lat, lon: wrap(lon), edge: null };
    const n = times(p, 1 / l), e1 = (() => { const k = cross([0, 0, 1], n), L = length(k) || 1; return times(k, 1 / L); })(), e2 = cross(n, e1), edge = [];
    for (let i = 0; i <= 28; i++) {
      const w = i / 28 * 2 * Math.PI, dir = [0, 1, 2].map(j => e1[j] * Math.cos(w) + e2[j] * Math.sin(w)); let lo = 0, hi = .16;
      for (let j = 0; j < 10; j++) { const r = (lo + hi) / 2, [x, y] = at([0, 1, 2].map(j => n[j] * Math.cos(r) + dir[j] * Math.sin(r))), v = view(ec, ms, y, x); if ((v.full || v.ring) && v.alt > -.3) lo = r; else hi = r; }
      const [x, y] = at([0, 1, 2].map(j => n[j] * Math.cos(lo) + dir[j] * Math.sin(lo))); edge.push([wrap(x), y]);
    }
    return { lat, lon: wrap(lon), edge, ring: here.ring };
  }
  const wrap = lon => ((lon + 180) % 360 + 360) % 360 - 180;
  function distance(lat1, lon1, lat2, lon2) {
    const a = Math.sin((lat2 - lat1) * RAD / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin((lon2 - lon1) * RAD / 2) ** 2;
    return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  return { view, seenFrom, bestPlace, span, shadowSpot, moment, table, greatest, overlap, distance, wrap, ground, toPercent, SUN, MOON, EARTH };
})(typeof Astronomy === 'undefined' ? require('./lib/astronomy.browser.min.js') : Astronomy);
if (typeof module !== 'undefined') module.exports = EclipseSky;
