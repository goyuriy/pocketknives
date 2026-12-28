import type { PlayerId, Ring } from '@pocketknives/core';

/** Ground changing hands: which pieces, from whom, to whom. */
export type Claim = { readonly rings: readonly Ring[]; readonly from: PlayerId; readonly to: PlayerId };

/** Seconds a claimed piece takes to come up out of the ground and drop back in its new colours. */
export const CLAIM_LIFT = 0.62;
/** How high it jumps at the top, metres. */
const HEIGHT = 0.75;

export type LiftedClaim = {
  /** How far the piece is off the ground, metres. */
  readonly height: number;
  /** How much of the new owner's colour it has taken on, 0 to 1. */
  readonly turned: number;
};

/**
 * Where a claimed piece is, `into` seconds after it came loose: up quickly,
 * held a breath, down with a thump. Null once it is back in the ground.
 */
export const claimLift = (into: number): LiftedClaim | null => {
  const t = into / CLAIM_LIFT;
  if (t < 0 || t >= 1) return null;
  const rise = 1 - (1 - Math.min(1, t / 0.55)) ** 3;
  const drop = t < 0.55 ? 0 : ((t - 0.55) / 0.45) ** 2;
  return { height: HEIGHT * (rise - drop), turned: Math.min(1, t / 0.4) };
};
