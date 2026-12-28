import { describe, expect, it } from 'vitest';
import { createBoard, isAtOwnSlice, rimArcs, STRIP } from '@pocketknives/core';
import { sliceOutline } from './sliceLine.js';

describe('sliceOutline', () => {
  const board = createBoard(['a', 'b', 'c'], 8);

  it('runs along the edge of where the player may stand', () => {
    const line = sliceOutline(rimArcs(board, 'a'), 8);
    const inwards = line.slice(3, -3).map(([[x, y]]) => [x * 0.99, y * 0.99] as const);
    expect(inwards.length).toBeGreaterThan(10);
    expect(inwards.every((point) => isAtOwnSlice(board, 'a', point))).toBe(true);
  });

  it('goes all the way round for somebody who may stand anywhere', () => {
    const line = sliceOutline([], 8);
    expect(line.at(-1)![1][0]).toBeCloseTo(line[0]![0][0], 6);
    expect(line.every(([[x, y]]) => Math.abs(Math.hypot(x, y) - 8 - STRIP.far) < 1e-9)).toBe(true);
  });
});
