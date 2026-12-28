/* Saggart Sky Station: the sums. How bright the night sky is, how many stars that leaves, and whether the drive is worth it.
   Needs Astronomy Engine (positions of the Sun, Moon and planets) and data/stars.js (the star list).

   Sky darkness is in magnitudes per square arcsecond, the scale a sky quality meter uses: higher is darker, about 22 is natural.
   The two places' figures are from David Lorenz's 2025 light pollution atlas, at one point each.
   Moonlight: Krisciunas & Schaefer (1991). Twilight: Patat et al. (2006), V band. */
const SkyModel = (() => {
  const A = typeof Astronomy !== 'undefined' ? Astronomy : require('./lib/astronomy.browser.min.js');
  const D = Math.PI / 180, H = 36e5, TZ = 'Europe/Dublin';
  const HOME = { key: 'home', name: 'Saggart', lat: 53.279, lon: -6.445, high: 134, sqm: 18.81, city: 58 };     // city: compass direction of Dublin's glow
  const GAP = { key: 'gap', name: 'Sally Gap', lat: 53.14, lon: -6.31, high: 517, sqm: 20.76, city: 8 };
  const EXT = .25;                                                                                                 // light lost per airmass, a typical clear night near sea level

  /* brightness in nanolamberts and back */
  const toNL = v => 34.08 * Math.exp(20.7233 - .92104 * v), toMag = b => (20.7233 - Math.log(b / 34.08)) / .92104;
  const NATURAL = toNL(22);
  function moonNL(phaseAngle, moonAlt, alt, sep) {              // scattered moonlight at a height `alt`, `sep` degrees from the Moon
    if (moonAlt <= 0) return 0;
    const a = Math.abs(phaseAngle), I = 10 ** (-.4 * (3.84 + .026 * a + 4e-9 * a ** 4)), X = z => 1 / Math.sqrt(1 - .96 * Math.sin(z * D) ** 2), s = Math.max(10, sep);
    const f = 10 ** 5.36 * (1.06 + Math.cos(s * D) ** 2) + 10 ** (6.15 - s / 40);
    return f * I * 10 ** (-.4 * EXT * X(90 - moonAlt)) * (1 - 10 ** (-.4 * EXT * X(90 - alt)));
  }
  function twilightNL(sunAlt) {                                 // overhead, from the Sun 5 to 15 degrees down as measured, then fading out
    const z = 90 - sunAlt; if (z < 95) return toNL(11.84) * 10 ** (.4 * 1.5 * (95 - z)); if (z >= 105) return toNL(22.3 + 1.14 * (z - 105));
    const d = z - 95; return Math.max(0, toNL(11.84 + 1.518 * d - .057 * d * d) - toNL(21.9));
  }
  const faintest = nl => 7.93 - 5 * Math.log10(10 ** (4.316 - toMag(nl) / 5) + 1);        // faintest star an adapted eye can pick out
  const airmass = sinAlt => 1 / (sinAlt + .025 * Math.exp(-11 * sinAlt));

  /* where things are */
  const obs = p => (p.obs ??= new A.Observer(p.lat, p.lon, p.high));
  function where(body, t, p = HOME) {
    const d = new Date(t), e = A.Equator(body, d, obs(p), true, true), h = A.Horizon(d, obs(p), e.ra, e.dec, 'normal'); return { alt: h.altitude, az: h.azimuth, ra: e.ra * 15, dec: e.dec };
  }
  const sidereal = (t, p = HOME) => (A.SiderealTime(new Date(t)) * 15 + p.lon + 360) % 360;
  function moon(t, p = HOME) { const m = where('Moon', t, p), i = A.Illumination('Moon', new Date(t)); return { ...m, lit: i.phase_fraction, angle: i.phase_angle, waxing: A.MoonPhase(new Date(t)) < 180 }; }

  let list; const stars = () => (list ??= (S => { const o = []; for (let i = 0; i < S.length; i += 4) o.push([S[i] / 10 * D, Math.sin(S[i + 1] / 10 * D), Math.cos(S[i + 1] / 10 * D), S[i + 2] / 10]); return o; })(typeof STARS !== 'undefined' ? STARS : globalThis.STARS));
  function count(limit, t, p = HOME) {                          // stars above the horizon that beat the glow, dimmed as they get lower
    const L = sidereal(t, p) * D, sl = Math.sin(p.lat * D), cl = Math.cos(p.lat * D); let n = 0;
    for (const [ra, sd, cd, m] of stars()) { if (m > limit) break; const s = sd * sl + cd * cl * Math.cos(L - ra); if (s > .05 && m + EXT * (airmass(s) - 1) <= limit) n++; } return n;
  }
  function sky(p, t, sun = where('Sun', t, p).alt, mo = moon(t, p)) {                    // the sky overhead at one place and moment
    const nl = toNL(p.sqm) + moonNL(mo.angle, mo.alt, 90, 90 - mo.alt) + twilightNL(sun); return { nl, mag: toMag(nl), limit: faintest(nl), sun, moon: mo };
  }

  /* dates and clocks, always Irish time */
  const parts = t => Object.fromEntries(new Intl.DateTimeFormat('en-IE', { timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(t).map(x => [x.type, +x.value]));
  function noon(t) { const p = parts(t), base = Date.UTC(p.year, p.month - 1, p.day - (p.hour < 12 ? 1 : 0), 12); return base - (parts(base).hour - 12) * H; }   // the noon before this night

  function night(from, cloud) {                                 // one night, from sunset to sunrise in ten-minute steps
    const start = noon(from); const set = A.SearchRiseSet('Sun', obs(HOME), -1, new Date(start), 1).date.getTime(), rise = A.SearchRiseSet('Sun', obs(HOME), 1, new Date(set), 1).date.getTime();
    const steps = []; for (let t = Math.ceil(set / 6e5) * 6e5; t <= rise; t += 6e5) {
      const s = where('Sun', t).alt, m = moon(t), o = { t, sun: s, moon: m }; for (const p of [HOME, GAP]) o[p.key] = { ...sky(p, t, s, m), cloud: cloud?.(p.key, t) ?? null }; steps.push(o);
    }
    const low = Math.min(...steps.map(s => s.sun)), lim = Math.max(-12, low + 1.2); const dark = steps.filter(s => s.sun <= lim);
    return { start, set, rise, steps, dark, summer: low > -14 };
  }

  /* the answer */
  const LATEST = 1.5;                                           // nobody should have to be on a mountain road after half past one
  function best(n, key, after = 0) {                                       // the clearest two hours before then
    const p = key === 'home' ? HOME : GAP, late = n.start + (12 + LATEST) * H, all = n.dark.filter(s => s.t <= late && s[key].cloud != null), left = all.filter(s => s.t >= after), ok = left.length >= 6 ? left : all; let b = null;   // if the night has started, only what is left of it counts
    for (let i = 0; i + 12 < ok.length || i === 0; i += 3) {
      const w = ok.slice(i, i + 13); if (w.length < 6) break; const cloud = w.reduce((a, s) => a + s[key].cloud, 0) / w.length, worst = Math.max(...w.map(s => s[key].cloud)), mid = w[w.length >> 1], n2 = count(mid[key].limit, mid.t, p), seen = n2 * (1 - cloud / 100);
      if (!b || seen > b.seen) b = { from: w[0].t, to: w.at(-1).t, mid: mid.t, cloud, worst, stars: n2, seen, moon: mid.moon };
    }
    return b;
  }
  function answer(n, after) {
    const home = best(n, 'home', after), gap = best(n, 'gap', after); if (!home || !gap) return { say: null, home, gap };
    const clear = b => b.cloud <= 30 && b.worst <= 60, half = b => b.cloud <= 60; let say = 'in';
    if (clear(gap) && (gap.stars >= home.stars * 2 && gap.stars >= 700 || !half(home))) say = 'drive'; else if (clear(home)) say = 'look'; else if (half(home) || half(gap)) say = 'gaps';
    return { say, home, gap };
  }

  /* visible passes of the space station: high enough, dark on the ground, and the station still in sunlight */
  function passes(tle, from, to, sat, p = HOME) {
    const rec = sat.twoline2satrec(...tle), o = { latitude: p.lat * D, longitude: p.lon * D, height: p.high / 1000 }, out = []; let run = null;
    for (let t = from; t <= to; t += 2e4) {
      const d = new Date(t), pv = sat.propagate(rec, d); if (!pv?.position) continue; const look = sat.ecfToLookAngles(o, sat.eciToEcf(pv.position, sat.gstime(d))), alt = look.elevation / D;
      if (alt < 10) { if (run) { out.push(run); run = null; } t += alt < -20 ? 16e4 : 0; continue; }
      const v = A.GeoVector('Sun', d, true), r = Math.hypot(v.x, v.y, v.z), P = pv.position, along = (P.x * v.x + P.y * v.y + P.z * v.z) / r, off = Math.sqrt(P.x ** 2 + P.y ** 2 + P.z ** 2 - along ** 2), lit = along > 0 || off > 6371;
      if (!lit || where('Sun', t, p).alt > -6) { if (run) { out.push(run); run = null; } continue; }
      run ??= { points: [] }; run.points.push([t, alt, look.azimuth / D]);
    }
    if (run) out.push(run);
    return out.filter(r => r.points.length > 3 && Math.max(...r.points.map(q => q[1])) >= 20).map(r => ({ ...r, from: r.points[0][0], to: r.points.at(-1)[0], top: r.points.reduce((a, b) => b[1] > a[1] ? b : a) }));
  }
  const compass = az => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(((az % 360) + 360) % 360 / 45) % 8];
  return { HOME, GAP, TZ, H, D, NATURAL, EXT, toNL, toMag, moonNL, twilightNL, faintest, airmass, where, sidereal, moon, count, sky, parts, noon, night, best, answer, passes, compass };
})();
if (typeof module !== 'undefined') module.exports = SkyModel;
