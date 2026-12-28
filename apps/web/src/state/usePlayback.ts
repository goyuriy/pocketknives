import { useEffect, useReducer, useState, useSyncExternalStore } from 'react';
import { nextChangeAt, startPlaying, type Playing } from '../playback/throwPlayback.js';
import type { Session } from '../session/session.js';

/**
 * What is being played back, kept the way the session keeps the game: a store
 * React reads, not React state. A throw changes both at once, and React only
 * promises to show two changes in the same render when they come from stores
 * alike — otherwise there is a frame with the turn already passed on and the
 * throw not yet begun.
 */
const createPlaybackStore = () => {
  let playing: Playing | null = null;
  const listeners = new Set<() => void>();
  return {
    read: () => playing,
    show: (next: Playing | null) => {
      playing = next;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};

/**
 * The throw this screen is playing back, if any: every `thrown` event the
 * session hears starts one, at `scale` of real time, and a new match ends it.
 *
 * It also re-renders its component the moment the playback reaches its next
 * part (`nextChangeAt`) — the one moment the answers derived from it change.
 * One timer for the next mark, never a chain of timers that each decide
 * something: the playback itself is a pure function of the clock.
 *
 * Effectful: listens to the session, and keeps that one timer.
 */
export const usePlayback = (session: Session, scale: number) => {
  const [store] = useState(createPlaybackStore);
  const playing = useSyncExternalStore(store.subscribe, store.read);
  useEffect(
    () =>
      session.subscribe(({ events }) => {
        for (const event of events) {
          if (event.type === 'thrown') store.show(startPlaying(event.record, event.boardBefore, performance.now(), scale));
          else if (event.type === 'matchStarted') store.show(null);
        }
      }),
    [session, scale, store],
  );

  const [, moveOn] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const at = nextChangeAt(playing, performance.now());
    if (at === null) return;
    const wait = window.setTimeout(moveOn, Math.max(0, at - performance.now()) + 1);
    return () => window.clearTimeout(wait);
  });

  return {
    playing,
    /** Cuts the playback short — the table was reset or the turn handed on, so what it showed no longer stands. */
    stopPlaying: () => store.show(null),
  };
};
