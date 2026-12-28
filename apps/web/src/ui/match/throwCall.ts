import type { MissReason, PlayerId, StickOutcome } from '@pocketknives/core';
import type { Attempt } from '../../playback/attempts.js';

/** What is called out when a throw lands: a headline, why, and whether it was a good thing for the thrower. */
export type ThrowCall = {
  readonly headline: string;
  readonly why: string;
  readonly mood: 'won' | 'stuck' | 'missed' | 'out';
};

const MISSED: Readonly<Record<MissReason, string>> = {
  outside_arena: 'Outside the circle',
  own_territory: 'That was your own ground',
  degenerate_cut: 'No clean cut there',
  no_connection: 'It doesn’t join up with your ground',
  out_of_reach: 'Too far from your ground to reach the line',
};

/**
 * Why a knife that never stuck never stuck.
 *
 * With the wrist automatic, a clean throw always sticks, so a failure is the
 * hand wobbling — and the only lever a player has on that is how far they
 * reach. Saying so turns bad luck into a choice they can make differently.
 */
const NOT_STUCK: Readonly<Record<Exclude<StickOutcome, 'stuck'>, string>> = {
  handle_first: 'Landed handle first. Long throws wobble more',
  flat: 'Landed flat and skipped. Long throws wobble more',
  too_slow: 'Not enough pace to bite. Throw harder',
  handle_low: 'Went in too flat to get your fingers under the handle',
};

/** A push this far off straight is worth mentioning — below it, it is just a hand. */
const NOTICEABLE_DRIFT = 0.12;

/**
 * Says so when the push went crooked. Drift is an error the player made rather
 * than one the dice made, which is only fair if they are told.
 */
const driftNote = (drift: number): string => (Math.abs(drift) < NOTICEABLE_DRIFT ? '' : `. Your push pulled it ${drift > 0 ? 'right' : 'left'}`);

/**
 * What to say about a throw. Sticking and claiming are separate questions and
 * are said separately: a clean stick that wins nothing is a fault of aim, not
 * of the throw.
 */
export const throwCall = (
  { verdict, outcome, intent }: Attempt,
  { arenaArea, nameOf, knockedOut, you }: { arenaArea: number; nameOf: (playerId: PlayerId) => string; knockedOut: boolean; you: PlayerId | null },
): ThrowCall => {
  const drift = driftNote(intent.drift);
  if (!verdict.stuck) return { headline: 'No stick', why: NOT_STUCK[verdict.outcome as Exclude<StickOutcome, 'stuck'>] + drift, mood: 'missed' };
  if (!outcome || outcome.kind === 'miss') return { headline: 'Stuck', why: `${outcome ? MISSED[outcome.reason] : 'Nothing to cut'}${drift}`, mood: 'stuck' };
  const share = `+${((outcome.gainedArea / arenaArea) * 100).toFixed(outcome.gainedArea / arenaArea < 0.1 ? 1 : 0)}%`;
  const yours = outcome.victimId === you;
  return knockedOut
    ? { headline: yours ? 'You are out!' : `${nameOf(outcome.victimId)} is out!`, why: `${share}, and no ground left to stand on`, mood: 'out' }
    : { headline: share, why: `Taken from ${yours ? 'you' : nameOf(outcome.victimId)}`, mood: 'won' };
};
