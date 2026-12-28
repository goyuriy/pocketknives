import { seededRandom, type Vec2, type Vec3 } from '@pocketknives/core';
import { facet, facetedLoft, oblong, smoothLoft } from '../loft.js';
import { merge, type MeshData } from '../meshData.js';

/**
 * The building bricks of the yard: coloured solids in game coordinates (`z`
 * up), each a mesh and a colour, so the whole yard melts into one or two
 * meshes however many things are standing in it.
 */
export type Solid = { readonly mesh: MeshData; readonly color: string };

/** Turns things about a point on the ground and stands them there: how a bench, built at the origin, gets its place. */
export const placed = (solids: readonly Solid[], [x, y]: Vec2, turn = 0, size = 1): readonly Solid[] => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const spin = (values: readonly number[], scale: number, move: Vec3): number[] => {
    const out: number[] = [];
    for (let i = 0; i < values.length; i += 3) {
      const [a, b, h] = [values[i]!, values[i + 1]!, values[i + 2]!];
      out.push((a * c - b * s) * scale + move[0], (a * s + b * c) * scale + move[1], h * scale + move[2]);
    }
    return out;
  };
  return solids.map(({ mesh, color }) => ({
    color,
    mesh: { positions: spin(mesh.positions, size, [x, y, 0]), normals: spin(mesh.normals, 1, [0, 0, 0]), indices: mesh.indices },
  }));
};

/** A box from its lowest corner to its highest. */
export const box = ([x0, y0, z0]: Vec3, [x1, y1, z1]: Vec3, color: string): Solid => ({
  color,
  mesh: facetedLoft([
    [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]],
    [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]],
  ]),
});

/** A flat panel through four corners, counter-clockwise seen from its front. */
export const panel = (corners: readonly Vec3[], color: string): Solid => ({ color, mesh: facet(corners) });

/** A round bar from one point to another, `from` and `to` thick. */
export const bar = (a: Vec3, b: Vec3, from: number, to: number, color: string, around = 8): Solid => {
  const along: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const length = Math.hypot(...along) || 1;
  const n: Vec3 = [along[0] / length, along[1] / length, along[2] / length];
  const lean: Vec3 = Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const cross = (p: Vec3, q: Vec3): Vec3 => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const side = cross(lean, n);
  const wide = Math.hypot(...side) || 1;
  const u: Vec3 = [side[0] / wide, side[1] / wide, side[2] / wide];
  const v = cross(n, u);
  const round = (at: Vec3, radius: number) =>
    oblong(radius, radius, around, 2).map(([p, q]): Vec3 => [at[0] + u[0] * p + v[0] * q, at[1] + u[1] * p + v[1] * q, at[2] + u[2] * p + v[2] * q]);
  return { color, mesh: smoothLoft([round(a, from), round(b, to)]) };
};

/** A thing turned on a lathe, standing at `at`: `[radius, height]` up its outline. */
export const turned = (at: Vec3, outline: readonly Vec2[], color: string, around = 14): Solid => ({
  color,
  mesh: smoothLoft(outline.map(([radius, height]) => oblong(Math.max(radius, 1e-3), Math.max(radius, 1e-3), around, 2).map(([x, y]): Vec3 => [at[0] + x, at[1] + y, at[2] + height]))),
});

type Triangle = readonly [Vec3, Vec3, Vec3];

const unit = ([x, y, z]: Vec3): Vec3 => {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
};

/** A ball of triangles, each split in four `times` over. */
const ball = (times: number): readonly Triangle[] => {
  const [px, nx, py, ny, pz, nz]: Vec3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  let faces: Triangle[] = [[px!, py!, pz!], [py!, nx!, pz!], [nx!, ny!, pz!], [ny!, px!, pz!], [py!, px!, nz!], [nx!, py!, nz!], [ny!, nx!, nz!], [px!, ny!, nz!]];
  const mid = (a: Vec3, b: Vec3) => unit([a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
  for (let i = 0; i < times; i++) {
    faces = faces.flatMap(([a, b, c]) => {
      const [ab, bc, ca] = [mid(a, b), mid(b, c), mid(c, a)];
      return [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]] as Triangle[];
    });
  }
  return faces;
};
const ROUGH_BALL = ball(2);

/** A lumpy ball in flat facets — a clump of leaves, a cloud, a stone. The same `seed` makes the same lumps. */
export const clump = (centre: Vec3, radii: Vec3, color: string, seed: number, rough = 0.16): Solid => {
  const random = seededRandom(seed);
  const [a, b, c] = [random() * 6, random() * 6, random() * 6];
  // Pushed in and out by a few slow waves, so shared corners stay together.
  const lump = ([x, y, z]: Vec3): Vec3 => {
    const swell = 1 + rough * (Math.sin(x * 3.1 + a) + Math.sin(y * 3.7 + b) + Math.sin(z * 3.3 + c)) * 0.6;
    return [centre[0] + x * radii[0] * swell, centre[1] + y * radii[1] * swell, centre[2] + z * radii[2] * swell];
  };
  return { color, mesh: merge(ROUGH_BALL.map((corners) => facet(corners.map(lump)))) };
};

/** Every solid as one mesh with a colour at each corner. */
export type PaintedMesh = MeshData & { readonly colors: readonly number[] };

const channels = new Map<string, readonly [number, number, number]>();
const channelsOf = (hex: string) => {
  const known = channels.get(hex);
  if (known) return known;
  const read = (at: number) => parseInt(hex.slice(at, at + 2), 16) / 255;
  const made = [read(1), read(3), read(5)] as const;
  channels.set(hex, made);
  return made;
};

export const melded = (solids: readonly Solid[]): PaintedMesh => {
  const colors: number[] = [];
  for (const { mesh, color } of solids) {
    const [r, g, b] = channelsOf(color);
    for (let i = 0; i < mesh.positions.length; i += 3) colors.push(r, g, b, 1);
  }
  return { ...merge(solids.map(({ mesh }) => mesh)), colors };
};
