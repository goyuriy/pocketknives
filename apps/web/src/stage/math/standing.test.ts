import { describe, expect, it } from 'vitest';
import type { Stance } from '@pocketknives/core';
import { glide, sidelineFor, STROLL, strollTo, turnedTowards } from './standing.js';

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
