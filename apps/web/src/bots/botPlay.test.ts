import { describe, expect, it } from 'vitest';
import { applyCommand, BOT_LEVELS, createGame, isOnOwnLand, MATCH_RULES, type Command, type GameState } from '@pocketknives/core';
import { startPlay, stepPlay, type BotPlay } from './botPlay.js';

const game = createGame({ players: ['Red', 'Blue', 'Gold'], rules: MATCH_RULES });

/** Plays a bot's go out, a tenth of a second at a time. */
const playOut = (state: GameState, level: (typeof BOT_LEVELS)[number]) => {
  let play: BotPlay = startPlay(state, 'Red', null);
  const kinds = new Set<string>();
  let longestStep = 0;
  for (let i = 0; i < 400; i++) {
    const before = play.at.feet;
    const step = stepPlay(play, state, 'Red', level, 0.1, 1000 + i);
    play = step.play;
    kinds.add(play.kind);
    longestStep = Math.max(longestStep, Math.hypot(play.at.feet[0] - before[0], play.at.feet[1] - before[1]));
    if (step.command) return { command: step.command as Command, kinds, seconds: i / 10, longestStep };
  }
  throw new Error('the bot never made up its mind');
};

describe('a bot’s go', () => {
  for (const level of BOT_LEVELS)
    it(`${level}: thinks, walks and draws, then makes a throw the game accepts, in good time`, () => {
      const { command, kinds, seconds, longestStep } = playOut(game, level);
      expect([...kinds]).toEqual(['thinking', 'walking', 'drawing']);
      expect(command.type).toBe('throw');
      expect(applyCommand(game, command, { seed: 1 }).ok).toBe(true);
      expect(seconds).toBeGreaterThan(1);
      expect(seconds).toBeLessThan(9);
      expect(longestStep).toBeLessThan(0.4);
    });

  it('starts from where it last stood, unless that ground is gone', () => {
    const stood = { feet: [3, 3] as const, facing: 0 };
    expect(startPlay(game, 'Red', stood).at.feet).toEqual([3, 3]);
    const { feet } = startPlay(game, 'Blue', stood).at;
    expect(isOnOwnLand(game.match.board, 'Blue', feet)).toBe(true);
  });
});
