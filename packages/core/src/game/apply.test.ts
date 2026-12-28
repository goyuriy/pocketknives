import { chooseThrow } from '../bot/bot.js';
import { EXPERIENCE, experienceFrom } from '../progress/level.js';
import { landShare, matchSummary, matchWinner } from './result.js';
import { describe, expect, it } from 'vitest';
import type { PlayerId } from '../types.js';
import { homeSpot } from '../rules/standing.js';
import { DEFAULT_RULES, MATCH_RULES, longHandsReach, resolveThrow } from '../rules/cut.js';
import { DEFAULT_CONFIG } from '../throw/config.js';
import type { Command, Stamp } from './commands.js';
import { applyCommand, type Applied } from './apply.js';
import { createGame, currentPlayer, rulesFor, skillLevel, type GameState } from './state.js';
import { releasePoint } from './stance.js';

const players: PlayerId[] = ['Red', 'Blue', 'Gold', 'Mint'];
const stamp: Stamp = { seed: 7 };

/** A thrower at home, facing the middle, as a new turn puts them. */
const standingHome = (state: GameState, playerId: PlayerId) => {
  const feet = homeSpot(state.match.board, playerId)!;
  return { feet, facing: Math.atan2(-feet[1], -feet[0]) };
};

const throwing = (state: GameState, draw = 0.2, playerId = currentPlayer(state)): Command => ({
  type: 'throw',
  playerId,
  stance: standingHome(state, playerId),
  intent: { aim: 0, pitch: DEFAULT_CONFIG.style.pitch, draw, drift: 0 },
});

const ok = (applied: Applied) => {
  if (!applied.ok) throw new Error(`rejected: ${applied.reason}`);
  return applied;
};

describe('applyCommand: a throw', () => {
  const game = createGame({ players });

  it('records the throw, tells everyone, and hands the turn on — even when it took nothing', () => {
    const { state, events } = ok(applyCommand(game, throwing(game), stamp));
    expect(state.throws[0]!.outcome?.kind).not.toBe('claimed');
    expect(state.throws).toHaveLength(1);
    expect(state.throws[0]).toMatchObject({ index: 0, playerId: 'Red', seed: 7, knifeId: 'thrower' });
    expect(events[0]).toMatchObject({ type: 'thrown', boardBefore: game.match.board });
    expect(currentPlayer(state)).toBe('Blue');
    expect(events.at(-1)).toEqual({ type: 'turn', playerId: 'Blue' });
  });

  it('never changes the state it was given', () => {
    const before = JSON.stringify(game);
    applyCommand(game, throwing(game), stamp);
    expect(JSON.stringify(game)).toBe(before);
  });

  it('lands the same way for the same command and seed, anywhere — and differently for another seed', () => {
    const a = ok(applyCommand(game, throwing(game, 1), { seed: 11 })).state.throws[0]!;
    const b = ok(applyCommand(game, throwing(game, 1), { seed: 11 })).state.throws[0]!;
    const c = ok(applyCommand(game, throwing(game, 1), { seed: 12 })).state.throws[0]!;
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(c.impact.point).not.toEqual(a.impact.point);
  });

  it('starts the flight where the hand lets go, out in front of the feet', () => {
    const command = throwing(game) as Extract<Command, { type: 'throw' }>;
    const record = ok(applyCommand(game, command, stamp)).state.throws[0]!;
    const [x, y] = releasePoint(command.stance.feet, command.stance.facing);
    expect(record.launch.origin[0]).toBeCloseTo(x, 9);
    expect(record.launch.origin[1]).toBeCloseTo(y, 9);
  });

  it('turns down a throw out of turn, from off your own ground, or with no draw in it', () => {
    expect(applyCommand(game, throwing(game, 0.2, 'Blue'), stamp)).toEqual({ ok: false, reason: 'not_your_turn' });
    const offside = { ...(throwing(game) as Extract<Command, { type: 'throw' }>), stance: standingHome(game, 'Blue') };
    expect(applyCommand(game, offside, stamp)).toEqual({ ok: false, reason: 'off_your_ground' });
    expect(applyCommand(game, throwing(game, 0.01), stamp)).toEqual({ ok: false, reason: 'not_a_throw' });
    const stranger = { ...(throwing(game) as Extract<Command, { type: 'throw' }>), playerId: 'Nobody' };
    expect(applyCommand(game, stranger, stamp)).toEqual({ ok: false, reason: 'unknown_player' });
  });

  it('keeps the turn in a sandbox set not to pass it', () => {
    const practice = createGame({ players, settings: { sandbox: true, passTurns: false } });
    expect(currentPlayer(ok(applyCommand(practice, throwing(practice), stamp)).state)).toBe('Red');
  });

  it('replays: the first state and the stamped commands give the same match again', () => {
    const played: [Command, Stamp][] = [];
    let state = game;
    for (let seed = 1; seed <= 8; seed++) {
      const command = throwing(state, 0.15 + seed * 0.05);
      played.push([command, { seed }]);
      state = ok(applyCommand(state, command, { seed })).state;
    }
    const again = played.reduce((s, [command, s2]) => ok(applyCommand(s, command, s2)).state, game);
    expect(JSON.stringify(again)).toBe(JSON.stringify(state));
  });
});

describe('applyCommand: the rest', () => {
  it('lets a player choose an open knife before the match, and not a locked one', () => {
    const game = createGame({ players, levels: { Red: 6 } });
    const chosen = ok(applyCommand(game, { type: 'chooseKnife', playerId: 'Red', knifeId: 'needle' }, stamp));
    expect(chosen.state.players.Red!.knifeId).toBe('needle');
    expect(chosen.state.throws).toHaveLength(0);
    expect(applyCommand(game, { type: 'chooseKnife', playerId: 'Red', knifeId: 'greatsword' }, stamp)).toEqual({
      ok: false,
      reason: 'knife_locked',
    });
    expect(applyCommand(game, { type: 'chooseKnife', playerId: 'Red', knifeId: 'spoon' }, stamp)).toEqual({
      ok: false,
      reason: 'unknown_knife',
    });
  });

  it('keeps the knife fixed once the match is under way, except in the sandbox', () => {
    const game = createGame({ players, levels: { Red: 6 } });
    const started = ok(applyCommand(game, throwing(game), stamp)).state;
    expect(applyCommand(started, { type: 'chooseKnife', playerId: 'Red', knifeId: 'needle' }, stamp)).toEqual({
      ok: false,
      reason: 'match_under_way',
    });
    const practice = createGame({ players, settings: { sandbox: true }, levels: { Red: 6 } });
    const practising = ok(applyCommand(practice, throwing(practice), stamp)).state;
    expect(applyCommand(practising, { type: 'chooseKnife', playerId: 'Red', knifeId: 'needle' }, stamp).ok).toBe(true);
  });

  it('throws with the thrower’s own knife', () => {
    const game = ok(applyCommand(createGame({ players, levels: { Red: 4 } }), { type: 'chooseKnife', playerId: 'Red', knifeId: 'cleaver' }, stamp)).state;
    expect(ok(applyCommand(game, throwing(game), stamp)).state.throws[0]!.knifeId).toBe('cleaver');
  });

  it('only lets the sandbox be tuned or have its turn handed about', () => {
    const game = createGame({ players });
    expect(applyCommand(game, { type: 'giveTurn', playerId: 'Gold' }, stamp)).toEqual({ ok: false, reason: 'sandbox_only' });
    expect(applyCommand(game, { type: 'configure', settings: { passTurns: false } }, stamp)).toEqual({
      ok: false,
      reason: 'sandbox_only',
    });
    const practice = createGame({ players, settings: { sandbox: true } });
    expect(currentPlayer(ok(applyCommand(practice, { type: 'giveTurn', playerId: 'Gold' }, stamp)).state)).toBe('Gold');
    const tuned = ok(applyCommand(practice, { type: 'configure', settings: { passTurns: false } }, stamp)).state;
    expect(tuned.settings).toMatchObject({ passTurns: false, sandbox: true });
  });

  it('starts a new match at the same table, keeping the settings and everyone’s knife', () => {
    let game = createGame({ players, settings: { sandbox: true }, levels: { Blue: 2 } });
    game = ok(applyCommand(game, { type: 'chooseKnife', playerId: 'Blue', knifeId: 'kitchen' }, stamp)).state;
    game = ok(applyCommand(game, throwing(game), stamp)).state;
    const fresh = ok(applyCommand(game, { type: 'newMatch', players: ['Red', 'Blue'] }, stamp)).state;
    expect(fresh.throws).toHaveLength(0);
    expect(fresh.match.players).toEqual(['Red', 'Blue']);
    expect(fresh.players.Blue!.knifeId).toBe('kitchen');
    expect(fresh.settings.sandbox).toBe(true);
  });

  it('takes no more throws once the match has a winner', () => {
    // One deep cut leaves Blue a sliver of rim nobody can stand on.
    const game = createGame({ players: ['Red', 'Blue'], rules: { ...DEFAULT_RULES, reach: Infinity } });
    const cut = resolveThrow(game.match.board, 'Red', { point: [0, -9.9], direction: [1, 0] }, game.match.rules);
    if (cut.kind !== 'claimed') throw new Error('expected a claim');
    const over: GameState = { ...game, match: { ...game.match, board: cut.board } };
    expect(applyCommand(over, throwing(game), stamp)).toEqual({ ok: false, reason: 'match_over' });
  });
  it('trains a skill only at the practice table, and keeps it into the next match', () => {
    const game = createGame({ players });
    const training = { type: 'setSkill', playerId: 'Red', skill: 'longHands', level: 3 } as const;
    expect(applyCommand(game, training, stamp)).toEqual({ ok: false, reason: 'sandbox_only' });
    const practice = createGame({ players, settings: { sandbox: true } });
    const trained = ok(applyCommand(practice, training, stamp)).state;
    expect(skillLevel(trained, 'Red', 'longHands')).toBe(3);
    expect(skillLevel(trained, 'Blue', 'longHands')).toBe(0);
    const fresh = ok(applyCommand(trained, { type: 'newMatch', players }, stamp)).state;
    expect(skillLevel(fresh, 'Red', 'longHands')).toBe(3);
  });

  it('lengthens only its owner’s reach with Long hands', () => {
    const practice = createGame({ players, settings: { sandbox: true } });
    const trained = ok(applyCommand(practice, { type: 'setSkill', playerId: 'Red', skill: 'longHands', level: 5 }, stamp)).state;
    const base = practice.match.rules.reach;
    expect(rulesFor(trained, 'Red').reach).toBeCloseTo(longHandsReach(base, 5), 9);
    expect(rulesFor(trained, 'Blue').reach).toBe(base);
  });
});

describe('applyCommand: a match from start to end', () => {
  const two = ['Red', 'Blue'];

  it('introduces a player by a tidy name, at a level that opens their knives', () => {
    const game = createGame({ players: two });
    const met = ok(applyCommand(game, { type: 'introduce', playerId: 'Red', name: '  Olha \n the   Thrower of Knives ', level: 4 }, stamp)).state;
    expect(met.players.Red!.name).toBe('Olha the Throw');
    expect(applyCommand(met, { type: 'chooseKnife', playerId: 'Red', knifeId: 'cleaver' }, stamp).ok).toBe(true);
    expect(applyCommand(met, { type: 'introduce', playerId: 'Red', name: ' \t ', level: 1 }, stamp)).toEqual({ ok: false, reason: 'no_name' });
    // Kept into the next match, level and all.
    const again = ok(applyCommand(met, { type: 'newMatch', players: ['Blue', 'Red'] }, stamp)).state;
    expect(again.players.Red).toMatchObject({ name: 'Olha the Throw', level: 4 });
    expect(currentPlayer(again)).toBe('Blue');
  });

  it('passes a turn without a throw, only for whoever has it', () => {
    const game = createGame({ players: two });
    expect(applyCommand(game, { type: 'passTurn', playerId: 'Blue' }, stamp)).toEqual({ ok: false, reason: 'not_your_turn' });
    const passed = ok(applyCommand(game, { type: 'passTurn', playerId: 'Red' }, stamp));
    expect(currentPlayer(passed.state)).toBe('Blue');
    expect(passed.events).toEqual([{ type: 'passed', playerId: 'Red' }, { type: 'turn', playerId: 'Blue' }]);
  });

  it('ends when the rounds are up, for whoever holds the most ground', () => {
    let game = ok(applyCommand(createGame({ players: two, rules: MATCH_RULES }), { type: 'newMatch', players: two, rounds: 2 }, stamp)).state;
    const turns: string[] = [];
    let events: readonly { type: string }[] = [];
    while (!matchWinner(game) && turns.length < 10) {
      turns.push(`${game.round}${currentPlayer(game)}`);
      // Red takes a strip on the first go; everything after is passed up.
      const command =
        turns.length === 1
          ? ({ type: 'throw', playerId: 'Red', ...chooseThrow(game, 'shark', 5)! } as const)
          : ({ type: 'passTurn', playerId: currentPlayer(game) } as const);
      ({ state: game, events } = ok(applyCommand(game, command, stamp)));
    }
    expect(turns).toEqual(['1Red', '1Blue', '2Red', '2Blue']);
    expect(landShare(game, 'Red')).toBeGreaterThan(landShare(game, 'Blue'));
    expect(matchWinner(game)).toBe('Red');
    expect(events.at(-1)).toEqual({ type: 'won', playerId: 'Red' });
    expect(applyCommand(game, { type: 'passTurn', playerId: 'Red' }, stamp)).toEqual({ ok: false, reason: 'match_over' });

    const [first, second] = matchSummary(game);
    expect(first).toMatchObject({ playerId: 'Red', throws: 1, sticks: 1, claims: 1 });
    expect(first!.share + second!.share).toBeCloseTo(1, 6);
    expect(experienceFrom(game, 'Red')).toBe(EXPERIENCE.stick + EXPERIENCE.claim + EXPERIENCE.finish + EXPERIENCE.win);
    expect(experienceFrom(game, 'Blue')).toBe(EXPERIENCE.finish);
  });

  it('keeps the state small enough to send, however long the match', () => {
    let game = createGame({ players: two, rules: MATCH_RULES });
    for (let seed = 0; seed < 20; seed++) {
      const idea = chooseThrow(game, 'rookie', seed);
      const command = idea ? ({ type: 'throw', playerId: currentPlayer(game), ...idea } as const) : ({ type: 'passTurn', playerId: currentPlayer(game) } as const);
      game = ok(applyCommand(game, command, { seed })).state;
    }
    expect(JSON.stringify(game.throws).length / game.throws.length).toBeLessThan(12_000);
  });
});

describe('applyCommand: the table a match is played on', () => {
  const two = ['Red', 'Blue'] as const;
  const fresh = createGame({ players: two, rules: MATCH_RULES });

  it('takes a new size and a new way to stand, and keeps them for the next match', () => {
    const changed = ok(applyCommand(fresh, { type: 'newMatch', players: two, radius: 6, stand: 'around' }, { seed: 1 }));
    const again = ok(applyCommand(changed.state, { type: 'newMatch', players: two }, { seed: 1 }));
    for (const { state } of [changed, again]) {
      expect(state.match.board.radius).toBe(6);
      expect(state.match.rules).toEqual({ ...MATCH_RULES, stand: 'around' });
    }
  });

  it('turns down a circle too small or too big for the yard', () => {
    for (const radius of [1, 40, NaN]) expect(applyCommand(fresh, { type: 'newMatch', players: two, radius }, { seed: 1 })).toEqual({ ok: false, reason: 'no_such_circle' });
  });

  it('takes throws only from where the match has people stand', () => {
    const throwFrom = (stand: 'inside' | 'around', distance: number) => {
      const { state } = ok(applyCommand(fresh, { type: 'newMatch', players: two, stand }, { seed: 1 }));
      const stance = { feet: [0, distance] as const, facing: -Math.PI / 2 };
      return applyCommand(state, { type: 'throw', playerId: 'Red', stance, intent: { aim: 0, pitch: -0.7, draw: 0.5, drift: 0 } }, { seed: 1 }).ok;
    };
    expect([throwFrom('inside', 5), throwFrom('inside', 10.7), throwFrom('around', 5), throwFrom('around', 10.7)]).toEqual([true, false, false, true]);
  });
});
