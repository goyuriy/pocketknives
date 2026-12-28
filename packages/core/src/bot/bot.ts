import type { Board, PlayerId, RuleSet, Vec2 } from '../types.js';
import { currentPlayer, rulesFor, throwConfigFor, type GameState } from '../game/state.js';
import { releasePoint, type Stance } from '../game/stance.js';
import { resolveThrow } from '../rules/cut.js';
import { footingFor } from '../rules/footing.js';
import { rimArcs, STRIP } from '../rules/around.js';
import { isOnOwnLand } from '../rules/standing.js';
import { territoriesOf } from '../rules/board.js';
import type { ThrowConfig } from '../throw/config.js';
import { simulateFlight } from '../throw/flight.js';
import { jitter, seededRandom } from '../throw/random.js';
import { throwFromImpact } from '../throw/stick.js';
import { swingLaunch, type ThrowIntent } from '../throw/swing.js';

/**
 * A player with no hands: chooses where to stand and how to throw, and nothing
 * else. What it chooses goes through `applyCommand` like anyone's throw, with
 * a seed it never sees, so it plays by the same physics and the same luck.
 */
export const BOT_LEVELS = ['rookie', 'regular', 'shark'] as const;
export type BotLevel = (typeof BOT_LEVELS)[number];

export const isBotLevel = (value: unknown): value is BotLevel => BOT_LEVELS.some((level) => level === value);

type BotSkill = {
  /** How many throws it weighs up before choosing one. More is a better eye for ground. */
  readonly ideas: number;
  /** How far its hand strays from what it meant, radians across and up. */
  readonly unsteady: number;
};

const SKILLS: Readonly<Record<BotLevel, BotSkill>> = {
  rookie: { ideas: 2, unsteady: 0.5 },
  regular: { ideas: 7, unsteady: 0.24 },
  shark: { ideas: 24, unsteady: 0.06 },
};

/** How many throws a bot of `level` weighs up — how many times to call `nextIdea`. */
export const ideasFor = (level: BotLevel): number => SKILLS[level].ideas;

/** One throw a bot could make, and the ground it would win if the hand did exactly that. */
export type BotIdea = {
  readonly stance: Stance;
  readonly intent: ThrowIntent;
  readonly gain: number;
};

/** The angles and draws a bot throws at: the steep half of the range, where a knife lands within reach. */
const STEEPEST = -1.2;
const FLATTEST = -0.75;
const LEAST_DRAW = 0.25;
const MOST_DRAW = 0.8;
/** How deep past the border it aims, as a share of its reach. */
const DEPTH = { least: 0.12, most: 0.85 };
/** Places to try before giving one idea up: a spot may turn out to have nowhere of its own to be thrown from. */
const TRIES = 24;

/**
 * One idea for `playerId`'s next throw: a spot just over their border, a line
 * through it, and a place they may stand to throw it from. Null when none
 * of a couple of dozen tries comes to anything.
 *
 * Pure: the same state and seed give the same idea. Weighing one up costs as
 * much as resolving a throw, so a caller with a screen to keep moving can ask
 * for them one at a time (`chooseThrow` asks for all at once).
 */
export const nextIdea = (state: GameState, playerId: PlayerId, seed: number): BotIdea | null => {
  const random = seededRandom(seed);
  const config = throwConfigFor(state, playerId);
  const rules = rulesFor(state, playerId);
  const { board } = state.match;
  for (let i = 0; i < TRIES; i++) {
    const idea = (rules.stand === 'around' ? tryFromOutside : tryIdea)(board, rules, config, playerId, random);
    if (idea) return idea;
  }
  return null;
};

const between = (random: () => number, least: number, most: number): number => least + (most - least) * random();

const tryIdea = (board: Board, rules: RuleSet, config: ThrowConfig, playerId: PlayerId, random: () => number): BotIdea | null => {
  const spot = spotOverTheBorder(board, playerId, rules.reach, random);
  if (!spot) return null;
  const intent: ThrowIntent = {
    aim: 0,
    pitch: between(random, STEEPEST, FLATTEST),
    draw: between(random, LEAST_DRAW, MOST_DRAW),
    drift: 0,
  };
  // Any line within a quarter turn of straight out over the border, either way.
  const facing = spot.outward + between(random, -1.35, 1.35);
  const [ahead, aside] = landingFrom(intent, config);
  const feet: Vec2 = [
    spot.at[0] - Math.cos(facing) * ahead - Math.sin(facing) * aside,
    spot.at[1] - Math.sin(facing) * ahead + Math.cos(facing) * aside,
  ];
  if (!footingFor(rules).allows(board, playerId, feet)) return null;
  const outcome = resolveThrow(board, playerId, { point: spot.at, direction: [Math.cos(facing), Math.sin(facing)] }, rules);
  return outcome.kind === 'claimed' ? { stance: { feet, facing }, intent, gain: outcome.gainedArea } : null;
};

/** The angles a bot throws in from outside the rim at: steep for the ground at its toes, flat for the middle. */
const FROM_OUTSIDE = { steepest: -1.1, flattest: 0.45 };
/** Halvings that find the draw landing a throw where it is meant: to a centimetre or so. */
const DRAW_STEPS = 10;

/**
 * An idea from outside the rim. There the feet are the hard part — the strip is
 * narrow — so the place to stand is chosen first and the draw worked out from it.
 */
const tryFromOutside = (board: Board, rules: RuleSet, config: ThrowConfig, playerId: PlayerId, random: () => number): BotIdea | null => {
  const spot = spotOverTheBorder(board, playerId, rules.reach, random);
  if (!spot) return null;
  const arcs = rimArcs(board, playerId);
  const arc = arcs[Math.floor(random() * arcs.length)] ?? { from: 0, span: Math.PI * 2 };
  const bearing = arc.from + arc.span * random();
  const out = board.radius + between(random, STRIP.near + 0.05, STRIP.far / 2);
  const feet: Vec2 = [Math.cos(bearing) * out, Math.sin(bearing) * out];
  const [dx, dy] = [spot.at[0] - feet[0], spot.at[1] - feet[1]];
  const distance = Math.hypot(dx, dy);
  const thrown = throwLanding(distance, between(random, FROM_OUTSIDE.steepest, FROM_OUTSIDE.flattest), config);
  if (!thrown) return null;
  // The knife leaves from beside the body, so the body faces a hair to the other side of the spot.
  const facing = Math.atan2(dy, dx) + Math.asin(Math.min(1, thrown.aside / distance));
  if (!footingFor(rules).allows(board, playerId, feet)) return null;
  const outcome = resolveThrow(board, playerId, { point: spot.at, direction: [Math.cos(facing), Math.sin(facing)] }, rules);
  return outcome.kind === 'claimed' ? { stance: { feet, facing }, intent: thrown.intent, gain: outcome.gainedArea } : null;
};

/** The throw at `pitch` that lands `distance` from the feet, and how far to the right it does; null when no draw reaches just there. */
const throwLanding = (distance: number, pitch: number, config: ThrowConfig): { readonly intent: ThrowIntent; readonly aside: number } | null => {
  const drawn = (draw: number) => {
    const intent: ThrowIntent = { aim: 0, pitch, draw, drift: 0 };
    const [ahead, aside] = landingFrom(intent, config);
    return { intent, aside, distance: Math.hypot(ahead, aside) };
  };
  let [least, most] = [LEAST_DRAW, 1];
  if (drawn(least).distance > distance || drawn(most).distance < distance) return null;
  for (let i = 0; i < DRAW_STEPS; i++) {
    const middle = (least + most) / 2;
    if (drawn(middle).distance < distance) least = middle;
    else most = middle;
  }
  return drawn((least + most) / 2);
};

/** Where a clean throw lands, relative to the feet: how far ahead, and how far to the right. */
const landingFrom = (intent: ThrowIntent, config: ThrowConfig): Vec2 => {
  const launch = swingLaunch(releasePoint([0, 0], 0), 0, intent, config);
  const { point } = throwFromImpact(simulateFlight(launch, config.flight).impact);
  return [point[0], -point[1]];
};

/** A point just outside the player's ground, on someone else's, and which way is straight out to it. */
const spotOverTheBorder = (board: Board, playerId: PlayerId, reach: number, random: () => number): { at: Vec2; outward: number } | null => {
  const own = territoriesOf(board, playerId);
  const territory = own[Math.floor(random() * own.length)];
  if (!territory) return null;
  // A point on the outline, every metre of it as likely as any other: the
  // rim's hundreds of short sides would otherwise drown the borders that matter.
  const { ring } = territory;
  const lengths = ring.map((from, i) => {
    const to = ring[(i + 1) % ring.length]!;
    return Math.hypot(to[0] - from[0], to[1] - from[1]);
  });
  let along = random() * lengths.reduce((sum, length) => sum + length, 0);
  const side = Math.max(0, lengths.findIndex((length) => (along -= length) <= 0));
  const from = ring[side]!;
  const to = ring[(side + 1) % ring.length]!;
  const outward = Math.atan2(to[1] - from[1], to[0] - from[0]) - Math.PI / 2;
  const share = random();
  const depth = reach * between(random, DEPTH.least, DEPTH.most);
  const at: Vec2 = [
    from[0] + (to[0] - from[0]) * share + Math.cos(outward) * depth,
    from[1] + (to[1] - from[1]) * share + Math.sin(outward) * depth,
  ];
  const someoneElses = board.territories.some((t) => t.ownerId !== playerId && isOnOwnLand({ ...board, territories: [t] }, t.ownerId, at));
  return someoneElses ? { at, outward } : null;
};

/** The better of two ideas: whichever wins more ground. */
export const betterIdea = (a: BotIdea | null, b: BotIdea | null): BotIdea | null => (!a ? b : !b ? a : b.gain > a.gain ? b : a);

/**
 * What the bot's hand actually does about an idea: the same throw, a little
 * off — more for a rookie. The game then adds the wobble it adds to everyone.
 */
export const withUnsteadyHand = (idea: BotIdea, level: BotLevel, seed: number): BotIdea => {
  const random = seededRandom(seed);
  const { unsteady } = SKILLS[level];
  return {
    ...idea,
    intent: {
      ...idea.intent,
      aim: jitter(random, unsteady * 1.6),
      pitch: idea.intent.pitch + jitter(random, unsteady),
      drift: jitter(random, unsteady),
      whip: 0.35 + random() * 0.3,
    },
  };
};

/**
 * What a bot of `level` throws for whoever's turn it is: the best of its
 * ideas, as well as its hand can manage. Null when it can see nothing to throw
 * at — the caller should pass the turn.
 */
export const chooseThrow = (state: GameState, level: BotLevel, seed: number): BotIdea | null => {
  const playerId = currentPlayer(state);
  let best: BotIdea | null = null;
  for (let i = 0; i < ideasFor(level); i++) best = betterIdea(best, nextIdea(state, playerId, seed + i * 7919));
  return best && withUnsteadyHand(best, level, seed);
};
