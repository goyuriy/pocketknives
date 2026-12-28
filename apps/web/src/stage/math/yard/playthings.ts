import type { Vec3 } from '@pocketknives/core';
import { bar, box, clump, panel, turned, type Solid } from './solids.js';

const STEEL = '#6f7d84';
const PLANK = '#a9784d';
const SUNNY = '#e0b04b';
const SKY = '#4f87a6';
const BRICK = '#c25b45';

/** Two seats on chains from an A-frame, painted and repainted. Along `x`. */
export const swings = (): readonly Solid[] => {
  const frame = (x: number) => [bar([x, -1.15, 0], [x, 0, 2.5], 0.05, 0.045, SKY), bar([x, 1.15, 0], [x, 0, 2.5], 0.05, 0.045, SKY)];
  const seat = (x: number, swung: number): Solid[] => {
    const [y, z] = [Math.sin(swung) * 1.9, 2.48 - Math.cos(swung) * 1.9];
    return [
      bar([x - 0.24, 0, 2.48], [x - 0.24, y, z], 0.012, 0.012, STEEL, 5),
      bar([x + 0.24, 0, 2.48], [x + 0.24, y, z], 0.012, 0.012, STEEL, 5),
      box([x - 0.3, y - 0.13, z - 0.03], [x + 0.3, y + 0.13, z + 0.02], BRICK),
    ];
  };
  return [...frame(-1.7), ...frame(1.7), bar([-1.7, 0, 2.5], [1.7, 0, 2.5], 0.05, 0.05, SUNNY), ...seat(-0.75, 0.1), ...seat(0.75, -0.16)];
};

/** A sandpit under a painted mushroom. */
export const sandpit = (): readonly Solid[] => [
  box([-1.7, -1.7, 0], [1.7, -1.52, 0.3], SUNNY),
  box([-1.7, 1.52, 0], [1.7, 1.7, 0.3], BRICK),
  box([-1.7, -1.7, 0], [-1.52, 1.7, 0.3], SKY),
  box([1.52, -1.7, 0], [1.7, 1.7, 0.3], SKY),
  box([-1.52, -1.52, 0], [1.52, 1.52, 0.17], '#d9bc86'),
  clump([0.6, -0.5, 0.17], [0.55, 0.5, 0.28], '#dfc593', 5),
  bar([0, 0, 0], [0, 0, 2.2], 0.09, 0.075, '#efe6d3'),
  turned([0, 0, 2.05], [[1.35, 0], [1.42, 0.08], [1.15, 0.38], [0.65, 0.62], [0.01, 0.72]], BRICK, 16),
  ...[[0.75, 0.3, 0.46], [-0.5, 0.72, 0.48], [-0.65, -0.55, 0.49], [0.35, -0.85, 0.45], [0.05, 0.05, 0.72]].map(([x, y, z]) =>
    clump([x!, y!, 2.03 + z!], [0.17, 0.17, 0.05], '#f4ead6', 3, 0.02),
  ),
];

/** A bench with its back along `+y`. */
export const bench = (color = PLANK): readonly Solid[] => [
  ...[-0.8, 0.8].flatMap((x) => [box([x - 0.05, -0.24, 0], [x + 0.05, -0.16, 0.42], STEEL), box([x - 0.05, 0.16, 0], [x + 0.05, 0.24, 0.86], STEEL)]),
  ...[-0.22, -0.06, 0.1].map((y) => box([-1.05, y, 0.42], [1.05, y + 0.13, 0.465], color)),
  ...[0.58, 0.74].map((z) => box([-1.05, 0.13, z], [1.05, 0.165, z + 0.12], color)),
];

/** Washing on a line: the frame every yard has, two sheets and somebody's shirts. */
export const washing = (): readonly Solid[] => {
  const post = (x: number) => [bar([x, 0, 0], [x, 0, 2.25], 0.05, 0.045, STEEL), bar([x, -0.55, 2.2], [x, 0.55, 2.2], 0.035, 0.035, STEEL)];
  const cloth = (from: number, to: number, y: number, drop: number, color: string): Solid[] => {
    const folds = 5;
    return Array.from({ length: folds }, (_, i): Solid => {
      const at = (k: number): [number, number] => [from + ((to - from) * k) / folds, y + Math.sin(k * 2.1 + from) * 0.07];
      const [[x0, y0], [x1, y1]] = [at(i), at(i + 1)];
      const corners: Vec3[] = [[x0, y0 * 0.6 + y * 0.4, 2.17 - drop], [x1, y1 * 0.6 + y * 0.4, 2.17 - drop], [x1, y, 2.17], [x0, y, 2.17]];
      return panel(corners, color);
    });
  };
  return [
    ...post(-2.6),
    ...post(2.6),
    ...[-0.45, 0, 0.45].map((y) => bar([-2.6, y, 2.2], [2.6, y, 2.2], 0.008, 0.008, '#d8d2c4', 4)),
    ...cloth(-2.2, -0.6, -0.45, 1.35, '#f3ede0'),
    ...cloth(-0.3, 1.3, 0, 1.3, '#a9c4d4'),
    ...cloth(1.45, 2.1, -0.45, 0.72, '#d98a6a'),
    ...cloth(-1.6, -1.0, 0.45, 0.75, '#e0c063'),
    ...cloth(0.6, 1.2, 0.45, 0.72, '#7fa58c'),
  ];
};

/** The frame carpets are beaten on, a carpet over it. Along `x`. */
export const carpetFrame = (): readonly Solid[] => [
  ...[-1.5, 1.5].map((x) => bar([x, 0, 0], [x, 0, 1.75], 0.045, 0.045, STEEL)),
  bar([-1.5, 0, 1.75], [1.5, 0, 1.75], 0.045, 0.045, STEEL),
  ...[-0.06, 0.05].flatMap((y) => [
    box([-0.95, y, 0.55], [0.95, y + 0.015, 1.8], '#8e3b36'),
    box([-0.78, y - 0.004, 0.72], [0.78, y + 0.019, 1.68], '#b98a4e'),
    box([-0.62, y - 0.008, 0.88], [0.62, y + 0.023, 1.56], '#6e2c2f'),
    box([-0.2, y - 0.012, 1.06], [0.2, y + 0.027, 1.4], '#d9b77a'),
  ]),
];

/** Old tyres half sunk in a row, painted: where the flower bed stops. Along `x`. */
export const tyres = (count: number): readonly Solid[] =>
  Array.from({ length: count }, (_, i) => {
    const x = (i - (count - 1) / 2) * 0.66;
    const color = [SKY, SUNNY, BRICK, '#efe6d3'][i % 4]!;
    const steps = 7;
    return Array.from({ length: steps }, (_unused, k): Solid => {
      const at = (j: number): Vec3 => [x + Math.cos((Math.PI * j) / steps) * 0.25, 0, Math.sin((Math.PI * j) / steps) * 0.27];
      return bar(at(k), at(k + 1), 0.078, 0.078, color, 7);
    });
  }).flat();

/** A lamp on a bent post, leaning over what it lights. */
export const lampPost = (): { readonly post: readonly Solid[]; readonly glow: readonly Solid[] } => ({
  post: [bar([0, 0, 0], [0, 0, 5.2], 0.09, 0.06, STEEL), bar([0, 0, 5.2], [1.1, 0, 5.65], 0.055, 0.045, STEEL), box([0.85, -0.17, 5.58], [1.6, 0.17, 5.74], '#59636a')],
  glow: [box([0.95, -0.12, 5.53], [1.5, 0.12, 5.58], '#ffe2a6')],
});

/** Somebody's old saloon, square as a biscuit tin, nose along `+x`. */
export const oldCar = (paint: string): readonly Solid[] => {
  const cabin: Vec3[][] = [
    [[-1.15, -0.72, 0.92], [0.75, -0.72, 0.92], [0.75, 0.72, 0.92], [-1.15, 0.72, 0.92]],
    [[-0.85, -0.6, 1.42], [0.25, -0.6, 1.42], [0.25, 0.6, 1.42], [-0.85, 0.6, 1.42]],
  ];
  const [low, high] = cabin as [Vec3[], Vec3[]];
  const glass = '#3c4c58';
  const wall = (i: number, j: number, inset: number): Solid => {
    const between = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const out = i === 0 ? [0, -0.012] : i === 1 ? [0.012, 0] : i === 2 ? [0, 0.012] : [-0.012, 0];
    const corners = [between(low[i]!, low[j]!, inset), between(low[j]!, low[i]!, inset), between(high[j]!, high[i]!, inset), between(high[i]!, high[j]!, inset)];
    return panel(corners.map(([x, y, z], k): Vec3 => [x + out[0]!, y + out[1]!, z + (k < 2 ? 0.05 : -0.05)]), glass);
  };
  return [
    box([-2.05, -0.8, 0.34], [2.05, 0.8, 0.78], paint),
    box([-2.0, -0.77, 0.78], [2.0, 0.77, 0.92], paint),
    panel(high, paint),
    ...[0, 1, 2, 3].map((i) => panel([low[i]!, low[(i + 1) % 4]!, high[(i + 1) % 4]!, high[i]!], paint)),
    ...[0, 1, 2, 3].map((i) => wall(i, (i + 1) % 4, 0.08)),
    box([-2.12, -0.82, 0.36], [-2.02, 0.82, 0.5], '#c9cdd0'),
    box([2.02, -0.82, 0.36], [2.12, 0.82, 0.5], '#c9cdd0'),
    ...[-0.6, 0.6].flatMap((y) => [box([2.03, y - 0.14, 0.56], [2.08, y + 0.14, 0.76], '#fff1cf'), box([-2.08, y - 0.14, 0.56], [-2.03, y + 0.14, 0.72], '#a83a30')]),
    ...[-1.28, 1.28].flatMap((x) => [-0.72, 0.72].flatMap((y) => [bar([x, y - 0.1, 0.31], [x, y + 0.1, 0.31], 0.31, 0.31, '#24201e', 12), bar([x, y - 0.11, 0.31], [x, y + 0.11, 0.31], 0.16, 0.16, '#b9bcbe', 10)])),
  ];
};

/** A leather football, left where the last game ended. */
export const football = (): readonly Solid[] => [clump([0, 0, 0.115], [0.115, 0.115, 0.115], '#efe8d8', 1, 0.01), box([-0.05, -0.05, 0.215], [0.05, 0.05, 0.232], '#2c2724')];
