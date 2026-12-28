import type { Vec2 } from '@pocketknives/core';
import { garages, panelBlock } from './buildings.js';
import { birch, broadTree, bush, tufts } from './plants.js';
import { bench, carpetFrame, football, lampPost, oldCar, sandpit, swings, tyres, washing } from './playthings.js';
import { clump, melded, placed, type PaintedMesh, type Solid } from './solids.js';

/**
 * The courtyard the circle is scratched in: panel blocks on two sides, a row
 * of garages on the third, and between them everything that is always there —
 * swings, a sandpit, benches, washing, the carpet frame, somebody's car.
 *
 * Pure data, and the same yard every time. Nothing in it is part of the game:
 * the circle is ten metres across the middle, and everything stands clear.
 */
export type Yard = {
  /** What stands near enough for its shadow to reach the circle. */
  readonly near: PaintedMesh;
  /** The blocks, the garages and the trees by them. */
  readonly far: PaintedMesh;
  readonly grass: PaintedMesh;
  /** Lit windows and lamps, which glow whatever the light. */
  readonly glowing: PaintedMesh;
  readonly clouds: PaintedMesh;
};

/** How far from the middle the trodden earth gives way to grass, on average, and how far the lawn's tufts go. */
export const TRODDEN = 13;
const LAWN = 34;

/** How bare the ground is at a point, 1 trodden earth to 0 thick grass: a rough edge, and a path worn to the door. */
export const bareness = ([x, y]: Vec2): number => {
  const angle = Math.atan2(y, x);
  const edge = TRODDEN + Math.sin(angle * 3 + 1) * 0.9 + Math.sin(angle * 7) * 0.45 + Math.sin(angle * 13 + 2) * 0.25;
  const patch = (edge + 1.1 - Math.hypot(x, y)) / 2.2;
  const path = y > 8 ? (1.35 - Math.abs(x - 6 - Math.sin(y * 0.22) * 1.6)) / 0.9 : 0;
  return Math.min(1, Math.max(0, Math.max(patch, path)));
};

const north = panelBlock(17, 5, '#d8c6a8', '#efe8da', 11);
const west = panelBlock(13, 5, '#c7bfb4', '#ece7de', 23);
const south = panelBlock(15, 9, '#cdb9a4', '#ece4d8', 37);
const lamps: readonly (readonly [Vec2, number])[] = [
  [[-13.2, 13.4], -0.8],
  [[16.5, -11], 2.4],
];

const lampParts = lamps.map(([at, turn]) => {
  const { post, glow } = lampPost();
  return { post: placed(post, at, turn), glow: placed(glow, at, turn) };
});

const near: readonly (readonly Solid[])[] = [
  placed(broadTree(9.5, 4), [16.8, 8.2]),
  placed(birch(9, 7), [14.4, -16.2]),
  placed(birch(7.6, 8), [16.6, -17.6]),
  placed(broadTree(8, 9), [-17.4, 10.4]),
  placed(birch(8.4, 12), [-15.2, -14.6]),
  placed(swings(), [-17.2, -2.6], Math.PI / 2 - 0.12),
  placed(sandpit(), [-16.4, 4.6], 0.2),
  placed(bench(), [3.2, 15.4], 0.06),
  placed(bench('#5f8a78'), [-15, 9.2], 0.95),
  placed(bench('#b3603f'), [15.2, 3.4], -Math.PI / 2 + 0.1),
  placed(washing(), [-6.6, 17.6], -0.1),
  placed(carpetFrame(), [16.4, -4.6], Math.PI / 2 + 0.2),
  placed(tyres(9), [10.8, 15.4], -0.35),
  placed(tyres(7), [-10.6, -14.2], 0.7),
  placed(bush(1.7, 21), [12.2, 17.4], 0.4),
  placed(bush(1.4, 22), [-19.4, 7.6], 1.4),
  placed(bush(1.9, 25), [-12.8, -17], 2),
  placed(football(), [12.1, -7.4]),
  ...lampParts.map(({ post }) => post),
];

const far: readonly (readonly Solid[])[] = [
  placed(north.lit, [2, 33]),
  placed(west.lit, [-41, 0], Math.PI / 2),
  placed(south.lit, [10, -62], Math.PI),
  placed(garages(7, 3), [27, -1], -Math.PI / 2),
  placed(oldCar('#c9b98e'), [22, 13.4], 1.45),
  placed(oldCar('#4f7f8f'), [-22, 25.4], 0.08),
  placed(broadTree(11, 31), [-24.4, -14]),
  placed(broadTree(12, 32), [-27, 14]),
  placed(broadTree(10.5, 33), [7.5, -25.5]),
  placed(broadTree(12.5, 34), [-7, -28]),
  placed(birch(10, 35), [24.5, -21]),
  placed(birch(11, 36), [21.4, -26]),
  placed(broadTree(9, 38), [-12.6, 27]),
  placed(broadTree(8.4, 39), [17.5, 26.8]),
  placed(birch(9.6, 40), [-22, -25]),
  placed(broadTree(13, 41), [33, -29]),
  placed(broadTree(12, 42), [-34, -33]),
];

const CLOUDS: readonly (readonly [number, number, number])[] = [[-1.9, 34, 1.2], [-0.4, 44, 1.6], [0.7, 30, 1], [1.7, 40, 1.4], [2.7, 33, 1.1], [3.7, 46, 1.5]];

const clouds: readonly Solid[] = CLOUDS.flatMap(([bearing, up, size], c) =>
  [-1.3, -0.45, 0.4, 1.2].map((side, i) => {
    const turn = bearing + side * 0.055 * size;
    const tall = [2.4, 3.8, 3.2, 1.8][i]! * size;
    return clump([Math.cos(turn) * 125, Math.sin(turn) * 125, up + i * 0.4], [6.4 * size, 6.4 * size, tall], '#ffe9d2', c * 9 + i, 0.1);
  }),
);

/** Builds the yard. A few tens of milliseconds: do it once. */
export const createYard = (): Yard => ({
  near: melded(near.flat()),
  far: melded(far.flat()),
  grass: melded(tufts(5200, bareness, LAWN, 77)),
  glowing: melded([...placed(north.glowing, [2, 33]), ...placed(west.glowing, [-41, 0], Math.PI / 2), ...placed(south.glowing, [10, -62], Math.PI), ...lampParts.flatMap(({ glow }) => glow)]),
  clouds: melded(clouds),
});
