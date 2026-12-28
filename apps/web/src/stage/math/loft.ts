import type { Vec2, Vec3 } from '@pocketknives/core';
import { merge, type MeshData } from './meshData.js';

const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (a: Vec3): Vec3 => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

/** A flat face through these corners, shaded as one plane: a facet that catches the light all at once. */
export const facet = (corners: readonly Vec3[]): MeshData => {
  // Newell's way: right even when two corners meet, as they do at a blade's tip.
  const normal = unit(
    corners.reduce<Vec3>((sum, at, i) => {
      const next = corners[(i + 1) % corners.length]!;
      const turn = cross(at, next);
      return [sum[0] + turn[0], sum[1] + turn[1], sum[2] + turn[2]];
    }, [0, 0, 0]),
  );
  return {
    positions: corners.flat(),
    normals: corners.flatMap(() => normal),
    indices: corners.slice(2).flatMap((_, i) => [0, i + 1, i + 2]),
  };
};

/** One cut through a shape: its outline there, every section with the same number of corners, wound the same way. */
export type Section = readonly Vec3[];

/** Skins a row of sections with flat facets, closed at both ends: blades, guards, anything with crisp edges. */
export const facetedLoft = (sections: readonly Section[]): MeshData => {
  const sides = sections.slice(1).flatMap((section, s) => {
    const before = sections[s]!;
    return section.map((corner, i) => {
      const j = (i + 1) % section.length;
      return facet([before[i]!, before[j]!, section[j]!, corner]);
    });
  });
  return merge([facet([...sections[0]!].reverse()), ...sides, facet(sections.at(-1)!)]);
};

/** The same, shaded smooth round each section: handles, trunks, posts, anything a hand would call round. */
export const smoothLoft = (sections: readonly Section[]): MeshData => {
  const around = sections[0]!.length;
  const positions = sections.flatMap((section) => section.flat());
  const at = (s: number, i: number): Vec3 => sections[Math.min(sections.length - 1, Math.max(0, s))]![(i + around) % around]!;
  const normals = sections.flatMap((section, s) =>
    section.flatMap((_, i) => unit(cross(sub(at(s, i + 1), at(s, i - 1)), sub(at(s + 1, i), at(s - 1, i))))),
  );
  const indices = sections.slice(1).flatMap((section, s) =>
    section.flatMap((_, i) => {
      const j = (i + 1) % around;
      const [a, b, c, d] = [s * around + i, s * around + j, (s + 1) * around + j, (s + 1) * around + i];
      return [a, b, c, a, c, d];
    }),
  );
  return merge([{ positions, normals, indices }, facet([...sections[0]!].reverse()), facet(sections.at(-1)!)]);
};

/** A rounded oblong of `around` corners in a plane: `square` 2 is an ellipse, higher is boxier. */
export const oblong = (halfWidth: number, halfHeight: number, around = 14, square = 2.6): readonly Vec2[] =>
  Array.from({ length: around }, (_, i) => {
    const angle = (2 * Math.PI * i) / around;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const pull = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / square);
    return [pull(c) * halfWidth, pull(s) * halfHeight];
  });
