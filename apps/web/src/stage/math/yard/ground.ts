import { seededRandom } from '@pocketknives/core';
import type { PaintedMesh } from './solids.js';
import { bareness } from './yard.js';

/** How far the ground goes before the haze has it. */
const EDGE = 180;
const AROUND = 200;

type Rgb = readonly [number, number, number];
const EARTH: Rgb = [0.6, 0.465, 0.335];
const GRASS: Rgb = [0.475, 0.55, 0.265];
const DRY_GRASS: Rgb = [0.62, 0.58, 0.315];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Rings out from the middle: close together where earth turns to grass and the path runs, sparse beyond. */
const RINGS: readonly number[] = [
  0, 4, 8, 10, 11,
  ...Array.from({ length: 16 }, (_, i) => 11.5 + i * 0.35),
  ...Array.from({ length: 16 }, (_, i) => 17.5 + i),
  36, 42, 52, 70, 100, EDGE,
];

/** The yard's ground: trodden earth in the middle, grass round it, a worn path to the door — all in the corners' colours. */
export const yardGround = (): PaintedMesh => {
  const random = seededRandom(5);
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  RINGS.forEach((radius, ring) => {
    for (let i = 0; i <= AROUND; i++) {
      const turn = (i / AROUND) * Math.PI * 2;
      const [x, y] = [Math.cos(turn) * radius, Math.sin(turn) * radius];
      const patchy = 0.5 + 0.25 * Math.sin(x * 0.31 + 2) + 0.25 * Math.sin(y * 0.27 + x * 0.11);
      const color = mix(mix(GRASS, DRY_GRASS, patchy), EARTH, bareness([x, y]));
      const shade = i === AROUND || radius < 12 ? 1 : 0.96 + random() * 0.08;
      positions.push(x, y, 0);
      colors.push(color[0] * shade, color[1] * shade, color[2] * shade, 1);
      if (i < AROUND && ring + 1 < RINGS.length) {
        const at = ring * (AROUND + 1) + i;
        indices.push(at, at + AROUND + 1, at + AROUND + 2, at, at + AROUND + 2, at + 1);
      }
    }
  });
  return { positions, normals: positions.map((_, i) => (i % 3 === 2 ? 1 : 0)), indices, colors };
};
