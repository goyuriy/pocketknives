import type { KnifeSpec } from '@pocketknives/core';
import { knifeReach, knifeShape, type Finish } from './knifeShape.js';

const COLORS: Readonly<Record<Finish, string>> = {
  steel: '#c9ced4',
  edge: '#f6f8fa',
  brass: '#d9a75a',
  wood: '#8a5632',
  dark: '#2a2320',
  cord: '#55675f',
};

export type KnifePicture = {
  readonly viewBox: string;
  readonly parts: readonly { readonly name: string; readonly color: string; readonly path: string }[];
};

/** Units a metre, so the numbers in the paths stay short. */
const SCALE = 1000;
const MARGIN = 6;

/** The knife side on, as flat shapes for a picture of it: the same shape that is thrown, so the rack never lies. */
export const knifePicture = (spec: KnifeSpec): KnifePicture => {
  const shape = knifeShape(spec);
  const { along, across } = knifeReach(shape);
  const at = (value: number) => Math.round(value * SCALE);
  const parts = shape.map(({ name, finish, mesh }) => {
    const corner = (i: number) => [at(mesh.positions[i * 3]!), at(-mesh.positions[i * 3 + 2]!)] as const;
    const triangles: string[] = [];
    for (let i = 0; i < mesh.indices.length; i += 3) {
      const [a, b, c] = [corner(mesh.indices[i]!), corner(mesh.indices[i + 1]!), corner(mesh.indices[i + 2]!)];
      const turn = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      // All wound the same way: the far side's triangles, seen from behind, would otherwise cancel the near side's out.
      if (turn !== 0) triangles.push(`M${a.join(' ')}L${(turn > 0 ? [b, c] : [c, b]).map((p) => p.join(' ')).join('L')}Z`);
    }
    // The two sides of a flat thing draw the same triangles twice.
    return { name, color: COLORS[finish], path: [...new Set(triangles)].join('') };
  });
  const box = [at(along[0]) - MARGIN, at(-across[1]) - MARGIN, at(along[1] - along[0]) + MARGIN * 2, at(across[1] - across[0]) + MARGIN * 2];
  return { viewBox: box.join(' '), parts };
};
