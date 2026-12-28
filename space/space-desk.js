/* Space Desk: asteroids passing Earth, in 3D.
   build_space_data.py saves NASA/JPL's lists to data/space.json; this file only draws them.
   If 3D isn't available, the timeline, sizes, list and odds still work. */
{
const $ = id => document.getElementById(id);
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n, d = 0) => Number(n).toLocaleString('en-IE', { maximumFractionDigits: d });
const DAY = 864e5, HOUR = 36e5, CORAL = '#ff9d76', calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let items = [], pick = null, t = Date.now(), live = true, playing = false, glide = null, filter = 'all', open = false, compare = null;
let first = t - 7 * DAY, last = t + 60 * DAY;

/* ---------- words ---------- */
const date = (ms, o) => new Date(ms).toLocaleString('en-IE', o);
const mid = a => a.min_m && a.max_m ? Math.sqrt(a.min_m * a.max_m) : null;
const metres = n => num(Number(n.toPrecision(2)), 1);
const size = a => !mid(a) ? 'an unknown size' : a.measured ? `${metres(a.max_m)} m wide` : `${metres(a.min_m)}–${metres(a.max_m)} m wide`;
const km = a => num(Number(a.km.toPrecision(2))) + ' km';
const far = m => m < 1 ? 'closer than the Moon' : num(m, 1) + ' times as far as the Moon';
const kind = a => { const s = mid(a); if (!s) return ''; for (const [m, w] of [[2.5, 'desk'], [6, 'car'], [9, 'van'], [18, 'bus'], [34, 'whale'], [85, 'jumbo'], [170, 'stadium'], [450, 'skyscraper']]) if (s < m) return w + '-sized '; return 'mountain-sized '; };
function soon(ms) {
  const left = ms - Date.now(), h = left / HOUR;
  if (left < 0) return -left < 6 * DAY ? 'passed on ' + date(ms, { weekday: 'long' }) : 'passed on ' + date(ms, { day: 'numeric', month: 'long' });
  if (h < 1.5) return `passes in ${Math.max(1, Math.round(h * 60))} minutes`;
  if (h < 36) return `passes in ${Math.round(h)} hours`;
  return 'passes on ' + (left < 6 * DAY ? date(ms, { weekday: 'long' }) : date(ms, { day: 'numeric', month: 'long' }));
}
function clock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), p = n => String(n).padStart(2, '0');
  return (d ? d + 'd ' : '') + `${Math.floor(s % 86400 / 3600)}h ${p(Math.floor(s % 3600 / 60))}m ${p(s % 60)}s`;
}
const upcoming = () => items.filter(a => a.ms > Date.now());

function choose(a, move) {
  if (!a) return;
  const same = a === pick; pick = a; compare = a;
  if (move) { live = false; stop(); glide = calm ? null : { from: t, to: a.ms, at: performance.now() }; if (calm) t = a.ms; }
  if (!same) { frameFor(a); words(); marks(); sizeWords(); }
  strip();
}
function words() {
  if (!pick) return;
  const a = pick;
  $('when').textContent = date(a.ms, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  $('say').textContent = `A ${kind(a)}rock ${soon(a.ms)}.`;
  const gone = a.ms < Date.now(), path = a.moons < 1 ? `${gone ? 'came' : 'comes'} closer than the Moon, ${km(a)} away,` : `${gone ? 'stayed' : 'stays'} ${far(a.moons)},`;
  $('why').innerHTML = `<b>${esc(a.name)}</b> ${path} moving at ${num(a.kms * 3600)} km/h. It’s ${size(a)}.${a.hazardous ? ' NASA labels it potentially hazardous.' : ''} <a href="https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=${encodeURIComponent(a.des)}">See its orbit</a>`;
}
function marks() { for (const b of document.querySelectorAll('#list button')) b.setAttribute('aria-current', b.dataset.id === pick?.id); }

/* ---------- the 3D view ---------- */
// Distances are squeezed with a square root: the Moon sits at 8.2 units, ten Moons away at 26.
const S = moons => 8.2 * Math.sqrt(moons);
const EARTH = 1.75, REACH = 13;
let view = null, frameFor = () => {};
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };

// Each asteroid flies a straight line past Earth. We know how close and how fast; the direction is made up from its name.
function aim(a) {
  const r = hash(a.des + '!'), th = r() * 6.283, tilt = (r() - .5) * .7, roll = (r() - .5) * .9, way = r() < .5 ? -1 : 1;
  const c = [Math.cos(th) * Math.cos(tilt), Math.sin(tilt), Math.sin(th) * Math.cos(tilt)];
  const u = [-Math.sin(th), 0, Math.cos(th)], v = [-Math.cos(th) * Math.sin(tilt), Math.cos(tilt), -Math.sin(th) * Math.sin(tilt)];
  a.c = c; a.dir = u.map((x, i) => (x * Math.cos(roll) + v[i] * Math.sin(roll)) * way); a.perDay = a.kms * 86400 / 384400;
}
function where(a, ms, out) {
  const k = (ms - a.ms) / DAY * a.perDay, x = a.c[0] * a.moons + a.dir[0] * k, y = a.c[1] * a.moons + a.dir[1] * k, z = a.c[2] * a.moons + a.dir[2] * k;
  const r = Math.hypot(x, y, z), s = Math.max(S(r), EARTH + .2) / r;
  out.set(x * s, y * s, z * s); return r;
}

function build3d() {
  const T = window.THREE; if (!T) return;
  const canvas = $('space'); let gl;
  try { gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' }); } catch { return; }
  gl.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, .1, 900), sun = new T.Vector3(-.78, .2, .6).normalize();
  const light = new T.DirectionalLight('#fff4e6', 1.5); light.position.copy(sun); scene.add(light, new T.AmbientLight('#5b74b8', .35));

  // Real stars, brightest biggest
  if (typeof STARS !== 'undefined') {
    const pos = [], col = [], siz = [], tint = ['#9fc0ff', '#c4d8ff', '#ffffff', '#fff3d6', '#ffe0ad', '#ffc994', '#ffb27d', '#ff9d6b', '#ff8d5c'].map(c => new T.Color(c));
    for (let i = 0; i < STARS.length; i += 4) {
      const ra = STARS[i] / 10 * Math.PI / 180, de = STARS[i + 1] / 10 * Math.PI / 180, m = STARS[i + 2] / 10, k = tint[clamp(STARS[i + 3], 0, 8)], b = clamp(1.15 - m * .15, .16, 1);
      pos.push(400 * Math.cos(de) * Math.cos(ra), 400 * Math.sin(de), 400 * Math.cos(de) * Math.sin(ra)); col.push(k.r * b, k.g * b, k.b * b); siz.push(clamp(5.2 - m * .72, 1.1, 6.5));
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('siz', new T.Float32BufferAttribute(siz, 1));
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { px: { value: gl.getPixelRatio() } },
      vertexShader: 'attribute float siz;attribute vec3 color;varying vec3 c;uniform float px;void main(){c=color;gl_PointSize=siz*px;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*smoothstep(1.,.15,d),1.);}' });
    const stars = new T.Points(g, m); stars.rotation.z = .41; scene.add(stars);
  }

  const noise = (seed => { const r = hash(seed), g = Float32Array.from({ length: 65536 }, r); const at = (x, y, w) => g[(((y & 255) << 8) + ((x % w + w) % w)) & 65535]; const e = f => f * f * (3 - 2 * f);
    return (x, y, w) => { const i = Math.floor(x), j = Math.floor(y), u = e(x - i), v = e(y - j); return (at(i, j, w) * (1 - u) + at(i + 1, j, w) * u) * (1 - v) + (at(i, j + 1, w) * (1 - u) + at(i + 1, j + 1, w) * u) * v; }; })('sky');
  const cloth = (x, y, base) => { let s = 0, a = .5, w = base; for (let o = 0; o < 5; o++) { s += a * noise(x * w, y * w / 2 + o * 17, w); a *= .5; w *= 2; } return s; };
  const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const tx = new T.CanvasTexture(c); tx.anisotropy = 4; tx.wrapS = T.RepeatWrapping; return tx; };

  // Earth, painted from the same land outlines as the Eclipse Calendar
  const ground = new Path2D();
  const EW = 2048, EH = 1024;
  for (const poly of window.LAND || []) for (const ring of poly) { let x = 0, y = 0; for (let i = 0; i < ring.length; i += 2) { x += ring[i]; y += ring[i + 1]; ground[i ? 'lineTo' : 'moveTo']((x / 100 + 180) / 360 * EW, (90 - y / 100) / 180 * EH); } ground.closePath(); }
  const day = paint(EW, EH, (c, w, h) => {
    let g = c.createLinearGradient(0, 0, 0, h); for (const [p, k] of [[0, '#7fa9c9'], [.14, '#1f5f9d'], [.35, '#0f4690'], [.5, '#0e55a3'], [.68, '#0e4389'], [.88, '#2c6da6'], [1, '#a9c9dd']]) g.addColorStop(p, k);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.save(); c.shadowColor = '#4fb3d8'; c.shadowBlur = 9; c.fillStyle = '#3d9cc4'; c.fill(ground, 'evenodd'); c.restore();
    g = c.createLinearGradient(0, 0, 0, h); for (const [p, k] of [[0, '#fff'], [.1, '#eef4f7'], [.17, '#8d9a80'], [.25, '#4f7048'], [.31, '#6d8a4a'], [.36, '#b89c62'], [.42, '#d0ad6d'], [.46, '#6f8f43'], [.5, '#2f7238'], [.56, '#3d7a3c'], [.62, '#a98f56'], [.68, '#8d8a4e'], [.76, '#5a7a48'], [.83, '#eef4f7'], [1, '#fff']]) g.addColorStop(p, k);
    c.save(); c.clip(ground, 'evenodd'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const r = hash('soil'); for (let i = 0; i < 2600; i++) { c.fillStyle = r() < .5 ? '#1d3a1c22' : '#f3dca51f'; c.beginPath(); c.ellipse(r() * w, r() * h, 6 + r() * 38, 4 + r() * 16, r() * 3, 0, 7); c.fill(); }
    c.restore();
  });
  const night = paint(EW, EH, (c, w, h) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#0a1220'; c.fill(ground, 'evenodd'); c.globalCompositeOperation = 'lighter';
    for (const list of Object.values(window.TOWNS || {})) for (let i = 0; i < list.length; i += 3) { const x = (list[i + 2] / 20 + 180) / 360 * w, y = (90 - list[i + 1] / 20) / 180 * h, big = i < 24 ? 1 : .55; c.fillStyle = `rgba(255,190,105,${.75 * big})`; c.fillRect(x - 1, y - 1, 2, 2); c.fillStyle = `rgba(255,160,70,${.16 * big})`; c.beginPath(); c.arc(x, y, 5 * big, 0, 7); c.fill(); }
  });
  const cloud = paint(1024, 512, (c, w, h) => { const d = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const wob = cloth(x / w, y / h, 4) * .22, n = cloth((x / w + wob) % 1, y / h + wob * .6, 16), wisp = cloth((x / w + wob * 1.6) % 1, y / h, 64); d.data.set([255, 255, 255, 255 * clamp((n * .72 + wisp * .3 - .545) * 5.5, 0, .9)], (y * w + x) * 4); } c.putImageData(d, 0, 0); });
  // Deep blue behind everything, brightest around the Earth
  const backdrop = document.createElement('canvas'), dusk = () => { backdrop.width = 256; backdrop.height = 160; const c = backdrop.getContext('2d'), wide = W > 820, g = c.createRadialGradient(256 * (wide ? .67 : .5), 160 * (wide ? .43 : .57), 0, 256 * (wide ? .67 : .5), 160 * .5, 190); g.addColorStop(0, '#122350'); g.addColorStop(.45, '#0a1230'); g.addColorStop(1, '#05070f'); c.fillStyle = g; c.fillRect(0, 0, 256, 160); scene.background?.dispose(); scene.background = new T.CanvasTexture(backdrop); };
  const globe = new T.Group(), ball = new T.SphereGeometry(EARTH, 96, 64);
  const vs = 'varying vec2 u;varying vec3 n,w;void main(){u=uv;n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}';
  const drift = { value: 0 };
  globe.add(new T.Mesh(ball, new T.ShaderMaterial({ uniforms: { day: { value: day }, night: { value: night }, cloud: { value: cloud }, sun: { value: sun }, drift }, vertexShader: vs,
    fragmentShader: `varying vec2 u;varying vec3 n,w;uniform sampler2D day,night,cloud;uniform vec3 sun;uniform float drift;
    void main(){vec3 v=normalize(cameraPosition-w);float d=dot(n,sun),lit=smoothstep(-.12,.35,d);vec3 a=texture2D(day,u).rgb;float cl=texture2D(cloud,u+vec2(drift,0.)).a,sh=texture2D(cloud,u+vec2(drift+.004,.004)).a;
    float sea=smoothstep(.08,.3,a.b-a.r);float gl=pow(max(dot(reflect(-sun,n),v),0.),28.)*sea*.7;
    vec3 c=mix(a*(1.-.35*sh),vec3(1.),cl*.88)*(.12+1.05*max(d,0.))*lit+gl*lit*(1.-cl)*vec3(1.,.93,.8);
    c+=texture2D(night,u).rgb*(1.-smoothstep(-.18,.12,d))*(1.-cl*.6)*1.5;
    float rim=pow(1.-max(dot(n,v),0.),2.6);c+=vec3(.32,.62,1.)*rim*(.12+lit)*.95;
    c+=vec3(1.,.45,.2)*smoothstep(.16,0.,abs(d))*.07;gl_FragColor=vec4(c,1.);}` })));
  scene.add(globe);
  scene.add(new T.Mesh(new T.SphereGeometry(EARTH * 1.16, 64, 48), new T.ShaderMaterial({ transparent: true, side: T.BackSide, depthWrite: false, blending: T.AdditiveBlending, uniforms: { sun: { value: sun } }, vertexShader: vs,
    fragmentShader: 'varying vec3 n,w;uniform vec3 sun;void main(){vec3 v=normalize(cameraPosition-w);float f=pow(clamp(-dot(n,v)*1.9,0.,1.),3.2);gl_FragColor=vec4(vec3(.3,.6,1.)*f*(.1+smoothstep(-.3,.6,dot(n,sun))),1.);}' })));

  // The Moon, with craters
  const moonSkin = paint(512, 256, (c, w, h) => { const d = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = 120 + 105 * cloth(x / w, y / h, 4) + 18 * cloth(x / w, y / h, 32); d.data.set([k, k * .985, k * .95, 255], (y * w + x) * 4); } c.putImageData(d, 0, 0);
    const r = hash('moon'); for (let i = 0; i < 190; i++) { const x = r() * w, y = h * (.1 + r() * .8), s = 1 + r() ** 3 * 11; c.fillStyle = '#0000001c'; c.beginPath(); c.arc(x, y, s, 0, 7); c.fill(); c.strokeStyle = '#ffffff2e'; c.stroke(); } });
  const moon = new T.Mesh(new T.SphereGeometry(.52, 40, 28), new T.MeshLambertMaterial({ map: moonSkin })); scene.add(moon);

  const ring = (moons, dash, op) => { const p = Array.from({ length: 241 }, (_, i) => new T.Vector3(Math.cos(i / 240 * 6.2832) * S(moons), 0, Math.sin(i / 240 * 6.2832) * S(moons))); const g = new T.BufferGeometry().setFromPoints(p); const l = new T.Line(g, dash ? new T.LineDashedMaterial({ color: '#cdd9f5', transparent: true, opacity: op, dashSize: .35, gapSize: .3 }) : new T.LineBasicMaterial({ color: '#7f93c8', transparent: true, opacity: op })); if (dash) l.computeLineDistances(); scene.add(l); };
  ring(1, true, .6); ring(3, false, .2); ring(10, false, .22);

  // Lumpy rocks: five shapes shared by every asteroid
  const shapes = [0, 1, 2, 3, 4].map(k => { const g = new T.IcosahedronGeometry(1, 5), p = g.attributes.position, v = new T.Vector3(), r = hash('rock' + k), w = Array.from({ length: 7 }, () => [new T.Vector3(r() - .5, r() - .5, r() - .5).normalize(), .1 + r() * .26, .5 + r() * .4]), sq = [1, .72 + r() * .2, .78 + r() * .2];
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let m = 1; for (const [d, a, s] of w) { const q = v.dot(d); m += q > s ? -a * (q - s) / (1 - s) : 0; } m += .06 * Math.sin(v.x * 9 + k) * Math.sin(v.y * 8) + .035 * Math.sin(v.z * 19 + v.x * 13 + k); p.setXYZ(i, v.x * m * sq[0], v.y * m * sq[1], v.z * m * sq[2]); } g.computeVertexNormals(); return g; });
  const stone = new T.MeshStandardMaterial({ color: '#a59488', roughness: 1, flatShading: true }), hot = new T.MeshStandardMaterial({ color: '#e0a183', roughness: 1, flatShading: true, emissive: '#7a2f14', emissiveIntensity: .55 });
  const halo = new T.Sprite(new T.SpriteMaterial({ map: paint(128, 128, c => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#ffb08ecc'); g.addColorStop(.35, '#ff9d7640'); g.addColorStop(1, '#ff9d7600'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }), transparent: true, depthWrite: false, blending: T.AdditiveBlending })); scene.add(halo);
  const STEPS = 160;
  const track = (col, op) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(STEPS * 3), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(STEPS * 3), 3)); const l = new T.Line(g, new T.LineBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); l.frustumCulled = false; l.tint = new T.Color(col).multiplyScalar(op); return l; };
  const pole = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]), new T.LineDashedMaterial({ color: CORAL, transparent: true, opacity: .8, dashSize: .22, gapSize: .16 })); pole.frustumCulled = false; scene.add(pole);

  const v = new T.Vector3(), q = new T.Vector3();
  function load() { items.forEach((a, i) => {
    a.mesh = new T.Mesh(shapes[i % 5], stone); a.r = clamp(.1 + .11 * Math.log2((mid(a) || 6) / 2), .13, .85); a.mesh.scale.setScalar(a.r); const r = hash(a.des); a.spin = [r() - .5, r() - .5]; a.mesh.rotation.set(r() * 6, r() * 6, 0);
    a.line = track('#7f9be0', .42); a.span = Math.sqrt(Math.max(0, REACH * REACH - a.moons * a.moons)) / a.perDay * DAY;
    const p = a.line.geometry.attributes.position; for (let k = 0; k < STEPS; k++) { const f = k / (STEPS - 1) * 2 - 1; where(a, a.ms + Math.sign(f) * f * f * a.span, v); p.setXYZ(k, v.x, v.y, v.z); }
    scene.add(a.mesh, a.line);
  }); }
  function shade(a) { // the trail behind is bright, the road ahead is faint
    const c = a.line.geometry.attributes.color, on = a === pick, k0 = on ? [1, .56, .38] : [.36, .45, .74];
    for (let k = 0; k < STEPS; k++) { const f = k / (STEPS - 1) * 2 - 1, ms = a.ms + Math.sign(f) * f * f * a.span, past = (t - ms) / DAY, edge = 1 - Math.abs(f) ** 3; const b = edge * (past >= 0 ? (on ? .95 : .55) * Math.exp(-past * (on ? .25 : 1)) + (on ? .12 : 0) : on ? .34 : .06); c.setXYZ(k, k0[0] * b, k0[1] * b, k0[2] * b); }
    c.needsUpdate = true;
  }

  const eye = { yaw: -.2, pitch: .4, goal: null, sun: 0, dist: 30, want: 30, turn: 0 }; let W = 1, H = 1, onScreen = true;
  function fit() { W = canvas.clientWidth; H = canvas.clientHeight; gl.setSize(W, H, false); cam.aspect = W / H; const wide = W > 820; cam.setViewOffset(W, H, W / 2 - W * (wide ? .67 : .5), H / 2 - H * (wide ? .43 : .57), W, H); dusk(); if (pick) frameFor(pick); }
  frameFor = a => { const s = clamp(S(Math.max(a.moons, .55)) * 1.12, 6.6, 28), wide = W > 820; eye.want = s / Math.tan(cam.fov * Math.PI / 360) / Math.min(wide ? .8 : 1, (W / H) * (wide ? .62 : .98)); eye.want = clamp(eye.want, 15, 150);
    // Turn so the chosen one is beyond the Earth and to the right, where nothing covers it. The sunlight comes along, so Earth keeps its daylight side to us.
    where(a, live && Math.abs(a.ms - t) < 2 * DAY ? t : a.ms, v); let to = Math.atan2(v.x, v.z) - (wide ? 2.15 : 2.5); to += Math.round((eye.yaw - to) / 6.2832) * 6.2832; if (eye.goal === null) eye.yaw = eye.sun = to; eye.goal = to; };
  const tags = {}; function tag(id, text, p, cls, dy) { let e = tags[id]; if (!e) { e = tags[id] = document.createElement('span'); if (cls) e.className = cls; $('tags').append(e); } if (e.textContent !== text) e.textContent = text; q.copy(p).project(cam); const x = (q.x + 1) / 2 * W, y = (1 - q.y) / 2 * H; e.hidden = q.z > 1 || x < -40 || x > W + 40; const half = e.offsetWidth / 2; e.style.transform = `translate(${clamp(x, half + 10, W - half - 10) - half}px,${y + dy}px)`; }
  const unit = () => H / (2 * Math.tan(cam.fov * Math.PI / 360));

  function draw(dt) {
    drift.value += dt * .0006;
    // Earth as it is this minute: the Sun is overhead at the right longitude and tilt
    const now = new Date(), hrs = now.getUTCHours() + now.getUTCMinutes() / 60, lon = (12 - hrs) * 15 * Math.PI / 180, doy = (now - Date.UTC(now.getUTCFullYear(), 0, 1)) / DAY, dec = -.409 * Math.cos(6.2832 * (doy + 10) / 365.25);
    const flat = Math.atan2(-sun.z, sun.x); globe.rotation.set(0, 0, 0); globe.quaternion.setFromAxisAngle(v.set(-sun.z, 0, sun.x).normalize(), Math.asin(sun.y) - dec).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), flat - lon));
    const mo = 2.2 + (t - Date.UTC(2026, 0, 1)) / DAY / 27.32 * 6.2832; moon.position.set(Math.cos(mo) * S(1), .35 * Math.sin(mo * 1.02), -Math.sin(mo) * S(1)); moon.rotation.y = mo;
    if (eye.goal !== null) { const f = calm ? 1 : Math.min(1, dt * 1.8), d = eye.goal - eye.sun; eye.sun += d * f; if (!eye.held) eye.yaw += d * f; sun.set(Math.sin(eye.sun - .78) * .96, .26, Math.cos(eye.sun - .78) * .96).normalize(); light.position.copy(sun); }
    if (!eye.held && !calm) eye.yaw += dt * .014 * Math.cos(performance.now() / 14000); eye.yaw += eye.turn; eye.turn *= .92;
    eye.dist += (eye.want * zoom - eye.dist) * (calm ? 1 : Math.min(1, dt * 2.4));
    cam.position.set(Math.sin(eye.yaw) * Math.cos(eye.pitch), Math.sin(eye.pitch), Math.cos(eye.yaw) * Math.cos(eye.pitch)).multiplyScalar(eye.dist); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    let any = false;
    for (const a of items) {
      const m = where(a, t, v), on = a === pick, near = m < REACH && (a.moons < 10.5);
      a.mesh.visible = near; a.line.visible = near || on; if (!a.line.visible) continue;
      a.mesh.position.copy(v); a.mesh.material = on ? hot : stone; const min = (on ? 5.5 : 2.6) * v.distanceTo(cam.position) / unit(); a.mesh.scale.setScalar(Math.max(a.r, min)); a.mesh.rotation.x += a.spin[0] * dt; a.mesh.rotation.y += a.spin[1] * dt; shade(a);
      if (on) { any = near; if (near) { halo.position.copy(v); halo.scale.setScalar(Math.max(a.r, min) * 7); pole.geometry.setFromPoints([q.set(0, 0, 0).clone(), v.clone()]); pole.computeLineDistances(); tag('pick', a.name, v, 'pick', 16); } }
    }
    halo.visible = pole.visible = any; if (tags.pick && !any) tags.pick.hidden = true;
    tag('moon', 'Moon', moon.position, '', 12); tag('ten', '10 Moons away', v.set(Math.sin(eye.yaw + .5) * S(10), 0, Math.cos(eye.yaw + .5) * S(10)), '', 2);
    if (any && tags.pick) { const a = tags.pick.getBoundingClientRect(); for (const k of ['moon', 'ten']) { const b = tags[k].getBoundingClientRect(); if (b.left < a.right + 6 && b.right > a.left - 6 && b.top < a.bottom && b.bottom > a.top) tags[k].hidden = true; } }
    if ((1 - q.y) / 2 * H > H - 230) tags.ten.hidden = true;
    gl.render(scene, cam);
  }
  let zoom = 1; $('zin').onclick = () => { zoom = clamp(zoom / 1.35, .3, 2.2); }; $('zout').onclick = () => { zoom = clamp(zoom * 1.35, .3, 2.2); };
  let px, py, moved;
  canvas.onpointerdown = e => { eye.held = true; px = e.clientX; py = e.clientY; moved = 0; canvas.classList.add('held'); canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => { if (!eye.held) return; const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY; moved += Math.abs(dx) + Math.abs(dy); eye.yaw -= dx * .006; eye.pitch = clamp(eye.pitch + dy * .005, -.2, 1.35); };
  canvas.onpointerup = canvas.onpointercancel = e => { eye.held = false; canvas.classList.remove('held'); if (e.type !== 'pointerup' || moved > 6) return; const b = canvas.getBoundingClientRect(); let best = 34, hit;
    for (const a of items) if (a.mesh.visible) { q.copy(a.mesh.position).project(cam); const d = Math.hypot((q.x + 1) / 2 * W - (e.clientX - b.left), (1 - q.y) / 2 * H - (e.clientY - b.top)); if (d < best) { best = d; hit = a; } } if (hit) choose(hit, true); };
  canvas.onkeydown = e => { const k = { ArrowLeft: -.05, ArrowRight: .05 }[e.key]; if (k) { eye.turn += k; e.preventDefault(); } };
  new ResizeObserver(fit).observe(canvas); new IntersectionObserver(e => { onScreen = e[0].isIntersecting; }).observe(canvas); fit();
  view = { load, draw, get on() { return onScreen; } };
}

/* ---------- the timeline ---------- */
function sheet(c) { const r = Math.min(devicePixelRatio, 2), w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); } const g = c.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); return [g, w, h]; }
const FONT = 'px "Instrument Sans",system-ui,sans-serif';
const xOf = (ms, w) => 8 + (ms - first) / (last - first) * (w - 16);
function strip() {
  const [g, w, h] = sheet($('strip')); if (!w) return;
  g.lineWidth = 1; g.lineJoin = 'round';
  const base = h - 26, top = 24, y = m => base - (1 - Math.sqrt(clamp(m, .02, 10) / 10)) * (base - top), n = xOf(Date.now(), w);
  g.fillStyle = '#ffffff0d'; g.fillRect(n, top - 6, w - 8 - n, base - top + 6);
  g.strokeStyle = '#ffffff55'; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(8, y(1)); g.lineTo(w - 8, y(1)); g.stroke(); g.setLineDash([]);
  g.strokeStyle = '#ffffff40'; g.beginPath(); g.moveTo(8, base + .5); g.lineTo(w - 8, base + .5); g.stroke();
  for (const a of items) { const x = xOf(a.ms, w), on = a === pick, r = clamp(1.4 + Math.log2((mid(a) || 5) / 2) * .8, 1.8, 7); g.strokeStyle = on ? CORAL : a.ms < Date.now() ? '#5f6d92' : '#8cb4ef'; g.fillStyle = g.strokeStyle; g.lineWidth = on ? 2 : 1; g.globalAlpha = on ? 1 : .8; g.beginPath(); g.moveTo(x, base); g.lineTo(x, y(a.moons)); g.stroke(); g.beginPath(); g.arc(x, y(a.moons), on ? r + 1.5 : r, 0, 7); g.fill(); }
  g.globalAlpha = 1; g.lineWidth = 1; g.font = '600 13' + FONT; g.fillStyle = '#c4cfe8'; g.textAlign = 'right'; g.lineWidth = 4; g.strokeStyle = '#05070f'; g.strokeText('Moon’s distance', w - 10, y(1) - 5); g.fillText('Moon’s distance', w - 10, y(1) - 5);
  const X = clamp(xOf(t, w), 8, w - 8), lab = live ? 'Now' : date(t, { day: 'numeric', month: 'short' }); g.font = '700 13' + FONT; const lw = g.measureText(lab).width + 14, lx = clamp(X - lw / 2, 0, w - lw);
  g.font = '500 13' + FONT; g.textAlign = 'center'; g.fillStyle = '#aab6d2'; const gap = w < 600 ? 14 : 7; for (let d = 0; d <= 60; d += gap) { const x = xOf(Date.now() + d * DAY, w), s = d ? date(Date.now() + d * DAY, { day: 'numeric', month: 'short' }) : 'Today', hw = g.measureText(s).width / 2; if (x + hw > w || Math.abs(x - (lx + lw / 2)) < hw + lw / 2 + 4) continue; g.fillText(s, Math.max(x, hw), h - 8); }
  g.fillStyle = '#fff'; g.fillRect(X - 1, 6, 2, base - 4); g.beginPath(); g.roundRect ? g.roundRect(lx, h - 23, lw, 21, 3) : g.rect(lx, h - 23, lw, 21); g.fill(); g.fillStyle = '#05070f'; g.font = '700 13' + FONT; g.fillText(lab, lx + lw / 2, h - 8);
}
const follow = () => { const a = items.find(x => x.ms >= t - .12 * DAY) || items[items.length - 1]; if (a && a !== pick) choose(a); };
const s = $('strip'); let dragging = false;
const seek = e => { const b = s.getBoundingClientRect(); t = clamp(first + (e.clientX - b.left - 8) / (b.width - 16) * (last - first), first, last); live = false; glide = null; follow(); strip(); controls(); };
s.onpointerdown = e => { if (!items.length) return; dragging = true; stop(); s.setPointerCapture(e.pointerId); seek(e); }; s.onpointermove = e => dragging && seek(e);
s.onpointerup = s.onpointercancel = e => { if (!dragging) return; dragging = false; if (e.type !== 'pointerup') return; const w = s.clientWidth, near = items.reduce((b, a) => Math.abs(a.ms - t) < Math.abs(b.ms - t) ? a : b); if (Math.abs(xOf(near.ms, w) - xOf(t, w)) < 12) choose(near, true); };
s.onkeydown = e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d || !items.length) return; e.preventDefault(); choose(items[clamp(items.indexOf(pick) + d, 0, items.length - 1)], true); controls(); };
function controls() { $('now').hidden = live; $('play').textContent = playing ? 'Pause' : 'Play 60 days'; $('play').setAttribute('aria-pressed', playing); $('say').setAttribute('aria-live', playing ? 'off' : 'polite'); const i = items.indexOf(pick); s.setAttribute('aria-valuemax', Math.max(0, items.length - 1)); s.setAttribute('aria-valuenow', Math.max(0, i)); if (pick) s.setAttribute('aria-valuetext', `${pick.name}, ${date(pick.ms, { day: 'numeric', month: 'long' })}`); }
function stop() { playing = false; controls(); }
$('play').onclick = () => { if (!items.length) return; playing = !playing; if (playing) { live = false; glide = null; if (t > last - DAY || t < Date.now() - DAY) t = Date.now(); } controls(); };
$('now').onclick = () => { stop(); live = true; glide = null; t = Date.now(); choose(upcoming()[0] || pick); controls(); };

/* ---------- to scale, on O'Connell Street ---------- */
let shown = 0;
const cv = $('size');
function sizeWords() { if (!compare || !mid(compare)) return; $('sizeText').textContent = `${compare.name} is ${size(compare)}. ` + (compare.measured ? 'It’s drawn beside things you know, all to the same scale.' : 'The solid rock is the smallest it could be and the outline is the biggest, beside things you know at the same scale.'); if (calm || !shown) shown = compare.max_m; drawSize(); }
function lump(g, x, y, r, seed) { const k = hash(seed), p = Array.from({ length: 14 }, () => .84 + k() * .16); g.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * 6.2832, b = (i + .5) / 14 * 6.2832, m = p[i % 14], n = (m + p[(i + 1) % 14]) / 2; if (!i) { const z = (p[13] + p[0]) / 2, c = -.5 / 14 * 6.2832; g.moveTo(x + Math.cos(c) * r * z, y + Math.sin(c) * r * z); } g.quadraticCurveTo(x + Math.cos(a) * r * m * 1.05, y + Math.sin(a) * r * m * 1.05, x + Math.cos(b) * r * n, y + Math.sin(b) * r * n); } g.closePath(); }
function drawSize() {
  const [g, w, h] = sheet(cv); if (!w || !compare || !shown) return;
  const D = shown, low = compare.min_m / compare.max_m * D, big = D > 32, floor = h - 40, narrow = w < 600;
  const need = big ? D * 1.25 + 100 + D * .2 : (narrow ? 15 : 24) + D * 1.5, tall = Math.max(D, big ? 126 : 5.4), k = Math.min(w / need, (floor - 26) / tall), spread = 11 + D + (big ? 150 : 14), ox = Math.max(14, (w - spread * k) / 2), X = m => ox + m * k;
  let sky = g.createLinearGradient(0, 0, 0, floor); sky.addColorStop(0, '#05070f'); sky.addColorStop(1, '#1d2547'); g.fillStyle = sky; g.fillRect(0, 0, w, floor);
  const r = hash('stars'); g.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { g.globalAlpha = .2 + r() * .5; g.fillRect(r() * w, r() * floor * .8, 1.4, 1.4); } g.globalAlpha = 1;
  // Georgian rooftops, 14 m tall
  const b = hash('street'); g.fillStyle = '#121833'; for (let x = -4 - ox / k; X(x) < w; ) { const bw = 7 + b() * 4, bh = 12 + b() * 5; g.fillStyle = '#121833'; g.fillRect(X(x), floor - bh * k, bw * k + 1, bh * k); g.fillRect(X(x + 1), floor - (bh + 1.6) * k, 1.3 * k, 1.7 * k); if (k > 1.6) for (let c = 0; c < 3; c++) for (let f = 0; f < 4; f++) { g.fillStyle = b() < .32 ? '#ffcf8a70' : '#0a0f22'; g.fillRect(X(x + 1 + c * (bw - 2) / 3), floor - (3 + f * 2.7) * k, 1.1 * k, 1.6 * k); } x += bw; }
  g.fillStyle = '#0a0e1d'; g.fillRect(0, floor, w, h - floor); g.fillStyle = '#ffffff30'; g.fillRect(0, floor, w, 1);
  const labels = [], name = (s, x, c) => labels.push([s, x, c]);
  // person
  const man = (x) => { const u = k * 1.75; g.fillStyle = '#fff'; g.beginPath(); g.arc(X(x), floor - u * .9, u * .1, 0, 7); g.fill(); g.beginPath(); g.moveTo(X(x) - u * .14, floor - u * .76); g.lineTo(X(x) + u * .14, floor - u * .76); g.lineTo(X(x) + u * .1, floor); g.lineTo(X(x) + u * .02, floor); g.lineTo(X(x), floor - u * .4); g.lineTo(X(x) - u * .02, floor); g.lineTo(X(x) - u * .1, floor); g.fill(); }; man(.8);
  // double-decker, 11 m
  const bx = 2.2, L = 11, hh = 4.35; g.fillStyle = '#f2c230'; g.beginPath(); g.roundRect ? g.roundRect(X(bx), floor - (hh + .35) * k, L * k, hh * k, .5 * k) : g.rect(X(bx), floor - (hh + .35) * k, L * k, hh * k); g.fill(); g.fillStyle = '#1b4f9c'; g.fillRect(X(bx), floor - 1.35 * k, L * k, .95 * k); g.fillStyle = '#ffe9b8'; g.fillRect(X(bx + .4), floor - 4.2 * k, (L - .8) * k, .95 * k); g.fillRect(X(bx + .4), floor - 2.6 * k, (L - 2.4) * k, .95 * k); g.fillStyle = '#0c1020'; for (const q of [2, 8.6]) { g.beginPath(); g.arc(X(bx + q), floor - .5 * k, .5 * k, 0, 7); g.fill(); }
  name(big && k * 11 < 70 ? 'Bus' : 'Bus, 11 m', X(bx + L / 2), '#f6d67a');
  // the rock, resting on the street
  const rx = bx + L + 1.5 + D / 2, cx = X(rx), R = D / 2 * k, rl = low / 2 * k;
  if (!compare.measured) { lump(g, cx, floor - R * .97, R, compare.des); g.fillStyle = '#ff9d7622'; g.fill(); g.setLineDash([5, 5]); g.strokeStyle = CORAL; g.lineWidth = 1.5; g.stroke(); g.setLineDash([]); }
  lump(g, cx, floor - rl * .97, rl, compare.des); const gr = g.createRadialGradient(cx - rl * .4, floor - rl * 1.5, rl * .1, cx, floor - rl, rl * 1.25); gr.addColorStop(0, '#f0d5c4'); gr.addColorStop(.45, '#a07d6c'); gr.addColorStop(1, '#2b1f22'); g.fillStyle = gr; g.fill();
  g.save(); g.clip(); const cr = hash(compare.des + 'c'); for (let i = 0; i < 16; i++) { const a = cr() * 6.28, d = Math.sqrt(cr()) * rl * .85, s = rl * (.04 + cr() * .13), x = cx + Math.cos(a) * d, y = floor - rl + Math.sin(a) * d; g.fillStyle = '#1c121455'; g.beginPath(); g.ellipse(x, y, s, s * .8, 0, 0, 7); g.fill(); g.strokeStyle = '#ffe3d233'; g.lineWidth = 1; g.beginPath(); g.arc(x, y, s, .2, 2.4); g.stroke(); } g.restore();
  name(compare.name, cx, CORAL);
  // jumbo, 71 m, and the Spire, 120 m
  const jx = rx + D / 2 + 3, J = 71; if (X(jx) < w) { const P = (x, y) => [X(jx + x), floor - y * k]; g.fillStyle = '#dfe7f7'; g.beginPath(); g.moveTo(...P(0, 6)); g.quadraticCurveTo(...P(3, 11), ...P(12, 11.2)); g.quadraticCurveTo(...P(18, 11), ...P(24, 9.6)); g.lineTo(...P(56, 9.4)); g.lineTo(...P(66, 19)); g.lineTo(...P(71, 19)); g.lineTo(...P(66.5, 8)); g.quadraticCurveTo(...P(58, 3.6), ...P(46, 3)); g.lineTo(...P(8, 3)); g.quadraticCurveTo(...P(1, 3.2), ...P(0, 6)); g.fill(); g.fillStyle = '#9fb0d4'; g.beginPath(); g.moveTo(...P(25, 5)); g.lineTo(...P(48, 7.6)); g.lineTo(...P(50, 7.4)); g.lineTo(...P(37, 4)); g.fill(); g.fillStyle = '#7185b2'; for (const q of [28, 36]) { g.beginPath(); g.ellipse(X(jx + q), floor - 3.2 * k, 2.6 * k, 1.3 * k, 0, 0, 7); g.fill(); } g.fillStyle = '#0c1020'; for (const q of [10, 36, 40]) { g.beginPath(); g.arc(X(jx + q), floor - .9 * k, .9 * k, 0, 7); g.fill(); } if (X(jx + J / 2) < w - 40) name('Jumbo jet, 71 m', X(jx + J / 2), '#c9d6f2'); }
  const sx = jx + J + 34; if (X(sx) < w - 6 && big) { const sg = g.createLinearGradient(X(sx) - 1.5 * k, 0, X(sx) + 1.5 * k, 0); sg.addColorStop(0, '#fff'); sg.addColorStop(1, '#7f8cb0'); g.fillStyle = sg; g.beginPath(); g.moveTo(X(sx) - Math.max(1.5, 1.5 * k), floor); g.lineTo(X(sx) - .5, floor - 121 * k); g.lineTo(X(sx) + .5, floor - 121 * k); g.lineTo(X(sx) + Math.max(1.5, 1.5 * k), floor); g.fill(); g.font = '650 14' + FONT; g.textAlign = 'left'; const st = 'The Spire, 121 m', left = X(sx) + 10 + g.measureText(st).width > w; g.textAlign = left ? 'right' : 'left'; g.fillText(st, X(sx) + (left ? -10 : 10), Math.max(18, floor - 112 * k)); }
  // labels, dropped if they'd collide; the rock's always stays
  g.font = '650 14' + FONT; g.textAlign = 'center'; const used = []; labels.sort((a, b) => (b[2] === CORAL) - (a[2] === CORAL));
  for (const [q, x, c] of labels) { const hw = g.measureText(q).width / 2, p = clamp(x, hw + 6, w - hw - 6); if (used.some(u => Math.abs(u[0] - p) < u[1] + hw + 10)) continue; used.push([p, hw]); g.fillStyle = c; g.fillText(q, p, h - 14); }
}
$('p-next').onclick = () => { compare = upcoming()[0] || compare; sizeWords(); };
$('p-closest').onclick = () => { compare = [...upcoming()].filter(mid).sort((a, b) => a.moons - b.moons)[0] || compare; sizeWords(); };
$('p-biggest').onclick = () => { compare = [...items].sort((a, b) => (mid(b) || 0) - (mid(a) || 0))[0] || compare; sizeWords(); };

/* ---------- list ---------- */
function list() {
  const now = Date.now(), rows = items.filter(a => filter === 'past' ? a.ms < now : a.ms >= now && (filter === 'all' || (filter === 'moon' ? a.moons < 1 : mid(a) >= 50))), cut = innerWidth < 760 ? 8 : 12;
  if (filter === 'past') rows.reverse();
  const none = { moon: 'Nothing listed comes closer than the Moon. Very small ones are often found only a day or two ahead.', big: 'Nothing over 50 m passes this close in the next 60 days.', past: 'Nothing has passed in the last week.', all: 'No flybys listed.' };
  $('list').innerHTML = rows.slice(0, open ? rows.length : cut).map(a => { const d = clamp(8 + Math.log2((mid(a) || 5) / 1.5) * 4.4, 8, 42); return `<li><button type="button" data-id="${esc(a.id)}"><i style="width:${d}px;height:${d * .88}px"></i><span><b>${esc(a.name)}</b>${date(a.ms, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}<br>${a.moons < 1 ? num(a.moons * 100) + '% of the Moon’s distance' : num(a.moons, 1) + ' × the Moon’s distance'}, ${size(a)}${a.hazardous ? '. <em>Potentially hazardous</em>' : ''}</span></button></li>`; }).join('') || `<li class="lead">${none[filter]}</li>`;
  $('more').hidden = rows.length <= cut; $('more').textContent = open ? 'Show fewer' : `Show all ${rows.length}`;
  for (const b of document.querySelectorAll('[data-f]')) b.setAttribute('aria-pressed', b.dataset.f === filter);
  marks();
}
$('list').onclick = e => { const b = e.target.closest('button'); if (!b) return; choose(items.find(a => a.id === b.dataset.id), true); controls(); $('stage').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); };
for (const b of document.querySelectorAll('[data-f]')) b.onclick = () => { filter = b.dataset.f; open = false; if (items.length) list(); };
$('more').onclick = () => { open = !open; list(); };

/* ---------- Apophis, drawn at true scale ---------- */
function apophis() {
  const at = Date.UTC(2029, 3, 13, 21, 46), d = Math.ceil((at - Date.now()) / DAY); $('apoDays').textContent = d > 0 ? num(d) : 'Passed'; if (d <= 0) $('apoTitle').textContent = 'Apophis went by';
  const w = $('apoSvg').clientWidth; if (!w) return; const h = clamp(w * .3, 170, 300), k = (w - 40) / (384400 + 48000), x = 20 + 46000 * k, y = h / 2, geo = 42164 * k, ap = 38000 * k, small = w < 600;
  $('apoSvg').setAttribute('viewBox', `0 0 ${w} ${h}`);
  $('apoSvg').innerHTML = `<defs><radialGradient id="eg" cx=".32" cy=".3" r=".9"><stop offset="0" stop-color="#bfe3ff"/><stop offset=".45" stop-color="#2f7fd0"/><stop offset="1" stop-color="#0a2048"/></radialGradient></defs>
  <line x1="${x}" y1="${y}" x2="${w - 20}" y2="${y}" stroke="#ffffff30" stroke-dasharray="3 5"/><circle cx="${x}" cy="${y}" r="${geo}" fill="#ffffff08" stroke="#9fb4e6" stroke-dasharray="2 4"/>
  <path d="M${x + ap + h * .16} 0Q${x + ap * .94} ${y} ${x + ap + h * .1} ${h}" fill="none" stroke="${CORAL}" stroke-width="2"/><circle cx="${x + ap + h * .065}" cy="${y}" r="4" fill="${CORAL}"/>
  <circle cx="${x}" cy="${y}" r="${Math.max(3, 6371 * k)}" fill="url(#eg)"/><circle cx="${w - 20 - 1737 * k}" cy="${y}" r="${Math.max(2, 1737 * k)}" fill="#e4e6ea"/>
  <text x="${x + ap + h * .065 + 12}" y="${y - 12}" style="fill:${CORAL}">Apophis</text><text x="${w - 20}" y="${y - 14}" text-anchor="end">The Moon</text><text x="${small ? 4 : x}" y="${Math.min(h - 4, y + geo + 20)}" ${small ? '' : 'text-anchor="middle"'}>TV satellites</text><text x="${w - 20}" y="${h - 6}" text-anchor="end">Drawn to scale</text>`;
}

/* ---------- odds as dots ---------- */
let risk = null, chosen = 0;
function dots() {
  if (!risk) return; const o = risk.top[chosen], n = Math.round(1 / o.chance), [g, w, h] = sheet($('dots')); if (!w) return;
  const want = Math.min(n, w < 600 ? 6000 : 20000), cell = Math.sqrt(w * h / want), cols = Math.floor(w / cell), rows = Math.ceil(want / cols), sy = h / rows, hit = Math.floor(want * (.3 + hash(o.des)() * .4)), r = Math.max(.6, Math.min(cell, sy) * .3);
  g.fillStyle = '#5a6a94'; for (let i = 0; i < want; i++) if (i !== hit || n > want * 1.01) g.fillRect((i % cols + .5) * w / cols - r, (Math.floor(i / cols) + .5) * sy - r, r * 2, r * 2);
  if (n <= want * 1.01) { const x = clamp((hit % cols + .5) * w / cols, 14, w - 14), y = (Math.floor(hit / cols) + .5) * sy; const gl = g.createRadialGradient(x, y, 0, x, y, 26); gl.addColorStop(0, '#ff9d76'); gl.addColorStop(.2, '#ff9d7699'); gl.addColorStop(1, '#ff9d7600'); g.fillStyle = gl; g.fillRect(x - 26, y - 26, 52, 52); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, Math.max(3, r * 1.4), 0, 7); g.fill(); }
  const nice = Number(n.toPrecision(2)); $('odds').textContent = '1 in ' + num(nice);
  $('oddsText').innerHTML = `That’s the chance of <a href="https://cneos.jpl.nasa.gov/sentry/details.html#?des=${encodeURIComponent(o.des)}">${esc(o.name)}</a> hitting at some point in ${esc(o.years).replace('-', '–')}${o.size_m ? `. It’s about ${num(o.size_m)} m wide` : ''}. ` + (n <= want * 1.01 ? 'Every dot is one possible future. The bright one is the hit.' : `Here are ${num(want)} possible futures, and none is a hit. You’d need about ${num(Number((n / want).toPrecision(2)))} fields like this one to find it.`);
  for (const b of $('riskPicks').children) b.setAttribute('aria-pressed', +b.dataset.i === chosen);
}
function riskBoard(r) {
  risk = r; chosen = Math.max(0, r.top.findIndex(o => 1 / o.chance <= (innerWidth < 640 ? 6000 : 20000))); $('riskBox').hidden = false; const top = r.highest_torino;
  $('riskIntro').textContent = `${num(r.total)} known objects still have some chance of hitting Earth in the next century or so. Almost all of them drop off the list once their paths are pinned down. These are the most notable.`;
  $('riskPicks').innerHTML = r.top.map((o, i) => `<button type="button" data-i="${i}"><b>${esc(o.name)}</b><span>${o.size_m ? 'about ' + num(o.size_m) + ' m wide' : 'size unknown'}</span></button>`).join('');
  $('riskPicks').onclick = e => { const b = e.target.closest('button'); if (b) { chosen = +b.dataset.i; dots(); } };
  $('torino').innerHTML = Array.from({ length: 11 }, (_, i) => `<li${i === top ? ' class="on"' : ''}>${i}</li>`).join('');
  $('torinoText').textContent = top === 0 ? 'On the Torino danger scale, 10 means certain global catastrophe. Everything on the list today sits at 0, meaning no concern.' : top == null ? 'The Torino danger scale runs from 0, no concern, to 10, certain global catastrophe.' : `The highest on the list today is at ${top}. The Torino danger scale runs from 0, no concern, to 10, certain global catastrophe.`;
  dots();
}

/* ---------- start ---------- */
try { build3d(); } catch (e) { console.warn('3D view unavailable', e); view = null; }
if (!view) $('zin').hidden = $('zout').hidden = $('space').hidden = true;
apophis();
let before = performance.now(), second = 0;
function loop(now) {
  const dt = Math.min(.1, (now - before) / 1000); before = now;
  if (playing) { t += dt * 1.5 * DAY; if (t >= last) { t = last; stop(); } follow(); strip(); }
  else if (glide) { const f = Math.min(1, (now - glide.at) / 1400), e = 1 - (1 - f) ** 3; t = glide.from + (glide.to - glide.from) * e; if (f === 1) glide = null; strip(); }
  else if (live) t = Date.now();
  if (compare && shown && Math.abs(shown - compare.max_m) > .02 * compare.max_m) { shown *= (compare.max_m / shown) ** Math.min(1, dt * 5); drawSize(); }
  if (Math.floor(now / 1000) !== second) { second = Math.floor(now / 1000); const n = upcoming()[0]; if (n) { $('count').textContent = clock(n.ms - Date.now()); if (live && pick !== n) choose(n); } if (!(second % 60)) { words(); strip(); } }
  if (view?.on) view.draw(dt);
  requestAnimationFrame(loop);
}
const redraw = () => { strip(); drawSize(); apophis(); dots(); };
new ResizeObserver(redraw).observe(document.body); document.fonts?.ready.then(redraw);

fetch('data/space.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => {
  if (d.sample) { $('sample').hidden = false; $('sample').textContent = d.sample; }
  items = (d.approaches?.data || []).filter(a => a.km > 0 && a.kms > 0 && !isNaN(new Date(a.time))).map(a => ({ ...a, ms: +new Date(a.time), id: a.des + a.time })).sort((a, b) => a.ms - b.ms);
  items.forEach(aim); view?.load();
  if (items.length) {
    const n = upcoming(), c = [...n].sort((a, b) => a.moons - b.moons)[0];
    if (c) $('near').textContent = km(c); if (!n.length) $('nextLabel').textContent = 'No more listed';
    list(); choose(n[0] || items[items.length - 1]); controls();
  } else { $('say').textContent = 'All quiet.'; }
  if (d.next_big && new Date(d.next_big.data.time) > Date.now()) { const a = d.next_big.data; $('nextBig').hidden = false; $('nextBig').textContent = `The next asteroid over roughly 140 m to pass within ten Moons is ${a.name}, on ${date(new Date(a.time), { day: 'numeric', month: 'long', year: 'numeric' })}. It’s ${size(a)} and stays ${far(a.moons)}.`; }
  if (d.risk) riskBoard(d.risk.data);
  const times = ['approaches', 'next_big', 'risk'].map(k => d[k]?.updated).filter(Boolean).sort();
  if (times.length) $('updated').textContent = `Updated ${date(new Date(times[0]), { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.` + (Date.now() - new Date(times[0]) > 2 * DAY ? ' Newer data hasn’t arrived, so this may be out of date.' : '');
}).catch(e => { if (e) console.error(e); $('say').textContent = 'No flybys yet.'; $('why').textContent = 'The first data update hasn’t arrived. It runs twice a day.'; });
requestAnimationFrame(loop);
}
