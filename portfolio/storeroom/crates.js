// How the crane takes one out, t seconds after the hook bites: whipped forward, clear of the pile, then up.
// The falls and the page both use this, so what falls agrees with what is seen.
const ease = t => (t = Math.min(1, Math.max(0, t)), t * t * (3 - 2 * t));
export const PULL = 1.9;
export const haul = t => ({ pull: ease(t / .62), up: ease((t - .6) / 1.5), over: ease((t - .62) / 1.35) });

// The names must match the list in more.html. A project in the list but not here has no crate, and one here must be in the list.
export const NAMES = ['Irish ATC Simulator', 'The Bunker', 'Downforce Racing', 'Jet Propel Air', 'Atomarium', 'Space Desk', 'Close Calls', 'Teach Sacra', 'Saggart Weather, Corrected', 'Games Hub'];
// The ten crates: size in metres (wide, high, deep), and where each one stands in the two piles.
// Change anything here and the falls have to be worked out again with bake.mjs.
export const SIZES = [
  [1.42, 1.12, 1.05],  // Irish ATC Simulator
  [1.56, 1.16, 1.15],  // The Bunker
  [2.70, 0.90, 1.20],  // Downforce Racing
  [2.30, 0.95, 1.15],  // Jet Propel Air
  [1.50, 1.50, 1.20],  // Atomarium
  [1.40, 0.98, 1.05],  // Space Desk
  [1.36, 1.16, 1.05],  // Close Calls
  [1.16, 1.95, 1.10],  // Teach Sacra
  [1.90, 0.95, 1.05],  // Saggart Weather, Corrected
  [1.30, 1.46, 1.05],  // Games Hub
];
// Each crate: x, height of its base, z, turn. The walls keep the falls in the picture: sides, back, front, and how far across can be seen.
export const STACKS = {
  wide: {
    wall: { x: 6, back: -1.15, front: 4, see: 4.05 },
    stack: [
      [3.05, 1.95, 0, 0.05],
      [-2.85, 0, 0.02, 0.05],
      [-0.62, 0, 0, -0.02],
      [-0.72, 0.90, -0.03, 0.05],
      [1.62, 0, 0.02, 0.04],
      [1.60, 2.96, 0, 0.05],
      [-2.78, 1.16, -0.03, -0.09],
      [3.08, 0, 0, -0.06],
      [-0.60, 1.85, 0.02, -0.07],
      [1.66, 1.50, -0.02, -0.08],
    ],
  },
  tall: {
    wall: { x: 2.95, back: -1.15, front: 4, see: 2.55 },
    stack: [
      [1.50, 3.45, 0, -0.04],
      [-1.38, 0.90, 0.02, 0.04],
      [-0.80, 0, 0, -0.02],
      [-0.73, 2.06, 0, -0.04],
      [1.50, 1.95, 0, 0.03],
      [1.46, 4.57, 0, 0.05],
      [0.04, 0.90, -0.02, -0.03],
      [1.46, 0, 0.02, -0.05],
      [-0.80, 3.01, -0.02, 0.05],
      [-1.00, 3.96, 0.02, -0.08],
    ],
  },
};
