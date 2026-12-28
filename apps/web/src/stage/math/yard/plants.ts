import { seededRandom, type Vec2, type Vec3 } from '@pocketknives/core';
import { facet } from '../loft.js';
import { mixHex } from '../color.js';
import { bar, clump, type Solid } from './solids.js';

const LEAVES = ['#6f8f3e', '#7d9a45', '#5f8040', '#8ea04a', '#a39a45'];

/** A chestnut or a lime: a short trunk, a few boughs, and clumps of leaves piled into a crown. */
export const broadTree = (height: number, seed: number): readonly Solid[] => {
  const random = seededRandom(seed);
  const leaf = LEAVES[Math.floor(random() * LEAVES.length)]!;
  const trunk = height * 0.36;
  const wide = height * 0.24;
  const boughs = Array.from({ length: 6 }, (_, i): Vec3 => {
    const angle = (i / 6) * Math.PI * 2 + random();
    const out = wide * (0.55 + random() * 0.4);
    return [Math.cos(angle) * out, Math.sin(angle) * out, trunk + height * (0.12 + random() * 0.22)];
  });
  return [
    bar([0, 0, 0], [0.05, 0, trunk], height * 0.032, height * 0.022, '#6a4d38'),
    ...boughs.map((to) => bar([0.05, 0, trunk * 0.92], to, height * 0.014, height * 0.006, '#6a4d38', 6)),
    clump([0, 0, height * 0.74], [wide, wide, height * 0.24], mixHex(leaf, '#f1d77a', 0.14), seed),
    ...boughs.map((at, i) => clump(at, [wide * 0.72, wide * 0.72, height * 0.15], mixHex(leaf, i % 2 ? '#2f4a2a' : '#f1d77a', 0.1 + random() * 0.08), seed + i + 1)),
  ];
};

/** A birch: a thin white trunk flecked with black, and leaves hung loosely down it. */
export const birch = (height: number, seed: number): readonly Solid[] => {
  const random = seededRandom(seed);
  const flecks = Array.from({ length: 9 }, (_, i): Solid => {
    const z = height * (0.06 + 0.06 * i);
    return bar([0.02 * Math.cos(i * 2), 0.02 * Math.sin(i * 2), z], [0.02 * Math.cos(i * 2), 0.02 * Math.sin(i * 2), z + 0.05 + random() * 0.09], height * 0.0142, height * 0.014, '#37322e', 7);
  });
  return [
    bar([0, 0, 0], [0, 0, height * 0.92], height * 0.0155, height * 0.006, '#ece6da'),
    ...flecks,
    ...Array.from({ length: 6 }, (_, i) => {
      const angle = i * 2.4 + random();
      const up = 0.48 + i * 0.09;
      const out = height * 0.085 * (1.35 - up * 0.7);
      return clump([Math.cos(angle) * out, Math.sin(angle) * out, height * up], [height * 0.105, height * 0.105, height * 0.105], mixHex('#93a64c', i % 2 ? '#e8cf68' : '#5f7f3d', 0.25), seed + i);
    }),
  ];
};

export const bush = (size: number, seed: number): readonly Solid[] => [
  clump([0, 0, size * 0.42], [size * 0.7, size * 0.6, size * 0.5], '#5f7f3d', seed),
  clump([size * 0.5, size * 0.1, size * 0.32], [size * 0.45, size * 0.45, size * 0.38], '#6f8f3e', seed + 1),
  clump([-size * 0.45, -size * 0.1, size * 0.3], [size * 0.42, size * 0.46, size * 0.36], '#567638', seed + 2),
];

/** Blades of grass in little tufts, thick on the lawn and thinning out towards the trodden ground. */
export const tufts = (count: number, bare: (at: Vec2) => number, reach: number, seed: number): readonly Solid[] => {
  const random = seededRandom(seed);
  const greens = ['#7f9447', '#8fa04e', '#6f873f', '#a3a553'];
  const out: Solid[] = [];
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    const far = Math.sqrt(random()) * reach;
    const at: Vec2 = [Math.cos(angle) * far, Math.sin(angle) * far];
    if (random() < bare(at)) continue;
    const color = greens[Math.floor(random() * greens.length)]!;
    for (let blade = 0; blade < 3; blade++) {
      const lean = random() * Math.PI * 2;
      const tall = 0.1 + random() * 0.15;
      const root: Vec2 = [at[0] + (random() - 0.5) * 0.14, at[1] + (random() - 0.5) * 0.14];
      const across: Vec2 = [Math.sin(lean) * 0.016, -Math.cos(lean) * 0.016];
      const mesh = facet([
        [root[0] - across[0], root[1] - across[1], 0],
        [root[0] + across[0], root[1] + across[1], 0],
        [root[0] + Math.cos(lean) * tall * 0.45, root[1] + Math.sin(lean) * tall * 0.45, tall],
      ]);
      // Lit like the ground it grows from, not by which way each blade happens to lean.
      out.push({ color, mesh: { ...mesh, normals: [0, 0, 1, 0, 0, 1, 0, 0, 1] } });
    }
  }
  return out;
};
