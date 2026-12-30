// How the crane takes one out, t seconds after the hook bites: whipped forward, clear of the pile, then up.
// The falls and the page both use this, so what falls agrees with what is seen.
const ease = t => (t = Math.min(1, Math.max(0, t)), t * t * (3 - 2 * t));
export const PULL = 1.9;
export const haul = t => ({ pull: ease(t / .62), up: ease((t - .6) / 1.5), over: ease((t - .62) / 1.35) });

// The names must match the list in more.html. A project in the list but not here has no crate, and one here must be in the list.
export const NAMES = ['Irish ATC Simulator', 'The Bunker', 'Downforce Racing', 'Space Desk', 'Saggart Weather, Corrected'];
// The five crates: size in metres (wide, high, deep), and where each one stands. On a wide screen they make two piles, on a phone one tower.
// Change anything here and the falls have to be worked out again with bake.mjs.
export const SIZES = [
  [1.72, 1.45, 1.20],  // Irish ATC Simulator
  [1.80, 1.55, 1.30],  // The Bunker
  [2.95, 1.15, 1.35],  // Downforce Racing
  [1.66, 1.55, 1.25],  // Space Desk
  [2.55, 1.20, 1.25],  // Saggart Weather, Corrected
];
// Each crate: x, height of its base, z, turn. The walls keep the falls in the picture: sides, back, front, and how far across can be seen.
export const STACKS = {
  wide: {
    wall: { x: 6, back: -1.15, front: 4, see: 3.85 },
    stack: [
      [-1.05, 2.35, 0.01, -0.07],
      [1.55, 0, 0.02, -0.04],
      [-1.22, 0, 0, 0.02],
      [1.48, 1.55, -0.01, 0.07],
      [-1.38, 1.15, -0.02, 0.05],
    ],
  },
  tall: {
    wall: { x: 2.95, back: -1.15, front: 4, see: 2.55 },
    stack: [
      [0.25, 3.90, 0.26, 0.06],
      [-0.72, 1.15, 0.01, 0.04],
      [0.00, 0.00, 0.00, -0.02],
      [1.04, 1.15, -0.01, -0.03],
      [0.10, 2.70, 0.10, -0.05],
    ],
  },
};
