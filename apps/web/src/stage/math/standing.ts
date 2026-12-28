import type { Stance, Vec2 } from '@pocketknives/core';

/** How fast a player walks to where they ought to stand, metres a second. */
export const STROLL = 2.3;
/** How far past the rim someone who is out of the match stands to watch, metres. */
const SIDELINE = 1.5;

/** Facing from one place to another; `otherwise` when they are the same place. */
export const facingTowards = (from: Vec2, to: Vec2, otherwise: number): number =>
  Math.hypot(to[0] - from[0], to[1] - from[1]) > 1e-3 ? Math.atan2(to[1] - from[1], to[0] - from[0]) : otherwise;

/** `from` turned towards `to` by a share of the way, the short way round. */
export const turnedTowards = (from: number, to: number, share: number): number => {
  const gap = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + gap * share;
};

/** Slides a stance towards another, as a screen does with where it is told someone is: `rate` per second. */
export const glide = (from: Stance, to: Stance, rate: number, seconds: number): Stance => {
  const share = 1 - Math.exp(-rate * seconds);
  return {
    feet: [from.feet[0] + (to.feet[0] - from.feet[0]) * share, from.feet[1] + (to.feet[1] - from.feet[1]) * share],
    facing: turnedTowards(from.facing, to.facing, share),
  };
};

/** One step of a walk to `to` at a stroll, looking where they are going and then at `watching`. */
export const strollTo = (from: Stance, to: Vec2, watching: Vec2, seconds: number): Stance => {
  const left = Math.hypot(to[0] - from.feet[0], to[1] - from.feet[1]);
  const step = STROLL * seconds;
  const there = left <= Math.max(step, 0.05);
  const share = there ? 1 : step / left;
  const feet: Vec2 = there ? to : [from.feet[0] + (to[0] - from.feet[0]) * share, from.feet[1] + (to[1] - from.feet[1]) * share];
  const facing = facingTowards(feet, there ? watching : to, from.facing);
  return { feet, facing: turnedTowards(from.facing, facing, 1 - Math.exp(-7 * seconds)) };
};

/** Where the `index`th of the others stands while the winner has their moment: behind them, to either side. */
export const behindTheWinner = ({ feet, facing }: Stance, index: number): Vec2 => {
  const aside = [1.05, -1.05, 0.1][index % 3]!;
  const back = [1.5, 1.8, 2.7][index % 3]!;
  return [feet[0] - Math.cos(facing) * back - Math.sin(facing) * aside, feet[1] - Math.sin(facing) * back + Math.cos(facing) * aside];
};

/** Where somebody knocked out stands to watch: just past the rim, on the side their feet were. */
export const sidelineFor = (feet: Vec2, arenaRadius: number): Vec2 => {
  const out = Math.hypot(feet[0], feet[1]) || 1;
  const scale = (arenaRadius + SIDELINE) / out;
  return out > 1e-3 ? [feet[0] * scale, feet[1] * scale] : [arenaRadius + SIDELINE, 0];
};
