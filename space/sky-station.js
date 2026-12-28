/* Saggart Sky Station: the picture, the time strip and the words. The sums are in sky-model.js. */
{
  const M = SkyModel, { HOME, GAP, H, D } = M, $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion:reduce)');
  const sky = $('sky'), g = sky.getContext('2d'), strip = $('strip'), sg = strip.getContext('2d'), stage = $('stage');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k), step = (a, b, v) => ease(clamp((v - a) / (b - a)));
  const nice = n => n < 100 ? Math.round(n / 5) * 5 : n < 1000 ? Math.round(n / 10) * 10 : Math.round(n / 50) * 50, num = n => nice(n).toLocaleString('en-IE');
  const fmt = (t, o) => new Intl.DateTimeFormat('en-IE', { timeZone: M.TZ, ...o }).format(t), clock = t => { const p = M.parts(Math.round(t / 6e4) * 6e4); return `${p.hour % 12 || 12}:${String(p.minute).padStart(2, '0')}${p.hour < 12 ? 'am' : 'pm'}`; };
  const about = t => { const p = M.parts(Math.round(t / 18e5) * 18e5), h = p.hour % 12 || 12; return p.hour === 0 && !p.minute ? 'midnight' : h + (p.minute ? ':30' : '') + (p.hour < 12 ? 'am' : 'pm'); };

  let tonight = 0, now = Date.now(), F = null, nights = [], N = 0, T = now, face = 180, faceTo = null, split = .5, bare = 0, bareTo = 0, tle = null, W = 0, Hh = 0, R = 1, hy = 0, dpr = 1;

  /* ---------- the forecast ---------- */
  const at = (key, name, t) => { const h = F?.[key === 'home' ? 0 : 1].hourly; if (!h) return null; const i = (t / 1000 - h.time[0]) / 3600, a = Math.floor(i); return a < 0 || a + 1 >= h.time.length || h[name][a] == null || h[name][a + 1] == null ? null : mix(h[name][a], h[name][a + 1], i - a); };
  const cloud = (key, t) => at(key, 'cloud_cover', t);
  const get = async (u, ms = 9000) => { const r = await fetch(u, { signal: AbortSignal.timeout(ms) }); if (!r.ok) throw Error(r.status); return r; };
  async function forecast() {
    if (globalThis.SAVED) { F = SAVED.places; now = SAVED.saved * 1000; return; }
    try { const c = JSON.parse(localStorage.getItem('sky-forecast')); if (c && now - c.at < 40 * 6e4) { F = c.F; return; } } catch {}
    F = await (await get(`https://api.open-meteo.com/v1/forecast?latitude=${HOME.lat},${GAP.lat}&longitude=${HOME.lon},${GAP.lon}&hourly=cloud_cover,temperature_2m,wind_speed_10m&timeformat=unixtime&timezone=Europe%2FDublin&past_days=1&forecast_days=9`)).json();
    try { localStorage.setItem('sky-forecast', JSON.stringify({ at: now, F })); } catch {}
  }
  async function orbit() {
    if (globalThis.SAVED) return SAVED.tle; const lines = s => s.split(/\r?\n/).filter(l => /^[12] /.test(l));
    try { return lines(await (await get('https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE')).text()); }
    catch { const j = await (await get('https://api.wheretheiss.at/v1/satellites/25544/tles')).json(); return [j.line1, j.line2]; }
  }

  /* ---------- the view: you stand level and look at the horizon, which stays a straight line ---------- */
  function project(az, alt) {
    const l = (az - face) * D, p = alt * D, k = 2 / (1 + Math.cos(p) * Math.cos(l)); return [W / 2 + R * k * Math.cos(p) * Math.sin(l), hy - R * k * Math.sin(p), Math.cos(p) * Math.cos(l)];
  }
  const CELL = 9; let gw = 0, gh = 0, cells = null, gridKey = ''; const small = document.createElement('canvas'), sc = small.getContext('2d'); let image;
  function grid() {                               // for every coarse patch of sky: where it is, once per view
    const key = [W, Hh, hy, Math.round(face * 4)].join(); if (key === gridKey) return; gridKey = key; gw = Math.ceil(W / CELL) + 1; gh = Math.ceil((hy + 10) / CELL) + 1; small.width = gw; small.height = gh; image = sc.createImageData(gw, gh);
    const n = gw * gh, c = cells = { alt: new Float32Array(n), az: new Float32Array(n), ha: new Float32Array(n), dec: new Float32Array(n), u: new Float32Array(n), v: new Float32Array(n), x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), cloud: { home: new Float32Array(n), gap: new Float32Array(n) } }, sl = Math.sin(HOME.lat * D), cl = Math.cos(HOME.lat * D);
    for (let j = 0, i = 0; j < gh; j++) for (let k = 0; k < gw; k++, i++) {
      const x = ((k + .5) * CELL - W / 2) / R, y = Math.max(.002, (hy - (j + .5) * CELL) / R), r = Math.hypot(x, y), q = 2 * Math.atan(r / 2), alt = Math.asin(clamp(y * Math.sin(q) / r, -1, 1)), az = face * D + Math.atan2(x * Math.sin(q), r * Math.cos(q)), sa = Math.sin(alt), ca = Math.cos(alt);
      const dec = Math.asin(sa * sl + ca * cl * Math.cos(az)), ha = Math.atan2(-Math.sin(az) * ca, sa * cl - ca * Math.cos(az) * sl), far = 1 / Math.max(sa, .05) * ca;
      c.alt[i] = alt / D; c.az[i] = az / D; c.ha[i] = ha / D; c.dec[i] = dec / D; c.u[i] = far * Math.sin(az); c.v[i] = far * Math.cos(az); c.x[i] = ca * Math.sin(az); c.y[i] = ca * Math.cos(az); c.z[i] = sa;
    }
  }

  /* cloud: soft noise, cut at the level that covers exactly the share of sky the forecast says */
  const NS = 256, noise = (() => {
    let s = 5; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, out = new Float32Array(NS * NS);
    for (const [n, a] of [[6, 1], [12, .55], [24, .3], [48, .16], [96, .08]]) { const L = Float32Array.from({ length: n * n }, rnd); for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) { const X = x / NS * n, Y = y / NS * n, i = X | 0, j = Y | 0, u = ease(X - i), v = ease(Y - j), q = (a1, b1) => L[(b1 % n) * n + a1 % n]; out[y * NS + x] += a * mix(mix(q(i, j), q(i + 1, j), u), mix(q(i, j + 1), q(i + 1, j + 1), u), v); } }
    return out;
  })(), ranks = Float32Array.from(noise).sort(), cut = c => ranks[Math.round(clamp(1 - c) * (ranks.length - 1))];
  const puff = (u, v) => { const x = ((u % NS) + NS) % NS, y = ((v % NS) + NS) % NS, i = x | 0, j = y | 0, i2 = (i + 1) % NS, j2 = (j + 1) % NS, a = x - i, b = y - j; return mix(mix(noise[j * NS + i], noise[j * NS + i2], a), mix(noise[j2 * NS + i], noise[j2 * NS + i2], a), b); };
  const milky = (ra, dec) => { const x = (((ra / 2.5 - .5) % 144) + 144) % 144, y = clamp((dec + 90) / 2.5 - .5, 0, 70.99), i = x | 0, j = y | 0, q = (a, b) => MILKY_WAY[b].charCodeAt(a % 144) - 48; return mix(mix(q(i, j), q(i + 1, j), x - i), mix(q(i, j + 1), q(i + 1, j + 1), x - i), y - j); };

  function paintSky(p, s, cover) {                // true relative brightness: town glow, moonlight and starlight, then an eye's response
    const c = cells, d = image.data, L = M.sidereal(T, HOME), art = M.toNL(p.sqm) - M.NATURAL, m = s.moon, mx = Math.cos(m.alt * D) * Math.sin(m.az * D), my = Math.cos(m.alt * D) * Math.cos(m.az * D), mz = Math.sin(m.alt * D), up = m.alt > 0, moonI = up ? M.moonNL(m.angle, m.alt, 90, 60) / 1 : 0;
    const sun = s.sunAt, tw = clamp((sun.alt + 17) / 17) ** 1.9, day = step(-7, 0, sun.alt), th = cut(cover), A = c.cloud[p.key], drift = T / 36e5 * 9 % NS, home = p.key === 'home', full = step(.86, 1, cover);
    for (let i = 0, k = 0; i < c.alt.length; i++, k += 4) {
      const alt = Math.max(0, c.alt[i]), low = 1 - c.z[i], side = Math.exp(-((((c.az[i] - p.city) % 360 + 540) % 360 - 180) ** 2) / 3200), glow = art * (.62 + 1.5 * low ** 2 + (home ? .9 : 5.5) * side * low ** 3);
      const mw = milky(L - c.ha[i], c.dec[i]) * step(2, 24, alt), star = M.NATURAL * (1 + .85 * mw + .5 * low ** 6);
      let moonl = 0; if (up) { const cs = c.x[i] * mx + c.y[i] * my + c.z[i] * mz, sep = Math.acos(clamp(cs, -1, 1)) / D; moonl = moonI * (.55 + .5 * cs * cs + 2.6 * Math.exp(-sep / 9) + .5 * low); }
      let r = star * .66 + glow * (home ? 1.12 : .84) + moonl * .74, gr = star * .8 + glow * (home ? .76 : .74) + moonl * .92, b = star * 1.3 + glow * (home ? .46 : .82) + moonl * 1.22;
      // cloud: lit from below by the town, from above by the Moon, or simply dark against the stars
      let a = 0; if (cover > .01) { a = full > .99 ? 1 : mix(step(th - .11, th + .15, puff(c.u[i] * 21 + drift, c.v[i] * 21)), 1, full); a = mix(a, cover, step(16, 5, alt) * .8); const lum = .75 + .5 * puff(c.u[i] * 30 + drift + 80, c.v[i] * 30) / 2, under = (art * (home ? 1.55 : 1.15) * (.8 + low * .9 + side * low * 2) + 34) * lum, over = moonI * 1.5 * lum; r = mix(r, under * (home ? 1.12 : .9) + over * .85, a); gr = mix(gr, under * (home ? .8 : .86) + over * .95, a); b = mix(b, under * (home ? .55 : .9) + over * 1.1, a); } A[i] = a;
      const K = .0003; r = 1 - Math.exp(-r * K); gr = 1 - Math.exp(-gr * K); b = 1 - Math.exp(-b * K);
      if (tw > 0) { const near = Math.exp(-((((c.az[i] - sun.az) % 360 + 540) % 360 - 180) ** 2) / 5200), e = Math.exp(-alt / 11) * near, q = clamp(tw * (.8 + .3 * low)); r = mix(r, mix(.13, .3, day) + .75 * e, q); gr = mix(gr, mix(.22, .47, day) + .3 * e, q); b = mix(b, mix(.45, .74, day) - .12 * e, q); if (a) { const v = .3 + .35 * day; r = mix(r, v + .22 * e, a * q * .75); gr = mix(gr, v + .03, a * q * .75); b = mix(b, v + .07, a * q * .75); } }
      d[k] = r * 255; d[k + 1] = gr * 255; d[k + 2] = b * 255; d[k + 3] = 255;
    }
    sc.putImageData(image, 0, 0);
  }

  /* ---------- stars, Moon, planets ---------- */
  const TINT = ['#a9c4ff', '#b8ceff', '#cfdeff', '#eef3ff', '#fff8ee', '#ffeed6', '#ffe0b5', '#ffd096', '#ffc27e', '#ffb46a'];
  const S = []; for (let i = 0; i < STARS.length; i += 4) S.push([STARS[i] / 10, STARS[i + 1] / 10, STARS[i + 2] / 10, STARS[i + 3], 0, 0, 0]); let starKey = '';
  function altaz(ra, dec, L) { const h = (L - ra) * D, d = dec * D, l = HOME.lat * D, sa = Math.sin(d) * Math.sin(l) + Math.cos(d) * Math.cos(l) * Math.cos(h); return [Math.asin(clamp(sa, -1, 1)) / D, Math.atan2(-Math.sin(h) * Math.cos(d), Math.sin(d) * Math.cos(l) - Math.cos(d) * Math.sin(l) * Math.cos(h)) / D]; }
  function place() {                              // where every star is on the screen, shared by both halves
    const L = M.sidereal(T, HOME), key = gridKey + '|' + L.toFixed(3); if (key === starKey) return; starKey = key;
    for (const s of S) { const [alt, az] = altaz(s[0], s[1], L); s[6] = alt; if (alt < .4) { s[4] = -99; continue; } const q = project(az, alt); if (q[2] < -.5) { s[4] = -99; continue; } s[4] = q[0]; s[5] = q[1]; }
  }
  const veil = (key, x, y) => { const i = clamp(Math.floor(x / CELL), 0, gw - 1), j = clamp(Math.floor(y / CELL), 0, gh - 1); return 1 - cells.cloud[key][j * gw + i]; };
  function drawStars(p, limit, x0, x1) {
    const big = clamp(R / 430, 1, 1.45);
    for (const s of S) {
      if (s[2] > limit) break; const x = s[4]; if (x < x0 - 4 || x > x1 + 4) continue; const y = s[5]; if (y < -4) continue; const dim = M.EXT * (M.airmass(Math.sin(s[6] * D)) - 1), d = limit - s[2] - dim; if (d <= 0) continue;
      const v = veil(p.key, x, y); if (v < .06) continue; const b = 5.2 - s[2] - dim * .8, r = (b > 0 ? .62 + b * .33 : .58) * big; g.globalAlpha = clamp((.4 + d * .45) * v); g.fillStyle = TINT[s[3]];
      if (r < .95) g.fillRect(x - r * .8, y - r * .8, r * 1.6, r * 1.6); else { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (s[2] < 1.6) { g.globalAlpha *= .16; g.beginPath(); g.arc(x, y, r * 3.4, 0, 7); g.fill(); } }
    }
    g.globalAlpha = 1;
  }
  const CALLED = { Orion: 'Orion', Bull: 'Taurus', Twins: 'Gemini', 'Big Dipper': 'The Plough', Cassiopeia: 'Cassiopeia', Lion: 'Leo', Swan: 'Cygnus', Lyre: 'Lyra', Pegasus: 'Pegasus', Herdsman: 'Boötes', Scorpion: 'Scorpius', Charioteer: 'Auriga', Virgin: 'Virgo', Andromeda: 'Andromeda', Perseus: 'Perseus', Hercules: 'Hercules', Eagle: 'Aquila' };
  function drawLines(p, limit) {
    const k = clamp((limit - 3.2) / 1.6) * clamp(1.1 - p.cover * 1.25); if (k < .08) return; const L = M.sidereal(T, HOME); g.lineWidth = 1; g.font = `600 13px ${getComputedStyle(document.body).fontFamily}`; g.textAlign = 'center';
    for (const [name, c, lines] of CONSTELLATIONS) {
      g.strokeStyle = `rgba(190,212,255,${.24 * k})`; g.beginPath(); for (const l of lines) { let pen = false; for (let i = 0; i < l.length; i += 2) { const [alt, az] = altaz(l[i] / 10, l[i + 1] / 10, L); if (alt < 1) { pen = false; continue; } const q = project(az, alt); if (q[2] < -.3) { pen = false; continue; } pen ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); pen = true; } } g.stroke();
      const [alt, az] = altaz(c[0] / 10, c[1] / 10, L); if (alt > 9 && CALLED[name]) { const q = project(az, alt); if (q[2] > 0 && clearOf(q[0], q[1])) { g.fillStyle = `rgba(200,218,255,${.62 * k})`; g.fillText(CALLED[name], q[0], q[1]); } }
    }
  }
  let box = [0, 0, 0, 0]; const clearOf = (x, y, w = 40) => x + w < box[0] || x - w > box[2] || y < box[1] || y > box[3];
  function drawMoon(m, k) {
    if (m.alt < -1) return; const [x, y, z] = project(m.az, m.alt); if (z < 0) return; const r = Math.max(13, R * .036), halo = g.createRadialGradient(x, y, r, x, y, r * 6); halo.addColorStop(0, `rgba(226,234,255,${.3 * m.lit * k})`); halo.addColorStop(1, 'rgba(226,234,255,0)'); g.fillStyle = halo; g.fillRect(x - r * 6, y - r * 6, r * 12, r * 12);
    // the lit limb points at the Sun
    const s = M.where('Sun', T), a = Math.atan2(Math.sin((s.az - m.az) * D), Math.cos(m.alt * D) * Math.tan(s.alt * D) - Math.sin(m.alt * D) * Math.cos((s.az - m.az) * D)); g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = .25 + .75 * k;
    g.fillStyle = '#2a3040'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.fillStyle = '#f6f1e2'; g.beginPath(); g.arc(0, 0, r, Math.PI, 0); const e = (1 - 2 * m.lit) * r; g.ellipse(0, 0, r, Math.abs(e), 0, 0, Math.PI, e > 0); g.fill();
    g.globalCompositeOperation = 'source-atop'; g.restore(); g.fillStyle = `rgba(255,255,255,${.4 + .5 * k})`; g.font = `600 14px ${getComputedStyle(document.body).fontFamily}`; g.textAlign = 'center'; if (clearOf(x, y + r + 12)) g.fillText('Moon', x, y + r + 17);
  }
  const PLANETS = [['Venus', '#fffbe8', 4], ['Jupiter', '#ffe9c4', 3.6], ['Mars', '#ff9a6b', 2.9], ['Saturn', '#ffe3a1', 2.7], ['Mercury', '#e9e2d8', 2.2]]; let planetKey = '', planetAt = [];
  function drawPlanets(p, s) {
    if (planetKey !== String(T)) { planetKey = String(T); planetAt = PLANETS.map(([n]) => M.where(n, T)); }
    PLANETS.forEach(([n, c, r], i) => { const o = planetAt[i]; if (o.alt < 1.5 || s.sun > (n === 'Venus' ? -2 : -6)) return; const [x, y, z] = project(o.az, o.alt); if (z < 0) return; const v = clamp(veil(p.key, x, y) * 1.1); if (v < .15) return; g.globalAlpha = v; g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.globalAlpha = v * .18; g.beginPath(); g.arc(x, y, r * 3, 0, 7); g.fill(); g.globalAlpha = v; g.font = `650 14px ${getComputedStyle(document.body).fontFamily}`; g.textAlign = 'left'; if (clearOf(x + 30, y, 30)) g.fillText(n, x + r + 6, y + 5); }); g.globalAlpha = 1;
  }
  function drawStation(p) {
    for (const o of nights[N]?.passes ?? []) if (T >= o.from - 6e4 && T <= o.to + 6e4) { const i = clamp((T - o.from) / 2e4, 0, o.points.length - 1), a = o.points[Math.floor(i)], b = o.points[Math.min(o.points.length - 1, Math.floor(i) + 1)], k = i % 1; const [x, y, z] = project(mix(a[2], b[2], k), mix(a[1], b[1], k)); if (z < 0) return; g.fillStyle = '#fff'; g.globalAlpha = veil(p.key, x, y); g.beginPath(); g.arc(x, y, 3.6, 0, 7); g.fill(); g.font = `650 14px ${getComputedStyle(document.body).fontFamily}`; g.fillText('Space Station', x + 10, y + 5); g.globalAlpha = 1; }
  }

  /* ---------- the two foregrounds ---------- */
  const town = (() => { let s = 23; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, out = []; for (let a = 0; a < 360;) { const w = 5 + rnd() * 4.5, h = 2 + rnd() * .8; out.push({ a, w, h, roof: 1.3 + rnd() * .6, pot: rnd() < .7 ? .2 + rnd() * .6 : 0, lit: [rnd() < .5, rnd() < .62, rnd() < .4, rnd() < .5], gap: rnd() < .22 ? 1.6 + rnd() * 3 : .3, tree: rnd() < .5 ? 1.8 + rnd() * 1.5 : 0 }); a += w + out.at(-1).gap; } return out; })();
  const dip = a => 1 - .92 * Math.exp(-((((a - 196) % 360 + 540) % 360 - 180) ** 2) / 225);
  const ridge = (a, k) => k ? (3.6 + 1.9 * Math.sin(a * D * 2 + 1) + 1.2 * Math.sin(a * D * 5 + 2) + .4 * Math.sin(a * D * 13)) * dip(a) : 1.5 + .9 * Math.sin(a * D * 3 + 4) + .5 * Math.sin(a * D * 8 + 1) + .16 * Math.sin(a * D * 31);
  function poly(pts, fill) { g.fillStyle = fill; g.beginPath(); pts.forEach((q, i) => { const [x, y] = project(...q); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.fill(); }
  const span = () => Math.min(330, Math.abs(4 * Math.atan(W / 2 / R / 2)) / D + 24);
  function ground(p, s) {
    const day = step(-9, 1, s.sun), half = span() / 2, base = p.key === 'home' ? [15, 13, 18] : [4, 8, 15], tone = (k = 0) => `rgb(${base.map((v, i) => Math.round(v + day * [22, 28, 44][i] + k)).join()})`;
    if (p.key === 'gap') {
      const line = k => { g.fillStyle = tone(k ? 13 : 0); g.beginPath(); g.moveTo(0, Hh); for (let x = 0; x <= W + 8; x += 8) { const a = face + 2 * Math.atan((x - W / 2) / R / 2) / D; g.lineTo(x, project(a, ridge(a, k))[1]); } g.lineTo(W, Hh); g.fill(); }; line(1); line(0);
      // somebody made the drive: a car, two people and a telescope
      const a = 193, b = ridge(a, 0) - .3, u = Math.max(6, R * .0195), [x, y, z] = project(a, b); if (z > .2) { g.save(); g.translate(x, y); g.scale(u, u); g.fillStyle = '#16243c'; g.beginPath(); g.moveTo(-3.1, .15); g.lineTo(-3.1, -.65); g.quadraticCurveTo(-2.9, -.95, -2.2, -1); g.lineTo(-1.5, -1.7); g.lineTo(.5, -1.7); g.lineTo(1.4, -1); g.lineTo(2.4, -.85); g.lineTo(2.6, .15); g.fill(); g.fillStyle = '#ffcf87'; g.beginPath(); g.moveTo(-1.35, -1.08); g.lineTo(-1.2, -1.52); g.lineTo(.35, -1.52); g.lineTo(.95, -1.08); g.fill(); g.fillStyle = '#ff4a3d'; g.fillRect(-3.12, -.75, .3, .3); g.fillStyle = '#02040a'; for (const w of [-1.9, 1.4]) { g.beginPath(); g.arc(w, .15, .48, 0, 7); g.fill(); }
        g.fillStyle = '#1b2b47'; for (const [q, h] of [[4.3, 1.75], [6.9, 1.6]]) { g.beginPath(); g.arc(q, -h, .25, 0, 7); g.fill(); g.beginPath(); g.roundRect(q - .28, -h + .24, .56, h, .2); g.fill(); } g.strokeStyle = '#3b527c'; g.lineWidth = .1; g.beginPath(); for (const q of [-.45, 0, .45]) { g.moveTo(5.7, -1); g.lineTo(5.7 + q, .2); } g.stroke(); g.lineWidth = .32; g.beginPath(); g.moveTo(5.3, -.8); g.lineTo(6.25, -1.75); g.stroke(); { const l = g.createRadialGradient(4.75, -.95, 0, 4.75, -.95, 2.6); l.addColorStop(0, 'rgba(255,70,50,.95)'); l.addColorStop(.1, 'rgba(255,60,45,.5)'); l.addColorStop(1, 'rgba(255,50,40,0)'); g.fillStyle = l; g.fillRect(2, -3.6, 5.5, 4); } g.restore(); }   // a red torch, to keep their eyes used to the dark
      return;
    }
    poly([[face - half, 0], ...Array.from({ length: 90 }, (_, i) => { const a = face - half + i * half / 44.5; return [a, 1.1 + .7 * Math.sin(a * D * 4)]; }), [face + half, 0]], tone(9)); g.fillStyle = tone(); g.fillRect(0, hy - 1, W, Hh - hy + 1);
    const near = a => ((a - face) % 360 + 540) % 360 - 180;
    for (const h of town) {
      const q = near(h.a); if (Math.abs(q) > half + 10) continue; const a = face + q, e = a + h.w, f = a + h.w / 2;
      if (h.tree && h.gap > 1) { const [x, y] = project(e + h.gap / 2, h.tree * .62), r = R * h.tree * .5 * D; g.fillStyle = tone(-3); g.beginPath(); g.arc(x, y, r, 0, 7); g.arc(x - r * .5, y + r * .5, r * .75, 0, 7); g.arc(x + r * .5, y + r * .5, r * .75, 0, 7); g.fill(); }
      poly([[a, -.3], [a, h.h], [f, h.h + h.roof], [e, h.h], [e, -.3]], tone()); if (h.pot) poly([[a + h.pot + .5, h.h], [a + h.pot + .5, h.h + h.roof + .35], [a + h.pot + 1.15, h.h + h.roof + .35], [a + h.pot + 1.15, h.h]], tone());
      const late = M.parts(T).hour, keep = late >= 1 && late < 6 ? .25 : late >= 23 || late < 1 ? .6 : 1; h.lit.forEach((on, i) => { if (!on || (i * 37 + h.a * 13) % 10 / 10 > keep) return; const wx = a + h.w * (.2 + .42 * (i % 2)), wy = i < 2 ? 1.35 : .35, w = h.w * .15; poly([[wx, wy], [wx, wy + .55], [wx + w, wy + .55], [wx + w, wy]], i % 3 ? '#ffc56e' : '#ffe0a6'); });
    }
    { const q = near(212); if (Math.abs(q) < half + 8) { const a = face + q; poly([[a - 3.4, 0], [a - 3.4, 3.4], [a - 1, 5], [a + 1.4, 3.4], [a + 1.4, 0]], tone(3)); poly([[a + 1.2, 0], [a + 1.2, 5.6], [a + 2.2, 9.4], [a + 3.2, 5.6], [a + 3.2, 0]], tone(3)); } }
    if (s.sun < -1) for (let k = 0; k < 18; k++) { const q = near(k * 20 + 9); if (Math.abs(q) > half + 4) continue; const [x, y] = project(face + q, 3.9), [, y0] = project(face + q, 0); g.strokeStyle = tone(-4); g.lineWidth = 2; g.beginPath(); g.moveTo(x, y0 + 4); g.lineTo(x, y); g.stroke(); const l = g.createRadialGradient(x, y, 0, x, y, R * .13); l.addColorStop(0, 'rgba(255,214,150,.85)'); l.addColorStop(.12, 'rgba(255,190,110,.34)'); l.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = l; g.fillRect(x - R * .13, y - R * .13, R * .26, R * .26); }
  }

  /* ---------- one frame ---------- */
  let countKey = '', counts = {};
  function draw() {
    if (!W) return; grid(); place(); const sunAt = M.where('Sun', T), moonAt = M.moon(T), x = Math.round(split * W);
    for (const [p, a, b] of [[HOME, 0, x], [GAP, x, W]]) {
      const s = { ...M.sky(p, T, sunAt.alt, moonAt), sunAt }, c = cloud(p.key, T), cover = (c ?? 0) / 100 * (1 - bare); p.cover = cover; p.s = s; if (b - a < 1) continue; g.save(); g.beginPath(); g.rect(a, 0, b - a, Hh); g.clip();
      paintSky(p, s, cover); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, gw, gh, 0, 0, gw * CELL, gh * CELL); drawLines(p, s.limit); drawStars(p, s.limit, a, b); drawPlanets(p, s); drawStation(p); { const q = project(moonAt.az, moonAt.alt); drawMoon(moonAt, q[1] > 0 ? veil(p.key, clamp(q[0], a, b), clamp(q[1], 0, hy)) : 1); } ground(p, s); g.restore();
    }
    g.textAlign = 'center'; g.font = `650 13px ${getComputedStyle(document.body).fontFamily}`; g.fillStyle = '#ffffffb8'; for (let i = 0; i < 16; i++) { const q = ((i * 22.5 - face) % 360 + 540) % 360 - 180; if (Math.abs(q) > span() / 2) continue; const [px] = project(face + q, 0); if (px > 12 && px < W - 12 && Math.abs(px - split * W) > 30) g.fillText(['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'][i], px, hy + 17); }
    figures(); drawStrip();
  }
  function figures() {
    const key = Math.round(T / 3e5) + '|' + bare.toFixed(1); if (key !== countKey) { countKey = key; for (const p of [HOME, GAP]) counts[p.key] = M.count(p.s.limit, T, p); }
    for (const [p, n, c] of [[HOME, 'nHome', 'cHome'], [GAP, 'nGap', 'cGap']]) { const seen = counts[p.key] * (1 - p.cover), pc = cloud(p.key, T); $(n).textContent = seen < 3 ? 'No stars' : (seen < 1000 ? num(seen) : num(seen)) + ' stars'; $(c).textContent = pc == null ? '' : bare > .5 ? `if it were clear` : `${Math.round(pc)}% cloud`; }
  }

  /* ---------- the strip: a bright bar means clear sky ---------- */
  function words() { const r = $('why').getBoundingClientRect(), o = stage.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents($('say')); const q = range.getBoundingClientRect(); box = [r.left - 6, 0, Math.max(r.left + Math.min(r.width, 560), q.right) + 6, r.bottom - o.top + 8]; }
  const X = t => 2 + (t - nights[N].set) / (nights[N].rise - nights[N].set) * (W - 48);
  function drawStrip() {
    const n = nights[N]; if (!n) return; const w = W - 44, h = strip.clientHeight; if (strip.width !== Math.round(w * dpr) || strip.height !== Math.round(h * dpr)) { strip.width = w * dpr; strip.height = h * dpr; } sg.setTransform(dpr, 0, 0, dpr, 0, 0); sg.clearRect(0, 0, w, h);
    const f = getComputedStyle(document.body).fontFamily, bar = (h - 24) / 2 - 2, top = 2; const lanes = [[HOME, '255,183,101', top], [GAP, '165,211,255', top + bar + 3]];
    for (const [p, c, y] of lanes) { sg.fillStyle = '#05070fb0'; sg.fillRect(0, y, w, bar); const l = sg.createLinearGradient(0, 0, w, 0); for (const s of n.steps) { const cl = s[p.key].cloud; if (cl != null) l.addColorStop(clamp(X(s.t) / w), `rgba(${c},${((.09 + .91 * (1 - cl / 100) ** 1.15) * (s.sun > -12 ? .3 + .7 * clamp(-s.sun / 12) ** 2 : 1)).toFixed(3)})`); } sg.fillStyle = l; sg.fillRect(0, y, w, bar); }
    sg.font = `650 13px ${f}`; sg.textBaseline = 'middle'; for (const [p, , y] of lanes) { const s0 = n.steps.filter(s => X(s.t) > 10 && X(s.t) < 72), lum = s0.reduce((a, s) => a + (1 - (s[p.key].cloud ?? 100) / 100) * (.3 + .7 * clamp(-s.sun / 12) ** 2), 0) / (s0.length || 1); sg.fillStyle = lum > .5 ? '#05070f' : '#fff'; sg.textAlign = 'left'; sg.fillText(p.name, 8, y + bar / 2 + 1); }
    sg.textBaseline = 'alphabetic'; sg.font = `600 13px ${f}`; sg.fillStyle = '#d6dded'; for (let t = Math.ceil(n.set / H) * H; t < n.rise; t += H) { const hr = M.parts(t).hour, x = X(t); if (hr % (w < 500 ? 3 : 1)) continue; if (x < 12 || x > w - 14 || Math.abs(x - X(T)) < (hr % 12 ? 42 : 56)) continue; sg.textAlign = 'center'; sg.fillText(hr === 0 ? (w < 500 ? '12am' : 'midnight') : (hr % 12 || 12) + (hr < 12 ? 'am' : 'pm'), x, h - 6); }
    for (const o of n.passes ?? []) { sg.fillStyle = '#fff'; sg.beginPath(); sg.arc(X(o.top[0]), top + bar + 1, 3, 0, 7); sg.fill(); }
    const x = X(T); sg.fillStyle = '#fff'; sg.fillRect(x - 1.5, 0, 3, h - 20); const lab = clock(T); sg.font = `700 14px ${f}`; const lw = sg.measureText(lab).width + 14, lx = clamp(x - lw / 2, 0, w - lw); sg.beginPath(); sg.roundRect(lx, h - 21, lw, 21, 3); sg.fill(); sg.fillStyle = '#05070f'; sg.textAlign = 'center'; sg.fillText(lab, lx + lw / 2, h - 6);
    strip.setAttribute('aria-valuenow', Math.round((T - n.set) / (n.rise - n.set) * 100)); strip.setAttribute('aria-valuetext', `${clock(T)}. ${['home', 'gap'].map(k => { const c = cloud(k, T); return `${k === 'home' ? 'Saggart' : 'Sally Gap'} ${c == null ? 'no forecast' : Math.round(c) + '% cloud'}`; }).join(', ')}`);
  }

  /* ---------- the words ---------- */
  const SAY = { drive: ['Drive out.', 'Drive'], look: ['Stay home, look up.', 'Look'], gaps: ['Wait for a gap.', 'Gaps'], in: ['Stay in.', 'In'] };
  const longDay = t => `${fmt(t, { weekday: 'long' })} ${fmt(t, { day: 'numeric', month: 'long' })}`;
  const window2 = b => { const a = about(b.from), z = about(b.to), same = a.slice(-2) === z.slice(-2) && /[ap]m$/.test(a); return `${same ? a.slice(0, -2) : a} to ${z}`; };
  const isTonight = n => n.start === tonight, dayName = n => isTonight(n) ? 'tonight' : fmt(n.start, { weekday: 'long' });
  function reason(n) {
    const { say, home, gap } = n; if (!say) return F ? 'This night is too far ahead for a cloud forecast.' : 'The cloud forecast isn’t loading, so there’s no answer. The stars and Moon below are still right.';
    const t = at('gap', 'temperature_2m', gap.mid), ice = say === 'drive' && t <= 2 ? ` It’ll be about ${Math.round(t)}° up there, so watch for ice.`.replace('-', '−') : '';
    if (say === 'drive') return `Sally Gap should be clear from about ${window2(gap)}, with ${num(gap.stars)} stars. ${home.cloud > 60 ? 'Saggart is under cloud.' : `Saggart would show you ${num(home.stars)}.`}${ice}`;
    if (say === 'look') return `Saggart should be clear from about ${window2(home)}. ${gap.cloud > 45 ? 'The mountains are under cloud, so save the drive.' : 'The Moon is too bright to make the drive worth it.'}`;
    if (say === 'gaps') { const b = home.cloud <= gap.cloud + 8 ? home : gap; return `Broken cloud. The best chance is ${b === home ? 'Saggart' : 'Sally Gap'}, from about ${window2(b)}.`; }
    const later = nights.find(o => o.start > n.start && (o.say === 'drive' || o.say === 'look')); return `Too much cloud over Saggart and the mountains.${later ? ` ${dayName(later)[0].toUpperCase() + dayName(later).slice(1)} looks better.` : isTonight(n) ? ' No clear night in the next week yet.' : ''}`;
  }
  function choose(i, first) {
    N = i; const n = nights[i]; $('when').textContent = (isTonight(n) ? 'Tonight, ' : '') + longDay(n.start); $('say').textContent = n.say ? SAY[n.say][0] : F ? 'Too soon to say.' : 'No forecast.'; $('why').textContent = reason(n); words();
    [...$('nights').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); const b = n.say === 'drive' ? n.gap : n.say ? (n.home?.seen ?? 0) >= (n.gap?.seen ?? 0) ? n.home : n.gap : null, live = isTonight(n) && now > n.dark[0].t && now < n.rise, to = live ? now : b?.mid ?? n.dark[Math.min(n.dark.length - 1, 24)].t; list(n);
    if (calm.matches) { T = to; go(); } else run(first ? n.set : T >= n.set && T <= n.rise ? T : n.set, to, first ? 3600 : 1800);
  }
  let film = null; const run = (a, b, ms) => { film = { a, b, ms, at: performance.now() }; go(); };
  function list(n) {
    const lim = n.dark.filter(s => s.t <= n.start + 13.5 * H), D2 = lim.length ? lim : n.dark, out = [], top = (body, fn) => { let b = null; for (const s of D2) { const o = fn(s.t); if (!b || o.alt > b.alt) b = { ...o, t: s.t }; } return b; }, fixed = (ra, dec) => t => { const [alt, az] = altaz(ra, dec, M.sidereal(t, HOME)); return { alt, az }; };
    const dir = o => `${M.compass(o.az)}, ${o.alt > 60 ? 'nearly overhead' : o.alt > 35 ? 'high up' : o.alt > 18 ? 'a third of the way up' : 'low down'}`;
    const m = top('Moon', t => M.moon(t)), rise = Astronomy.SearchRiseSet('Moon', HOME.obs, 1, new Date(n.set), 1)?.date, phase = (x => x.lit > .97 ? 'Full' : x.lit > .55 ? (x.waxing ? 'Growing' : 'Shrinking') + ', past half' : x.lit > .45 ? 'Half lit' : x.lit > .04 ? 'A crescent' : 'New')(M.moon(n.start + 10 * H));
    if (m.alt > 4) out.push(['Moon', `${phase}. Best at ${clock(m.t)}, ${dir(m)}`, m]); else if (rise && rise < n.rise) { const t = Math.min(rise.getTime() + 1.5 * H, n.rise), o = M.where('Moon', t); out.push(['Moon', `${phase}. Rises at ${clock(rise.getTime())}, so the evening is dark`, { ...o, t }]); } else out.push(['No Moon', 'Down all evening, so the sky is as dark as it gets', { az: 180, t: D2[D2.length >> 1].t }]);
    for (const [name] of PLANETS) { const o = top(name, t => M.where(name, t)); if (o.alt > 10) out.push([name, `Best at ${clock(o.t)}, ${dir(o)}${name === 'Jupiter' ? '. Binoculars show its moons' : name === 'Saturn' ? '. A small telescope shows the rings' : ''}`, o]); }
    for (const [name, ra, dec, min, note] of [['Orion Nebula', 83.8, -5.4, 18, 'A faint smudge in Orion’s sword, lovely in a small telescope'], ['Pleiades', 56.75, 24.1, 30, 'A tiny cluster. Count how many you can see'], ['Andromeda Galaxy', 10.7, 41.3, 35, 'The furthest thing you can see without a telescope, from a dark place'], ['Summer Triangle', 297.7, 33, 45, 'Three bright stars with the Milky Way running through them'], ['Hercules Cluster', 250.4, 36.5, 40, 'A ball of stars, for a small telescope']]) { const o = top(name, fixed(ra, dec)); if (o.alt > min && out.length < 9) out.push([name, `${note}. ${clock(o.t)}, ${dir(o)}`, o]); }
    $('upTitle').textContent = isTonight(n) ? 'Up there tonight' : `Up there on ${fmt(n.start, { weekday: 'long' })}`; $('up').replaceChildren(...out.map(([a, b, o]) => { const li = document.createElement('li'), bt = document.createElement('button'), x = document.createElement('b'), y = document.createElement('span'); bt.type = 'button'; x.textContent = a; y.textContent = b; bt.append(x, y); bt.onclick = () => { stage.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); turn(o.az); if (calm.matches) { T = o.t; go(); } else run(T, o.t, 1500); }; li.append(bt); return li; })); station(n);
  }
  function station(n) {
    const e = $('station'); if (!n.passes) { e.hidden = true; return; } e.hidden = false; const p = n.passes[0];
    e.textContent = p ? `The International Space Station crosses at ${clock(p.from)}, from the ${M.compass(p.points[0][2])} to the ${M.compass(p.points.at(-1)[2])}, brighter than any star. No telescope needed.` : nextPass ? `The International Space Station isn’t visible ${isTonight(n) ? 'tonight' : 'that night'}. Its next run of passes over Saggart should start around ${fmt(nextPass, { day: 'numeric', month: 'long' })}.` : 'The International Space Station isn’t visible for the next month.';
  }
  let nextPass = null;
  const turn = az => { faceTo = face + ((az - face) % 360 + 540) % 360 - 180; if (calm.matches) { face = faceTo; faceTo = null; } go(); };

  /* ---------- the loop: only runs while something is moving ---------- */
  let on = false, last = 0; function go() { if (!on) { on = true; last = performance.now(); requestAnimationFrame(tick); } }
  function tick(now2) {
    const dt = Math.min(.1, (now2 - last) / 1000); last = now2; let more = false;
    if (film) { const k = clamp((now2 - film.at) / film.ms); T = mix(film.a, film.b, ease(k)); if (k >= 1) { T = film.b; film = null; } else more = true; }
    if (faceTo != null) { face += (faceTo - face) * Math.min(1, dt * 6); if (Math.abs(faceTo - face) < .2) { face = faceTo; faceTo = null; } else more = true; }
    if (Math.abs(bareTo - bare) > .01) { bare += (bareTo - bare) * Math.min(1, dt * 5); more = true; } else bare = bareTo;
    draw(); if (more) requestAnimationFrame(tick); else on = false;
  }

  /* ---------- hands ---------- */
  const aim = () => { const f = (Math.round(face) % 360 + 360) % 360; sky.setAttribute('aria-valuenow', f); sky.setAttribute('aria-valuetext', M.compass(f)); };
  let hold = null; sky.addEventListener('pointerdown', e => { hold = { x: e.clientX, f: face }; faceTo = null; sky.setPointerCapture(e.pointerId); sky.classList.add('held'); });
  sky.addEventListener('pointermove', e => { if (hold) { face = hold.f - (e.clientX - hold.x) / R / D * .9; aim(); go(); } }); for (const n of ['pointerup', 'pointercancel']) sky.addEventListener(n, () => { hold = null; sky.classList.remove('held'); });
  sky.addEventListener('keydown', e => { const d = { ArrowLeft: -10, ArrowRight: 10 }[e.key]; if (d) { e.preventDefault(); turn((faceTo ?? face) + d); setTimeout(aim, 400); } });
  const sp = $('split'), setSplit = v => { split = clamp(v, 0, 1); sp.style.left = split * 100 + '%'; sp.setAttribute('aria-valuenow', Math.round(split * 100)); sp.setAttribute('aria-valuetext', `${Math.round(split * 100)}% Saggart, ${Math.round(100 - split * 100)}% Sally Gap`); go(); };
  sp.addEventListener('pointerdown', e => { sp.setPointerCapture(e.pointerId); sp.drag = true; }); sp.addEventListener('pointermove', e => { if (sp.drag) setSplit(clamp(e.clientX / W, .02, .98)); }); for (const n of ['pointerup', 'pointercancel']) sp.addEventListener(n, () => { sp.drag = false; });
  sp.addEventListener('keydown', e => { const d = { ArrowLeft: -.05, ArrowRight: .05, Home: -1, End: 1 }[e.key]; if (d) { e.preventDefault(); setSplit(split + d); } });
  const scrub = e => { const n = nights[N], k = clamp((e.clientX - 22) / (W - 44)); film = null; T = Math.round(mix(n.set, n.rise, k) / 6e4) * 6e4; go(); };
  strip.addEventListener('pointerdown', e => { if (!nights.length) return; strip.setPointerCapture(e.pointerId); strip.drag = true; scrub(e); }); strip.addEventListener('pointermove', e => strip.drag && scrub(e)); for (const n of ['pointerup', 'pointercancel']) strip.addEventListener(n, () => { strip.drag = false; });
  strip.addEventListener('keydown', e => { const d = { ArrowLeft: -6e5, ArrowRight: 6e5, PageDown: -H, PageUp: H }[e.key], n = nights[N]; if (d && n) { e.preventDefault(); film = null; T = clamp(T + d, n.set, n.rise); go(); } });
  $('lift').onclick = () => { bareTo = bareTo ? 0 : 1; if (calm.matches) bare = bareTo; $('lift').setAttribute('aria-pressed', !!bareTo); $('lift').textContent = bareTo ? 'Bring the clouds back' : 'Take the clouds away'; go(); };

  function size() {
    W = stage.clientWidth; Hh = stage.clientHeight; dpr = Math.min(2, devicePixelRatio || 1); sky.width = W * dpr; sky.height = Hh * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const dock = document.querySelector('.dock').offsetHeight; hy = Hh - dock - 26; R = hy / (2 * Math.tan(36 * D)); sp.style.height = hy + 60 + 'px'; gridKey = starKey = ''; if (nights.length) words(); go();
  }
  async function start() {
    let failed = false; try { await forecast(); } catch { failed = true; } let first = M.noon(now); if (now > M.night(first).rise) first = M.noon(first + 30 * H); tonight = first; nights = Array.from({ length: 7 }, (_, i) => { const n = M.night(first + i * 864e5 + 6 * H, cloud); return Object.assign(n, M.answer(n, now)); });
    $('nights').replaceChildren(...nights.map((n, i) => { const b = document.createElement('button'), d = document.createElement('b'); b.type = 'button'; d.textContent = fmt(n.start, { weekday: 'short' }); b.append(d, n.say ? SAY[n.say][1] : '–'); if (n.say) b.dataset.say = n.say; b.onclick = () => choose(i); return b; }));
    const h0 = HOME, dark = [['Saggart', '18 times the natural glow', 18.81], ['Sally Gap', '18 km south-east', 20.76], ['Davagh Forest, Tyrone', 'dark sky park', 21.57], ['Ballycroy, Mayo', 'dark sky park', 21.87], ['Ballinskelligs, Kerry', 'dark sky reserve', 21.90]], base = nights[0].start + 10 * H, cs = dark.map(d => M.count(M.faintest(M.toNL(d[2])), base, h0)), most = Math.max(...cs);
    $('dark').innerHTML = dark.map((d, i) => `<li><b>${d[0]}<small>${d[1]}</small></b><span class="bar2"><i style="width:${(cs[i] / most * 78).toFixed(1)}%"></i>${num(cs[i])}</span></li>`).join('');
    if (globalThis.SAVED) $('source').insertAdjacentText('beforeend', ` This preview uses the forecast saved on ${longDay(now)} at ${clock(now)}.`); setSplit(.5); size(); choose(0, true); aim(); new ResizeObserver(size).observe(stage);
    try { tle = await orbit(); const all = M.passes(tle, nights[0].set, nights[0].set + 28 * 864e5, satellite); nights.forEach(n => n.passes = all.filter(p => p.from > n.set && p.to < n.rise)); nextPass = all[0]?.from; station(nights[N]); go(); } catch (e) { console.warn('Space Station orbit not available', e); }
  }
  (document.fonts?.load ? Promise.race([document.fonts.load('700 20px "Instrument Sans"'), new Promise(r => setTimeout(r, 1500))]).catch(() => {}) : Promise.resolve()).then(start);
  globalThis.skyStation = { set(o) { film = null; if (o.t) T = o.t; if (o.face != null) face = o.face; if (o.split != null) setSplit(o.split); if (o.bare != null) bare = bareTo = o.bare; if (o.night != null) { N = o.night; } draw(); }, get state() { return { T, face, split, N, nights }; } };
}
