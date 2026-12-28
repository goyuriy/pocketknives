import { useEffect, useRef } from 'react';
import type { BotLevel, PlayerId, Presence } from '@pocketknives/core';
import { createBotDriver } from '../bots/botDriver.js';
import type { Session } from '../session/session.js';

/** Plays `bots` at this screen's table while mounted, waiting whenever `ready` is false. Effectful: runs the bot driver. */
export const useBots = (
  session: Session,
  bots: Readonly<Record<PlayerId, BotLevel>>,
  ready: boolean,
  onPresence: (playerId: PlayerId, presence: Presence) => void,
): void => {
  const latest = useRef({ bots, ready });
  latest.current = { bots, ready };
  useEffect(() => {
    const driver = createBotDriver({ session, bots: () => latest.current.bots, ready: () => latest.current.ready, onPresence });
    return driver.dispose;
  }, [session, onPresence]);
};
