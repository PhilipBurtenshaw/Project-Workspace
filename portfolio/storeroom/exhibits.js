// What is inside each crate. Every model is made here from simple shapes, stands on y = 0,
// and may have a tick(seconds) that keeps it moving while the crate is open.
import * as T from './three.min.js';

const coast = new Image(); coast.src = new URL('earth.png', import.meta.url);
const paint = (c, o = {}) => new T.MeshLambertMaterial({ color: c, ...o });
const glow = c => new T.MeshBasicMaterial({ color: c });
function put(g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m;
}
const box = (a, b, c) => new T.BoxGeometry(a, b, c);
const ball = (r, n = 28) => new T.SphereGeometry(r, n, Math.round(n * .7));
const tube = (a, b, h, n = 28) => new T.CylinderGeometry(a, b, h, n);
const slab = (pts, depth, bevel = 0) => {
  const s = new T.Shape(pts.map(p => new T.Vector2(...p)));
  const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 }); g.translate(0, 0, -depth / 2); return g;
};

function bunker() {
  const g = new T.Group(), r = .43, m = new T.Group(); m.position.y = r + .02; g.add(m);
  const rock = paint('#5b626d', { flatShading: true });
  const half = new T.SphereGeometry(r, 26, 16, 0, Math.PI); half.rotateY(Math.PI);      // the back half of the moon
  put(m, half, rock); put(m, new T.CircleGeometry(r, 48), paint('#3a3f48'), 0, 0, .001);
  put(m, new T.RingGeometry(r * .93, r, 48), paint('#7d8592'), 0, 0, .003);
  put(m, box(.2, r * 1.55, .02), glow('#0d1118'), 0, .045, .004);
  const star = put(m, ball(.062), glow('#fff3c4'), 0, .3, .05);
  for (let i = 0; i < 7; i++) {                                                          // the city, level by level
    const y = .2 - i * .078, w = .34 - i * .018, warm = i < 6;
    put(m, box((w - .13) / 1, .017, .05), paint('#aeb6c2'), -.1 - (w - .13) / 2, y, .02);
    put(m, box((w - .13) / 1, .017, .05), paint('#aeb6c2'), .1 + (w - .13) / 2, y, .02);
    if (warm) for (let j = 0; j < 4; j++) for (const s of [-1, 1]) if ((i * 3 + j * 5 + s) % 4) put(m, box(.022, .03, .012), glow(j % 2 ? '#ffd27a' : '#ff9d4a'), s * (.125 + j * .043), y + .026, .02);
  }
  put(m, box(.42, .05, .03), glow('#3fd0c9'), 0, -.33, .012);                            // the lake
  g.tick = t => star.scale.setScalar(1 + .06 * Math.sin(t * 2.2));
  g.sway = .5; return g;
}

function racer() {
  const g = new T.Group(), red = paint('#e10f1f'), dark = paint('#17191d'), white = paint('#ffffff'), tyre = paint('#22252a');
  put(g, slab([[-.98, .1], [-.98, .155], [-.45, .245], [-.2, .27], [-.1, .235], [.06, .235], [.1, .43], [.22, .42], [.72, .25], [.86, .22], [.86, .1]], .17, .012), red);
  put(g, slab([[-.12, .1], [-.12, .25], [.1, .27], [.62, .17], [.7, .1]], .5, .015), red);            // side pods
  put(g, box(1.35, .022, .56), dark, .18, .075, 0);                                                   // floor
  put(g, box(.2, .012, .74), white, -.98, .075, 0); put(g, box(.1, .012, .74), red, -.9, .115, 0);     // front wing
  for (const s of [-1, 1]) {
    put(g, slab([[-1.06, .06], [-.8, .06], [-.8, .15], [-1.02, .1]], .014), red, 0, 0, s * .37);
    put(g, slab([[.8, .3], [1.02, .24], [1.02, .46], [.84, .46]], .014), red, 0, 0, s * .27); put(g, slab([[.86, .32], [.99, .28], [.99, .35], [.86, .38]], .016), white, 0, 0, s * .27);
  }
  put(g, box(.17, .016, .54), dark, .93, .43, 0, 0, 0, -.2); put(g, box(.13, .014, .54), dark, .92, .3, 0);
  put(g, box(.05, .24, .03), dark, .84, .3, 0);
  put(g, ball(.062), glow('#ffd21f'), -.02, .3, 0);                                                    // the driver
  const halo = new T.TorusGeometry(.115, .013, 8, 24, Math.PI); put(g, halo, dark, -.02, .335, 0, Math.PI / 2, 0, Math.PI / 2);
  put(g, tube(.011, .011, .11, 8), dark, -.13, .29, 0, 0, 0, .3);
  put(g, box(.34, .045, .006), white, .3, .2, .268); put(g, box(.34, .045, .006), white, .3, .2, -.268);
  const wheels = [];
  for (const [x, w] of [[-.62, .16], [.68, .2]]) for (const s of [-1, 1]) {
    const h = new T.Group(); h.position.set(x, .15, s * .37); g.add(h); wheels.push(h);
    put(h, tube(.15, .15, w, 32), tyre, 0, 0, 0, Math.PI / 2); put(h, tube(.083, .083, w + .008, 6), paint('#c9ced6'), 0, 0, 0, Math.PI / 2);
    put(h, new T.TorusGeometry(.118, .007, 6, 32), glow('#ffd21f'), 0, 0, s * (w / 2 + .002));
    put(g, tube(.011, .011, .28, 6), dark, x, .17, s * .22, Math.PI / 2);
  }
  g.tick = t => wheels.forEach(w => w.rotation.z = t * 5);
  return g;
}

function airliner() {
  const g = new T.Group(), a = new T.Group(); a.position.y = .4; a.rotation.z = .09; g.add(a);
  const white = paint('#ffffff'), blue = paint('#0a3d91'), lime = paint('#c6f135'), metal = paint('#c4ccd6'), dark = paint('#152238');
  const prof = [[0, -.86], [.028, -.84], [.05, -.74], [.085, -.52], [.1, -.3], [.1, .5], [.09, .64], [.066, .75], [.035, .82], [0, .84]].map(p => new T.Vector2(...p));
  put(a, new T.LatheGeometry(prof, 32), white, 0, 0, 0, 0, 0, Math.PI / 2);
  const wing = s => { const w = slab([[-.2, 0], [.08, 0], [.36, .74], [.27, .74]], .018); w.rotateX(s * Math.PI / 2); return w; };
  for (const s of [-1, 1]) {
    put(a, wing(s), metal, .02, -.045, s * .05, -s * .09);
    put(a, slab([[0, 0], [.17, 0], [.25, .27], [.18, .27]], .012).rotateX(s * Math.PI / 2), white, .6, .03, s * .03);
    put(a, slab([[.31, .74], [.36, .74], [.42, .84], [.385, .84]], .014).rotateX(s * Math.PI / 2), lime, .02, -.045, s * .05, -s * .09);
    const e = tube(.056, .046, .21, 24); e.rotateZ(Math.PI / 2); put(a, e, blue, -.07, -.11, s * .27);
    put(a, new T.CircleGeometry(.045, 24), dark, -.176, -.11, s * .27, 0, -Math.PI / 2);
    put(a, box(1.02, .02, .004), dark, .02, .025, s * .1, 0, 0, 0).castShadow = false;
  }
  put(a, slab([[.55, .06], [.77, .05], [.88, .36], [.77, .36]], .016), blue); put(a, slab([[.7, .2], [.82, .2], [.88, .36], [.77, .36]], .018), lime);
  put(a, box(.05, .022, .1), dark, -.765, .035, 0, 0, 0, .5);
  put(g, tube(.012, .012, .34, 8), dark, 0, .17, 0); put(g, tube(.16, .17, .02, 40), dark, 0, .01, 0);     // the stand
  g.tick = t => { a.rotation.x = Math.sin(t * .9) * .09; a.position.y = .4 + Math.sin(t * 1.3) * .008; };
  return g;
}

function atom() {
  const g = new T.Group(), c = new T.Group(); c.position.y = .56; g.add(c);
  const hot = paint('#ff4b3e'), cool = paint('#ffffff'), n = 18;
  for (let i = 0; i < n; i++) {                                                           // protons and neutrons, packed evenly
    const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; put(c, ball(.062, 18), i % 2 ? hot : cool, .095 * r * Math.cos(a), .095 * y, .095 * r * Math.sin(a));
  }
  const shells = [[.24, 2, .4, 0], [.35, 5, -.5, .5], [.46, 3, 1.1, -.3]].map(([r, k, x, z], i) => {
    const s = new T.Group(); s.rotation.set(x, 0, z); c.add(s); put(s, new T.TorusGeometry(r, .0055, 8, 80), glow('#ffffff')).castShadow = false;
    const spin = new T.Group(); s.add(spin); for (let j = 0; j < k; j++) put(spin, ball(.03, 16), glow('#ffe14a'), r * Math.cos(j / k * 6.2832), r * Math.sin(j / k * 6.2832), 0);
    return [spin, 1.5 - i * .35];
  });
  g.tick = t => shells.forEach(([s, v]) => s.rotation.z = t * v);
  return g;
}

function asteroid() {
  // the coastlines are Natural Earth's (public domain), the same ones the Eclipse Calendar uses
  const g = new T.Group(), e = new T.Group(), map = new T.Texture(coast); map.colorSpace = T.SRGBColorSpace; const ready = () => { map.needsUpdate = true; }; if (coast.complete) ready(); else coast.addEventListener('load', ready);
  e.position.set(-.3, .3, -.06); e.rotation.set(.45, 0, .12); g.add(e); const earth = put(e, ball(.23, 48), paint('#ffffff', { map })); earth.rotation.y = -1.45;
  const geo = new T.IcosahedronGeometry(.16, 3), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {                                                      // knock it out of shape
    const v = new T.Vector3().fromBufferAttribute(p, i), n = v.clone().normalize();
    v.multiplyScalar(1 + .16 * Math.sin(n.x * 5 + 1) * Math.cos(n.y * 4) + .1 * Math.sin(n.z * 9 + n.x * 3)); v.x *= 1.25; p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals(); const path = new T.Group(); path.position.set(-.3, .3, -.06); path.rotation.x = -.25; g.add(path);
  const rock = put(path, geo, paint('#b9a48c', { flatShading: true })); rock.position.set(.55, .26, .12);
  for (let i = 1; i < 15; i++) { const a = .44 + i * .1, d = put(path, ball(.012, 8), glow('#ff9a3d')); d.position.set(.62 * Math.cos(a), .62 * Math.sin(a), .12); d.castShadow = false; }
  g.tick = t => { rock.rotation.set(t * .7, t * .5, 0); earth.rotation.y = -1.45 + t * .12; };
  g.sway = .45; return g;
}

function saggart() {
  const g = new T.Group(), hut = new T.Group(); hut.position.set(0, .46, -.12); g.add(hut);
  const grass = paint('#5fc27e', { flatShading: true }); put(g, tube(.37, .4, .24, 14), grass, 0, .34, -.12); put(g, tube(.4, .43, .23, 14), paint('#4fb06e', { flatShading: true }), 0, .115, -.1, 0, .2);   // on its hill
  const tones = ['#b9b4a6', '#a8a294', '#c6c1b3', '#9d978a'], n = 15;
  for (let i = 0; i < n; i++) {                                                            // a monk's cell, stone on stone
    const y = i / n, r = .31 * Math.sqrt(1 - y ** 2.3) + .02; const k = tube(r * .985, r, .066, 20); put(hut, k, paint(tones[i % 4], { flatShading: true }), 0, .033 + i * .062, 0, 0, i * .37, 0);
  }
  put(hut, box(.13, .3, .06), glow('#1b1d1b'), 0, .15, .3); put(hut, box(.2, .045, .1), paint('#8b8577'), 0, .32, .29);
  const tram = new T.Group(); tram.position.set(0, .03, .42); g.add(tram);                   // and the Luas, twelve centuries later
  const silver = paint('#e8eaee'), dark = paint('#1c2230'), plum = paint('#6b2c91'), gold = paint('#ffc72c');
  for (const x of [-.215, 0, .215]) {
    put(tram, box(.205, .15, .13), silver, x, .1, 0);
    for (const s of [-1, 1]) { put(tram, box(.17, .06, .004), dark, x, .125, s * .066); put(tram, box(.205, .018, .004), plum, x, .065, s * .066); }
    put(tram, box(.16, .02, .1), dark, x, .012, 0);
  }
  for (const s of [-1, 1]) { put(tram, slab([[0, .025], [.07, .025], [.045, .1], [0, .175]].map(([x, y]) => [x * s, y]), .13), gold, s * .317, 0, 0); }
  put(tram, box(.09, .008, .09), dark, 0, .205, 0); put(tram, box(.006, .05, .006), dark, 0, .19, 0);
  for (const s of [-1, 1]) put(g, box(.8, .012, .012), paint('#c9ccd2'), 0, .008, .42 + s * .045);
  g.tick = t => tram.position.x = Math.sin(t * .55) * .04;
  g.sway = .4; return g;
}

function weather() {
  const g = new T.Group(), white = paint('#ffffff', { emissive: '#8fa3b8', emissiveIntensity: .3 }), sun = new T.Group(); sun.position.set(.27, .53, -.13); g.add(sun);
  put(sun, ball(.17), glow('#ffd21f'));
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832; put(sun, box(.075, .022, .022), glow('#ffd21f'), .235 * Math.cos(a), .235 * Math.sin(a), 0, 0, 0, a); }
  for (const [x, y, z, r] of [[-.34, .4, 0, .12], [-.2, .47, 0, .165], [0, .5, .03, .19], [.17, .42, .04, .14], [-.08, .4, .08, .15]]) put(g, ball(r), white, x, y, z);
  const drops = [];
  for (let i = 0; i < 16; i++) { const d = put(g, tube(.009, .009, .07, 6), glow('#1450c8'), -.36 + (i % 8) * .078, 0, i % 2 ? .06 : -.04, 0, 0, -.18); d.castShadow = false; drops.push(d); }
  g.tick = t => { sun.rotation.z = t * .25; drops.forEach((d, i) => d.position.y = .3 - ((t * .42 + i * .377) % 1) * .27); };
  g.sway = .4; return g;
}

function arcade() {
  const g = new T.Group(), side = paint('#ffd21f'), black = paint('#17191d');
  const prof = [[-.26, 0], [-.26, .42], [-.31, .47], [-.29, .52], [-.13, .57], [-.05, .95], [-.18, 1], [-.18, 1.12], [.24, 1.12], [.24, 0]].map(([x, y]) => [-x, y]);
  const cab = new T.Group(); cab.rotation.y = -Math.PI / 2; cab.scale.setScalar(.98); g.add(cab);
  put(cab, slab(prof, .46), black); for (const s of [-1, 1]) put(cab, slab(prof, .028), side, 0, 0, s * .245);
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), tex = new T.CanvasTexture(cv); tex.magFilter = T.NearestFilter; tex.colorSpace = T.SRGBColorSpace;
  put(g, new T.PlaneGeometry(.4, .34), new T.MeshBasicMaterial({ map: tex }), 0, .74, .1, -.21);
  put(g, new T.PlaneGeometry(.44, .1), glow('#ff3e8a'), 0, 1.038, .182);
  for (let i = 0; i < 5; i++) put(g, box(.045, .045, .004), glow(['#fff', '#ffd21f', '#41e0ff', '#ffd21f', '#fff'][i]), -.16 + i * .08, 1.038, .184);
  put(g, tube(.009, .009, .08, 8), paint('#c9ced6'), -.1, .57, .2); put(g, ball(.028, 16), glow('#ff3b30'), -.1, .615, .2);
  for (let i = 0; i < 3; i++) put(g, tube(.021, .021, .02, 16), glow(['#41e0ff', '#ff3e8a', '#ffd21f'][i]), .02 + i * .06, .545, .22 - i * .006);
  // a snake that goes round and round, eating
  const path = []; for (let y = 1; y < 15; y++) for (let x = 1; x < 15; x++) path.push([y % 2 ? x : 15 - x, y]); let last = -1;
  g.tick = t => {
    const k = Math.floor(t * 9) % path.length; if (k === last) return; last = k;
    c.fillStyle = '#06140a'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#ff3e8a'; const f = path[(Math.floor(k / 14) * 14 + 13) % path.length]; c.fillRect(f[0] * 4, f[1] * 4, 4, 4);
    c.fillStyle = '#2dff86'; for (let i = 0; i < 11; i++) { const p = path[(k - i + path.length) % path.length]; c.fillRect(p[0] * 4, p[1] * 4, 4, 3.4); } tex.needsUpdate = true;
  };
  g.sway = .6; return g;
}

export const EXHIBITS = [bunker, racer, airliner, atom, asteroid, saggart, weather, arcade];
export const LININGS = ['#ff6a3d', '#ffc21a', '#58b7ff', '#6a4cff', '#14245e', '#1f8a56', '#35c4c4', '#ff4f97'];
