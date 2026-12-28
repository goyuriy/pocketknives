import { describe, expect, it } from 'vitest';
import { CLAIM_LIFT, claimLift } from './claimLift.js';

describe('a claimed piece of ground', () => {
  it('starts in the ground, jumps, and is back in it when it is over', () => {
    expect(claimLift(0)!.height).toBeCloseTo(0);
    expect(claimLift(CLAIM_LIFT * 0.5)!.height).toBeGreaterThan(0.6);
    expect(claimLift(CLAIM_LIFT * 0.999)!.height).toBeLessThan(0.02);
    expect(claimLift(CLAIM_LIFT)).toBeNull();
  });

  it('has its new colours well before it lands', () => {
    expect(claimLift(0)!.turned).toBe(0);
    expect(claimLift(CLAIM_LIFT * 0.6)!.turned).toBe(1);
  });
});
