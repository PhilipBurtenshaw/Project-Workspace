// Works out how the crates fall, once, on this computer, and saves the movements.
// The page plays them back, so visitors never download a physics engine.
//   npm i @dimforge/rapier3d-compat@0.21 && node bake.mjs   (run it in this folder)
import R from '@dimforge/rapier3d-compat';
import { writeFileSync } from 'node:fs';
import { SIZES, STACKS, haul, PULL } from './crates.js';

await R.init();
const HZ = 60, KEEP = 2;               // simulate at 60 a second, keep every second frame
const S = 1 / 3000, Q = 1 / 32000;     // storage steps: a third of a millimetre, and fine turns
const yawQ = a => ({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) });

function room(stack, wall) {
  const w = new R.World({ x: 0, y: -9.81, z: 0 });
  w.timestep = 1 / HZ; w.integrationParameters.numSolverIterations = 12;
  const slab = (x, y, z, hx, hy, hz) => w.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(.8));
  slab(0, -1, 0, 20, 1, 20);                      // floor
  slab(0, 5, wall.back - 1, 20, 10, 1);           // the wall behind
  slab(-wall.x - 1, 5, 0, 1, 10, 20); slab(wall.x + 1, 5, 0, 1, 10, 20); // keeps the pile in the picture
  slab(0, 5, wall.front + 1, 20, 10, 1);
  const bodies = stack.map(([x, y, z, yaw], i) => {
    const b = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y + SIZES[i][1] / 2, z).setRotation(yawQ(yaw)).setLinearDamping(.05).setAngularDamping(.25));
    const [a, h, d] = SIZES[i];
    b.box = w.createCollider(R.ColliderDesc.cuboid(a / 2, h / 2, d / 2).setFriction(.55).setRestitution(.08).setDensity(180), b);
    return b;
  });
  return { w, bodies };
}
const pose = b => { const t = b.translation(), q = b.rotation(); return [t.x, t.y, t.z, q.x, q.y, q.z, q.w]; };
const far = (a, b) => Math.max(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), 1.4 * Math.max(0, 1 - Math.abs(a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6])) ** .5);

const TRIES = 260;
function run(stack, wall, rest, k, nudge) {
  const { w, bodies } = room(stack, wall);
  bodies.forEach((b, i) => { const p = rest[i]; b.setTranslation({ x: p[0], y: p[1], z: p[2] }, true); b.setRotation({ x: p[3], y: p[4], z: p[5], w: p[6] }, true); });
  const b = bodies[k], p = rest[k]; b.box.setFriction(.05); b.box.setFrictionCombineRule(R.CoefficientCombineRule.Min); const push = nudge?.(bodies); b.setBodyType(R.RigidBodyType.KinematicPositionBased, true); const frames = [rest.map(q => [...q])];
  for (let f = 1; f <= HZ * 8; f++) {
    const t = f / HZ, { pull, up } = haul(t);
    b.setNextKinematicTranslation({ x: p[0], y: p[1] + 5.5 * up, z: p[2] + pull * PULL + up * .8 });
    if (push && f === 28) bodies.forEach((o, i) => { if (i !== k && !o.isSleeping() && o.translation().y > SIZES[i][1] * .5 + .3) { const v = o.linvel(); if (Math.hypot(v.x, v.y, v.z) > .12) o.setLinvel({ x: v.x + push[i][0], y: v.y, z: v.z + push[i][2] }, true); } });
    w.step(); if (t > 2.4) b.setEnabled(false); if (f % KEEP === 0) frames.push(bodies.map(pose));
  }
  const last = frames.at(-1), moved = SIZES.map((_, i) => i).filter(i => i !== k && frames.some(fr => far(fr[i], rest[i]) > .01));
  let n = frames.length - 1; while (n > 1 && frames[n].every((q, i) => i === k || far(q, last[i]) < .006)) n--;
  n = Math.min(frames.length - 1, Math.max(n + 2, Math.round(1.6 * HZ / KEEP))); const cut = frames.slice(0, n + 1); cut[n] = cut[n].map((q, i) => i === k ? q : last[i]);
  let score = 0, note = '';
  for (const i of moved) {
    const lifted = Math.max(...frames.map(fr => fr[i][1])) - rest[i][1]; if (lifted > .3) { score += 10 * lifted; note += ' lifted' + i; }
    const [x, y, z, a, b, c, d] = last[i], s = SIZES[i]; let X = 0, Z = -9;
    for (const u of [-1, 1]) for (const v of [-1, 1]) for (const m of [-1, 1]) {
      const p = [u * s[0] / 2, v * s[1] / 2, m * s[2] / 2], t = [2 * (b * p[2] - c * p[1]), 2 * (c * p[0] - a * p[2]), 2 * (a * p[1] - b * p[0])]; X = Math.max(X, Math.abs(x + p[0] + d * t[0] + b * t[2] - c * t[1])); Z = Math.max(Z, z + p[2] + d * t[2] + a * t[1] - b * t[0]);
    }
    if (Z > wall.front - .03) { score += 20; note += ' front' + i; } if (X > wall.x - .03) { score += 3; note += ' side' + i; } score += Math.max(0, X - wall.see) * 8 + Math.max(0, Z - 2.75) * 5;
    if (Math.hypot(...Object.values(bodies[i].linvel())) > .02) { score += 20; note += ' moving' + i; }
    const face = 1 - 2 * (a * a + b * b); score += (1 - face) * .45;                       // better if its name still faces the front
    const up = 1 - 2 * (a * a + c * c); score += Math.max(0, .5 - Math.abs(up)) * .3; score -= Math.min(2.6, far(last[i], rest[i])) * .7 + Math.min(.25, 1 - Math.abs(up)) * 1.2;
  }
  score += Math.max(0, n * KEEP / HZ - 3.6) * .8; w.free();
  return { n: n + 1, moved, score, note, data: cut.flatMap(fr => moved.flatMap(i => fr[i].map((v, j) => Math.round(v / (j < 3 ? S : Q))))) };
}

const out = {};
for (const [name, { stack, wall }] of Object.entries(STACKS)) {
  // let it settle first, so the page starts from a pile that really stands
  const s = room(stack, wall); for (let i = 0; i < HZ * 4; i++) s.w.step();
  const rest = s.bodies.map(pose);
  const drift = rest.map((p, i) => Math.hypot(p[0] - stack[i][0], p[1] - stack[i][1] - SIZES[i][1] / 2, p[2] - stack[i][2]));
  console.log(name, 'settles, largest shift', Math.max(...drift).toFixed(3));
  // Try the same lift many times with tiny differences and keep the best-looking fall:
  // everything in the picture, nothing propped on the invisible walls, nothing still moving.
  const clips = [];
  for (let k = 0; k < SIZES.length; k++) {
    let best; let seed = 11 + k; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 * 2 - 1;
    for (let go = 0; go < TRIES; go++) { const r = run(stack, wall, rest, k, go ? bodies => bodies.map(() => [rnd() * 1.3, 0, rnd() * .9 + .7]) : null); if (!best || r.score < best.score) best = r; if (!best.moved.length) break; }
    console.log(' ', k, 'moves', best.moved.join(',') || 'nothing', ((best.n - 1) * KEEP / HZ).toFixed(1) + 's', 'score', best.score.toFixed(2), best.note); clips.push(best);
  }
  out[name] = { rest: rest.map(r => r.map(v => +v.toFixed(4))), clips: clips.map(c => [c.n, c.moved, Buffer.from(Int16Array.from(c.data).buffer).toString('base64')]) };
}
for (const [name, o] of Object.entries(out)) writeFileSync(`falls-${name}.js`,
  `// Made by bake.mjs: how the pile falls when each crate is taken out. Positions, then turns, 30 frames a second.\nexport default ${JSON.stringify(o)};\n`);
