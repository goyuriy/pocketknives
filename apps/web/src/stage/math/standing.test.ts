import { describe, expect, it } from 'vitest';
import type { Stance } from '@pocketknives/core';
import { glide, sidelineFor, STROLL, strollTo, turnedTowards, roundTheCircle } from './standing.js';

describe('where players stand', () => {
  it('walks to a place no faster than a stroll, and arrives', () => {
    let at: Stance = { feet: [0, 0], facing: 0 };
    at = strollTo(at, [5, 0], [0, 0], 0.1);
    expect(at.feet[0]).toBeCloseTo(STROLL * 0.1);
    for (let i = 0; i < 60; i++) at = strollTo(at, [5, 0], [0, 0], 0.1);
    expect(at.feet).toEqual([5, 0]);
    expect(Math.cos(at.facing)).toBeCloseTo(-1);
  });

  it('turns the short way round', () => {
    expect(turnedTowards(3, -3, 0.5)).toBeCloseTo(Math.PI);
  });

  it('glides to where it is told someone is', () => {
    let at: Stance = { feet: [0, 0], facing: 0 };
    for (let i = 0; i < 100; i++) at = glide(at, { feet: [1, 2], facing: 1 }, 9, 1 / 60);
    expect(at.feet[1]).toBeCloseTo(2, 3);
    expect(at.facing).toBeCloseTo(1, 3);
  });

  it('puts someone knocked out past the rim, on their own side', () => {
    const [x, y] = sidelineFor([0, -4], 10);
    expect(x).toBeCloseTo(0);
    expect(y).toBeLessThan(-11);
  });
});

describe('roundTheCircle', () => {
  it('goes straight when nothing is in the way, or the circle is where they are going', () => {
    expect(roundTheCircle([11, 0], [11, 1], 10)).toEqual([11, 1]);
    expect(roundTheCircle([3, 0], [-3, 0], 10)).toEqual([-3, 0]);
  });

  it('walks round the outside to the far side, never through it', () => {
    let at: readonly [number, number] = [10.7, 0];
    const goal: readonly [number, number] = [-8, 7];
    for (let step = 0; step < 400 && Math.hypot(goal[0] - at[0], goal[1] - at[1]) > 0.1; step++) {
      const next = roundTheCircle(at, goal, 10);
      const left = Math.hypot(next[0] - at[0], next[1] - at[1]);
      const share = Math.min(1, 0.1 / left);
      at = [at[0] + (next[0] - at[0]) * share, at[1] + (next[1] - at[1]) * share];
      expect(Math.hypot(...at)).toBeGreaterThan(10);
    }
    expect(at[0]).toBeCloseTo(-8, 0);
  });
});
