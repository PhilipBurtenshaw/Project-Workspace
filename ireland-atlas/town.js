'use strict';
/* What happened to my town? You choose a town; the map flies there and tells its most striking story.
   The stories are worked out in town-stories.js. Your location is only used here, on your own device, to find the nearest town. */
{
  const NOW = THIS_YEAR, body = document.body, calm = timeline.calm, C = { ...Object.fromEntries(Object.entries(timeline.KINDS).map(([k, v]) => [k, v[1]])), lost: '#ffd23f', centre: '#ff7be0', gas: '#ffa040' };
  const towns = TOWNS.map(([name, county, lat, lng, people]) => ({ name, county, lat, lng, people }));
  const unproject = l => { const pts = []; for (let i = 0; i < l.xy.length; i += 2) pts.push([Math.atan(Math.sinh(Math.PI * (1 - 2 * l.xy[i + 1]))) * 180 / Math.PI, l.xy[i] * 360 - 180]); return pts; };
  let book = null;                                                       // worked out the first time it's needed
  const stories = () => book ??= (() => {
    for (const l of timeline.lines) l.pts ??= unproject(l);
    return createTownStories({ stations: timeline.stations, lines: timeline.lines, trams: (window.TRAMS || []).map(t => ({ ...t, pts: t.line })), luas: window.LUAS || [], wrecks: timeline.wrecks, plants: timeline.plants, centres: window.DC_SITES || [], towns }, NOW);
  })();
  const X = timeline.worldX, Y = timeline.worldY, asPath = pts => { const xy = new Float64Array(pts.length * 2), run = [0]; pts.forEach(([a, b], i) => { xy[2 * i] = X(b); xy[2 * i + 1] = Y(a); if (i) run.push(run[i - 1] + Math.hypot(xy[2 * i] - xy[2 * i - 2], xy[2 * i + 1] - xy[2 * i - 1])); }); return { xy, run }; };

  let town = null, told = [], at = 0, scene = null, grown = 1, frame = 0;

  /* ── The picture for one story ── */
  // The Luas stops in the order the tram calls at them
  const LUAS_RUNS = {
    red: [['Saggart', 'Fortunestown', 'Citywest Campus', 'Cheeverstown', 'Fettercairn', 'Belgard', 'Kingswood', 'Red Cow', 'Kylemore', 'Bluebell', 'Blackhorse', 'Drimnagh', 'Goldenbridge', 'Suir Road', 'Rialto', 'Fatima', "James's", 'Heuston', 'Museum', 'Smithfield', 'Four Courts', 'Jervis', 'Abbey Street', 'Busáras', "George's Dock", 'Mayor Square - NCI', 'Spencer Dock', 'The Point'], ['Belgard', 'Cookstown', 'Hospital', 'Tallaght']],
    green: [['Broombridge', 'Cabra', 'Phibsborough', 'Grangegorman', 'Broadstone - University', 'Dominick', 'Parnell', 'Marlborough', 'Trinity', 'Dawson', "St. Stephen's Green", 'Harcourt', 'Charlemont', 'Ranelagh', 'Beechwood', 'Cowper', 'Milltown', 'Windy Arbour', 'Dundrum', 'Balally', 'Kilmacud', 'Stillorgan', 'Sandyford', 'Central Park', 'Glencairn', 'The Gallops', 'Leopardstown Valley', 'Ballyogan Wood', 'Carrickmines', 'Laughanstown', 'Cherrywood', "Bride's Glen"]]
  };
  const track = timeline.lines.filter(l => !l.replaced);
  function stretch(from, wanted, most) {                                // follow the track out of town, piece by piece, to where it ends or joins another line
    const { km, lineFar } = stories(), ends = l => [l.pts[0], l.pts[l.pts.length - 1]], got = track.filter(l => wanted(l) && lineFar(from, l.pts) <= 1.7); let long = got.reduce((n, l) => n + l.km, 0);
    for (let i = 0; i < got.length && long < most; i++) for (const l of track) {
      if (long >= most || got.includes(l) || !wanted(l)) continue;
      if (ends(l).some(p => ends(got[i]).some(q => km(...p, ...q) < .25))) { got.push(l); long += l.km; }
    }
    return got;
  }
  function stage(story) {
    const { km, nearest } = stories(), s = { story, lost: [], live: [], labels: [], box: [[town.lat, town.lng]] };
    const name = (t, p) => { if (t && t.name !== town.name && !s.labels.some(l => l.name === t.name)) s.labels.push({ name: t.name, lat: p[0], lng: p[1] }); };
    if (story.kind === 'rail') {
      const open = story.bars?.[story.bars.length - 1].b === Infinity, was = story.bars?.[story.bars.length - 1].b;
      if (story.bars) {
        const got = stretch(town, open ? l => !l.closed : l => l.closed && l.closed >= was - 3, open ? 45 : 60);
        (open ? s.live : s.lost).push(...got.map(l => asPath(l.pts)));
        const tips = got.flatMap(l => [l.pts[0], l.pts[l.pts.length - 1]]).map(p => [km(town.lat, town.lng, ...p), p]).sort((a, b) => b[0] - a[0]);
        for (const l of got) for (const p of l.pts) s.box.push(p);
        if (tips[0]?.[0] > 5) { const n = nearest(...tips[0][1]); if (n.d < 4) name(n.t, tips[0][1]); }
      } else for (const p of story.stops) { s.box.push([p.lat, p.lng]); s.labels.push({ name: p.name.replace(/\s*\([^)]*\)$/, ''), lat: p.lat, lng: p.lng, dot: p.open && !p.closed ? '#fff' : C.lost }); s.reach = [[town.lat, town.lng], [p.lat, p.lng]]; }
    }
    if (story.kind === 'tram') {
      const steam = /steam/i.test(story.text);
      for (const t of steam ? TRAMS.filter(t => (t.opened === 1888 && t.closed === 1932) || (t.opened === 1895 && t.closed === 1927)) : story.tramLines) { s.lost.push(asPath(t.line || t.pts)); if (!steam || !story.luasStops.length) for (const p of t.line || t.pts) s.box.push(p); }
      if (story.luasStops.length) {
        const line = story.luasStops[0].line, stops = LUAS.filter(p => p.line === line); s.live.push(...LUAS_RUNS[line].map(run => asPath(run.map(n => stops.find(p => p.name === n)).filter(Boolean).map(p => [p.lat, p.lng])))); s.dots = stops.map(p => ({ lat: p.lat, lng: p.lng, colour: '#fff', r: 3.6 }));
        for (const p of stops.filter(p => km(town.lat, town.lng, p.lat, p.lng) < 9)) s.box.push([p.lat, p.lng]); s.labels.push({ name: `Luas ${line === 'red' ? 'Red' : 'Green'} Line`, colour: '#fff', ...(({ lat, lng }) => ({ lat, lng }))(stops.map(p => [km(town.lat, town.lng, p.lat, p.lng), p]).filter(p => p[0] > 3).sort((a, b) => a[0] - b[0])[0]?.[1] || stops[0]) });
      }
      if (steam && town.name !== 'Blessington') s.labels.push({ name: 'Steam tram', lat: 53.258, lng: -6.462, colour: C.lost });
    }
    if (story.radius) { const r = story.radius, k = r / 111.2, q = k / Math.cos(town.lat * Math.PI / 180); s.box.push([town.lat - k, town.lng - q], [town.lat + k, town.lng + q]); s.radius = r; s.dots = story.spots.map(p => ({ ...p, colour: C[p.colour], r: story.spots.length > 60 ? 3 : 4.6 })); }
    return s;
  }
  const paint = new timeline.Sheet(v => {
    if (!body.classList.contains('town')) return;
    const { c } = v, wide = v.z < 7 ? 1.1 : 1.6; c.lineJoin = c.lineCap = 'round';
    const px = (lat, lng) => [X(lng) * v.S - v.ox, Y(lat) * v.S - v.oy];
    for (const [there, ink] of [[l => l.closed, 'rgba(150,168,255,.38)'], [l => !l.closed, 'rgba(255,255,255,.62)']]) { c.beginPath(); for (const l of track) if (there(l) && timeline.inside(v, l.box)) timeline.trace(v, l); c.strokeStyle = ink; c.lineWidth = wide; c.stroke(); }
    if (!scene) return;
    const [tx, ty] = px(town.lat, town.lng), taken = [];
    if (scene.radius) { const r = scene.radius / 111.2 * v.S / 360 / Math.cos(town.lat * Math.PI / 180) * grown; c.beginPath(); c.arc(tx, ty, r, 0, 7); c.fillStyle = 'rgba(91,116,255,.16)'; c.fill(); c.setLineDash([5, 7]); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.5; c.stroke(); c.setLineDash([]); }
    if (scene.reach) { const [x, y] = px(...scene.reach[1]); c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx + (x - tx) * grown, ty + (y - ty) * grown); c.setLineDash([2, 8]); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; c.stroke(); c.setLineDash([]); }
    const draw = (paths, ink, w, dash) => { c.beginPath(); for (const p of paths) timeline.trace(v, p, p.run[p.run.length - 1] * grown); c.setLineDash(dash); c.strokeStyle = '#0c1a6b'; c.lineWidth = w + 4; if (!dash.length) c.stroke(); c.strokeStyle = ink; c.lineWidth = w; c.stroke(); c.setLineDash([]); };
    if (scene.live.length) draw(scene.live, '#fff', 4, []);
    if (scene.lost.length) draw(scene.lost, C.lost, 4.2, [.1, 8.5]);
    for (const p of scene.dots || []) { const [x, y] = px(p.lat, p.lng); c.beginPath(); if (p.square) c.rect(x - 5.5, y - 5.5, 11, 11); else c.arc(x, y, p.r * (p.colour === C.gas ? 1.6 : 1), 0, 7); c.fillStyle = p.colour; c.globalAlpha = grown; c.fill(); c.lineWidth = 1.2; c.strokeStyle = '#0c1a6b'; c.stroke(); c.globalAlpha = 1; }
    c.beginPath(); c.arc(tx, ty, 15, 0, 7); c.fillStyle = 'rgba(255,255,255,.28)'; c.fill(); c.beginPath(); c.arc(tx, ty, 7.5, 0, 7); c.fillStyle = '#fff'; c.fill();
    const text = (s, x, y, size, ink) => {
      c.font = `700 ${size}px "Instrument Sans",system-ui,sans-serif`; c.textBaseline = 'middle'; const w = c.measureText(s).width, p = map.containerPointToLayerPoint([0, 0]), o = map.getPixelBounds().min;
      const edge = map.getSize().x + (o.x - v.ox), left = x + 18 + w > edge - 8, lx = left ? x - 18 - w : x + 18, box = [lx - 3, y - size * .7, lx + w + 3, y + size * .7];
      if (taken.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) return; taken.push(box);
      c.textAlign = 'left'; c.lineWidth = 5; c.strokeStyle = '#0c1a6b'; c.strokeText(s, lx, y); c.fillStyle = ink; c.fillText(s, lx, y);
    };
    text(town.name, tx, ty, 19, '#fff');
    if (grown > .7) for (const l of scene.labels) { const [x, y] = px(l.lat, l.lng); if (l.dot) { c.beginPath(); c.arc(x, y, 5.5, 0, 7); c.fillStyle = l.dot; c.fill(); } text(l.name, x, y, 15, l.colour || l.dot || (scene.lost.length ? C.lost : '#fff')); }
  }, { pane: 'town' });
  map.createPane('town').style.zIndex = 392; map.getPane('town').style.pointerEvents = 'none';

  function grow() { cancelAnimationFrame(frame); if (calm) { grown = 1; paint.draw(); return; } const t0 = performance.now(); grown = 0; const step = t => { const k = Math.min(1, Math.max(0, (t - t0) / 1300)); grown = 1 - (1 - k) ** 3; paint.draw(); if (k < 1) frame = requestAnimationFrame(step); }; frame = requestAnimationFrame(step); }
  function frameUp(animate) {
    const tall = $('townStory').offsetHeight; $('town').style.setProperty('--tall', tall + 'px');
    const side = innerWidth >= 760, pad = side ? { paddingTopLeft: [Math.min(innerWidth * .56, 820) + 10, 60], paddingBottomRight: [60, 60] } : { paddingTopLeft: [34, 74], paddingBottomRight: [34, tall + 96] };
    const box = L.latLngBounds(scene.box); map.stop(); let landed = false; const land = () => { if (!landed) { landed = true; grow(); } };
    grown = calm ? 1 : 0; map.once('moveend', land); setTimeout(land, 1600);
    map[animate && !calm ? 'flyToBounds' : 'fitBounds'](box, { ...pad, maxZoom: 10.75, duration: 1.1, animate: animate && !calm });
  }

  /* ── The words ── */
  function bars(story) {
    const el = $('townBars'); el.innerHTML = ''; if (!story.bars) return;
    const list = story.bars, first = Math.min(FIRST_YEAR, list[0].a), pc = y => (Math.min(y, NOW) - first) / (NOW - first) * 100, add = (cls, css, text = '') => { const e = document.createElement('span'); e.className = cls; Object.assign(e.style, css); e.textContent = text; el.append(e); return e; };
    add('axis', {});
    list.forEach((b, i) => {
      const l = pc(b.a), r = pc(b.b), on = b.on ? ' on' : ''; add('bar' + on, { left: l + '%', width: r - l + '%' });
      if (i === 0 || b.label !== list[i - 1].label) add('name' + on, r > 82 && l > 60 ? { right: 100 - r + '%' } : { left: Math.min(l, 78) + '%' }, b.label);
      const next = list[i + 1]?.a ?? NOW, years = next - b.b; if (b.b < NOW && pc(next) - r > 7) add('gap', { left: r + '%', width: pc(next) - r + '%' }, pc(next) - r > 20 ? years + ' years' : pc(next) - r > 11 ? years : '');
    });
    for (const y of [first, 1900, 1950, NOW]) add('yr', y === first ? { left: 0, transform: 'none' } : y === NOW ? { left: 'auto', right: 0, transform: 'none' } : { left: pc(y) + '%' }, y);
    el.setAttribute('aria-label', 'Timeline: ' + list.map(b => `${b.label}, ${b.a} to ${b.b === Infinity ? 'today' : b.b}`).join('; '));
  }
  function show(i, fly = true) {
    at = (i + told.length) % told.length; const story = told[at]; scene = stage(story);
    const glue = s => s.replace(/(\S+) (years?|km|megawatts)\b/g, '$1\u00a0$2'); $('townHead').textContent = glue(story.head); $('townText').textContent = glue(story.text); const w = $('townWords'); w.classList.remove('in'); void w.offsetWidth; w.classList.add('in');
    bars(story);
    $('townKey').innerHTML = (story.key || []).map(([k, name]) => `<li><i class="${k === 'centre' ? 'sq' : ''}" style="background:${C[k]}"></i>${esc(name)}</li>`).join('');
    $('townNext').textContent = told.length < 2 ? 'Another town' : 'Next'; $('townDots').innerHTML = told.length < 2 ? '' : told.map((_, j) => `<i class="${j === at ? 'on' : ''}"></i>`).join('');
    $('townShare').textContent = 'Share this'; history.replaceState(null, '', address()); frameUp(fly);
  }
  const address = () => '#' + new URLSearchParams({ town: town.name, at: `${town.lat.toFixed(3)},${town.lng.toFixed(3)}`, story: told[at].kind }).toString().replace(/%2C/g, ',');
  function tell(t, kind) {
    town = t; told = stories().tell(t); if (!told.length) { ask(`The Atlas has no story for ${t.name} yet. Try a town nearby.`); return; }
    $('townAsk').hidden = true; $('townStory').hidden = false; $('townPick').hidden = false; $('townPick').textContent = t.name; body.classList.add('telling-town'); document.title = `What happened to ${t.name}? Ireland Atlas`;
    show(Math.max(0, told.findIndex(s => s.kind === kind)));
  }

  /* ── Choosing a town ── */
  let found = [], active = -1, timer = 0, asked = 0; const input = $('townFind'), list = $('townList');
  const key = s => norm(s).replace(/['’.-]/g, ' ').replace(/^saint /, 'st ').replace(/\s+/g, ' ').trim();
  function draw() {
    list.hidden = !found.length; input.setAttribute('aria-expanded', !!found.length); input.setAttribute('aria-activedescendant', active >= 0 && found.length ? 'tl' + active : '');
    list.innerHTML = found.map((t, i) => `<li id="tl${i}" role="option" aria-selected="${i === active}" class="${i === active ? 'on' : ''}" data-i="${i}">${esc(t.name)}<span>${esc(t.county)}</span></li>`).join('');
  }
  const local = q => towns.filter(t => key(t.name).includes(q)).sort((a, b) => (key(a.name).startsWith(q) ? 0 : 1) - (key(b.name).startsWith(q) ? 0 : 1) || b.people - a.people).slice(0, 5);
  async function lookUp(name) {                                         // small places: ask Open-Meteo's place finder, which knows nearly every village
    const get = async cc => (await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name, count: 6, language: 'en', format: 'json', countryCode: cc })}`, { signal: AbortSignal.timeout(6000) })).json()).results || [];
    const all = (await Promise.all([get('IE'), get('GB')])).flat();
    return all.filter(r => /^PPL/.test(r.feature_code) && (r.country_code === 'IE' || r.admin1 === 'Northern Ireland')).map(r => ({ name: r.name, county: (r.admin2 || '').replace(/^County | County$|^City of /g, '').replace('Uíbh Fhailí', 'Offaly').replace('An Cabhán', 'Cavan').replace('An Longfort', 'Longford').replace(/^Limerick.*/, 'Limerick').replace(/^(Fingal|South Dublin|Dublin City|Dún Laoghaire-Rathdown)$/, 'Dublin'), lat: r.latitude, lng: r.longitude, people: r.population || 0 }));
  }
  const merge = (a, b) => [...a, ...b.filter(t => !a.some(u => stories().km(t.lat, t.lng, u.lat, u.lng) < (key(u.name) === key(t.name) ? 3 : .8)))].slice(0, 6);
  input.addEventListener('input', () => {
    const q = key(input.value), n = ++asked; clearTimeout(timer); $('townNote').textContent = '';
    found = q.length < 2 ? [] : local(q); active = found.length ? 0 : -1; draw();
    if (q.length >= 3) timer = setTimeout(async () => {
      let more = [], failed = false; try { more = await lookUp(input.value.trim()); } catch { failed = true; }
      if (n !== asked) return; found = merge(found, more); if (active < 0 && found.length) active = 0; draw();
      if (!found.length) $('townNote').textContent = failed ? 'Small villages need a connection. Try the nearest town.' : 'No town by that name. Check the spelling, or try one nearby.';
    }, 350);
  });
  const choose = i => { const t = found[i]; if (!t) return; asked++; clearTimeout(timer); input.blur(); tell(t); };
  input.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!found.length) return; active = (active + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length; draw(); list.children[active].scrollIntoView({ block: 'nearest' }); e.preventDefault(); } });
  $('townAsk').addEventListener('submit', e => { e.preventDefault(); if (found.length) choose(Math.max(0, active)); else input.focus(); });
  list.addEventListener('click', e => { const li = e.target.closest('li[data-i]'); if (li) choose(+li.dataset.i); });
  $('townHere').addEventListener('click', () => {
    const note = $('townNote'); if (!navigator.geolocation) { note.textContent = 'This browser can’t share a location. Type your town instead.'; return; }
    note.textContent = 'Finding you…'; const n = ++asked;
    navigator.geolocation.getCurrentPosition(p => { if (n !== asked || $('town').hidden) return; const near = stories().nearest(p.coords.latitude, p.coords.longitude); if (near.d > 40) note.textContent = 'You seem to be away from Ireland. Type a town instead.'; else { note.textContent = ''; tell(near.t); } },
      () => { if (n === asked) note.textContent = 'I couldn’t get your location. Type your town instead.'; }, { timeout: 10000, maximumAge: 6e5 });
  });

  /* ── In and out ── */
  let before = '';
  function enter() { if (body.classList.contains('town')) return; before = /town=/.test(location.hash) ? '' : location.hash; timeline.pause(); setPanel(false); closeStory(); map.closePopup(); body.classList.add('town'); $('town').hidden = false; paint.addTo(map); paint.draw(); }
  function ask(note = '') {
    enter(); town = scene = null; body.classList.remove('telling-town'); document.title = 'What happened to my town? Ireland Atlas'; $('townStory').hidden = true; $('townAsk').hidden = false; $('townPick').hidden = true; $('townNote').textContent = note;
    input.value = ''; found = []; draw(); history.replaceState(null, '', '#town'); map.stop();
    const side = innerWidth >= 760; map.fitBounds(HOME, { ...(side ? { paddingTopLeft: [Math.min(innerWidth * .45, 660), 20], paddingBottomRight: [20, 20] } : { paddingTopLeft: [6, Math.min(340, innerHeight * .4)], paddingBottomRight: [6, 6] }), animate: !calm }); paint.draw();
    if (matchMedia('(hover: hover)').matches) input.focus({ preventScroll: true });                     // on a phone the keyboard would cover the map
  }
  function leave() { asked++; body.classList.remove('town', 'telling-town'); $('town').hidden = true; town = scene = null; cancelAnimationFrame(frame); paint.remove(); document.title = 'Ireland Atlas'; history.replaceState(null, '', before || location.pathname + location.search); goHome(!calm); $('townStart').focus({ preventScroll: true }); }
  $('townStart').addEventListener('click', () => ask());
  $('townPick').addEventListener('click', () => ask());
  $('townBack').addEventListener('click', leave);
  $('townNext').addEventListener('click', () => told.length < 2 ? ask() : show(at + 1));
  $('townShare').addEventListener('click', async () => {
    const url = location.origin + location.pathname + address(), b = $('townShare');
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: 'What happened to my town?', text: told[at].head, url }); } catch {} return; }
    try { await navigator.clipboard.writeText(`${told[at].head} ${url}`); b.textContent = 'Link copied'; } catch { b.textContent = 'Copy the address above'; }
  });
  document.addEventListener('keydown', e => { if ($('town').hidden) return; if (e.key === 'Escape') { if (!$('townStory').hidden) ask(); else leave(); } else if (!$('townStory').hidden && e.key === 'ArrowRight') show(at + 1); else if (!$('townStory').hidden && e.key === 'ArrowLeft') show(at - 1); });
  addEventListener('resize', () => { if (scene) frameUp(false); });

  // A shared link opens on its story. The name has to be a real place: it is looked up, never taken from the link as written
  async function open() {
    if (!/^#town/.test(location.hash)) return;
    const p = new URLSearchParams(location.hash.slice(1)), want = p.get('town'); if (!want) { ask(); return; }
    enter(); $('townAsk').hidden = true;
    const [lat, lng] = (p.get('at') || '').split(',').map(Number), here = validCoord(lat, lng), closest = l => here ? l.sort((a, b) => stories().km(lat, lng, a.lat, a.lng) - stories().km(lat, lng, b.lat, b.lng))[0] : l[0], same = l => l.filter(t => key(t.name) === key(want));
    let t = closest(same(towns)); if (t && here && stories().km(lat, lng, t.lat, t.lng) > 5) t = null;
    if (!t) try { t = closest(same(await lookUp(want))); } catch {}
    t ? tell(t, p.get('story')) : ask('That link’s town didn’t load. Type it here instead.');
  }
  addEventListener('hashchange', () => { if (/^#town=/.test(location.hash)) open(); });
  open();
}
