import { describe, expect, it } from 'vitest';
import { applyCommand } from '../game/apply.js';
import { createGame, currentPlayer, type GameState } from '../game/state.js';
import { MATCH_RULES } from '../rules/cut.js';
import { RADIUS_RANGE } from '../rules/board.js';
import { isOnOwnLand } from '../rules/standing.js';
import { chooseThrow, nextIdea, type BotLevel } from './bot.js';

const game = createGame({ players: ['Red', 'Blue', 'Gold'], rules: MATCH_RULES });

/** Plays a bot's go; the turn passes when it can see nothing to throw at. */
const play = (state: GameState, level: BotLevel, seed: number) => {
  const playerId = currentPlayer(state);
  const idea = chooseThrow(state, level, seed);
  const applied = applyCommand(state, idea ? { type: 'throw', playerId, stance: idea.stance, intent: idea.intent } : { type: 'passTurn', playerId }, { seed });
  if (!applied.ok) throw new Error(`a bot asked for something it may not have: ${applied.reason}`);
  return applied.state;
};

describe('a bot', () => {
  it('stands on its own ground and means to win some', () => {
    for (let seed = 0; seed < 8; seed++) {
      const idea = nextIdea(game, 'Red', seed)!;
      expect(isOnOwnLand(game.match.board, 'Red', idea.stance.feet)).toBe(true);
      expect(idea.gain).toBeGreaterThan(0);
    }
  });

  it('throws in from its own slice when the match is played from outside, whatever the circle’s size', () => {
    for (const radius of [RADIUS_RANGE.least, RADIUS_RANGE.most]) {
      let state = createGame({ players: ['Red', 'Blue', 'Gold'], radius, rules: { ...MATCH_RULES, stand: 'around' } });
      for (let seed = 0; seed < 9; seed++) state = play(state, 'regular', seed);
      expect(state.throws.every(({ stance }) => Math.hypot(...stance.feet) > radius)).toBe(true);
      expect(state.throws.some((record) => record.outcome?.kind === 'claimed')).toBe(true);
    }
  });

  it('chooses the same throw from the same seed', () => {
    expect(chooseThrow(game, 'regular', 4)).toEqual(chooseThrow(game, 'regular', 4));
  });

  it('only ever asks for throws the game allows, and mostly wins ground with them', () => {
    let state = game;
    for (let seed = 0; seed < 18; seed++) state = play(state, 'regular', seed);
    const claims = state.throws.filter((record) => record.outcome?.kind === 'claimed').length;
    expect(claims).toBeGreaterThan(state.throws.length * 0.6);
  });

  it('sees better throws the better it is', () => {
    const gain = (level: BotLevel) => [1, 2, 3, 4, 5, 6].reduce((sum, seed) => sum + (chooseThrow(game, level, seed)?.gain ?? 0), 0);
    expect(gain('shark')).toBeGreaterThan(gain('rookie'));
  });
});
