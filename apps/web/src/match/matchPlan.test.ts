import { describe, expect, it } from 'vitest';
import { currentPlayer, KNIVES, isUnlocked } from '@pocketknives/core';
import { FIRST_PLAN, matchFor, nextOrder, practiceGame } from './matchPlan.js';

const self = { name: 'Oksana', level: 7, knifeId: 'cleaver' };

describe('planning a match', () => {
  it('seats the player first and bots in the rest', () => {
    const { game, people, bots } = matchFor({ ...FIRST_PLAN, players: 4, level: 'shark' }, self);
    expect(people).toEqual(['Red']);
    expect(Object.keys(bots)).toEqual(['Blue', 'Gold', 'Mint']);
    expect(game.players.Red).toMatchObject({ name: 'Oksana', knifeId: 'cleaver', level: 7 });
    expect(currentPlayer(game)).toBe('Red');
    expect(game.settings).toMatchObject({ rounds: 5, sandbox: false, passTurns: true });
  });

  it('gives the bots the same reach as the player', () => {
    const { game } = matchFor(FIRST_PLAN, self);
    expect(game.players.Blue!.skills).toEqual(game.players.Red!.skills);
  });

  it('puts everyone at the screen for pass and play, on equal terms', () => {
    const { game, people, bots, self: counted } = matchFor({ ...FIRST_PLAN, kind: 'pass', players: 2 }, self);
    expect(people).toEqual(['Red', 'Blue']);
    expect(bots).toEqual({});
    expect(counted).toBeNull();
    expect(game.players.Blue!.skills).toEqual({});
  });

  it('opens every knife at the practice table', () => {
    const game = practiceGame(self);
    expect(KNIVES.every((knife) => isUnlocked(knife, game.players.Red!.level))).toBe(true);
  });

  it('sends whoever went first to the back', () => {
    expect(nextOrder(['Red', 'Blue', 'Gold'])).toEqual(['Blue', 'Gold', 'Red']);
  });
});
