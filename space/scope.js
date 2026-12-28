/* Looking through our own telescope, a Celestron StarSense Explorer LT 114AZ: a 114 mm mirror, 1,000 mm focal length, 25 mm and 10 mm eyepieces and a 2x Barlow lens.
   Deep-sky photos: Digitized Sky Survey, coloured by CDS. "By eye" works out how much of each photo would beat the sky's glow at each place. */
const Scope = (() => {
  const M = SkyModel, D = Math.PI / 180, $ = id => document.getElementById(id), KM = 149597870.7;
  const DEEP = [   // name, file, right ascension, declination, width of the photo in degrees, where to centre it at high power, what it is
    { name: 'Orion Nebula', id: 'M42', file: 'orion-nebula', ra: 83.82, dec: -5.39, wide: 1.3, hi: [.51, .53], low: 12, what: 'Stars being born, about 1,300 light years away. It’s the fuzzy one in Orion’s sword.' },
    { name: 'Pleiades', id: 'M45', file: 'pleiades', stars: true, ra: 56.75, dec: 24.12, wide: 1.6, hi: [.43, .5], low: 15, what: 'A young family of stars about 440 light years away. It looks best at low power.' },
    { name: 'Andromeda Galaxy', id: 'M31', file: 'andromeda-galaxy', ra: 10.685, dec: 41.269, wide: 1.6, hi: [.5, .5], low: 20, what: 'Another galaxy, 2.5 million light years away. The light you’d see left before there were people.' },
    { name: 'Double Cluster', id: 'NGC 869', file: 'double-cluster', stars: true, ra: 35, dec: 57.13, wide: 1.3, hi: [.59, .49], low: 20, what: 'Two clusters side by side, about 7,500 light years away.' },
    { name: 'Beehive Cluster', id: 'M44', file: 'beehive', stars: true, ra: 130.05, dec: 19.65, wide: 1.6, hi: [.5, .52], low: 20, what: 'A loose swarm of stars about 600 light years away, in Cancer.' },
    { name: 'Hercules Cluster', id: 'M13', file: 'hercules-cluster', ra: 250.42, dec: 36.46, wide: 1.3, hi: [.5, .5], low: 25, what: 'Hundreds of thousands of stars in a ball, more than 20,000 light years away.' },
    { name: 'Bode’s and Cigar galaxies', id: 'M81', file: 'm81-m82', ra: 148.93, dec: 69.37, wide: 1.3, hi: [.51, .735], low: 25, what: 'Two galaxies in one view, about 12 million light years away. They need a dark place.' },
    { name: 'Dumbbell Nebula', id: 'M27', file: 'dumbbell-nebula', ra: 299.9, dec: 22.72, wide: 1.3, hi: [.5, .5], low: 20, what: 'Gas thrown off by a dying star, about 1,300 light years away.' }];
  const NEAR = { Moon: 'Craters show best along the edge between light and dark, where the shadows are long.', Jupiter: 'The dots beside it are its biggest moons, where they are at this moment. They move from night to night.', Saturn: 'Tiny, but you can’t mistake the rings.', Mars: 'A small orange disc. It’s biggest when Earth passes close to it, about every two years.', Venus: 'It has phases, like the Moon.', Mercury: 'Small, low and quick to set.' };
  const SIZE = { Jupiter: 71492, Saturn: 60268, Mars: 3396, Venus: 6052, Mercury: 2440 };
  const GLASS = { 40: 'The 25 mm eyepiece', 100: 'The 10 mm eyepiece', 200: 'The 10 mm eyepiece with the Barlow lens' };
  const box = $('scope'), cv = $('glass'), g = cv.getContext('2d'), pics = {}; let it = null, power = 40, photo = false, cut = .5, T = 0, wake = null, over = false; try { over = localStorage.getItem('sky-over') === '1'; } catch {}
  const load = n => pics[n] ??= new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = `img/scope/${n}.jpg`; });
  const view = () => 50 / power / (it.near && it.name !== 'Moon' ? 2.2 : 1);      // how much sky the circle shows, in degrees. For the planets it's the middle of the view, closer to the size they look at the eyepiece

  function open(name, t) {
    const deep = DEEP.find(d => d.name === name); it = deep ?? { name, near: true, what: NEAR[name] }; T = t; photo = false; cut = .5; power = { Jupiter: 100, Saturn: 200, Mars: 200, Venus: 100, Mercury: 200 }[name] ?? 40;
    $('scopeName').textContent = it.name; $('scopeWhat').textContent = it.what; $('seen').hidden = $('sides2').hidden = !deep; $('x200').hidden = !!deep; wake = document.activeElement; if (!box.open) box.showModal(); draw();
  }
  function buttons() { for (const p of [40, 100, 200]) $('x' + p).setAttribute('aria-pressed', power === p); $('over').setAttribute('aria-pressed', over); $('byEye').setAttribute('aria-pressed', !photo); $('byPhoto').setAttribute('aria-pressed', photo); $('sides2').style.visibility = photo ? 'hidden' : ''; $('cut').hidden = !it || it.near || photo; $('cut').style.left = cut * 100 + '%'; $('cut').setAttribute('aria-valuenow', Math.round(cut * 100)); $('cut').setAttribute('aria-valuetext', `${Math.round(cut * 100)}% Saggart, ${Math.round(100 - cut * 100)}% Sally Gap`); }

  let job = 0; async function draw() {
    const mine = ++job; buttons(); const s = cv.clientWidth, d = Math.min(2, devicePixelRatio || 1), n = Math.round(s * d); if (!s) return; let done;
    if (it.near) done = it.name === 'Moon' ? await moon(n) : planet(n); else done = await deep(n); if (mine !== job) return;
    if (cv.width !== n) cv.width = cv.height = n; g.clearRect(0, 0, n, n); if (done) { g.save(); if (over && it.name === 'Moon') { g.translate(n, n); g.rotate(Math.PI); } g.drawImage(done, 0, 0); g.restore(); } else { g.fillStyle = '#d6dded'; g.font = `${16 * d}px sans-serif`; g.textAlign = 'center'; g.fillText('The picture didn’t load', n / 2, n / 2); }
    $('scopeNote').textContent = (over ? 'Upside down, the way the telescope’s mirror shows it. ' : '') + (it.near ? `${GLASS[power]}${it.name === 'Moon' ? '' : ', the middle of the view'}, at ${clock(T)}.` : photo ? 'A long photograph. No eye sees this much at the eyepiece.' : `${GLASS[power]}. ${it.stars ? '' : 'Expect grey: your eye can’t pick out colour in light this faint. '}It’s ${it.id} in the StarSense app.`);
  }
  const clock = t => { const p = M.parts(t); return `${p.hour % 12 || 12}:${String(p.minute).padStart(2, '0')}${p.hour < 12 ? 'am' : 'pm'}`; };
  const blank = n => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
  function edge(q, n) { q.globalCompositeOperation = 'destination-in'; const e = q.createRadialGradient(n / 2, n / 2, n * .485, n / 2, n / 2, n * .5); e.addColorStop(0, '#000'); e.addColorStop(1, '#0000'); q.fillStyle = e; q.fillRect(0, 0, n, n); q.globalCompositeOperation = 'source-over'; }

  async function deep(n) {
    const pic = await load(it.file + (photo ? '' : '-eye')); if (!pic) return null; const c = blank(n), q = c.getContext('2d', { willReadFrequently: true }), w = view() / it.wide * pic.width, [hx, hy] = power === 40 ? [.5, .5] : it.hi; q.imageSmoothingQuality = 'high'; q.fillStyle = '#000'; q.fillRect(0, 0, n, n);
    { const k = n / w; q.save(); q.translate(n / 2, n / 2); q.rotate(tilt(it.ra, it.dec) + (over ? Math.PI : 0)); q.drawImage(pic, -hx * pic.width * k, -hy * pic.height * k, pic.width * k, pic.height * k); q.restore(); }       // straight up in the sky is up in the view
    if (!photo) {                                                 // light from the object plus light from the sky, then an eye's response. More power spreads both thinner
      const im = q.getImageData(0, 0, n, n), d = im.data, thin = (40 / power) ** 2, glow = [M.HOME, M.GAP].map(p => M.sky(p, T).nl * thin), K = .00062 * (power === 40 ? 1 : 2.4), O = Float32Array.from({ length: 256 }, (_, i) => 3600 * (Math.max(0, i - 9) / 246) ** 2.5 * thin), edgeX = Math.round(cut * n);
      const look = glow.map((b, k) => Array.from({ length: 256 }, (_, i) => { const a = b * K, o = O[i] * K; return [1 - Math.exp(-(a * (k ? .78 : 1.02) + o * .9)), 1 - Math.exp(-(a * (k ? .86 : .8) + o * .98)), 1 - Math.exp(-(a * (k ? 1.05 : .56) + o))].map(v => v * 255); }));
      for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) { const v = look[x < edgeX ? 0 : 1][d[i]]; d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; } q.putImageData(im, 0, 0);
    }
    edge(q, n); return c;
  }

  /* angles on the sky, with straight up at the top */
  function tilt(ra, dec) { const h = (M.sidereal(T) - ra) * D, l = M.HOME.lat * D; return Math.atan2(Math.sin(h), Math.tan(l) * Math.cos(dec * D) - Math.sin(dec * D) * Math.cos(h)); }   // which way celestial north leans, clockwise
  function sunward(b) { const s = M.where('Sun', T); return Math.atan2(Math.sin((s.az - b.az) * D), Math.cos(b.alt * D) * Math.tan(s.alt * D) - Math.sin(b.alt * D) * Math.cos((s.az - b.az) * D)); }

  let skin = null; async function moon(n) {
    const pic = await load('moon'); if (!pic) return null; if (!skin) { const c = blank(600), q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(pic, 0, 0, 600, 600); skin = q.getImageData(0, 0, 600, 600).data; }
    const b = M.moon(T), date = new Date(T), lib = Astronomy.Libration(date), pole = Astronomy.RotationAxis('Moon', date), pa = (() => { const a = (pole.ra * 15 - b.ra) * D, d0 = pole.dec * D, d1 = b.dec * D; return Math.atan2(Math.cos(d0) * Math.sin(a), Math.sin(d0) * Math.cos(d1) - Math.cos(d0) * Math.sin(d1) * Math.cos(a)); })();
    const c = blank(n), q = c.getContext('2d'), im = q.createImageData(n, n), d = im.data, r = lib.diam_deg / 2 / view() * n, up = tilt(b.ra, b.dec) - pa, cu = Math.cos(up), su = Math.sin(up), sa = sunward(b), ph = b.angle * D, S = [Math.sin(ph) * Math.sin(sa), Math.sin(ph) * Math.cos(sa), Math.cos(ph)], el = lib.elat * D, eo = lib.elon * D;
    let ox = 0, oy = 0; if (power > 40) { const k = r * Math.max(0, 1 - view() / lib.diam_deg * .6) * .8, side = Math.cos(ph); ox = Math.sin(sa) * k * -side * .9; oy = Math.cos(sa) * k * side * .9; }     // at high power, look along the edge of the light
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) {
      const X = (x - n / 2 + ox * -1) / r, Y = -(y - n / 2 + oy * -1) / r, z2 = 1 - X * X - Y * Y; d[i + 3] = 255; if (z2 <= 0) { d[i] = 5; d[i + 1] = 6; d[i + 2] = 9; continue; } const Z = Math.sqrt(z2), light = X * S[0] + Y * S[1] + Z * S[2];
      const u = X * cu - Y * su, v = X * su + Y * cu, vv = v * Math.cos(el) + Z * Math.sin(el), ww = Z * Math.cos(el) - v * Math.sin(el), lat = Math.asin(Math.max(-1, Math.min(1, vv))), lon = Math.atan2(u, ww) + eo, tx = Math.max(0, Math.min(598.9, (lon / Math.PI + .5) * 600)), ty = Math.max(0, Math.min(598.9, (.5 - lat / Math.PI) * 600)), a = tx | 0, b2 = ty | 0, fx = tx - a, fy = ty - b2, at = (p, o) => skin[(o * 600 + p) * 4];
      const tone = (at(a, b2) * (1 - fx) + at(a + 1, b2) * fx) * (1 - fy) + (at(a, b2 + 1) * (1 - fx) + at(a + 1, b2 + 1) * fx) * fy, slope = (at(Math.min(599, a + 2), b2) - at(Math.max(0, a - 2), b2)) / 255, L = Math.max(0, light + slope * .10 * (1 - Math.min(1, light * 2.2))), s = Math.min(1, L * 2.6) ** .62 * (tone / 255) ** 1.55 * 1.32;
      d[i] = Math.min(255, 7 + s * 252); d[i + 1] = Math.min(255, 8 + s * 247); d[i + 2] = Math.min(255, 12 + s * 234);
    }
    q.putImageData(im, 0, 0); edge(q, n); return c;
  }

  function planet(n) {
    const c = blank(n), q = c.getContext('2d'), date = new Date(T), e = Astronomy.Equator(it.name, date, M.HOME.obs ??= new Astronomy.Observer(M.HOME.lat, M.HOME.lon, M.HOME.high), true, true), px = n / view(), b = M.where(it.name, T), turn = over ? Math.PI : 0, lean = tilt(b.ra, b.dec), r = Math.max(1.1, Math.atan(SIZE[it.name] / (e.dist * KM)) / D * px), ill = Astronomy.Illumination(it.name, date);
    q.fillStyle = '#04060b'; q.fillRect(0, 0, n, n); q.save(); q.translate(n / 2, n / 2); q.rotate(lean + turn); const u = n / 340;
    if (it.name === 'Jupiter') {
      const j = Astronomy.JupiterMoons(new Date(T - e.dist * 499004.8)), a = e.ra * 15 * D, dc = e.dec * D; q.font = `600 ${13 * u}px "Instrument Sans",sans-serif`; q.textAlign = 'center';
      const spots = [['io', 'Io'], ['europa', 'Europa'], ['ganymede', 'Ganymede'], ['callisto', 'Callisto']].map(([k, name]) => { const m = j[k]; return { name, x: -(-m.x * Math.sin(a) + m.y * Math.cos(a)) / e.dist / D * px, y: -(-m.x * Math.cos(a) * Math.sin(dc) - m.y * Math.sin(a) * Math.sin(dc) + m.z * Math.cos(dc)) / e.dist / D * px }; }).filter(m => Math.hypot(m.x, m.y) > r).sort((a, b) => a.x - b.x);
      spots.forEach((m, i) => { q.fillStyle = '#fff'; q.beginPath(); q.arc(m.x, m.y, 1.7 * u, 0, 7); q.fill(); const far = Math.hypot(m.x, m.y) || 1, side = i % 2 ? 1 : -1, nx = -m.y / far * side * Math.sign(m.x || 1), ny = m.x / far * side * Math.sign(m.x || 1), sx = nx * Math.cos(lean + turn) - ny * Math.sin(lean + turn); q.save(); q.translate(m.x + nx * 13 * u, m.y + ny * 13 * u); q.rotate(-lean - turn); q.fillStyle = '#c3cce0'; q.textAlign = sx > .35 ? 'left' : sx < -.35 ? 'right' : 'center'; q.fillText(m.name, 0, 4 * u); q.restore(); });   // names on alternate sides, so close pairs stay readable
      q.save(); q.beginPath(); q.ellipse(0, 0, r, r * .935, 0, 0, 7); q.clip(); q.fillStyle = '#f3e3c3'; q.fillRect(-r, -r, 2 * r, 2 * r); q.fillStyle = '#b98a5c'; q.fillRect(-r, -r * .34, 2 * r, r * .2); q.fillRect(-r, r * .14, 2 * r, r * .2); q.fillStyle = '#d9c29b'; q.fillRect(-r, -r, 2 * r, r * .4); q.fillRect(-r, r * .62, 2 * r, r * .4); q.restore();
    } else if (it.name === 'Saturn') {
      const t = Math.abs(Math.sin((ill.ring_tilt ?? 10) * D)), pole = Astronomy.RotationAxis('Saturn', date), A = (pole.ra * 15 - b.ra) * D, d0 = pole.dec * D, d1 = b.dec * D; q.rotate(-Math.atan2(Math.cos(d0) * Math.sin(A), Math.sin(d0) * Math.cos(d1) - Math.cos(d0) * Math.sin(d1) * Math.cos(A)));
      const ring = (from, to) => { for (const [i, o, col] of [[1.24, 1.52, '#9c8a68'], [1.53, 1.95, '#efdcb2'], [2.03, 2.27, '#cbb88f']]) { q.strokeStyle = col; q.lineWidth = Math.max(.6, (o - i) * r * Math.max(.35, t)); q.beginPath(); q.ellipse(0, 0, (i + o) / 2 * r, Math.max(.5, (i + o) / 2 * r * t), 0, from, to); q.stroke(); } };
      ring(Math.PI, 2 * Math.PI); q.fillStyle = '#ecd6a4'; q.beginPath(); q.ellipse(0, 0, r, r * .9, 0, 0, 7); q.fill(); q.fillStyle = '#c9ae78'; q.fillRect(-r * .92, -r * .32, r * 1.84, r * .14); ring(0, Math.PI);
    } else {
      q.rotate(-lean + sunward(b)); const k = ill.phase_fraction, w = (1 - 2 * k) * r; q.fillStyle = { Mars: '#ff9a5c', Venus: '#fffdf0', Mercury: '#e9e2d8' }[it.name]; q.beginPath(); q.arc(0, 0, r, Math.PI, 0); q.ellipse(0, 0, r, Math.abs(w), 0, 0, Math.PI, w > 0); q.fill(); if (it.name === 'Mars') { q.fillStyle = '#b4532a88'; q.beginPath(); q.ellipse(r * .1, 0, r * .5, r * .2, .4, 0, 7); q.fill(); }
    }
    q.restore(); edge(q, n); return c;
  }

  for (const p of [40, 100, 200]) $('x' + p).onclick = () => { power = p; draw(); };
  $('byEye').onclick = () => { photo = false; draw(); }; $('byPhoto').onclick = () => { photo = true; draw(); }; $('over').onclick = () => { over = !over; try { localStorage.setItem('sky-over', over ? '1' : '0'); } catch {} draw(); }; $('scopeShut').onclick = () => box.close(); box.addEventListener('close', () => wake?.focus?.({ preventScroll: true })); box.addEventListener('click', e => { if (e.target === box) box.close(); });
  const bar = $('cut'), move = x => { const r = cv.getBoundingClientRect(); cut = Math.max(0, Math.min(1, (x - r.left) / r.width)); draw(); }; let drag = false;
  bar.addEventListener('pointerdown', e => { drag = true; bar.setPointerCapture(e.pointerId); }); bar.addEventListener('pointermove', e => drag && move(e.clientX)); for (const k of ['pointerup', 'pointercancel']) bar.addEventListener(k, () => { drag = false; }); bar.addEventListener('keydown', e => { const d = { ArrowLeft: -.05, ArrowRight: .05 }[e.key]; if (d) { e.preventDefault(); cut = Math.max(0, Math.min(1, cut + d)); draw(); } });
  addEventListener('resize', () => box.open && draw());
  return { DEEP, NEAR, open };
})();
