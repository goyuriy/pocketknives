/**
 * Shapes as signed distances — how far a point is from a surface, negative
 * inside — and turning them into triangles. Pure maths, no files, no engine.
 *
 * A sculpt here is a list of simple rounded shapes, each carried by a bone.
 * Blending their distances melts them into one smooth body, and how close a
 * point is to each says how much each bone should move it.
 *
 * @typedef {[number, number, number]} Vec3
 * @typedef {{ bone: string, distance: (p: Vec3) => number, box: { min: Vec3, max: Vec3 } }} Shape
 * @typedef {{ positions: number[], normals: number[], indices: number[] }} Surface
 */

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const boxRound = (points, margin) => ({
  min: [0, 1, 2].map((i) => Math.min(...points.map((p) => p[i])) - margin),
  max: [0, 1, 2].map((i) => Math.max(...points.map((p) => p[i])) + margin),
});

/** A limb: round at both ends, `from` and `to` its two radii. `flat` squashes it along x, y, z. */
export const limb = (bone, a, b, from, to, flat = [1, 1, 1]) => {
  const scaled = (p) => [p[0] / flat[0], p[1] / flat[1], p[2] / flat[2]];
  const [sa, sb] = [scaled(a), scaled(b)];
  const along = sub(sb, sa);
  const length2 = dot(along, along) || 1e-9;
  const least = Math.min(...flat);
  return {
    bone,
    distance: (p) => {
      const q = sub(scaled(p), sa);
      const t = clamp01(dot(q, along) / length2);
      const off = [q[0] - along[0] * t, q[1] - along[1] * t, q[2] - along[2] * t];
      return (Math.hypot(...off) - (from + (to - from) * t)) * least;
    },
    box: boxRound([a, b], Math.max(from, to) * Math.max(...flat)),
  };
};

/** An egg: a ball stretched to `radii`. */
export const egg = (bone, centre, radii) => {
  const least = Math.min(...radii);
  return {
    bone,
    distance: (p) => {
      const q = sub(p, centre);
      const k0 = Math.hypot(q[0] / radii[0], q[1] / radii[1], q[2] / radii[2]);
      const k1 = Math.hypot(q[0] / radii[0] ** 2, q[1] / radii[1] ** 2, q[2] / radii[2] ** 2);
      return k1 < 1e-9 ? -least : (k0 * (k0 - 1)) / k1;
    },
    box: boxRound([centre], Math.max(...radii)),
  };
};

/** A box with rounded edges. */
export const block = (bone, centre, half, round) => ({
  bone,
  distance: (p) => {
    const q = sub(p, centre).map((v, i) => Math.abs(v) - half[i] + round);
    return Math.hypot(...q.map((v) => Math.max(v, 0))) + Math.min(Math.max(...q), 0) - round;
  },
  box: boxRound([centre], Math.max(...half)),
});

/** A ring of `thick` round stock, `radius` across from its middle, lying square to `axis`. */
export const ring = (bone, centre, axis, radius, thick) => {
  const long = Math.hypot(...axis);
  const n = axis.map((v) => v / long);
  return {
    bone,
    distance: (p) => {
      const q = sub(p, centre);
      const up = dot(q, n);
      return Math.hypot(Math.sqrt(Math.max(0, dot(q, q) - up * up)) - radius, up) - thick;
    },
    box: boxRound([centre], radius + thick),
  };
};

/** Keeps only the part of `shape` on the side of a plane its normal points away from. */
export const cutBy = (shape, point, normal) => {
  const length = Math.hypot(...normal);
  const n = normal.map((v) => v / length);
  return { ...shape, distance: (p) => Math.max(shape.distance(p), dot(sub(p, point), n)) };
};

/** `shape` with `hole` scooped out of it. */
export const without = (shape, hole) => ({ ...shape, distance: (p) => Math.max(shape.distance(p), -hole.distance(p)) });

const smoothMin = (a, b, k) => {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
};

/** The distance to every shape melted together, `melt` metres of blend at each join. */
export const melted = (shapes, melt) => (p) => shapes.reduce((d, shape) => smoothMin(d, shape.distance(p), melt), Infinity);

const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

/**
 * The surface where `distance` is zero, as triangles, by surface nets: one
 * point in every cell the surface crosses, joined to its neighbours. Gives an
 * even, rounded mesh with no slivers, shaded by the distance's own slope.
 */
export const surfaceOf = (shapes, melt, cell) => {
  const distance = melted(shapes, melt);
  const min = [0, 1, 2].map((i) => Math.min(...shapes.map((s) => s.box.min[i])) - cell * 2);
  const max = [0, 1, 2].map((i) => Math.max(...shapes.map((s) => s.box.max[i])) + cell * 2);
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / cell) + 1);
  const at = (x, y, z) => x + n[0] * (y + n[1] * z);
  const field = new Float32Array(n[0] * n[1] * n[2]);
  for (let z = 0; z < n[2]; z++)
    for (let y = 0; y < n[1]; y++)
      for (let x = 0; x < n[0]; x++) field[at(x, y, z)] = distance([min[0] + x * cell, min[1] + y * cell, min[2] + z * cell]);

  const positions = [];
  const normals = [];
  const indices = [];
  const pointIn = new Map();
  for (let z = 0; z < n[2] - 1; z++)
    for (let y = 0; y < n[1] - 1; y++)
      for (let x = 0; x < n[0] - 1; x++) {
        const corners = Array.from({ length: 8 }, (_, c) => field[at(x + (c & 1), y + ((c >> 1) & 1), z + (c >> 2))]);
        const inside = corners.filter((d) => d < 0).length;
        if (inside === 0 || inside === 8) continue;
        const sum = [0, 0, 0];
        let crossings = 0;
        for (const [a, b] of EDGES) {
          if (corners[a] < 0 === corners[b] < 0) continue;
          const t = corners[a] / (corners[a] - corners[b]);
          for (let i = 0; i < 3; i++) sum[i] += ((a >> i) & 1) * (1 - t) + ((b >> i) & 1) * t;
          crossings++;
        }
        const p = [x, y, z].map((v, i) => min[i] + (v + sum[i] / crossings) * cell);
        pointIn.set(at(x, y, z), positions.length / 3);
        positions.push(...p);
        const e = cell * 0.5;
        const slope = [0, 1, 2].map((i) => {
          const step = [0, 0, 0];
          step[i] = e;
          return distance([p[0] + step[0], p[1] + step[1], p[2] + step[2]]) - distance([p[0] - step[0], p[1] - step[1], p[2] - step[2]]);
        });
        const steep = Math.hypot(...slope) || 1;
        normals.push(...slope.map((v) => v / steep));
      }

  // Each grid edge the surface crosses is shared by four cells: a quad.
  const quad = (a, b, c, d, flip) => {
    const q = [a, b, c, d].map((key) => pointIn.get(key));
    if (q.some((v) => v === undefined)) return;
    const [i, j, k, l] = flip ? [q[3], q[2], q[1], q[0]] : q;
    indices.push(i, j, k, i, k, l);
  };
  for (let z = 1; z < n[2] - 1; z++)
    for (let y = 1; y < n[1] - 1; y++)
      for (let x = 1; x < n[0] - 1; x++) {
        const here = field[at(x, y, z)] < 0;
        if (here !== field[at(x + 1, y, z)] < 0) quad(at(x, y - 1, z - 1), at(x, y, z - 1), at(x, y, z), at(x, y - 1, z), !here);
        if (here !== field[at(x, y + 1, z)] < 0) quad(at(x - 1, y, z - 1), at(x - 1, y, z), at(x, y, z), at(x, y, z - 1), !here);
        if (here !== field[at(x, y, z + 1)] < 0) quad(at(x - 1, y - 1, z), at(x, y - 1, z), at(x, y, z), at(x - 1, y, z), !here);
      }
  return { positions, normals, indices };
};

/** How quickly a bone's pull fades with distance, metres: about the width of the crease a joint bends over. */
const CREASE = 0.022;

/** For each point, the four bones that move it most and how much, from how near it is to the shapes each carries. */
export const weightsFor = (positions, shapes, crease = CREASE) => {
  const joints = [];
  const weights = [];
  for (let v = 0; v < positions.length; v += 3) {
    const p = [positions[v], positions[v + 1], positions[v + 2]];
    const nearest = new Map();
    for (const shape of shapes) nearest.set(shape.bone, Math.min(nearest.get(shape.bone) ?? Infinity, shape.distance(p)));
    const closest = Math.min(...nearest.values());
    const pulls = [...nearest].map(([bone, d]) => [bone, Math.exp(-(d - closest) / crease)]).sort((a, b) => b[1] - a[1]).slice(0, 4);
    while (pulls.length < 4) pulls.push([pulls[0][0], 0]);
    const total = pulls.reduce((sum, [, w]) => sum + w, 0);
    joints.push(pulls.map(([bone]) => bone));
    weights.push(...pulls.map(([, w]) => w / total));
  }
  return { joints, weights };
};
