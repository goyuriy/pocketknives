import type { PlayerId } from '../types.js';
import { area } from '../geometry/ring.js';
import { isAlive, survivors } from '../rules/turn.js';
import type { GameState } from './state.js';

/** How much of the circle `playerId` holds, 0 to 1. */
export const landShare = ({ match: { board } }: GameState, playerId: PlayerId): number =>
  board.territories.filter((t) => t.ownerId === playerId).reduce((sum, t) => sum + area(t.ring), 0) / area(board.arena);

/**
 * Who has won, if anyone has yet: the last one standing, or — once everyone
 * has had every go the match gives them — whoever holds the most ground.
 */
export const matchWinner = (state: GameState): PlayerId | null => {
  const { board, rules, players } = state.match;
  const alive = survivors(board, rules, players);
  if (alive.length === 1) return alive[0]!;
  const { rounds } = state.settings;
  if (rounds === null || state.round <= rounds) return null;
  return alive.reduce((best, id) => (landShare(state, id) > landShare(state, best) ? id : best), alive[0]!);
};

/** How one player's match went. */
export type PlayerSummary = {
  readonly playerId: PlayerId;
  readonly alive: boolean;
  /** Of the circle, 0 to 1. */
  readonly share: number;
  readonly throws: number;
  readonly sticks: number;
  readonly claims: number;
  /** The most ground one throw took, of the circle, 0 to 1. */
  readonly bestCut: number;
};

/** Everyone's match, best first: the winner, then those still standing by ground held, then those knocked out. */
export const matchSummary = (state: GameState): readonly PlayerSummary[] => {
  const { board, rules, players } = state.match;
  const circle = area(board.arena);
  const won = matchWinner(state);
  const summaries = players.map((playerId): PlayerSummary => {
    const own = state.throws.filter((record) => record.playerId === playerId);
    const gains = own.flatMap(({ outcome }) => (outcome?.kind === 'claimed' ? [outcome.gainedArea / circle] : []));
    return {
      playerId,
      alive: isAlive(board, rules, playerId),
      share: landShare(state, playerId),
      throws: own.length,
      sticks: own.filter(({ verdict }) => verdict.stuck).length,
      claims: gains.length,
      bestCut: Math.max(0, ...gains),
    };
  });
  const rank = (s: PlayerSummary) => (s.playerId === won ? 2 : s.alive ? 1 : 0);
  return [...summaries].sort((a, b) => rank(b) - rank(a) || b.share - a.share);
};
