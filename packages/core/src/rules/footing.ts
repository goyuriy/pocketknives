import type { Board, PlayerId, RuleSet, Stand, Vec2 } from '../types.js';
import { isAtOwnSlice, keepAtOwnSlice, sliceHome } from './around.js';
import { homeSpot, isOnOwnLand, keepOnOwnLand } from './standing.js';

/**
 * Where players may put their feet, as three questions. Everything that places
 * or moves anybody — the authority, the walking, the bots, the people watching
 * — asks these and never which kind of match it is, so another way to stand is
 * another entry in `FOOTINGS` and nothing else.
 */
export type Footing = {
  /** Whether `playerId` may stand, and so throw, at `point`. */
  readonly allows: (board: Board, playerId: PlayerId, point: Vec2) => boolean;
  /** A step from somewhere allowed, kept from leaving it. */
  readonly keep: (board: Board, playerId: PlayerId, from: Vec2, to: Vec2) => Vec2;
  /** Where they stand when they are not standing anywhere yet; null for a player with no ground. */
  readonly home: (board: Board, playerId: PlayerId) => Vec2 | null;
};

const FOOTINGS: Readonly<Record<Stand, Footing>> = {
  inside: { allows: isOnOwnLand, keep: keepOnOwnLand, home: homeSpot },
  around: { allows: isAtOwnSlice, keep: keepAtOwnSlice, home: sliceHome },
};

/** Every way of standing a match can be played with. */
export const STANDS = Object.keys(FOOTINGS) as readonly Stand[];

export const isStand = (value: unknown): value is Stand => STANDS.some((stand) => stand === value);

export const footingFor = ({ stand }: Pick<RuleSet, 'stand'>): Footing => FOOTINGS[stand];
