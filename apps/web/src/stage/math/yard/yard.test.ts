import { describe, expect, it } from 'vitest';
import { bareness, createYard } from './yard.js';

const yard = createYard();

describe('the yard', () => {
  it('stands clear of the circle, so nothing is ever in the way of a throw', () => {
    for (const part of [yard.near, yard.far])
      for (let i = 0; i < part.positions.length; i += 3)
        expect(Math.hypot(part.positions[i]!, part.positions[i + 1]!)).toBeGreaterThan(11);
  });

  it('is small enough to draw on a phone', () => {
    const triangles = Object.values(yard).reduce((sum, part) => sum + part.indices.length / 3, 0);
    expect(triangles).toBeLessThan(60_000);
  });

  it('has a colour at every corner', () => {
    for (const part of Object.values(yard)) expect(part.colors.length / 4).toBe(part.positions.length / 3);
  });

  it('is trodden bare across the whole circle, and grass further out', () => {
    for (let a = 0; a < 7; a += 0.3) expect(bareness([Math.cos(a) * 10, Math.sin(a) * 10])).toBe(1);
    expect(bareness([-20, -20])).toBe(0);
  });
});
