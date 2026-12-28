import type { PlayerId } from '../types.js';
import { LONG_HANDS_STEPS } from '../rules/cut.js';
import { matchSummary, matchWinner } from '../game/result.js';
import type { GameState } from '../game/state.js';

/**
 * What playing earns (docs/progression-tree.md, *Character level*): some
 * experience for every stick, more for every claim, most for winning. It only
 * ever counts up; a level is read off it, never stored.
 */
export const EXPERIENCE = { stick: 5, claim: 10, win: 60, finish: 20 } as const;

/** The most a character can grow to. */
export const HIGHEST_LEVEL = 50;

/** Experience it takes to get from `level` to the next: a match or so early on, a good evening later. */
const stepFrom = (level: number): number => 60 + 40 * (level - 1);

/** All the experience a character of `level` has had. */
export const experienceAt = (level: number): number => {
  let total = 0;
  for (let l = 1; l < Math.min(level, HIGHEST_LEVEL); l++) total += stepFrom(l);
  return total;
};

export type Progress = {
  readonly level: number;
  /** How far towards the next level, 0 to 1. Full at the highest. */
  readonly toNext: number;
};

export const progressAt = (experience: number): Progress => {
  let level = 1;
  while (level < HIGHEST_LEVEL && experience >= experienceAt(level + 1)) level++;
  if (level === HIGHEST_LEVEL) return { level, toNext: 1 };
  return { level, toNext: Math.max(0, experience - experienceAt(level)) / stepFrom(level) };
};

/** What `playerId` earned from a finished match; nothing from one still going. */
export const experienceFrom = (state: GameState, playerId: PlayerId): number => {
  const won = matchWinner(state);
  const own = matchSummary(state).find((summary) => summary.playerId === playerId);
  if (!won || !own) return 0;
  return own.sticks * EXPERIENCE.stick + own.claims * EXPERIENCE.claim + EXPERIENCE.finish + (won === playerId ? EXPERIENCE.win : 0);
};

/** The levels that each give a skill point. */
export const SKILL_POINT_LEVELS: readonly number[] = [3, 6, 10, 15, 20];

/**
 * How far a character of `level` has trained Long hands. It is the only skill
 * there is, so every skill point goes to it.
 */
export const longHandsAt = (level: number): number =>
  Math.min(LONG_HANDS_STEPS.length, SKILL_POINT_LEVELS.filter((needed) => level >= needed).length);
