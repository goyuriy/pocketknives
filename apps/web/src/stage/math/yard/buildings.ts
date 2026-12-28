import { seededRandom, type Vec3 } from '@pocketknives/core';
import { mixHex } from '../color.js';
import { bar, box, panel, type Solid } from './solids.js';

/** What stands round the yard, split by whether the evening light falls on it or it gives its own. */
export type Built = { readonly lit: readonly Solid[]; readonly glowing: readonly Solid[] };

const FLOOR = 2.9;
const BAY = 3.1;
const GLASS = ['#5d7486', '#4d6274', '#6d8798'];
const LAMPLIGHT = ['#ffd58a', '#ffc46b', '#ffe3ac'];

/**
 * A panel block, its front along `-y` with its middle at the origin: slabs
 * with their seams showing, a window to every bay, balconies up some of them,
 * a door and canopy to every stairwell, and here and there a light on.
 */
export const panelBlock = (bays: number, floors: number, wall: string, trim: string, seed: number): Built => {
  const random = seededRandom(seed);
  const pick = <T>(from: readonly T[]): T => from[Math.floor(random() * from.length)]!;
  const width = bays * BAY;
  const height = floors * FLOOR + 0.9;
  const left = -width / 2;
  const lit: Solid[] = [
    box([left, 0, 0], [-left, 11, height], wall),
    box([left - 0.15, -0.15, height], [-left + 0.15, 11.15, height + 0.45], mixHex(wall, '#3a332e', 0.35)),
    box([left, -0.06, 0], [-left, 0, 0.75], mixHex(wall, '#3a332e', 0.45)),
  ];
  const glowing: Solid[] = [];
  const seam = mixHex(wall, '#3a332e', 0.22);
  for (let f = 0; f <= floors; f++) lit.push(box([left, -0.03, 0.82 + f * FLOOR], [-left, 0, 0.9 + f * FLOOR], seam));
  for (let b = 0; b <= bays; b++) lit.push(box([left + b * BAY - 0.04, -0.03, 0.8], [left + b * BAY + 0.04, 0, height], seam));

  for (let b = 0; b < bays; b++) {
    const x = left + (b + 0.5) * BAY;
    const stairwell = b % 5 === 2;
    const balcony = !stairwell && b % 5 !== 0 && b % 2 === 1;
    if (stairwell) {
      lit.push(box([x - 0.7, -0.08, 0], [x + 0.7, 0, 2.3], '#6b4a35'), box([x - 1.2, -1.5, 2.45], [x + 1.2, 0, 2.6], mixHex(wall, '#3a332e', 0.4)));
      lit.push(bar([x - 1.1, -1.4, 0], [x - 1.1, -1.4, 2.45], 0.05, 0.05, '#7d7a74'), bar([x + 1.1, -1.4, 0], [x + 1.1, -1.4, 2.45], 0.05, 0.05, '#7d7a74'));
    }
    for (let f = stairwell ? 1 : 0; f < floors; f++) {
      const z = 0.9 + f * FLOOR + 0.75;
      const [half, tall] = stairwell ? [0.45, 1] : [0.78, 1.45];
      lit.push(box([x - half - 0.09, -0.07, z - 0.09], [x + half + 0.09, 0, z + tall + 0.09], trim));
      const glass: Vec3[] = [[x - half, -0.09, z], [x + half, -0.09, z], [x + half, -0.09, z + tall], [x - half, -0.09, z + tall]];
      if (random() < 0.24) glowing.push(panel(glass, pick(LAMPLIGHT)));
      else lit.push(panel(glass, pick(GLASS)));
      lit.push(box([x - 0.03, -0.11, z], [x + 0.03, -0.08, z + tall], trim));
      if (balcony && f > 0) {
        const side = pick(['#7fa3a8', '#c98d5e', '#b8b09f', '#8fa878', '#a86a55']);
        const low = z - 0.72;
        lit.push(box([x - 1.35, -1.05, low - 0.14], [x + 1.35, 0, low], mixHex(wall, '#3a332e', 0.3)));
        lit.push(box([x - 1.35, -1.08, low], [x + 1.35, -1.02, low + 0.95], side));
        lit.push(box([x - 1.38, -1.05, low], [x - 1.32, 0, low + 0.95], side), box([x + 1.32, -1.05, low], [x + 1.38, 0, low + 0.95], side));
      }
    }
  }
  for (let i = 0; i < bays / 3; i++) {
    const x = left + 2 + random() * (width - 4);
    lit.push(bar([x, 4, height], [x, 4, height + 2.2], 0.03, 0.02, '#4a4744', 5), bar([x - 0.6, 4, height + 1.9], [x + 0.6, 4, height + 1.9], 0.02, 0.02, '#4a4744', 5));
  }
  return { lit, glowing };
};

/** A row of tin garages, doors along `-y`, each painted with whatever was in the shed. */
export const garages = (count: number, seed: number): readonly Solid[] => {
  const random = seededRandom(seed);
  const doors = ['#8d5a41', '#5f7a6b', '#6f7f8c', '#a47b4c', '#7a4a42', '#58695a'];
  return Array.from({ length: count }, (_, i) => {
    const x = (i - count / 2) * 3.4;
    const color = doors[Math.floor(random() * doors.length)]!;
    const tall = 2.35 + random() * 0.25;
    const shell = mixHex(color, '#8a8178', 0.55);
    return [
      box([x, 0, 0], [x + 3.25, 5.6, tall], shell),
      box([x - 0.06, -0.12, tall], [x + 3.31, 5.7, tall + 0.1], mixHex(shell, '#2c2724', 0.35)),
      box([x + 0.2, -0.05, 0.08], [x + 1.6, 0, tall - 0.2], color),
      box([x + 1.65, -0.05, 0.08], [x + 3.05, 0, tall - 0.2], color),
      ...[0.55, 0.9, 1.25, 2.0, 2.35, 2.7].map((at) => box([x + at, -0.075, 0.15], [x + at + 0.05, -0.05, tall - 0.27], mixHex(color, '#221d1a', 0.25))),
      box([x + 1.5, -0.11, 1.05], [x + 1.75, -0.05, 1.2], '#3b3734'),
    ];
  }).flat();
};
