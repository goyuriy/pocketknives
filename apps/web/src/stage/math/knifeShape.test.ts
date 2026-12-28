import { describe, expect, it } from 'vitest';
import { KNIVES } from '@pocketknives/core';
import { knifeReach, knifeShape } from './knifeShape.js';

describe('knifeShape', () => {
  it('is exactly as long as the physics says, tip to butt about the balance point', () => {
    for (const { id, spec } of KNIVES) {
      const long = spec.bladeLength + spec.handleLength;
      const { along } = knifeReach(knifeShape(spec));
      expect(along[1], id).toBeCloseTo((1 - spec.balance) * long, 3);
      expect(along[0], id).toBeCloseTo(-spec.balance * long, 3);
    }
  });

  it('makes every knife to its own pattern', () => {
    const shapes = KNIVES.map(({ spec }) => JSON.stringify(knifeShape(spec).map(({ mesh }) => mesh.positions.length)));
    expect(new Set(shapes).size).toBe(KNIVES.length);
  });

  it('gives whole triangles, with a unit normal at every corner', () => {
    for (const { spec } of KNIVES)
      for (const { mesh, name } of knifeShape(spec)) {
        expect(mesh.indices.length % 3).toBe(0);
        expect(mesh.positions.length).toBe(mesh.normals.length);
        for (let i = 0; i < mesh.normals.length; i += 3)
          expect(Math.hypot(mesh.normals[i]!, mesh.normals[i + 1]!, mesh.normals[i + 2]!), name).toBeCloseTo(1, 5);
      }
  });
});

describe('a knife’s faces', () => {
  it('face outwards, so light falls on the right side of them', () => {
    // The divergence theorem: outward faces add up to three times the volume, inward ones to less than nothing.
    for (const { id, spec } of KNIVES)
      for (const { mesh, name } of knifeShape(spec)) {
        let volume = 0;
        const at = (index: number) => [0, 1, 2].map((k) => mesh.positions[index * 3 + k]!) as [number, number, number];
        for (let t = 0; t < mesh.indices.length; t += 3) {
          const [a, b, c] = [0, 1, 2].map((k) => at(mesh.indices[t + k]!)) as [number, number, number][];
          const n = [0, 1, 2].map((k) => mesh.normals[mesh.indices[t]! * 3 + k]!);
          const u = b!.map((v, k) => v - a![k]!);
          const w = c!.map((v, k) => v - a![k]!);
          const area = Math.hypot(u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!) / 2;
          volume += (area * (a![0] * n[0]! + a![1] * n[1]! + a![2] * n[2]!)) / 3;
        }
        expect(volume, `${id} ${name}`).toBeGreaterThan(0);
      }
  });
});
