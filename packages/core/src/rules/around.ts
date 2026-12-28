import type { Board, PlayerId, Vec2 } from '../types.js';
import { area, centroid } from '../geometry/ring.js';
import { territoriesOf } from './board.js';

/**
 * Standing round the outside of the circle, each player at their own slice of
 * the pie: the stretch of rim their ground runs up to, and the strip of yard
 * behind it.
 */

/** A stretch of the rim: the bearing it starts at, and how far round it goes counter-clockwise, radians. */
export type Arc = { readonly from: number; readonly span: number };

/** The strip people stand in, metres out from the rim: toes behind the chalk, and room to step back. */
export const STRIP = { near: 0.2, far: 1.8 } as const;
/** How far back from the rim a player starts. */
const HOME_OUT = 0.7;
/** The shortest stretch of rim with room for a person at it, metres. */
const LEAST_ROOM = 0.5;
const FULL_TURN = Math.PI * 2;
/** Two bearings this close are the same one. */
const SAME = 1e-6;
/** How near the rim, as a share of the radius, counts as on it: the circle is a polygon, and its sides dip in a little. */
const ON_THE_RIM = 0.9997;

const wrapped = (angle: number): number => ((angle % FULL_TURN) + FULL_TURN) % FULL_TURN;
const bearingOf = ([x, y]: Vec2): number => Math.atan2(y, x);
const at = (bearing: number, distance: number): Vec2 => [Math.cos(bearing) * distance, Math.sin(bearing) * distance];

const joined = (arcs: readonly Arc[]): readonly Arc[] => {
  const sorted = [...arcs].sort((a, b) => a.from - b.from);
  const runs = sorted.reduce<Arc[]>((done, arc) => {
    const last = done.at(-1);
    if (!last || arc.from > last.from + last.span + SAME) return [...done, arc];
    return [...done.slice(0, -1), { from: last.from, span: Math.max(last.span, arc.from + arc.span - last.from) }];
  }, []);
  const [first, last] = [runs[0], runs.at(-1)];
  // A run that ends where the first begins goes on through due east.
  if (!first || !last || first === last || last.from + last.span < first.from + FULL_TURN - SAME) return runs;
  return [...runs.slice(1, -1), { from: last.from, span: last.span + first.span }];
};

/**
 * The stretches of rim `playerId` can stand at, longest first. Empty for a
 * player whose ground no longer reaches the rim anywhere there is room.
 */
export const rimArcs = (board: Board, playerId: PlayerId): readonly Arc[] => {
  const least = board.radius * ON_THE_RIM;
  const onRim = ([x, y]: Vec2) => Math.hypot(x, y) >= least;
  const sides = territoriesOf(board, playerId).flatMap(({ ring }) =>
    ring.flatMap((a, i): Arc[] => {
      const b = ring[(i + 1) % ring.length]!;
      if (!onRim(a) || !onRim(b) || !onRim([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])) return [];
      return [{ from: wrapped(bearingOf(a)), span: wrapped(bearingOf(b) - bearingOf(a)) }];
    }),
  );
  return joined(sides)
    .filter(({ span }) => span * board.radius >= LEAST_ROOM)
    .sort((a, b) => b.span - a.span);
};

const isInArc = (bearing: number, { from, span }: Arc): boolean => {
  const along = wrapped(bearing - from);
  return along <= span + SAME || along >= FULL_TURN - SAME;
};

const holdsGround = (board: Board, playerId: PlayerId): boolean => board.territories.some((t) => t.ownerId === playerId);

/**
 * Whether `playerId` may stand at `point`: in the strip outside the rim, at
 * their own slice. A player whose ground has been cut off from the rim has no
 * slice to stand at, and may stand anywhere round the circle.
 */
export const isAtOwnSlice = (board: Board, playerId: PlayerId, point: Vec2): boolean => {
  const out = Math.hypot(point[0], point[1]) - board.radius;
  if (out < STRIP.near - SAME || out > STRIP.far + SAME || !holdsGround(board, playerId)) return false;
  const arcs = rimArcs(board, playerId);
  return arcs.length === 0 || arcs.some((arc) => isInArc(bearingOf(point), arc));
};

const SEARCH_STEPS = 14;

/**
 * Takes a step without leaving the player's slice: the rim and the back of the
 * strip are slid along, and the ends of the slice stop them.
 *
 * Pure. `from` is assumed to be somewhere they may stand; if it is not, the
 * step is taken unchecked, as `keepOnOwnLand` does.
 */
export const keepAtOwnSlice = (board: Board, playerId: PlayerId, from: Vec2, to: Vec2): Vec2 => {
  const allowed = (p: Vec2) => isAtOwnSlice(board, playerId, p);
  if (!allowed(from) || allowed(to)) return to;
  const distance = Math.min(board.radius + STRIP.far, Math.max(board.radius + STRIP.near, Math.hypot(to[0], to[1])));
  const start = bearingOf(from);
  const turn = wrapped(bearingOf(to) - start + Math.PI) - Math.PI;
  if (allowed(at(start + turn, distance))) return at(start + turn, distance);
  let [inside, outside] = [0, 1];
  for (let i = 0; i < SEARCH_STEPS; i++) {
    const middle = (inside + outside) / 2;
    if (allowed(at(start + turn * middle, distance))) inside = middle;
    else outside = middle;
  }
  return at(start + turn * inside, distance);
};

/** Where a player starts at their slice: the middle of their longest stretch of rim, or out beyond their biggest field. Null with no ground. */
export const sliceHome = (board: Board, playerId: PlayerId): Vec2 | null => {
  const own = territoriesOf(board, playerId);
  if (own.length === 0) return null;
  const [longest] = rimArcs(board, playerId);
  if (longest) return at(longest.from + longest.span / 2, board.radius + HOME_OUT);
  const biggest = own.reduce((best, t) => (area(t.ring) > area(best.ring) ? t : best));
  return at(bearingOf(centroid(biggest.ring)), board.radius + HOME_OUT);
};
