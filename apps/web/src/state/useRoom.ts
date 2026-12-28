import { useCallback, useEffect, useState } from 'react';
import { SEAT_NAMES } from '@pocketknives/core';
import { connectNetSession } from '../session/netSession.js';
import { roomSocketUrl } from '../session/roomLink.js';
import type { RoomSession } from '../session/session.js';
import { openWebSocketTransport } from '../session/webSocketTransport.js';
import { browserKey } from './browserKey.js';

/** Where this screen stands with a room: on the way in (again, after a lost line), in, or given up on. */
export type RoomConnection =
  | { readonly kind: 'joining'; /** The session that was cut off, still good to look at while a new one is opened. */ readonly session: RoomSession | null }
  | { readonly kind: 'in'; readonly session: RoomSession }
  | { readonly kind: 'lost'; readonly reason: string };

/** Waits between tries to get back in, milliseconds. The room keeps a seat for a minute; this gives up well within it. */
const RETRIES: readonly number[] = [300, 1000, 2000, 4000, 8000];

/**
 * A place in the room called `code`, for as long as that is what is asked for; nothing when it is null. A line that
 * drops is opened again, with the key that gets the same seat back.
 *
 * Effectful: opens the connection to the room server, and closes it on the way out.
 */
export const useRoom = (code: string | null) => {
  const [connection, setConnection] = useState<RoomConnection | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (code === null) return setConnection(null);
    let left = false;
    let hangUp = () => {};
    let retry = 0;
    let tries = 0;
    let last: RoomSession | null = null;
    const key = browserKey();

    const dropped = (reason: string) => {
      if (left) return;
      const wait = last ? RETRIES[tries++] : undefined;
      if (wait === undefined) return setConnection({ kind: 'lost', reason });
      setConnection({ kind: 'joining', session: last });
      retry = window.setTimeout(join, wait);
    };
    const join = () => {
      openWebSocketTransport(roomSocketUrl(window.location, code, SEAT_NAMES.length, key, import.meta.env.VITE_ROOM_SERVER))
        .then(async ({ transport, closed }) => {
          hangUp = transport.close;
          if (left) return transport.close();
          void closed.then(dropped);
          const session = await connectNetSession(transport);
          if (left) return;
          last = session;
          tries = 0;
          setConnection({ kind: 'in', session });
        })
        .catch((error: unknown) => dropped(error instanceof Error ? error.message : 'could not reach the room'));
    };
    setConnection({ kind: 'joining', session: null });
    join();
    return () => {
      left = true;
      window.clearTimeout(retry);
      hangUp();
    };
  }, [code, attempt]);

  return { connection, tryAgain: useCallback(() => setAttempt((n) => n + 1), []) };
};
