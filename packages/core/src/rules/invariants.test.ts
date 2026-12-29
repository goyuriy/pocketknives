import { describe, expect, it } from 'vitest';
import type { Board, PlayerId, Vec2 } from '../types.js';
import { convexHull } from '../geometry/hull.js';
import { area } from '../geometry/ring.js';
import { SEAT_NAMES } from '../game/state.js';
import { seededRandom } from '../throw/random.js';
import { createBoard, RADIUS_RANGE, USUAL_RADIUS } from './board.js';
import { DEFAULT_RULES, MATCH_RULES, resolveThrow } from './cut.js';
import { distanceToLand } from './standing.js';
import { createMatch, nextLivePlayer, survivors } from './turn.js';

const MATCHES = 12;
const THROWS = 40;

/** Somewhere on another player's ground that `playerId` can reach to draw a line. */
const withinReach = (board: Board, playerId: PlayerId, reach: number, random: () => number): Vec2 => {
  for (;;) {
    const [bearing, out] = [random() * Math.PI * 2, Math.sqrt(random()) * board.radius];
    const point: Vec2 = [Math.cos(bearing) * out, Math.sin(bearing) * out];
    const away = distanceToLand(board, playerId, point);
    if (away > 0 && away <= reach) return point;
  }
};

/** What must be true of any board, however it came about: nothing lost, nothing overlapping, every piece convex. */
const expectSound = (board: Board) => {
  const areas = board.territories.map(({ ring }) => area(ring));
  const whole = area(board.arena);
  expect(Math.abs(areas.reduce((sum, a) => sum + a, 0) - whole)).toBeLessThan(whole * 1e-3);
  board.territories.forEach(({ ring }, i) => expect(Math.abs(area(convexHull(ring)) - areas[i]!)).toBeLessThan(1e-3));
};

describe('a match of any throws at all', () => {
  it.each(Array.from({ length: MATCHES }, (_, i) => i))('keeps the circle whole: match %i', (match) => {
    const random = seededRandom(match + 1);
    const players = SEAT_NAMES.slice(0, 2 + (match % 3));
    const radius = [RADIUS_RANGE.least, USUAL_RADIUS, RADIUS_RANGE.most][Math.floor(match / 3) % 3]!;
    const rules = match % 2 === 0 ? MATCH_RULES : DEFAULT_RULES;
    let state = createMatch(createBoard(players, radius), players, rules);
    let claims = 0;
    for (let i = 0; i < THROWS && survivors(state.board, rules, players).length > 1; i++) {
      const thrower = players[state.turn]!;
      const turned = random() * Math.PI * 2;
      const attempt = { point: withinReach(state.board, thrower, rules.reach, random), direction: [Math.cos(turned), Math.sin(turned)] as Vec2 };
      const outcome = resolveThrow(state.board, thrower, attempt, rules);
      if (outcome.kind === 'claimed') {
        claims++;
        expectSound(outcome.board);
        state = { ...state, board: outcome.board };
      }
      state = { ...state, turn: nextLivePlayer(state, state.board) };
    }
    expect(survivors(state.board, rules, players).length).toBeGreaterThan(0);
    expect(claims).toBeGreaterThan(0);
  });
});
