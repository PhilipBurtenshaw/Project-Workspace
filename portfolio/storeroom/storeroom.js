// The storeroom: ten crates, a crane, and one laser line.
// Names, words and links come from the plain list in the page. The falls were worked out beforehand (falls-*.js).
import * as T from './three.min.js';
import { NAMES, SIZES, haul, PULL } from './crates.js?v=2';
import { EXHIBITS, LININGS } from './exhibits.js?v=2';

const $ = id => document.getElementById(id), root = document.documentElement, stage = $('stage'), canvas = $('room');
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const listed = [...document.querySelectorAll('#plain li a')].map(a => ({ href: a.getAttribute('href'), name: a.querySelector('b').textContent, what: a.querySelector('span').textContent }));
const items = NAMES.map(n => listed.find(i => i.name === n)).filter(Boolean);
for (const i of listed) if (!items.includes(i)) console.warn(i.name + ' has no crate yet: add it to crates.js, exhibits.js, then run bake.mjs');
items.forEach(i => i.id = i.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = t => (t = clamp(t), t * t * (3 - 2 * t)), out = t => 1 - (1 - clamp(t)) ** 3;

/* ---------- list or crates ---------- */
const sw = $('switch'); let started = false;
function view(v, keep) {
  if (v === 'crates') root.dataset.view = 'crates'; else delete root.dataset.view;
  sw.textContent = v === 'crates' ? 'Show as a list' : 'Show the crates';
  if (keep) try { localStorage.setItem('storeroom', v); } catch {}
  if (v === 'crates') started ? (resize(), wake()) : start().catch(e => { console.error(e); sw.hidden = true; view('list'); });
}
if (!('no3d' in root.dataset)) { sw.hidden = false; sw.onclick = () => view(root.dataset.view ? 'list' : 'crates', true); }

/* ---------- the scene ---------- */
let R, scene, cam, sunlight, sky, lamp, floor, crates = [], crane, stack, falls = {}, shape = '', need = true, running = false;
const LASER = { y: { value: .985 }, color: { value: new T.Color() }, on: { value: 1 }, px: { value: 1 } };
const dimAll = { value: 0 };

// Every surface shows the laser line where it crosses that height, and can be dimmed while a crate is open.
function lit(mat, dim = dimAll, wall = false) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { lY: LASER.y, lC: LASER.color, lOn: LASER.on, lPx: LASER.px, dim });
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vL;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\nvL=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vL;uniform float lY,lOn,lPx,dim;uniform vec3 lC;\nvoid main() {')
      .replace('#include <colorspace_fragment>', `gl_FragColor.rgb*=1.-.45*dim;
        vec3 fn=normalize(cross(dFdx(vL),dFdy(vL)));float off=abs(vL.y-lY),w=max(fwidth(vL.y),1e-5);
        float face=smoothstep(.25,.6,1.-abs(fn.y))*lOn*step(vL.x,lOn*40.-20.);
        float core=(1.-smoothstep(lPx*w*.8,lPx*w*1.7,off))*face,halo=exp(-off*off*160.)*.2*face;
        ${wall ? 'float la=clamp(core+halo,0.,1.);gl_FragColor=vec4(mix(gl_FragColor.rgb,lC,step(.001,la)*la/max(la+gl_FragColor.a,.001)),max(gl_FragColor.a,la));' : 'gl_FragColor.rgb=mix(gl_FragColor.rgb+lC*halo,lC,core);'}
        #include <colorspace_fragment>`);
  };
  mat.customProgramCacheKey = () => 'lit' + wall; return mat;
}

/* timber: one drawn texture, laid along the length of every board */
function timber() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 520; i++) {                                                   // the grain wraps left to right, so boards of any length join up
    const y = rnd() * 512, a = 2 + rnd() * 7, p = rnd() * 6.28, k = 1 + (rnd() * 2 | 0); g.strokeStyle = `rgba(${rnd() < .5 ? '120,72,24' : '160,110,55'},${.04 + rnd() * .13})`; g.lineWidth = .6 + rnd() * 2.2; g.beginPath();
    for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y + Math.sin(x / 1024 * 6.2832 * k + p) * a); g.stroke();
  }
  for (let i = 0; i < 5; i++) { const x = 100 + rnd() * 824, y = 60 + rnd() * 392; for (let r = 15; r > 0; r -= 2.5) { g.strokeStyle = `rgba(96,54,18,${.12 + (15 - r) * .016})`; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, y, r * 2.1, r, 0, 0, 7); g.stroke(); } }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

/* boards: many boxes joined into one shape, so a whole crate is drawn in one go */
const PLY = [.80, .655, .455], PINE = [.90, .765, .565], BOLT = [.16, .15, .14];
function boards(list, seed) {
  const P = [], N = [], U = [], C = [], I = []; let s = seed * 7919 + 1; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (const [x, y, z, w, h, d, tone] of list) {
    const g = new T.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, base = P.length / 3, dims = [w, h, d], du = rnd(), dv = rnd(), sh = tone === BOLT ? 1 : .93 + rnd() * .12;
    for (let i = 0; i < p.count; i++) {
      const v = [p.getX(i), p.getY(i), p.getZ(i)], nn = [n.getX(i), n.getY(i), n.getZ(i)], ax = nn.findIndex(k => Math.abs(k) > .5), [a, b] = [0, 1, 2].filter(k => k !== ax), long = dims[a] >= dims[b] ? [a, b] : [b, a];
      P.push(v[0] + x, v[1] + y, v[2] + z); N.push(...nn); U.push(v[long[0]] / 1.6 + du, v[long[1]] / .8 + dv); C.push(tone[0] * sh, tone[1] * sh, tone[2] * sh);
    }
    for (const i of g.index.array) I.push(base + i);
  }
  const g = new T.BufferGeometry(); const set = (k, a, n) => g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), n)); set('position', P, 3); set('normal', N, 3); set('uv', U, 2); set('color', C, 3); g.setIndex(I); return g;
}
const BT = .035, PT = .03, BW = .115;         // batten depth, panel depth, batten width
function shell([w, h, d]) {
  const a = [], W = w - 2 * BT, H = h - 2 * BT, D = d - 2 * BT;
  a.push([0, H / 2 - PT / 2, 0, W, PT, D, PLY], [0, -H / 2 + PT / 2, 0, W, PT, D, PLY], [0, 0, -D / 2 + PT / 2, W, H - 2 * PT, PT, PLY]);
  for (const s of [-1, 1]) {
    a.push([s * (W / 2 - PT / 2), 0, 0, PT, H - 2 * PT, D, PLY]);
    const x = s * (w - BT) / 2; for (const t of [-1, 1]) a.push([x, 0, t * (d - BW) / 2, BT, h, BW, PINE], [x, t * (h - BW) / 2, 0, BT, BW, d - 2 * BW, PINE]);
    a.push([x, 0, 0, BT, h - 2 * BW, BW, PINE]);
    const y = s * (h - BT) / 2; for (const t of [-1, 1]) a.push([0, y, t * (d - BW) / 2, w - 2 * BT, BT, BW, PINE], [t * (w - 2 * BT - BW) / 2, y, 0, BW, BT, d - 2 * BW, PINE]);
  }
  return a;
}
function door([w, h]) {                        // drawn from its hinge, along the bottom edge
  const W = w - 2 * BT, H = h - 2 * BT, a = [[0, H / 2, -BT - PT / 2, W, H, PT, PLY]], z = -BT / 2;
  for (const s of [-1, 1]) { a.push([s * (W - BW) / 2, H / 2, z, BW, H, BT, PINE], [0, H / 2 + s * (H - BW) / 2, z, W - 2 * BW, BW, BT, PINE]); for (const t of [-1, 1]) a.push([s * (W - BW) / 2, H / 2 + t * (H - BW) / 2, .004, .026, .026, .012, BOLT]); }
  return a;
}

/* names, sprayed through a stencil: letters with a hole in them need a bridge to hold the middle in */
function stencil(name, w, h, k) {
  const px = 300, c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px); const g = c.getContext('2d'); g.fillStyle = '#1d1814'; g.textBaseline = 'alphabetic';
  const words = name.toUpperCase().split(' '), sets = [[words.join(' ')]]; for (let i = 1; i < words.length; i++) sets.push([words.slice(0, i).join(' '), words.slice(i).join(' ')]);
  if (words.length > 2) sets.push(words);
  const face = s => { g.font = `700 ${s}px "Instrument Sans",system-ui,sans-serif`; if ('fontStretch' in g) g.fontStretch = 'condensed'; if ('letterSpacing' in g) g.letterSpacing = s * .025 + 'px'; };
  const foot = Math.min(c.height * .17, 48), pad = 22, roomH = c.height - foot - pad * 2.3; let best = [0];
  for (const l of sets) { face(100); const s = Math.min((c.width - pad * 2) / Math.max(...l.map(t => g.measureText(t).width)) * 100, roomH / (l.length * .93) / .74 * .74, 190); if (s > best[0]) best = [s, l]; }
  const [s, lines] = best; face(s); let y = pad + s * .74;
  for (const l of lines) {
    let x = pad; for (const ch of l) {
      const cw = g.measureText(ch).width; g.fillText(ch, x, y);
      if ('ABDOPQR0'.includes(ch)) { g.globalCompositeOperation = 'destination-out'; g.fillRect(x + cw * (ch === 'A' ? .44 : .47) - s * .012, y - s * .8, s * .05, s * .86); g.globalCompositeOperation = 'source-over'; } x += cw;
    } y += s * .93;
  }
  const u = foot, b = c.height - pad; g.strokeStyle = g.fillStyle; g.lineWidth = u * .1;                     // this way up, fragile, keep dry
  const at = [c.width - pad - u * 3.1, b]; g.translate(...at);
  for (const x of [.16, .56]) { g.fillRect(u * (x - .05), -u * .7, u * .1, u * .56); g.beginPath(); g.moveTo(u * (x - .18), -u * .64); g.lineTo(u * x, -u); g.lineTo(u * (x + .18), -u * .64); g.fill(); } g.fillRect(0, -u * .08, u * .74, u * .08);
  g.translate(u * 1.15, 0); g.beginPath(); g.moveTo(0, -u); g.lineTo(u * .56, -u); g.quadraticCurveTo(u * .54, -u * .5, u * .33, -u * .44); g.lineTo(u * .33, -u * .1); g.lineTo(u * .5, 0); g.lineTo(u * .06, 0); g.lineTo(u * .23, -u * .1); g.lineTo(u * .23, -u * .44); g.quadraticCurveTo(u * .02, -u * .5, 0, -u); g.fill();
  g.translate(u * .95, 0); g.beginPath(); g.arc(u * .5, -u * .5, u * .5, Math.PI, 0); g.fill(); g.beginPath(); g.moveTo(u * .5, -u * .5); g.lineTo(u * .5, -u * .12); g.arc(u * .38, -u * .12, u * .12, 0, Math.PI); g.stroke(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-out'; let r = 11 + k * 97; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647; // worn paint
  for (let i = 0; i < c.width * c.height / 420; i++) { g.globalAlpha = rnd() * .5; g.fillRect(rnd() * c.width, rnd() * c.height, 1 + rnd() * 4, 1 + rnd() * 1.6); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

function build() {
  R = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.shadowMap.autoUpdate = false;
  scene = new T.Scene(); cam = new T.PerspectiveCamera(24, 1, .5, 90);
  sky = new T.HemisphereLight('#fff', '#8d8a84', 2); scene.add(sky);
  sunlight = new T.DirectionalLight('#fff', 2.2); sunlight.position.set(-5.5, 9.5, 9); sunlight.castShadow = true; scene.add(sunlight, sunlight.target);
  const sc = sunlight.shadow; sc.mapSize.set(2048, 2048); Object.assign(sc.camera, { left: -7, right: 7, top: 7, bottom: -5, near: 1, far: 30 }); sc.bias = -.0006; sc.normalBias = .02; sc.radius = 5;
  lamp = new T.PointLight('#fff4e0', 0, 9, 1.4); scene.add(lamp);

  const wall = new T.Mesh(new T.PlaneGeometry(80, 30), lit(new T.ShadowMaterial({ opacity: .2 }), { value: 0 }, true)); wall.position.set(0, 15, -1.15); wall.receiveShadow = true;
  const fc = document.createElement('canvas'); fc.width = 4; fc.height = 256; floor = new T.CanvasTexture(fc); floor.colorSpace = T.SRGBColorSpace;
  const ground = new T.Mesh(new T.PlaneGeometry(80, 16), new T.MeshBasicMaterial({ map: floor })); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -.004, 6.85);
  const shade = new T.Mesh(new T.PlaneGeometry(80, 16), new T.ShadowMaterial({ opacity: .34 })); shade.rotation.x = -Math.PI / 2; shade.position.set(0, .001, 6.85); shade.receiveShadow = true;
  const skirt = new T.Mesh(new T.PlaneGeometry(80, .035), new T.MeshBasicMaterial()); skirt.position.set(0, .017, -1.14);
  scene.add(wall, ground, shade, skirt); Object.assign(floor, { ground, shade, skirt, wall });

  const wood = timber();
  crates = items.map((it, i) => {
    const size = SIZES[i], [w, h, d] = size, dim = { value: 0 }, mat = lit(new T.MeshLambertMaterial({ map: wood, vertexColors: true }), dim), g = new T.Group(), body = new T.Group(); g.add(body);
    const box = new T.Mesh(boards(shell(size), i + 1), mat), hinge = new T.Group(), lid = new T.Mesh(boards(door(size), i + 31), mat); hinge.position.set(0, -h / 2 + BT, d / 2); hinge.add(lid);
    for (const m of [box, lid]) { m.castShadow = m.receiveShadow = true; m.userData.i = i; }
    const fw = w - 2 * BT - 2 * BW, fh = h - 2 * BT - 2 * BW, sten = new T.Mesh(new T.PlaneGeometry(fw, fh), lit(new T.MeshLambertMaterial({ map: stencil(it.name, fw, fh, i), transparent: true, opacity: .9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), dim));
    sten.position.set(0, (h - 2 * BT) / 2, -BT + .002); sten.receiveShadow = true; hinge.add(sten);
    const lin = lit(new T.MeshLambertMaterial({ color: LININGS[i], side: T.BackSide, emissive: LININGS[i], emissiveIntensity: .3 }), { value: 0 }), iw = w - 2 * (BT + PT) - .004, ih = h - 2 * (BT + PT) - .004, id = d - 2 * (BT + PT);
    const lining = new T.Mesh(new T.BoxGeometry(iw, ih, id), lin); lining.position.z = .006; lining.receiveShadow = true;
    const inside = new T.Mesh(new T.PlaneGeometry(iw - .05, ih - .05), lit(new T.MeshLambertMaterial({ color: LININGS[i], emissive: LININGS[i], emissiveIntensity: .08 }), { value: 0 })); inside.rotation.y = Math.PI; inside.position.set(0, (h - 2 * BT) / 2, -BT - PT - .003); inside.receiveShadow = true; hinge.add(inside);
    const show = new T.Group(); show.position.y = -ih / 2; lining.visible = inside.visible = show.visible = false; body.add(box, hinge, lining, show); scene.add(g);
    return { i, size, g, body, hinge, lining, inside, show, dim, mat, mats: [mat, sten.material], hover: 0, want: 0, at: [], still: true };
  });

  // the crane: cable, hook block in the gallery laser's yellow, and four webbing slings
  const yellow = lit(new T.MeshLambertMaterial({ color: '#ffc400' }), { value: 0 }), steel = lit(new T.MeshLambertMaterial({ color: '#2a2d31' }), { value: 0 });
  crane = new T.Group(); crane.steel = steel; const M = (g, m, x, y, z) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; crane.add(o); return o; };
  for (const s of [-1, 1]) M(new T.CylinderGeometry(.011, .011, 24, 8), steel, s * .07, 12.3, 0);
  M(new T.BoxGeometry(.3, .3, .16), yellow, 0, .42, 0); M(new T.BoxGeometry(.31, .05, .17), steel, 0, .36, 0); M(new T.CylinderGeometry(.095, .095, .19, 24), steel, 0, .52, 0).rotation.x = Math.PI / 2;
  M(new T.CylinderGeometry(.025, .025, .14, 10), steel, 0, .22, 0); const hook = M(new T.TorusGeometry(.085, .024, 10, 24, Math.PI * 1.5), steel, 0, .075, 0); hook.rotation.z = Math.PI;
  crane.slings = [0, 1, 2, 3].map(() => { const o = new T.Mesh(new T.BoxGeometry(.036, 1, .012), steel); o.castShadow = true; scene.add(o); return o; }); crane.visible = false; scene.add(crane);
}

/* ---------- day and night ---------- */
const probe = document.body.appendChild(Object.assign(document.createElement('i'), { hidden: true }));
const css = v => { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; };
let night = false;
function theme() {
  night = getComputedStyle(root).colorScheme === 'dark' || (getComputedStyle(root).colorScheme !== 'light' && matchMedia('(prefers-color-scheme:dark)').matches);
  LASER.color.value.set(css('--laser')); const g = floor.image.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, css('--floor2')); l.addColorStop(.62, css('--floor')); g.fillStyle = l; g.fillRect(0, 0, 4, 256); floor.needsUpdate = true;
  floor.skirt.material.color.set(night ? '#000' : '#6d6d6a'); floor.shade.material.opacity = night ? .75 : .36; floor.wall.material.opacity = night ? .5 : .17;
  sky.color.set(night ? '#a9b8d8' : '#ffffff'); sky.groundColor.set(night ? '#15161a' : '#a39c90'); sky.intensity = night ? .55 : 1.75; sunlight.color.set(night ? '#ffe3b4' : '#fffaf0'); sunlight.intensity = night ? 1.9 : 1.9; crane.steel.color.set(night ? '#8c9096' : '#25282b'); shadows(); wake();
}

/* ---------- fitting the picture to the window ---------- */
const VIEW = { x: .2, y: .16 }; let W = 0, H = 0, pileC = new T.Vector3(), dist = 20, ppm = 100, bend = 0, bendTo = 0;
async function resize() {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; const tall = w / h < .85, want = tall ? 'tall' : 'wide';
  if (want !== shape) { const f = falls[want] ??= decode((await import(`./falls-${want}.js?v=2`)).default); if (busy()) { T0 = 0; dir = 0; held = next = -1; words(-1); hash(-1); } shape = want; stack = f; }
  W = w; H = h; R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.setSize(w, h, false); LASER.px.value = R.getPixelRatio() > 1.5 ? 1.3 : 1;
  const pw = tall ? 4.95 : 7.9, ph = tall ? 5.85 : 4.05;                                      // the pile, with a little room round it
  ppm = tall ? Math.min(w * .97 / pw, h * .53 / ph) : Math.min(w * .74 / pw, h * .62 / ph);
  const cx = tall ? w * .5 : Math.max(w - ppm * pw / 2 - w * .025, w * .5), foot = tall ? 34 : Math.max(26, h * .06);
  dist = h / ppm / 2 / Math.tan(cam.fov * Math.PI / 360); pileC.set(tall ? .05 : .1, 1.6, 0);
  cam.aspect = w / h; frame = { x: cx, y: h - foot - ppm * 1.95 };
  if (!tall) { stage.style.setProperty('--px', cx / w * 100 + '%'); stage.style.setProperty('--py', '46%'); } else { stage.style.setProperty('--px', '50%'); stage.style.setProperty('--py', '62%'); }
  aim(); shadows(); pose(); tags(); fade(); wake();
}
let frame = { x: 0, y: 0 };
function aim() {                                // the camera looks straight ahead and the picture is slid across, like a shift lens, so the laser line stays level
  const dx = dist * (VIEW.x + bend * .05), dy = dist * VIEW.y; cam.position.set(pileC.x + dx, pileC.y + dy, dist); cam.setViewOffset(W, H, W / 2 - frame.x - dx * ppm, H / 2 - frame.y + dy * ppm, W, H); cam.updateMatrixWorld();
}
const shadows = () => { R.shadowMap.needsUpdate = true; };

/* ---------- the falls ---------- */
function decode(f) {
  return { rest: f.rest, clips: f.clips.map(([n, moved, b64]) => { const b = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); return { n, moved, data: new Int16Array(b.buffer) }; }) };
}
const qa = new T.Quaternion(), qb = new T.Quaternion(), va = new T.Vector3(), vb = new T.Vector3();
function fallen(clip, slot, t, g) {           // where a falling crate is, t seconds in
  const f = clamp(t * 30, 0, clip.n - 1), a = Math.floor(f), b = Math.min(a + 1, clip.n - 1), k = f - a, m = clip.moved.length * 7, D = clip.data, i = a * m + slot * 7, j = b * m + slot * 7;
  for (const [o, v, q] of [[i, va, qa], [j, vb, qb]]) { v.set(D[o], D[o + 1], D[o + 2]).divideScalar(3000); q.set(D[o + 3], D[o + 4], D[o + 5], D[o + 6]).normalize(); }
  g.position.lerpVectors(va, vb, k); g.quaternion.slerpQuaternions(qa, qb, k);
}

/* ---------- lifting one out ----------
   Everything is a function of T0, the seconds since the hook set off, so putting it back is the same film run backwards. */
const HOOK = .55; let held = -1, T0 = 0, dir = 0, next = -1, spin = 0, spinTo = 0, clock = 0, end = 4;
const busy = () => held >= 0;
function display(c, q) {                        // where the open crate hangs: in front of the pile, turned a little, as large as fits
  const tall = shape === 'tall', [w, h, d] = c.size, sx = tall ? W * .54 : Math.max(W * .69, W - (w + 1.1) * ppm * 1.02), sy = tall ? H * .675 : H * .5, bw = tall ? W * .86 : W * .5, bh = tall ? H * .45 : H * .66;
  const s = Math.min(bw / (w * (tall ? 1.24 : 1.1) + d * .3), bh / (h * 1.75 + .25), ppm * 2.3), near = dist * ppm / s;
  va.set(sx / W * 2 - 1, 1 - (sy - h * .3 * s) / H * 2, .5).unproject(cam).sub(cam.position); va.multiplyScalar(near / -va.z).add(cam.position);
  qb.setFromAxisAngle(vb.set(0, 1, 0), tall ? -.1 : -.12); q.copy(cam.quaternion).multiply(qb); vb.set(1, 0, 0); return va;
}
const dq = new T.Quaternion(), dp = new T.Vector3(), rq = new T.Quaternion(), top = new T.Vector3(), tip = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
function pose() {
  if (!stack) return; const c = crates[held], clip = c && stack.clips[held], t = T0 - HOOK;
  for (const k of crates) {
    const slot = clip ? clip.moved.indexOf(k.i) : -1;
    if (slot >= 0 && t > 0) fallen(clip, slot, t, k.g); else { const r = stack.rest[k.i]; k.g.position.set(r[0], r[1], r[2]); k.g.quaternion.set(r[3], r[4], r[5], r[6]); }
    if (k !== c) { k.g.position.z += k.hover * .09; k.hinge.rotation.x = 0; k.lining.visible = k.inside.visible = k.show.visible = false; k.body.rotation.z = 0; }
    k.dim.value = c && k !== c ? ease(t / 1.2) : 0;
  }
  dimAll.value = c ? ease(t / 1.2) : 0; crane.visible = !!c; crane.slings.forEach(s => s.visible = !!c && t > -.12); lamp.intensity = 0; if (!c) return;
  // out of the pile the same way the falls were worked out, then across to where it hangs
  const r = stack.rest[held], [w, h, d] = c.size, { pull, up, over } = haul(t); display(c, dq); dp.copy(va);
  const x = r[0], y = r[1] + 5.5 * up, z = r[2] + pull * PULL + up * .8; rq.set(r[3], r[4], r[5], r[6]);
  c.g.position.set(mix(x, dp.x, over), mix(Math.min(y, r[1] + 2.2), dp.y, over), mix(z, dp.z, over)); c.g.quaternion.slerpQuaternions(rq, dq, over);
  const sway = t > .6 ? Math.exp(-(t - .6) * 1.1) * Math.sin((t - .6) * 4.2) * .05 : 0; c.body.rotation.z = sway;
  const lid = out((t - 1.6) / .85), bounce = t > 2.45 ? Math.exp(-(t - 2.45) * 7) * Math.sin((t - 2.45) * 22) * .05 : 0; c.hinge.rotation.x = lid * 1.78 - bounce;
  const open = lid > .001; c.lining.visible = c.inside.visible = c.show.visible = open;
  if (open) { fill(c); const e = ease((t - 1.85) / .9); c.show.position.z = mix(-.04, d * .2, e); const m = c.show.children[0]; m.scale.setScalar(c.fit * mix(.86, 1, e)); }
  c.g.updateMatrixWorld(true); lamp.position.set(0, h * .3, d * .9); c.g.localToWorld(lamp.position); lamp.intensity = lid * (night ? 2.6 : .5);
  // hook and slings
  const drop = 1 - out(t / HOOK + 1), lead = (1 - over) * (d / 2 + .1), rise = Math.max(.42, w * .28); top.set(0, h / 2 + rise, lead); c.body.localToWorld(top); crane.position.copy(top); crane.position.y += drop * 9;
  crane.slings.forEach((s, i) => {
    const front = i < 2; tip.set((i % 2 ? 1 : -1) * (w / 2 - .12), h / 2, front ? d / 2 - .06 : mix(d / 2 - .06, -d / 2 + .06, over)); c.body.localToWorld(tip); vb.copy(crane.position); s.position.copy(tip).add(vb).multiplyScalar(.5);
    vb.sub(tip); s.scale.y = vb.length(); s.quaternion.setFromUnitVectors(UP, vb.normalize());
  });
}
function fill(c) {
  if (c.show.children.length) return; const e = EXHIBITS[c.i](); e.traverse(m => { if (m.isMesh) { lit(m.material, { value: 0 }); m.receiveShadow = m.material.isMeshLambertMaterial; } }); e.tick?.(0);
  const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; e.updateMatrixWorld(true);                       // measure it, then make it fit its crate
  e.traverse(m => { const p = m.geometry?.attributes.position; if (p) for (let i = 0; i < p.count; i += 3) { va.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); [va.x, va.y, va.z].forEach((v, k) => { b[k] = Math.min(b[k], v); b[k + 3] = Math.max(b[k + 3], v); }); } });
  const [w, h, d] = c.size; c.fit = Math.min((w - .32) / (b[3] - b[0]), (h - .27) / b[4], e.sway ? 9 : (d + .2) / (b[5] - b[2])); c.sway = e.sway; c.turn = e.turn; c.tick = e.tick; c.show.add(e); shadows();
}

/* ---------- the loop: only draws when something is moving ---------- */
let was = 0, visible = true;
function wake() { need = true; if (!running && started && root.dataset.view && visible) { running = true; was = performance.now(); requestAnimationFrame(loop); } }
function loop(now) {
  const dt = Math.min(.05, (now - was) / 1000); was = now; let more = false;
  if (dir) {
    T0 += dt * dir * (dir < 0 ? 2.1 : 1); more = true; shadows();
    if (dir > 0 && T0 >= end) { T0 = end; dir = 0; } if (dir < 0 && T0 <= 0) { T0 = 0; dir = 0; crates[held].still = true; held = -1; if (next >= 0) { const n = next; next = -1; lift(n); } }
  }
  for (const c of crates) if (Math.abs(c.want - c.hover) > .004) { c.hover += (c.want - c.hover) * Math.min(1, dt * 12); more = true; shadows(); for (const m of c.mats) m.emissive.set('#5a3d16').multiplyScalar(c.hover * (night ? .5 : .55)); } else c.hover = c.want;
  if (Math.abs(bendTo - bend) > .002) { bend += (bendTo - bend) * Math.min(1, dt * 5); aim(); more = true; }
  if (LASER.on.value < 1) { LASER.on.value = Math.min(1, LASER.on.value + dt * 1.1); more = true; }
  if (held >= 0 && crates[held].lining.visible) {
    const c = crates[held]; if (!calm.matches) { clock += dt; spinTo += c.drag ? 0 : dt * (c.sway ? 0 : .35); more = true; shadows(); } spin += (spinTo - spin) * Math.min(1, dt * 9); if (Math.abs(spinTo - spin) > .002) { more = true; shadows(); }
    c.show.rotation.y = spin + (c.sway ? Math.sin(clock * .7) * c.sway * .6 : 0) + (c.turn || 0); c.tick?.(clock);
  }
  if (more || need) { need = false; pose(); R.render(scene, cam); }
  if (more && root.dataset.view && visible) requestAnimationFrame(loop); else running = false;
}

/* ---------- picking ---------- */
function lift(i) {
  if (held === i && dir >= 0) return; if (busy()) { next = held === i ? -1 : i; if (held === i) { dir = 1; words(i); hash(i); } else { words(i); back(true); } return wake(); }
  held = i; crates.forEach(c => c.want = 0); crates[i].still = false; spin = spinTo = 0; end = Math.max(HOOK + 3.3, HOOK + (stack.clips[i].n - 1) / 30); T0 = 0; dir = 1; words(i); hash(i);
  if (calm.matches) { T0 = end; dir = 0; shadows(); } wake();
}
function back(quiet) {
  if (!busy()) return; T0 = Math.min(T0, Math.max(HOOK + 3, HOOK + (stack.clips[held].n - 1) / 30)); dir = -1; if (!quiet) { next = -1; words(-1); hash(-1); }
  if (calm.matches) { T0 = 0; dir = 0; held = -1; shadows(); if (next >= 0) { const n = next; next = -1; lift(n); } } wake();
}
const hash = i => { try { history.replaceState(null, '', i < 0 ? location.pathname + location.search : '#' + items[i].id); } catch {} };
let said = -1;
function words(i) {
  said = i; $('intro').classList.toggle('out', i >= 0); $('intro').inert = i >= 0; $('card').classList.toggle('out', i < 0); $('card').inert = i < 0; $('tags').inert = i >= 0; if (i < 0) return;
  $('name').textContent = items[i].name; requestAnimationFrame(fade); $('what').textContent = items[i].what; $('open').href = items[i].href; $('open').textContent = 'Open ' + (items[i].name.length > 20 ? 'it' : items[i].name); $('open').setAttribute('aria-label', 'Open ' + items[i].name);
}
function fade() { const y = said >= 0 && shape === 'tall' ? $('card').getBoundingClientRect().bottom : -90; stage.style.setProperty('--fade', Math.round(y) + 'px'); }
$('back').onclick = () => { const i = held; back(); $('tags').children[i]?.focus({ preventScroll: true }); };
addEventListener('keydown', e => { if (e.key === 'Escape' && busy() && said >= 0) $('back').click(); });

function tags() {                               // the keyboard's buttons sit exactly over the crates
  if (!$('tags').children.length) items.forEach((it, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = `Bring out ${it.name}`; b.onclick = () => { lift(i); $('open').focus({ preventScroll: true }); };
    b.onfocus = () => { if (b.matches(':focus-visible')) { crates[i].want = 1; wake(); } }; b.onblur = () => { crates[i].want = 0; wake(); }; $('tags').append(b);
  });
  scene.updateMatrixWorld(true); crates.forEach((c, i) => {
    const r = stack.rest[i], [w, h, d] = c.size; let a = [1e9, 1e9, -1e9, -1e9]; qa.set(r[3], r[4], r[5], r[6]);
    for (const x of [-1, 1]) for (const y of [-1, 1]) { va.set(x * w / 2, y * h / 2, d / 2).applyQuaternion(qa); va.x += r[0]; va.y += r[1]; va.z += r[2]; va.project(cam); const X = (va.x + 1) / 2 * W, Y = (1 - va.y) / 2 * H; a = [Math.min(a[0], X), Math.min(a[1], Y), Math.max(a[2], X), Math.max(a[3], Y)]; }
    Object.assign($('tags').children[i].style, { left: a[0] + 'px', top: a[1] + 'px', width: a[2] - a[0] + 'px', height: a[3] - a[1] + 'px' });
  });
}
const ray = new T.Raycaster(), pt = new T.Vector2();
function hit(e) { pt.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); ray.setFromCamera(pt, cam); const m = ray.intersectObjects(crates.flatMap(c => [c.g.children[0].children[0], c.hinge.children[0]]), false)[0]; return m ? m.object.userData.i : -1; }
let grab = null;
function hands() {
  canvas.addEventListener('pointerdown', e => { const i = hit(e); grab = { x: e.clientX, y: e.clientY, i, s: spinTo, turn: busy() && i === held && dir >= 0 && crates[held].lining.visible }; if (grab.turn) { crates[held].drag = true; canvas.setPointerCapture(e.pointerId); } });
  canvas.addEventListener('pointermove', e => {
    if (grab?.turn) { spinTo = grab.s + (e.clientX - grab.x) * .011; return wake(); }
    if (e.pointerType !== 'mouse') return; if (!calm.matches && !busy()) bendTo = e.clientX / W * 2 - 1; const i = hit(e); crates.forEach(c => c.want = !busy() && c.i === i ? 1 : 0); canvas.style.cursor = i >= 0 ? (busy() && i === held ? 'grab' : 'pointer') : ''; wake();
  });
  const done = e => { if (!grab) return; const g = grab; grab = null; if (held >= 0) crates[held].drag = false; if (e.type === 'pointercancel' || Math.hypot(e.clientX - g.x, e.clientY - g.y) > 9) return; if (g.i < 0) busy() && said >= 0 && back(); else if (g.i !== held || said < 0) lift(g.i); };
  canvas.addEventListener('pointerup', done); canvas.addEventListener('pointercancel', done); canvas.addEventListener('pointerleave', () => { crates.forEach(c => c.want = 0); bendTo = 0; wake(); });
}

async function start() {
  started = true; try { await Promise.race([Promise.all([document.fonts.load('700 40px "Instrument Sans"'), document.fonts.ready]), new Promise(r => setTimeout(r, 2500))]); } catch {}
  build(); theme(); LASER.on.value = calm.matches ? 1 : 0; words(-1); await resize(); hands(); stage.classList.add('ready'); wake();
  new ResizeObserver(() => resize()).observe(stage); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', theme); new MutationObserver(theme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; wake(); });
  const go = () => { const i = items.findIndex(it => '#' + it.id === location.hash); if (i >= 0) lift(i); }; go(); addEventListener('hashchange', go);
}
view(root.dataset.view ? 'crates' : 'list');

// for testing: jump to any moment
globalThis.storeroom = { lift, back, seek(i, t) { if (held !== i) { dir = 0; held = -1; lift(i); } dir = 0; T0 = t; shadows(); wake(); }, get state() { return { held, T0, dir, shape, calls: R?.info.render.calls }; } };
