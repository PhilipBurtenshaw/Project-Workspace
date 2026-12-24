'use strict';
/* Ireland Atlas: one Leaflet map, toggleable layers. */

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
const ATLAS_BOUNDS = L.latLngBounds([48.5, -16], [57.8, -2]);
const HOME = { center: [53.4, -8.0], zoom: 7 };
const map = L.map('map', { preferCanvas: true, zoomControl: false, minZoom: 6, maxBounds: ATLAS_BOUNDS, maxBoundsViscosity: 0.85 })
  .setView(HOME.center, HOME.zoom);
L.control.zoom({ position: 'topright' }).addTo(map);
// "Back to Ireland" button under the zoom controls
const HomeControl = L.Control.extend({
  options: { position: 'topright' },
  onAdd() {
    const b = L.DomUtil.create('button', 'home-btn leaflet-bar');
    b.type = 'button'; b.title = 'Back to all of Ireland'; b.setAttribute('aria-label', 'Back to all of Ireland');
    b.textContent = '⌂';
    L.DomEvent.disableClickPropagation(b);
    L.DomEvent.on(b, 'click', () => map.setView(HOME.center, HOME.zoom));
    return b;
  }
});
new HomeControl().addTo(map);
// OpenStreetMap tiles (no API key needed), darkened in atlas.css
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap contributors', maxZoom: 19, className: 'dark-tiles' }).addTo(map);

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

/* Lighthouses */
addLayer({
  id: 'lighthouses', label: 'Lighthouses', color: '#ffd166',
  async load() {
    for (const h of LIGHTHOUSES) {
      L.marker([h.lat, h.lng], { icon: pinIcon('#ffd166'), title: h.name }).addTo(this.group)
        .bindPopup(`<b>${esc(h.name)}</b><br>Light: ${h.flashes} flash${h.flashes > 1 ? 'es' : ''} every ${h.period}s` +
          `<br>${h.stay ? 'Overnight stays available' : 'No overnight stays'}` +
          (h.verified ? '' : '<br><small>Characteristics not independently verified</small>') +
          moreLinks(/lighthouse/i.test(h.name) ? h.name : h.name + ' Lighthouse', h.name + ' lighthouse Ireland'));
    }
    return LIGHTHOUSES.length;
  }
});

/* Shipwrecks (INFOMAR / GSI, paged ArcGIS query) */
const WRECK_SERVICE = 'https://gsi.geodata.gov.ie/server/rest/services/Marine/IE_GSI_MI_Shipwrecks_IE_Waters_WGS84_LAT/FeatureServer/0';
const attr = (a, ...names) => {
  for (const n of names) {
    const k = Object.keys(a).find(x => x.toLowerCase().replace(/[^a-z0-9]/g, '') === n.toLowerCase().replace(/[^a-z0-9]/g, ''));
    if (k && a[k] != null && String(a[k]).trim() !== '') return a[k];
  }
  return null;
};
const yearOf = v => {
  if (v == null || v === '') return null;
  if (typeof v === 'number' && Math.abs(v) > 1e10) { const y = new Date(v).getUTCFullYear(); return y >= 1000 && y <= new Date().getFullYear() ? y : null; }
  const m = String(v).match(/(?:^|\D)(1[0-9]{3}|20[0-2][0-9])(?:\D|$)/);
  return m ? +m[1] : null;
};
// Every field the survey records for a wreck, tidied for reading
const WRECK_SKIP = /^(objectid|fid|shape|globalid|x|y|lat|lon|latitude|longitude)$/i;
function wreckDetails(a, lat, lng) {
  const rows = Object.entries(a).filter(([k, v]) => !WRECK_SKIP.test(k) && v != null && String(v).trim() !== '').map(([k, v]) => {
    if (typeof v === 'number' && Math.abs(v) > 1e10 && /date|time/i.test(k)) v = new Date(v).toISOString().slice(0, 10);
    const label = k.replace(/_/g, ' ').toLowerCase().replace(/^\w/, c => c.toUpperCase());
    return `<tr><th>${esc(label)}</th><td>${esc(v)}</td></tr>`;
  });
  rows.push(`<tr><th>Position</th><td>${lat.toFixed(4)}, ${lng.toFixed(4)}</td></tr>`);
  return `<details class="pdetails"><summary>All survey details</summary><table>${rows.join('')}</table></details>`;
}
// Wikipedia link only when a real article about this ship exists (checked when the popup opens, then cached)
const wikiCache = new Map();
const tidyName = s => String(s).toLowerCase().replace(/\b(ss|rms|hms|hmhs|mv|ps|sv|ms|uss|lé|le|fv|mfv|the)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
async function findWreckArticle(name, year) {
  const key = name + '|' + (year ?? '');
  if (wikiCache.has(key)) return wikiCache.get(key);
  let hit = null;
  try {
    const q = new URLSearchParams({ action: 'query', list: 'search', srsearch: `"${name}" ship`, srlimit: '6', format: 'json', origin: '*' });
    const res = await fetch('https://en.wikipedia.org/w/api.php?' + q, { signal: AbortSignal.timeout(8000) });
    const json = await res.json();
    const want = tidyName(name);
    for (const r of json?.query?.search || []) {
      const title = tidyName(r.title.replace(/\s*\(.*\)$/, ''));          // "SS Leinster (1896)" -> "leinster"
      const text = (r.title + ' ' + r.snippet).toLowerCase();
      const isShip = /\b(ship|steamer|steamship|schooner|brig|barque|trawler|vessel|liner|submarine|u-boat|wreck|sank|sunk|torpedoed|ran aground)\b/.test(text);
      const yearOk = !year || !/\(\d{4}\)/.test(r.title) || Math.abs(+r.title.match(/\((\d{4})\)/)[1] - year) < 80;
      if (want && title === want && isShip && yearOk) { hit = 'https://en.wikipedia.org/wiki/' + encodeURIComponent(r.title.replace(/ /g, '_')); break; }
    }
  } catch { hit = null; }
  wikiCache.set(key, hit);
  return hit;
}
const WRECK_RENDERER = L.canvas({ tolerance: 8 });   // easier to tap small wreck dots
addLayer({
  id: 'wrecks', label: 'Shipwrecks', color: '#ffe4c5',
  // Clustered: thousands of wrecks stay fast on phones; clusters split from zoom 11
  makeGroup: () => window.L.markerClusterGroup
    ? L.markerClusterGroup({
        // Fewer clicks: clusters break up from zoom 9, and a small cluster fans out on the first click
        chunkedLoading: true, disableClusteringAtZoom: 9, showCoverageOnHover: false, maxClusterRadius: 40,
        zoomToBoundsOnClick: false,
        iconCreateFunction: c => {
          const n = c.getChildCount(), s = n < 50 ? 30 : n < 500 ? 38 : 46;
          return L.divIcon({ className: '', iconSize: [s, s], html: `<div class="wcluster" style="width:${s}px;height:${s}px">${n}</div>` });
        }
      })
    : L.layerGroup(),
  async load() {
    const feats = [];
    for (let offset = 0; ; ) {
      const params = new URLSearchParams({ where: '1=1', outFields: '*', returnGeometry: 'true', outSR: '4326', f: 'json', resultOffset: offset, resultRecordCount: 2000, orderByFields: 'OBJECTID' });
      const res = await fetch(`${WRECK_SERVICE}/query?${params}`, { signal: AbortSignal.timeout(25000) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json();
      if (json.error) throw new Error(json.error.message);
      if (!Array.isArray(json.features)) throw new Error('no features');
      feats.push(...json.features);
      offset += json.features.length;
      if (!json.exceededTransferLimit || !json.features.length) break;
    }
    const markers = [];
    for (const f of feats) {
      const a = f.attributes || {}, g = f.geometry || {};
      const lat = Number(g.y ?? attr(a, 'LATITUDE', 'LAT_DD_WGS', 'Y', 'LAT'));
      const lng = Number(g.x ?? attr(a, 'LONGITUDE', 'LONG_DD_WG', 'X', 'LON'));
      if (!validCoord(lat, lng)) continue;
      const name = attr(a, 'VESSELNAME', 'VESSEL_NAM', 'NAME', 'WRECKNAME') || 'Unnamed / unidentified wreck';
      const type = attr(a, 'VESSELTYPE', 'VESSEL_TYP', 'TYPE') || 'Unknown';
      const year = yearOf(attr(a, 'DATELOSS', 'DATE_LOSS', 'DATEOFLOSS', 'YEAR_LOSS', 'YEAR'));
      const depth = attr(a, 'WATERDEPTH', 'WATER_DEPT', 'DEPTH');
      const named = !/unnamed|unidentified|unknown/i.test(name);
      const wm = L.circleMarker([lat, lng], { renderer: WRECK_RENDERER, radius: 4.5, color: '#fff6e6', weight: 1, fillColor: '#ffe4c5', fillOpacity: .9 });
      wm.wreck = true;
      if (named) { wm.wreckName = name; wm.bindTooltip(esc(name), { direction: 'top', offset: [0, -4] }); }
      const webQ = `"${name}" shipwreck Ireland ${year ?? ''}`.trim();
      const webLink = `<a href="https://duckduckgo.com/?q=${encodeURIComponent(webQ)}" target="_blank" rel="noopener">Web search ↗</a>`;
      markers.push(wm
        .bindPopup(() => `<b>${esc(name)}</b><br>${esc(type)}<br>Year lost: ${year ?? 'unknown'}` +
          (depth ? `<br>Depth: ${esc(depth)}` : '') + wreckDetails(a, lat, lng) +
          (named ? `<div class="plinks"><span class="wiki-slot"></span>${webLink}</div>` : ''), { maxWidth: 300 })
        .on('popupopen', async e => {
          if (!named) return;
          const url = await findWreckArticle(name, year);
          const slot = e.popup.getElement()?.querySelector('.wiki-slot');
          if (url && slot) slot.outerHTML = `<a href="${esc(url)}" target="_blank" rel="noopener">Wikipedia ↗</a>`;
        }));
    }
    if (!markers.length) throw new Error('no valid coordinates');
    if (this.group.addLayers) this.group.addLayers(markers); else markers.forEach(m => this.group.addLayer(m));
    // Cluster click: up to 12 wrecks fan out in place (one more click opens a popup); bigger ones zoom straight in
    if (!this._clusterClick && this.group.on) {
      this._clusterClick = true;
      this.group.on('clusterclick', e => {
        const c = e.layer;
        if (c.getChildCount() <= 12) c.spiderfy();
        else map.flyToBounds(c.getBounds().pad(0.2), { maxZoom: 10, duration: 0.6 });
      });
      // Once zooming leaves a single wreck dot in view (and no clusters), open its details straight away
      const group = this.group;
      map.on('zoomend', () => setTimeout(() => {
        if (!map.hasLayer(group)) return;
        const view = map.getBounds();
        let dot = null, count = 0;
        map.eachLayer(l => {
          if (count > 1 || !l.getLatLng || !view.contains(l.getLatLng())) return;
          if (l.wreck || (L.MarkerCluster && l instanceof L.MarkerCluster && l._group === group)) { count++; dot = l.wreck ? l : null; }
        });
        if (count === 1 && dot && !dot.isPopupOpen()) dot.openPopup();
      }, 350));   // after the cluster animation settles
    }
    return markers.length;
  }
});

/* Railway stations: closed = Wikipedia (CC BY-SA), open = OpenStreetMap (ODbL); see build_railway_data.py */
const RAIL_NOW = new Date().getFullYear();   // the slider always ends at this year
$('year').max = $('year').value = RAIL_NOW;
$('yearLabel').textContent = RAIL_NOW;
// Open = solid green dot; closed = small hollow amber ring (differs in shape as well as colour)
const RAIL_STYLE = {
  open: { radius: 5, color: '#0b1020', weight: 1.5, fillColor: '#57ffc2', fillOpacity: 1 },
  closed: { radius: 3.5, color: '#ffb05c', weight: 1.5, fillColor: '#ffb05c', fillOpacity: 0.12 }
};
const rail = {
  markers: RAILWAY.map(s => ({ s, m: L.circleMarker([s.lat, s.lng], RAIL_STYLE.open) })),
  timer: null
};
function drawRail() {
  const y = +$('year').value, group = layerById('railway').group;
  const showOpen = $('railOpen').checked, showClosed = $('railClosed').checked;
  $('yearLabel').textContent = y;
  let open = 0, closed = 0, undated = 0;
  for (const { s, m } of rail.markers) {
    // Stations with no sourced opening year (mostly open stations from OpenStreetMap) only appear in the present day
    if (s.opened == null ? y < RAIL_NOW : y < s.opened) { group.removeLayer(m); continue; }
    const state = s.closed != null && y >= s.closed ? 'closed' : 'open';
    if (state === 'open') { open++; if (s.opened == null) undated++; } else closed++;
    if (state === 'open' ? !showOpen : !showClosed) { group.removeLayer(m); continue; }
    m.setStyle(RAIL_STYLE[state]).setRadius(RAIL_STYLE[state].radius);
    group.addLayer(m);
    if (state === 'open') m.bringToFront();
  }
  $('railOpenCount').textContent = open;
  $('railClosedCount').textContent = closed;
  $('railCount').textContent = undated && y >= RAIL_NOW ? `${undated} open stations have no recorded opening year, so they appear only at ${RAIL_NOW}.` : '';
}
for (const id of ['railOpen', 'railClosed']) $(id).addEventListener('change', drawRail);
rail.markers.forEach(({ s, m }) => m.bindPopup(() =>
  `<b>${esc(s.name)}</b><br>${esc([s.county, s.company].filter(Boolean).join(' · '))}` +
  `<br>Opened: ${s.opened ?? 'year not sourced'}${s.opened_source === 'wikidata' ? ' <small>(Wikidata)</small>' : s.opened_source === 'checked' ? ' <small>(hand-checked)</small>' : ''}<br>Closed: ${s.closed ?? (s.source === 'osm' ? 'open' : 'year not sourced')}` +
  `<br><small>Source: ${s.source === 'osm' ? 'OpenStreetMap contributors' : s.source === 'sample' ? 'ILLUSTRATIVE SAMPLE, not verified (run build_railway_data.py)' : 'Wikipedia (CC BY-SA)'}</small>` +
  moreLinks(`${s.name} railway station`, `${s.name} railway station Ireland history`)));
addLayer({
  id: 'railway', label: 'Railway stations (open and closed)', color: '#57ffc2',
  swatch: '<span class="swatches"><span class="sw sw-open"></span><span class="sw sw-closed"></span></span>',
  async load() { drawRail(); return RAILWAY.length; },
  onShow() { $('railControls').hidden = false; drawRail(); },
  onHide() { $('railControls').hidden = true; stopRail(); }
});
const stopRail = () => { clearInterval(rail.timer); rail.timer = null; $('play').textContent = '▶ Play'; };
$('year').addEventListener('input', () => { drawRail(); drawTrams(); saveHash(); });
$('play').addEventListener('click', () => {
  if (rail.timer) return stopRail();
  if (+$('year').value >= RAIL_NOW) $('year').value = 1834;
  $('play').textContent = '❚❚ Pause';
  rail.timer = setInterval(() => {
    const y = +$('year').value + 1;
    if (y > RAIL_NOW) { stopRail(); saveHash(); return; }
    $('year').value = y; drawRail(); drawTrams();
  }, 180);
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
      L.circleMarker([s.lat, s.lng], { radius: 5, color, fillColor: color, fillOpacity: .8, weight: 1 })
        .bindPopup(`<b>${esc(s.name)}</b><br>${s.line === 'unknown' ? 'Luas' : (s.line === 'red' ? 'Red' : 'Green') + ' Line'} stop` +
          moreLinks(`${s.name} Luas stop`)).addTo(this.group);
      n++;
    }
    if (!n) throw new Error('no stop points');
    if (partial) setTimeout(() => setState(this, 'South Dublin stops only (OpenStreetMap busy)'), 0);
    return n;
  }
});

/* Roads: motorways and national primary roads (data/roads.js, built by build_roads_data.py) */
const ROAD_STYLE = {
  motorway: { color: '#5aa9ff', weight: 3.5, opacity: .95 },
  trunk: { color: '#9fd3c7', weight: 1.8, opacity: .8 }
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
  id: 'roads', label: 'Roads (motorways and national)', color: '#5aa9ff',
  swatch: '<span class="swatches"><span class="ln" style="background:#5aa9ff;height:4px"></span><span class="ln" style="background:#9fd3c7;height:2px"></span></span>',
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
  const y = +$('year').value;
  for (const { t, l } of tramLines) {
    const on = (!t.closed || y < t.closed) && (!t.opened || y >= t.opened);
    if (on) def.group.addLayer(l); else def.group.removeLayer(l);
  }
}
const TRAMS_KM = (window.TRAMS || []).reduce((km, t) => km + t.line.slice(1).reduce((s, p, i) =>
  s + Math.hypot((p[0] - t.line[i][0]) * 110.54, (p[1] - t.line[i][1]) * 66.5), 0), 0);
if (TRAMS_KM >= 40) addLayer({
  id: 'trams', label: 'Old Dublin trams (1872-1949)', color: '#e0b25c',
  swatch: '<span class="swatches"><span class="ln" style="background:repeating-linear-gradient(90deg,#e0b25c 0 5px,transparent 5px 8px);height:3px;width:22px"></span></span>',
  async load() {
    if (!Array.isArray(window.TRAMS) || !window.TRAMS.length) throw new Error('tram data not built yet (run build_trams_data.py)');
    tramLines.length = 0;
    for (const t of window.TRAMS) {
      const when = t.opened || t.closed ? `<br>${t.opened ? 'Opened ' + t.opened : ''}${t.opened && t.closed ? ' · ' : ''}${t.closed ? 'Closed ' + t.closed : ''}` : '';
      const line = L.polyline(t.line, { color: '#e0b25c', weight: 2.5, opacity: .9, dashArray: '6 4' })
        .bindPopup(`<b>${esc(t.name || 'Dublin tramway')}</b>${t.operator ? '<br>' + esc(t.operator) : ''}${when}` +
          `<br><small>Dublin's trams ran from 1872 until 1949; the Hill of Howth tram lasted until 1959.</small>` +
          moreLinks(t.name ? `${t.name} tram Dublin` : 'Dublin tramways', `${t.name || ''} Dublin tram history`.trim()));
      tramLines.push({ t, l: line });
    }
    drawTrams();
    return window.TRAMS.length;
  }
});
else console.info(`Old Dublin trams layer hidden: only ${TRAMS_KM.toFixed(0)} km mapped so far (run build_trams_data.py as more is mapped).`);

/* Dark-sky / telescope sites */
addLayer({
  id: 'darksky', label: 'Telescope & dark-sky sites', color: '#b48cff',
  async load() {
    for (const s of DARKSKY) {
      L.marker([s.lat, s.lng], { icon: pinIcon('#b48cff'), title: s.name }).addTo(this.group)
        .bindPopup(`<b>${esc(s.name)}</b><br>${esc(s.note)}<br><small>Approximate pin. Check safe access before visiting.</small>` + moreLinks(s.name, `${s.name} stargazing dark sky`));
    }
    return DARKSKY.length;
  }
});

/* Aircraft: live ADS-B positions from free public feeds (no key needed), refreshed every 15 s */
// Paste your Cloudflare Worker address here (see cloudflare-worker/aircraft-relay.js), e.g.
// 'https://ireland-atlas-aircraft.yourname.workers.dev'. The direct feeds below are kept as fallbacks.
const AIRCRAFT_RELAY = 'https://ireland-atlas-aircraft.philip-burtenshaw.workers.dev';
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
addLayer({
  id: 'datacentres', label: 'Data centres', color: '#4dd0e1',
  async load() {
    if (!window.DC_SITES) throw new Error('sites.js not found');
    for (const s of DC_SITES) {
      const color = DC_COLORS[s.status] || '#9aa3ad';
      L.marker([s.lat, s.lng], { icon: pinIcon(color), title: s.name }).addTo(this.group)
        .bindPopup(`<b>${esc(s.name)}</b><br>${esc(s.county)} · ${esc(s.status)}<br>${esc(s.note)}` +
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
  { id: 'sea', label: 'Sea', layers: ['lighthouses', 'wrecks'] },
  { id: 'move', label: 'Getting around', layers: ['railway', 'luas', 'roads'] },
  { id: 'history', label: 'History', layers: ['railway', 'trams', 'wrecks'] },
  { id: 'sky', label: 'Sky', layers: ['darksky', 'aircraft'] },
  { id: 'power', label: 'Power', layers: ['datacentres'] }
];
function applyTheme(t) {
  for (const def of layers) {
    const want = t.layers.includes(def.id);   // layers that aren't available are simply skipped
    if (def.box.checked !== want) { def.box.checked = want; toggle(def); }
  }
  map.setView([53.45, -7.9], 7);
  markTheme();
  saveHash();
}
function markTheme() {
  const on = layers.filter(l => l.box.checked).map(l => l.id).sort().join(',');
  document.querySelectorAll('#themes button').forEach(b => {
    const t = THEMES.find(x => x.id === b.dataset.id);
    b.setAttribute('aria-pressed', t.layers.filter(id => layerById(id)).sort().join(',') === on);
  });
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

const ABOUT = {"lighthouses": "Irish lighthouses with their flash pattern and whether you can stay overnight. Click a pin for details.", "wrecks": "Surveyed wrecks on the Irish seabed (INFOMAR / Geological Survey Ireland). Numbers are clusters: click one to open it up. Hover a dot for its name; named wrecks link to Wikipedia when an article exists.", "railway": "Every station since 1834: green dots are open, orange rings closed. Drag the year slider or press Play to watch the network grow and shrink.", "luas": "All 67 stops of Dublin's Luas, coloured by Red and Green line (OpenStreetMap).", "roads": "Motorways (thick blue) and national primary roads (thin green), from OpenStreetMap. Click a road for its number.", "trams": "Dublin's old tram network, horse, steam and electric, 1872 to 1949, as mapped by OpenHistoricalMap and OpenStreetMap volunteers. Lines vanish in the year they closed.", "darksky": "Good spots for a telescope, away from light pollution. Pins are approximate.", "aircraft": "Live aircraft from public ADS-B receivers, refreshed every 15 seconds. Grey planes are on the ground. Click one for its flight.", "datacentres": "Ireland's data centres: blue operational, orange in the pipeline, purple under appeal."};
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
    def.box.addEventListener('change', () => { toggle(def); markTheme(); });
  }
}

async function toggle(def) {
  saveHash();
  if (!def.box.checked) { def.group.remove(); def.onHide?.(); updateInView(); return; }
  def.group.addTo(map);
  def.onShow?.();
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
  if (!hashReady) return;
  const on = layers.filter(l => l.box.checked).map(l => l.id);
  const c = map.getCenter();
  const p = new URLSearchParams({ layers: on.join(','), view: `${c.lat.toFixed(3)},${c.lng.toFixed(3)},${map.getZoom()}` });
  if (on.includes('railway')) p.set('year', $('year').value);
  history.replaceState(null, '', '#' + p.toString().replace(/%2C/g, ','));
}
function readHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  const view = (p.get('view') || '').split(',').map(Number);
  if (view.length === 3 && view.every(Number.isFinite)) map.setView([view[0], view[1]], view[2]);
  const y = +p.get('year');
  if (y >= 1834 && y <= RAIL_NOW) $('year').value = y;
  return p.has('layers') ? p.get('layers').split(',').filter(id => layerById(id)) : null;
}
map.on('moveend', saveHash);

/* ── Find a place: searches every layer's names ── */
function searchIndex() {
  const items = [];
  const add = (layer, name, lat, lng, extra) => { if (name && Number.isFinite(lat) && Number.isFinite(lng)) items.push({ layer, name, lat, lng, extra: extra || '' }); };
  (window.LIGHTHOUSES || []).forEach(h => add('lighthouses', h.name, h.lat, h.lng, 'Lighthouse'));
  (window.RAILWAY || []).forEach(s => add('railway', s.name, s.lat, s.lng, (s.closed ? 'Closed station' : 'Station') + (s.county ? ' · ' + s.county : '')));
  (window.LUAS || []).forEach(s => add('luas', s.name, s.lat, s.lng, `Luas ${s.line === 'red' ? 'Red' : s.line === 'green' ? 'Green' : ''} Line stop`));
  (window.DC_SITES || []).forEach(s => add('datacentres', s.name, s.lat, s.lng, 'Data centre · ' + s.county));
  (window.DARKSKY || []).forEach(s => add('darksky', s.name, s.lat, s.lng, 'Dark-sky site'));
  (window.ROADS || []).forEach(r => { const l = r.lines[0], m = l && l[Math.floor(l.length / 2)]; if (m) add('roads', r.ref, m[0], m[1], r.kind === 'motorway' ? 'Motorway' : 'National road'); });
  if (layerById('trams')) (window.TRAMS || []).forEach(t => { const m = t.line[Math.floor(t.line.length / 2)]; if (t.name && m) add('trams', t.name, m[0], m[1], 'Old tram route'); });
  const w = layerById('wrecks');
  if (w.loaded) w.group.eachLayer?.(m => { if (m.wreckName) add('wrecks', m.wreckName, m.getLatLng().lat, m.getLatLng().lng, 'Shipwreck'); });
  if (w.loaded && w.group.getLayers) w.group.getLayers().forEach(m => { if (m.wreckName && !items.some(i => i.layer === 'wrecks' && i.name === m.wreckName && i.lat === m.getLatLng().lat)) add('wrecks', m.wreckName, m.getLatLng().lat, m.getLatLng().lng, 'Shipwreck'); });
  return items;
}
const norm = t => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
async function goTo(item) {
  const def = layerById(item.layer);
  if (!def.box.checked) { def.box.checked = true; await toggle(def); markTheme(); }
  else if (def.loading) await def.loading;
  const target = L.latLng(item.lat, item.lng);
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
      || '<li class="none">No matches. Try a town, station, lighthouse, road (M50) or wreck name.</li>';
    list.hidden = false; box.setAttribute('aria-expanded', 'true');
    box.setAttribute('aria-activedescendant', active >= 0 ? 'fr' + active : '');
  };
  box.addEventListener('input', () => {
    const q = norm(box.value.trim());
    if (q.length < 2) { close(); return; }
    const idx = searchIndex();
    results = idx.filter(i => norm(i.name).includes(q))
      .sort((a, b) => (norm(a.name).startsWith(q) ? 0 : 1) - (norm(b.name).startsWith(q) ? 0 : 1) || a.name.length - b.name.length)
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
const COUNT_WORDS = { lighthouses: ['lighthouse', 'lighthouses'], wrecks: ['wreck', 'wrecks'], luas: ['Luas stop', 'Luas stops'],
  roads: ['road', 'roads'], trams: ['tram line piece', 'tram line pieces'], darksky: ['dark-sky site', 'dark-sky sites'],
  aircraft: ['aircraft', 'aircraft'], datacentres: ['data centre', 'data centres'] };
function updateInView() {
  const el = $('inview'); if (!el) return;
  const b = map.getBounds(), parts = [];
  for (const def of layers) {
    if (!def.box?.checked || !def.loaded) continue;
    if (def.id === 'railway') {
      let o = 0, c = 0; const y = +$('year').value;
      def.group.eachLayer(m => { if (b.contains(m.getLatLng())) { const s = rail.markers.find(r => r.m === m)?.s; if (s && s.closed != null && y >= s.closed) c++; else o++; } });
      parts.push(`${o} open and ${c} closed stations in ${y}`);
      continue;
    }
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
setInterval(updateInView, 3000);   // aircraft move; railway year changes


$('toggle').addEventListener('click', () => {
  const open = $('panel').classList.toggle('open');
  $('toggle').setAttribute('aria-expanded', open);
});

buildPanel();
buildThemes();
buildSearch();

/* ── Story: Getting around Dublin, past to present ── */
const STORY = [
  { year: 1834, title: "Ireland's first railway", layers: ['railway'], view: [53.305, -6.185, 11],
    text: "In December 1834 the Dublin and Kingstown Railway opened between Westland Row and Kingstown (Dún Laoghaire), the first passenger railway in Ireland. Green dots are the stations open in the year shown." },
  { year: 1872, title: "Horse trams", layers: ['railway'], view: [53.335, -6.265, 12],
    text: "Horse-drawn trams began running in 1872, first between College Green and Rathgar. Within a few years tram lines fanned out from the city centre to the growing suburbs." },
  { year: 1901, title: "Electric trams", layers: ['railway', 'trams'], view: [53.33, -6.22, 11],
    text: "By 1901 the network was electric (dashed gold lines). Trams ran from Nelson's Pillar on Sackville (O'Connell) Street out to places like Dalkey, Howth, Rathfarnham and Terenure, and railways served the outer suburbs." },
  { year: 1945, title: "The trams disappear", layers: ['railway', 'trams'], view: [53.33, -6.25, 11],
    text: "Through the late 1930s and 1940s buses replaced the trams route by route; this is what was left in 1945. The last city tram ran in 1949, and the Hill of Howth tram held on until 1959. Orange rings show railway stations that closed too." },
  { year: 1984, title: "DART", layers: ['railway'], view: [53.33, -6.13, 10],
    text: "In 1984 the electrified DART began running along Dublin Bay, linking Howth and Bray through the city centre on the line that started it all in 1834." },
  { year: 2004, title: "Trams return: the Luas", layers: ['railway', 'luas'], view: [53.32, -6.29, 11],
    text: "Trams came back in 2004 when the Luas opened: the Green Line from Sandyford to St Stephen's Green and the Red Line from Tallaght to Connolly. Today's full network of stops is shown." },
  { year: 2017, title: "Luas Cross City", layers: ['railway', 'luas'], view: [53.35, -6.265, 13],
    text: "In 2017 the Green Line was extended through the city centre to Broombridge, so the two Luas lines finally connect, close to where Nelson's Pillar once stood at the heart of the old tram network." },
  { year: RAIL_NOW, title: "Dublin on the move today", layers: ['railway', 'luas', 'roads', 'aircraft'], view: [53.37, -6.3, 10],
    text: "Today rail, DART and Luas carry commuters, the M50 rings the city, and Dublin Airport is one of Europe's busiest. Planes on the map are live. Explore on your own, or press Back to replay the story." }
];
let storyAt = -1;
async function showChapter(i) {
  storyAt = Math.max(0, Math.min(STORY.length - 1, i));
  const ch = STORY[storyAt];
  stopRail();
  $('year').value = ch.year;
  for (const def of layers) {
    const want = ch.layers.includes(def.id);
    if (def.box.checked !== want) { def.box.checked = want; toggle(def); }
  }
  if (layerById('railway').box.checked) drawRail();
  drawTrams();
  markTheme();
  map.flyTo([ch.view[0], ch.view[1]], ch.view[2], { duration: 1.2 });
  $('storyYear').textContent = ch.year === RAIL_NOW ? 'Today' : ch.year;
  $('storyTitle').textContent = ch.title;
  $('storyText').textContent = ch.text;
  $('storyStep').textContent = `${storyAt + 1} of ${STORY.length}`;
  $('storyBack').disabled = storyAt === 0;
  $('storyNext').textContent = storyAt === STORY.length - 1 ? 'Finish' : 'Next →';
  $('story').hidden = false;
  saveHash();
}
function closeStory() { $('story').hidden = true; storyAt = -1; }
$('storyStart')?.addEventListener('click', () => { $('panel').classList.remove('open'); showChapter(0); });
$('storyBack')?.addEventListener('click', () => showChapter(storyAt - 1));
$('storyNext')?.addEventListener('click', () => storyAt === STORY.length - 1 ? closeStory() : showChapter(storyAt + 1));
$('storyClose')?.addEventListener('click', closeStory);
document.addEventListener('keydown', e => {
  if ($('story')?.hidden || ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
  if (e.key === 'ArrowRight') showChapter(storyAt + 1);
  else if (e.key === 'ArrowLeft') showChapter(storyAt - 1);
  else if (e.key === 'Escape') closeStory();
});

// Open the layers from a shared link, or start with the offline-safe layers
const startLayers = readHash() || ['lighthouses', 'darksky'];
for (const id of startLayers) { const d = layerById(id); d.box.checked = true; toggle(d); }
hashReady = true;
saveHash();
markTheme();
