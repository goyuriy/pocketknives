import type { PlayerId } from '../types.js';
import { simulateFlight } from '../throw/flight.js';
import { isUnlocked, KNIVES } from '../throw/knives.js';
import { stickVerdict, throwFromImpact } from '../throw/stick.js';
import { isThrow, swingLaunch, thrownHeading } from '../throw/swing.js';
import { resolveThrow } from '../rules/cut.js';
import { isRadius } from '../rules/board.js';
import { footingFor } from '../rules/footing.js';
import { nextLivePlayer, survivors } from '../rules/turn.js';
import type { Command, Stamp } from './commands.js';
import type { GameEvent } from './events.js';
import { releasePoint } from './stance.js';
import { HIGHEST_LEVEL } from '../progress/level.js';
import { tidyName } from './name.js';
import { matchWinner } from './result.js';
import { createGame, currentPlayer, recordedOutcome, rulesFor, throwConfigFor, type GameState, type PlayerState, type ThrowRecord } from './state.js';

/** Why a command was turned down. The state is left exactly as it was. */
export type Rejection =
  | 'not_your_turn'
  | 'match_over'
  | 'not_a_throw'
  | 'off_your_ground'
  | 'unknown_player'
  | 'no_name'
  | 'unknown_knife'
  | 'knife_locked'
  | 'match_under_way'
  | 'too_few_players'
  | 'no_such_circle'
  | 'sandbox_only';

export type Applied =
  | { readonly ok: true; readonly state: GameState; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly reason: Rejection };

const reject = (reason: Rejection): Applied => ({ ok: false, reason });

/**
 * The game's one way forward: a command, checked and applied.
 *
 * Pure and deterministic — the same state, command and stamp give the same
 * result on any machine — which is what lets one authority (a server, or the
 * browser in a hotseat game) decide, and everyone else simply be told. A
 * replay is the first state and the list of stamped commands.
 *
 * `stamp` is the authority's part: the seed a throw's wobble is drawn from.
 * Commands that roll no dice ignore it.
 */
export const applyCommand = (state: GameState, command: Command, stamp: Stamp): Applied => {
  switch (command.type) {
    case 'throw':
      return applyThrow(state, command, stamp.seed);
    case 'chooseKnife': {
      const player = state.players[command.playerId];
      if (!player) return reject('unknown_player');
      const knife = KNIVES.find((candidate) => candidate.id === command.knifeId);
      if (!knife) return reject('unknown_knife');
      if (!isUnlocked(knife, player.level)) return reject('knife_locked');
      // The knife is the strategy, chosen before the match; the sandbox lets it change.
      if (!state.settings.sandbox && state.throws.length > 0) return reject('match_under_way');
      return {
        ok: true,
        state: { ...state, players: { ...state.players, [player.id]: { ...player, knifeId: knife.id } } },
        events: [{ type: 'knifeChosen', playerId: player.id, knifeId: knife.id }],
      };
    }
    case 'introduce': {
      const player = state.players[command.playerId];
      if (!player) return reject('unknown_player');
      const name = tidyName(command.name);
      if (!name) return reject('no_name');
      const level = Math.min(HIGHEST_LEVEL, Math.max(1, Math.floor(command.level)));
      return {
        ok: true,
        state: { ...state, players: { ...state.players, [player.id]: { ...player, name, level } } },
        events: [{ type: 'introduced', playerId: player.id }],
      };
    }
    case 'passTurn': {
      if (matchWinner(state)) return reject('match_over');
      if (!state.players[command.playerId]) return reject('unknown_player');
      if (currentPlayer(state) !== command.playerId) return reject('not_your_turn');
      const after = withTurnPassed(state);
      const won = matchWinner(after);
      return {
        ok: true,
        state: after,
        events: [
          { type: 'passed', playerId: command.playerId },
          won ? { type: 'won', playerId: won } : { type: 'turn', playerId: currentPlayer(after) },
        ],
      };
    }
    case 'newMatch': {
      if (command.players.length < 2) return reject('too_few_players');
      if (command.radius !== undefined && !isRadius(command.radius)) return reject('no_such_circle');
      const kept = <T>(read: (player: PlayerState) => T): Record<PlayerId, T> =>
        Object.fromEntries(command.players.flatMap((id) => (state.players[id] ? [[id, read(state.players[id]!)]] : [])));
      return {
        ok: true,
        state: createGame({
          players: command.players,
          radius: command.radius ?? state.match.board.radius,
          rules: { ...(command.rules ?? state.match.rules), ...(command.stand ? { stand: command.stand } : {}) },
          settings: { ...state.settings, ...(command.rounds === undefined ? {} : { rounds: command.rounds }) },
          knives: kept((player) => player.knifeId),
          skills: kept((player) => player.skills),
          names: kept((player) => player.name),
          levels: kept((player) => player.level),
        }),
        events: [{ type: 'matchStarted' }],
      };
    }
    case 'configure':
      if (!state.settings.sandbox) return reject('sandbox_only');
      return {
        ok: true,
        state: { ...state, settings: { ...state.settings, ...command.settings, sandbox: true } },
        events: [{ type: 'configured' }],
      };
    case 'giveTurn': {
      if (!state.settings.sandbox) return reject('sandbox_only');
      const turn = state.match.players.indexOf(command.playerId);
      if (turn < 0) return reject('unknown_player');
      return {
        ok: true,
        state: { ...state, match: { ...state.match, turn } },
        events: [{ type: 'turn', playerId: command.playerId }],
      };
    }
    case 'setSkill': {
      if (!state.settings.sandbox) return reject('sandbox_only');
      const player = state.players[command.playerId];
      if (!player) return reject('unknown_player');
      const level = Math.max(0, Math.floor(command.level));
      return {
        ok: true,
        state: { ...state, players: { ...state.players, [player.id]: { ...player, skills: { ...player.skills, [command.skill]: level } } } },
        events: [{ type: 'skillSet', playerId: player.id, skill: command.skill, level }],
      };
    }
  }
};

/**
 * A throw: the hand's intent, from where the thrower stands, with the
 * authority's seed. The whole of it is worked out here, the instant the hand
 * lets go — flight, stick and cut are pure functions — and everything a client
 * shows afterwards is playback of this result.
 */
const applyThrow = (state: GameState, command: Extract<Command, { type: 'throw' }>, seed: number): Applied => {
  const { match } = state;
  if (matchWinner(state)) return reject('match_over');
  if (!state.players[command.playerId]) return reject('unknown_player');
  if (currentPlayer(state) !== command.playerId) return reject('not_your_turn');
  const config = throwConfigFor(state, command.playerId);
  if (!isThrow(command.intent, config)) return reject('not_a_throw');
  // Feet where the match has you stand when you let go; the arm may reach over the line.
  if (!footingFor(match.rules).allows(match.board, command.playerId, command.stance.feet)) return reject('off_your_ground');

  const { stance, intent } = command;
  const from = releasePoint(stance.feet, thrownHeading(stance.facing, intent, config));
  const launch = swingLaunch(from, stance.facing, intent, config, seed);
  const { impact } = simulateFlight(launch, config.flight);
  const verdict = stickVerdict(impact, config);
  const attempt = throwFromImpact(impact);
  const outcome = verdict.stuck ? resolveThrow(match.board, command.playerId, attempt, rulesFor(state, command.playerId)) : null;
  const cut = outcome && recordedOutcome(outcome);

  const record: ThrowRecord = {
    index: state.throws.length,
    playerId: command.playerId,
    knifeId: state.players[command.playerId]!.knifeId,
    stance,
    intent,
    seed,
    launch,
    flight: config.flight,
    impact,
    verdict,
    outcome: cut?.recorded ?? null,
  };
  const passing = state.settings.passTurns;
  const thrown: GameState = { ...state, match: { ...match, board: cut?.board ?? match.board }, throws: [...state.throws, record] };
  const after = passing ? withTurnPassed(thrown) : thrown;

  return { ok: true, state: after, events: [{ type: 'thrown', record, boardBefore: match.board }, ...consequences(state, after, passing)] };
};

/** The turn with the next player who can still stand; coming back round the table starts a new round. */
const withTurnPassed = (state: GameState): GameState => {
  const turn = nextLivePlayer(state.match, state.match.board);
  return { ...state, match: { ...state.match, turn }, round: turn <= state.match.turn ? state.round + 1 : state.round };
};

/** Who was knocked out, who won, and whose turn it is now. */
const consequences = (before: GameState, after: GameState, passing: boolean): GameEvent[] => {
  const wasAlive = new Set(survivors(before.match.board, before.match.rules, before.match.players));
  const alive = new Set(survivors(after.match.board, after.match.rules, after.match.players));
  const events: GameEvent[] = [...wasAlive]
    .filter((id) => !alive.has(id))
    .map((playerId: PlayerId) => ({ type: 'eliminated', playerId }));
  const won = matchWinner(after);
  if (won) events.push({ type: 'won', playerId: won });
  else if (passing) events.push({ type: 'turn', playerId: currentPlayer(after) });
  return events;
};
