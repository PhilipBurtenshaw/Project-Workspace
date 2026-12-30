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

// Ireland's coast from Natural Earth, thinned out for a small screen: latitude, longitude x 100
const COAST = [5349,-610,5346,-619,5338,-605,5335,-622,5329,-610,5296,-599,5282,-613,5255,-621,5234,-637,5237,-650,5232,-637,5224,-632,5218,-637,5221,-681,5226,-676,5213,-693,5229,-700,5218,-695,5214,-702,5210,-760,5206,-763,5205,-754,5199,-759,5198,-785,5188,-789,5182,-802,5180,-825,5189,-819,5188,-843,5186,-833,5177,-830,5168,-848,5171,-856,5169,-850,5161,-853,5165,-876,5158,-870,5156,-912,5147,-935,5154,-933,5150,-940,5156,-944,5145,-982,5161,-955,5155,-985,5172,-944,5176,-956,5168,-963,5158,-1016,5173,-998,5188,-958,5174,-1014,5178,-1023,5184,-1019,5179,-1034,5188,-1040,5191,-1025,5195,-1031,5199,-1027,5215,-976,5210,-1044,5219,-1045,5229,-1017,5224,-1010,5231,-1006,5225,-1001,5225,-974,5228,-988,5238,-983,5241,-995,5247,-964,5257,-965,5267,-875,5269,-896,5278,-894,5262,-915,5259,-929,5264,-928,5267,-958,5258,-971,5256,-994,5275,-950,5293,-935,5294,-948,5315,-927,5312,-907,5316,-913,5315,-894,5322,-889,5322,-905,5326,-894,5328,-902,5323,-951,5329,-956,5324,-961,5338,-955,5333,-964,5339,-965,5330,-981,5332,-990,5342,-980,5341,-1018,5348,-1001,5356,-1018,5360,-970,5365,-991,5376,-991,5380,-957,5382,-962,5386,-956,5388,-995,5395,-992,5392,-979,5402,-990,5411,-983,5408,-997,5412,-991,5422,-1001,5410,-1012,5422,-1006,5423,-1011,5430,-1000,5426,-988,5424,-998,5420,-991,5428,-984,5426,-977,5431,-984,5434,-979,5432,-933,5415,-914,5429,-905,5421,-851,5426,-862,5428,-847,5436,-866,5448,-847,5450,-821,5452,-827,5465,-812,5457,-846,5464,-842,5462,-867,5470,-880,5476,-846,5479,-853,5476,-841,5482,-856,5485,-849,5483,-833,5486,-838,5488,-831,5492,-845,5495,-837,5500,-846,5503,-833,5516,-828,5512,-816,5522,-798,5517,-800,5514,-786,5526,-780,5520,-782,5510,-770,5522,-770,5517,-771,5522,-779,5527,-764,5512,-753,5495,-768,5507,-745,5529,-753,5528,-726,5539,-739,5524,-694,5505,-726,5505,-705,5520,-696,5522,-612,5518,-605,5507,-606,5505,-597,5498,-599,5479,-569,5463,-593,5468,-557,5449,-543,5434,-552,5451,-556,5458,-570,5444,-563,5435,-571,5438,-558,5428,-558,5423,-586,5410,-590,5404,-604,5410,-626,5398,-614,5402,-636,5390,-637,5386,-624,5367,-624,5358,-609];
function radar() {
  const g = new T.Group(), body = paint('#23282b'), trim = paint('#3a4246');
  const desk = slab([[-.34, 0], [-.34, .36], [-.27, .42], [.17, 1.02], [.32, 1.02], [.32, 0]].map(([x, y]) => [-x, y]), .98, .01); desk.rotateY(-Math.PI / 2); put(g, desk, body);
  const tilt = -Math.atan2(.44, .6), face = new T.Group(); face.position.set(0, .73, .062); face.rotation.x = tilt; g.add(face);
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'), tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
  put(face, new T.CircleGeometry(.3, 64), new T.MeshBasicMaterial({ map: tex }), 0, 0, .014).castShadow = false; put(face, new T.TorusGeometry(.31, .02, 12, 64), trim, 0, 0, .012);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) put(face, tube(.017, .017, .02, 16), glow(['#ffb020', '#7dffb0', '#7dffb0', '#ff5a4d'][s < 0 ? i : 3 - i]), s * .42, .22 - i * .14, .012, Math.PI / 2);
  put(g, tube(.012, .012, .15, 8), trim, .34, .45, .32, .5); put(g, ball(.026, 16), trim, .34, .52, .36);                                                       // the controller's microphone
  const P = [[-62, 18, 1.62], [58, 44, 4.35], [20, -70, .4], [-90, -40, .9], [70, -20, 5.2]].map(p => [...p]), K = 128 / 175, xy = (la, lo) => [128 + (lo / 100 + 7.6) * .596 * 60 * K, 128 - (la / 100 - 53.35) * 60 * K]; let was = 0;
  g.tick = t => {
    const dt = Math.min(.1, Math.max(0, t - was)); was = t; c.fillStyle = '#03160b'; c.fillRect(0, 0, 256, 256); c.beginPath(); for (let i = 0; i < COAST.length; i += 2) c.lineTo(...xy(COAST[i], COAST[i + 1])); c.closePath(); c.fillStyle = '#0a3d20'; c.fill(); c.strokeStyle = '#2bb765'; c.lineWidth = 1.6; c.stroke();
    c.strokeStyle = '#1f8f4c77'; for (const r of [42, 84, 125]) { c.beginPath(); c.arc(128, 128, r, 0, 7); c.stroke(); }
    const a = t * .9; for (let i = 0; i < 22; i++) { c.fillStyle = `rgba(61,255,138,${.3 * (1 - i / 22)})`; c.beginPath(); c.moveTo(128, 128); c.arc(128, 128, 127, a - (i + 1) * .05, a - i * .05); c.fill(); }
    const near = Math.hypot(P[0][0] - P[1][0], P[0][1] - P[1][1]) < 75;
    P.forEach((p, i) => { p[0] += Math.sin(p[2]) * 5 * dt; p[1] += Math.cos(p[2]) * 5 * dt; if (Math.hypot(p[0], p[1]) > 165) { p[0] *= -.97; p[1] *= -.97; } const x = 128 + p[0] * K, y = 128 - p[1] * K; c.save(); c.translate(x, y); c.rotate(p[2]); c.fillStyle = near && i < 2 ? '#ffb020' : '#a4ffc8'; c.beginPath(); c.moveTo(0, -8); c.lineTo(5.5, 6); c.lineTo(0, 3); c.lineTo(-5.5, 6); c.fill(); c.restore(); });
    if (near) { c.strokeStyle = '#ffb020'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(128 + P[0][0] * K, 128 - P[0][1] * K); c.lineTo(128 + P[1][0] * K, 128 - P[1][1] * K); c.stroke(); } tex.needsUpdate = true;
  };
  g.sway = .4; return g;
}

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
  g.tick = t => wheels.forEach(w => w.rotation.z = t * 5); g.turn = -.25;
  return g;
}

// an asteroid parked on O'Connell Street, between the shops and the Spire
function parked() {
  const g = new T.Group(), road = paint('#565d66'), path = paint('#c9ccd2'); put(g, box(1.16, .03, .74), path, 0, .015, 0); put(g, box(1.16, .034, .3), road, 0, .017, .1);
  for (let i = -5; i < 6; i++) put(g, box(.05, .002, .012), paint('#ffffff'), i * .1, .035, .1);
  const tones = ['#c9785a', '#e8dcc0', '#a9543f', '#d9a066', '#b8b2a4', '#c4664b'], glass = paint('#24324c'); let x = -.58;
  [.2, .17, .22, .17, .2, .2].forEach((w, i) => { const h = [.34, .42, .37, .45, .36, .41][i]; put(g, box(w - .006, h, .17), paint(tones[i]), x + w / 2, .03 + h / 2, -.26); put(g, box(w - .02, .055, .004), paint('#1f2a24'), x + w / 2, .075, -.173);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) put(g, box(.026, .05, .004), glass, x + w * (k + .5) / 3, .15 + r * .085, -.173); x += w; });
  put(g, tube(.002, .011, .66, 12), paint('#eef2f6'), -.4, .36, -.06);                      // the Spire
  const geo = new T.IcosahedronGeometry(.2, 3), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = new T.Vector3().fromBufferAttribute(p, i), n = v.clone().normalize(); v.multiplyScalar(1 + .13 * Math.sin(n.x * 4 + 2) * Math.cos(n.y * 5) + .09 * Math.sin(n.z * 8 + n.y * 4)); v.x *= 1.35; p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals(); const rock = put(g, geo, paint('#a08d7a', { flatShading: true }), .1, .25, .1);
  const bus = new T.Group(); bus.position.set(-.42, .034, .17); g.add(bus); put(bus, box(.15, .1, .05), paint('#ffd23f'), 0, .062, 0); for (const y of [.045, .09]) put(bus, box(.13, .022, .052), glass, 0, y, 0); for (const s of [-1, 1]) put(bus, tube(.013, .013, .054, 12), glow('#16181a'), s * .045, .013, 0, Math.PI / 2);
  g.tick = t => { rock.rotation.y = t * .25; rock.position.y = .25 + Math.sin(t * 1.4) * .012; bus.position.x = -.42 + Math.sin(t * .8) * .03; };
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

export const EXHIBITS = [radar, bunker, racer, parked, weather];
export const LININGS = ['#b9ee3f', '#ff6a3d', '#ffc21a', '#6a4cff', '#35c4c4'];
