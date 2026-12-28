import { describe, expect, it } from 'vitest';
import type { Board, Vec2 } from '../types.js';
import { createBoard } from './board.js';
import { rimArcs, STRIP } from './around.js';
import { footingFor, isStand, STANDS } from './footing.js';

const board = createBoard(['a', 'b', 'c', 'd'], 6);
const around = footingFor({ stand: 'around' });
const out = (bearing: number, past: number): Vec2 => [Math.cos(bearing) * (6 + past), Math.sin(bearing) * (6 + past)];

describe('every footing', () => {
  for (const stand of STANDS)
    it(`${stand}: starts everyone somewhere they may stand, and nobody without ground`, () => {
      const footing = footingFor({ stand });
      for (const id of ['a', 'b', 'c', 'd']) expect(footing.allows(board, id, footing.home(board, id)!)).toBe(true);
      expect(footing.home(board, 'nobody')).toBeNull();
    });

  it('knows its own names from anything else', () => {
    expect([isStand('around'), isStand('on the roof'), isStand(undefined)]).toEqual([true, false, false]);
  });
});

describe('standing round the outside', () => {
  it('is at your own slice, behind the rim, and not far behind', () => {
    expect(around.allows(board, 'a', out(0.8, 0.7))).toBe(true);
    expect(around.allows(board, 'b', out(0.8, 0.7))).toBe(false);
    expect(around.allows(board, 'a', out(0.8, -1))).toBe(false);
    expect(around.allows(board, 'a', out(0.8, STRIP.far + 0.5))).toBe(false);
  });

  it('gives each of four a quarter of the rim', () => {
    for (const id of ['a', 'b', 'c', 'd']) {
      const arcs = rimArcs(board, id);
      expect(arcs).toHaveLength(1);
      expect(arcs[0]!.span).toBeCloseTo(Math.PI / 2, 6);
    }
  });

  it('joins a stretch that runs through due east', () => {
    const across: Board = { ...board, territories: board.territories.map((t) => (t.ownerId === 'd' ? { ...t, ownerId: 'a' } : t)) };
    expect(rimArcs(across, 'a')).toHaveLength(1);
    expect(around.allows(across, 'a', out(0, 0.7))).toBe(true);
    expect(around.allows(across, 'a', around.home(across, 'a')!)).toBe(true);
  });

  it('never lets a step out, whichever way it goes', () => {
    const from = around.home(board, 'a')!;
    for (let angle = 0; angle < Math.PI * 2; angle += 0.2)
      for (const stride of [0.1, 1, 4]) {
        const to: Vec2 = [from[0] + Math.cos(angle) * stride, from[1] + Math.sin(angle) * stride];
        expect(around.allows(board, 'a', around.keep(board, 'a', from, to))).toBe(true);
      }
  });

  it('slides round the rim rather than stopping at it', () => {
    const from = out(0.8, STRIP.near);
    const kept = around.keep(board, 'a', from, [from[0] - 0.4, from[1] + 0.05]);
    expect(Math.atan2(kept[1], kept[0])).toBeGreaterThan(0.82);
  });

  it('lets a player cut off from the rim stand anywhere round it', () => {
    const middle: Board = {
      ...board,
      territories: [...board.territories.map((t) => ({ ...t, ownerId: 'b' })), { id: 'inner', ownerId: 'a', ring: [[1, 1], [2, 1], [2, 2]] }],
    };
    expect(rimArcs(middle, 'a')).toEqual([]);
    expect([0, 2, 4].every((bearing) => around.allows(middle, 'a', out(bearing, 0.7)))).toBe(true);
    expect(around.allows(middle, 'a', around.home(middle, 'a')!)).toBe(true);
  });
});
