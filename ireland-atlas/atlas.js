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
addLayer({
  id: 'wrecks', label: 'Shipwrecks', color: '#ffe4c5',
  // Clustered: thousands of wrecks stay fast on phones; clusters split from zoom 11
  makeGroup: () => window.L.markerClusterGroup
    ? L.markerClusterGroup({
        chunkedLoading: true, disableClusteringAtZoom: 11, showCoverageOnHover: false, maxClusterRadius: 50,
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
      markers.push(L.circleMarker([lat, lng], { radius: 3.5, color: '#fff6e6', weight: 1, fillColor: '#ffe4c5', fillOpacity: .9 })
        .bindPopup(() => `<b>${esc(name)}</b><br>${esc(type)}<br>Year lost: ${year ?? 'unknown'}` +
          (depth ? `<br>Depth: ${esc(depth)}` : '') + wreckDetails(a, lat, lng) +
          (named ? moreLinks(`${name} shipwreck`, `"${name}" shipwreck Ireland ${year ?? ''}`.trim()) : ''), { maxWidth: 300 }));
    }
    if (!markers.length) throw new Error('no valid coordinates');
    if (this.group.addLayers) this.group.addLayers(markers); else markers.forEach(m => this.group.addLayer(m));
    return markers.length;
  }
});

/* Railway stations: closed = Wikipedia (CC BY-SA), open = OpenStreetMap (ODbL); see build_railway_data.py */
const RAIL_NOW = 2026;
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
  `<br>Opened: ${s.opened ?? 'year not sourced'}${s.opened_source === 'wikidata' ? ' <small>(Wikidata)</small>' : ''}<br>Closed: ${s.closed ?? (s.source === 'osm' ? 'open' : 'year not sourced')}` +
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
$('year').addEventListener('input', () => { drawRail(); saveHash(); });
$('play').addEventListener('click', () => {
  if (rail.timer) return stopRail();
  if (+$('year').value >= 2026) $('year').value = 1834;
  $('play').textContent = '❚❚ Pause';
  rail.timer = setInterval(() => {
    const y = +$('year').value + 1;
    if (y > 2026) { stopRail(); saveHash(); return; }
    $('year').value = y; drawRail();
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
addLayer({
  id: 'roads', label: 'Roads (motorways and national)', color: '#5aa9ff',
  swatch: '<span class="swatches"><span class="ln" style="background:#5aa9ff;height:4px"></span><span class="ln" style="background:#9fd3c7;height:2px"></span></span>',
  async load() {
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
  { id: 'sky', label: 'Sky', layers: ['darksky', 'aircraft'] },
  { id: 'power', label: 'Power', layers: ['datacentres'] }
];
function applyTheme(t) {
  for (const def of layers) {
    const want = t.layers.includes(def.id);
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
    b.setAttribute('aria-pressed', [...t.layers].sort().join(',') === on);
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
    def.countEl = label.querySelector('.count');
    def.box.addEventListener('change', () => { toggle(def); markTheme(); });
  }
}

async function toggle(def) {
  saveHash();
  if (!def.box.checked) { def.group.remove(); def.onHide?.(); return; }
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
  if (y >= 1834 && y <= 2026) $('year').value = y;
  return p.has('layers') ? p.get('layers').split(',').filter(id => layerById(id)) : null;
}
map.on('moveend', saveHash);

$('toggle').addEventListener('click', () => {
  const open = $('panel').classList.toggle('open');
  $('toggle').setAttribute('aria-expanded', open);
});

buildPanel();
buildThemes();
// Open the layers from a shared link, or start with the offline-safe layers
const startLayers = readHash() || ['lighthouses', 'darksky'];
for (const id of startLayers) { const d = layerById(id); d.box.checked = true; toggle(d); }
hashReady = true;
saveHash();
markTheme();
