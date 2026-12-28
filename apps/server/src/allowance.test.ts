import { describe, expect, it } from 'vitest';
import { BURST, fullAllowance, spend, STEADY, type Allowance } from './allowance.js';

/** Sends `count` messages, `gap` milliseconds apart; null if they ran out on the way. */
const sending = (count: number, gap: number): Allowance | null =>
  Array.from({ length: count }).reduce<Allowance | null>((left, _, i) => left && spend(left, i * gap), fullAllowance(0));

describe('a connection’s allowance', () => {
  it('never runs out for a player and a bot walking about', () => {
    expect(sending(10_000, 1000 / 20)).not.toBeNull();
  });

  it('lets a backlog through at once, and no more than that', () => {
    expect(sending(BURST, 0)).not.toBeNull();
    expect(sending(BURST + 1, 0)).toBeNull();
  });

  it('refills with time, up to a full one', () => {
    expect(spend({ left: 0, at: 0 }, 1000)?.left).toBe(STEADY - 1);
    expect(spend({ left: 0, at: 0 }, 3_600_000)?.left).toBe(BURST - 1);
  });
});
