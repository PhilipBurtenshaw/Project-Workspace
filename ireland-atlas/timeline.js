'use strict';
/* The time machine: one year for everything. Railways spread and shrink while ships are lost at sea.
   It draws the map itself (coast, lines, stations, wrecks) on two canvases, and runs the timeline
   along the bottom, where the axis is the waterline: railway above it, wrecks below. */

const FIRST_YEAR = 1834, THIS_YEAR = new Date().getFullYear();

function createTimeline(map, { onYear, onPause }) {
  const TAU = Math.PI * 2, REST = .999;            // a paused year is shown complete, at its last moment
  const INK = { sea: '#1b36d9', land: '#2f4ff5', beyond: '#223fe4', open: '#ffffff', ghost: 'rgba(176,190,255,.42)', lost: '#ffd23f' };
  const byId = id => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const show = { railway: false, wrecks: false };
  let t = THIS_YEAR + REST, playing = false, frame = 0, last = 0;
  const year = () => Math.floor(t);

  /* ── Data, turned once into map coordinates (0 to 1 across the world) ── */
  const worldX = lng => (lng + 180) / 360;
  const worldY = lat => { const s = Math.sin(lat * Math.PI / 180); return .5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
  function shape(steps) {                          // [lat, lng, then steps] in 1/10000 degree
    const xy = new Float64Array(steps.length), box = [1, 1, 0, 0], run = [0];
    let lat = 0, lng = 0;
    for (let i = 0; i < steps.length; i += 2) {
      lat += steps[i]; lng += steps[i + 1];
      const x = xy[i] = worldX(lng / 1e4), y = xy[i + 1] = worldY(lat / 1e4);
      box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y);
      if (i) run.push(run[run.length - 1] + Math.hypot(x - xy[i - 2], y - xy[i - 1]));
    }
    return { xy, box, run };
  }
  const coast = { ireland: COAST.ireland.map(shape), beyond: COAST.beyond.map(shape), lakes: COAST.lakes.map(shape) };
  const lines = RAILWAY_LINES.map(([opened, closed, km, name, company, steps, replaced]) =>
    ({ opened, closed, km, name, company, replaced, ...shape(steps) }));
  const place = s => ({ ...s, x: worldX(s.lng), y: worldY(s.lat) });
  const stations = [
    ...RAILWAY.map(s => place({ ...s, open: s.closed == null, gaps: RAILWAY_REOPENED[s.name] })),
    ...RAILWAY_EXTRA.map(place)
  ];
  const wrecks = WRECKS.map(([lat, lng, lostIn, name, kind, where], i) =>
    place({ lat, lng, year: lostIn || null, name, kind, place: where, at: (i * .618034) % 1 * .72 }));   // spread through the year

  function stationState(s, y) {                    // 'open', 'closed' or '' (not there yet)
    if (s.opened == null || (s.closed == null && !s.open)) return y < THIS_YEAR ? '' : s.open ? 'open' : 'closed';   // a year is missing: today only
    if (y < s.opened) return '';
    if (s.closed != null && y >= s.closed) return 'closed';
    return s.gaps?.some(([shut, back]) => y >= shut && y < back) ? 'closed' : 'open';
  }
  // Totals for every year, for the timeline and the readout
  const totals = [];
  for (let y = FIRST_YEAR; y <= THIS_YEAR; y++) totals[y] = { km: 0, stations: 0, closed: 0, lost: 0, wrecks: 0 };
  for (const l of lines) for (let y = Math.max(FIRST_YEAR, l.opened); y <= THIS_YEAR && (!l.closed || y < l.closed); y++) totals[y].km += l.km;
  for (const s of stations) for (let y = FIRST_YEAR; y <= THIS_YEAR; y++) { const st = stationState(s, y); if (st === 'open') totals[y].stations++; else if (st) totals[y].closed++; }
  const dated = wrecks.filter(w => w.year);
  for (const w of dated) { if (totals[w.year]) totals[w.year].lost++; for (let y = Math.max(FIRST_YEAR, w.year); y <= THIS_YEAR; y++) totals[y].wrecks++; }
  totals[THIS_YEAR].wrecks = wrecks.length;
  const years = Object.keys(totals).map(Number);
  const peak = key => years.reduce((a, b) => totals[b][key] > totals[a][key] ? b : a);
  const kmPeak = peak('km'), lostPeak = peak('lost');
  const num = n => Math.round(n).toLocaleString('en-IE');

  /* ── Two canvases that move with the map ── */
  const Sheet = L.Renderer.extend({
    options: { padding: .12 },
    initialize(paint, options) { this._paint = paint; L.Renderer.prototype.initialize.call(this, options); },
    _initContainer() { this._container = document.createElement('canvas'); this._ctx = this._container.getContext('2d'); },
    _destroyContainer() { L.DomUtil.remove(this._container); },
    _updatePaths() {},
    getEvents() { return { ...L.Renderer.prototype.getEvents.call(this), move: this._update }; },
    _update() {
      if (this._map._animatingZoom && this._bounds) return;
      L.Renderer.prototype._update.call(this);
      const size = this._bounds.getSize(), dpr = Math.min(2, window.devicePixelRatio || 1), c = this._container;
      L.DomUtil.setPosition(c, this._bounds.min);
      if (c.width !== Math.round(size.x * dpr) || c.height !== Math.round(size.y * dpr)) {
        c.width = Math.round(size.x * dpr); c.height = Math.round(size.y * dpr);
        c.style.width = size.x + 'px'; c.style.height = size.y + 'px';
      }
      this._dpr = dpr; this.draw();
    },
    draw() {
      if (!this._bounds || this._map._animatingZoom) return;
      const c = this._ctx, b = this._bounds, size = b.getSize(), o = this._map.getPixelOrigin(), z = this._map.getZoom();
      c.setTransform(this._dpr, 0, 0, this._dpr, 0, 0);
      c.clearRect(0, 0, size.x, size.y);
      const S = 256 * 2 ** z;
      this._paint({ c, S, ox: o.x + b.min.x, oy: o.y + b.min.y, w: size.x, h: size.y, z });
    }
  });
  const inside = (v, b) => b[2] * v.S - v.ox > -20 && b[0] * v.S - v.ox < v.w + 20 && b[3] * v.S - v.oy > -20 && b[1] * v.S - v.oy < v.h + 20;
  function trace(v, s, upTo = Infinity) {          // upTo: how much of the line to draw, in world units
    const { xy, run } = s, { c, S, ox, oy } = v;
    c.moveTo(xy[0] * S - ox, xy[1] * S - oy);
    for (let i = 1; i < run.length; i++) {
      if (run[i] > upTo) {
        const k = (upTo - run[i - 1]) / (run[i] - run[i - 1]);
        c.lineTo((xy[2 * i - 2] + (xy[2 * i] - xy[2 * i - 2]) * k) * S - ox, (xy[2 * i - 1] + (xy[2 * i + 1] - xy[2 * i - 1]) * k) * S - oy);
        return;
      }
      c.lineTo(xy[2 * i] * S - ox, xy[2 * i + 1] * S - oy);
    }
  }
  function paintLand(v) {
    const fill = (shapes, colour) => {
      v.c.beginPath();
      for (const s of shapes) if (inside(v, s.box)) { trace(v, s); v.c.closePath(); }
      v.c.fillStyle = colour; v.c.fill();
    };
    v.c.fillStyle = INK.sea; v.c.fillRect(0, 0, v.w, v.h);          // the street map blends with this, so the sea can't be left empty
    fill(coast.beyond, INK.beyond); fill(coast.ireland, INK.land); fill(coast.lakes, INK.sea);
  }

  function paintTime(v) {
    const { c, z } = v, y = year();
    c.lineJoin = c.lineCap = 'round';
    if (show.railway) paintRailway(v, y);
    if (show.wrecks) paintWrecks(v, y);
    c.globalAlpha = 1;
  }
  const FADE = 3;                                  // years a closing line takes to fade
  function paintRailway(v, y) {
    const { c, z } = v, wide = z < 7 ? 1.5 : z < 8.5 ? 2 : z < 11 ? 2.8 : 3.6;
    const seen = lines.filter(l => t >= l.opened && inside(v, l.box));
    const shut = seen.filter(l => l.closed && y >= l.closed && !l.replaced);
    const there = seen.filter(l => !l.closed || y < l.closed);
    c.beginPath(); for (const l of shut) if (t - l.closed >= FADE || !playing) trace(v, l);
    c.strokeStyle = INK.ghost; c.lineWidth = wide * .7; c.stroke();
    if (playing) for (const l of shut) if (t - l.closed < FADE) {
      const k = 1 - (t - l.closed) / FADE;
      c.beginPath(); trace(v, l); c.strokeStyle = INK.ghost; c.lineWidth = wide * .7; c.stroke();
      c.globalAlpha = k; c.strokeStyle = INK.lost; c.lineWidth = wide * (1 + k * .8); c.stroke(); c.globalAlpha = 1;
    }
    c.beginPath(); for (const l of there) trace(v, l, l.run[l.run.length - 1] * Math.min(1, (t - l.opened) / .9 + .02));
    c.strokeStyle = INK.open; c.lineWidth = wide; c.stroke();

    const r = z < 7 ? 1.45 : z < 8.5 ? 2.3 : z < 10 ? 3.2 : z < 12 ? 4.4 : 6, names = [];
    for (const s of stations) {
      const px = s.x * v.S - v.ox, py = s.y * v.S - v.oy;
      if (px < -20 || py < -20 || px > v.w + 20 || py > v.h + 20) continue;
      const state = stationState(s, y); if (!state) continue;
      c.beginPath();
      if (state === 'open') {
        const pop = playing && s.opened ? Math.max(0, 1 - (t - s.opened) / 2) : 0;
        c.arc(px, py, r * (1 + pop * 1.4), 0, TAU);
        if (z >= 8.5) { c.lineWidth = 2; c.strokeStyle = INK.land; c.stroke(); }
        c.fillStyle = INK.open; c.fill();
      } else {
        const fresh = playing && s.closed ? Math.max(0, 1 - (t - s.closed) / FADE) : 0;
        if (z < 8 && !fresh) continue;
        c.arc(px, py, r * .8, 0, TAU);
        c.lineWidth = z < 10 ? 1.2 : 1.8; c.strokeStyle = fresh ? INK.lost : '#c3cdff'; c.fillStyle = INK.land; c.fill(); c.stroke();
      }
      if (z >= 10.5) names.push([s.name, px, py, state]);
    }
    if (names.length) label(v, names, r);
  }
  function label(v, names, r) {                    // station names, skipping any that would overlap
    const { c, z } = v, taken = [];
    c.font = '600 12.5px "Instrument Sans",system-ui,sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'left';
    names.sort((a, b) => (a[3] === 'open' ? 0 : 1) - (b[3] === 'open' ? 0 : 1));
    for (const [name, x, y, state] of names) {
      if (state !== 'open' && z < 11.5) continue;
      const box = [x + r + 5, y - 8, x + r + 7 + c.measureText(name).width, y + 8];
      if (taken.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
      taken.push(box);
      c.lineWidth = 3.5; c.strokeStyle = INK.sea; c.strokeText(name, box[0], y);
      c.fillStyle = state === 'open' ? '#fff' : '#c3cdff'; c.fillText(name, box[0], y);
    }
  }
  function paintWrecks(v, y) {
    const { c, z } = v, r = z < 7 ? 1.4 : z < 9 ? 1.9 : z < 11 ? 3 : 4.2, fresh = [];
    c.beginPath();
    for (const w of wrecks) {
      if (w.year ? t < w.year + w.at : y < THIS_YEAR) continue;
      const px = w.x * v.S - v.ox, py = w.y * v.S - v.oy;
      if (px < -20 || py < -20 || px > v.w + 20 || py > v.h + 20) continue;
      const age = w.year ? t - w.year - w.at : 99;
      if (age < 1.3 && (w.year === y || playing)) { fresh.push([px, py, age]); continue; }
      c.moveTo(px + r, py); c.arc(px, py, r, 0, TAU);
    }
    c.globalAlpha = z < 9 ? .7 : .9; c.fillStyle = INK.lost; c.fill();
    c.globalAlpha = 1; c.beginPath();
    for (const [px, py, age] of fresh) { const k = Math.max(0, 1 - age / 1.3), s = r + 1.1 + k * 2; c.moveTo(px + s, py); c.arc(px, py, s, 0, TAU); }
    c.fill();
    if (playing) for (const [px, py, age] of fresh) if (age < .5) {
      c.globalAlpha = 1 - age / .5; c.beginPath(); c.arc(px, py, r + 3 + age * 26, 0, TAU); c.strokeStyle = INK.lost; c.lineWidth = 1.4; c.stroke();
    }
    c.globalAlpha = 1;
  }
  map.createPane('land').style.zIndex = 150;       // under the street map, which only appears close up
  map.createPane('time').style.zIndex = 390;
  for (const p of ['land', 'time']) map.getPane(p).style.pointerEvents = 'none';
  const land = new Sheet(paintLand, { pane: 'land' }).addTo(map), sheet = new Sheet(paintTime, { pane: 'time' }).addTo(map);

  /* ── The timeline ── */
  const chart = byId('chart'), cc = chart.getContext('2d'), slider = byId('scrub');
  const MOMENTS = [
    [1834, 5, "Ireland's first railway opens, from Dublin to Kingstown."],
    [1851, 4, 'The railway from Dublin reaches Galway.'],
    [1862, 5, 'The busiest year of building: {opened} km of new line.'],
    [1895, 6, 'Lines push out to Clifden and Achill, on the Atlantic.'],
    [1915, 1, 'The Lusitania is torpedoed off Kinsale.'],
    [1917, 1, '{lost} wrecks date from this one year, as German U-boats hunt off the coast.'],
    [1918, 1, 'The mailboat Leinster is torpedoed off Dublin.'],
    [1920, 5, 'The railway at its longest: {km} km.'],
    [1935, 3, 'The Clifden line shuts.'],
    [1940, 2, 'War again, and {lost} wrecks from a single year.'],
    [1945, 3, 'Britain begins scuttling the surrendered U-boats off the north coast.'],
    [1957, 3, 'Much of the border railway shuts.'],
    [1960, 4, '{shut} km of railway shuts in a single year.'],
    [1984, 5, 'The electric DART starts running along Dublin Bay.'],
    [2009, 4, 'Trains return to Midleton, after years without them.'],
    [THIS_YEAR, 1, 'Today, {left}% of the railway at its longest is still there.']
  ];
  const opened = {}, shutKm = {};
  for (const l of lines) { opened[l.opened] = (opened[l.opened] || 0) + l.km; if (l.closed && !l.replaced) shutKm[l.closed] = (shutKm[l.closed] || 0) + l.km; }
  function momentFor(y) {
    const m = MOMENTS.filter(([from, span, text]) => y >= from && y < from + span &&
      (/wreck|U-boat|torpedoed/.test(text) ? show.wrecks : show.railway)).pop();
    if (!m) return '';
    const f = totals[m[0]];
    return m[2].replace(/\{(\w+)\}/g, (_, k) => num({ km: f.km, lost: f.lost, wrecks: f.wrecks, opened: opened[m[0]], shut: shutKm[m[0]], left: f.km / totals[kmPeak].km * 100 }[k]));
  }

  let chartW = 0, chartH = 0;
  const EDGE = 9, xOf = y => EDGE + (y - FIRST_YEAR) / (THIS_YEAR - FIRST_YEAR) * (chartW - 2 * EDGE);
  function drawChart() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = chart.clientWidth, H = chart.clientHeight;
    if (!W) return;
    if (chart.width !== Math.round(W * dpr) || chart.height !== Math.round(H * dpr)) { chart.width = Math.round(W * dpr); chart.height = Math.round(H * dpr); }
    chartW = W; chartH = H;
    const c = cc, both = show.railway && show.wrecks, tick = 16;
    const water = show.railway ? both ? (H - tick) * .42 : H - tick - 2 : 14;     // the axis, and the sea level
    const up = water - 15, down = H - tick - water - 3, now = xOf(Math.min(THIS_YEAR, t));
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    const draw = () => {
      if (show.railway) {
        c.beginPath(); c.moveTo(EDGE, water);
        for (const y of years) c.lineTo(xOf(y), water - totals[y].km / totals[kmPeak].km * up);
        c.lineTo(W - EDGE, water); c.fillStyle = '#fff'; c.fill();
      }
      if (show.wrecks) {
        c.fillStyle = INK.lost; const bw = Math.max(1.5, W / years.length - .6);
        for (const y of years) if (totals[y].lost) c.fillRect(xOf(y) - bw / 2, water + 1, bw, Math.max(1, totals[y].lost / totals[lostPeak].lost * down));
      }
    };
    c.globalAlpha = .34; draw();
    c.save(); c.beginPath(); c.rect(0, 0, now + .5, H); c.clip(); c.globalAlpha = 1; draw(); c.restore(); c.globalAlpha = 1;
    c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(EDGE, water, W - 2 * EDGE, 1);
    // Two figures and two words are all the scale it needs
    const small = W < 520, font = (w, s) => c.font = `${w} ${s}px "Instrument Sans",system-ui,sans-serif`;
    c.textBaseline = 'alphabetic'; c.fillStyle = '#fff';
    if (show.railway) {
      font(600, 12); c.textAlign = 'center'; c.fillText(num(totals[kmPeak].km) + ' km', xOf(kmPeak), water - up - 4);
      c.textAlign = 'left'; c.fillText(small ? 'Railway' : 'Railway open', EDGE, water - up - 4);
    }
    if (show.wrecks) {
      font(600, 12); c.textAlign = 'left'; c.fillStyle = INK.lost; c.fillText('Ships lost', EDGE, water + down * .5 + 4);
      c.textAlign = 'right'; c.fillText(num(totals[lostPeak].lost), xOf(lostPeak) - 6, water + down - 1);
    }
    font(500, 11.5); c.fillStyle = '#d3daff';
    for (const y of [FIRST_YEAR, 1850, 1900, 1950, 2000, THIS_YEAR]) {
      if (small && (y === 1850 || y === 2000)) continue;
      c.textAlign = y === FIRST_YEAR ? 'left' : y === THIS_YEAR ? 'right' : 'center'; c.fillText(y, xOf(y), H - 3);
    }
    c.fillStyle = '#fff'; c.fillRect(now - 1, water - up, 2, up + down + 3);
    c.beginPath(); c.arc(now, water, 7, 0, TAU); c.fill(); c.lineWidth = 3; c.strokeStyle = INK.sea; c.stroke();
  }

  let shown = null, saying = null;
  function update() {
    sheet.draw(); drawChart();
    const y = year(), f = totals[y], key = y + '|' + show.railway + show.wrecks;
    if (key === shown) return;
    shown = key;
    byId('year').textContent = y;
    const facts = [];
    if (show.railway) facts.push(`<span class="rail"><b>${num(f.km)} km</b> of railway<i>, ${num(f.stations)} stations</i> open</span>`);
    if (show.wrecks) facts.push(`<span class="lost">${f.lost ? `<b>${num(f.lost)} ship${f.lost > 1 ? 's' : ''}</b> lost this year` : `<b>${num(f.wrecks)} wrecks</b>${y < THIS_YEAR ? ' so far' : ' in all'}`}</span>`);
    byId('facts').innerHTML = facts.join('');
    const say = momentFor(y);
    if (say !== saying) { saying = say; const p = byId('moment'); p.classList.remove('in'); if (say) { p.textContent = say; void p.offsetWidth; p.classList.add('in'); } }
    slider.setAttribute('aria-valuenow', y);
    slider.setAttribute('aria-valuetext', [y, ...facts.map(s => s.replace(/<[^>]+>/g, '')), say].filter(Boolean).join('. '));
    onYear(y);
  }

  /* ── Playing, dragging, keys ── */
  const pace = y => y < 1836 ? 2.2 : y >= 1914 && y < 1919 ? 1.5 : y >= 1939 && y < 1946 ? 3 : y >= 1955 && y < 1966 ? 6 : 9;   // years a second
  const button = byId('play');
  function setButton() {
    const over = !playing && year() >= THIS_YEAR;
    button.innerHTML = playing ? '<svg viewBox="0 0 24 24"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M8 4.6v14.8L20 12z"/></svg>';
    button.setAttribute('aria-label', playing ? 'Pause' : over ? 'Play from 1834' : 'Play');
  }
  function step(now) {
    if (!playing) return;
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    t += dt * pace(t);
    if (t >= THIS_YEAR + REST) { t = THIS_YEAR + REST; pause(); return; }
    update(); frame = requestAnimationFrame(step);
  }
  function play() {
    if (year() >= THIS_YEAR) t = FIRST_YEAR;
    playing = true; last = performance.now(); setButton(); cancelAnimationFrame(frame); frame = requestAnimationFrame(step);
  }
  function pause() {
    if (playing) { playing = false; cancelAnimationFrame(frame); t = year() + REST; shown = null; }
    setButton(); update(); onPause();
  }
  function setYear(y) { playing = false; cancelAnimationFrame(frame); t = Math.max(FIRST_YEAR, Math.min(THIS_YEAR, Math.round(y))) + REST; setButton(); update(); }
  button.addEventListener('click', () => playing ? pause() : play());

  slider.setAttribute('aria-valuemin', FIRST_YEAR); slider.setAttribute('aria-valuemax', THIS_YEAR);
  const toPointer = e => { const b = chart.getBoundingClientRect(); setYear(FIRST_YEAR + (e.clientX - b.left - EDGE) / (b.width - 2 * EDGE) * (THIS_YEAR - FIRST_YEAR)); };
  slider.addEventListener('pointerdown', e => { if (e.button) return; slider.setPointerCapture(e.pointerId); slider.focus({ preventScroll: true }); toPointer(e); });
  slider.addEventListener('pointermove', e => { if (slider.hasPointerCapture(e.pointerId)) toPointer(e); });
  slider.addEventListener('pointerup', () => onPause());
  slider.addEventListener('keydown', e => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
    if (by) setYear(year() + by); else if (e.key === 'Home') setYear(FIRST_YEAR); else if (e.key === 'End') setYear(THIS_YEAR);
    else if (e.key === ' ' || e.key === 'Enter') playing ? pause() : play(); else return;
    e.preventDefault(); e.stopPropagation(); if (by || /Home|End/.test(e.key)) onPause();
  });
  new ResizeObserver(drawChart).observe(chart);
  document.fonts?.ready.then(() => { drawChart(); sheet.draw(); });
  setButton();

  /* ── What is under the pointer? ── */
  function hit(point, reach) {                     // point: map container pixels
    const o = map.getPixelBounds().min, S = 256 * 2 ** map.getZoom(), y = year(), at = p => Math.hypot(p.x * S - o.x - point.x, p.y * S - o.y - point.y);
    const near = (list, r) => list.map(p => [at(p), p]).filter(q => q[0] <= r).sort((a, b) => a[0] - b[0]).map(q => q[1]);
    const zoomed = map.getZoom() >= 8;
    const s = show.railway ? near(stations.filter(s => { const st = stationState(s, y); return st === 'open' || (st && zoomed); }), reach) : [];
    const w = show.wrecks ? near(wrecks.filter(w => w.year ? w.year <= y : y >= THIS_YEAR), reach) : [];
    if (s.length && (!w.length || at(s[0]) <= at(w[0]))) return { stations: s };
    if (w.length) return { wrecks: w };
    if (!show.railway) return null;
    let best = null, d = reach * .7;
    for (const l of lines) {
      if (y < l.opened || l.replaced && y >= l.closed) continue;
      const m = reach / S, px = (point.x + o.x) / S, py = (point.y + o.y) / S;
      if (px < l.box[0] - m || px > l.box[2] + m || py < l.box[1] - m || py > l.box[3] + m) continue;
      for (let i = 2; i < l.xy.length; i += 2) {
        const ax = l.xy[i - 2], ay = l.xy[i - 1], dx = l.xy[i] - ax, dy = l.xy[i + 1] - ay, len = dx * dx + dy * dy;
        const k = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0;
        const far = Math.hypot(px - ax - k * dx, py - ay - k * dy) * S;
        if (far < d || (far === d && best?.closed && !l.closed)) { d = far; best = l; }
      }
    }
    return best ? { line: best } : null;
  }

  return {
    hit, play, pause, setYear, year, stationState, stations, wrecks, totals, calm,
    get playing() { return playing; },
    show(id, on) { show[id] = on; shown = null; byId('dock').hidden = !(show.railway || show.wrecks || show.trams); update(); },
    redraw() { drawChart(); sheet.draw(); }
  };
}
