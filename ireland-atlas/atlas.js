'use strict';
/* Ireland Atlas: one Leaflet map, toggleable layers. The railways, the wrecks and the year are in timeline.js. */

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = v => { try { const u = new URL(String(v)); return /^https?:$/.test(u.protocol) ? u.href : null; } catch { return null; } };
// "Find out more" links for a popup (opens in a new tab)
const moreLinks = (wikiQuery, webQuery = wikiQuery) =>
  `<div class="plinks"><a href="https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(wikiQuery)}" target="_blank" rel="noopener">Wikipedia ↗</a>` +
  `<a href="https://duckduckgo.com/?q=${encodeURIComponent(webQuery)}" target="_blank" rel="noopener">Web search ↗</a></div>`;
const validCoord = (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng) && lat >= 48 && lat <= 57 && lng >= -15 && lng <= -4;

// Everything in the Atlas is around Ireland: keep the map there. The frame covers the island, offshore
// wrecks and the airspace the aircraft layer shows; the edges push back gently rather than stopping dead.
const ATLAS_BOUNDS = L.latLngBounds([44, -30], [62, 10]);
const HOME = L.latLngBounds([51.35, -10.7], [55.45, -5.4]);          // the island, fitted to whatever screen this is
const map = L.map('map', { renderer: L.canvas({ tolerance: matchMedia('(pointer: coarse)').matches ? 9 : 4 }), preferCanvas: true, zoomControl: false, minZoom: 5, zoomSnap: .25, maxBounds: ATLAS_BOUNDS, maxBoundsViscosity: 0.85 });
const small = () => innerWidth < 760;
// Keep the island clear of the title and the timeline
const frame = () => small() && document.body.classList.contains('undated') ? { paddingTopLeft: innerHeight < 520 ? [190, 8] : [10, 118], paddingBottomRight: [innerHeight < 520 ? 90 : 10, innerHeight - $('moment').getBoundingClientRect().top + 4] } : innerHeight < 520 ? { paddingTopLeft: [190, 8], paddingBottomRight: [90, 122] } : small() ? { paddingTopLeft: [10, 112], paddingBottomRight: [10, document.body.classList.contains('powered') || document.body.classList.contains('watered') ? innerHeight < 700 ? 232 : 344 : 286] } : { paddingTopLeft: [30, 18], paddingBottomRight: [30, 192] };
const goHome = animate => map.fitBounds(HOME, { ...frame(), animate });
goHome(false);
L.control.zoom({ position: 'topright' }).addTo(map);
// "Back to Ireland" button under the zoom controls
const HomeControl = L.Control.extend({
  options: { position: 'topright' },
  onAdd() {
    const b = L.DomUtil.create('button', 'home-btn leaflet-bar');
    b.type = 'button'; b.title = 'Back to all of Ireland'; b.setAttribute('aria-label', 'Back to all of Ireland');
    b.textContent = '⌂';
    L.DomEvent.disableClickPropagation(b);
    L.DomEvent.on(b, 'click', () => goHome(true));
    return b;
  }
});
new HomeControl().addTo(map);
// Street map tiles (OpenStreetMap, no API key needed) appear only close up, tinted blue in atlas.css
map.attributionControl.setPrefix(false);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { minZoom: 9.5, maxZoom: 19, className: 'streets' }).addTo(map);
map.attributionControl.addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>, <a href="https://www.openhistoricalmap.org" target="_blank" rel="noopener">OpenHistoricalMap</a>, National Monuments Service');

const pinIcon = color => L.divIcon({
  className: '', iconSize: [14, 14], iconAnchor: [7, 7], popupAnchor: [0, -8],
  html: `<div class="pin" style="background:${color};color:${color}"></div>`
});

/* ── Layer registry ─────────────────────────────────────────── */
// Each layer: { id, label, color, group, load(): Promise<count>, onShow?, onHide? }
const layers = [];
function addLayer(def) {
  def.group = def.makeGroup ? def.makeGroup() : L.layerGroup();
  def.loaded = false;
  def.loading = null;          // in-flight load promise, so re-ticking can't load twice
  layers.push(def);
}
const HOSTED = !/^(file:|https?:\/\/(localhost|127\.0\.0\.1))/.test(location.href);

/* Lighthouses: a small tower, so they are never taken for a place to swim. Harbour lights are smaller and wait for you to zoom in */
const LAMP = '<svg viewBox="0 0 15 20" aria-hidden="true"><path d="M4.6 6h5.8l1.6 13H3zM4.8 1.2h5.4V5H4.8z" fill="#fff" stroke="#0d1a63" stroke-width="1.2"/><path d="M4.1 10.5h6.8l.4 3.2H3.7z" fill="#ff5a4f"/></svg>';
const BEAM = { w: ['white', '#ffe9a8'], r: ['red', '#ff5a4f'], g: ['green', '#3fd98b'] };
const LIGHT_MAP = '../ireland-lighthouses/lighthouses.html';
const secs = n => +n.toFixed(1) + (n === 1 ? ' second' : ' seconds');
const cycle = beat => beat.reduce((a, b) => a + b, 0);
function rhythm(beat) {
  const [on, off] = beat, all = secs(cycle(beat)), n = beat.length / 2;
  return n > 1 ? `${n} flashes, then dark, every ${all}` : Math.abs(on - off) < .05 ? `On for ${secs(on)}, off for ${secs(off)}` : on > off ? `Steady, with a short dark blink every ${all}` : `One flash every ${all}`;
}
// A lamp in the popup that keeps the light's own time
function flasher(h) {
  const all = cycle(h.beat); let t = 0;
  const steps = h.beat.map((d, i) => { const at = t / all * 100, to = (t += d) / all * 100; return `${at.toFixed(2)}%,${Math.max(at, to - .01).toFixed(2)}%{opacity:${i % 2 ? .12 : 1}}`; }).join('');
  return `<style>@keyframes beat{${steps}}</style><i class="flash" style="background:${BEAM[h.cols[0]][1]};animation:beat ${all}s linear infinite"></i>`;
}
function lightPopup(h) {
  const name = h.name || 'Harbour light';
  if (!h.beat.length) return `<b>${esc(name)}</b><br>Its light was switched off in 1965. You can still sleep there.<div class="plinks"><a href="${h.stay}" target="_blank" rel="noopener">Stay here ↗</a><a href="${LIGHT_MAP}#trip">Plan a trip</a></div>`;
  const cols = [...h.cols].map(c => BEAM[c][0]);
  return `<b>${flasher(h)}${esc(name)}</b><br>${rhythm(h.beat)}.` +
    `<br>${cols.length > 1 ? cols.join(', ').replace(/, (\w+)$/, ' and $1').replace(/^./, c => c.toUpperCase()) + ', depending on where you are.' : cols[0].replace(/^./, c => c.toUpperCase()) + ' light.'}` +
    (h.km ? ` Seen from up to ${h.km} km.` : '') + (h.stay ? '<br>You can stay the night here.' : '') +
    (h.page ? '' : '<br><small>From OpenStreetMap, not checked against Irish Lights</small>') +
    `<div class="plinks">${h.name ? `<a href="${LIGHT_MAP}#${encodeURIComponent(h.name)}">See its beam</a>` : ''}` +
    (h.stay ? `<a href="${h.stay}" target="_blank" rel="noopener">Stay here ↗</a>` : '') +
    (h.page ? `<a href="https://irishlights.ie/tourism/our-lighthouses/${h.page}.aspx" target="_blank" rel="noopener">Its history ↗</a>` : '') + '</div>';
}
const harbour = L.layerGroup();
addLayer({
  id: 'lighthouses', label: 'Lighthouses', color: '#fff', swatch: `<span class="swatches"><span class="lamp">${LAMP}</span></span>`,
  async load() {
    for (const h of LIGHTHOUSES) {
      const size = h.big ? [15, 20] : [9, 12];
      h.marker = L.marker([h.lat, h.lng], { icon: L.divIcon({ className: h.big ? 'lamp' : 'lamp small', html: LAMP, iconSize: size, iconAnchor: [size[0] >> 1, size[1] - 2], popupAnchor: [0, 4 - size[1]] }), title: h.name || 'Harbour light', zIndexOffset: h.big ? 100 : 0 })
        .addTo(h.big ? this.group : harbour).bindPopup(() => lightPopup(h), { maxWidth: 300, autoPanPaddingTopLeft: [12, 165], autoPanPaddingBottomRight: [12, 60] });
    }
    const near = () => { const show = map.getZoom() >= 10; if (show !== this.group.hasLayer(harbour)) this.group[show ? 'addLayer' : 'removeLayer'](harbour); };
    map.on('zoomend', near); near();
    return LIGHTHOUSES.length;
  }
});

/* Shipwrecks: drawn by the timeline; this looks after what a wreck says when you press it */
// Wikipedia link only when a real article about this ship exists (checked when the popup opens, then cached)
const wikiCache = new Map();
const tidyName = s => String(s).toLowerCase().replace(/\b(ss|rms|hms|hmhs|mv|ps|sv|ms|uss|lé|le|fv|mfv|the)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
async function findWreckArticle(name, year) {
  const key = name + '|' + (year ?? '');
  if (wikiCache.has(key)) return wikiCache.get(key);
  let hit = null;
  try {
    const q = new URLSearchParams({ action: 'query', list: 'search', srsearch: `"${name}" ship ${year ?? ''}`, srlimit: '10', format: 'json', origin: '*' });
    const res = await fetch('https://en.wikipedia.org/w/api.php?' + q, { signal: AbortSignal.timeout(8000) });
    const json = await res.json();
    const want = tidyName(name);
    let best = -1;
    for (const r of json?.query?.search || []) {
      const title = tidyName(r.title.replace(/\s*\(.*\)$/, ''));          // "SS Leinster (1896)" -> "leinster"
      const text = (r.title + ' ' + r.snippet).toLowerCase();
      const isShip = /\b(ship|steamer|steamship|schooner|brig|barque|trawler|vessel|liner|submarine|u-boat|wreck|sank|sunk|torpedoed|ran aground)\b/.test(text);
      const built = +(r.title.match(/\((\d{4})/) || [])[1] || 0;            // many ships share a name: never one built after the loss
      if (!want || title !== want || !isShip || (year && built && (built > year || year - built > 80))) continue;
      const score = (year && text.includes(year) ? 3 : 0) + (built ? 1 + built / 3000 : 0);   // otherwise the newest that fits
      if (score > best) { best = score; hit = 'https://en.wikipedia.org/wiki/' + encodeURIComponent(r.title.replace(/ /g, '_')); }
    }
  } catch { hit = null; }
  wikiCache.set(key, hit);
  return hit;
}
const wreckName = w => w.name || 'Unidentified wreck';
function wreckCard(w) {
  const web = `"${w.name}" shipwreck Ireland ${w.year ?? ''}`.trim();
  return `<b>${esc(wreckName(w))}</b><br>${w.year ? 'Lost in ' + w.year : 'Year of loss not recorded'}${w.kind ? ' · ' + esc(w.kind) : ''}` +
    (w.place ? `<br>${esc(w.place)}` : '') +
    (w.name ? `<div class="plinks"><span class="wiki-slot"></span><a href="https://duckduckgo.com/?q=${encodeURIComponent(web)}" target="_blank" rel="noopener">Web search ↗</a></div>` : '');
}
async function openWreck(w) {
  const popup = L.popup({ maxWidth: 300 }).setLatLng([w.lat, w.lng]).setContent(wreckCard(w)).openOn(map);
  if (!w.name) return;
  const url = await findWreckArticle(w.name.replace(/\s*\([^)]*\)$/, ''), w.year);
  if (url && popup.isOpen()) popup.setContent(wreckCard(w).replace('<span class="wiki-slot"></span>', `<a href="${esc(url)}" target="_blank" rel="noopener">Wikipedia ↗</a>`));
}
// Several wrecks can share a spot: offer them as a list
function openWrecks(list) {
  if (list.length === 1) return openWreck(list[0]);
  const box = document.createElement('div');
  box.className = 'pick';
  box.innerHTML = `<b>${list.length > 8 ? 'The nearest 8 of ' + list.length : list.length} wrecks here</b>`;
  for (const w of list.slice(0, 8)) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = wreckName(w) + (w.year ? ', ' + w.year : '');
    b.addEventListener('click', () => openWreck(w));
    box.append(b);
  }
  L.popup({ maxWidth: 300 }).setLatLng([list[0].lat, list[0].lng]).setContent(box).openOn(map);
}
addLayer({
  id: 'wrecks', label: 'Shipwrecks', color: '#ffd23f',
  async load() { return timeline.wrecks.length; },
  onShow() { timeline.show('wrecks', true); }, onHide() { timeline.show('wrecks', false); }
});

/* Water: rivers and lakes coloured by how healthy they are (data/water.js, built by build_water_data.py),
   and the places to swim (data/swims.js, built by build_swims_data.py). Both are about today, so they
   appear only at the present day. */
const HEALTH = [['High', '#6fe3ff', 'Close to how nature made it'], ['Good', '#3ddc84', 'Only slightly changed by people'], ['Moderate', '#f2e7b0', 'Plants and animals are feeling some strain'],
  ['Poor', '#ff9147', 'Much of the life you would expect is missing'], ['Bad', '#ff4d6d', 'Most of the life you would expect is missing']];
const WET = { maxWidth: 300, autoPanPaddingTopLeft: [12, 165], autoPanPaddingBottomRight: [12, 60] };       // clear of the title and buttons
const WATER_WHEN = ['Assessed 2019 to 2024', 'Assessed 2016 to 2021', 'Northern Ireland, latest published status'];
const waterLines = [];                              // every river drawn, so its width can follow the zoom
let waterScript = null;
const loadWaterData = () => waterScript ??= (window.WATER ? Promise.resolve() : new Promise((ok, fail) => {
  const s = document.createElement('script');
  s.src = 'data/water.js';
  s.onload = ok;
  s.onerror = () => { waterScript = null; fail(new Error('water data could not load')); };
  document.head.appendChild(s);
}));
function unstep(steps) { const pts = []; let a = 0, b = 0; for (let i = 0; i < steps.length; i += 2) pts.push([(a += steps[i]) / 1e4, (b += steps[i + 1]) / 1e4]); return pts; }
const riverName = r => r[1] ? (r[2] & 1 ? r[1] + ' estuary' : /river|stream|canal|brook/i.test(r[1]) ? r[1] : 'River ' + r[1]) : r[2] & 1 ? 'Estuary' : 'River, name not recorded';
function openWater(name, status, note, latlng) {
  const [word, colour, meaning] = HEALTH[status];
  L.popup(WET).setLatLng(latlng).setContent(`<b>${esc(name)}</b><br><span class="health" style="background:${colour}"></span>${word} health<br>${meaning}.` +
    `<br><small>${note}. This is about wildlife, not whether it is safe to swim.</small>` +
    `<div class="plinks"><a href="https://www.catchments.ie/water-map/" target="_blank" rel="noopener">EPA water map ↗</a></div>`).openOn(map);
}
const openRiver = (r, latlng) => openWater(riverName(r), r[0], r[2] & 4 ? 'Northern Ireland, 2024 status' : r[2] & 2 ? 'Estimated from similar rivers, 2019 to 2024' : WATER_WHEN[0], latlng);
const openLake = (l, latlng) => openWater(l[1], l[0], WATER_WHEN[l[2]], latlng);
const riverWidth = () => { const z = map.getZoom(); return z < 7 ? 1.3 : z < 8.5 ? 1.8 : z < 10 ? 2.6 : 3.8; };
const showStreams = () => map.getZoom() >= 8;       // the smaller rivers wait until there is room for them
let riversDrawn = '';
function sizeRivers() {
  const def = layerById('rivers'), key = riverWidth() + '|' + showStreams();
  if (!def?.loaded && !def?.loading || key === riversDrawn) return;
  riversDrawn = key;
  for (const w of waterLines) {
    if (w.stream) { if (showStreams()) def.group.addLayer(w.line); else def.group.removeLayer(w.line); }
    w.line.setStyle({ weight: riverWidth() * (w.stream ? .55 : 1) });
  }
}
map.on('zoomend', sizeRivers);
addLayer({
  id: 'rivers', label: 'Rivers and lakes', color: HEALTH[1][1],
  swatch: `<span class="swatches"><span class="ln" style="background:${HEALTH[0][1]};height:3px"></span><span class="ln" style="background:${HEALTH[3][1]};height:3px"></span></span>`,
  async load() {
    await loadWaterData();
    if (!window.WATER) throw new Error('water data not built yet (run build_water_data.py)');
    for (const l of WATER.lakes) L.polygon(l[4].map(unstep), { stroke: true, weight: .8, color: HEALTH[l[0]][1], fillColor: HEALTH[l[0]][1], fillOpacity: .78, bubblingMouseEvents: false })
      .on('click', e => openLake(l, e.latlng)).addTo(this.group);
    waterLines.length = 0; riversDrawn = '';
    for (const r of [...WATER.rivers].sort((a, b) => a[0] - b[0])) for (const stream of [true, false]) {      // the unhealthiest on top
      const parts = r[stream ? 4 : 3]; if (!parts.length) continue;
      const line = L.polyline(parts.map(unstep), { color: HEALTH[r[0]][1], opacity: .95, bubblingMouseEvents: false }).on('click', e => openRiver(r, e.latlng));
      waterLines.push({ r, stream, line });
      if (!stream) line.addTo(this.group);
    }
    sizeRivers();
    return WATER.rivers.length + WATER.lakes.length;
  },
  inView: b => { const n = new Set(waterLines.filter(w => b.intersects(w.line.getBounds())).map(w => w.r)).size; return `${n.toLocaleString()} ${n === 1 ? 'stretch' : 'stretches'} of river`; },
  onShow() { drawWater(); }, onHide() { drawWater(); }
});
const SWIM = [['Excellent', HEALTH[0][1]], ['Good', HEALTH[1][1]], ['Sufficient', HEALTH[2][1]], ['Poor', HEALTH[3][1]]];
const longDate = d => new Date(d + 'T12:00').toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' });
function openSwim([name, county, lat, lng, official, rating, ratedIn, test, tested, code, notice, flag]) {
  const north = code === 'NI';
  const mark = i => `<span class="health" style="background:${SWIM[i][1]}"></span>`;
  L.popup(WET).setLatLng([lat, lng]).setContent(`<b>${esc(name)}</b><br>${esc(county)}${official ? '' : ' · checked by the council'}${flag ? ' · Blue Flag' : ''}` +
    (rating != null ? `<br>${mark(rating)}${SWIM[rating][0]} water in ${ratedIn}` : official ? '<br>Not rated yet' : '') +
    (test != null ? `<br>${rating == null ? mark(test) : ''}Last test here: ${SWIM[test][0].toLowerCase()}, ${longDate(tested)}` : '') +
    (notice ? `<br><b class="warn">${esc(notice)}</b>${north ? '' : ' on ' + longDate(SWIMS_ON)}` : '') +
    `<br><small>Water changes quickly, above all after heavy rain. Check before you swim.</small>` +
    `<div class="plinks"><a href="${north ? 'https://daerani.maps.arcgis.com/apps/dashboards/d676449ba9794912aa21ac8904e14cb8' : 'https://www.beaches.ie/find-a-beach/#/beach/' + encodeURIComponent(code)}" target="_blank" rel="noopener">${north ? 'Latest test results' : "Today's swim advice"} ↗</a></div>`).openOn(map);
}
if (window.SWIMS) addLayer({
  id: 'swims', label: 'Places to swim', color: HEALTH[0][1],
  swatch: `<span class="swatches"><span class="dot swim" style="background:${HEALTH[0][1]}"></span></span>`,
  async load() {
    for (const s of [...SWIMS].sort((a, b) => a[4] - b[4] || (a[5] ?? a[7]) - (b[5] ?? b[7]))) {
      const i = s[5] ?? s[7];
      L.circleMarker([s[2], s[3]], { radius: s[4] ? 5.5 : 4, color: '#fff', weight: s[4] ? 2 : 1.4, fillColor: i == null ? '#a8b1c5' : SWIM[i][1], fillOpacity: 1, bubblingMouseEvents: false })
        .on('click', () => openSwim(s)).addTo(this.group);
    }
    return SWIMS.length;
  },
  onShow() { drawWater(); }, onHide() { drawWater(); }
});
function drawWater() {
  const now = timeline.year() >= THIS_YEAR;
  for (const id of ['rivers', 'swims']) { const d = layerById(id); if (d?.box?.checked && now) d.group.addTo(map); else d?.group.remove(); }
}

/* Railways: lines and stations, drawn by the timeline (data: build_railway_data.py and build_history_data.py) */
const SOURCES = { osm: 'OpenStreetMap contributors', wikipedia: 'Wikipedia (CC BY-SA)', wikidata: 'Wikidata', ohm: 'OpenHistoricalMap' };
function openStation(s) {
  const shutFor = (s.gaps || []).map(([a, b]) => `<br>Shut from ${a} to ${b}`).join('');
  const links = s.page
    ? `<div class="plinks"><a href="https://en.wikipedia.org/wiki/${encodeURIComponent(s.page.replace(/ /g, '_'))}" target="_blank" rel="noopener">Wikipedia ↗</a>` +
      `<a href="https://duckduckgo.com/?q=${encodeURIComponent(s.name + ' railway station Ireland history')}" target="_blank" rel="noopener">Web search ↗</a></div>`
    : moreLinks(`${s.name} railway station`, `${s.name} railway station Ireland history`);
  L.popup({ maxWidth: 300 }).setLatLng([s.lat, s.lng]).setContent(
    `<b>${esc(s.name)}</b>${[s.county, s.company].filter(Boolean).length ? '<br>' + esc([s.county, s.company].filter(Boolean).join(' · ')) : ''}` +
    `<br>Opened ${s.opened ?? '(year not sourced)'}${shutFor}<br>${s.closed ? 'Closed ' + s.closed : s.open ? 'Open today' : 'Closed (year not sourced)'}` +
    `<br><small>Source: ${SOURCES[s.source] || esc(s.source)}</small>${links}`).openOn(map);
}
function openLine(l, latlng) {
  L.popup({ maxWidth: 300 }).setLatLng(latlng).setContent(
    `<b>${esc(l.name || 'Railway line')}</b>${l.company ? '<br>' + esc(l.company) : ''}<br>Opened ${l.opened}<br>${l.closed ? 'Closed ' + l.closed : 'Still there today'}` +
    `<br><small>Source: OpenHistoricalMap</small>`).openOn(map);
}
addLayer({
  id: 'railway', label: 'Railways and stations', color: '#ffffff',
  swatch: '<span class="swatches"><span class="ln" style="background:#fff;height:3px;width:20px"></span></span>',
  async load() { return timeline.stations.length; },
  onShow() { timeline.show('railway', true); }, onHide() { timeline.show('railway', false); }
});

/* Luas stops: whole network from OpenStreetMap route relations (the line comes from the route
   each stop belongs to, not a text search); falls back to SDCC open data (South Dublin only). */
const LUAS_COLOR = { red: '#f15a50', green: '#2bd177', unknown: '#a8b1c5' };
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
// Every tram stop in the Dublin area, plus the tram routes with their track geometry;
// each stop is matched to the line whose track it sits on
const LUAS_QUERY = '[out:json][timeout:25];(node["railway"="tram_stop"](53.20,-6.50,53.45,-6.05);node["public_transport"="stop_position"]["tram"="yes"](53.20,-6.50,53.45,-6.05););out body;rel["route"="tram"](53.20,-6.50,53.45,-6.05);out geom;';
async function luasFromOSM() {
  let json, lastErr;
  for (const url of OVERPASS) {
    try {
      const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: LUAS_QUERY }), signal: AbortSignal.timeout(25000) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      json = await res.json(); break;
    } catch (e) { lastErr = e; }
  }
  if (!json) throw lastErr;
  // Track geometry of each route, keyed by line: [[lat, lng], ...] point runs
  const tracks = { red: [], green: [] };
  for (const el of json.elements) {
    if (el.type !== 'relation') continue;
    const t = el.tags || {}, label = `${t.name || ''} ${t.ref || ''} ${t.colour || ''}`.toLowerCase();
    const line = label.includes('green') ? 'green' : label.includes('red') ? 'red' : null;
    if (!line) continue;
    for (const m of el.members || []) if (m.type === 'way' && Array.isArray(m.geometry)) tracks[line].push(m.geometry.map(p => [p.lat, p.lon]));
  }
  // Distance in metres from a stop to the nearest track segment (flat-earth approximation is fine at city scale)
  const kx = 111320 * Math.cos(53.35 * Math.PI / 180), ky = 110540;
  const segDist = (p, a, b) => {
    const px = p[1] * kx, py = p[0] * ky, ax = a[1] * kx, ay = a[0] * ky, bx = b[1] * kx, by = b[0] * ky;
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    const t = L2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2)) : 0;
    return Math.hypot(px - ax - t * dx, py - ay - t * dy);
  };
  const distTo = (p, runs) => { let d = Infinity; for (const r of runs) for (let i = 1; i < r.length; i++) d = Math.min(d, segDist(p, r[i - 1], r[i])); return d; };
  const stops = new Map();                                     // one pin per stop name and line
  for (const el of json.elements) {
    if (el.type !== 'node' || !el.tags?.name || !validCoord(el.lat, el.lon)) continue;
    const p = [el.lat, el.lon], dr = distTo(p, tracks.red), dg = distTo(p, tracks.green);
    const line = Math.min(dr, dg) > 300 ? 'unknown' : dr < dg ? 'red' : 'green';
    const name = el.tags.name.replace(/^Luas\s+/i, ''), key = name + '|' + line;
    const s = stops.get(key) || { name, line, lat: 0, lng: 0, k: 0 };
    s.lat += el.lat; s.lng += el.lon; s.k++; stops.set(key, s);
  }
  return [...stops.values()].map(s => ({ name: s.name, line: s.line, lat: s.lat / s.k, lng: s.lng / s.k }));
}
async function luasFromSDCC() {
  const res = await fetch('https://data-sdublincoco.opendata.arcgis.com/api/download/v1/items/d6ee8361e4ab49a69fb13f27f3f481b8/geojson?layers=2', { signal: AbortSignal.timeout(25000) });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return ((await res.json()).features || []).filter(f => f.geometry?.type === 'Point').map(f => {
    const p = f.properties || {}, [lng, lat] = f.geometry.coordinates;
    return { name: p.Name || p.STOP_NAME || p.name || p.Stop_Name || 'Luas stop', line: 'unknown', lat, lng };
  });
}
addLayer({
  id: 'luas', label: 'Luas stops (Red and Green lines)', color: '#2bd177',
  swatch: '<span class="swatches"><span class="dot" style="background:#f15a50"></span><span class="dot" style="background:#2bd177"></span></span>',
  async load() {
    let stops, partial = false;
    if (Array.isArray(window.LUAS) && window.LUAS.length) stops = window.LUAS;      // data/luas.js (build_luas_data.py)
    else {
      try { stops = await luasFromOSM(); if (!stops.length) throw new Error('no stops'); }
      catch (e) { console.warn('Overpass failed, using SDCC data', e); stops = await luasFromSDCC().catch(() => []); partial = true; }
    }
    let n = 0;
    for (const s of stops) {
      if (!validCoord(s.lat, s.lng)) continue;
      const color = LUAS_COLOR[s.line];
      L.circleMarker([s.lat, s.lng], { radius: 5, color: '#fff', fillColor: color, fillOpacity: 1, weight: 1.5, bubblingMouseEvents: false })
        .bindPopup(`<b>${esc(s.name)}</b><br>${s.line === 'unknown' ? 'Luas' : (s.line === 'red' ? 'Red' : 'Green') + ' Line'} stop` +
          moreLinks(`${s.name} Luas stop`)).addTo(this.group);
      n++;
    }
    if (!n) throw new Error('no stop points');
    if (partial) setTimeout(() => setState(this, 'South Dublin stops only (OpenStreetMap busy)'), 0);
    return n;
  }
});

// The Luas first ran in 2004, so on the timeline its stops appear then (today's full network)
function drawLuas() {
  const def = layerById('luas');
  if (def?.box?.checked) { if (timeline.year() >= 2004) def.group.addTo(map); else def.group.remove(); }
}

/* Roads: motorways and national primary roads (data/roads.js, built by build_roads_data.py) */
const ROAD_STYLE = {
  motorway: { color: '#8fe3ff', weight: 3, opacity: .95, bubblingMouseEvents: false },
  trunk: { color: '#8fb4ff', weight: 1.6, opacity: .9, bubblingMouseEvents: false }
};
// roads.js is 535 KB, so it loads only when the layer is switched on, or quietly once the page is idle (so search finds roads)
let roadsScript = null;
const loadRoadsData = () => roadsScript ??= (window.ROADS ? Promise.resolve() : new Promise((ok, fail) => {
  const s = document.createElement('script');
  s.src = 'data/roads.js';
  s.onload = ok;
  s.onerror = () => { roadsScript = null; fail(new Error('road data could not load')); };
  document.head.appendChild(s);
}));
setTimeout(() => (window.requestIdleCallback || (f => f()))(() => loadRoadsData().catch(() => {})), 4000);
addLayer({
  id: 'roads', label: 'Roads (motorways and national)', color: '#8fe3ff',
  swatch: '<span class="swatches"><span class="ln" style="background:#8fe3ff;height:4px"></span><span class="ln" style="background:#8fb4ff;height:2px"></span></span>',
  async load() {
    await loadRoadsData();
    if (!Array.isArray(window.ROADS) || !window.ROADS.length) throw new Error('road data not built yet (run build_roads_data.py)');
    const trunk = [], motor = [];
    for (const r of window.ROADS) {
      const kindName = r.kind === 'motorway' ? 'motorway' : 'national primary road';
      const line = L.polyline(r.lines, ROAD_STYLE[r.kind] || ROAD_STYLE.trunk)
        .bindPopup(`<b>${esc(r.ref)}</b>${r.name ? ' · ' + esc(r.name) : ''}<br>${kindName}` + moreLinks(`${r.ref} road Ireland`, `${r.ref} ${kindName} Ireland`));
      (r.kind === 'motorway' ? motor : trunk).push(line);
    }
    trunk.concat(motor).forEach(l => l.addTo(this.group));     // motorways drawn on top
    return window.ROADS.length;
  }
});

/* Old Dublin trams: routes of the 1872-1949 network (data/trams.js, built by build_trams_data.py).
   Shown only once the mapped data covers a meaningful share of the network (40 km+), so visitors
   never see a near-empty layer. */
// Tram lines follow the year on the railway slider (or the story): a line shows until the year it closed
const tramLines = [];
function drawTrams() {
  const def = layerById('trams'); if (!def) return;
  const y = timeline.year();
  for (const { t, l } of tramLines) {
    const on = (!t.closed || y < t.closed) && (!t.opened || y >= t.opened);
    if (on) def.group.addLayer(l); else def.group.removeLayer(l);
  }
}
const TRAMS_KM = (window.TRAMS || []).reduce((km, t) => km + t.line.slice(1).reduce((s, p, i) =>
  s + Math.hypot((p[0] - t.line[i][0]) * 110.54, (p[1] - t.line[i][1]) * 66.5), 0), 0);
if (TRAMS_KM >= 40) addLayer({
  id: 'trams', label: 'Old Dublin trams (1872-1949)', color: '#7dffc4',
  swatch: '<span class="swatches"><span class="ln" style="background:repeating-linear-gradient(90deg,#7dffc4 0 5px,transparent 5px 8px);height:3px;width:22px"></span></span>',
  async load() {
    if (!Array.isArray(window.TRAMS) || !window.TRAMS.length) throw new Error('tram data not built yet (run build_trams_data.py)');
    tramLines.length = 0;
    for (const t of window.TRAMS) {
      const when = t.opened || t.closed ? `<br>${t.opened ? 'Opened ' + t.opened : ''}${t.opened && t.closed ? ' · ' : ''}${t.closed ? 'Closed ' + t.closed : ''}` : '';
      const line = L.polyline(t.line, { color: '#7dffc4', weight: 2.5, opacity: .95, dashArray: '6 4', bubblingMouseEvents: false })
        .bindPopup(`<b>${esc(t.name || 'Dublin tramway')}</b>${t.operator ? '<br>' + esc(t.operator) : ''}${when}` +
          `<br><small>Dublin's trams ran from 1872 until 1949; the Hill of Howth tram lasted until 1959.</small>` +
          moreLinks(t.name ? `${t.name} tram Dublin` : 'Dublin tramways', `${t.name || ''} Dublin tram history`.trim()));
      tramLines.push({ t, l: line });
    }
    drawTrams();
    return window.TRAMS.length;
  },
  onShow() { timeline.show('trams', true); drawTrams(); }, onHide() { timeline.show('trams', false); }
});
else console.info(`Old Dublin trams layer hidden: only ${TRAMS_KM.toFixed(0)} km mapped so far (run build_trams_data.py as more is mapped).`);

/* Dark-sky / telescope sites */
addLayer({
  id: 'darksky', label: 'Telescope & dark-sky sites', color: '#e6b8ff',
  async load() {
    for (const s of DARKSKY) {
      L.marker([s.lat, s.lng], { icon: pinIcon('#e6b8ff'), title: s.name }).addTo(this.group)
        .bindPopup(`<b>${esc(s.name)}</b><br>${esc(s.note)}<br><small>Approximate pin. Check safe access before visiting.</small>` + moreLinks(s.name, `${s.name} stargazing dark sky`));
    }
    return DARKSKY.length;
  }
});

/* Aircraft: live ADS-B positions from free public feeds (no key needed), refreshed every 15 s */
// Paste your Cloudflare Worker address here (see cloudflare-worker/aircraft-relay.js), e.g.
// 'https://planes.yourdomain.com'. The direct feeds below are kept as fallbacks.
const AIRCRAFT_RELAY = 'https://planes.philipburtenshaw.com';
const AIR_FEEDS = [
  ...(AIRCRAFT_RELAY ? [{ url: AIRCRAFT_RELAY, kind: 'relay', credit: 'relay' }] : []),
  { url: 'https://opendata.adsb.fi/api/v3/lat/53.5/lon/-7.7/dist/250', kind: 'readsb', credit: 'adsb.fi' },
  { url: 'https://api.adsb.lol/v2/point/53.5/-7.7/250', kind: 'readsb', credit: 'adsb.lol (ODbL)' },
  { url: 'https://api.airplanes.live/v2/point/53.5/-7.7/250', kind: 'readsb', credit: 'airplanes.live' },
  { url: 'https://opensky-network.org/api/states/all?lamin=51.2&lomin=-11&lamax=55.6&lomax=-5', kind: 'opensky', credit: 'The OpenSky Network' }
];
const air = { markers: new Map(), timer: null, credit: '' };
const planeIcon = (hdg, ground) => L.divIcon({
  className: '', iconSize: [20, 20], iconAnchor: [10, 10],
  html: `<svg viewBox="-10 -10 20 20" width="20" height="20" style="transform:rotate(${Number(hdg) || 0}deg)"><path d="M0,-9 L1.4,-3 L8,1 L8,2.6 L1.4,0.8 L1,6 L3.2,7.6 L3.2,8.8 L0,8 L-3.2,8.8 L-3.2,7.6 L-1,6 L-1.4,0.8 L-8,2.6 L-8,1 L-1.4,-3 Z" fill="${ground ? '#9aa3ad' : '#f4f8ff'}" stroke="#0b1020" stroke-width="1"/></svg>`
});
function normaliseAir(feed, j) {
  if (feed.kind === 'opensky') return (j.states || []).map(s => ({
    id: s[0], call: (s[1] || '').trim(), lat: s[6], lon: s[5], alt: s[7] != null ? Math.round(s[7] * 3.281) : null,
    spd: s[9] != null ? Math.round(s[9] * 1.944) : null, hdg: s[10], ground: s[8], type: '', reg: ''
  }));
  return (j.ac || j.aircraft || []).map(a => ({
    id: a.hex, call: /^[A-Z0-9]{2,8}$/i.test((a.flight || '').trim()) && !/^0+$/.test(a.flight.trim()) ? a.flight.trim() : '',
    isGroundVehicle: a.t === 'TWR' || a.r === 'TWR' || /^C\d/.test(a.category || ''), lat: a.lat, lon: a.lon, alt: typeof a.alt_baro === 'number' ? a.alt_baro : null,
    spd: a.gs != null ? Math.round(a.gs) : null, hdg: a.track ?? a.true_heading, ground: a.alt_baro === 'ground', type: a.t || '', reg: a.r || ''
  }));
}
async function fetchAircraft() {
  let last;
  for (const feed of AIR_FEEDS) {
    try {
      const res = await fetch(feed.url, { cache: 'no-store', signal: AbortSignal.timeout(9000) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const j = await res.json();
      air.credit = feed.kind === 'relay' ? (j.source || 'ADS-B feed') : feed.credit;
      return normaliseAir(feed, j);
    } catch (e) { last = e; console.warn('Aircraft feed failed:', feed.url, e.message); }
  }
  throw last || new Error('no feed');
}
async function pollAircraft() {
  const def = layerById('aircraft');
  const list = await fetchAircraft();
  const seen = new Set();
  // Aircraft get a wider frame than the other layers (Irish Sea, west Britain and the Atlantic approaches)
  const inAirspace = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && lat >= 48 && lat <= 58.5 && lon >= -17 && lon <= 0;
  for (const a of list) {
    if (!a.id || !inAirspace(a.lat, a.lon) || a.isGroundVehicle) continue;
    seen.add(a.id);
    const title = a.call || a.reg || a.id.toUpperCase();
    const html = `<b>${esc(title)}</b>${a.type ? ' · ' + esc(a.type) : ''}${a.reg && a.reg !== title ? '<br>Registration ' + esc(a.reg) : ''}` +
      `<br>${a.ground ? 'On the ground' : (a.alt != null ? a.alt.toLocaleString() + ' ft' : 'Altitude unknown')}` +
      (a.spd != null ? ` · ${a.spd} kt` : '') + (a.hdg != null ? ` · heading ${Math.round(a.hdg)}°` : '') +
      `<div class="plinks"><a href="https://globe.adsb.lol/?icao=${encodeURIComponent(a.id)}" target="_blank" rel="noopener">Track ↗</a>` +
      (a.call ? `<a href="https://duckduckgo.com/?q=${encodeURIComponent('flight ' + a.call)}" target="_blank" rel="noopener">Flight info ↗</a>` : '') + `</div>`;
    let m = air.markers.get(a.id);
    if (!m) { m = L.marker([a.lat, a.lon]).addTo(def.group).bindPopup(html); air.markers.set(a.id, m); }
    m.setLatLng([a.lat, a.lon]).setIcon(planeIcon(a.hdg, a.ground)).setPopupContent(html);
  }
  for (const [id, m] of air.markers) if (!seen.has(id)) { def.group.removeLayer(m); air.markers.delete(id); }
  air.status = `${seen.size} aircraft · live · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })} · ${air.credit}`;
  return seen.size;
}
addLayer({
  id: 'aircraft', label: 'Aircraft (live)', color: '#f4f8ff',
  swatch: '<span class="swatches"><svg viewBox="-10 -10 20 20" width="14" height="14"><path d="M0,-9 L1.4,-3 L8,1 L8,2.6 L1.4,0.8 L1,6 L3.2,7.6 L3.2,8.8 L0,8 L-3.2,8.8 L-3.2,7.6 L-1,6 L-1.4,0.8 L-8,2.6 L-8,1 L-1.4,-3 Z" fill="#f4f8ff"/></svg></span>',
  async load() { return pollAircraft(); },
  onShow() {
    clearInterval(air.timer);
    air.timer = setInterval(async () => {
      const def = layerById('aircraft');
      try { await pollAircraft(); setState(def, air.status); def.countEl.textContent = air.markers.size.toLocaleString(); }
      catch (e) { setState(def, 'Flight feeds busy; retrying', true); }
    }, 15000);
  },
  onHide() { clearInterval(air.timer); air.timer = null; setState(layerById('aircraft'), ''); layerById('aircraft').loaded = false; }
});

/* Data centres (shared with the Ireland Data Centre maps) */
const DC_COLORS = { operational: '#4dd0e1', pipeline: '#ffb74d', appeal: '#ba68c8' };
/* Power sources: drawn by the timeline, each from the year it opened (data/power.js) */
const POWER_IS = { wind: 'Wind farm', solar: 'Solar farm', battery: 'Battery store', hydro: 'Hydroelectric station', gas: 'Gas or oil power station', bio: 'Bioenergy or waste power', sea: 'Sea power', coal: 'Coal or peat power station' };
const POWER_FROM = { osm: 'OpenStreetMap contributors', osmc: 'OpenStreetMap and Wikipedia', wp: 'Wikipedia (CC BY-SA) and OpenStreetMap', peat: 'University of Reading, Wikipedia and OpenStreetMap' };
const plantName = p => p.name || POWER_IS[p.kind];
function openPlant(p) {
  const kind = p.name === 'Arklow Bank Wind Park' ? 'Wind farm at sea' : p.kind === 'coal' && p.fuel ? `${p.fuel[0].toUpperCase() + p.fuel.slice(1)} power station` : /Turlough Hill/.test(p.name) ? 'Pumped storage: water moved uphill, then let fall' : p.fuel ? `${POWER_IS[p.kind]} (${p.fuel})` : POWER_IS[p.kind];
  const homes = p.mw ? `<br>${p.mw < 10 ? p.mw : Math.round(p.mw).toLocaleString('en-IE')} megawatts` : '<br>Size not recorded';
  L.popup({ maxWidth: 300 }).setLatLng([p.lat, p.lng]).setContent(`<b>${esc(plantName(p))}</b><br>${esc(kind)}${homes}<br>${p.closed ? `Ran from ${p.opened} to ${p.closed}` : p.opened ? 'Since ' + p.opened : 'Opening year not known'}` +
    (p.operator ? `<br>${esc(p.operator)}` : '') + `<br><small>Source: ${POWER_FROM[p.source] || ''}</small>` + (p.name ? moreLinks(p.name + (/station|farm|park/i.test(p.name) ? '' : ' power station'), p.name + ' Ireland power') : '')).openOn(map);
}
if (window.POWER) addLayer({
  id: 'power', label: 'Power sources', color: '#fff',
  swatch: '<span class="swatches"><span class="dot" style="background:#fff"></span><span class="dot" style="background:#ff7d4f"></span></span>',
  async load() { return timeline.plants.filter(p => timeline.running(p, THIS_YEAR)).length; },
  onShow() { timeline.show('power', true); }, onHide() { timeline.show('power', false); }
});
// Data centres have no opening years here, so they appear only at the present day
function drawCentres() { const d = layerById('datacentres'); const on = !!d?.box?.checked && timeline.year() >= THIS_YEAR; document.body.classList.toggle('centres', on); if (d?.box?.checked) on ? d.group.addTo(map) : d.group.remove(); }
const squareIcon = color => L.divIcon({ className: '', iconSize: [12, 12], iconAnchor: [6, 6], popupAnchor: [0, -7], html: `<div class="pin square" style="background:${color}"></div>` });
addLayer({
  id: 'datacentres', label: 'Data centres', color: '#4dd0e1',
  async load() {
    if (!window.DC_SITES) throw new Error('sites.js not found');
    for (const s of DC_SITES) {
      const color = DC_COLORS[s.status] || '#9aa3ad';
      L.marker([s.lat, s.lng], { icon: squareIcon(color), title: s.name }).addTo(this.group)
        .bindPopup(`<b>${esc(s.name)}</b><br>${esc(s.county)} · ${esc(s.status)}<br>${esc(s.note)}<br><a href="../ireland-data-centres/ireland_datacentre_infographic.html">How much power they use ›</a>` +
          moreLinks(`${s.name} data centre`, `${s.name} data centre ${s.county} Ireland`));
    }
    return DC_SITES.length;
  }
});

/* ── UI wiring ──────────────────────────────────────────────── */
function layerById(id) { return layers.find(l => l.id === id); }
function setState(def, text, isError) {
  const el = def.stateEl; if (!el) return;
  el.textContent = text; el.style.color = isError ? '#ff8a80' : '';
  el.classList.toggle('loading', /^Loading/.test(text));   // spinner while a slow layer downloads
}


/* ── Themes: one click switches on a set of layers ── */
const THEMES = [
  { id: 'time', label: 'Rails and wrecks', layers: ['railway', 'wrecks'] },
  { id: 'water', label: 'Water', layers: ['rivers', 'swims', 'lighthouses', 'wrecks'], phone: ['rivers'] },
  { id: 'move', label: 'Getting around', layers: ['railway', 'luas', 'roads'] },
  { id: 'history', label: 'History', layers: ['railway', 'trams', 'wrecks'] },
  { id: 'sky', label: 'Sky', layers: ['darksky', 'aircraft'] },
  { id: 'power', label: 'Power', layers: ['power', 'datacentres'] }
];
// On a phone the Water theme shows one thing at a time, and these buttons swap it
const PICKS = [['rivers', 'Rivers and lakes'], ['swims', 'Swimming'], ['lighthouses', 'Lighthouses']];
const themeLayers = t => small() && t.phone || t.layers;
const picking = () => { const on = layers.filter(l => l.box?.checked).map(l => l.id); return small() && on.length > 0 && on.every(id => PICKS.some(p => p[0] === id)); };
function only(ids) { for (const def of layers) { const want = ids.includes(def.id); if (def.box.checked !== want) { def.box.checked = want; toggle(def); } } }
$('pick').innerHTML = PICKS.map(([id, name]) => `<button type="button" data-id="${id}" aria-pressed="false">${name}</button>`).join('');
$('pick').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  map.closePopup(); only([b.dataset.id]); timeline.setYear(THIS_YEAR); markTheme(); saveHash();
});
function applyTheme(t) {
  only(themeLayers(t));                     // layers that aren't available are simply skipped
  if (t.id === 'water') timeline.setYear(THIS_YEAR);      // rivers, lakes and beaches are shown as they are now
  markTheme();
  goHome(true);
  if (t.phone && small()) setPanel(false);
  saveHash();
  if (t.id === 'power' && !timeline.calm) { if (small()) setPanel(false); timeline.setYear(1903); timeline.play(); }
}
function markTheme() {
  const on = layers.filter(l => l.box.checked).map(l => l.id).sort().join(',');
  document.querySelectorAll('#themes button').forEach(b => {
    const t = THEMES.find(x => x.id === b.dataset.id);
    b.setAttribute('aria-pressed', t.id === 'water' && picking() || t.layers.filter(id => layerById(id)).sort().join(',') === on);
  });
  $('pick').hidden = !picking();
  for (const b of $('pick').children) b.setAttribute('aria-pressed', layerById(b.dataset.id).box.checked);
}
function buildThemes() {
  const host = $('themes'); if (!host) return;
  host.innerHTML = '<span class="themes-label">Themes</span>' +
    THEMES.map(t => `<button type="button" data-id="${t.id}" aria-pressed="false">${esc(t.label)}</button>`).join('');
  host.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    applyTheme(THEMES.find(t => t.id === b.dataset.id));
  });
}

const ABOUT = {"rivers": "How healthy each river and lake is for the life in it, from the Environmental Protection Agency's 2019 to 2024 assessment and Northern Ireland's own. Some small lakes still show 2016 to 2021. The smallest streams are left out, and smaller rivers appear as you zoom in. Present day only.", "swims": "Beaches and lakes where the water is tested, across the island. The colour is the yearly rating, 2026 in Northern Ireland and 2025 in the Republic, or the latest test where there is no rating. Smaller dots are places the council checks. Present day only.", "lighthouses": "The lights around the coast, with their real rhythm, colour and reach. The main ones are checked against Irish Lights, who run them. Small harbour lights appear as you zoom in. Press one for its details and a link to the night map, which draws every beam and helps you plan a trip.", "wrecks": "Recorded wrecks around Ireland, each appearing in the year it was lost (National Monuments Service). Wrecks with no recorded year appear only at the present day. Press a dot for its story.", "railway": "Lines and stations since 1834, each opening and closing in its own year. Closed lines stay as a faint trace. Press a line or a station for its dates.", "luas": "All 67 stops of today's Luas, coloured by line (OpenStreetMap). They appear from 2004, when it first ran.", "roads": "Today's motorways (thick) and national primary roads (thin), from OpenStreetMap. Click a road for its number.", "trams": "Dublin's old tram network, horse, steam and electric, 1872 to 1949, as mapped by OpenHistoricalMap and OpenStreetMap volunteers. Lines vanish in the year they closed.", "darksky": "Good spots for a telescope, away from light pollution. Pins are approximate.", "aircraft": "Live aircraft from public ADS-B receivers, refreshed every 15 seconds. Grey planes are on the ground. Click one for its flight.", "power": "Where electricity comes from: 500 power stations, wind and solar farms and batteries, each appearing in the year it opened. Bigger dots can make more. About 170 sites have no known year, so they appear only at the present day. Press a dot for its story.", "datacentres": "Ireland's data centres, as squares, at the present day only: blue operational, orange in the pipeline, purple under appeal."};
function buildPanel() {
  const host = $('layers');
  for (const def of layers) {
    const label = document.createElement('label');
    label.className = 'layer';
    label.innerHTML = `<input type="checkbox" aria-label="${esc(def.label)}">${def.swatch || `<span class="dot" style="background:${def.color}"></span>`}` +
      `<span class="name">${esc(def.label)}<span class="state"></span></span><span class="count"></span>`;
    host.append(label);
    def.box = label.querySelector('input');
    def.stateEl = label.querySelector('.state');
    if (ABOUT[def.id]) { const a = document.createElement('span'); a.className = 'about'; a.textContent = ABOUT[def.id]; label.querySelector('.name').append(a); }
    def.countEl = label.querySelector('.count');
    def.box.addEventListener('change', () => {
      const was = document.body.classList.contains('undated');
      toggle(def); markTheme();
      if (small() && was !== document.body.classList.contains('undated') && map.getZoom() < 7) goHome(true);   // the timeline came or went: keep the island clear of it
    });
  }
}

function showWaterKey() {
  const [river, swim, light] = ['rivers', 'swims', 'lighthouses'].map(id => !!layerById(id)?.box?.checked);
  timeline.show('water', river && swim ? 'both' : river ? 'rivers' : swim ? 'swims' : light && small() ? 'lights' : false);
}
const WATERY = ['rivers', 'swims', 'lighthouses'];
async function toggle(def) {
  saveHash();
  if (!def.box.checked) { def.group.remove(); def.onHide?.(); if (def.id === 'datacentres') drawCentres(); if (WATERY.includes(def.id)) showWaterKey(); updateInView(); return; }
  def.group.addTo(map);
  if (def.id === 'luas') drawLuas();
  if (def.id === 'datacentres') drawCentres();
  def.onShow?.();
  if (WATERY.includes(def.id)) showWaterKey();
  if (def.loaded || def.loading) return;     // already loaded, or a load is in flight: don't start another
  setState(def, 'Loading…');
  def.loading = def.load();
  try {
    const n = await def.loading;
    def.loaded = true;
    def.countEl.textContent = n == null ? '' : n.toLocaleString();
    setState(def, def.id === 'aircraft' ? air.status : '');
    updateInView();
  } catch (e) {
    console.error(def.id, e);
    if (def.id === 'aircraft') setState(def, 'Flight feeds unavailable right now; untick and tick to retry', true);
    else setState(def, 'Could not load: ' + e.message, true);
  } finally {
    def.loading = null;                        // a failed load can be retried by re-ticking
  }
}

/* ── Shareable views: #layers=a,b&year=1900&view=53.40,-8.00,7 ── */
let hashReady = false;
function saveHash() {
  if (!hashReady || document.body.classList.contains('town')) return;          // a town's story has its own address
  const on = layers.filter(l => l.box.checked).map(l => l.id);
  const c = map.getCenter();
  const p = new URLSearchParams({ layers: on.join(','), view: `${c.lat.toFixed(3)},${c.lng.toFixed(3)},${map.getZoom()}` });
  if (timeline.year() < THIS_YEAR) p.set('year', timeline.year());
  history.replaceState(null, '', '#' + p.toString().replace(/%2C/g, ','));
}
function readHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  const view = (p.get('view') || '').split(',').map(Number);
  if (view.length === 3 && view.every(Number.isFinite)) map.setView([view[0], view[1]], view[2], { animate: false });
  const y = +p.get('year');
  if (y >= FIRST_YEAR && y <= THIS_YEAR) timeline.setYear(y);
  return p.has('layers') ? p.get('layers').split(',').filter(id => layerById(id)) : null;
}
map.on('moveend', saveHash);

/* ── Find a place: searches every layer's names ── */
function searchIndex() {
  const items = [];
  const add = (layer, name, lat, lng, extra) => { if (name && Number.isFinite(lat) && Number.isFinite(lng)) items.push({ layer, name, lat, lng, extra: extra || '' }); };
  (window.LIGHTHOUSES || []).forEach(h => { add('lighthouses', h.name, h.lat, h.lng, h.big ? 'Lighthouse' : 'Harbour light'); if (h.name) items[items.length - 1].open = () => h.marker?.openPopup(); });
  timeline.stations.forEach(s => { add('railway', s.name, s.lat, s.lng, (s.open ? 'Station' : 'Closed station') + (s.county ? ' · ' + s.county : '')); if (items.length) items[items.length - 1].station = s; });
  (window.LUAS || []).forEach(s => add('luas', s.name, s.lat, s.lng, `Luas ${s.line === 'red' ? 'Red' : s.line === 'green' ? 'Green' : ''} Line stop`));
  (window.DC_SITES || []).forEach(s => add('datacentres', s.name, s.lat, s.lng, 'Data centre · ' + s.county));
  (window.DARKSKY || []).forEach(s => add('darksky', s.name, s.lat, s.lng, 'Dark-sky site'));
  (window.ROADS || []).forEach(r => { const l = r.lines[0], m = l && l[Math.floor(l.length / 2)]; if (m) add('roads', r.ref, m[0], m[1], r.kind === 'motorway' ? 'Motorway' : 'National road'); });
  if (layerById('trams')) (window.TRAMS || []).forEach(t => { const m = t.line[Math.floor(t.line.length / 2)]; if (t.name && m) add('trams', t.name, m[0], m[1], 'Old tram route'); });
  if (layerById('power')) timeline.plants.forEach(p => { if (p.name) { add('power', p.name, p.lat, p.lng, POWER_IS[p.kind] + (p.closed ? ', closed' : '')); items[items.length - 1].plant = p; } });
  (window.SWIMS || []).forEach(s => { add('swims', s[0], s[2], s[3], 'Place to swim · ' + s[1]); items[items.length - 1].open = () => openSwim(s); });
  if (window.WATER) {
    WATER.lakes.forEach(l => { const [a, b] = middle(l[4][0]); add('rivers', l[1], a, b, 'Lake'); items[items.length - 1].open = () => openLake(l, [a, b]); });
    const longest = new Map();                       // one entry for each river, at its longest stretch
    WATER.rivers.forEach(r => { const line = [...r[3], ...r[4]].sort((a, b) => b.length - a.length)[0]; if (r[1] && !(r[2] & 1) && !(longest.get(r[1])?.line.length >= line.length)) longest.set(r[1], { r, line }); });
    longest.forEach(({ r, line }) => { const pts = unstep(line), [a, b] = pts[pts.length >> 1]; add('rivers', riverName(r), a, b, 'River'); items[items.length - 1].open = () => openRiver(r, [a, b]); });
  }
  timeline.wrecks.forEach(w => { if (w.name) { add('wrecks', w.name, w.lat, w.lng, 'Shipwreck' + (w.year ? ', ' + w.year : '')); items[items.length - 1].wreck = w; } });
  return items;
}
// "Shannon" finds the River Shannon first, then names that begin with it
const rank = (name, q) => { const whole = norm(name), bare = norm(name.replace(/^(river|lough|lake) | \(.*\)$/gi, '')); return whole === q || bare === q ? 0 : whole.startsWith(q) || bare.startsWith(q) ? 1 : 2; };
const middle = steps => { const c = L.latLngBounds(unstep(steps)).getCenter(); return [c.lat, c.lng]; };
const norm = t => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
async function goTo(item) {
  const def = layerById(item.layer);
  if (!def.box.checked) { def.box.checked = true; await toggle(def); markTheme(); }
  else if (def.loading) await def.loading;
  const target = L.latLng(item.lat, item.lng);
  if (small()) setPanel(false);
  if (item.station || item.wreck) {
    timeline.pause();
    const y = timeline.year(), s = item.station, w = item.wreck;                      // make sure the thing exists in the year shown
    if (s ? !timeline.stationState(s, y) : w.year ? y < w.year : y < THIS_YEAR) timeline.setYear((s ? s.opened : w.year) || THIS_YEAR);
    map.flyTo(target, s ? 12 : 9, { duration: 0.8 });
    map.once('moveend', () => s ? openStation(s) : openWreck(w));
    return;
  }
  if (item.plant) {
    const p = item.plant; timeline.pause(); if (!timeline.running(p, timeline.year())) timeline.setYear(p.closed ? p.opened : THIS_YEAR);
    map.flyTo(target, 10, { duration: .8 }); map.once('moveend', () => openPlant(p)); return;
  }
  if (item.open) { timeline.setYear(THIS_YEAR); map.flyTo(target, item.layer === 'swims' ? 12 : 10, { duration: .8 }); map.once('moveend', item.open); return; }
  let best = null, bd = Infinity;
  const visit = m => { const ll = m.getLatLng ? m.getLatLng() : null; if (!ll) return; const d = ll.distanceTo(target); if (d < bd) { bd = d; best = m; } };
  if (def.group.getLayers) def.group.getLayers().forEach(visit); else def.group.eachLayer(visit);
  const zoom = item.layer === 'roads' ? 10 : 13;
  if (best && bd < 300 && def.group.zoomToShowLayer) { def.group.zoomToShowLayer(best, () => best.openPopup()); return; }
  map.flyTo(target, zoom, { duration: 0.8 });
  map.once('moveend', () => {
    if (best && bd < 300 && best.openPopup) best.openPopup();
    else if (item.layer === 'roads' || item.layer === 'trams') {
      def.group.eachLayer(l => { if (l.getPopup && l.getLatLngs) { const pts = l.getLatLngs().flat(2); if (pts.some(p => p.distanceTo(target) < 50)) l.openPopup(target); } });
    }
  });
}
function buildSearch() {
  const box = $('find'), list = $('findResults'); if (!box) return;
  let results = [], active = -1;
  const close = () => { list.hidden = true; active = -1; box.setAttribute('aria-expanded', 'false'); };
  const render = () => {
    list.innerHTML = results.map((r, i) => `<li role="option" id="fr${i}" class="${i === active ? 'on' : ''}" data-i="${i}"><b>${esc(r.name)}</b><span>${esc(r.extra)}</span></li>`).join('')
      || '<li class="none">No matches. Try a town, station, river, beach, lighthouse, wind farm, road (M50) or wreck name.</li>';
    list.hidden = false; box.setAttribute('aria-expanded', 'true');
    box.setAttribute('aria-activedescendant', active >= 0 ? 'fr' + active : '');
  };
  box.addEventListener('focus', () => loadWaterData().catch(() => {}));     // so rivers and lakes can be found too
  box.addEventListener('input', () => {
    const q = norm(box.value.trim());
    if (q.length < 2) { close(); return; }
    const idx = searchIndex();
    results = idx.filter(i => norm(i.name).includes(q))
      .sort((a, b) => rank(a.name, q) - rank(b.name, q) || a.name.length - b.name.length)
      .slice(0, 8);
    active = results.length ? 0 : -1; render();
  });
  box.addEventListener('keydown', e => {
    if (list.hidden) return;
    if (e.key === 'ArrowDown') { active = Math.min(results.length - 1, active + 1); render(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { active = Math.max(0, active - 1); render(); e.preventDefault(); }
    else if (e.key === 'Enter' && results[active]) { goTo(results[active]); box.value = results[active].name; close(); }
    else if (e.key === 'Escape') close();
  });
  list.addEventListener('mousedown', e => { const li = e.target.closest('li[data-i]'); if (!li) return; e.preventDefault(); const r = results[+li.dataset.i]; goTo(r); box.value = r.name; close(); });
  box.addEventListener('blur', () => setTimeout(close, 150));
}

/* ── In this view: live counts of what's on screen ── */
const COUNT_WORDS = { swims: ['place to swim', 'places to swim'], lighthouses: ['lighthouse', 'lighthouses'], luas: ['Luas stop', 'Luas stops'],
  roads: ['road', 'roads'], trams: ['tram line piece', 'tram line pieces'], darksky: ['dark-sky site', 'dark-sky sites'],
  aircraft: ['aircraft', 'aircraft'], datacentres: ['data centre', 'data centres'] };
function updateInView() {
  const el = $('inview'); if (!el) return;
  const b = map.getBounds(), parts = [];
  for (const def of layers) {
    if (!def.box?.checked || !def.loaded) continue;
    if (def.id === 'power') { const y = timeline.year(); parts.push(`${timeline.plants.filter(p => b.contains([p.lat, p.lng]) && timeline.running(p, y)).length} power sites`); continue; }
    if (def.id === 'railway' || def.id === 'wrecks') {
      const y = timeline.year(), here = list => list.filter(p => b.contains([p.lat, p.lng]));
      parts.push(def.id === 'railway' ? `${here(timeline.stations).filter(s => timeline.stationState(s, y) === 'open').length} open stations in ${y}`
        : `${here(timeline.wrecks).filter(w => w.year ? w.year <= y : y >= THIS_YEAR).length.toLocaleString()} wrecks`);
      continue;
    }
    if (def.id === 'rivers' || def.id === 'swims') { if (timeline.year() < THIS_YEAR) continue; if (def.inView) { parts.push(def.inView(b)); continue; } }
    let n = 0;
    const visit = m => { const ll = m.getLatLng ? m.getLatLng() : (m.getBounds ? m.getBounds() : null); if (ll && (ll.lat != null ? b.contains(ll) : b.intersects(ll))) n++; };
    if (def.group.getLayers) def.group.getLayers().forEach(visit); else def.group.eachLayer(visit);
    const [one, many] = COUNT_WORDS[def.id] || ['item', 'items'];
    parts.push(`${n.toLocaleString()} ${n === 1 ? one : many}`);
  }
  el.hidden = !parts.length;
  el.innerHTML = parts.length ? `<b>In this view</b>${parts.map(p => `<span>${esc(p)}</span>`).join('')}` : '';
}
map.on('moveend zoomend', updateInView);
setInterval(() => { if (panelOpen()) updateInView(); }, 3000);   // aircraft move; the year changes


/* ── Layers panel ── */
const panelOpen = () => $('panel').classList.contains('open');
function setPanel(open) {
  $('panel').classList.toggle('open', open);
  $('panel').inert = !open;
  $('toggle').setAttribute('aria-expanded', open);
  if (open) { updateInView(); $('panelClose').focus({ preventScroll: true }); }
}
$('toggle').addEventListener('click', () => setPanel(!panelOpen()));
$('panelClose').addEventListener('click', () => { setPanel(false); $('toggle').focus(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && panelOpen() && e.target.id !== 'find') { setPanel(false); $('toggle').focus(); } });
setPanel(false);

/* ── The time machine, and pressing what it draws ── */
const timeline = createTimeline(map, {
  onYear() { drawTrams(); drawLuas(); drawCentres(); drawWater(); },
  onPause() { saveHash(); }
});
document.getElementById('first')?.remove(); document.body.classList.remove('waiting');          // the real map has drawn: put away the first picture (first.js)
const reach = matchMedia('(pointer: coarse)').matches ? 20 : 10;
map.on('click', e => {
  if (document.body.classList.contains('town')) return;
  const h = timeline.hit(e.containerPoint, reach);
  if (!h) return;
  timeline.pause();
  if (h.plants) openPlant(h.plants[0]); else if (h.stations) openStation(h.stations[0]); else if (h.wrecks) openWrecks(h.wrecks); else openLine(h.line, e.latlng);
});
if (matchMedia('(hover: hover)').matches) {
  const tip = L.tooltip({ direction: 'top', offset: [0, -8] });
  let busy = false;
  map.on('mousemove', e => {
    if (busy || timeline.playing || document.body.classList.contains('town')) return;
    busy = true;
    requestAnimationFrame(() => {
      busy = false;
      const h = timeline.hit(e.containerPoint, 8), p = h?.plants?.[0] || h?.stations?.[0] || h?.wrecks?.[0];
      $('map').style.cursor = h ? 'pointer' : '';
      if (p) tip.setLatLng([p.lat, p.lng]).setContent(esc(h.plants ? plantName(p) + (p.mw ? ', ' + Math.round(p.mw) + ' MW' : '') : h.wrecks ? wreckName(p) + (p.year ? ', ' + p.year : '') : p.name)).openOn(map); else tip.remove();
    });
  });
  map.on('mouseout', () => tip.remove());
}

buildPanel();
buildThemes();
buildSearch();

/* ── Story: Getting around Dublin, past to present ── */
const STORY = [
  { year: 1834, title: "Ireland's first railway", layers: ['railway'], view: [53.305, -6.185, 11],
    text: "In December 1834 the Dublin and Kingstown Railway opened between Westland Row and Kingstown (Dún Laoghaire), the first passenger railway in Ireland. White dots are the stations open in the year shown." },
  { year: 1872, title: "Horse trams", layers: ['railway'], view: [53.335, -6.265, 12],
    text: "Horse-drawn trams began running in 1872, first between College Green and Rathgar. Within a few years tram lines fanned out from the city centre to the growing suburbs." },
  { year: 1901, title: "Electric trams", layers: ['railway', 'trams'], view: [53.33, -6.22, 11],
    text: "By 1901 the network was electric (dashed green lines). Trams ran from Nelson's Pillar on Sackville (O'Connell) Street out to places like Dalkey, Howth, Rathfarnham and Terenure, and railways served the outer suburbs." },
  { year: 1945, title: "The trams disappear", layers: ['railway', 'trams'], view: [53.33, -6.25, 11],
    text: "Through the late 1930s and 1940s buses replaced the trams route by route; this is what was left in 1945. The last city tram ran in 1949, and the Hill of Howth tram held on until 1959. Pale rings are railway stations that closed too." },
  { year: 1984, title: "DART", layers: ['railway'], view: [53.33, -6.13, 10],
    text: "In 1984 the electrified DART began running along Dublin Bay, linking Howth and Bray through the city centre on the line that started it all in 1834." },
  { year: 2004, title: "Trams return: the Luas", layers: ['railway', 'luas'], view: [53.32, -6.29, 11],
    text: "Trams came back in 2004 when the Luas opened: the Green Line from Sandyford to St Stephen's Green and the Red Line from Tallaght to Connolly. Today's full network of stops is shown." },
  { year: 2017, title: "Luas Cross City", layers: ['railway', 'luas'], view: [53.35, -6.265, 13],
    text: "In 2017 the Green Line was extended through the city centre to Broombridge, so the two Luas lines finally connect, close to where Nelson's Pillar once stood at the heart of the old tram network." },
  { year: THIS_YEAR, title: "Dublin on the move today", layers: ['railway', 'luas', 'roads', 'aircraft'], view: [53.37, -6.3, 10],
    text: "Today rail, DART and Luas carry commuters, the M50 rings the city, and Dublin Airport is one of Europe's busiest. Planes on the map are live. Explore on your own, or press Back to replay the story." }
];
let storyAt = -1;
async function showChapter(i) {
  storyAt = Math.max(0, Math.min(STORY.length - 1, i));
  const ch = STORY[storyAt];
  timeline.setYear(ch.year);
  document.body.classList.add('telling');
  for (const def of layers) {
    const want = ch.layers.includes(def.id);
    if (def.box.checked !== want) { def.box.checked = want; toggle(def); }
  }
  drawTrams();
  markTheme();
  // Aim above the card and the timeline, which cover the bottom of the screen
  const below = small() ? innerHeight * .27 : 70;
  map.flyTo(map.unproject(map.project([ch.view[0], ch.view[1]], ch.view[2]).add([0, below]), ch.view[2]), ch.view[2], { duration: 1.2 });
  $('storyYear').textContent = ch.year === THIS_YEAR ? 'Today' : ch.year;
  $('storyTitle').textContent = ch.title;
  $('storyText').textContent = ch.text;
  $('storyStep').textContent = `${storyAt + 1} of ${STORY.length}`;
  $('storyBack').disabled = storyAt === 0;
  $('storyNext').textContent = storyAt === STORY.length - 1 ? 'Finish' : 'Next →';
  $('story').hidden = false;
  saveHash();
}
function closeStory() { $('story').hidden = true; storyAt = -1; document.body.classList.remove('telling'); }
$('storyStart')?.addEventListener('click', () => { setPanel(false); showChapter(0); });
$('storyBack')?.addEventListener('click', () => showChapter(storyAt - 1));
$('storyNext')?.addEventListener('click', () => storyAt === STORY.length - 1 ? closeStory() : showChapter(storyAt + 1));
$('storyClose')?.addEventListener('click', closeStory);
document.addEventListener('keydown', e => {
  if ($('story')?.hidden || document.body.classList.contains('town') || ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
  if (e.key === 'ArrowRight') showChapter(storyAt + 1);
  else if (e.key === 'ArrowLeft') showChapter(storyAt - 1);
  else if (e.key === 'Escape') closeStory();
});

// A shared link opens as it was saved. Otherwise the railways and the wrecks play from the beginning.
const shared = readHash();
// A link to the whole Water theme opens on a phone as the phone's own version of it
const whole = shared && small() && THEMES.find(t => t.phone && [...shared].sort().join() === [...t.layers].sort().join());
for (const id of (whole ? whole.phone : shared) || ['railway', 'wrecks']) { const d = layerById(id); d.box.checked = true; toggle(d); }
hashReady = true;
markTheme();
if (small() && shared && (whole || !/view=/.test(location.hash))) { goHome(false); document.fonts?.ready.then(() => goHome(false)); }   // again once the words have their real height
if (!shared) {
  if (timeline.calm) timeline.setYear(1917);
  else { timeline.setYear(FIRST_YEAR); setTimeout(() => { if (!timeline.playing && timeline.year() === FIRST_YEAR && !document.body.classList.contains('town')) timeline.play(); }, 1100); }
}
// Close up, station names run under the timeline's words, so put some sea behind them
const closeUp = () => document.body.classList.toggle('close', map.getZoom() >= 8.5);
map.on('zoomend', closeUp); closeUp();
let wide = innerWidth;
addEventListener('resize', () => { if (Math.abs(innerWidth - wide) > 60) { wide = innerWidth; if (!document.body.classList.contains('town')) goHome(false); } });
