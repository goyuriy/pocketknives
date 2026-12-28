import {
  betterIdea,
  footingFor,
  ideasFor,
  nextIdea,
  withUnsteadyHand,
  type BotIdea,
  type BotLevel,
  type Command,
  type GameState,
  type PlayerId,
  type Presence,
  type Stance,
} from '@pocketknives/core';
import { facingTowards, roundTheCircle, STROLL, turnedTowards } from '../stage/math/standing.js';

/** How far a bot has got with its go. */
export type BotPlay =
  /** Weighing up throws, one a step. */
  | { readonly kind: 'thinking'; readonly weighed: number; readonly best: BotIdea | null; readonly at: Stance }
  /** Walking to where it will throw from. */
  | { readonly kind: 'walking'; readonly idea: BotIdea; readonly at: Stance }
  /** Drawing its arm, `drawn` seconds so far. */
  | { readonly kind: 'drawing'; readonly idea: BotIdea; readonly at: Stance; readonly drawn: number };

export type BotStep = {
  readonly play: BotPlay;
  /** What everyone sees of it. */
  readonly presence: Presence;
  /** What it has decided to do, once it has: the go is over. */
  readonly command: Command | null;
};

/** Fewest thoughts before it moves, however few ideas it has: nobody throws the instant the turn is theirs. */
const LEAST_THOUGHTS = 5;
/** Thoughts with nothing to show for them before a bot gives its go up. */
const MOST_THOUGHTS = 60;
/** Seconds the arm takes to come back, then waits at the top. */
const DRAW_SECONDS = 0.65;
const HOLD_SECONDS = 0.25;
/** Bots walk a little brisker than a stroll; the others are waiting. */
const HURRY = STROLL * 1.35;

/** The start of a bot's go: where it was standing, or its home. */
export const startPlay = (state: GameState, playerId: PlayerId, last: Stance | null): BotPlay => {
  const { board, rules } = state.match;
  const footing = footingFor(rules);
  const feet = last && footing.allows(board, playerId, last.feet) ? last.feet : (footing.home(board, playerId) ?? [0, 0]);
  return { kind: 'thinking', weighed: 0, best: null, at: { feet, facing: facingTowards(feet, [0, 0], last?.facing ?? 0) } };
};

/**
 * Moves a bot's go on by `seconds`: think, walk to the spot, draw, throw —
 * the same steps a person takes, at a pace a person can follow. Pure: the
 * driver keeps the clock, the seeds and the line to the game.
 */
export const stepPlay = (play: BotPlay, state: GameState, playerId: PlayerId, level: BotLevel, seconds: number, seed: number): BotStep => {
  const resting = state.settings.throw.gesture.restingPitch;
  const seen = (at: Stance, pitch: number, draw: number | null): Presence => ({ stance: at, aim: 0, pitch, draw });

  switch (play.kind) {
    case 'thinking': {
      const best = betterIdea(play.best, nextIdea(state, playerId, seed));
      const weighed = play.weighed + 1;
      const presence = seen(play.at, resting, null);
      if (!best) return { play: { ...play, weighed }, presence, command: weighed >= MOST_THOUGHTS ? { type: 'passTurn', playerId } : null };
      const done = weighed >= Math.max(LEAST_THOUGHTS, ideasFor(level));
      return { play: done ? { kind: 'walking', idea: withUnsteadyHand(best, level, seed), at: play.at } : { ...play, weighed, best }, presence, command: null };
    }
    case 'walking': {
      const { stance, intent } = play.idea;
      const left = Math.hypot(stance.feet[0] - play.at.feet[0], stance.feet[1] - play.at.feet[1]);
      const next = roundTheCircle(play.at.feet, stance.feet, state.match.board.radius);
      const [dx, dy] = [next[0] - play.at.feet[0], next[1] - play.at.feet[1]];
      const stretch = Math.max(1e-9, Math.hypot(dx, dy));
      const step = HURRY * seconds;
      const turning = 1 - Math.exp(-8 * seconds);
      if (left > step) {
        const at: Stance = {
          feet: [play.at.feet[0] + (dx / stretch) * step, play.at.feet[1] + (dy / stretch) * step],
          // Turning to the throw over the last stride or so.
          facing: turnedTowards(play.at.facing, left < 0.9 ? stance.facing : Math.atan2(dy, dx), turning),
        };
        return { play: { ...play, at }, presence: seen(at, resting, null), command: null };
      }
      const at: Stance = { feet: stance.feet, facing: turnedTowards(play.at.facing, stance.facing, turning) };
      const facing = Math.cos(at.facing - stance.facing) > 0.995;
      return {
        play: facing ? { kind: 'drawing', idea: play.idea, at: stance, drawn: 0 } : { ...play, at },
        presence: seen(facing ? stance : at, intent.pitch, null),
        command: null,
      };
    }
    case 'drawing': {
      const drawn = play.drawn + seconds;
      const { stance, intent } = play.idea;
      const share = Math.min(1, drawn / DRAW_SECONDS);
      return {
        play: { ...play, drawn },
        presence: seen(stance, intent.pitch, intent.draw * share * (2 - share)),
        command: drawn >= DRAW_SECONDS + HOLD_SECONDS ? { type: 'throw', playerId, stance, intent } : null,
      };
    }
  }
};
