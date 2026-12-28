import type { Vec3 } from '@pocketknives/core';
import type { PaintedMesh } from './solids.js';

/** The way to the sun, in game coordinates: low over the south-west, an hour before it goes behind the blocks. */
export const TO_SUN: Vec3 = (() => {
  const [bearing, height] = [-2.45, 0.56];
  return [Math.cos(bearing) * Math.cos(height), Math.sin(bearing) * Math.cos(height), Math.sin(height)];
})();

/** The colour the air goes with distance: what the sky is at the horizon. */
export const HAZE = '#f0cda6';

type Rgb = readonly [number, number, number];
const HORIZON: Rgb = [0.945, 0.805, 0.65];
const MIDDLE: Rgb = [0.72, 0.79, 0.82];
const TOP: Rgb = [0.36, 0.55, 0.72];
const SUNLIGHT: Rgb = [1, 0.93, 0.74];

const between = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** The sky's colour looking along a unit vector: peach at the rooftops, blue overhead, gold round the sun. */
export const skyColor = (to: Vec3): Rgb => {
  const up = Math.max(0, to[2]);
  const plain = up < 0.3 ? between(HORIZON, MIDDLE, (up / 0.3) ** 0.8) : between(MIDDLE, TOP, Math.min(1, (up - 0.3) / 0.6));
  const facing = Math.max(0, to[0] * TO_SUN[0] + to[1] * TO_SUN[1] + to[2] * TO_SUN[2]);
  return between(plain, SUNLIGHT, Math.min(1, 0.35 * facing ** 6 + 0.5 * facing ** 60 + facing ** 1600));
};

const DOME = 190;
const [AROUND, UP] = [96, 40];

/** The sky as a dome coloured corner by corner. Lit by nothing; seen from inside. */
export const skyDome = (): PaintedMesh => {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= UP; j++) {
    const height = -0.12 + (Math.PI / 2 + 0.12) * (j / UP);
    for (let i = 0; i <= AROUND; i++) {
      const turn = (i / AROUND) * Math.PI * 2;
      const to: Vec3 = [Math.cos(turn) * Math.cos(height), Math.sin(turn) * Math.cos(height), Math.sin(height)];
      positions.push(to[0] * DOME, to[1] * DOME, to[2] * DOME);
      colors.push(...skyColor(to), 1);
      if (i < AROUND && j < UP) {
        const at = j * (AROUND + 1) + i;
        indices.push(at, at + 1, at + AROUND + 2, at, at + AROUND + 2, at + AROUND + 1);
      }
    }
  }
  return { positions, normals: positions.map(() => 0), indices, colors };
};
