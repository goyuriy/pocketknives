import { useCallback, useEffect, useState } from 'react';
import type { PlayerId, Presence } from '@pocketknives/core';
import type { Session } from '../session/session.js';

/**
 * Where the players who are not at this screen say they are: heard from the
 * room, or from the bots this screen plays. What was heard about someone's go
 * is forgotten when it ends, so their next one never starts with the last arm
 * still drawn.
 *
 * Read live by the stage, many times between renders, so it is kept outside
 * React's state.
 */
export const useWhereabouts = (session: Session) => {
  const [heard] = useState(() => new Map<PlayerId, Presence>());
  const hear = useCallback(
    (playerId: PlayerId, presence: Presence | null) => {
      if (presence) heard.set(playerId, presence);
      else heard.delete(playerId);
    },
    [heard],
  );
  useEffect(() => session.presence.subscribe(hear), [session, hear]);
  useEffect(
    () =>
      session.subscribe(({ events }) => {
        for (const event of events) {
          if (event.type === 'thrown') heard.delete(event.record.playerId);
          else if (event.type === 'passed') heard.delete(event.playerId);
          else if (event.type === 'matchStarted') heard.clear();
        }
      }),
    [session, heard],
  );
  const whereabouts = useCallback((playerId: PlayerId) => heard.get(playerId) ?? null, [heard]);
  return { whereabouts, hear };
};
