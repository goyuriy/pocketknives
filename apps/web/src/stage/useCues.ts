import { useEffect, type MutableRefObject } from 'react';
import type { ImpactSound } from '../audio/impactSound.js';
import type { GameUi } from '../state/useGame.js';

/**
 * Plays the match's sounds at their moments: the knife leaving the hand, the
 * ground changing hands, somebody knocked out, your go coming round, the end.
 *
 * Effectful: makes noise.
 */
export const useCues = (game: GameUi, sound: MutableRefObject<ImpactSound | null>, volume: number): void => {
  const { phase, alive, over, winner, session, canThrow } = game;
  useEffect(() => sound.current?.setVolume(volume), [sound, volume]);

  useEffect(() => {
    if (phase.kind === 'flying') sound.current?.cue('whoosh');
    if (phase.kind !== 'resting' || phase.attempt.outcome?.kind !== 'claimed') return;
    sound.current?.cue(alive.includes(phase.attempt.outcome.victimId) ? 'claim' : 'out');
    // Once a part of a throw, whatever else re-renders during it.
  }, [phase.kind]);

  // Worth a sound only when there was somebody else's go to wait through.
  const waited = session.controls().length === 1;
  useEffect(() => {
    if (canThrow && waited) sound.current?.cue('turn');
  }, [canThrow, waited, sound]);

  useEffect(() => {
    if (over && winner) sound.current?.cue(session.controls().includes(winner) ? 'win' : 'lose');
  }, [over, winner, session, sound]);
};
