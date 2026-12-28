import { describe, expect, it } from 'vitest';
import { experienceAt, HIGHEST_LEVEL, longHandsAt, progressAt } from './level.js';

describe('character level', () => {
  it('starts at one, and each level takes longer than the last', () => {
    expect(progressAt(0)).toEqual({ level: 1, toNext: 0 });
    const steps = [1, 2, 3, 4].map((level) => experienceAt(level + 1) - experienceAt(level));
    expect([...steps].sort((a, b) => a - b)).toEqual(steps);
    expect(new Set(steps).size).toBe(steps.length);
  });

  it('is reached exactly when its experience is, and stops at the highest', () => {
    expect(progressAt(experienceAt(5))).toEqual({ level: 5, toNext: 0 });
    expect(progressAt(experienceAt(5) - 1).level).toBe(4);
    expect(progressAt(1e9)).toEqual({ level: HIGHEST_LEVEL, toNext: 1 });
  });

  it('trains Long hands at levels 3, 6, 10, 15 and 20', () => {
    expect([1, 2, 3, 6, 10, 15, 20, 50].map(longHandsAt)).toEqual([0, 0, 1, 2, 3, 4, 5, 5]);
  });
});
